<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { toast } from 'vue-sonner';
import { http, humanError } from '../../services/api';
import SozlesmeMatbu from '../../components/shared/SozlesmeMatbu.vue';
import { invalidField } from './belgeAlanlari';
import BelgeEditor from './BelgeEditor.vue';

import { signatureLabels } from '../../services/contractForm';
const method = ref('ISLAK');
const signed = ref(null);
const phone = ref('');
const code = ref('');
const reference = ref('');
watch([method, phone], () => { code.value = ''; reference.value = ''; signed.value = null; });
const api = '/api/belgeler/';
const route = useRoute();
const db = ref({ catalog: {}, docs: [], contracts: [], campaigns: [], pharmacies: [], fields: [] });
const tab = ref('Şablonlar'),
  search = ref(''),
  busy = ref(false),
  failed = ref(false);
const form = ref(null),
  history = ref([]),
  part = ref(0),
  editor = ref(null),
  viewing = ref(null);
const dialog = ref(''),
  reason = ref(''),
  preview = ref(''),
  missing = ref([]),
  changes = ref([]);
const dirty = ref(false),
  error = ref(''),
  saving = ref(false),
  source = ref(null);
const includeOld = ref(false);
const targets = ref([]);
const confirmRevision = ref(false);
const selectedContract = computed(() => db.value.contracts.find((c) => c.id === form.value?.contract));
const revisionMode = computed(
  () =>
    form.value?.scope === 'contract' && selectedContract.value?.staged && !selectedContract.value.editable,
);
const sponsorMode = computed(() => ['genel', 'bolgesel'].includes(form.value?.family));
const candidates = computed(() => {
  if (!sponsorMode.value) return [];
  const advertiser = (id) =>
    db.value.campaigns
      .find((c) => c.id === id)
      ?.advertiser_name?.trim()
      .toLowerCase();
  return db.value.docs
    .filter(
      (d) =>
        d.family === form.value.family &&
        d.scope.startsWith('kayit:') &&
        d.campaign &&
        (form.value.scope !== 'sponsor' || advertiser(form.value.campaign) === advertiser(d.campaign)),
    )
    .map((d) => ({
      id: d.id,
      eligible: true,
      protected: true,
      version: d.version,
      eczane__ad: d.title,
      baslangic_tarihi: d.status,
      sozlesme_surumu: 'v' + d.version,
    }));
});
const chosen = computed(() => candidates.value.filter((c) => targets.value.includes(c.id)));
function selectEligible() {
  targets.value = candidates.value.filter((c) => c.eligible).map((c) => c.id);
}
async function signedArchive(row) {
  const { data } = await http.get(api + 'arsiv/' + row.id + '/', { params: { download: 'files' } });
  if (!data.length) return toast.info('Bu sürüme imzalı tarama yüklenmemiş.');
  for (const item of data) {
    const a = document.createElement('a');
    a.href = (http.defaults.baseURL || '') + api + 'arsiv/' + row.id + '/?download=' + item;
    a.click();
  }
}
async function previous(row, zip = false) {
  const { data } = await http.get(api + 'arsiv/' + row.id + '/', {
    params: { download: zip ? 'zip' : 'pdf' },
    responseType: 'blob',
  });
  const url = URL.createObjectURL(data);
  if (zip) {
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SZ-' + row.sozlesme_id + '-arsiv-' + row.id + '.zip';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } else {
    closeDialog();
    preview.value = url;
    dialog.value = 'pdf';
  }
}
const tabs = [
  'Şablonlar',
  'Eczane sözleşmeleri',
  'Sponsorluk',
  'Fiyat teklifleri',
  'Teslim tutanakları',
  'Onay bekleyenler',
  'Arşiv',
];
const labels = {
  eczane: ['Ana sözleşme', 'Ek-1 · Ödeme koşulları', 'Ek-2 · Cihaz teslimi'],
  genel: ['Ana sözleşme', 'Ek-1 · Paket ve yayın', 'Ek-2 · Başlangıç formu'],
  bolgesel: ['Ana sözleşme', 'Ek-1 · Bölge', 'Ek-2 · Şartname', 'Ek-3 · Başlangıç formu'],
};
const scopeNames = {
  standart: 'Standart şablon',
  pharmacy: 'Eczaneye özel',
  contract: 'Tek sözleşme',
  sponsor: 'Sponsora özel',
  record: 'Belge kaydı',
};
function scopeType(scope) {
  return (
    { eczane: 'pharmacy', sponsor: 'sponsor', sozlesme: 'contract', kayit: 'record' }[scope?.split(':')[0]] ||
    'standart'
  );
}
function scopeName(row) {
  const [kind, id] = row.scope.split(':');
  if (kind === 'eczane') return db.value.pharmacies.find((x) => String(x.id) === id)?.ad || 'Eczane ' + id;
  if (kind === 'sozlesme') return 'SZ-' + id;
  if (kind === 'sponsor') return id;
  return scopeNames[scopeType(kind)];
}
function matches(...values) {
  return values.join(' ').toLocaleLowerCase('tr').includes(search.value.toLocaleLowerCase('tr').trim());
}
const list = computed(() => {
  const rows = [...db.value.docs];
  for (const [family, item] of Object.entries(db.value.catalog)) {
    if (!rows.some((d) => d.family === family && d.scope === 'standart'))
      rows.push({ family, title: item.title, scope: 'standart', status: 'Hazır taslak' });
  }
  return rows.filter(
    (d) =>
      matches(d.title, scopeName(d), d.status) &&
      (tab.value === 'Arşiv'
        ? d.locked
        : tab.value === 'Şablonlar'
          ? !d.locked
          : tab.value === 'Fiyat teklifleri'
            ? d.family.startsWith('teklif_')
            : tab.value === 'Sponsorluk' && ['genel', 'bolgesel'].includes(d.family)),
  );
});
function isApproved(c) {
  return Boolean(c.eczaci_onay_tarihi || c.islak_imza_url);
}
function awaitsApproval(c) {
  return c.eligible && !isApproved(c);
}
const contracts = computed(() =>
  db.value.contracts.filter(
    (c) =>
      matches(c.eczane__ad, c.id, c.sozlesme_surumu) &&
      (tab.value === 'Arşiv'
        ? isApproved(c) || db.value.archives?.some((a) => a.sozlesme_id === c.id)
        : tab.value === 'Onay bekleyenler'
          ? awaitsApproval(c)
          : true),
  ),
);
const showContracts = computed(() => [tabs[1], tabs[4], tabs[5], tabs[6]].includes(tab.value));
const isPharmacy = computed(() => form.value?.family === 'eczane');
const isOffer = computed(() => form.value?.family.startsWith('teklif_'));
const action = computed(() =>
  form.value.scope === 'contract'
    ? 'apply'
    : form.value.scope === 'record'
      ? isOffer.value
        ? 'accept'
        : 'final'
      : 'publish',
);
const actionLabel = computed(
  () =>
    ({ apply: 'Sözleşmeye uygula', accept: 'Kabulü kaydet', final: 'Arşive kilitle', publish: 'Yayınla' })[
      action.value
    ],
);
const sectionLabels = computed(
  () => labels[form.value.family] || form.value.parts.map((_, i) => (i ? 'Ek-' + i : 'Ana belge')),
);
const fieldError = computed(() => {
  const f = form.value;
  if (!f || f.locked) return null;
  for (const [index, html] of f.parts.entries()) {
    const problem = invalidField(html, db.value.fields);
    if (problem) return {index, message: sectionLabels.value[index] + ' · Geçersiz alan: ' + problem.slice(0, 120)};
  }
  if ([f.header, f.footer, f.terms].some(value => /{{|}}/.test(value || '')))
    return {message: 'Otomatik alanları yalnızca belge metninde kullanın.'};
  return null;
});
const outline = computed(() => {
  const doc = new DOMParser().parseFromString(form.value?.parts[part.value] || '', 'text/html');
  return Array.from(doc.querySelectorAll('h1,h2,h3')).map((x) => x.textContent);
});
const standard = computed(() =>
  db.value.docs.find((d) => d.family === form.value?.family && d.scope === 'standart'),
);
const hasUpdate = computed(
  () =>
    form.value?.scope !== 'standart' &&
    standard.value?.published &&
    standard.value.published !== form.value.origin,
);
let timer,
  generation = 0;
async function load() {
  busy.value = true;
  try {
    db.value = (await http.get(api)).data;
    failed.value = false;
  } catch (e) {
    failed.value = true;
    error.value = humanError(e);
  } finally {
    busy.value = false;
  }
}
onMounted(async () => {
  await load();
  const c = db.value.contracts.find((c) => c.id === Number(route.query.sozlesme));
  if (c?.editable || c?.staged) editContract(c);
});
watch(tab, () => {
  search.value = '';
});
function closeDialog() {
  dialog.value = '';
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = '';
  error.value = '';
}
function leave() {
  if (saving.value || (dirty.value && !window.confirm('Kaydedilmemiş değişiklikler silinsin mi?')))
    return false;
  clearTimeout(timer);
  generation++;
  form.value = null;
  dirty.value = false;
  closeDialog();
  return true;
}
function unload(e) {
  if (dirty.value) {
    e.preventDefault();
    e.returnValue = '';
  }
}
window.addEventListener('beforeunload', unload);
onBeforeRouteLeave(leave);
onBeforeUnmount(() => {
  clearTimeout(timer);
  window.removeEventListener('beforeunload', unload);
  closeDialog();
});
function setForm(value, hist = []) {
  clearTimeout(timer);
  generation++;
  dirty.value = false;
  error.value = '';
  history.value = hist;
  part.value = 0;
  if (value.family === 'eczane' && value.scope !== 'contract') value.contract = undefined;
  form.value = value;
  source.value = value.revision;
  closeDialog();
}
function touch() {
  if (!form.value || form.value.locked) return;
  dirty.value = true;
  generation++;
  clearTimeout(timer);
  if (form.value.id) timer = setTimeout(() => save('save', true), 20000);
}
async function detail(id, rev) {
  return (await http.get(api + id + '/', { params: { rev } })).data;
}
async function open(row, rev = null) {
  if (!row.id) {
    setForm({ ...structuredCloneRaw(db.value.catalog[row.family]), family: row.family, scope: 'standart' });
    return;
  }
  const d = await detail(row.id, rev);
  setForm(
    {
      ...d.content,
      contract: d.content.contract || undefined,
      campaign: d.content.campaign || undefined,
      pharmacy: d.content.pharmacy || undefined,
      id: d.id,
      title: d.title,
      family: d.family,
      scope: scopeType(d.scope),
      version: d.version,
      locked: d.locked,
      origin: d.origin,
      revision: d.revision,
    },
    d.history,
  );
  if (d.locked) output('pdf');
}
function structuredCloneRaw(item) {
  return JSON.parse(JSON.stringify(item));
}
function create() {
  setForm({
    title: 'Yeni belge',
    family: 'ozel_' + crypto.randomUUID(),
    parts: ['<h1>Yeni belge</h1><p></p>'],
    header: 'e-isa',
    footer: '',
    scope: 'standart',
  });
}
function chooseCampaign() {
  const f = form.value;
  if (!f.id && f.scope === 'record' && !dirty.value && db.value.catalog[f.family] && f.campaign) {
    derive(f.family, 'record', null, f.campaign);
    return;
  }
  touch();
}
function restartRecord() {
  if (!dirty.value || window.confirm('Değişiklikler yerine yayınlanan şablon kullanılsın mı?'))
    derive(form.value.family, 'record', null, form.value.campaign);
}
async function derive(family, scope, contract = null, campaign = null, origin = null) {
  campaign = campaign || undefined;
  const advertiser = db.value.campaigns.find((c) => c.id === campaign)?.advertiser_name;
  const custom = contract
    ? 'eczane:' + contract.eczane_id
    : advertiser
      ? 'sponsor:' + advertiser.trim().toLowerCase()
      : '';
  const choice = [custom, 'standart']
    .map((s) => db.value.docs.find((d) => d.family === family && d.scope === s && d.published))
    .find(Boolean);
  const base = choice ? await detail(choice.id, choice.published) : null;
  const data = structuredCloneRaw(base?.content || db.value.catalog[family]);
  setForm({
    ...data,
    family,
    scope,
    origin: origin || base?.revision,
    contract: contract?.id,
    campaign,
    pharmacy: contract?.eczane_id,
    title: data.title + (contract ? ' · ' + contract.eczane__ad : advertiser ? ' · ' + advertiser : ''),
  });
}
async function editContract(c) {
  const row = db.value.docs.find((d) => d.scope === 'sozlesme:' + c.id);
  if (row) return open(row);
  const pinned = db.value.docs.find((d) => d.id === c.sozlesmebelgesi__surum__dosya_id);
  if (pinned) {
    const base = await detail(pinned.id, c.sozlesmebelgesi__surum_id);
    setForm({
      ...base.content,
      scope: 'contract',
      family: 'eczane',
      contract: c.id,
      origin: base.revision,
      pharmacy: c.eczane_id,
    });
  } else {
    await derive('eczane', 'contract', c);
    form.value.title = 'Eczane sözleşmesi · ' + c.eczane__ad;
  }
}
function fork(scope) {
  const f = structuredCloneRaw(form.value);
  if (
    scope === 'standart' &&
    standard.value &&
    f.family === standard.value.family &&
    f.scope !== 'standart'
  ) {
    toast.info('Standart kaydı listeden açın veya ayrı şablon oluşturun.');
    return;
  }
  setForm({
    ...f,
    scope,
    id: null,
    version: 0,
    revision: null,
    locked: false,
    origin: source.value || f.origin,
  });
  touch();
}
async function save(operation = 'save', auto = false, sendCode = false) {
  if (saving.value || !form.value || fieldError.value) return;
  clearTimeout(timer);
  saving.value = true;
  error.value = '';
  const tick = generation;
  try {
    const payload = {
      ...form.value,
      reason: auto ? 'Otomatik kayıt' : reason.value,
      action: operation,
      ...(operation === 'publish' && sponsorMode.value && includeOld.value
        ? {
            targets: targets.value,
            expected: Object.fromEntries(chosen.value.map((c) => [c.id, c.version])),
          }
        : {}),
      confirmRevision: operation === 'apply' && confirmRevision.value,
    };
    let body = payload;
    if (['accept', 'final'].includes(operation)) {
      payload.method = method.value;
      if (method.value === 'DIJITAL') {
        Object.assign(payload, { phone: phone.value, code: code.value, sendCode });
      } else {
        body = new FormData();
        body.append('payload', JSON.stringify(payload));
        body.append('signed', signed.value);
      }
    }
    const { data } = await http.post(api, body);
    if (sendCode) {
      reference.value = data.reference;
      toast.success('Belge onay kodu gönderildi.');
      return;
    }
    if (data.locked) form.value.approval = { method: method.value, file_sha256: !!signed.value };
    Object.assign(form.value, { id: data.id, version: data.version, locked: data.locked });
    if (tick === generation) dirty.value = false;
    const d = await detail(data.id);
    history.value = d.history;
    source.value = d.revision;
    reason.value = '';
    closeDialog();
    await load();
    if (data.distribution?.staged || data.distribution?.updated) {
      toast.success(
        'Yayınlandı. ' +
          data.distribution.updated +
          ' kayıt güncellendi, ' +
          data.distribution.staged +
          ' revizyon taslağı hazırlandı.',
      );
      tab.value = sponsorMode.value ? 'Sponsorluk' : 'Eczane sözleşmeleri';
      form.value = null;
      dirty.value = false;
      search.value = '';
    } else if (!auto) toast.success(operation === 'save' ? 'Taslak kaydedildi' : data.status);
    if (data.locked) await output('pdf');
    if (operation === 'apply') {
      form.value = null;
      tab.value = 'Eczane sözleşmeleri';
      search.value = '';
    }
  } catch (e) {
    error.value = humanError(e);
  } finally {
    saving.value = false;
  }
}
async function confirmAction() {
  signed.value = null;
  phone.value = code.value = reference.value = '';
  method.value = 'ISLAK';
  if (fieldError.value) return;
  includeOld.value = false;
  targets.value = [];
  confirmRevision.value = false;
  reason.value = '';
  error.value = '';
  clearTimeout(timer);
  try {
    const { data } = await http.post(api, { ...form.value, action: 'check' });
    missing.value = data.missing.flat();
    dialog.value = 'confirm';
  } catch (e) {
    error.value = humanError(e);
  }
}
async function output(fmt, one = false) {
  error.value = '';
  try {
    const f = form.value;
    const { data } = f.locked
      ? await http.get(api + f.id + '/', { params: { format_name: fmt }, responseType: 'blob' })
      : await http.post(api, { ...f, action: fmt, part: one ? part.value : null }, { responseType: 'blob' });
    const url = URL.createObjectURL(data);
    if (fmt === 'pdf' || fmt === 'signed') {
      closeDialog();
      preview.value = url;
      dialog.value = 'pdf';
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = f.title + '.docx';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  } catch {
    error.value = 'Çıktı hazırlanamadı. Belgeyi ve otomatik alanları kontrol edin.';
  }
}
async function importWord(file) {
  if (!file) return;
  const original = form.value;
  const section = part.value;
  const body = new FormData();
  body.append('action', 'import');
  body.append('file', file);
  try {
    const {data} = await http.post(api, body);
    if (form.value !== original || part.value !== section || saving.value) return;
    const sections = data.parts || [data.html];
    const whole = sections.length > 1;
    if (whole && sections.length !== original.parts.length) {
      error.value = 'Word bölüm sayısı belge setiyle eşleşmiyor. Aynı şablondan alınan dosyayı seçin.';
      return;
    }
    if (!window.confirm((whole ? 'Ana metin ve tüm ekler' : 'Seçili bölüm') +
      ' Word içeriğiyle değiştirilsin mi? Aktarımdan sonra sayfa düzenini ve görselleri kontrol edin.')) return;
    error.value = '';
    if (whole) original.parts = sections;
    else original.parts[section] = sections[0];
    touch();
  } catch (e) {
    error.value = humanError(e);
  }
}
async function adoptStandard() {
  if (!window.confirm('Seçili bölümdeki özel metin standart sürümle değiştirilsin mi?')) return;
  const d = await detail(standard.value.id, standard.value.published);
  if (d.content.parts[part.value]) {
    form.value.parts[part.value] = d.content.parts[part.value];
    if (d.content.parts.every((s, i) => s === form.value.parts[i])) form.value.origin = d.revision;
    touch();
  }
}
async function compare(id, rev) {
  const { data } = await http.post(api, { ...form.value, action: 'diff', other: rev });
  changes.value = data;
  dialog.value = 'diff';
}
async function restore(rev, currentOnly = false) {
  if (!window.confirm('Seçili sürüm çalışma alanına alınsın mı? Kaydettiğinizde yeni bir sürüm oluşur.'))
    return;
  const d = await detail(form.value.id, rev);
  if (currentOnly) {
    if (!d.content.parts[part.value]) return toast.info('Bu sürümde seçili ek bulunmuyor.');
    form.value.parts[part.value] = d.content.parts[part.value];
  } else {
    part.value = 0;
    Object.assign(form.value, {
      parts: d.content.parts,
      header: d.content.header,
      footer: d.content.footer,
      terms: d.content.terms || '',
    });
  }
  closeDialog();
  touch();
}
async function convert(row) {
  const d = await detail(row.id);
  const family =
    row.family === 'teklif_kiosk' ? 'eczane' : row.family.includes('bolge') ? 'bolgesel' : 'genel';
  const c = family === 'eczane' ? db.value.contracts.find((x) => x.id === d.content.contract) : null;
  if (family === 'eczane' && !c?.editable) {
    toast.error('Teklife bağlı, onaysız bir eczane sözleşmesi gerekli.');
    return;
  }
  if (c) {
    await editContract(c);
    form.value.origin = d.revision;
  } else {
    await derive(family, 'record', null, d.content.campaign, d.revision);
  }
  const text = document.createElement('p');
  text.textContent = d.content.terms;
  const heading = 'Kabul edilen ticari koşullar • B' + row.id;
  if (form.value.parts[1].includes(heading)) return;
  form.value.parts[1] += '<h2>' + heading + '</h2>' + text.outerHTML;
  touch();
}
async function delivery(c, state) {
  try {
    await http.post(api, { action: 'delivery', contract: c.id, state });
    await load();
  } catch (e) {
    toast.error(humanError(e));
    await load();
  }
}
</script>
<template>
  <main class="bm eisa-page">
    <template v-if="!form">
      <header class="eisa-page-header">
        <div>
          <p class="eisa-eyebrow">YÖNETİM / BELGELER</p>
          <h1 class="eisa-page-title">Sözleşme ve Belgeler</h1>
          <p class="eisa-page-subtitle">Şablonları düzenleyin, sözleşmelerin onay ve teslim durumunu takip edin.</p>
        </div>
        <button class="primary eisa-btn eisa-btn-cta" @click="create"><i class="fa-solid fa-plus" /> Yeni şablon</button>
      </header>
      <div v-if="failed" class="warning">{{ error }} <button class="eisa-btn" @click="load">Yeniden dene</button></div>
      <div class="stats eisa-stats">
        <button class="eisa-stat-card"
          v-for="[name, count, icon, target] in [
            [
              'Yayındaki şablon',
              db.docs.filter((d) => d.published && !d.scope.startsWith('sozlesme:')).length,
              'layer-group',
              0,
            ],
            ['Eczane sözleşmesi', db.contracts.length, 'file-contract', 1],
            [
              'Onay bekleyen',
              db.contracts.filter(awaitsApproval).length,
              'clock',
              5,
            ],
            ['İmzalı tutanak', db.contracts.filter((c) => c.ek2_islak_imza_url || c.ek2_sms_onay).length, 'signature', 4],
          ]"
          :key="name"
          @click="tab = tabs[target]"
        >
          <i :class="'fa-solid fa-' + icon" />
          <span class="eisa-stat-label">{{ name }}</span>
          <strong class="eisa-stat-value">{{ count }}</strong>
        </button>
      </div>
      <nav aria-label="Belge kategorileri">
        <button
          v-for="item in tabs"
          :key="item"
          :aria-pressed="tab === item"
          :class="{ active: tab === item }"
          @click="tab = item"
        >
          {{ item }}
        </button>
      </nav>
      <section class="library eisa-panel">
        <div class="bar filters">
          <h2>{{ tab }}</h2>
          <input class="eisa-field"
            v-model="search"
            type="search"
            placeholder="Başlık, eczane veya durum ara…"
            aria-label="Belge ara"
          />
        </div>
        <div v-if="busy" class="empty">Kayıtlar yükleniyor…</div>
        <div v-else-if="!list.length && (!showContracts || !contracts.length)" class="empty">
          Gösterilecek kayıt yok.
        </div>
        <article v-for="row in list" :key="row.id || row.family">
          <i
            class="doc fa-regular"
            :class="row.family.startsWith('teklif') ? 'fa-file-lines' : 'fa-file-word'"
          />
          <div class="grow">
            <h3>{{ row.title }}</h3>
            <span
              >{{ scopeName(row) }} ·
              {{ labels[row.family] ? labels[row.family].length - 1 + ' ek' : 'Belge' }}
              {{ row.version ? ' · v' + row.version : '' }}</span
            >
          </div>
          <span class="pill" :class="{ live: row.published || row.locked }">{{ row.status }}</span>
          <button class="eisa-btn" v-if="row.status === 'Kabul edildi'" @click="convert(row)">Sözleşmeye dönüştür</button>
          <button class="eisa-btn"
            v-if="
              !row.locked && row.scope === 'standart' && row.family !== 'eczane' && db.catalog[row.family]
            "
            @click="derive(row.family, 'record')"
          >
            + Belge
          </button>
          <button class="eisa-btn"
            v-if="row.family === 'eczane' && row.scope === 'standart'"
            @click="open(row).then(() => (part = 2))"
          >
            Ek-2
          </button>
          <button class="eisa-btn" @click="open(row)">
            {{ row.locked ? 'Görüntüle' : 'Düzenle' }} <i class="fa-solid fa-angle-right" />
          </button>
        </article>
        <template v-if="showContracts">
          <article v-for="c in contracts" :key="'c' + c.id">
            <i class="doc fa-solid fa-file-contract" />
            <div class="grow">
              <h3>{{ c.eczane__ad }}</h3>
              <span
                >SZ-{{ c.id }} · {{ c.baslangic_tarihi }} ·
                {{
                  c.sozlesmebelgesi__surum__no
                    ? 'B' + c.sozlesmebelgesi__surum__dosya_id + ' · v' + c.sozlesmebelgesi__surum__no
                    : c.sozlesme_surumu
                }}</span
              >
              <details v-if="c.sozlesmebelgesi__gecmis?.length">
                <summary>Teslim geçmişi</summary>
                <div v-for="evt in c.sozlesmebelgesi__gecmis" :key="evt.at">
                  {{ evt.by }} · {{ new Date(evt.at).toLocaleString('tr') }} · {{ evt.state }}
                </div>
              </details>
            </div>
            <span class="pill" :class="{ live: c.eligible && isApproved(c) }">{{
              !c.eligible
                ? c.blocked
                : isApproved(c)
                  ? 'Onaylı'
                  : c.imza_tipi === 'ISLAK'
                    ? 'İmza bekliyor'
                    : 'Onay bekliyor'
            }}</span>
            <span v-if="c.ek2_islak_imza_url">İmzalı Ek-2</span><span v-else-if="c.ek2_sms_onay">SMS onaylı Ek-2</span>
            <select class="eisa-field"
              v-if="tab === tabs[4]"
              :value="c.sozlesmebelgesi__teslim || ''"
              aria-label="Teslim durumu"
              @change="delivery(c, $event.target.value)"
            >
              <option value="" disabled>Durum seç</option>
              <option v-for="s in db.delivery" :key="s">{{ s }}</option>
            </select>
            <button v-if="c.eligible && c.staged" class="primary eisa-btn eisa-btn-cta" @click="editContract(c)">
              Revizyonu incele
            </button>
            <button class="eisa-btn" v-else-if="c.editable" @click="editContract(c)">Metni düzenle</button>
            <details v-if="db.archives?.some((a) => a.sozlesme_id === c.id)" class="archive-list">
              <summary>Önceki belgeler</summary>
              <div v-for="a in db.archives.filter((a) => a.sozlesme_id === c.id)" :key="a.id">
                {{ a.etiket }} · {{ new Date(a.tarih).toLocaleDateString('tr') }}
                <button class="eisa-btn" @click="previous(a)">PDF</button>
                <button class="eisa-btn" @click="signedArchive(a)">İmzalı kopyalar</button>
                <button class="eisa-btn" @click="previous(a, true)">Arşiv ZIP</button>
              </div>
            </details>
            <button class="eisa-btn"
              @click="
                viewing = c;
                dialog = 'view';
              "
            >
              Görüntüle
            </button>
          </article>
        </template>
      </section>
    </template>
    <template v-else>
      <header class="bar editor-header">
        <button class="eisa-btn" @click="leave" aria-label="Listeye dön"><i class="fa-solid fa-arrow-left" /></button>
        <div class="grow">
          <small
            >{{ scopeNames[form.scope] }} · {{ form.version ? 'v' + form.version : 'Yeni' }} ·
            {{
              saving ? 'Kaydediliyor…' : dirty ? 'Değişiklik var' : form.locked ? 'Kilitli' : 'Çalışma alanı'
            }}</small
          >
          <input
            v-model="form.title"
            class="title eisa-field"
            aria-label="Belge adı"
            maxlength="180"
            :disabled="form.locked"
            @input="touch"
            :readonly="saving"
          />
        </div>
        <button class="eisa-btn" v-if="form.id" @click="dialog = 'history'">
          <i class="fa-solid fa-clock-rotate-left" /> Sürümler
        </button>
        <span v-if="form.locked && form.approval">{{ signatureLabels[form.approval.method] }}</span>
        <button class="eisa-btn" v-if="form.locked && form.approval?.file_sha256" @click="output('signed')">İmzalı PDF</button>
        <button class="eisa-btn" :disabled="!!fieldError" :title="form.locked ? 'Arşiv kopyası' : 'Otomatik alanları koruyarak Word indir'" @click="output('docx')">Word</button
        ><button class="eisa-btn" :disabled="!!fieldError" @click="output('pdf')"><i class="fa-regular fa-eye" /> PDF / Yazdır</button>
        <template v-if="!form.locked">
          <button class="eisa-btn" :disabled="saving || !!fieldError" @click="save()">Taslağı kaydet</button>
          <button class="primary eisa-btn eisa-btn-cta" :disabled="saving || !!fieldError" @click="confirmAction">{{ actionLabel }}</button>
        </template>
      </header>
      <div v-if="fieldError" class="warning" role="alert">
        {{ fieldError.message }} · Düzeltmeden kayıt yapılamaz.
        <button class="eisa-btn" v-if="fieldError.index != null && fieldError.index !== part" @click="part = fieldError.index">Bölüme git</button>
      </div>
      <div v-if="error && !dialog" class="warning">{{ error }}</div>
      <div v-if="hasUpdate && !form.locked" class="warning">
        Farklı bir standart sürüm yayında.
        <button class="eisa-btn" @click="compare(standard.id, standard.published)">Farkları göster</button>
        <button class="eisa-btn" v-if="!form.locked" @click="adoptStandard">Seçili bölümü güncelle</button>
      </div>
      <div v-if="!form.locked" class="settings" :inert="saving">
        <select class="eisa-field" :value="form.scope" aria-label="Kayıt kapsamı" @change="fork($event.target.value)">
          <option value="standart">Standart şablon</option>
          <option v-if="isPharmacy" value="pharmacy">Eczaneye özel</option>
          <option v-if="form.scope === 'contract'" value="contract">Sadece bu sözleşme</option>
          <option v-if="!isPharmacy" value="sponsor">Sponsora özel</option>
          <option v-if="!isPharmacy" value="record">
            {{ isOffer ? 'Teklif hazırla' : 'Belge hazırla' }}
          </option>
        </select>
        <select class="eisa-field"
          v-if="form.scope === 'pharmacy'"
          v-model="form.pharmacy"
          aria-label="Eczane"
          :disabled="!!form.id"
          @change="touch"
        >
          <option :value="undefined">Eczane seçin</option>
          <option v-for="p in db.pharmacies" :key="p.id" :value="p.id">{{ p.ad }}</option>
        </select>
        <select class="eisa-field"
          v-if="form.family === 'teklif_kiosk' && form.scope === 'record'"
          v-model="form.contract"
          aria-label="Teklifin bağlı olduğu sözleşme"
          @change="touch"
        >
          <option :value="undefined">Teklif için sözleşme seçin</option>
          <option v-for="c in db.contracts.filter(x => x.editable)" :key="c.id" :value="c.id">
            SZ-{{ c.id }} · {{ c.eczane__ad }}
          </option>
        </select>
        <span v-else-if="isPharmacy && form.scope === 'contract'">SZ-{{ form.contract }} · {{ selectedContract?.eczane__ad }}</span>
        <span v-else-if="isPharmacy">Önizlemede örnek eczane bilgileri kullanılır</span>
        <select class="eisa-field"
          v-else
          v-model="form.campaign"
          aria-label="Sponsor ve kampanya"
          :disabled="!!form.id && form.scope === 'sponsor'"
          @change="chooseCampaign"
        >
          <option :value="undefined">Sponsor ve kampanya seçin</option>
          <option v-for="c in db.campaigns" :key="c.id" :value="c.id">
            {{ c.advertiser_name }} · {{ c.name }}
          </option>
        </select>
        <button class="eisa-btn"
          v-if="form.scope === 'record' && form.campaign && db.catalog[form.family]"
          @click="restartRecord"
        >
          Yayınlanan şablondan başlat
        </button>
        <span>{{ form.parts.length }} bölüm · A4</span>
        <textarea class="eisa-field"
          v-if="isOffer"
          v-model="form.terms"
          style="flex: 1; min-width: 250px"
          rows="2"
          placeholder="Sözleşmeye aktarılacak ticari koşullar"
          maxlength="3000"
          @input="touch"
        ></textarea>
      </div>
      <div class="workspace eisa-panel" v-if="!form.locked" :inert="saving">
        <aside class="parts">
          <small>BELGE SETİ</small>
          <button
            v-for="(label, i) in sectionLabels"
            :key="label"
            :class="{ active: part === i }"
            @click="part = i"
          >
            {{ label }}
          </button>
          <button class="eisa-btn"
            v-if="!db.catalog[form.family] && form.parts.length < 12"
            @click="
              form.parts.push('<h2>Yeni ek</h2>');
              touch();
            "
          >
            + Ek oluştur
          </button>
          <button class="eisa-btn" @click="output('pdf', true)"><i class="fa-regular fa-file-pdf" /> Bölümü yazdır</button>
          <details open>
            <summary>Sayfa düzeni</summary>
            <label>Üst bilgi<input class="eisa-field" v-model="form.header" maxlength="48" @input="touch" /></label
            ><label>Alt bilgi<input class="eisa-field" v-model="form.footer" maxlength="82" @input="touch" /></label>
          </details>
          <small>İÇİNDEKİLER</small>
          <button v-for="(name, i) in outline" :key="i" class="jump" @click="editor?.jump(i)">
            {{ name }}
          </button>
        </aside>
        <BelgeEditor
          :key="part"
          ref="editor"
          :pharmacy="isPharmacy"
          :model-value="form.parts[part]"
          :header="form.header"
          :footer="form.footer"
          :fields="db.fields"
          :contract="form.contract"
          :campaign="form.campaign"
          @update:model-value="
            form.parts[part] = $event;
            touch();
          "
          @import="importWord"
        />
      </div>
      <section v-else class="library eisa-panel">
        <div class="empty">Arşiv kopyası kilitli. PDF ve Word dosyalarını üst menüden açabilirsiniz.</div>
      </section>
    </template>
    <div v-if="dialog" class="shade eisa-modal-backdrop" @click.self="closeDialog">
      <section class="popup eisa-modal" :class="{ small: dialog === 'confirm' }" role="dialog" aria-modal="true">
        <header class="bar">
          <h2>
            {{
              {
                pdf: 'PDF önizleme',
                view: viewing?.eczane__ad,
                history: 'Sürüm geçmişi',
                diff: 'Sürüm farkları',
                confirm: form ? actionLabel : '',
              }[dialog]
            }}
          </h2>
          <a v-if="preview" :href="preview" target="_blank" rel="noopener">Yeni sekmede aç</a
          ><button @click="closeDialog" aria-label="Kapat" class="eisa-modal-close">✕</button>
        </header>
        <div v-if="error" class="warning">{{ error }}</div>
        <iframe v-if="dialog === 'pdf'" :src="preview" title="A4 PDF"></iframe>
        <SozlesmeMatbu v-else-if="dialog === 'view'" :sozlesme="viewing" />
        <template v-else-if="dialog === 'history'">
          <article v-for="h in history" :key="h.id">
            <strong>v{{ h.no }}</strong>
            <div class="grow">
              {{ h.islem }} · {{ h.gerekce }}<br /><span
                >{{ h.yazar }} · {{ new Date(h.tarih).toLocaleString('tr') }}</span
              >
            </div>
            <button class="eisa-btn" @click="compare(form.id, h.id)">Karşılaştır</button>
            <button class="eisa-btn" v-if="!form.locked && form.parts.length > 1" @click="restore(h.id, true)">
              Sadece {{ sectionLabels[part] }}
            </button>
            <button class="eisa-btn" v-if="!form.locked" @click="restore(h.id)">Taslağa al</button>
          </article>
        </template>
        <template v-else-if="dialog === 'diff'">
          <p>Önceki metin kırmızı, çalışma alanındaki metin yeşil gösterilir.</p>
          <div v-if="!changes.length" class="empty">Metin farkı yok.</div>
          <div v-for="(change, i) in changes" :key="i">
            <h3>{{ sectionLabels[change.part] || 'Sayfa düzeni' }}</h3>
            <del v-if="change.old">{{ change.old }}</del
            ><ins v-if="change.new">{{ change.new }}</ins>
          </div>
        </template>
        <template v-else-if="dialog === 'confirm'">
          <p>{{ form.title }} · {{ scopeNames[form.scope] }}</p>
          <div v-if="isPharmacy" class="warning">
            26 Aralık metninde Ek-1 için 7 iş günü, mevcut faturalamada ayın 15’i ve 25’i esas alınıyor. Metni
            ve ticari koşulları kontrol edin. Bu işlem fatura takvimini değiştirmez.
          </div>
          <div v-if="revisionMode" class="rollout">
            <strong>SZ-{{ form.contract }} · {{ selectedContract.eczane__ad }}</strong>
            <p>
              Mevcut belge ve onay kanıtları arşive alınır. Yeni sürüm
              {{ selectedContract.imza_tipi !== 'DIJITAL' ? 'yeni imzalı dosya' : 'yeni SMS onayı' }} bekler.
              Önceki imza yeni metne taşınmaz.
              <strong v-if="selectedContract.imza_tipi!=='DIJITAL'">Metindeki elektronik onay ifadelerini ve imza alanlarını kontrol edin.</strong>
            </p>
            <label
              ><input type="checkbox" v-model="confirmRevision" /> Önceki sürümü arşivle ve yeni sürümü onaya
              aç</label
            >
          </div>
          <p v-else-if="action === 'apply'">
            Mevcut taslak ve ekleri bu içerikle yenilenecek. Önceki SMS kodu geçerliliğini kaybeder.
          </p>
          <div v-else-if="action === 'publish' && sponsorMode" class="rollout">
            <strong>Eski sözleşmelere de uygulansın mı?</strong>
            <label
              ><input v-model="includeOld" type="radio" :value="false" /> Hayır, yalnızca yeni sözleşmelerde
              kullan</label
            >
            <label
              ><input v-model="includeOld" type="radio" :value="true" /> Evet, seçeceğim sözleşmelere de
              uygula</label
            >
            <template v-if="includeOld">
              <div class="selectBar">
                <span>{{ targets.length }} seçildi</span>
                <button class="eisa-btn" @click="selectEligible">
                  Tüm belgeler
                </button>
                <button class="eisa-btn" @click="targets = []">Temizle</button>
              </div>
              <div class="candidates">
                <label v-for="c in candidates" :key="c.id" :class="{ muted: !c.eligible }">
                  <input type="checkbox" v-model="targets" :value="c.id" :disabled="!c.eligible" />
                  <span
                    >B{{ c.id }} · {{ c.eczane__ad }}
                    <small
                      >{{ c.baslangic_tarihi }} · {{ c.sozlesme_surumu }}
                      </small
                    ></span
                  >
                  <span class="pill">{{
                    'Revizyon taslağı'
                  }}</span>
                </label>
                <p v-if="!candidates.length">Bu kapsamda kayıt yok.</p>
              </div>
              <p v-if="sponsorMode">
                Seçilen her belge için aynı kampanyaya bağlı yeni bir revizyon taslağı hazırlanır. Eski belge
                korunur.
              </p>
            </template>
          </div>
          <p v-else-if="action === 'publish' && isPharmacy">Yeni sürüm sonraki sözleşmelerde kullanılır. Mevcut kayıtlara uygulamak için Sözleşmeler ekranını açın.</p>
          <p v-else-if="action === 'publish'">Yeni sürüm sonraki belgelerde kullanılacak.</p>
          <p v-else>
            Bu işlem belgeyi kilitler. Kabul kaydı için dayanağı belirtin. Bu kayıt elektronik imza yerine
            geçmez.
          </p>
          <p v-if="missing.length && !(isPharmacy && action === 'publish' && !form.contract)" class="warning">
            Önizlemede eksik alanlar · {{ missing.join(', ') }}
          </p>
          <p v-if="action === 'accept' && !form.terms?.trim()" class="warning">
            Önce aktarılacak ticari koşulları girin.
          </p>
          <template v-if="['accept','final'].includes(action)">
            <label>Onay yöntemi
              <select v-model="method" class="eisa-field">
                <option v-for="(label, key) in signatureLabels" :key="key" :value="key">{{ label }}</option>
              </select>
            </label>
            <template v-if="method === 'DIJITAL'">
              <p v-if="!form.id">SMS göndermek için önce taslağı kaydedin.</p>
              <label>Onay verecek yetkilinin cep telefonu<input v-model.trim="phone" type="tel" class="eisa-field" /></label>
              <button class="eisa-btn" :disabled="saving || !form.id || !phone || !reason.trim() || missing.length > 0" @click="save(action, false, true)">SMS kodu gönder</button>
              <label v-if="reference">Belge {{ reference }} için onay kodu<input v-model.trim="code" maxlength="6" inputmode="numeric" class="eisa-field" /></label>
            </template>
            <label v-else>Islak imzalı belgenin taraması (PDF, en fazla 10 MB)
              <input class="eisa-field" :key="method" type="file" accept=".pdf" @change="signed = $event.target.files[0]" />
            </label>
          </template>
          <textarea class="eisa-field" v-model="reason" placeholder="İşlem gerekçesi" maxlength="500"></textarea>
          <button
            class="primary eisa-btn eisa-btn-cta"
            :disabled="
              saving ||
              !reason.trim() ||
              (['accept','final'].includes(action) && (method === 'DIJITAL' ? code.length !== 6 : !signed)) ||
              (revisionMode && !confirmRevision) ||
              (includeOld && !targets.length) ||
              (action === 'accept' && !form.terms?.trim()) ||
              (['accept', 'final'].includes(action) && missing.length > 0)
            "
            @click="save(action)"
          >
            {{ includeOld ? 'Yayınla ve seçime uygula (' + targets.length + ')' : actionLabel }}
          </button>
        </template>
      </section>
    </div>
  </main>
</template>
<style scoped>
@media (max-width: 600px) {
  .bm .popup.small {
    padding: 14px;
    font-size: 13px;
    max-height: 94dvh;
  }
  .bm .popup .selectBar button {
    padding: 6px;
    font-size: 11px;
  }
  .bm .popup .candidates {
    max-height: 155px;
  }
  .bm .popup textarea {
    min-height: 54px;
    margin: 6px 0;
  }
  .bm .popup .rollout {
    gap: 7px;
  }
  .bm .popup .warning {
    margin: 7px 0;
    padding: 8px;
  }
  .bm .popup p {
    margin: 6px 0;
  }
}

.rollout {
  display: grid;
  gap: 10px;
}
.rollout label,
.selectBar,
.archive-list div {
  display: flex;
  align-items: center;
  gap: 9px;
  cursor: pointer;
}
.rollout input {
  accent-color: var(--accent);
  flex: none;
  width: 16px;
  height: 16px;
}
.selectBar {
  flex-wrap: wrap;
  justify-content: space-between;
  font-size: 12px;
}
.candidates {
  max-height: 235px;
  overflow: auto;
  border: 1px solid #dbe5ee;
  border-radius: 10px;
}
.candidates label {
  padding: 10px;
  border-bottom: 1px solid #ebf0f4;
  font-size: 13px;
}
.candidates label:has(:checked) {
  background: var(--accent-soft);
}
.candidates label.muted {
  opacity: 0.58;
  cursor: default;
}
.candidates small {
  display: block;
  margin-top: 3px;
}
.candidates .pill {
  margin-left: auto;
  white-space: nowrap;
  font-size: 11px;
}
.archive-list {
  font-size: 12px;
}
.archive-list div {
  margin-top: 6px;
}

.bm {
  font-size: 0.875rem;
}
.bm h2 {
  font-family: 'Syne', sans-serif;
  font-size: 1.125rem;
  font-weight: 700;
}
.bm h3 {
  font-size: 0.9rem;
  font-weight: 650;
}
.bm small {
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  font-weight: 600;
  color: var(--muted);
}
.eisa-field {
  min-width: 0;
  max-width: 100%;
}
select.eisa-field {
  width: auto;
}
.bar,
article,
.settings {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.bar {
  justify-content: space-between;
  margin-bottom: 18px;
}
.bar .title {
  display: block;
  background: none;
  font-family: 'Syne', sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  width: 100%;
  padding: 0;
  border: none;
}
.grow {
  flex: 1;
  min-width: 165px;
  overflow-wrap: anywhere;
}
.stats {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.stats button {
  position: relative;
  text-align: left;
  justify-content: center;
  padding-right: 3.75rem;
  transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
}
.stats button:hover {
  border-color: var(--accent);
  box-shadow: var(--shadow-card);
}
.stats i,
.doc {
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 1rem;
}
.stats i {
  position: absolute;
  right: 1rem;
  top: 50%;
  transform: translateY(-50%);
}
.stats button:nth-child(2) i {
  background: #eff6ff;
  color: #1d4ed8;
}
.stats button:nth-child(3) i {
  background: #fffbeb;
  color: #b45309;
}
.stats button:nth-child(4) i {
  background: #ecfdf5;
  color: #047857;
}
.library,
.workspace {
  overflow: hidden;
}
nav {
  display: flex;
  flex-wrap: wrap;
  width: fit-content;
  padding: 4px;
  margin-bottom: 1.25rem;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}
nav button,
.parts button {
  border: none;
  border-radius: 7px;
  background: transparent;
  text-align: left;
  color: #64748b;
  font-size: 0.84rem;
  font-weight: 600;
  padding: 0.5rem 1.1rem;
  transition: background var(--transition-fast), color var(--transition-fast);
}
nav button:hover,
.parts button:hover {
  background: #e2e8f0;
  color: #334155;
}
nav button.active,
.parts button.active {
  background: white;
  color: #1e40af;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.1);
}
.parts {
  background: var(--bg);
}
article .eisa-btn {
  padding: 0.45rem 0.75rem;
  font-size: 0.8125rem;
}
.filters {
  padding: 20px 22px;
  margin: 0;
}
.filters input {
  width: 300px;
}
article {
  border-top: 1px solid var(--faint);
  padding: 15px 22px;
  gap: 15px;
}
article:hover {
  background: var(--bg);
}
article span,
.settings span {
  font-size: 12px;
  color: var(--muted);
}
.pill {
  background: #fff4dd;
  color: #935d10;
  padding: 4px 10px;
  border-radius: 18px;
}
.live {
  background: #ecfdf5;
  color: #047857;
}
.empty {
  color: var(--muted);
  text-align: center;
  padding: 48px;
}
.warning {
  background: #fff5df;
  color: #85550d;
  padding: 12px;
  border-radius: 9px;
  margin-bottom: 12px;
}
.settings {
  margin-bottom: 12px;
}
.settings select {
  max-width: 300px;
}
.workspace {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: 185px minmax(0, 1fr) 204px;
  height: calc(100vh - 230px);
  min-height: 535px;
}
.parts {
  overflow: auto;
  padding: 14px;
}
.parts button,
.parts input {
  width: 100%;
  padding: 8px;
  font-size: 12px;
}
.parts small {
  display: block;
  margin: 8px 0;
}
.parts .jump {
  font-size: 10px;
  font-weight: 500;
}
.parts details {
  padding: 15px 0;
  border-block: 1px solid var(--border);
  margin: 10px 0;
  font-size: 12px;
}
.parts label {
  display: block;
  margin-top: 10px;
}
summary {
  cursor: pointer;
}
.shade {
  z-index: 2000;
  padding: 3vw;
}
.popup {
  display: block;
  max-width: 1080px;
  padding: 1.375rem;
  max-height: 90dvh;
  overflow: auto;
}
.popup.small {
  max-width: 620px;
}
.popup iframe {
  width: 100%;
  height: 74vh;
  border: 0;
}
.popup textarea {
  display: block;
  width: 100%;
  margin: 14px 0;
  min-height: 85px;
}
.popup p,
.popup h3 {
  margin: 12px 0;
}
.popup del,
.popup ins {
  display: block;
  white-space: pre-wrap;
  padding: 10px;
  background: #fff1ed;
  color: #932d2d;
}
.popup ins {
  background: #eaf8f2;
  color: #096447;
  text-decoration: none;
}
@media (max-width: 1100px) {
  .stats {
    grid-template-columns: 1fr 1fr;
  }
  .workspace {
    grid-template-columns: 145px minmax(0, 1fr) 165px;
  }
  .parts {
    padding: 6px;
  }
}
@media (max-width: 760px) {
  .workspace {
    display: flex;
    flex-direction: column;
    height: auto;
  }
  .parts,
  .workspace :deep(.variables) {
    max-height: 185px;
  }
  .workspace :deep(.canvas),
  .workspace :deep(.scroll) {
    overflow: visible;
    flex: none;
  }
  .editor-header .grow {
    flex-basis: calc(100% - 4rem);
    min-width: 0;
  }
  .editor-header .eisa-btn:not([aria-label]) {
    flex: 1 1 42%;
    font-size: 0.8125rem;
    padding-inline: 0.5rem;
  }
  nav {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 100%;
  }
  nav button {
    padding: 0.625rem 0.35rem;
    font-size: 0.75rem;
    text-align: center;
  }
  .filters {
    padding: 1rem;
  }
  .filters input,
  article .grow {
    width: 100%;
    flex-basis: 100%;
  }
  .stats button {
    padding: 10px;
  }
  .stats i {
    display: none;
  }
  article {
    padding: 12px;
  }
  .doc {
    display: none;
  }
}
</style>
