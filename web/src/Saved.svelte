<script>
  import { Star, X, ChevronDown } from '@lucide/svelte';
  import feed from './feed.js';
  import { restore } from './saved.js';
  let { from, to, en, choose } = $props();
  const key = 'last-connection.saved.v1.' + (feed.live ? 'barcelona' : 'demo');
  let open = $state(false),
    temporary = $state(false);
  function read() {
    try {
      return restore(localStorage.getItem(key), feed.stations);
    } catch {
      temporary = true;
      return [];
    }
  }
  let items = $state(read());
  function change(next) {
    items = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      temporary = false;
    } catch {
      temporary = true;
    }
  }
  function includes(ids) {
    return items.some((x) => x[0] === ids[0] && x[1] === ids[1]);
  }
  function label(id) {
    return feed.stations[id] + (feed.codes?.[id] ? ' #' + feed.codes[id] : '');
  }
</script>

<div class="saved">
  <button class="summary" aria-expanded={open} onclick={() => (open = !open)}>
    <Star size={15} fill={items.length ? 'currentColor' : 'none'} />
    {en ? 'Favorites' : 'Избранное'}{items.length ? ' · ' + items.length : ''}<ChevronDown
      size={14}
    />
  </button>
  {#if open}
    <div class="actions">
      {#each [[from, to], [from], [to]] as ids, i}
        <button disabled={includes(ids)} onclick={() => change([ids, ...items])}>
          {includes(ids) ? '✓' : '+'}
          {i === 0
            ? en
              ? 'Route'
              : 'Маршрут'
            : i === 1
              ? en
                ? 'Origin'
                : 'Откуда'
              : en
                ? 'Destination'
                : 'Куда'}
        </button>
      {/each}
    </div>
    <small role="status">
      {temporary
        ? en
          ? 'Storage unavailable. Saved for this session only.'
          : 'Хранилище недоступно. Только до перезагрузки.'
        : en
          ? 'Saved in this browser. Current date and time stay selected.'
          : 'В этом браузере. Дата и время останутся выбранными.'}
    </small>
    <div class="entries">
      {#each items as ids, i}
        <div class="entry">
          {#if ids.length === 2}
            <button
              class="pair"
              onclick={() => {
                choose(...ids);
                open = false;
              }}
            >
              {label(ids[0])} → {label(ids[1])}
            </button>
          {:else}
            <div class="single">
              {label(ids[0])}
              <div>
                <button
                  disabled={ids[0] === to}
                  onclick={() => {
                    choose(ids[0], to);
                    open = false;
                  }}
                >
                  {en ? 'From' : 'Откуда'}
                </button>
                <button
                  disabled={ids[0] === from}
                  onclick={() => {
                    choose(from, ids[0]);
                    open = false;
                  }}
                >
                  {en ? 'To' : 'Куда'}
                </button>
              </div>
            </div>
          {/if}
          <button
            class="remove"
            aria-label={(en ? 'Remove ' : 'Удалить ') + ids.map(label).join(' → ')}
            onclick={() => change(items.filter((_, index) => index !== i))}
          >
            <X size={15} />
          </button>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .saved {
    grid-column: 1/-1;
    min-width: 0;
    font-size: 13px;
    margin-top: 12px;
  }
  .summary {
    gap: 7px;
    color: var(--lime);
    font-weight: 650;
    padding: 4px 0;
  }
  .actions,
  .entry,
  .single div {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .actions {
    margin: 10px 0;
  }
  .actions button,
  .single button {
    background: #292f37;
    padding: 8px;
    border-radius: 8px;
    font-size: 12px;
  }
  .entries {
    max-height: 225px;
    overflow: auto;
  }
  .entry {
    border-top: 1px solid var(--line);
    align-items: center;
    padding: 7px 0;
    margin-top: 6px;
  }
  .single,
  .pair {
    flex: 1;
    text-align: left;
    overflow-wrap: anywhere;
    min-width: 0;
    justify-content: start;
    padding: 5px 0;
  }
  .single div {
    margin-top: 5px;
  }
  .remove {
    color: var(--dim);
    padding: 8px;
  }
</style>
