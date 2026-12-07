import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import i18n from '../i18n'
import { applyColorScheme, colorSchemes, type ColorSchemeId } from '../theme'
import { locales, type Locale } from '../i18n'
import { syncPrimeVueLocale } from '../i18n/primevueBridge'

export type ThemeMode = 'light' | 'dark'

const themeKey = 'taskman.theme'
const sidebarKey = 'taskman.sidebarCollapsed'
const schemeKey = 'taskman.scheme'
const localeKey = 'taskman.locale'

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
  }

  function setLocale(next: Locale): void {
    locale.value = next
    localStorage.setItem(localeKey, next)
    i18n.global.locale.value = next
    // PrimeVue reads component labels from its reactive config; swapping the
    // locale object refreshes DatePicker names and Paginator aria labels.
    syncPrimeVueLocale(next)
    document.documentElement.lang = next
  }

  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value
    localStorage.setItem(sidebarKey, String(sidebarCollapsed.value))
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
  }
})
