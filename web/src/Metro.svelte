<script>
  import feed from './timetable.json';
  let { journey, from, to, en, zoomed = $bindable(false) } = $props();
  const coords = {
    PAR: [119, 306, 0, 34],
    DRA: [265, 306, 14, 25],
    LIC: [331, 240, 17, 14],
    CAT: [393, 178, 0, -23],
    PAS: [328, 113, 18, -7],
    DIA: [272, 57, -19, 3],
    URG: [82, 119, 0, -18],
    UNI: [216, 178, 0, 28],
    URQ: [501, 178, 20, 22],
    ARC: [577, 102, 0, -19],
    JAU: [501, 245, 16, 5],
    BAR: [501, 310, -17, 7],
    CIU: [688, 269, 0, 36],
    MAR: [691, 102, 0, -25],
  };
  const tracks = {
    L1: 'M-180 -143 L132 169 Q141 178 154 178 H491 Q501 178 509 170 L569 110 Q577 102 589 102 H1000',
    L4: 'M501 0 V310 L688 269 L820 137',
    L3: 'M35 -180 L393 178 L273 298 Q265 306 253 306 H-200',
  };
  const path = (ids) => ids.map((id) => coords[id].slice(0, 2).join(',')).join(' ');
  let legs = $derived(journey?.legs ?? []);
  let active = $derived(legs.flatMap((leg) => leg.stops));
  let markers = $derived(
    Object.entries(coords).map(([id, [x, y, dx, dy]]) => {
      const end = id === from || id === to;
      const transfer = journey?.transfers.some((t) => id === t.id);
      const color = active.includes(id) || end ? '#f5f8ff' : '#a2aab5';
      return { id, x, y, dx, dy, end, transfer, color };
    }),
  );
  let frame = $derived.by(() => {
    if (!zoomed || !active.length) return '0 0 800 399';
    const xs = active.map((id) => coords[id][0]),
      ys = active.map((id) => coords[id][1]);
    const width = Math.max(
      350,
      Math.max(...xs) - Math.min(...xs) + 168,
      (Math.max(...ys) - Math.min(...ys) + 120) * 2,
    );
    return [
      (Math.min(...xs) + Math.max(...xs) - width) / 2,
      (Math.min(...ys) + Math.max(...ys) - width / 2) / 2,
      width,
      width / 2,
    ].join(' ');
  });
</script>

<div class="metro">
  <svg
    preserveAspectRatio="xMidYMid slice"
    viewBox={frame}
    role="img"
    aria-label={(en ? 'Schematic route' : 'Схема маршрута') +
      ' · ' +
      feed.stations[from] +
      ' — ' +
      feed.stations[to]}
  >
    <defs>
      <pattern
        id="grid"
        width="31"
        height="31"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(-36)"
      >
        <rect
          x="1.5"
          y="1.5"
          width="28"
          height="28"
          rx="5"
          fill="#222831"
          stroke="#313943"
          stroke-width="1.1"
        />
        <rect x="8" y="8" width="15" height="15" rx="2" fill="none" stroke="#2b323c" />
      </pattern>
      <pattern
        id="old"
        width="47"
        height="50"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(19)"
      >
        <path
          d="M1 1h16v16H1zM19 1h27v29H19zM1 20h15v29H1zM20 33h26v16H20z"
          fill="#232933"
          stroke="#333b45"
        />
      </pattern>
      <pattern id="sea" width="16" height="16" patternUnits="userSpaceOnUse">
        <path d="M0 8q4 -3 8 0t8 0" fill="none" stroke="#315572" stroke-width=".6" />
      </pattern>
      <linearGradient id="fade" x2="0" y2="1">
        <stop stop-color="#0e1118" stop-opacity=".12" /><stop
          offset="1"
          stop-color="#111820"
          stop-opacity=".26"
        />
      </linearGradient>
      <path
        id="coast"
        d="M209 520L348 367 370 385 396 355 381 342 397 322 433 351 449 336 507 385 529 358 480 313 514 276 596 341 609 327 575 294 638 241 675 269 712 236 683 215 897 47V600H200Z"
      />
    </defs>
    <rect x="-400" y="-400" width="1600" height="1200" fill="#171c24" />
    <rect x="-400" y="-400" width="1600" height="1200" fill="url(#grid)" />
    <path
      d="M107 294L279 144 427 170 495 132 585 256 361 422Z"
      fill="url(#old)"
      stroke="#414955"
      stroke-width="3"
    />
    <g stroke="#404957" stroke-width="3" fill="none">
      <path
        d="M0 255L410 -45M0 122L270 -76M169 414L797 -50 M277 426 L836 20 M-34 51L437 423M414 -30L714 353M382 -20L602 259 M5 10L347 413"
      />
      <path
        d="M-20 354L786 78M113 400L743 -60M311 400L399 177 236 -20M0 177 L838 177"
        stroke-width="5"
      />
    </g>
    <path
      d="M-38 322L40 305 114 361 137 420H-38ZM530 239L570 204 622 239 573 282ZM608 46L641 23 675 66 641 92Z"
      fill="#243f39"
      stroke="#35544b"
      stroke-width="3"
    />
    <use href="#coast" fill="#132c40" stroke="#425565" stroke-width="4" />
    <use href="#coast" fill="url(#sea)" opacity=".55" />
    <rect width="800" height="399" fill="url(#fade)" />
    <g
      class="districts"
      fill="#8893a2"
      opacity=".8"
      font-size="12"
      font-weight="700"
      letter-spacing="3"
    >
      <text x="44" y="57">EIXAMPLE</text><text x="160" y="255">EL RAVAL</text>
      <text x="398" y="277">EL BORN</text>
      <text x="555" y="46">FORT PIENC</text>
      <text x="626" y="363" fill="#80b0cb" font-size="11" transform="rotate(-30 626 363)">
        MEDITERRANI
      </text>
    </g>
    {#each Object.entries(tracks) as [line, d]}
      <path {d} stroke={feed.lines[line]} opacity=".32" stroke-width="5" fill="none" />
    {/each}
    {#each legs as leg}
      <polyline
        points={path(leg.stops)}
        fill="none"
        stroke="#12151b"
        stroke-width="13"
        stroke-linejoin="round"
      />
      <polyline
        points={path(leg.stops)}
        fill="none"
        stroke={feed.lines[leg.line]}
        stroke-width="8"
        stroke-linejoin="round"
      />
    {/each}
    {#each markers as { id, x, y, dx, dy, end, transfer, color }}
      <g transform={'translate(' + x + ' ' + y + ')'}>
        {#if end}
          <circle r="23" fill="#c1fa72" opacity=".18" />
          <circle r="13" fill="#c1fa72" stroke="#141a20" stroke-width="3" />
          <circle r="5" fill="#13171d" />
        {:else}
          <circle r={transfer ? 11 : 6} fill={color} stroke="#14191f" stroke-width="3" />
          {#if transfer}<circle r="5" fill="#14191f" />{/if}
        {/if}
        <text
          x={dx}
          y={dy}
          text-anchor={dx < 0 ? 'end' : dx > 0 ? 'start' : 'middle'}
          stroke="#1b2028"
          stroke-linejoin="round"
          stroke-width="5"
          paint-order="stroke"
          font-size={end || transfer ? '20' : '16'}
          font-weight={end || transfer ? 800 : 650}
          fill={color}
        >
          {feed.stations[id]}
        </text>
      </g>
    {/each}
  </svg>
  <button
    class="map-button"
    aria-label={en ? 'Toggle route zoom' : 'Масштаб маршрута'}
    aria-pressed={zoomed}
    onclick={() => (zoomed = !zoomed)}
  >
    {#if zoomed}−{:else}+{/if}
  </button>
</div>
