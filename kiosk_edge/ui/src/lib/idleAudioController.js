import { createPlayedStore, dueScheduledAudios } from './scheduledAudio.js';

// Saatli ses, son dokunustan bu kadar sonra baslar; kullanicinin uzerine calmaz.
const SCHEDULED_SETTLE_MS = 10_000;
const SCHEDULED_RETRY_MS = 60_000;
// Dokunusla kesilen saatli ses en fazla bu kadar kez bastan denenir.
const SCHEDULED_MAX_ATTEMPTS = 3;

/** Idle ses listesinin ekran/etkilesimden bagimsiz, test edilebilir durum makinesi. */
export function isIdleAudioAllowed(config, now = new Date()) {
  if (config?.idle_audio_schedule_mode !== 'BUSINESS_HOURS') return true;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).reduce((out, part) => ({ ...out, [part.type]: part.value }), {});
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  if (config?.idle_audio_play_on_duty && (config?.idle_audio_duty_dates || []).includes(date)) return true;
  return Number(parts.hour) >= 8 && Number(parts.hour) < 19;
}

export function formatIdleAudioDebugText(state) {
  if (state?.playing) return 'Çalıyor';
  if (!state?.enabled || !state?.fileCount) return 'Kapalı';
  if (!state.allowedNow) return 'Mesai dışı';
  if (state.remainingSeconds === null || state.remainingSeconds === undefined) return '-- sn';
  return `${Math.max(0, state.remainingSeconds)} sn`;
}

export function createIdleAudioController({
  play, stop, onPlayingChange = () => {}, played = createPlayedStore(),
}) {
  let timer = null;
  let timerDueAt = null;
  let active = false;
  let playing = false;
  let nextIndex = 0;
  let config = null;
  let playlistKey = '';
  let scheduleKey = '';
  let cycleToken = 0;
  let starting = false;
  let scheduledTimer = null;
  let scheduled = null;
  let current = null;
  let rotationResumeAt = 0;
  let lastInteractionAt = -Infinity;
  const retryAt = new Map();
  const attempts = new Map();

  function files() {
    const configured = config?.idle_audio?.files;
    if (Array.isArray(configured) && configured.length) return configured.filter((item) => item?.media_url);
    return config?.idle_audio?.media_url
      ? [{ id: 'legacy', media_url: config.idle_audio.media_url }]
      : [];
  }

  function clearTimer() {
    if (timer) clearTimeout(timer);
    timer = null;
    timerDueAt = null;
  }

  function stopPlayback() {
    clearTimer();
    cycleToken += 1;
    if (scheduled && playing) countInterruption(scheduled);
    scheduled = null;
    starting = false;
    playing = false;
    stop();
    onPlayingChange(false);
  }

  function countInterruption(item) {
    const count = (attempts.get(item.keys[0]) || 0) + 1;
    attempts.set(item.keys[0], count);
    if (count >= SCHEDULED_MAX_ATTEMPTS) finishScheduled(item);
  }

  /** Calma sirasinda gelen saatler de tamamlanmis sayilir; ayni ses pes pese calmaz. */
  function finishScheduled({ file, keys }) {
    const arrived = dueScheduledAudios([file], Date.now(), played).flatMap((item) => item.keys);
    played.add([...keys, ...arrived]);
    if (current) played.markPlayed(file, current.startedAt);
    attempts.delete(keys[0]);
    retryAt.delete(file.id);
  }

  /** Dongu, saatli sesten sonra en az devam araligi kadar bekler; kalan suresi daha uzunsa onu korur. */
  function resumeRotation() {
    const remaining = Math.ceil((rotationResumeAt - Date.now()) / 1000);
    schedule(Math.max(config?.idle_audio_repeat_seconds || 300, remaining));
  }

  async function checkScheduled() {
    const now = Date.now();
    if (!active || playing || starting || now - lastInteractionAt < SCHEDULED_SETTLE_MS) return;
    const next = dueScheduledAudios(config?.scheduled_audios, now, played)
      .find((item) => !(retryAt.get(item.file.id) > now) && !played.isResting(item.file, now));
    if (!next) return;

    rotationResumeAt = timerDueAt ?? 0;
    clearTimer();
    const token = cycleToken;
    scheduled = next;
    starting = true;
    try {
      await play(next.file);
      if (token !== cycleToken) return;
      starting = false;
      playing = true;
      current = { file: next.file, startedAt: Date.now() };
      onPlayingChange(true);
    } catch {
      if (token !== cycleToken) return;
      starting = false;
      scheduled = null;
      retryAt.set(next.file.id, Date.now() + SCHEDULED_RETRY_MS);
      resumeRotation();
    }
  }

  function syncScheduledTimer() {
    const needed = active && config?.scheduled_audios?.length > 0;
    if (needed && !scheduledTimer) scheduledTimer = setInterval(checkScheduled, 1000);
    if (!needed && scheduledTimer) {
      clearInterval(scheduledTimer);
      scheduledTimer = null;
    }
  }

  function canPlay() {
    return active && config?.idle_audio?.enabled && files().length > 0;
  }

  function schedule(delaySeconds) {
    clearTimer();
    if (!canPlay() || playing) return;
    const token = cycleToken;
    timerDueAt = Date.now() + (Math.max(1, delaySeconds) * 1000);
    timer = setTimeout(async () => {
      timer = null;
      timerDueAt = null;
      const playlist = files();
      if (!canPlay() || !playlist.length || token !== cycleToken) return;
      if (!isIdleAudioAllowed(config)) {
        schedule(60);
        return;
      }
      // En az bekleme suresi dolmamis ses atlanir; sira kendisinden sonrakine gecer.
      const now = Date.now();
      const offset = playlist.findIndex((_, index) => !played.isResting(playlist[(nextIndex + index) % playlist.length], now));
      if (offset < 0) {
        schedule(config?.idle_audio_repeat_seconds || 300);
        return;
      }
      const item = playlist[(nextIndex + offset) % playlist.length];
      nextIndex = (nextIndex + offset + 1) % playlist.length;
      starting = true;
      try {
        await play(item);
        if (token === cycleToken) starting = false;
        if (!canPlay() || token !== cycleToken) {
          stop();
          return;
        }
        playing = true;
        current = { file: item, startedAt: Date.now() };
        onPlayingChange(true);
      } catch {
        if (token === cycleToken) starting = false;
        if (canPlay() && token === cycleToken) {
          schedule(config?.idle_audio_repeat_seconds || 300);
        }
      }
    }, Math.max(1, delaySeconds) * 1000);
  }

  function initialDelaySeconds() {
    const configuredDelay = config?.idle_audio_delay_seconds || 1200;
    const repeatDelay = config?.idle_audio_repeat_seconds || 300;
    const lastQrCreatedAt = config?.idle_audio_last_qr_created_at;
    const lastQrMs = lastQrCreatedAt ? Date.parse(lastQrCreatedAt) : Number.NaN;
    if (!Number.isFinite(lastQrMs)) return configuredDelay;
    const elapsedSeconds = Math.max(0, Math.floor((Date.now() - lastQrMs) / 1000));
    if (elapsedSeconds < configuredDelay) return configuredDelay - elapsedSeconds;
    return repeatDelay;
  }

  function stopCycle() {
    stopPlayback();
  }

  return {
    update(nextActive, nextConfig) {
      const nextFiles = Array.isArray(nextConfig?.idle_audio?.files) ? nextConfig.idle_audio.files : [];
      const nextPlaylistKey = JSON.stringify({
        enabled: nextConfig?.idle_audio?.enabled,
        files: nextFiles.map((item) => [item?.id, item?.media_url]),
        legacyUrl: nextConfig?.idle_audio?.media_url,
      });
      const nextScheduleKey = JSON.stringify({
        enabled: nextConfig?.idle_audio?.enabled,
        files: nextFiles.map((item) => [item?.id, item?.media_url]),
        legacyUrl: nextConfig?.idle_audio?.media_url,
        delay: nextConfig?.idle_audio_delay_seconds,
        repeat: nextConfig?.idle_audio_repeat_seconds,
        scheduleMode: nextConfig?.idle_audio_schedule_mode,
        playOnDuty: nextConfig?.idle_audio_play_on_duty,
        dutyDates: nextConfig?.idle_audio_duty_dates,
        lastQrCreatedAt: nextConfig?.idle_audio_last_qr_created_at,
      });
      const activeChanged = active !== nextActive;
      const playlistChanged = playlistKey !== nextPlaylistKey;
      const scheduleChanged = scheduleKey !== nextScheduleKey;
      active = nextActive;
      config = nextConfig;
      playlistKey = nextPlaylistKey;
      scheduleKey = nextScheduleKey;
      if (playlistChanged) nextIndex = 0;
      if (!active) {
        stopCycle();
      } else if (activeChanged) {
        stopCycle();
        schedule(initialDelaySeconds());
      } else if (playlistChanged || scheduleChanged) {
        if (scheduled) {
          // Calan saatli ses ayar guncellemesiyle kesilmez; dongu ses bitince kurulur.
          rotationResumeAt = Date.now() + initialDelaySeconds() * 1000;
        } else {
          stopCycle();
          schedule(initialDelaySeconds());
        }
      }
      syncScheduledTimer();
    },
    interact() {
      lastInteractionAt = Date.now();
      if (active && scheduled) {
        stopCycle();
        resumeRotation();
        return;
      }
      if (!active || !playing) return;
      // Idle ekrandaki tek bir dokunus ses dongusunu kalici olarak susturmasin.
      // Gercek ekran gecisi update(false, ...) ile zamanlayiciyi zaten kapatir;
      // bekleyen timer dokunustan etkilenmez. Calan ses kesilirse siradaki dosya
      // normal devam araligindan sonra calar ve liste basi sifirlanmaz.
      stopCycle();
      schedule(config?.idle_audio_repeat_seconds || 300);
    },
    ended() {
      if (!playing) return;
      playing = false;
      onPlayingChange(false);
      if (scheduled) {
        finishScheduled(scheduled);
        scheduled = null;
        resumeRotation();
        return;
      }
      played.markPlayed(current.file, current.startedAt);
      schedule(config?.idle_audio_repeat_seconds || 300);
    },
    getDebugState(now = Date.now()) {
      const playlist = files();
      return {
        active,
        enabled: config?.idle_audio?.enabled === true,
        fileCount: playlist.length,
        playing,
        allowedNow: isIdleAudioAllowed(config),
        remainingSeconds: timerDueAt === null ? null : Math.max(0, Math.ceil((timerDueAt - now) / 1000)),
      };
    },
    destroy() {
      active = false;
      syncScheduledTimer();
      stopPlayback();
    },
  };
}
