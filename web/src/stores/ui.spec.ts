import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import i18n from '../i18n'
import { registerPrimeVueConfig } from '../i18n/primevueBridge'
import * as authApi from '../api/auth'
import type { User, UserPreferences } from '../api/types'
import { useAuthStore } from './auth'
import { useUiStore } from './ui'

vi.mock('../api/auth', () => ({
  updatePreferences: vi.fn(),
}))

// Mirrors main.ts: register a config object standing in for PrimeVue's live
// reactive config so the locale swap can be asserted without an app.
const primeVueConfig: { locale: Record<string, unknown> } = { locale: {} }

beforeEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove('p-dark')
  document.documentElement.removeAttribute('lang')
  i18n.global.locale.value = 'en'
  registerPrimeVueConfig(primeVueConfig)
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('useUiStore', () => {
  it('defaults to the light theme without the p-dark class', () => {
    const ui = useUiStore()

    expect(ui.theme).toBe('light')
    expect(ui.isDark).toBe(false)
    expect(document.documentElement.classList.contains('p-dark')).toBe(false)
  })

  it('toggles the p-dark class and persists the choice', () => {
    const ui = useUiStore()

    ui.toggleTheme()

    expect(ui.theme).toBe('dark')
    expect(ui.isDark).toBe(true)
    expect(document.documentElement.classList.contains('p-dark')).toBe(true)
    expect(localStorage.getItem('taskman.theme')).toBe('dark')
  })

  it('toggling twice returns to light and removes the class', () => {
    const ui = useUiStore()

    ui.toggleTheme()
    ui.toggleTheme()

    expect(ui.theme).toBe('light')
    expect(document.documentElement.classList.contains('p-dark')).toBe(false)
    expect(localStorage.getItem('taskman.theme')).toBe('light')
  })

  it('restores a stored theme on store creation', () => {
    localStorage.setItem('taskman.theme', 'dark')

    const ui = useUiStore()

    expect(ui.theme).toBe('dark')
    expect(document.documentElement.classList.contains('p-dark')).toBe(true)
  })

  it('persists the collapsed sidebar state', () => {
    const ui = useUiStore()

    expect(ui.sidebarCollapsed).toBe(false)

    ui.toggleSidebar()
    expect(ui.sidebarCollapsed).toBe(true)
    expect(localStorage.getItem('taskman.sidebarCollapsed')).toBe('true')

    ui.toggleSidebar()
    expect(ui.sidebarCollapsed).toBe(false)
    expect(localStorage.getItem('taskman.sidebarCollapsed')).toBe('false')
  })

  it('restores a stored collapsed sidebar', () => {
    localStorage.setItem('taskman.sidebarCollapsed', 'true')

    const ui = useUiStore()

    expect(ui.sidebarCollapsed).toBe(true)
  })

  it('defaults to English', () => {
    const ui = useUiStore()

    expect(ui.locale).toBe('en')
    expect(i18n.global.locale.value).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(primeVueConfig.locale.dayNamesShort).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ])
  })

  it('switches the language across i18n, the PrimeVue locale, and the html lang attribute', () => {
    const ui = useUiStore()

    ui.setLocale('zh-TW')

    expect(ui.locale).toBe('zh-TW')
    expect(i18n.global.locale.value).toBe('zh-TW')
    expect(localStorage.getItem('taskman.locale')).toBe('zh-TW')
    expect(document.documentElement.lang).toBe('zh-TW')
    expect(primeVueConfig.locale.dayNamesShort).toEqual([
      '週日',
      '週一',
      '週二',
      '週三',
      '週四',
      '週五',
      '週六',
    ])
    expect(primeVueConfig.locale.today).toBe('今天')
  })

  it('restores a stored language on store creation', () => {
    localStorage.setItem('taskman.locale', 'zh-CN')

    const ui = useUiStore()

    expect(ui.locale).toBe('zh-CN')
    expect(i18n.global.locale.value).toBe('zh-CN')
    expect(document.documentElement.lang).toBe('zh-CN')
    expect(primeVueConfig.locale.today).toBe('今天')
  })
})

describe('useUiStore preferences', () => {
  const signedInUser: User = {
    id: '00000000-0000-0000-0000-000000000001',
    userName: 'alice',
    displayName: 'Alice',
    role: 'User',
    isActive: true,
    createdAt: '2026-11-22T00:00:00Z',
    lastLoginAt: null,
    preferences: null,
  }

  function signIn(): void {
    const auth = useAuthStore()

    auth.user = signedInUser
    auth.status = 'authenticated'
  }

  beforeEach(() => {
    vi.mocked(authApi.updatePreferences).mockResolvedValue(signedInUser)
  })

  it('applies server preferences to the document and localStorage', () => {
    const ui = useUiStore()

    ui.applyServerPreferences({ locale: 'zh-TW', colorScheme: 'mint' })

    expect(ui.locale).toBe('zh-TW')
    expect(ui.scheme).toBe('mint')
    expect(i18n.global.locale.value).toBe('zh-TW')
    expect(document.documentElement.lang).toBe('zh-TW')
    expect(localStorage.getItem('taskman.locale')).toBe('zh-TW')
    expect(localStorage.getItem('taskman.scheme')).toBe('mint')
  })

  it('ignores unsupported server values', () => {
    const ui = useUiStore()

    // The API validates on write, so this simulates a corrupt payload.
    ui.applyServerPreferences({
      locale: 'fr',
      colorScheme: 'midnight',
    } as unknown as UserPreferences)

    expect(ui.locale).toBe('en')
    expect(ui.scheme).toBe('slate')
    expect(localStorage.getItem('taskman.locale')).toBeNull()
  })

  it('saves language changes to the account when signed in', async () => {
    signIn()

    const ui = useUiStore()
    ui.setLocale('zh-CN')

    await vi.waitFor(() => {
      expect(authApi.updatePreferences).toHaveBeenCalledWith({
        locale: 'zh-CN',
        colorScheme: 'slate',
      })
    })
  })

  it('keeps language changes local when anonymous', () => {
    const ui = useUiStore()

    ui.setLocale('zh-CN')

    expect(authApi.updatePreferences).not.toHaveBeenCalled()
    expect(localStorage.getItem('taskman.locale')).toBe('zh-CN')
  })

  it('detects custom local settings and remembers a declined import', () => {
    const ui = useUiStore()

    expect(ui.hasCustomLocalPreferences()).toBe(false)

    ui.setLocale('zh-TW')

    expect(ui.hasCustomLocalPreferences()).toBe(true)

    expect(ui.isPreferenceImportDeclined()).toBe(false)
    ui.dismissPreferenceImport()
    expect(ui.isPreferenceImportDeclined()).toBe(true)
    expect(localStorage.getItem('taskman.prefsImportDeclined')).toBe('true')
  })

  it('imports local settings into the account on request', async () => {
    signIn()

    const ui = useUiStore()
    ui.setLocale('zh-TW')

    await ui.importLocalPreferences()

    expect(authApi.updatePreferences).toHaveBeenCalledWith({
      locale: 'zh-TW',
      colorScheme: 'slate',
    })
  })
})
