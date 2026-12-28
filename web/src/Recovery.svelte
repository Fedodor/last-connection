<script>
  import { ChevronDown, Waypoints } from '@lucide/svelte';
  import { clock } from './route.js';
  import feed from './feed.js';

  let { en, trip, result, index, duration } = $props();
  let opened = $state(false);
  let delay = $state(1);
  const display = (t) => clock(t) + (t >= 1440 ? ' (+1)' : '');
  let rescue = $derived(opened ? result.recover(trip, index, delay) : null);
  let missed = $derived(trip.legs[index + 1]);
</script>

<div class="rescue">
  <button class="toggle" aria-expanded={opened} onclick={() => (opened = !opened)}>
    <Waypoints size={15} />
    {en ? 'What if I miss' : 'Если пропущу'}
    {missed.line}
    {en ? 'at' : 'в'}
    {display(missed.start)}?
    <ChevronDown size={15} />
  </button>
  {#if opened}
    <section>
      <div class="picker">
        {en ? 'Late by' : 'Опоздание'}
        {#each [1, 5, 10, 15] as n}
          <button aria-pressed={delay === n} onclick={() => (delay = n)}>
            {n}
            {en ? 'min' : 'мин'}
          </button>
        {/each}
      </div>
      <div aria-live="polite">
        <p>
          {en ? 'Ready at' : 'На месте посадки'}
          {feed.stations[missed.stops[0]]} · {display(missed.start + delay)}
        </p>
        {#if rescue}
          <strong>{en ? 'Arrive at' : 'Прибытие в'} {display(rescue.end)}</strong>
          {#each rescue.legs as leg, i}
            {#if i}
              <p>
                {en ? 'Transfer' : 'Переход'}
                {rescue.transfers[i - 1].estimated ? '≈' : ''}{duration(
                  rescue.transfers[i - 1].walk,
                )}
              </p>
            {/if}
            <div class="ride">
              <b>{feed.modes?.[leg.line] === 'bus' ? '≈' : ''}{leg.line}</b>
              <div>
                {display(leg.start)}
                {feed.stations[leg.stops[0]]} → {display(leg.end)}
                {feed.stations[leg.stops.at(-1)]}
                {#if leg.headsign}<p>{en ? 'Towards' : 'В сторону'} {leg.headsign}</p>{/if}
              </div>
            </div>
          {/each}
        {:else}
          <p class="none">
            {en
              ? 'No later route found from this platform in the selected timetable.'
              : 'С этого места посадки более поздний маршрут в выбранном расписании не найден.'}
          </p>
        {/if}
      </div>
    </section>
  {/if}
</div>

<style>
  .rescue {
    min-width: 0;
  }
  .toggle {
    font-weight: 650;
    font-size: 13px;
    color: var(--lime);
    padding: 4px 0;
    gap: 7px;
    flex-wrap: wrap;
  }
  .toggle[aria-expanded='true'] :global(svg:last-child) {
    transform: rotate(180deg);
  }
  section {
    margin: 8px 0;
    padding: 14px;
    background: #11151a;
    border-radius: 12px;
  }
  .picker,
  .ride {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .picker {
    font-size: 12px;
  }
  .picker button {
    padding: 6px 9px;
    border-radius: 7px;
    background: #292f37;
  }
  .picker button[aria-pressed='true'] {
    color: var(--lime);
    background: #28362c;
  }
  .ride {
    align-items: baseline;
    flex-wrap: nowrap;
    margin-top: 8px;
    color: #eef2f8;
  }
  .ride b {
    color: var(--lime);
  }
  p {
    margin: 8px 0;
    font-size: 13px;
  }
  strong {
    font:
      700 15px 'Manrope Variable',
      sans-serif;
    letter-spacing: 0;
  }
  .none {
    color: #ffc081;
  }
</style>
