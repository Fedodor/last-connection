<script>
  import {
    ArrowDownUp,
    Clock3,
    Footprints,
    Minus,
    Plus,
    ChevronDown,
    MapPin,
    RotateCcw,
    Info,
    ArrowRight,
    CalendarDays,
    TrainFront,
    ArrowUpRight,
  } from '@lucide/svelte';
  import { plan, clock } from './route.js';
  import feed from './feed.js';
  import { evening } from './arrivals.js';
  import Arrivals from './Arrivals.svelte';
  import Recovery from './Recovery.svelte';
  import Install from './Install.svelte';
  import Saved from './Saved.svelte';
  import StopPicker from './StopPicker.svelte';
  import Streets from './Streets.svelte';
  let street = $state(false),
    unavailable = $state(false);
  import Network from './Network.svelte';
  const live = feed.live;
  const initialFrom = live ? 'P.6660210' : 'PAR',
    initialTo = live ? 'P.6660129' : 'MAR';
  const today = evening(Date.now() / 1000);
  const firstDay = live
    ? today >= feed.first && today <= feed.last
      ? today
      : feed.first
    : '2026-11-12';
  function duration(n) {
    const sec = Math.round(n * 60);
    const m = Math.floor(sec / 60),
      r = sec % 60;
    return [m || !r ? m + ' ' + unit : '', r ? r + t.seconds : ''].filter(Boolean).join(' ');
  }
  import Metro from './Metro.svelte';

  import { messages, languages, initialLanguage, saveLanguage } from './i18n.js';
  let lang = $state(initialLanguage());
  let t = $derived(messages[lang]);
  let from = $state(initialFrom),
    to = $state(initialTo),
    date = $state(firstDay);
  let zoomed = $state(false);
  let time = $state(1410),
    buffer = $state(0),
    choice = $state('last');
  const available = live
    ? ['metro', 'bus', 'rail'].filter((m) => Object.values(feed.modes).includes(m))
    : [];
  let allowWalks = $state(true);
  let modes = $state([...available]);
  let result = $derived(plan(feed, from, to, date, time, buffer, live ? modes : null, allowWalks));
  function example(a, b) {
    reset();
    from = a;
    to = b;
    time = 1320;
  }
  function toggle(mode) {
    modes = modes.includes(mode) ? modes.filter((m) => m !== mode) : [...modes, mode];
  }
  let missed = $derived(!!result && result.wait < 0);
  let serviceDate = $derived(
    date && !Number.isNaN(Date.parse(date))
      ? new Date(date + 'T12:00Z').toLocaleDateString(t.locale, {
          timeZone: 'UTC',
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '—',
  );
  let selected = $derived(result?.[choice] ? choice : 'last');
  let trip = $derived(result?.[selected]);
  let wait = $derived(trip ? Math.floor(trip.first.start) - time : 0);
  let title = $derived(
    selected === 'safer' ? t.saferTitle : selected === 'next' ? t.earlyTitle : null,
  );
  let end = $derived(trip?.end);
  let transfer = $derived(result?.rejected && feed.stations[result.rejected.id]);
  let unit = $derived(t.minutes);
  const start = live ? 1200 : 1350,
    finish = live ? 1739 : 1530;
  const stations = Object.entries(feed.stations).sort((a, b) => a[1].localeCompare(b[1]));
  function reset() {
    allowWalks = true;
    modes = [...available];
    from = initialFrom;
    to = initialTo;
    date = firstDay;
    time = 1410;
    buffer = 0;
    choice = 'last';
    zoomed = false;
    unavailable = false;
  }
  function useSaved(a, b) {
    from = a;
    to = b;
    choice = 'last';
    if (live) modes = [...new Set([...modes, feed.kinds[a], feed.kinds[b]])];
  }
  function swap() {
    [from, to] = [to, from];
  }
  $effect(() => {
    document.documentElement.lang = lang;
  });
</script>

<svelte:head>
  <meta name="description" content={t.description} />
</svelte:head>
<header>
  <div class="wrap bar">
    <div class="brand">
      <svg
        viewBox="0 0 42 42"
        width="38"
        height="38"
        fill="none"
        stroke="currentColor"
        stroke-width="4"
        aria-hidden="true"
      >
        <rect x="1" y="1" width="40" height="40" rx="12" fill="currentColor" stroke="none" />
        <path d="M10 29h5q2 0 4-4l5-10q1-2 4-2h4" stroke="#101214" stroke-linecap="round" />
        <circle cx="11" cy="13" r="3" fill="#101214" stroke="none" /><circle
          cx="31"
          cy="29"
          r="3"
          fill="#101214"
          stroke="none"
        />
      </svg>Last Connection
    </div>
    <div class="city"><MapPin size={16} /> Barcelona</div>
    <Install {t} />
    <label class="lang">
      {lang.toUpperCase()}<ChevronDown size={13} />
      <select
        aria-label={t.language}
        value={lang}
        onchange={(event) => {
          lang = event.currentTarget.value;
          saveLanguage(lang);
        }}
      >
        {#each Object.entries(languages) as [code, name]}<option value={code} lang={code}>
            {name}
          </option>{/each}
      </select>
    </label>
  </div>
</header>
<main class={['wrap', { live }]}>
  <div class={['headline', { missed }]}>
    <div aria-live="polite">
      <div class="eyebrow">
        <i></i>{!result
          ? t.outside
          : missed
            ? t.tooLate
            : (title ?? (live ? t.nightTitle : t.last))}
      </div>
      <h1>
        {#if !result}{live ? t.noRoute : t.chooseDate}
        {:else if missed}{t.lateBy}
          <em>{duration(time - trip.first.start)}</em>
        {:else if !wait}{t.boardNow}
        {:else}{t.canStay} <em>{wait} {unit}</em>{/if}
      </h1>
      {#if result}
        <p>
          {selected === 'last' ? t.lastFrom : t.selectedFrom} <b>{feed.stations[from]}</b>
          {t.leavesAt}
          <b>{clock(trip.first.start)}{trip.first.start >= 1440 ? ' (+1)' : ''}</b>
        </p>
      {:else}<p>
          {live ? t.noTrips : t.demoDates}
        </p>{/if}
    </div>
    <span class="demo">
      <Info size={15} />{live
        ? (available.includes('rail') ? 'TMB + Renfe · ' : 'TMB · ') +
          feed.first +
          ' — ' +
          feed.last
        : t.simulated}
    </span>
  </div>
  {#if live && today > feed.last}
    <p role="status" style="color:#ffc081;margin-bottom:16px">
      {t.expired}
    </p>
  {/if}
  <div class="layout">
    <section class="panel controls">
      <div class="row heading">
        <h2>{t.yourTrip}</h2>
        <button
          class="reset"
          onclick={() => {
            street = false;
            reset();
          }}
        >
          <RotateCcw size={14} />{t.reset}
        </button>
      </div>
      {#if live}
        <div class="modes">
          {#each available as mode}
            <button
              aria-pressed={modes.includes(mode)}
              disabled={feed.kinds[from] === mode || feed.kinds[to] === mode}
              onclick={() => toggle(mode)}
            >
              {mode === 'metro' ? t.metro : mode === 'bus' ? t.bus : 'Renfe'}
            </button>
          {/each}
        </div>
      {/if}
      <div class="stops">
        {#if live}<StopPicker {t} {modes} bind:from bind:to />{:else}
          {#each [true, false] as origin}
            <label class="stop">
              <span class={['marker', { square: !origin }]}></span>
              <span>{origin ? t.from : t.to}</span>
              <select
                value={origin ? from : to}
                onchange={(event) => {
                  if (origin) from = event.currentTarget.value;
                  else to = event.currentTarget.value;
                }}
              >
                {#each stations as [id, name]}<option
                    value={id}
                    disabled={id === (origin ? to : from)}
                  >
                    {name}
                  </option>{/each}
              </select>
              <ChevronDown size={16} />
            </label>
          {/each}
        {/if}<button class="swap" aria-label={t.swap} onclick={swap}>
          <ArrowDownUp size={17} />
        </button>
      </div>
      <Saved {from} {to} {t} choose={useSaved} />
      <label class="row date">
        <span><CalendarDays size={17} />{t.date}</span>
        <span class="date-field">
          {serviceDate}<ChevronDown size={14} />
          <input
            type="date"
            min={live ? feed.first : '2026-01-01'}
            max={live ? feed.last : '2027-12-31'}
            bind:value={date}
            aria-label={t.date}
          />
        </span>
      </label>
      <div class="when">
        <div class="row">
          <label for="slider"><Clock3 size={17} />{t.ready}</label><strong>
            {clock(time)}{#if time >= 1440}<sup>+1</sup>{/if}
          </strong>
        </div>
        <input
          id="slider"
          type="range"
          min={start}
          max={finish}
          step="1"
          bind:value={time}
          aria-valuetext={clock(time)}
          style={'--progress:' + ((time - start) / (finish - start)) * 100 + '%'}
        />
        <div class="row ticks">
          <span>{clock(start)}</span><span>{clock(Math.floor((start + finish) / 2))}</span><span>
            {clock(finish)}
          </span>
        </div>
        <div class="steps">
          {#each [-10, 5, 10, 15] as step}
            <button
              disabled={step > 0 ? time === finish : time === start}
              onclick={() => (time = Math.min(finish, Math.max(start, time + step)))}
            >
              {step > 0 ? '+' : '−'}{Math.abs(step)}
              {unit}
            </button>
          {/each}
        </div>
      </div>
      <div class="row buffer">
        <span><Footprints size={18} />{t.buffer}</span>
        <div class="counter">
          <button aria-label={t.lessBuffer} disabled={!buffer} onclick={() => buffer--}>
            <Minus size={16} />
          </button>
          <b>{buffer} {unit}</b>
          <button
            aria-label={t.moreBuffer}
            disabled={buffer === 10 || !trip?.transfers.length}
            onclick={() => buffer++}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <small>
        {trip?.transfers.length ? t.bufferHint : t.onlyChanges}
      </small>
      {#if live}
        <label class="walk-rule">
          <input type="checkbox" bind:checked={allowWalks} />{t.allowWalks}
        </label>
        <div class="samples">
          {#if feed.stations['2.80.692816']}<button
              onclick={() => example('2.80.692816', initialTo)}
            >
              T2B → Marina
            </button>{/if}
          {#if feed.stations['rail:71701']}<button
              onclick={() => example(initialFrom, 'rail:71701')}
            >
              Paral·lel → Sitges
            </button>{/if}
        </div>
        <div class="notice">
          {t.notice}
        </div>
      {:else}<button
          class="example"
          onclick={() => {
            reset();
            to = 'CIU';
          }}
        >
          <TrainFront size={16} />{t.example}<ArrowRight size={16} />
        </button>{/if}
    </section>
    <section class={['panel route', { missed }]}>
      {#if live}
        {#if location.protocol !== 'file:'}
          <div class="map-choice">
            <button
              aria-pressed={!street}
              onclick={() => {
                street = false;
                unavailable = false;
              }}
            >
              {t.diagram}
            </button>
            <button
              aria-pressed={street}
              onclick={() => {
                street = true;
                unavailable = false;
              }}
            >
              {t.street}
            </button>
            <small role="status">
              {unavailable ? t.mapError : street ? t.legend : t.tiles}
            </small>
          </div>
        {/if}
        {#if street}
          <Streets
            {modes}
            choose={useSaved}
            {trip}
            {from}
            {to}
            {t}
            fail={() => {
              unavailable = true;
              street = false;
            }}
          />
        {:else}<Network journey={trip} {from} {to} {t} bind:zoomed />{/if}
      {:else}<Metro journey={trip} {from} {to} {t} bind:zoomed />{/if}
      {#if trip}
        <div class="itinerary">
          <div class="row option-row">
            <div class="options">
              <button
                aria-pressed={selected === 'last'}
                class={{ selected: selected === 'last' }}
                onclick={() => (choice = 'last')}
              >
                {t.last}
              </button>
              <button
                aria-pressed={selected === 'next'}
                class={{ selected: selected === 'next' }}
                disabled={missed}
                onclick={() => (choice = 'next')}
              >
                {t.earliest}
              </button>
              {#if result.safer}
                <button
                  aria-pressed={selected === 'safer'}
                  class={{ selected: selected === 'safer' }}
                  onclick={() => (choice = 'safer')}
                >
                  {t.safer}
                </button>
              {/if}
            </div>
            <span class="duration"><Clock3 size={15} />{duration(end - trip.first.start)}</span>
          </div>
          {#if result.safer && selected !== 'next'}
            <div class="margin-note">
              {#if selected === 'safer'}
                {t.saferHint}
              {:else}
                {t.saferAt}
                <b>
                  {clock(result.safer.first.start)}{result.safer.first.start >= 1440 ? ' (+1)' : ''}
                </b>
                · {t.arrive}
                {clock(result.safer.end)}{result.safer.end >= 1440 ? ' (+1)' : ''}
              {/if}
            </div>
          {/if}
          <div class="journey">
            <strong>
              {clock(trip.first.start)}{#if trip.first.start >= 1440}<sup>+1</sup>{/if}
            </strong>
            {#each trip.legs as leg, i}
              {#if i}
                <span class="walk">
                  <Footprints size={16} />{trip.transfers[i - 1].estimated ? '≈' : ''}{duration(
                    trip.transfers[i - 1].walk,
                  )}
                </span>
              {/if}
              <span class="track" style={'--line:' + feed.lines[leg.line]}>
                <b>{live && feed.modes[leg.line] === 'bus' ? '≈' : ''}{leg.line}</b>
              </span>
            {/each}
            <strong>
              {clock(end)}{#if end >= 1440}<sup>+1</sup>{/if}
            </strong>
          </div>
          <div class="row endpoints">
            <span>{feed.stations[from]}</span><span>{feed.stations[to]}</span>
          </div>
          {#if live}
            <div class="legs">
              {#each trip.legs as leg}
                <div>
                  <b style={'border-color:' + feed.lines[leg.line]}>
                    {feed.modes[leg.line] === 'rail'
                      ? 'Renfe'
                      : feed.modes[leg.line] === 'bus'
                        ? t.busEstimate
                        : t.metro}
                    {leg.line}
                  </b>
                  <div class="directions">
                    {feed.stations[leg.stops[0]]} → {feed.stations[leg.stops.at(-1)]}
                    {#if leg.headsign}<small>
                        {t.towards}
                        {leg.headsign}
                      </small>{/if}
                  </div>
                  <small>{clock(leg.start)} → {clock(leg.end)}</small>
                </div>
              {/each}
            </div>
          {/if}
          {#if live && (location.origin === 'http://127.0.0.1:8765' || (feed.arrivals && location.protocol === 'https:'))}
            {#key trip}<Arrivals {trip} {date} {buffer} {t} {duration} />{/key}
          {/if}
          <div class="explain">
            {#if missed && result.rejected}
              <Info size={17} /><span>
                {t.shortfall
                  .replace('{duration}', duration(buffer - result.rejected.margin))
                  .replace('{stop}', () => transfer)}
              </span>
            {:else if missed}
              <Info size={17} /><span>
                {t.lastMissed}
              </span>
            {:else if trip.transfers.length}
              <div class="changes">
                {#each trip.transfers as change, index}
                  <div class="change">
                    <TrainFront size={17} /><b>
                      {change.estimated ? '≈ ' : ''}{change.from !== change.id
                        ? feed.stations[change.from] + ' → '
                        : ''}{feed.stations[change.id]}
                    </b>
                    <span>{clock(change.arrival)} → {clock(change.departure)}</span>
                    <span class={{ tight: change.margin - buffer < 5 }}>
                      {t.spareTime}
                      {duration(change.margin - buffer)}
                    </span>
                  </div>
                  {#key trip}
                    <Recovery {trip} {index} {result} {t} {duration} />
                  {/key}
                {/each}
              </div>
            {:else}
              <ArrowRight size={17} />{t.direct}
            {/if}
          </div>
        </div>
      {:else}<p class="empty">{t.unavailable}</p>{/if}
    </section>
  </div>
  <footer>
    <span>
      {live ? t.footer : t.demoFooter}
    </span>
    <a target="_blank" rel="noreferrer" href="https://github.com/Fedodor/last-connection">
      GitHub <ArrowUpRight size={15} />
    </a>
  </footer>
</main>
