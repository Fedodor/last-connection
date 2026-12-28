<script>
  import { onMount } from 'svelte';
  import { Maximize2 } from '@lucide/svelte';
  import { features } from './geo.js';
  import feed from './feed.js';
  let { trip, from, to, en, fail } = $props();
  let container,
    lib,
    map,
    markers = [],
    popup,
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
    popup?.remove();
    markers.forEach((m) => m.remove());
    map.getSource('journey').setData(data);
    markers = [from, to].map((id, i) => {
      const node = document.createElement('button');
      node.textContent = i ? 'B' : 'A';
      node.className = 'pin';
      node.title = feed.stations[id];
      node.setAttribute('aria-label', node.title);
      return new lib.Marker({ element: node })
        .setLngLat(feed.coords[id])
        .setPopup(new lib.Popup({ offset: 18 }).setText(node.title))
        .addTo(map);
    });
    fit();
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
      map.on('click', 'calls', (e) => {
        popup?.remove();
        popup = new lib.Popup()
          .setLngLat(e.features[0].geometry.coordinates)
          .setText(e.features[0].properties.name)
          .addTo(map);
      });
      map.on('load', () => {
        loaded = true;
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
    <button class="fit" onclick={fit} aria-label={en ? 'Fit route' : 'Показать весь маршрут'}>
      <Maximize2 size={16} />
    </button>
  {:else}<span>{en ? 'Loading map…' : 'Загрузка карты…'}</span>{/if}
  <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
    © OpenStreetMap contributors
  </a>
</div>

<style>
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
