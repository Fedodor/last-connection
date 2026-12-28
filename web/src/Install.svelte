<script>
  import { onMount } from 'svelte';
  import { Download, RefreshCw, WifiOff, Check, X } from '@lucide/svelte';
  import feed from './feed.js';
  let { t } = $props();
  let dialog = $state();
  let prompt = $state(null),
    ready = $state(false),
    failed = $state(false),
    waiting = $state(null),
    online = $state(navigator.onLine),
    installed = $state(matchMedia('(display-mode: standalone)').matches);
  let registration,
    reloading = false;
  const visible = location.protocol !== 'file:' && import.meta.env.PROD;
  function check() {
    online = navigator.onLine;
    if (online && !document.hidden) registration?.update().catch(() => {});
  }
  function changed() {
    if (reloading) location.reload();
  }
  function update() {
    reloading = true;
    if (waiting?.state === 'activated') location.reload();
    else waiting?.postMessage('activate');
  }
  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    prompt = null;
  }
  onMount(() => {
    if (!visible) return;
    if (!isSecureContext || !('serviceWorker' in navigator)) {
      failed = true;
      return;
    }
    const finish = () => {
      installed = true;
      prompt = null;
    };
    window.addEventListener('appinstalled', finish);
    navigator.serviceWorker.addEventListener('controllerchange', changed);
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
        const watch = () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && reg.active) waiting = worker;
            if (worker.state === 'redundant' && !reg.active) failed = true;
          });
        };
        waiting = reg.waiting;
        watch();
        reg.addEventListener('updatefound', watch);
        navigator.serviceWorker.ready.then(() => {
          ready = true;
          failed = false;
        });
      })
      .catch(() => (failed = true));
    const timer = setInterval(check, 3600000);
    return () => {
      window.removeEventListener('appinstalled', finish);
      clearInterval(timer);
      navigator.serviceWorker.removeEventListener('controllerchange', changed);
    };
  });
</script>

<svelte:window
  onbeforeinstallprompt={(e) => {
    e.preventDefault();
    prompt = e;
  }}
  ononline={check}
  onoffline={check}
/>
<svelte:document onvisibilitychange={check} />
{#if visible}
  <button class="install" onclick={() => dialog.showModal()} aria-label={t.appAccess}>
    {#if waiting}<RefreshCw size={17} />{:else if !online}<WifiOff
        size={17}
      />{:else if installed}<Check size={17} />{:else}<Download size={17} />{/if}
    <span>
      {waiting ? t.update : !online ? t.offline : installed ? t.app : t.install}
    </span>
  </button>
  <dialog bind:this={dialog} aria-label="Last Connection">
    <div class="row">
      <h2>Last Connection</h2>
      <button aria-label={t.close} onclick={() => dialog.close()}>
        <X size={20} />
      </button>
    </div>
    <p class="status" role="status">
      {failed ? t.storageError : ready ? t.offlineReady : t.saving}
    </p>
    {#if feed.live}<p>{t.timetable} · {feed.first} — {feed.last}</p>
      <p>
        {t.offlineHint}
      </p>
    {:else}<p>{t.demoHint}</p>{/if}
    {#if waiting}<button class="action" onclick={update}>
        {t.reload}
      </button>{/if}
    {#if !installed}
      {#if prompt}<button class="action" onclick={install}>
          {t.installApp}
        </button>
      {:else if !isSecureContext}<p>
          {t.https}
        </p>
      {:else}<p>
          {t.installGuide}
        </p>{/if}
    {/if}
  </dialog>
{/if}

<style>
  .install {
    color: var(--lime);
    font-weight: 650;
    font-size: 13px;
    gap: 7px;
    min-height: 36px;
  }
  dialog {
    background: var(--panel);
    color: var(--text);
    border: 1px solid #38404c;
    padding: 22px;
    border-radius: 20px;
    margin: auto;
    width: min(410px, 93vw);
  }
  dialog::backdrop {
    background: #080b10ba;
    backdrop-filter: blur(5px);
  }
  p {
    font-size: 14px;
    line-height: 1.55;
    margin-top: 12px;
    color: #c5cbd4;
  }
  .status {
    color: var(--lime);
    font-weight: 700;
  }
  .action {
    margin-top: 14px;
    background: var(--lime);
    color: var(--bg);
    font-weight: 700;
    padding: 10px 15px;
    border-radius: 10px;
    width: 100%;
  }
  .action:hover:not(:disabled) {
    color: #111;
  }
  @media (max-width: 640px) {
    .install span {
      display: none;
    }
    .install {
      min-width: 28px;
    }
    :global(.bar .city) {
      display: none;
    }
  }
  @media (max-width: 360px) {
    :global(.bar) {
      gap: 7px;
    }
    :global(.bar .brand) {
      font-size: 16px;
    }
  }
</style>
