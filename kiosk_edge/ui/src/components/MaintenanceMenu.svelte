<script>
  import { onMount } from 'svelte';
  import { createEventDispatcher } from 'svelte';
  import { fetchDeviceInfo, performSystemAction } from '../lib/api.js';

  const dispatch = createEventDispatcher();
  let busy = false;
  let error = '';
  let status = '';
  let deviceInfo = null;
  let deviceInfoError = '';

  function formatUptime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '-';
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (days) return `${days} g ${hours} sa`;
    if (hours) return `${hours} sa ${minutes} dk`;
    return `${minutes} dk`;
  }

  async function loadDeviceInfo() {
    deviceInfoError = '';
    try {
      deviceInfo = await fetchDeviceInfo();
    } catch (err) {
      deviceInfoError = err?.userMessage || err?.message || 'Cihaz bilgileri alınamadı.';
    }
  }

  onMount(loadDeviceInfo);

  async function refresh() {
    busy = true;
    error = '';
    status = 'Sunucu ayarları ve içerikler yenileniyor…';
    try {
      await performSystemAction('refresh');
      status = 'Yenileme tamamlandı. Uygulama yeniden yükleniyor…';
      setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      error = err?.userMessage || err?.message || 'İşlem tamamlanamadı.';
      status = '';
      busy = false;
    }
  }
</script>

<div class="maintenance-backdrop" role="presentation">
  <dialog class="maintenance-modal" open aria-labelledby="maintenance-title">
    <div class="maintenance-icon"><i class="fa-solid fa-screwdriver-wrench"></i></div>
    <h2 id="maintenance-title">Cihaz Bakımı</h2>
    <p>Bir bakım işlemi seçin.</p>
    <button class="primary" disabled={busy} on:click={refresh}>
      <i class="fa-solid fa-arrows-rotate"></i>
      <span><strong>Uygulamayı yenile</strong><small>Ayarları ve içerikleri sunucudan tekrar çeker</small></span>
    </button>
    <section class="device-info" aria-label="Cihaz bilgileri">
      <div class="device-info-head">
        <strong>Cihaz Bilgileri</strong>
        <button type="button" class="refresh-info" on:click={loadDeviceInfo} aria-label="Cihaz bilgilerini yenile" title="Bilgileri yenile">
          <i class="fa-solid fa-rotate"></i>
        </button>
      </div>
      {#if deviceInfo}
        <dl>
          <div class="serial"><dt>Seri Numarası</dt><dd>{deviceInfo.seri_no || '-'}</dd></div>
          <div><dt>Cihaz</dt><dd>{deviceInfo.cihaz_adi || '-'}</dd></div>
          <div><dt>Eczane</dt><dd>{deviceInfo.eczane_adi || '-'}</dd></div>
          <div><dt>Marka</dt><dd>{deviceInfo.marka || '-'}</dd></div>
          <div><dt>Model</dt><dd>{deviceInfo.model || '-'}</dd></div>
          {#if deviceInfo.ekran_boyutu}<div><dt>Ekran</dt><dd>{deviceInfo.ekran_boyutu}</dd></div>{/if}
          {#if deviceInfo.garanti_ay}<div><dt>Garanti</dt><dd>{deviceInfo.garanti_ay} ay</dd></div>{/if}
          <div><dt>MAC</dt><dd>{deviceInfo.mac_adresi || '-'}</dd></div>
          {#if deviceInfo.disk}
            <div class="disk">
              <dt>Disk Doluluk</dt>
              <dd>
                <span>{deviceInfo.disk.used_percent ?? '-'}%</span>
                <small>{deviceInfo.disk.free_gb ?? '-'} GB boş / {deviceInfo.disk.total_gb ?? '-'} GB</small>
                <div class="disk-bar" aria-label="Disk doluluk oranı">
                  <i style={`width: ${deviceInfo.disk.used_percent ?? 0}%`}></i>
                </div>
              </dd>
            </div>
          {/if}
          <div><dt>Bellek</dt><dd>{deviceInfo.total_memory_mb ? `${deviceInfo.total_memory_mb} MB` : '-'}</dd></div>
          <div><dt>Çalışma Süresi</dt><dd>{formatUptime(deviceInfo.uptime_seconds)}</dd></div>
          <div><dt>Sistem</dt><dd>{[deviceInfo.os_type, deviceInfo.os_release, deviceInfo.arch].filter(Boolean).join(' · ') || '-'}</dd></div>
          <div><dt>Uygulama</dt><dd>{deviceInfo.ui_version || '-'}</dd></div>
          {#if deviceInfo.build_number}<div><dt>Build</dt><dd>{deviceInfo.build_number}</dd></div>{/if}
          {#if deviceInfo.device_id}<div><dt>Device ID</dt><dd class="mono">{deviceInfo.device_id}</dd></div>{/if}
        </dl>
      {:else if deviceInfoError}
        <div class="device-info-error"><i class="fa-solid fa-circle-exclamation"></i>{deviceInfoError}</div>
      {:else}
        <div class="device-info-loading"><i class="fa-solid fa-spinner fa-spin"></i>Cihaz bilgileri yükleniyor…</div>
      {/if}
    </section>
    <button class="secondary" disabled={busy} on:click={() => dispatch('close')}>Kapat</button>
    {#if status}<div class="status"><i class="fa-solid fa-spinner fa-spin"></i>{status}</div>{/if}
    {#if error}<div class="error"><i class="fa-solid fa-circle-exclamation"></i>{error}</div>{/if}
  </dialog>
</div>

<style>
  .maintenance-backdrop { position: fixed; inset: 0; z-index: 15000; display: grid; place-items: center; padding: 24px; background: rgba(15, 23, 42, 0.78); }
  .maintenance-modal { width: min(92vw, 620px); max-height: calc(100vh - 48px); overflow-y: auto; padding: 30px; border: 0; border-radius: 22px; text-align: center; color: #1f2937; background: #fff; box-shadow: 0 24px 80px rgba(0,0,0,.38); }
  .maintenance-icon { margin-bottom: 10px; color: #b1121b; font-size: 34px; }
  h2 { margin: 0; font-size: 27px; }
  p { margin: 8px 0 22px; color: #64748b; }
  button { display: flex; width: 100%; min-height: 58px; margin-top: 10px; padding: 12px 18px; align-items: center; justify-content: center; gap: 14px; border: 1px solid #dbe2ea; border-radius: 13px; color: #1f2937; background: #f8fafc; font: inherit; font-weight: 700; cursor: pointer; }
  button i { width: 24px; font-size: 20px; }
  button span { display: flex; flex-direction: column; text-align: left; }
  button small { margin-top: 3px; color: #64748b; font-size: 12px; font-weight: 500; }
  button.primary { color: #fff; border-color: #b1121b; background: #b1121b; }
  button.primary small { color: rgba(255,255,255,.82); }
  button.secondary { min-height: 46px; color: #64748b; border-color: transparent; background: transparent; }
  button:disabled { opacity: .55; cursor: wait; }
  .device-info { margin-top: 14px; border: 1px solid #e2e8f0; border-radius: 13px; background: #f8fafc; text-align: left; overflow: hidden; }
  .device-info-head { display: flex; align-items: center; justify-content: space-between; min-height: 48px; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; color: #334155; }
  .refresh-info { width: 34px; min-height: 34px; margin: 0; padding: 0; display: grid; place-items: center; border: 0; border-radius: 8px; background: #fff; color: #64748b; }
  .refresh-info i { width: auto; font-size: 13px; }
  .device-info dl { margin: 0; padding: 6px 14px 10px; display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }
  .device-info dl > div { min-width: 0; display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 8px; align-items: start; padding: 7px 0; border-bottom: 1px solid #edf2f7; }
  .device-info dl > div.serial, .device-info dl > div.disk { grid-column: 1 / -1; }
  .device-info dt { color: #64748b; font-size: 12px; font-weight: 700; }
  .device-info dd { margin: 0; color: #1e293b; font-size: 12px; line-height: 1.35; font-weight: 700; overflow-wrap: anywhere; }
  .device-info dd.mono { font-family: 'DM Mono', monospace; font-size: 10px; }
  .device-info dd small { display: block; margin-top: 2px; color: #64748b; font-size: 10px; }
  .disk-bar { height: 7px; margin-top: 6px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
  .disk-bar i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #0f8f8a, #b1121b); }
  .device-info-loading, .device-info-error { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 64px; padding: 12px; color: #64748b; font-size: 13px; }
  .device-info-error { color: #b91c1c; }
  .status, .error { display: flex; margin-top: 18px; padding: 12px; align-items: center; justify-content: center; gap: 9px; border-radius: 10px; font-size: 14px; }
  .status { color: #1d4ed8; background: #eff6ff; }
  .error { color: #b91c1c; background: #fef2f2; }
  @media (max-width: 520px) {
    .maintenance-backdrop { padding: 12px; }
    .maintenance-modal { width: calc(100vw - 24px); max-height: calc(100vh - 24px); padding: 18px; }
    .device-info dl { grid-template-columns: 1fr; }
    .device-info dl > div, .device-info dl > div.serial, .device-info dl > div.disk { grid-column: 1; grid-template-columns: 112px minmax(0, 1fr); }
  }
</style>
