<script>
  import { onMount } from 'svelte';
  import { Maximize2, X } from '@lucide/svelte';
  import { features, closestStop } from './geo.js';
  import feed from './feed.js';
  let { trip, from, to, t, fail, choose, modes } = $props();
  let container,
    lib,
    map,
    markers = [],
    selected = $state(null),
    detailed = $state(false),
    loaded = $state(false);
  let data = $derived(features(feed, trip?.legs ?? []));
  function routeBounds() {
    const bounds = new lib.LngLatBounds();
    for (const id of [from, to, ...(trip?.legs ?? []).flatMap((l) => l.stops)])
      bounds.extend(feed.coords[id]);
    for (const f of data.features)
      if (f.geometry.type === 'LineString')
        for (const point of f.geometry.coordinates) bounds.extend(point);
    return bounds;
  }
  function fit() {
    map.fitBounds(routeBounds(), { padding: 56, maxZoom: 16, duration: 0 });
  }
  $effect(() => {
    if (!loaded) return;
    selected = null;
    markers.forEach((m) => m.remove());
    map.getSource('journey').setData(data);
    markers = [from, to].map((id, i) => {
      const node = document.createElement('button');
      node.textContent = i ? 'B' : 'A';
      node.className = 'pin';
      node.title = feed.stations[id];
      node.setAttribute('aria-label', node.title);
      node.onclick = (event) => {
        event.stopPropagation();
        selected = id;
      };
      return new lib.Marker({ element: node }).setLngLat(feed.coords[id]).addTo(map);
    });
    fit();
  });
  $effect(() => {
    if (!loaded) return;
    map.setFilter('stops', ['in', ['get', 'mode'], ['literal', [...modes]]]);
    selected = null;
  });
  $effect(() => {
    if (!loaded) return;
    map.getCanvas().setAttribute('aria-label', t.mapLabel);
    for (const [name, label] of [
      ['in', t.zoomIn],
      ['out', t.zoomOut],
    ]) {
      const button = container.querySelector('.maplibregl-ctrl-zoom-' + name);
      button.title = label;
      button.setAttribute('aria-label', label);
      button.firstChild.title = label;
    }
  });
  onMount(() => {
    let disposed = false;
    const timeout = setTimeout(() => {
      if (!loaded) fail();
    }, 15000);
    async function init() {
      if (!import.meta.env.PRIVATE_MAP) return fail();
      const [module] = await Promise.all([
        import('maplibre-gl'),
        import('maplibre-gl/dist/maplibre-gl.css'),
      ]);
      if (disposed) return;
      lib = module.default;
      lib.setWorkerCount(2);
      const source = 'journey';
      /** @type {import('maplibre-gl').FilterSpecification} */
      const rides = ['==', ['get', 'approximate'], false];
      map = new lib.Map({
        container,
        attributionControl: false,
        renderWorldCopies: false,
        maxZoom: 19,
        dragRotate: false,
        touchZoomRotate: true,
        bounds: routeBounds(),
        fitBoundsOptions: { padding: 56, maxZoom: 16 },
        style: {
          version: 8,
          sources: {
            streets: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              maxzoom: 19,
            },
            stations: {
              type: 'geojson',
              data: {
                type: 'FeatureCollection',
                features: Object.entries(feed.coords).map(([id, coordinates]) => ({
                  type: 'Feature',
                  properties: { id, mode: feed.kinds[id] },
                  geometry: { type: 'Point', coordinates },
                })),
              },
            },
            journey: { type: 'geojson', data: features(feed, []) },
          },
          layers: [
            {
              id: 'base',
              type: 'raster',
              source: 'streets',
              paint: { 'raster-saturation': -0.65, 'raster-brightness-max': 0.9 },
            },
            {
              id: 'stops',
              type: 'circle',
              source: 'stations',
              minzoom: 14,
              paint: {
                'circle-radius': 5,
                'circle-color': '#263748',
                'circle-stroke-width': 2,
                'circle-stroke-color': 'white',
              },
            },
            {
              id: 'walk',
              type: 'line',
              source,
              filter: ['==', ['get', 'walk'], true],
              paint: { 'line-color': '#171c23', 'line-width': 4, 'line-dasharray': [1, 1] },
            },
            {
              id: 'outline',
              type: 'line',
              source,
              filter: rides,
              paint: { 'line-color': '#15191f', 'line-width': 8 },
            },
            {
              id: 'rides',
              type: 'line',
              source,
              filter: rides,
              paint: { 'line-color': ['get', 'color'], 'line-width': 5 },
            },
            {
              id: 'approximate',
              type: 'line',
              source,
              filter: ['==', ['get', 'approximate'], true],
              paint: { 'line-color': ['get', 'color'], 'line-width': 5, 'line-dasharray': [2, 1] },
            },
            {
              id: 'calls',
              type: 'circle',
              source,
              filter: ['==', ['geometry-type'], 'Point'],
              paint: {
                'circle-radius': 4,
                'circle-color': 'white',
                'circle-stroke-width': 2,
                'circle-stroke-color': '#171c23',
              },
            },
          ],
        },
      });
      map.on('error', () => {
        if (!disposed) fail();
      });
      map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
      map.touchZoomRotate.disableRotation();
      map.on('click', ({ point }) => {
        const { x, y } = point;
        const hits = map.queryRenderedFeatures(
          [
            [x - 16, y - 16],
            [x + 16, y + 16],
          ],
          { layers: ['calls', 'stops'] },
        );
        selected = closestStop(hits, point, (coordinates) => map.project(coordinates));
      });
      for (const layer of ['calls', 'stops']) {
        map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
        map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
      }
      const syncZoom = () => {
        detailed = map.getZoom() >= 14;
      };
      map.on('zoomend', syncZoom);
      map.on('load', () => {
        loaded = true;
        syncZoom();
      });
    }
    init().catch(() => {
      if (!disposed) fail();
    });
    return () => {
      disposed = true;
      clearTimeout(timeout);
      map?.remove();
    };
  });
</script>

<div class="street">
  <div class="canvas" bind:this={container}></div>
  {#if loaded}
    {#if selected}
      <div class="pick">
        <b>
          {feed.stations[selected]} · {feed.kinds[selected] === 'rail'
            ? 'Renfe'
            : feed.kinds[selected] === 'bus'
              ? t.bus + ' #' + feed.codes[selected]
              : t.metro}
        </b>
        <button aria-label={t.close} onclick={() => (selected = null)}><X size={17} /></button>
        <button
          disabled={selected === from}
          onclick={() => choose(selected, selected === to ? from : to)}
        >
          {t.from}
        </button>
        <button
          disabled={selected === to}
          onclick={() => choose(selected === from ? to : from, selected)}
        >
          {t.to}
        </button>
      </div>
    {:else if !detailed}
      <div class="hint">{t.mapHint}</div>
    {/if}
    <button class="fit" onclick={fit} aria-label={t.fit}>
      <Maximize2 size={16} />
    </button>
  {:else}<span>{t.loading}</span>{/if}
  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
    © OpenStreetMap contributors
  </a>
</div>

<style>
  .hint,
  .pick {
    position: absolute;
    background: #15191ff2;
    color: white;
    border-radius: 12px;
    bottom: 25px;
    left: 10px;
    font-size: 12px;
    max-width: calc(100% - 20px);
  }
  .hint {
    padding: 7px 10px;
    pointer-events: none;
  }
  .pick {
    display: grid;
    grid-template-columns: 1fr 1fr auto;
    align-items: center;
    padding: 10px;
    gap: 8px;
    max-width: min(360px, calc(100% - 20px));
  }
  .pick b {
    grid-column: span 2;
    overflow-wrap: anywhere;
  }
  .pick button {
    padding: 8px;
    border-radius: 8px;
    min-height: 36px;
  }
  .pick button:disabled {
    opacity: 0.6;
  }
  .pick button:not([aria-label]) {
    background: var(--lime);
    color: #111;
    font-weight: 700;
  }
  .pick button:last-child {
    grid-column: span 2;
  }
  .street {
    position: relative;
    height: clamp(335px, 45vh, 510px);
    background: #212935;
  }
  .canvas {
    position: absolute;
    inset: 0;
    color: #14181e;
  }
  a,
  .fit,
  span {
    position: absolute;
    background: #fff;
    color: #161b21;
  }
  a {
    bottom: 0;
    right: 0;
    font: 12px sans-serif;
    padding: 4px 7px;
  }
  a:hover,
  .fit:hover:not(:disabled) {
    color: #275fad;
  }
  .fit {
    top: 79px;
    right: 10px;
    width: 29px;
    height: 29px;
    border-radius: 5px;
  }
  span {
    left: 10px;
    top: 10px;
    border-radius: 6px;
    padding: 6px 10px;
  }
  .canvas :global(.pin) {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: #c0fa72;
    color: #15191f;
    border: 3px solid #15191f;
    font: bold 16px sans-serif;
  }
  .canvas :global(.maplibregl-popup-content) {
    padding: 15px 24px 12px 12px;
    font: 600 14px sans-serif;
  }
  .canvas :global(button:hover) {
    color: #171c23;
  }
</style>
