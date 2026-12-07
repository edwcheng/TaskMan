import { createApp } from 'vue'
import { createPinia } from 'pinia'
import 'primeicons/primeicons.css'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import { registerPrimeVueConfig } from './i18n/primevueBridge'
import { taskmanPreset } from './theme'
import './style.css'

type PrimeVueConfig = { locale: Record<string, unknown> }

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)
app.use(PrimeVue, {
  theme: {
    preset: taskmanPreset,
    // Class-based dark mode: the ui store toggles .p-dark on <html>.
    options: { darkModeSelector: '.p-dark' },
  },
})
app.use(ToastService)
app.use(ConfirmationService)

// The ui store swaps PrimeVue's locale (month names, aria labels) when the
// user changes the language; register the live config object for that bridge.
registerPrimeVueConfig(app.config.globalProperties.$primevue.config as unknown as PrimeVueConfig)

app.mount('#app')
