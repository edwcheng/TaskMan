import { useI18n } from 'vue-i18n'
import { useToast } from 'primevue/usetoast'

// Toasts auto-dismiss after this many milliseconds (PrimeVue's per-message
// `life`), so transient events like "task created" never linger.
const TOAST_LIFE_MS = 10_000

// Consistent toast handling for mutations (PLAN.md section 12). Server
// errors are surfaced through problemMessage by the caller.
export function useToasts() {
  const toast = useToast()
  const { t } = useI18n()

  return {
    success(message: string): void {
      toast.add({
        severity: 'success',
        summary: t('toast.done'),
        detail: message,
        life: TOAST_LIFE_MS,
      })
    },
    error(message: string): void {
      toast.add({
        severity: 'error',
        summary: t('toast.error'),
        detail: message,
        life: TOAST_LIFE_MS,
      })
    },
    info(message: string): void {
      toast.add({ severity: 'info', detail: message, life: TOAST_LIFE_MS })
    },
  }
}
