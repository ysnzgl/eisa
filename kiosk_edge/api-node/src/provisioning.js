/**
 * Kiosk otomatik kimlik yonetimi (provisioning + App Key).
 *
 * Durum makinesi:
 *   UNREGISTERED      â€” Henuz bootstrap yapilmamis
 *       â†“ bootstrap request (fleet key + HMAC)
 *   PENDING_APPROVAL  â€” Backend 202 dondu, admin onayi bekleniyor
 *       â†“ polling (retry_after_seconds veya backoff)
 *   APPROVED          â€” Admin onayladi, kiosk_id ve app_key mevcut
 *       â†“ normal App Key akisi
 *   REJECTED          â€” Admin reddetti, manuel mudahale gerekir
 *
 * Akis:
 *   1. MAC adresi sistemden okunur (veya DB cache'ten).
 *   2. Gecerli bir App Key varsa kullanilir.
 *   3. App Key yoksa:
 *      a. PENDING_APPROVAL durumundaysa â†’ bootstrap yeniden dene (backoff)
 *      b. Aksi halde â†’ HMAC-SHA256(MAC_UPPER + iso_timestamp, provisioningSecret) imzalanir.
 *      c. POST /api/kiosk/v1/bootstrap/ cagrilir.
 *      d. 200  â†’ app_key, kiosk_id, pharmacy_id kiosk_meta'ya yazilir (APPROVED)
 *      e. 202  â†’ PENDING_APPROVAL, registration_id kiosk_meta'ya yazilir
 *      f. 403  â†’ REJECTED durumu; app_key alinmaz
 *   4. getAuthHeaders(db, settings): her backend istegi icin header nesnesi doner.
 *
 * Guvenlik:
 *   - KIOSK_PROVISIONING_SECRET ve KIOSK_FLEET_KEY loglarda goruntulenmez.
 *   - REJECTED durumunda App Key verilmez, normal API'lere erisim engellenir.
 */
import crypto from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Agent, fetch } from 'undici';

// â”€â”€ Yardimcilar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function getMeta(db, key) {
  try {
    const row = db.prepare('SELECT value FROM kiosk_meta WHERE key = ?').get(key);
    return row?.value ?? '';
  } catch {
    // kiosk_meta yoksa/erisilemezse guvenli varsayilan (500 yerine bos).
    return '';
  }
}

function setMeta(db, key, value) {
  db.prepare(
    `INSERT INTO kiosk_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
  ).run(key, String(value));
}

function parseIntSafe(value, fallback = 0) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeMac(raw) {
  return String(raw || '').trim().toUpperCase().replace(/-/g, ':');
}

export function detectSystemMacAddress() {
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    for (const item of entries || []) {
      if (!item || item.internal) continue;
      const mac = normalizeMac(item.mac);
      if (!mac || mac === '00:00:00:00:00:00') continue;
      if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac)) continue;
      return mac;
    }
  }
  return '';
}

function readDmiValue(name) {
  try {
    const value = fs.readFileSync(`/sys/class/dmi/id/${name}`, 'utf8').trim();
    if (!value) return '';
    if (/^(to be filled|not specified|none|default string|system serial number)$/i.test(value)) return '';
    return value;
  } catch {
    return '';
  }
}

function runCommand(file, args) {
  try {
    return execFileSync(file, args, {
      encoding: 'utf8',
      timeout: 2500,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

/** Donanım seri numarasını farklı işletim sistemlerinde saptar. */
export function detectSystemSerialNumber() {
  const dmi = readDmiValue('product_serial') || readDmiValue('board_serial');
  if (dmi) return dmi;

  if (process.platform === 'linux') {
    const dmidecode = runCommand('dmidecode', ['-s', 'system-serial-number']);
    if (dmidecode && !/^(not specified|to be filled|none)$/i.test(dmidecode)) return dmidecode;

    const lsblk = runCommand('lsblk', ['-dno', 'SERIAL']);
    const diskSerial = lsblk.split(/\r?\n/).map((v) => v.trim()).find((v) => v && !/^(none|null)$/i.test(v));
    if (diskSerial) return diskSerial;
  }

  if (process.platform === 'win32') {
    const wmic = runCommand('wmic', ['bios', 'get', 'serialnumber', '/value']);
    const match = /SerialNumber=(.+)/i.exec(wmic);
    if (match?.[1]) {
      const serial = match[1].trim();
      if (serial && !/^(to be filled|default string|none)$/i.test(serial)) return serial;
    }

    const powershell = runCommand('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      '(Get-CimInstance -ClassName Win32_BIOS | Select-Object -ExpandProperty SerialNumber)',
    ]);
    if (powershell && !/^(to be filled|default string|none)$/i.test(powershell)) return powershell;
  }

  if (process.platform === 'darwin') {
    const ioreg = runCommand('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice']);
    const match = /"IOPlatformSerialNumber"\s*=\s*"([^"]+)"/.exec(ioreg);
    if (match?.[1]) return match[1];
  }

  return '';
}

/**
 * Makine uzerinden guvenli cihaz metadata toplar.
 * Kimlik bilgisi, token veya secret ICERMEZ.
 */
export function collectDeviceMetadata() {
  const metadata = {};

  // Makine adi ve isletim sistemi
  try { metadata.hostname         = os.hostname(); } catch {}
  try { metadata.os_type          = os.type(); } catch {}       // Linux / Windows_NT / Darwin
  try { metadata.os_platform      = os.platform(); } catch {}   // linux / win32 / darwin
  try { metadata.os_release       = os.release(); } catch {}    // kernel / OS surumu
  try { metadata.arch             = os.arch(); } catch {}        // x64 / arm64 / arm
  try {
    const serial = detectSystemSerialNumber();
    if (serial) metadata.serial_no = serial;
  } catch {}

  try {
    const vendor = readDmiValue('sys_vendor');
    const product = readDmiValue('product_name');
    if (vendor) metadata.system_vendor = vendor;
    if (product) metadata.system_model = product;
  } catch {}

  // CPU
  try {
    const cpus = os.cpus();
    if (cpus?.length) {
      metadata.cpu_model   = cpus[0].model.trim();
      metadata.cpu_cores   = cpus.length;
    }
  } catch {}

  // Bellek (MB)
  try { metadata.total_memory_mb = Math.round(os.totalmem() / 1048576); } catch {}

  // IPv4 adresleri (dahili olmayan, loopback haric)
  try {
    const ips = [];
    for (const [name, entries] of Object.entries(os.networkInterfaces() || {})) {
      for (const iface of entries || []) {
        if (iface.internal || iface.family !== 'IPv4') continue;
        ips.push({ iface: name, address: iface.address });
      }
    }
    if (ips.length) metadata.ip_addresses = ips;
  } catch {}

  // Node.js surumu
  try { metadata.node_version = process.version; } catch {}

  // Sistem uptime (saniye, tam sayi)
  try { metadata.uptime_seconds = Math.floor(os.uptime()); } catch {}

  return metadata;
}

// â”€â”€ HMAC imzalama â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function signProvisionRequest(mac, isoTimestamp, deviceId, secret) {
  const message = mac.toUpperCase() + isoTimestamp + deviceId;
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

// â”€â”€ App Key durum yardimcisi â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function isProvisioned(db) {
  return getProvisioningState(db) === PROVISIONING_STATE.APPROVED && Boolean(getMeta(db, 'kiosk_app_key'));
}

// â”€â”€ Provisioning state yardimcilari â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/** Izin verilen provisioning durumlar */
const PROVISIONING_STATE = Object.freeze({
  UNREGISTERED:     'UNREGISTERED',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED:         'APPROVED',
  REJECTED:         'REJECTED',
});

export function getProvisioningState(db) {
  try {
    const row = db.prepare("SELECT value FROM kiosk_meta WHERE key='provisioning_state'").get();
    return row?.value || PROVISIONING_STATE.UNREGISTERED;
  } catch {
    return PROVISIONING_STATE.UNREGISTERED;
  }
}

function setProvisioningState(db, state, registrationId = null) {
  db.prepare(
    `INSERT INTO kiosk_meta (key, value) VALUES ('provisioning_state', ?)
     ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
  ).run(state);
  if (registrationId !== null) {
    db.prepare(
      `INSERT INTO kiosk_meta (key, value) VALUES ('registration_id', ?)
       ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
    ).run(String(registrationId));
  }
}

// â”€â”€ Backend provision istegi â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Bootstrap endpoint'ine istek gonderir.
 * Dondurulen nesne: { status, httpStatus, data }
 *   status:     'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED' | 'ERROR'
 *   httpStatus: HTTP durum kodu (200, 202, 403, ...)
 *   data:       backend'den gelen JSON
 *
 * GÃœVENLÄ°K: kioskProvisioningSecret ve kioskFleetKey loglarda goruntulenmez.
 */
async function fetchBootstrapResult(settings, mac, deviceId, log) {
  if (!settings.kioskProvisioningSecret || !settings.kioskFleetKey) {
    log?.warn?.('Bootstrap atlandiË KIOSK_FLEET_KEY veya KIOSK_PROVISIONING_SECRET tanimlanmamis');
    return { status: 'ERROR', httpStatus: 0, data: null };
  }

  const timestamp = new Date().toISOString();
  const hmac = signProvisionRequest(mac, timestamp, deviceId, settings.kioskProvisioningSecret);
  const base = settings.centralApiBase.replace(/\/+$/, '');
  const url = `${base}${settings.kioskBootstrapPath}`;
  const agent = new Agent({ connect: { rejectUnauthorized: !!settings.verifyTls } });

  // Cihaz metadata â€” kimlik bilgisi/secret icermez
  const deviceMetadata = collectDeviceMetadata();
  const hostname = deviceMetadata.hostname || '';

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Kiosk-Key': settings.kioskFleetKey,
      },
      body: JSON.stringify({
        mac_adresi: mac,
        device_id: deviceId,
        timestamp,
        hmac,
        hostname,
        device_metadata: deviceMetadata
      }),
      dispatcher: agent,
      signal: AbortSignal.timeout(10000),
    });

    let data = null;
    try { data = await res.json(); } catch { /* JSON parse basarisiz */ }

    if (res.ok && res.status === 200 && data?.app_key) {
      return { status: 'APPROVED', httpStatus: 200, data };
    }
    if (res.status === 202 && data?.status === 'PENDING') {
      return { status: 'PENDING_APPROVAL', httpStatus: 202, data };
    }
    if (res.status === 403) {
      return { status: 'REJECTED', httpStatus: 403, data };
    }
    log?.warn?.({ httpStatus: res.status }, 'Bootstrap yaniti tanimsiz');
    return { status: 'ERROR', httpStatus: res.status, data };
  } catch (err) {
    log?.warn?.({ err: err?.message }, 'Bootstrap istegi basarisiz');
    return { status: 'ERROR', httpStatus: 0, data: null };
  } finally {
    try { await agent.close(); } catch {}
  }
}

// â”€â”€ Public: tam runtime ayarlarini coz â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function resolveRuntimeSettings(db, baseSettings, log = console) {
  const runtime = { ...baseSettings };

  // Legacy kimlik kaydini (varsa) bir defalik temizle.
  cleanupLegacyIotToken(db, log);

  // 1) MAC â€” once SQLite cache, sonra sistem tespiti; restart'ta sabit kalir.
  runtime.kioskMac = normalizeMac(getMeta(db, 'kiosk_mac') || detectSystemMacAddress());
  if (runtime.kioskMac) setMeta(db, 'kiosk_mac', runtime.kioskMac);

  // Device ID â€” kalici cihaz UUID (MAC spoofing onleme)
  let deviceId = getMeta(db, 'device_id');
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    setMeta(db, 'device_id', deviceId);
    log?.info?.({ deviceId }, 'Yeni device_id uretildi');
  }
  runtime.deviceId = deviceId;

  // Build/surum numarasi kiosk_meta'ya yazilir ve tum merkezi cagrilarda header olarak tasinir.
  const buildNumber = String(runtime.buildNumber || runtime.appVersion || '').trim();
  if (buildNumber) {
    const clippedBuildNumber = buildNumber.slice(0, 64);
    setMeta(db, 'kiosk_build_number', clippedBuildNumber);
    runtime.buildNumber = clippedBuildNumber;
  }

  // Cihaz donanim kimligi cache'e yazilir. Onaydan once veya sonraki tum
  // backend cagrilarinda ping header'lariyla envantere aktarilir.
  const deviceMetadata = collectDeviceMetadata();
  if (deviceMetadata.serial_no) setMeta(db, 'cihaz_seri_no', deviceMetadata.serial_no);
  if (deviceMetadata.system_vendor) setMeta(db, 'cihaz_marka', deviceMetadata.system_vendor);
  if (deviceMetadata.system_model) setMeta(db, 'cihaz_model', deviceMetadata.system_model);

  const applyStoredIdentity = () => {
    runtime.kioskAppKey = getMeta(db, 'kiosk_app_key');
    runtime.kioskId     = parseIntSafe(getMeta(db, 'kiosk_id'));
    runtime.pharmacyId  = parseIntSafe(getMeta(db, 'pharmacy_id'));
  };

  const currentState = getProvisioningState(db);

  // 2) Zaten onayli + App Key mevcut â†’ bootstrap gerekmez.
  if (isProvisioned(db)) {
    applyStoredIdentity();
    log?.info?.({ kioskId: runtime.kioskId, has_app_key: true }, 'App Key mevcut, provision atlaniyor');
    return Object.freeze(runtime);
  }

  // 3) REJECTED â†’ bootstrap denenmez.
  if (currentState === PROVISIONING_STATE.REJECTED) {
    log?.warn?.('Provisioning durumu REJECTED. Admin onayi gerekmektedir.');
    applyStoredIdentity();
    return Object.freeze(runtime);
  }

  // 4) App Key yok â†’ bootstrap dene (UNREGISTERED veya PENDING_APPROVAL).
  if (runtime.kioskMac && runtime.deviceId && runtime.kioskProvisioningSecret && runtime.kioskFleetKey) {
    const result = await fetchBootstrapResult(runtime, runtime.kioskMac, runtime.deviceId, log);

    if (result.status === 'APPROVED' && result.data?.app_key) {
      setMeta(db, 'kiosk_app_key', result.data.app_key);
      setMeta(db, 'kiosk_id',      result.data.kiosk_id ?? 0);
      setMeta(db, 'pharmacy_id',   result.data.pharmacy_id ?? 0);
      if (result.data.kiosk_adi)  setMeta(db, 'kiosk_adi',  result.data.kiosk_adi);
      if (result.data.eczane_adi) setMeta(db, 'eczane_adi', result.data.eczane_adi);
      setMeta(db, 'app_key_401_count', '0');   // Yeni App Key alindi; hata sayacini sifirla.
      setProvisioningState(db, PROVISIONING_STATE.APPROVED);
      log?.info?.({ kioskId: result.data.kiosk_id, pharmacyId: result.data.pharmacy_id, has_app_key: true },
        'Kiosk provision tamamlandi (App Key alindi)');

      // App Key alındıktan hemen sonra device_id'yi backend'e bağla (ilk enrollment denemesi).
      // Basarısız olursa scheduler pull döngüsünde yeniden denenir.
      applyStoredIdentity();
      // Bootstrap yanitindaki ilk cihaz/ses manifestini cagrana tasir. Boylece
      // provision tamamlandigi anda dosyalar full pull periyodunu beklemeden iner.
      runtime.bootstrapDeviceConfig = result.data.device_config || null;
      await enrollDeviceId(db, runtime, log);

    } else if (result.status === 'PENDING_APPROVAL') {
      const registrationId = result.data?.registration_id || '';
      const retryAfter     = result.data?.retry_after_seconds || 30;
      setProvisioningState(db, PROVISIONING_STATE.PENDING_APPROVAL, registrationId);
      log?.info?.({ registrationId, retryAfter }, 'Kiosk provision onay bekliyor (PENDING_APPROVAL)');

    } else if (result.status === 'REJECTED') {
      setProvisioningState(db, PROVISIONING_STATE.REJECTED);
      log?.warn?.('Kiosk provision reddedildi (REJECTED). Sistem yoneticiyle iletisime gecin.');

    } else {
      // Agdaki hata: mevcut state korunur, bir sonraki dongude tekrar denenir.
      log?.warn?.({ httpStatus: result.httpStatus }, 'Bootstrap yaniti alinamadi, sonraki dongude tekrar denecek');
    }
  } else {
    log?.warn?.('Provision atlaniyor: kioskMac, kioskFleetKey veya kioskProvisioningSecret eksik');
  }

  applyStoredIdentity();
  return Object.freeze(runtime);
}

// â”€â”€ Public: her backend istegi icin auth header nesnesi â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

/**
 * Operasyonel Main API istekleri icin TEK auth contract'i.
 * Credential'lar HER istekte SQLite'tan okunur (provision sonrasi restart gerekmez).
 * Fleet Key / IoT / Bearer EKLENMEZ.
 */
export function getAuthHeaders(db) {
  const headers = {};
  const appKey = getMeta(db, 'kiosk_app_key');
  const mac = getMeta(db, 'kiosk_mac');
  const deviceId = getMeta(db, 'device_id');
  const buildNumber = getMeta(db, 'kiosk_build_number');
  const serialNo = getMeta(db, 'cihaz_seri_no');
  const marka = getMeta(db, 'cihaz_marka');
  const model = getMeta(db, 'cihaz_model');
  if (appKey && mac) {
    headers['Authorization'] = `AppKey ${appKey}`;
    headers['X-Kiosk-MAC']   = mac;
    if (deviceId) {
      headers['X-Kiosk-Device-ID'] = deviceId;
    }
    if (buildNumber) {
      headers['X-Kiosk-Build-Number'] = buildNumber;
    }
    if (serialNo) headers['X-Kiosk-Serial'] = serialNo;
    if (marka) headers['X-Kiosk-Vendor'] = marka;
    if (model) headers['X-Kiosk-Model'] = model;
  }
  return headers;
}

/** App Key + MAC credential'lari SQLite'ta mevcut mu? */
export function hasAppKeyCredentials(db) {
  return Boolean(getMeta(db, 'kiosk_app_key') && getMeta(db, 'kiosk_mac'));
}

/**
 * Device ID'yi backend'e tek-seferlik baglar (`POST /api/kiosk/v1/identity/enroll/`).
 *
 * Guvenlik:
 *  - Yalniz mevcut App Key + MAC + device_id ile yapilir.
 *  - Backend yalniz `Kiosk.device_id IS NULL` iken baglar (tek seferlik, atomik).
 *  - Ayni deger ile tekrar gonderme idempotenttir (200 doner).
 *  - Farkli deger varsa 409 doner; bu durumda warning loglanir.
 *
 * Device ID'nin TPM tabanli OLMADIGINI ve SQLite DB kopyalanirsa kopyalanabildigini
 * unutma. Donanim guvencesi saglanmaz.
 *
 * @returns {'enrolled'|'already_enrolled'|'conflict'|'error'} durum kodu
 */
export async function enrollDeviceId(db, settings, log, _fetchFn = null) {
  const deviceId = getMeta(db, 'device_id');
  if (!deviceId) {
    log?.warn?.('enrollDeviceId: device_id yok, enrollment atlaniyor');
    return 'error';
  }
  if (getMeta(db, 'device_id_enrolled') === '1') {
    return 'already_enrolled';
  }
  if (!settings.centralApiBase || !hasAppKeyCredentials(db)) {
    log?.debug?.('enrollDeviceId: credential eksik, enrollment atlaniyor');
    return 'error';
  }

  const appKey = getMeta(db, 'kiosk_app_key');
  const mac = getMeta(db, 'kiosk_mac');
  const doFetch = _fetchFn || fetch;
  try {
    const res = await doFetch(`${settings.centralApiBase}/api/kiosk/v1/identity/enroll/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `AppKey ${appKey}`,
        'X-Kiosk-MAC': mac,
        'X-Kiosk-Device-ID': deviceId,
      },
      body: JSON.stringify({ device_id: deviceId }),
      signal: AbortSignal.timeout?.(10000) ?? undefined,
    });

    if (res.status === 200) {
      setMeta(db, 'device_id_enrolled', '1');
      setMeta(db, 'device_id_conflict', '0');  // Basarili; onceki conflict temizle.
      log?.info?.({ deviceId }, 'Device ID backend\'e basariyla baglandi');
      return 'enrolled';
    } else if (res.status === 409) {
      // 409: backend'de FARKLI bir device_id kayitli. Admin sifirlamali.
      const body = await res.json().catch(() => ({}));
      setMeta(db, 'device_id_conflict', '1');
      log?.warn?.({ code: body?.code, deviceId },
        'Device ID conflict (409) — admin cihaz yonetiminden device_id sifirlamali');
      return 'conflict';
    } else if (res.status === 401) {
      // 401: auth katmani reddetti. device_id_mismatch ise conflict flag set et.
      const body = await res.json().catch(() => ({}));
      if (body?.code === 'device_id_mismatch' || body?.code === 'device_id_missing') {
        setMeta(db, 'device_id_conflict', '1');
        log?.warn?.({ code: body?.code, deviceId },
          'Device ID conflict (401) — admin cihaz yonetiminden device_id sifirlamali');
        return 'conflict';
      }
      log?.warn?.({ status: res.status, deviceId }, 'enrollDeviceId: auth hatasi (app_key?)');
      return 'error';
    } else {
      log?.warn?.({ status: res.status, deviceId }, 'enrollDeviceId: beklenmeyen HTTP status');
      return 'error';
    }
  } catch (err) {
    log?.warn?.({ err: err.message }, 'enrollDeviceId: network hatasi');
    return 'error';
  }
}

/**
 * Legacy kimlik kaydini SQLite'tan bir defalik temizler (kullanimdan kaldirildi).
 * Migration gerektirmez; kayit yoksa sorun degil.
 */
export function cleanupLegacyIotToken(db, log = console) {
  try {
    const info = db.prepare("DELETE FROM kiosk_meta WHERE key = 'iot_token'").run();
    if (info?.changes) log?.info?.('Legacy kimlik kaydi kiosk_meta\'dan temizlendi');
  } catch { /* yoksa sorun degil */ }
}

/**
 * Backend 401 â†’ App Key eksik/gecersiz.
 * Bearer/Fleet/IoT fallback YAPILMAZ. 5 ardisik 401'den sonra gecersiz App Key
 * SQLite'tan silinir; provisioning retry dongusu yeniden bootstrap yapar.
 */
export function handle401Error(db, settings, log = console) {
  try { setMeta(db, 'app_key_last_401_at', new Date().toISOString()); } catch {}
  const currentKey = getMeta(db, 'kiosk_app_key');
  log?.warn?.({ event: 'central_auth_401', has_app_key: Boolean(currentKey) },
    'Backend 401: App Key gecersiz; silindi, re-provisioning dongusu devralacak');
  if (currentKey) {
    try {
      setMeta(db, 'kiosk_app_key', '');
      setMeta(db, 'device_id_enrolled', '0');
    } catch { /* yoksa sorun degil */ }
  }
}

/**
 * Backend 403 â†’ kiosk pasif/onaysiz/eczanesiz veya bloke.
 * App Key SILINMEZ; provisioning dongusu baslatilmaz; backoff uygulanir.
 */
export function handle403Error(db, settings, log = console) {
  try { setMeta(db, 'app_key_last_403_at', new Date().toISOString()); } catch {}
  log?.warn?.({ event: 'central_auth_403', has_app_key: Boolean(getMeta(db, 'kiosk_app_key')) },
    'Backend 403: kiosk pasif/onaysiz/eczanesiz olabilir (App Key korunuyor, backoff)');
}
