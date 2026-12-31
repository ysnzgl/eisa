<script setup>
/** Tek yardım konusu (data/yardim). acikSorular: açık gelecek sorular. */
defineProps({ konu: { type: Object, required: true }, baslikGoster: Boolean, acikSorular: { type: Array, default: () => [] } });
</script>

<template>
  <section class="konu">
    <h2 v-if="baslikGoster">{{ konu.baslik }}</h2>
    <p v-if="konu.ozet">{{ konu.ozet }}</p>
    <ol v-if="konu.adimlar?.length"><li v-for="a in konu.adimlar" :key="a">{{ a }}</li></ol>
    <template v-if="konu.nasil?.length"><h3>Nasıl yapılır?</h3>
      <details v-for="n in konu.nasil" :key="n.soru" :open="acikSorular.includes(n.soru)"><summary>{{ n.soru }}</summary><ol><li v-for="a in n.adimlar" :key="a">{{ a }}</li></ol></details></template>
    <template v-if="konu.maddeler?.length"><h3>Ekranda neler var?</h3><dl><div v-for="m in konu.maddeler" :key="m.baslik"><dt>{{ m.baslik }}</dt><dd>{{ m.metin }}</dd></div></dl></template>
    <ul v-if="konu.ipuclari?.length" class="ipucu"><li v-for="i in konu.ipuclari" :key="i">{{ i }}</li></ul>
  </section>
</template>

<style scoped>
.konu { display: grid; gap: var(--b3); padding: 20px 0; border-bottom: 1px solid var(--renk-cizgi); } .konu:last-child { border: 0; }
h3 { margin-top: var(--b3); }
ol { padding-left: 22px; list-style: decimal; } ol li { padding: 3px 0; }
details { border-top: 1px solid var(--renk-cizgi); padding: 10px 0; } summary { cursor: pointer; font-weight: 620; } details ol { margin-top: var(--b2); }
dl { display: grid; gap: var(--b3); } dt { font-weight: 640; } dd { color: var(--renk-yazi-2); }
.ipucu { padding: 12px 16px; border-radius: var(--kose-s); background: var(--renk-dikkat-zemin); } .ipucu li + li { margin-top: 6px; }
</style>
