<script>
  import { tick } from 'svelte';
  import { Bus, TrainFront, TramFront, X, Search } from '@lucide/svelte';
  import feed from './feed.js';
  let { en, from = $bindable(), to = $bindable(), modes } = $props();
  let dialog, input;
  let origin = $state(true),
    query = $state(''),
    kind = $state('all');
  const normalize = (s) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const paths = new Map();
  for (const trip of feed.trips) {
    for (const { id } of trip.calls) {
      if (!paths.has(id)) paths.set(id, new Set());
      paths.get(id).add(trip.line);
    }
  }
  const stops = Object.entries(feed.stations)
    .map(([id, name]) => {
      const lines = [...paths.get(id)].sort();
      return {
        id,
        name,
        lines,
        mode: feed.kinds[id],
        text: normalize([name, feed.codes[id] || '', ...lines].join(' ')),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  let list = $derived.by(() => {
    const words = normalize(query).split(' ');
    return stops
      .filter(
        (s) =>
          s.id !== (origin ? to : from) &&
          modes.includes(s.mode) &&
          (kind === 'all' || s.mode === kind) &&
          words.every((w) => s.text.includes(w)),
      )
      .sort(
        (a, b) =>
          Number(feed.codes[b.id] === query.trim()) - Number(feed.codes[a.id] === query.trim()),
      )
      .slice(0, 60);
  });
  async function open(isOrigin) {
    origin = isOrigin;
    query = '';
    kind = 'all';
    dialog.showModal();
    await tick();
    input.focus();
  }
  function choose(id) {
    if (origin) from = id;
    else to = id;
    dialog.close();
  }
</script>

{#each [true, false] as start}
  <button class="stop current" onclick={() => open(start)}>
    <span class={['marker', { square: !start }]}></span>
    <span>
      {start ? (en ? 'From' : 'Откуда') : en ? 'To' : 'Куда'} · {feed.kinds[start ? from : to] ===
      'bus'
        ? 'Bus #' + feed.codes[start ? from : to]
        : feed.kinds[start ? from : to] === 'rail'
          ? 'Renfe'
          : 'Metro'}
    </span>
    <b>{feed.stations[start ? from : to]}</b>
  </button>
{/each}
<dialog bind:this={dialog} aria-label={en ? 'Find a stop' : 'Поиск остановки'}>
  <div class="row">
    <h2>{origin ? (en ? 'From' : 'Откуда') : en ? 'To' : 'Куда'}</h2>
    <button aria-label={en ? 'Close' : 'Закрыть'} onclick={() => dialog.close()}>
      <X size={20} />
    </button>
  </div>
  <div class="search">
    <Search size={18} /><input
      bind:this={input}
      bind:value={query}
      type="search"
      placeholder={en ? 'Name, stop ID or line' : 'Название, номер остановки или линия'}
      onkeydown={(e) => {
        if (e.key === 'Enter' && list.length) choose(list[0].id);
      }}
    />
  </div>
  <div class="types">
    {#each ['all', ...modes] as mode}
      <button aria-pressed={kind === mode} onclick={() => (kind = mode)}>
        {mode === 'all'
          ? en
            ? 'All'
            : 'Все'
          : mode === 'rail'
            ? 'Renfe'
            : mode === 'bus'
              ? en
                ? 'Bus'
                : 'Автобус'
              : en
                ? 'Metro'
                : 'Метро'}
      </button>
    {/each}
  </div>
  {#key query + kind}
    <div class="results">
      {#each list as item}
        <button onclick={() => choose(item.id)}>
          {#if item.mode === 'bus'}<Bus size={20} />{:else if item.mode === 'rail'}<TrainFront
              size={20}
            />{:else}<TramFront size={20} />{/if}
          <div>
            {item.name}<small>
              {feed.codes[item.id] ? '#' + feed.codes[item.id] + ' · ' : ''}{item.lines.join(' · ')}
            </small>
          </div>
        </button>
      {:else}<p>{en ? 'No matching stops' : 'Остановок не найдено'}</p>{/each}
    </div>
  {/key}
</dialog>

<style>
  .current {
    width: 100%;
    text-align: left;
    padding-right: 54px;
  }
  .current b {
    display: block;
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  dialog {
    background: #181c22;
    color: white;
    border: 1px solid #38404c;
    border-radius: 20px;
    padding: 20px;
    width: min(470px, 94vw);
    margin: auto;
  }
  dialog::backdrop {
    background: #080b10ba;
    backdrop-filter: blur(5px);
  }
  .search,
  .types {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 14px 0;
  }
  .search {
    padding: 12px;
    border: 1px solid #414957;
    border-radius: 12px;
    background: #11141a;
  }
  input {
    width: 100%;
    min-width: 0;
    cursor: text;
    font-size: 14px;
  }
  .results {
    height: min(45vh, 380px);
    overflow: auto;
  }
  .results button {
    width: 100%;
    justify-content: start;
    gap: 15px;
    text-align: left;
    padding: 11px 6px;
    border-bottom: 1px solid #303741;
    font-size: 14px;
  }
  .results button:hover {
    background: #222a31;
  }
  small {
    margin-top: 3px;
  }
  .types button {
    font-size: 13px;
    border-radius: 8px;
    background: #292f37;
    padding: 7px;
    flex: 1;
  }
  .types button[aria-pressed='true'] {
    color: var(--lime);
    background: #28362c;
  }
</style>
