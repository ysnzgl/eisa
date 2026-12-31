<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { Dugme, SayfaBilgi } from '@/ui';
import { aktifMi, rolMenusu } from '../menu';
import { useAuthStore } from '../stores/auth';
import { eskiAdres } from '../yardimci/gecis';

const route = useRoute(), auth = useAuthStore();
const ad = computed(() => rolMenusu(auth.role).flatMap((g) => g.ogeler).find((o) => aktifMi(o, route.path))?.ad ?? 'Bu ekran');
const adres = computed(() => eskiAdres(route.fullPath));
</script>

<template>
  <SayfaBilgi :baslik="ad" :metin="adres ? 'Bu ekran henüz yeni panele taşınmadı. Eski panelde aynen çalışıyor; orada ayrıca giriş yapmanız gerekebilir.' : 'Bu ekran henüz yeni panele taşınmadı.'">
    <Dugme v-if="adres" tur="ana" :href="adres" yeni-sekme>Eski panelde aç</Dugme>
  </SayfaBilgi>
</template>
