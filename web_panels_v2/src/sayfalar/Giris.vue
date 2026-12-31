<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Alan, Dugme, Durum, SayfaGiris } from '@/ui';
import { useAuthStore } from '../stores/auth';

const auth = useAuthStore(), router = useRouter();
const ad = ref(''), sifre = ref(''), bekliyor = ref(false), hata = ref('');

async function gir() {
  if (bekliyor.value) return;
  if (!ad.value.trim() || !sifre.value) { hata.value = 'Kullanıcı adınızı ve şifrenizi yazın.'; return; }
  bekliyor.value = true; hata.value = '';
  try {
    await auth.login(ad.value.trim(), sifre.value);
    router.push(auth.anaSayfa);
  } catch (e) {
    const durum = e?.response?.status, ayrinti = e?.response?.data?.detail;
    // 403 ayrıntısı, ödemesi geciken hesabın neden kapalı olduğunu açıklar.
    if (durum === 403 && ayrinti) hata.value = ayrinti;
    else if ([401, 403].includes(durum)) hata.value = 'Kullanıcı adı veya şifre hatalı.';
    else if (durum === 429) hata.value = 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.';
    else hata.value = 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  } finally { bekliyor.value = false; }
}
</script>

<template>
  <SayfaGiris baslik="Panele giriş" alt="Eczacı ve yönetici hesapları buradan girer." @gonder="gir">
    <Alan v-model="ad" etiket="Kullanıcı adı" otomatik="username" odaklan />
    <Alan v-model="sifre" tur="sifre" etiket="Şifre" otomatik="current-password" />
    <Durum v-if="hata" tur="hata" :metin="hata" />
    <Dugme tur="ana" tip="submit" genis :bekliyor="bekliyor">{{ bekliyor ? 'Giriş yapılıyor' : 'Giriş yap' }}</Dugme>
  </SayfaGiris>
</template>
