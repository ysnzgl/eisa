/** Eczacinin saatli seslerinden, su an calinmasi gerekenleri hesaplar. */
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

const clockFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function istanbulClock(nowMs) {
  const parts = Object.fromEntries(clockFormat.formatToParts(nowMs).map((part) => [part.type, part.value]));
  return {
    dateMs: Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)),
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/**
 * Saati gelmis, gecerliligi dolmamis ve calinmamis sesler; en eski saat once.
 * Ayni sesin birikmis saatleri tek calmada birlesir (`keys`).
 */
export function dueScheduledAudios(files, nowMs, played) {
  if (!files?.length) return [];
  const clock = istanbulClock(nowMs);
  const minuteStart = Math.floor(nowMs / MINUTE_MS) * MINUTE_MS;
  const due = [];
  for (const file of files) {
    const keys = [];
    let oldest = Infinity;
    // Gece yarisindan hemen once gelen saat, ertesi gun de gecerli olabilir.
    for (const dayOffset of [0, 1]) {
      const day = new Date(clock.dateMs - dayOffset * DAY_MS);
      if (!file.days.includes(day.getUTCDay() || 7)) continue;
      const date = day.toISOString().slice(0, 10);
      for (const time of file.times) {
        const [hour, minute] = time.split(':').map(Number);
        const age = clock.minutes + dayOffset * 1440 - (hour * 60 + minute);
        if (age < 0 || age > file.grace_minutes) continue;
        const occurredAt = minuteStart - age * MINUTE_MS;
        if (file.valid_from && occurredAt < Date.parse(file.valid_from)) continue;
        const key = `${date}|${time}|${file.id}`;
        if (played.has(key)) continue;
        keys.push(key);
        oldest = Math.min(oldest, occurredAt);
      }
    }
    if (keys.length) due.push({ file, keys, oldest });
  }
  return due.sort((a, b) => a.oldest - b.oldest);
}

const STORAGE_KEY = 'eisa_scheduled_audio_played';

/**
 * Calinan saatler ve her sesin son calinma ani. Kiosk yeniden baslasa da ayni saat
 * ikinci kez calmasin ve sesler arasi en az bekleme korunsun diye saklanir.
 */
export function createPlayedStore(storage) {
  let keys = new Set();
  let lastPlayed = {};
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) || '{}');
    if (Array.isArray(saved?.keys)) keys = new Set(saved.keys);
    if (saved?.lastPlayed && typeof saved.lastPlayed === 'object') lastPlayed = saved.lastPlayed;
  } catch { /* depolama erisilemez: yalniz bellek kullanilir */ }

  function save() {
    try { storage?.setItem(STORAGE_KEY, JSON.stringify({ keys: [...keys], lastPlayed })); } catch { /* bellek yeterli */ }
  }

  return {
    has: (key) => keys.has(key),
    add(newKeys) {
      const cutoff = new Date(Date.now() - 3 * DAY_MS).toISOString().slice(0, 10);
      keys = new Set([...keys, ...newKeys].filter((key) => key.slice(0, 10) >= cutoff));
      save();
    },
    markPlayed(file, startedAt) {
      if (!file.min_gap_minutes) return;
      // Dakika basina yuvarlanir; zamaninda calan ses sonraki saatini kaydirmaz.
      const minute = Math.floor(startedAt / MINUTE_MS) * MINUTE_MS;
      lastPlayed = Object.fromEntries(
        Object.entries({ ...lastPlayed, [file.id]: minute }).filter(([, time]) => time > Date.now() - DAY_MS),
      );
      save();
    },
    isResting(file, nowMs) {
      const elapsed = nowMs - (lastPlayed[file.id] ?? -Infinity);
      // Saat geri alinirsa negatif olur; ses gereksiz yere bekletilmez.
      return elapsed >= 0 && elapsed < (file.min_gap_minutes || 0) * MINUTE_MS;
    },
  };
}
