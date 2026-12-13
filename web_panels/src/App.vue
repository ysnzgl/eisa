<script setup>
import { onMounted, onBeforeUnmount } from 'vue';
import { RouterView, useRouter } from 'vue-router';
import { Toaster } from 'vue-sonner';
import { useAuthStore } from './stores/auth';

const router = useRouter();
const auth = useAuthStore();
function sessionExpired() {
  auth.clearSession();
  if (router.currentRoute.value.path !== '/login') router.replace('/login');
}
onMounted(() => window.addEventListener('eisa-session-expired', sessionExpired));
onBeforeUnmount(() => window.removeEventListener('eisa-session-expired', sessionExpired));
</script>

<template>
  <RouterView />
  <Toaster rich-colors position="top-center" :duration="4000" :offset="22" />
</template>
