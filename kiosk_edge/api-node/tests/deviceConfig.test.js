import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { getDeviceConfig, getScheduledAudioFile, syncDeviceConfig } from '../src/deviceConfig.js';
import { fakeSettings, makeMemoryDb } from './helpers.js';


describe('kiosk device config', () => {
  let db;
  afterEach(() => db?.close());

  it('mevcut kiosk davranisini koruyan varsayilanlari üretir', () => {
    db = makeMemoryDb();
    expect(getDeviceConfig(db)).toMatchObject({
      interaction_timeout_seconds: 20,
      idle_content_min_seconds: 10,
      idle_content_max_seconds: 12,
      idle_content_refresh_seconds: 300,
      idle_audio_delay_seconds: 1200,
      idle_audio_repeat_seconds: 300,
      idle_audio_countdown_visible: false,
      idle_audio: { enabled: false, files: [], media_url: '' },
    });
  });

  it("kiosk-bazli zamanlari lokal snapshot'a uygular", async () => {
    db = makeMemoryDb();
    await syncDeviceConfig(db, {
      interaction_timeout_seconds: 45,
      idle_content_min_seconds: 15,
      idle_content_max_seconds: 25,
      idle_content_refresh_seconds: 600,
      idle_audio_delay_seconds: 900,
      idle_audio_repeat_seconds: 420,
      idle_audio_countdown_visible: true,
      idle_audio: { enabled: false },
    }, fakeSettings);
    expect(getDeviceConfig(db)).toMatchObject({
      interaction_timeout_seconds: 45,
      idle_content_min_seconds: 15,
      idle_content_max_seconds: 25,
      idle_content_refresh_seconds: 600,
      idle_audio_delay_seconds: 900,
      idle_audio_repeat_seconds: 420,
      idle_audio_countdown_visible: true,
      idle_audio: { enabled: false },
    });
  });

  it('saatli sesleri indirir, inmeyeni atlar, saat değişince yeniden indirmez, silineni temizler', async () => {
    db = makeMemoryDb();
    const mediaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eisa-scheduled-'));
    let downloads = 0;
    const server = http.createServer((req, res) => {
      if (req.url === '/yok.mp3') { res.writeHead(404).end(); return; }
      downloads += 1;
      res.end('ses');
    });
    await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const settings = { ...fakeSettings, mediaDir };
    const checksum = `sha256:${crypto.createHash('sha256').update('ses').digest('hex')}`;
    const file = {
      id: 'eczane-1', media_url: `${base}/a.mp3`, checksum, content_type: 'audio/mpeg',
      times: ['10:00', '99:99'], days: [1, 9], grace_minutes: 30, valid_from: '2026-12-01T00:00:00Z',
      min_gap_minutes: 30,
    };
    try {
      await syncDeviceConfig(db, {
        scheduled_audios: [{ ...file, id: 'eczane-2', media_url: `${base}/yok.mp3` }, file],
      }, settings, {});
      expect(getDeviceConfig(db).scheduled_audios).toEqual([{
        id: 'eczane-1', media_url: '/api/device-scheduled-audio/eczane-1', original_name: '',
        times: ['10:00'], days: [1], grace_minutes: 30, valid_from: '2026-12-01T00:00:00Z',
        min_gap_minutes: 30,
      }]);
      const localPath = getScheduledAudioFile(db, 'eczane-1').path;
      expect(fs.readFileSync(localPath, 'utf8')).toBe('ses');

      await syncDeviceConfig(db, {
        scheduled_audios: [{ ...file, times: ['11:00'] }],
      }, settings, {});
      expect(getDeviceConfig(db).scheduled_audios[0].times).toEqual(['11:00']);
      expect(downloads).toBe(1);

      await syncDeviceConfig(db, { idle_audio: { enabled: true, files: [file] } }, settings, {});
      expect(getDeviceConfig(db).idle_audio.files[0].min_gap_minutes).toBe(30);

      await syncDeviceConfig(db, { scheduled_audios: [] }, settings, {});
      expect(getDeviceConfig(db).scheduled_audios).toEqual([]);
      expect(fs.existsSync(localPath)).toBe(false);
    } finally {
      await new Promise((resolve) => { server.close(resolve); });
      fs.rmSync(mediaDir, { recursive: true, force: true });
    }
  });
});
