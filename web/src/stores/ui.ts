import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import i18n from '../i18n'
import { applyColorScheme, colorSchemes, type ColorSchemeId } from '../theme'
import { locales, type Locale } from '../i18n'
import { syncPrimeVueLocale } from '../i18n/primevueBridge'
import * as authApi from '../api/auth'
import type { UserPreferences } from '../api/types'
import { useAuthStore } from './auth'

export type ThemeMode = 'light' | 'dark'

const themeKey = 'taskman.theme'
const sidebarKey = 'taskman.sidebarCollapsed'
const schemeKey = 'taskman.scheme'
const localeKey = 'taskman.locale'
const importDeclinedKey = 'taskman.prefsImportDeclined'

function readStoredTheme(): ThemeMode {
  return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light'
}

function readStoredSidebar(): boolean {
  return localStorage.getItem(sidebarKey) === 'true'
}

function readStoredScheme(): ColorSchemeId {
  const stored = localStorage.getItem(schemeKey)

  return colorSchemes.some((scheme) => scheme.id === stored) ? (stored as ColorSchemeId) : 'slate'
}

function readStoredLocale(): Locale {
  const stored = localStorage.getItem(localeKey)

  return locales.some((locale) => locale.value === stored) ? (stored as Locale) : 'en'
}

function applyThemeToDocument(theme: ThemeMode): void {
  document.documentElement.classList.toggle('p-dark', theme === 'dark')
}

export const useUiStore = defineStore('ui', () => {
  const theme = ref<ThemeMode>(readStoredTheme())
  const sidebarCollapsed = ref(readStoredSidebar())
  const scheme = ref<ColorSchemeId>(readStoredScheme())
  const locale = ref<Locale>(readStoredLocale())

  // Keep the root element in sync as soon as the store exists, so the first
  // paint already reflects the stored preferences.
  applyThemeToDocument(theme.value)
  applyColorScheme(scheme.value)
  i18n.global.locale.value = locale.value
  syncPrimeVueLocale(locale.value)
  document.documentElement.lang = locale.value

  const isDark = computed(() => theme.value === 'dark')

  function setTheme(next: ThemeMode): void {
    theme.value = next
    localStorage.setItem(themeKey, next)
    applyThemeToDocument(next)
  }

  function toggleTheme(): void {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  function setScheme(next: ColorSchemeId): void {
    scheme.value = next
    localStorage.setItem(schemeKey, next)
    applyColorScheme(next)
    persistPreferences()
  }

  function setLocale(next: Locale): void {
    locale.value = next
    localStorage.setItem(localeKey, next)
    i18n.global.locale.value = next
    // PrimeVue reads component labels from its reactive config; swapping the
    // locale object refreshes DatePicker names and Paginator aria labels.
    syncPrimeVueLocale(next)
    document.documentElement.lang = next
    persistPreferences()
  }

  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value
    localStorage.setItem(sidebarKey, String(sidebarCollapsed.value))
  }

  // --- Per-user preferences (PLAN.md Phase 7) ------------------------------
  //
  // The server is the authority when signed in: stored preferences are applied
  // on login/bootstrap and written back to localStorage. localStorage remains
  // the fallback for anonymous visitors and the first paint. Changes made
  // while signed in are saved to the account (best effort).

  // Best-effort save of the current settings; anonymous visitors keep
  // localStorage-only state, and a failed save never blocks the local change.
  function persistPreferences(): void {
    const auth = useAuthStore()

    if (!auth.isAuthenticated) {
      return
    }

    void authApi
      .updatePreferences({ locale: locale.value, colorScheme: scheme.value })
      .catch(() => {
        // The local state is already applied; the choice survives a reload on
        // this device regardless.
      })
  }

  // Applies the signed-in account's saved preferences without writing them
  // back (the server already holds them). Values were validated on write.
  function applyServerPreferences(preferences: UserPreferences): void {
    if (locales.some((candidate) => candidate.value === preferences.locale)) {
      locale.value = preferences.locale
      localStorage.setItem(localeKey, preferences.locale)
      i18n.global.locale.value = preferences.locale
      syncPrimeVueLocale(preferences.locale)
      document.documentElement.lang = preferences.locale
    }

    if (colorSchemes.some((candidate) => candidate.id === preferences.colorScheme)) {
      scheme.value = preferences.colorScheme
      localStorage.setItem(schemeKey, preferences.colorScheme)
      applyColorScheme(preferences.colorScheme)
    }
  }

  // True when this device has settings worth offering to import on first
  // sign-in (anything other than the defaults).
  function hasCustomLocalPreferences(): boolean {
    return locale.value !== 'en' || scheme.value !== 'slate'
  }

  function isPreferenceImportDeclined(): boolean {
    return localStorage.getItem(importDeclinedKey) === 'true'
  }

  function dismissPreferenceImport(): void {
    localStorage.setItem(importDeclinedKey, 'true')
  }

  // Offers this device's current settings to the account (the "import" prompt).
  async function importLocalPreferences(): Promise<void> {
    const auth = useAuthStore()

    if (!auth.isAuthenticated) {
      return
    }

    await authApi.updatePreferences({ locale: locale.value, colorScheme: scheme.value })
  }

  return {
    theme,
    sidebarCollapsed,
    scheme,
    locale,
    isDark,
    setTheme,
    toggleTheme,
    setScheme,
    setLocale,
    toggleSidebar,
    applyServerPreferences,
    hasCustomLocalPreferences,
    isPreferenceImportDeclined,
    dismissPreferenceImport,
    importLocalPreferences,
  }
})
