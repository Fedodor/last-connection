<script>
  import { onDestroy } from 'svelte';
  import { Radio, RefreshCw } from '@lucide/svelte';
  import { boardingPoints, barcelona, spare } from './arrivals.js';
  import feed from './feed.js';
  let { trip, date, buffer, en, duration } = $props();
  let points = $derived(boardingPoints(feed, trip));
  let selected = $state(0),
    open = $state(false),
    loading = $state(false),
    error = $state(false),
    data = $state(null),
    now = $state(0);
  let point = $derived(points[selected]);
  let rows = $derived(
    data?.rows
      .filter(([at, line]) => line === point.line && at >= now)
      .map((row) => ({ row, margin: spare(point, row, date, buffer) })) ?? [],
  );
  let timer, controller;
  function stop() {
    clearInterval(timer);
    controller?.abort();
  }
  onDestroy(stop);
  async function refresh() {
    stop();
    loading = true;
    error = false;
    data = null;
    controller = new AbortController();
    const { signal } = controller;
    try {
      const response = await fetch('/api/v1/arrivals/' + point.mode + '/' + point.code, {
        headers: { 'X-Last-Connection': '1' },
        signal,
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (signal.aborted) return;
      data = result;
      now = Math.floor(Date.now() / 1000);
      timer = setInterval(() => {
        now = Math.floor(Date.now() / 1000);
        if (now >= data.updated + 60) stop();
      }, 1000);
    } catch {
      if (!signal.aborted) error = true;
    } finally {
      if (!signal.aborted) loading = false;
    }
  }
</script>

{#if points.length}
  <section class="board">
    <button
      class="show"
      aria-expanded={open}
      onclick={() => {
        open = !open;
        if (open) refresh();
        else stop();
      }}
    >
      <Radio size={16} />
      {en ? 'TMB arrivals now' : 'Прибытия TMB сейчас'}
    </button>
    {#if open}
      <div class="controls">
        <select
          aria-label={en ? 'Arrival stop' : 'Остановка прибытия'}
          value={selected}
          onchange={(e) => {
            selected = Number(e.currentTarget.value);
            refresh();
          }}
        >
          {#each points as p, i}
            <option value={i}>
              {p.line} · {p.station} · {p.transfer
                ? en
                  ? 'transfer'
                  : 'пересадка'
                : en
                  ? 'boarding'
                  : 'посадка'}
            </option>
          {/each}
        </select>
        <button disabled={loading} onclick={refresh} aria-label={en ? 'Refresh' : 'Обновить'}>
          <RefreshCw size={16} />
        </button>
      </div>
      <div aria-live="polite">
        {#if loading}<p>{en ? 'Checking TMB…' : 'Запрашиваем данные TMB…'}</p>
        {:else if error}<p>
            {en
              ? 'No connection to TMB. Schedule still available.'
              : 'Не удалось получить прогноз TMB. Расписание доступно.'}
          </p>
        {:else if data}
          {#if now >= data.updated + 60 || now < data.updated - 5}
            <p>
              {en ? 'Forecast expired. Refresh to check again.' : 'Прогноз устарел. Обнови данные.'}
            </p>
          {:else}
            <p>
              {en ? 'Updated' : 'Обновлено'}
              {barcelona(data.updated).join(' · ')} · {en
                ? 'Barcelona time, independent of trip date'
                : 'по Барселоне, независимо от даты поездки'}
            </p>
            {#each rows as { row, margin }}
              <div class="prediction">
                <b>{barcelona(row[0])[1]}</b>
                {row[1]} → {row[2]}
                {#if margin !== null}
                  <span class={{ tight: margin < 300 }}>
                    {margin < 0 ? (en ? 'Short by' : 'Не хватает') : en ? 'Spare' : 'Запас'}
                    {duration(Math.abs(margin) / 60)}
                  </span>
                {/if}
              </div>
            {:else}<p>
                {en
                  ? 'No upcoming predictions for this line.'
                  : 'Для этой линии пока нет прогнозов.'}
              </p>{/each}
            <p>
              {en
                ? 'Check the direction. Predictions do not identify your exact trip.'
                : 'Сверь направление. Точный рейс по прогнозу определить нельзя.'}
              {#if point.transfer}{en
                  ? 'Margins assume the next ride runs on schedule and include your walk and buffer.'
                  : 'Расчёт учитывает переход и резерв. Следующий рейс считается по расписанию.'}{/if}
            </p>
          {/if}
        {/if}
      </div>
    {/if}
  </section>
{/if}

<style>
  .board {
    font-size: 13px;
    border-top: 1px solid var(--line);
    padding-top: 12px;
    margin-top: 12px;
  }
  .show,
  b {
    color: var(--lime);
  }
  .show,
  .controls,
  .prediction {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .show {
    font-weight: 700;
  }
  .controls {
    margin: 10px 0;
  }
  .controls button,
  select {
    background: #292f37;
    padding: 9px;
    border-radius: 8px;
  }
  select {
    min-width: 0;
    flex: 1;
  }
  p {
    color: var(--dim);
    margin: 7px 0;
  }
  .prediction {
    flex-wrap: wrap;
    margin: 8px 0;
  }
  span {
    margin-left: auto;
    color: var(--lime);
  }
  .tight {
    color: #ffc081;
  }
</style>
