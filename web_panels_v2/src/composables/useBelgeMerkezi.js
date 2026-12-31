/**
 * Sözleşme ve Belgeler (Belge Merkezi) ekranının mantığı. Eski paneldeki BelgeMerkezi.vue ile aynı istekleri ve kuralları kullanır.
 * Onaylı veya kilitli belge yerinde değişmez: kilitli kayıt yalnız görüntülenir, değişiklik yeni sürüm ya da revizyon taslağı olur.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { toast } from 'vue-sonner';
import { http, humanError } from '../services/api';
import { signatureLabels } from '../services/contractForm';
import { invalidField } from './belgeAlanlari';
import { useConfirm } from './useConfirm.js';

export const API = '/api/belgeler/';
export const SEKMELER = ['Şablonlar', 'Eczane sözleşmeleri', 'Sponsorluk', 'Fiyat teklifleri', 'Teslim tutanakları', 'Onay bekleyenler', 'Arşiv'];
export const BOLUM_ADLARI = {
  eczane: ['Ana sözleşme', 'Ek-1 · Ödeme koşulları', 'Ek-2 · Cihaz teslimi'],
  genel: ['Ana sözleşme', 'Ek-1 · Paket ve yayın', 'Ek-2 · Başlangıç formu'],
  bolgesel: ['Ana sözleşme', 'Ek-1 · Bölge', 'Ek-2 · Şartname', 'Ek-3 · Başlangıç formu'],
};
export const KAPSAM_ADLARI = { standart: 'Standart şablon', pharmacy: 'Eczaneye özel', contract: 'Tek sözleşme', sponsor: 'Sponsora özel', record: 'Belge kaydı' };
export const IMZA_YONTEMLERI = Object.entries(signatureLabels).map(([deger, ad]) => ({ deger, ad }));
export const IMZA_ADLARI = signatureLabels;

export const kapsamTuru = (scope) => ({ eczane: 'pharmacy', sponsor: 'sponsor', sozlesme: 'contract', kayit: 'record' })[scope?.split(':')[0]] || 'standart';
export const onayli = (c) => Boolean(c.eczaci_onay_tarihi || c.islak_imza_url);
export const onayBekliyor = (c) => c.eligible && !onayli(c);
export const sozlesmeDurumu = (c) => (!c.eligible ? c.blocked : onayli(c) ? 'Onaylı' : c.imza_tipi === 'ISLAK' ? 'İmza bekliyor' : 'Onay bekliyor');
const kopya = (x) => JSON.parse(JSON.stringify(x));
const trTarih = (t, saatli = false) => (saatli ? new Date(t).toLocaleString('tr') : new Date(t).toLocaleDateString('tr'));

function indir(adres, ad) {
  const a = document.createElement('a');
  a.href = adres; if (ad) a.download = ad;
  document.body.append(a); a.click(); a.remove();
}

export function useBelgeMerkezi() {
  const route = useRoute(), { confirm } = useConfirm();
  const sor = (message, confirmLabel = 'Evet') => confirm({ title: 'Onay', message, confirmLabel, variant: 'warning' });

  const db = ref({ catalog: {}, docs: [], contracts: [], campaigns: [], pharmacies: [], fields: [] });
  const tab = ref(SEKMELER[0]), search = ref(''), busy = ref(false), failed = ref(false);
  const form = ref(null), history = ref([]), part = ref(0), viewing = ref(null);
  const dialog = ref(''), reason = ref(''), preview = ref(''), missing = ref([]), changes = ref([]);
  const dirty = ref(false), error = ref(''), saving = ref(false), source = ref(null);
  const includeOld = ref(false), targets = ref([]), confirmRevision = ref(false);
  const method = ref('ISLAK'), signed = ref(null), phone = ref(''), code = ref(''), reference = ref('');
  watch([method, phone], () => { code.value = ''; reference.value = ''; signed.value = null; });

  const selectedContract = computed(() => db.value.contracts.find((c) => c.id === form.value?.contract));
  const revisionMode = computed(() => form.value?.scope === 'contract' && selectedContract.value?.staged && !selectedContract.value.editable);
  const sponsorMode = computed(() => ['genel', 'bolgesel'].includes(form.value?.family));
  const isPharmacy = computed(() => form.value?.family === 'eczane');
  const isOffer = computed(() => !!form.value?.family.startsWith('teklif_'));
  const candidates = computed(() => {
    if (!sponsorMode.value) return [];
    const reklamveren = (id) => db.value.campaigns.find((c) => c.id === id)?.advertiser_name?.trim().toLowerCase();
    return db.value.docs
      .filter((d) => d.family === form.value.family && d.scope.startsWith('kayit:') && d.campaign && (form.value.scope !== 'sponsor' || reklamveren(form.value.campaign) === reklamveren(d.campaign)))
      .map((d) => ({ id: d.id, eligible: true, version: d.version, ad: `B${d.id} · ${d.title} · ${d.status} · v${d.version} · Revizyon taslağı` }));
  });
  const chosen = computed(() => candidates.value.filter((c) => targets.value.includes(c.id)));
  const selectEligible = () => { targets.value = candidates.value.filter((c) => c.eligible).map((c) => c.id); };

  function scopeName(row) {
    const [tur, id] = row.scope.split(':');
    if (tur === 'eczane') return db.value.pharmacies.find((x) => String(x.id) === id)?.ad || `Eczane ${id}`;
    if (tur === 'sozlesme') return `SZ-${id}`;
    if (tur === 'sponsor') return id;
    return KAPSAM_ADLARI[kapsamTuru(tur)];
  }
  const matches = (...d) => d.join(' ').toLocaleLowerCase('tr').includes(search.value.toLocaleLowerCase('tr').trim());
  const list = computed(() => {
    const rows = [...db.value.docs];
    for (const [family, item] of Object.entries(db.value.catalog)) if (!rows.some((d) => d.family === family && d.scope === 'standart')) rows.push({ family, title: item.title, scope: 'standart', status: 'Hazır taslak' });
    return rows.filter((d) => matches(d.title, scopeName(d), d.status) && (tab.value === 'Arşiv' ? d.locked : tab.value === 'Şablonlar' ? !d.locked
      : tab.value === 'Fiyat teklifleri' ? d.family.startsWith('teklif_') : tab.value === 'Sponsorluk' && ['genel', 'bolgesel'].includes(d.family)))
      .map((d) => ({ ...d, anahtar: d.id || d.family, kapsam: `${scopeName(d)} · ${BOLUM_ADLARI[d.family] ? `${BOLUM_ADLARI[d.family].length - 1} ek` : 'Belge'}${d.version ? ` · v${d.version}` : ''}` }));
  });
  const contracts = computed(() => db.value.contracts.filter((c) => matches(c.eczane__ad, c.id, c.sozlesme_surumu)
    && (tab.value === 'Arşiv' ? onayli(c) || db.value.archives?.some((a) => a.sozlesme_id === c.id) : tab.value === 'Onay bekleyenler' ? onayBekliyor(c) : true))
    .map((c) => ({ ...c, kimlik: `SZ-${c.id} · ${c.baslangic_tarihi} · ${c.sozlesmebelgesi__surum__no ? `B${c.sozlesmebelgesi__surum__dosya_id} · v${c.sozlesmebelgesi__surum__no}` : c.sozlesme_surumu}`,
      durum: sozlesmeDurumu(c), ek2: c.ek2_islak_imza_url ? 'İmzalı Ek-2' : c.ek2_sms_onay ? 'SMS onaylı Ek-2' : '', arsiv: (db.value.archives ?? []).filter((a) => a.sozlesme_id === c.id) })));
  const showContracts = computed(() => [SEKMELER[1], SEKMELER[4], SEKMELER[5], SEKMELER[6]].includes(tab.value));
  const istatistik = computed(() => [
    { id: 0, ad: 'Yayındaki şablon', sayi: db.value.docs.filter((d) => d.published && !d.scope.startsWith('sozlesme:')).length, tiklanir: true },
    { id: 1, ad: 'Eczane sözleşmesi', sayi: db.value.contracts.length, tiklanir: true },
    { id: 5, ad: 'Onay bekleyen', sayi: db.value.contracts.filter(onayBekliyor).length, tiklanir: true },
    { id: 4, ad: 'İmzalı tutanak', sayi: db.value.contracts.filter((c) => c.ek2_islak_imza_url || c.ek2_sms_onay).length, tiklanir: true },
  ]);

  const action = computed(() => (form.value?.scope === 'contract' ? 'apply' : form.value?.scope === 'record' ? (isOffer.value ? 'accept' : 'final') : 'publish'));
  const actionLabel = computed(() => ({ apply: 'Sözleşmeye uygula', accept: 'Kabulü kaydet', final: 'Arşive kilitle', publish: 'Yayınla' })[action.value]);
  const sectionLabels = computed(() => BOLUM_ADLARI[form.value?.family] || (form.value?.parts ?? []).map((_, i) => (i ? `Ek-${i}` : 'Ana belge')));
  const fieldError = computed(() => {
    const f = form.value;
    if (!f || f.locked) return null;
    for (const [index, html] of f.parts.entries()) {
      const sorun = invalidField(html, db.value.fields);
      if (sorun) return { index, message: `${sectionLabels.value[index]} · Geçersiz alan: ${sorun.slice(0, 120)}` };
    }
    if ([f.header, f.footer, f.terms].some((v) => /{{|}}/.test(v || ''))) return { message: 'Otomatik alanları yalnızca belge metninde kullanın.' };
    return null;
  });
  const outline = computed(() => Array.from(new DOMParser().parseFromString(form.value?.parts[part.value] || '', 'text/html').querySelectorAll('h1,h2,h3')).map((x) => x.textContent));
  const standard = computed(() => db.value.docs.find((d) => d.family === form.value?.family && d.scope === 'standart'));
  const hasUpdate = computed(() => form.value?.scope !== 'standart' && standard.value?.published && standard.value.published !== form.value.origin);
  const kapsamSecenekleri = computed(() => [
    { deger: 'standart', ad: 'Standart şablon' },
    ...(isPharmacy.value ? [{ deger: 'pharmacy', ad: 'Eczaneye özel' }] : []),
    ...(form.value?.scope === 'contract' ? [{ deger: 'contract', ad: 'Sadece bu sözleşme' }] : []),
    ...(!isPharmacy.value ? [{ deger: 'sponsor', ad: 'Sponsora özel' }, { deger: 'record', ad: isOffer.value ? 'Teklif hazırla' : 'Belge hazırla' }] : []),
  ]);
  const durumYazisi = computed(() => (!form.value ? '' : `${KAPSAM_ADLARI[form.value.scope]} · ${form.value.version ? `v${form.value.version}` : 'Yeni'} · ${saving.value ? 'Kaydediliyor…' : dirty.value ? 'Değişiklik var' : form.value.locked ? 'Kilitli' : 'Çalışma alanı'} · ${form.value.parts.length} bölüm · A4`));
  const kaydedilemez = computed(() => saving.value
    || !reason.value.trim()
    || (['accept', 'final'].includes(action.value) && (method.value === 'DIJITAL' ? code.value.length !== 6 : !signed.value))
    || (revisionMode.value && !confirmRevision.value)
    || (includeOld.value && !targets.value.length)
    || (action.value === 'accept' && !form.value?.terms?.trim())
    || (['accept', 'final'].includes(action.value) && missing.value.length > 0));

  let timer, generation = 0;
  async function load() {
    busy.value = true;
    try { db.value = (await http.get(API)).data; failed.value = false; } catch (e) { failed.value = true; error.value = humanError(e); } finally { busy.value = false; }
  }
  watch(tab, () => { search.value = ''; });
  function closeDialog() {
    dialog.value = '';
    if (preview.value) URL.revokeObjectURL(preview.value);
    preview.value = ''; error.value = '';
  }
  async function leave() {
    if (saving.value) return false;
    if (dirty.value && !(await confirm({ title: 'Kaydedilmemiş Değişiklikler', message: 'Kaydedilmemiş değişiklikler silinsin mi?', confirmLabel: 'Değişiklikleri At', variant: 'warning' }))) return false;
    clearTimeout(timer); generation++;
    form.value = null; dirty.value = false; closeDialog();
    return true;
  }
  function unload(e) { if (dirty.value) { e.preventDefault(); e.returnValue = ''; } }
  onBeforeRouteLeave(() => leave());
  onMounted(async () => {
    window.addEventListener('beforeunload', unload);
    await load();
    const c = db.value.contracts.find((x) => x.id === Number(route.query.sozlesme));
    if (c?.editable || c?.staged) editContract(c);
  });
  onBeforeUnmount(() => { clearTimeout(timer); window.removeEventListener('beforeunload', unload); closeDialog(); });

  function setForm(value, hist = []) {
    clearTimeout(timer); generation++;
    dirty.value = false; error.value = ''; history.value = hist; part.value = 0;
    if (value.family === 'eczane' && value.scope !== 'contract') value.contract = undefined;
    form.value = value; source.value = value.revision;
    closeDialog();
  }
  function touch() {
    if (!form.value || form.value.locked) return;
    dirty.value = true; generation++;
    clearTimeout(timer);
    // Kaydedilmiş belgede 20 sn hareketsizlikten sonra taslak kendiliğinden kaydedilir.
    if (form.value.id) timer = setTimeout(() => save('save', true), 20000);
  }
  const detail = async (id, rev) => (await http.get(`${API}${id}/`, { params: { rev } })).data;
  async function open(row, rev = null) {
    if (!row.id) { setForm({ ...kopya(db.value.catalog[row.family]), family: row.family, scope: 'standart' }); return; }
    const d = await detail(row.id, rev);
    setForm({ ...d.content, contract: d.content.contract || undefined, campaign: d.content.campaign || undefined, pharmacy: d.content.pharmacy || undefined,
      id: d.id, title: d.title, family: d.family, scope: kapsamTuru(d.scope), version: d.version, locked: d.locked, origin: d.origin, revision: d.revision }, d.history);
    if (d.locked) output('pdf');
  }
  async function openEk2(row) { await open(row); part.value = 2; }
  function create() {
    setForm({ title: 'Yeni belge', family: `ozel_${crypto.randomUUID()}`, parts: ['<h1>Yeni belge</h1><p></p>'], header: 'e-isa', footer: '', scope: 'standart' });
  }
  function chooseCampaign() {
    const f = form.value;
    if (!f.id && f.scope === 'record' && !dirty.value && db.value.catalog[f.family] && f.campaign) { derive(f.family, 'record', null, f.campaign); return; }
    touch();
  }
  async function restartRecord() {
    if (!dirty.value || (await sor('Değişiklikler yerine yayınlanan şablon kullanılsın mı?'))) derive(form.value.family, 'record', null, form.value.campaign);
  }
  async function derive(family, scope, contract = null, campaign = null, origin = null) {
    campaign = campaign || undefined;
    const advertiser = db.value.campaigns.find((c) => c.id === campaign)?.advertiser_name;
    const custom = contract ? `eczane:${contract.eczane_id}` : advertiser ? `sponsor:${advertiser.trim().toLowerCase()}` : '';
    const choice = [custom, 'standart'].map((s) => db.value.docs.find((d) => d.family === family && d.scope === s && d.published)).find(Boolean);
    const base = choice ? await detail(choice.id, choice.published) : null;
    const data = kopya(base?.content || db.value.catalog[family]);
    setForm({ ...data, family, scope, origin: origin || base?.revision, contract: contract?.id, campaign, pharmacy: contract?.eczane_id,
      title: data.title + (contract ? ` · ${contract.eczane__ad}` : advertiser ? ` · ${advertiser}` : '') });
  }
  async function editContract(c) {
    const row = db.value.docs.find((d) => d.scope === `sozlesme:${c.id}`);
    if (row) return open(row);
    const pinned = db.value.docs.find((d) => d.id === c.sozlesmebelgesi__surum__dosya_id);
    if (pinned) {
      const base = await detail(pinned.id, c.sozlesmebelgesi__surum_id);
      setForm({ ...base.content, scope: 'contract', family: 'eczane', contract: c.id, origin: base.revision, pharmacy: c.eczane_id });
    } else {
      await derive('eczane', 'contract', c);
      form.value.title = `Eczane sözleşmesi · ${c.eczane__ad}`;
    }
  }
  function fork(scope) {
    const f = kopya(form.value);
    if (scope === 'standart' && standard.value && f.family === standard.value.family && f.scope !== 'standart') {
      toast.info('Standart kaydı listeden açın veya ayrı şablon oluşturun.');
      return;
    }
    setForm({ ...f, scope, id: null, version: 0, revision: null, locked: false, origin: source.value || f.origin });
    touch();
  }
  /** Seçim kutusundan gelen metni listedeki asıl kimliğe çevirir (sayı veya metin). */
  const secimKimligi = (liste, v) => (v === '' || v === null || v === undefined ? undefined : liste.find((x) => String(x.id) === String(v))?.id ?? v);
  function alanYaz(alan, deger, enCok) { form.value[alan] = String(deger ?? '').slice(0, enCok); touch(); }
  function secimYaz(alan, liste, deger) { form.value[alan] = secimKimligi(liste, deger); }

  async function save(operation = 'save', auto = false, sendCode = false) {
    if (saving.value || !form.value || fieldError.value) return;
    clearTimeout(timer);
    saving.value = true; error.value = '';
    const tick = generation;
    try {
      const payload = {
        ...form.value, reason: auto ? 'Otomatik kayıt' : reason.value, action: operation,
        ...(operation === 'publish' && sponsorMode.value && includeOld.value ? { targets: targets.value, expected: Object.fromEntries(chosen.value.map((c) => [c.id, c.version])) } : {}),
        confirmRevision: operation === 'apply' && confirmRevision.value,
      };
      let body = payload;
      if (['accept', 'final'].includes(operation)) {
        payload.method = method.value;
        if (method.value === 'DIJITAL') Object.assign(payload, { phone: phone.value, code: code.value, sendCode });
        else { body = new FormData(); body.append('payload', JSON.stringify(payload)); body.append('signed', signed.value); }
      }
      const { data } = await http.post(API, body);
      if (sendCode) { reference.value = data.reference; toast.success('Belge onay kodu gönderildi.'); return; }
      if (data.locked) form.value.approval = { method: method.value, file_sha256: !!signed.value };
      Object.assign(form.value, { id: data.id, version: data.version, locked: data.locked });
      if (tick === generation) dirty.value = false;
      const d = await detail(data.id);
      history.value = d.history; source.value = d.revision; reason.value = '';
      closeDialog();
      await load();
      if (data.distribution?.staged || data.distribution?.updated) {
        toast.success(`Yayınlandı. ${data.distribution.updated} kayıt güncellendi, ${data.distribution.staged} revizyon taslağı hazırlandı.`);
        tab.value = sponsorMode.value ? 'Sponsorluk' : 'Eczane sözleşmeleri';
        form.value = null; dirty.value = false; search.value = '';
      } else if (!auto) toast.success(operation === 'save' ? 'Taslak kaydedildi' : data.status);
      if (data.locked) await output('pdf');
      if (operation === 'apply') { form.value = null; tab.value = 'Eczane sözleşmeleri'; search.value = ''; }
    } catch (e) {
      error.value = humanError(e);
    } finally { saving.value = false; }
  }
  async function confirmAction() {
    signed.value = null; phone.value = ''; code.value = ''; reference.value = ''; method.value = 'ISLAK';
    if (fieldError.value) return;
    includeOld.value = false; targets.value = []; confirmRevision.value = false; reason.value = ''; error.value = '';
    clearTimeout(timer);
    try {
      const { data } = await http.post(API, { ...form.value, action: 'check' });
      missing.value = data.missing.flat();
      dialog.value = 'confirm';
    } catch (e) { error.value = humanError(e); }
  }
  async function output(fmt, one = false) {
    error.value = '';
    try {
      const f = form.value;
      const { data } = f.locked ? await http.get(`${API}${f.id}/`, { params: { format_name: fmt }, responseType: 'blob' })
        : await http.post(API, { ...f, action: fmt, part: one ? part.value : null }, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      if (fmt === 'pdf' || fmt === 'signed') { closeDialog(); preview.value = url; dialog.value = 'pdf'; }
      else { indir(url, `${f.title}.docx`); setTimeout(() => URL.revokeObjectURL(url), 10000); }
    } catch { error.value = 'Çıktı hazırlanamadı. Belgeyi ve otomatik alanları kontrol edin.'; }
  }
  async function importWord(file) {
    if (!file) return;
    const original = form.value, section = part.value, body = new FormData();
    body.append('action', 'import'); body.append('file', file);
    try {
      const { data } = await http.post(API, body);
      if (form.value !== original || part.value !== section || saving.value) return;
      const sections = data.parts || [data.html], whole = sections.length > 1;
      if (whole && sections.length !== original.parts.length) { error.value = 'Word bölüm sayısı belge setiyle eşleşmiyor. Aynı şablondan alınan dosyayı seçin.'; return; }
      if (!(await sor(`${whole ? 'Ana metin ve tüm ekler' : 'Seçili bölüm'} Word içeriğiyle değiştirilsin mi? Aktarımdan sonra sayfa düzenini ve görselleri kontrol edin.`, 'Değiştir'))) return;
      if (form.value !== original || part.value !== section) return;
      error.value = '';
      if (whole) original.parts = sections; else original.parts[section] = sections[0];
      touch();
    } catch (e) { error.value = humanError(e); }
  }
  async function adoptStandard() {
    if (!(await sor('Seçili bölümdeki özel metin standart sürümle değiştirilsin mi?', 'Değiştir'))) return;
    const d = await detail(standard.value.id, standard.value.published);
    if (d.content.parts[part.value]) {
      form.value.parts[part.value] = d.content.parts[part.value];
      if (d.content.parts.every((s, i) => s === form.value.parts[i])) form.value.origin = d.revision;
      touch();
    }
  }
  async function compare(id, rev) {
    try {
      const { data } = await http.post(API, { ...form.value, action: 'diff', other: rev });
      changes.value = data; dialog.value = 'diff';
    } catch (e) { error.value = humanError(e); }
  }
  async function restore(rev, currentOnly = false) {
    if (!(await sor('Seçili sürüm çalışma alanına alınsın mı? Kaydettiğinizde yeni bir sürüm oluşur.', 'Taslağa al'))) return;
    const d = await detail(form.value.id, rev);
    if (currentOnly) {
      if (!d.content.parts[part.value]) { toast.info('Bu sürümde seçili ek bulunmuyor.'); return; }
      form.value.parts[part.value] = d.content.parts[part.value];
    } else {
      part.value = 0;
      Object.assign(form.value, { parts: d.content.parts, header: d.content.header, footer: d.content.footer, terms: d.content.terms || '' });
    }
    closeDialog(); touch();
  }
  async function convert(row) {
    const d = await detail(row.id);
    const family = row.family === 'teklif_kiosk' ? 'eczane' : row.family.includes('bolge') ? 'bolgesel' : 'genel';
    const c = family === 'eczane' ? db.value.contracts.find((x) => x.id === d.content.contract) : null;
    if (family === 'eczane' && !c?.editable) { toast.error('Teklife bağlı, onaysız bir eczane sözleşmesi gerekli.'); return; }
    if (c) { await editContract(c); form.value.origin = d.revision; } else await derive(family, 'record', null, d.content.campaign, d.revision);
    const p = document.createElement('p');
    p.textContent = d.content.terms;
    const heading = `Kabul edilen ticari koşullar • B${row.id}`;
    if (form.value.parts[1].includes(heading)) return;
    form.value.parts[1] += `<h2>${heading}</h2>${p.outerHTML}`;
    touch();
  }
  async function delivery(c, state) {
    try { await http.post(API, { action: 'delivery', contract: c.id, state }); } catch (e) { toast.error(humanError(e)); }
    await load();
  }
  async function signedArchive(row) {
    try {
      const { data } = await http.get(`${API}arsiv/${row.id}/`, { params: { download: 'files' } });
      if (!data.length) { toast.info('Bu sürüme imzalı tarama yüklenmemiş.'); return; }
      for (const item of data) indir(`${http.defaults.baseURL || ''}${API}arsiv/${row.id}/?download=${item}`);
    } catch (e) { toast.error(humanError(e)); }
  }
  async function previous(row, zip = false) {
    try {
      const { data } = await http.get(`${API}arsiv/${row.id}/`, { params: { download: zip ? 'zip' : 'pdf' }, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      if (zip) { indir(url, `SZ-${row.sozlesme_id}-arsiv-${row.id}.zip`); setTimeout(() => URL.revokeObjectURL(url), 10000); }
      else { closeDialog(); preview.value = url; dialog.value = 'pdf'; }
    } catch (e) { toast.error(humanError(e)); }
  }
  function goruntule(c, tur = 'view') { viewing.value = c; dialog.value = tur; }
  const teslimGecmisi = computed(() => (viewing.value?.sozlesmebelgesi__gecmis ?? []).map((e) => ({ id: e.at, baslik: e.state, alt: `${e.by} · ${trTarih(e.at, true)}` })));
  const arsivSatirlari = computed(() => (viewing.value?.arsiv ?? []).map((a) => ({ ...a, tarihYazi: trTarih(a.tarih) })));

  return {
    db, tab, search, busy, failed, form, history, part, viewing, dialog, reason, preview, missing, changes, dirty, error, saving,
    includeOld, targets, confirmRevision, method, signed, phone, code, reference,
    selectedContract, revisionMode, sponsorMode, isPharmacy, isOffer, candidates, list, contracts, showContracts, istatistik,
    action, actionLabel, sectionLabels, fieldError, outline, standard, hasUpdate, kapsamSecenekleri, durumYazisi, kaydedilemez, teslimGecmisi, arsivSatirlari,
    load, closeDialog, leave, touch, open, openEk2, create, chooseCampaign, restartRecord, derive, editContract, fork, save, confirmAction, output,
    importWord, adoptStandard, compare, restore, convert, delivery, signedArchive, previous, selectEligible, goruntule, alanYaz, secimYaz, scopeName,
  };
}
