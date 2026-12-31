import { createPinia } from 'pinia';
import { createApp } from 'vue';
import 'vue-sonner/style.css';
import App from './App.vue';
import { initLogger, installGlobalHandlers } from './lib/logger';
import router from './router';
import { http } from './services/api';
import './tasarim/temel.css';

const app = createApp(App).use(createPinia()).use(router);
initLogger({ appVersion: 'panel-v2', apiClient: http, correlationSource: () => window.__EISA_LAST_CORRELATION_ID__ ?? null });
installGlobalHandlers(app);
app.mount('#app');
