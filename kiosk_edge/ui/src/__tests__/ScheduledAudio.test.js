import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createIdleAudioController } from '../lib/idleAudioController.js';
import { createPlayedStore, dueScheduledAudios } from '../lib/scheduledAudio.js';

// 2026-09-14 Pazartesi; Istanbul = UTC+3
const at = (time, day = '2026-09-14') => new Date(`${day}T${time}+03:00`);
const sound = (overrides = {}) => ({
  id: 'eczane-1', media_url: '/s1', times: ['10:00'], days: [1], grace_minutes: 30,
  valid_from: '2026-09-01T00:00:00Z', ...overrides,
});
const dueIds = (files, date, played = new Set()) =>
  dueScheduledAudios(files, date.getTime(), played).map((item) => item.file.id);

describe('saati gelen sesler', () => {
  it('saatinde başlar, 30 dakika geçerli kalır, sonra atlanır', () => {
    expect(dueIds([sound()], at('09:59:59'))).toEqual([]);
    expect(dueIds([sound()], at('10:00:00'))).toEqual(['eczane-1']);
    expect(dueIds([sound()], at('10:30:59'))).toEqual(['eczane-1']);
    expect(dueIds([sound()], at('10:31:00'))).toEqual([]);
  });

  it('seçilmeyen günde ve kayıttan önceki saatte çalmaz', () => {
    expect(dueIds([sound({ days: [2] })], at('10:05:00'))).toEqual([]);
    expect(dueIds([sound({ valid_from: at('10:03:00').toISOString() })], at('10:05:00'))).toEqual([]);
  });

  it('gece yarısından önceki saat ertesi güne taşar', () => {
    const file = sound({ times: ['23:50'], days: [7] });
    expect(dueIds([file], at('00:10:00'))).toEqual(['eczane-1']);
    expect(dueIds([{ ...file, days: [1] }], at('00:10:00'))).toEqual([]);
  });

  it('en eski saat önce gelir, aynı sesin birikmiş saatleri birleşir', () => {
    const files = [sound({ id: 'b', times: ['10:10'] }), sound({ id: 'a', times: ['10:00', '10:15'] })];
    const due = dueScheduledAudios(files, at('10:20:00').getTime(), new Set());
    expect(due.map((item) => item.file.id)).toEqual(['a', 'b']);
    expect(due[0].keys).toHaveLength(2);
  });

  it('çalınan saat kiosk yeniden başlasa da hatırlanır', () => {
    vi.useFakeTimers({ now: at('10:01:00') });
    const data = new Map();
    const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
    const [due] = dueScheduledAudios([sound()], Date.now(), createPlayedStore(storage));
    createPlayedStore(storage).add(due.keys);
    expect(dueScheduledAudios([sound()], Date.now(), createPlayedStore(storage))).toEqual([]);
    vi.useRealTimers();
  });
});

describe('saatli seslerin döngüyle birlikte çalması', () => {
  let play;
  let stop;
  let controller;
  const rotation = { id: 'r1', media_url: '/r1' };
  const config = (overrides = {}) => ({
    idle_audio_delay_seconds: 1200,
    idle_audio_repeat_seconds: 300,
    idle_audio: { enabled: true, files: [rotation] },
    scheduled_audios: [sound()],
    ...overrides,
  });
  const playedIds = () => play.mock.calls.map(([file]) => file.id);
  const start = (time) => vi.setSystemTime(at(time));
  const seconds = (count) => vi.advanceTimersByTimeAsync(count * 1000);

  beforeEach(() => {
    vi.useFakeTimers();
    play = vi.fn().mockResolvedValue();
    stop = vi.fn();
    controller = createIdleAudioController({ play, stop });
  });

  afterEach(() => {
    controller.destroy();
    vi.useRealTimers();
  });

  it('boştaysa saatinde bir kez çalar; yönetici sesi kapalı ve mesai dışı olsa da', async () => {
    start('09:59:00');
    controller.update(true, config({
      idle_audio: { enabled: false, files: [] }, idle_audio_schedule_mode: 'BUSINESS_HOURS',
      scheduled_audios: [sound({ times: ['10:00', '20:00'] })],
    }));
    await seconds(59);
    expect(play).not.toHaveBeenCalled();
    await seconds(2);
    expect(playedIds()).toEqual(['eczane-1']);
    controller.ended();
    await seconds(3600);
    expect(play).toHaveBeenCalledTimes(1);
    await seconds(9 * 3600);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('kiosk kullanımdayken bekler, boşa düşünce çalar', async () => {
    start('09:59:00');
    controller.update(false, config());
    await seconds(600);
    controller.interact();
    await seconds(20);
    expect(play).not.toHaveBeenCalled();
    controller.update(true, config());
    await seconds(1);
    expect(playedIds()).toEqual(['eczane-1']);
  });

  it('boşa düğmeyle dönülmüşse son dokunuştan 10 saniye sonra çalar', async () => {
    start('10:05:00');
    controller.interact();
    controller.update(true, config());
    await seconds(9);
    expect(play).not.toHaveBeenCalled();
    await seconds(1);
    expect(playedIds()).toEqual(['eczane-1']);
  });

  it('30 dakika boyunca boş kalmazsa atlar', async () => {
    start('09:59:00');
    controller.update(false, config());
    await seconds(33 * 60);
    controller.update(true, config());
    await seconds(60);
    expect(play).not.toHaveBeenCalled();
  });

  it('çalan döngü sesinin bitmesini bekler', async () => {
    start('09:39:50');
    controller.update(true, config());
    await seconds(1200);
    expect(playedIds()).toEqual(['r1']);
    await seconds(60);
    expect(play).toHaveBeenCalledTimes(1);
    controller.ended();
    await seconds(1);
    expect(playedIds()).toEqual(['r1', 'eczane-1']);
  });

  it('döngü saatli sesten sonra kalan süresini korur, en az devam aralığı bekler', async () => {
    start('09:59:59');
    controller.update(true, config());
    await seconds(1);
    controller.ended();
    expect(controller.getDebugState().remainingSeconds).toBe(1199);
    controller.destroy();

    start('09:41:00');
    controller = createIdleAudioController({ play, stop });
    controller.update(true, config());
    await seconds(19 * 60);
    controller.ended();
    expect(controller.getDebugState().remainingSeconds).toBe(300);
  });

  it('dokunuşla kesilen ses ilk boşlukta baştan çalar, üçüncü kesintide bırakır', async () => {
    start('09:59:59');
    controller.update(true, config());
    await seconds(1);
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      expect(play).toHaveBeenCalledTimes(attempt);
      controller.interact();
      await seconds(10);
    }
    await seconds(60);
    expect(play).toHaveBeenCalledTimes(3);
  });

  it('oynatılamayan sesi bir dakika sonra yeniden dener', async () => {
    play.mockRejectedValueOnce(new Error('bozuk'));
    start('09:59:59');
    controller.update(true, config());
    await seconds(2);
    expect(play).toHaveBeenCalledTimes(1);
    await seconds(60);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('geç çalan ses, sonraki saatini en az 30 dakika sonraya bırakır', async () => {
    start('10:20:00');
    controller.update(true, config({
      idle_audio: { enabled: false, files: [] },
      scheduled_audios: [sound({ times: ['10:00', '10:30', '11:00'], min_gap_minutes: 30 })],
    }));
    await seconds(1);
    expect(play).toHaveBeenCalledTimes(1);
    controller.ended();
    await seconds(29 * 60);
    expect(play).toHaveBeenCalledTimes(1);
    await seconds(60);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('zamanında çalan ses 30 dakikalık düzenini kaydırmaz', async () => {
    start('09:59:59');
    controller.update(true, config({
      idle_audio: { enabled: false, files: [] },
      scheduled_audios: [sound({ times: ['10:00', '10:30'], min_gap_minutes: 30 })],
    }));
    await seconds(20);
    controller.ended();
    await seconds(30 * 60 - 20);
    expect(play).toHaveBeenCalledTimes(1);
    await seconds(2);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it('döngüde eczacı sesi 30 dakikada bir çalar, aradaki sırayı diğer sesler alır', async () => {
    start('12:00:00');
    const own = { id: 'eczane-9', media_url: '/e', min_gap_minutes: 30 };
    controller.update(true, config({
      idle_audio_delay_seconds: 60, scheduled_audios: [], idle_audio: { enabled: true, files: [own, rotation] },
    }));
    await seconds(60);
    controller.ended();
    for (let index = 0; index < 6; index += 1) {
      await seconds(300);
      controller.ended();
    }
    expect(playedIds()).toEqual(['eczane-9', 'r1', 'r1', 'r1', 'r1', 'r1', 'eczane-9']);
  });

  it('ayar güncellemesi çalan saatli sesi kesmez', async () => {
    start('09:59:59');
    controller.update(true, config());
    await seconds(1);
    stop.mockClear();
    controller.update(true, config({ idle_audio_repeat_seconds: 600 }));
    expect(stop).not.toHaveBeenCalled();
    expect(controller.getDebugState().playing).toBe(true);
  });
});
