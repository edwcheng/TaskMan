import type { Locale } from './index'
import { primevueLocaleFor } from './primevue'

// PrimeVue reads component labels (month/day names, aria labels) from its
// reactive config object. The store cannot reach it without an app context,
// so main.ts registers the live config here once at startup; the ui store
// swaps the locale through this bridge.
type PrimeVueConfig = {
  locale: Record<string, unknown>
}

let config: PrimeVueConfig | null = null
let currentLocale: Locale = 'en'

export function registerPrimeVueConfig(target: PrimeVueConfig): void {
  config = target
  config.locale = primevueLocaleFor(currentLocale)
}

export function syncPrimeVueLocale(locale: Locale): void {
  currentLocale = locale

  if (config) {
    config.locale = primevueLocaleFor(locale)
  }
}
