<script setup>
import { defineAsyncComponent, onBeforeUnmount, onMounted } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import { Toaster } from 'vue-sonner';
import { useAuthStore } from './stores/auth';

const PanelKabugu = defineAsyncComponent(() => import('./ui/kabuk/PanelKabugu.vue'));
const auth = useAuthStore(), route = useRoute(), router = useRouter();
function oturumBitti() { auth.clearSession(); if (route.path !== '/login') router.replace('/login'); }
onMounted(() => window.addEventListener('eisa-session-expired', oturumBitti));
onBeforeUnmount(() => window.removeEventListener('eisa-session-expired', oturumBitti));
</script>

<template>
  <PanelKabugu v-if="route.meta.kabuk && auth.isAuthenticated" :key="auth.role"><RouterView /></PanelKabugu>
  <RouterView v-else-if="!route.meta.kabuk" />
  <Toaster position="bottom-center" :duration="4000" :offset="24" />
</template>
