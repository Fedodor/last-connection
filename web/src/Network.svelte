<script>
  import feed from './feed.js';
  let { journey, from, to, en, zoomed = $bindable(false) } = $props();
  const metro = Object.keys(feed.coords).filter((id) => feed.kinds[id] === 'metro');
  const edges = new Map();
  for (const trip of feed.trips) {
    if (feed.modes[trip.line] !== 'metro') continue;
    for (let i = 1; i < trip.calls.length; i++) {
      const pair = [trip.calls[i - 1].id, trip.calls[i].id].sort();
      edges.set(trip.line + pair.join('/'), { line: trip.line, pair });
    }
  }
  let legs = $derived(journey?.legs ?? []);
  let active = $derived([...new Set(legs.flatMap((l) => l.stops))]);
  let ids = $derived([...new Set([...metro, ...active, from, to])]);
  let keys = $derived([from, ...(journey?.transfers ?? []).map((t) => t.id), to]);
  let points = $derived.by(() => {
    const focus = zoomed || !active.length ? ids : active;
    const xs = focus.map((id) => feed.coords[id][0]),
      ys = focus.map((id) => feed.coords[id][1]);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2,
      cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const scale = Math.min(
      600 / (Math.max(...xs) - Math.min(...xs)),
      216 / (Math.max(...ys) - Math.min(...ys)),
      26000,
    );
    return Object.fromEntries(
      ids.map((id) => [
        id,
        [400 + (feed.coords[id][0] - cx) * scale, 195 - ((feed.coords[id][1] - cy) * scale) / 0.75],
      ]),
    );
  });
  const path = (stops) => stops.map((id) => points[id].join(',')).join(' ');
  let labels = $derived.by(() => {
    const boxes = [];
    return [...new Set([...keys, ...active])]
      .map((id) => {
        const [x, y] = points[id],
          name = feed.stations[id].split(' | ')[0].slice(0, 25);
        const w = Math.min(name.length * 9 + 16, 265);
        const left = Math.max(w / 2 + 6, Math.min(x, 794 - w / 2));
        for (const dy of [-26, 34, -56, 64, -86, 94]) {
          const top = y + dy;
          if (
            keys.some(
              (k) =>
                Math.abs(points[k][0] - left) < w / 2 + 12 && Math.abs(points[k][1] - top) < 21,
            )
          )
            continue;
          if (
            top < 21 ||
            top > 367 ||
            boxes.some((b) => Math.abs(b.x - left) < (w + b.w) / 2 + 7 && Math.abs(b.y - top) < 26)
          )
            continue;
          boxes.push({ x: left, y: top, w });
          return { id, x: left, y: top, name, w };
        }
      })
      .filter(Boolean);
  });
</script>

<div class="metro network">
  <svg
    viewBox="0 0 800 384"
    role="img"
    aria-label={feed.stations[from] + ' → ' + feed.stations[to]}
  >
    <defs>
      <pattern
        id="grid"
        width="32"
        height="32"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-35)"
      >
        <rect x="2" y="2" width="28" height="28" rx="5" fill="#222831" stroke="#313943" />
      </pattern>
    </defs>
    <rect width="800" height="384" fill="url(#grid)" />
    {#each [...edges.values()] as edge}
      <polyline
        points={path(edge.pair)}
        stroke={feed.lines[edge.line]}
        opacity=".34"
        stroke-width="4"
      />
    {/each}
    {#each legs.slice(1) as leg, i}
      <polyline
        points={path([legs[i].stops.at(-1), leg.stops[0]])}
        fill="none"
        stroke="#fff"
        stroke-dasharray="4 4"
        stroke-width="3"
      />
    {/each}
    {#each legs as leg}
      <polyline
        points={path(leg.stops)}
        fill="none"
        stroke="#0e1014"
        stroke-width="13"
        stroke-linejoin="round"
      />
      <polyline
        points={path(leg.stops)}
        fill="none"
        stroke={feed.lines[leg.line]}
        stroke-width="9"
        stroke-linejoin="round"
      />
    {/each}
    {#each ids as id}
      <circle
        cx={points[id][0]}
        cy={points[id][1]}
        r={keys.includes(id) ? 11 : active.includes(id) ? 6 : 3}
        fill={id === from || id === to ? '#c0fa72' : active.includes(id) ? 'white' : '#878d96'}
        stroke="#11161e"
        stroke-width="2"
      >
        <title>{feed.stations[id]}</title>
      </circle>
    {/each}
    {#each labels as l}
      <text
        x={l.x}
        y={l.y}
        text-anchor="middle"
        fill={keys.includes(l.id) ? '#fff' : '#c6cdd6'}
        font-size="16"
        font-weight="750"
        paint-order="stroke"
        stroke="#1b2028"
        stroke-width="5"
      >
        {l.name}
      </text>
    {/each}
  </svg>
  <button
    class="map-button"
    aria-label={en ? 'Toggle network view' : 'Масштаб сети'}
    onclick={() => (zoomed = !zoomed)}
  >
    {zoomed ? '+' : '−'}
  </button>
</div>
