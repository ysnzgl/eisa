<script setup>
/** Eczane arama kutusu; seçilen eczanenin id değerini verir. eczaneler: getPharmacies() çıktısı. */
import { computed, ref, watch } from 'vue';
import Alan from '../temel/Alan.vue';

const props = defineProps({ modelValue: { type: Number, default: null }, eczaneler: { type: Array, required: true }, il: { type: [Number, String], default: '' }, etiket: { type: String, default: 'Eczane' }, gizliEtiket: Boolean });
const emit = defineEmits(['update:modelValue']);
const adi = (e) => [e.name, [e.ilceAdi, e.ilAdi].filter(Boolean).join(' / ')].filter(Boolean).join(', ');
const liste = computed(() => {
  const l = props.eczaneler.filter((e) => !props.il || String(e.il) === String(props.il)).map((e) => ({ id: e.id, ad: adi(e) })), say = new Map();
  l.forEach((e) => say.set(e.ad, (say.get(e.ad) ?? 0) + 1));
  // Aynı ilçede aynı adlı iki eczane varsa ayırt edilebilsin.
  return l.map((e) => (say.get(e.ad) > 1 ? { ...e, ad: `${e.ad} (${e.id})` } : e));
});
const metin = ref('');
watch(metin, (m) => { const id = liste.value.find((e) => e.ad === m)?.id ?? null; if (id !== props.modelValue) emit('update:modelValue', id); });
watch(() => [props.modelValue, liste.value], ([id]) => { const ad = liste.value.find((e) => e.id === id)?.ad; if (ad) metin.value = ad; else if (!id && liste.value.some((e) => e.ad === metin.value)) metin.value = ''; }, { immediate: true });
</script>

<template><Alan v-model="metin" tur="arama" :etiket="etiket" :gizli-etiket="gizliEtiket" yer="Eczane arayın" :oneriler="liste.map((e) => e.ad)" /></template>
