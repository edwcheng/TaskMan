<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Avatar from 'primevue/avatar'
import Button from 'primevue/button'
import ConfirmDialog from 'primevue/confirmdialog'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Menu from 'primevue/menu'
import Toast from 'primevue/toast'
import { useConfirm } from 'primevue/useconfirm'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { useToasts } from '../composables/toasts'
import { locales, type Locale } from '../i18n'
import { colorSchemes, type ColorSchemeId } from '../theme'
import ForumSidebar from './ForumSidebar.vue'

const auth = useAuthStore()
const ui = useUiStore()
const router = useRouter()
const confirmation = useConfirm()
const toasts = useToasts()
const { t } = useI18n()

const search = ref('')
const userMenuRef = ref<InstanceType<typeof Menu> | null>(null)

const schemeOpen = ref(false)
const languageOpen = ref(false)
const pickerRef = ref<HTMLElement | null>(null)

const initials = computed(() => {
  const name = auth.user?.displayName ?? auth.user?.userName ?? '?'

  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
})

const userMenuItems = computed(() => [
  {
    items: [
      { label: t('shell.profile'), icon: 'pi pi-user', command: () => router.push('/profile') },
      ...(auth.isAdmin
        ? [
            {
              label: t('shell.userManagement'),
              icon: 'pi pi-users',
              command: () => router.push('/admin/users'),
            },
            {
              label: t('shell.forumManagement'),
              icon: 'pi pi-inbox',
              command: () => router.push('/admin/forums'),
            },
          ]
        : []),
      { separator: true },
      { label: t('shell.signOut'), icon: 'pi pi-sign-out', command: signOut },
    ],
  },
])

async function signOut() {
  await auth.logout()
  router.push({ path: '/login' })
}

// Server preferences win when signed in (PLAN.md Phase 7): the account's
// saved language and scheme are applied as soon as the session resolves.
watch(
  () => auth.user,
  (user) => {
    if (user?.preferences) {
      ui.applyServerPreferences(user.preferences)
    }
  },
  { immediate: true }
)

// First sign-in with no saved preferences: offer to import this device's
// settings once (declining remembers the choice per browser). Deferred to
// mount because ConfirmDialog only listens once it is mounted.
onMounted(() => {
  const user = auth.user

  if (!user || user.preferences || ui.isPreferenceImportDeclined()) {
    return
  }

  if (!ui.hasCustomLocalPreferences()) {
    return
  }

  confirmation.require({
    header: t('profile.importPromptTitle'),
    message: t('profile.importPrompt'),
    acceptLabel: t('profile.importAccept'),
    rejectLabel: t('profile.importDecline'),
    reject: () => ui.dismissPreferenceImport(),
    accept: async () => {
      try {
        await ui.importLocalPreferences()
        toasts.success(t('profile.importDone'))
      } catch {
        toasts.error(t('profile.importFailed'))
      }
    },
  })
})

function submitSearch() {
  const q = search.value.trim()

  router.push(q ? { path: '/tasks', query: { q } } : { path: '/tasks' })
}

function selectScheme(id: ColorSchemeId) {
  ui.setScheme(id)
  schemeOpen.value = false
}

function selectLocale(value: Locale) {
  ui.setLocale(value)
  languageOpen.value = false
}

function onDocumentClick(event: MouseEvent) {
  if (pickerRef.value && !pickerRef.value.contains(event.target as Node)) {
    schemeOpen.value = false
    languageOpen.value = false
  }
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    schemeOpen.value = false
    languageOpen.value = false
  }
}

watch([schemeOpen, languageOpen], ([scheme, language]) => {
  if (scheme || language) {
    document.addEventListener('click', onDocumentClick)
    document.addEventListener('keydown', onKeydown)
  } else {
    document.removeEventListener('click', onDocumentClick)
    document.removeEventListener('keydown', onKeydown)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <Button
        class="topbar-toggle"
        icon="pi pi-bars"
        severity="secondary"
        text
        rounded
        :aria-label="t('shell.toggleNavigation')"
        @click="ui.toggleSidebar()"
      />

      <router-link class="brand" to="/tasks">TaskMan</router-link>

      <form class="topbar-search" role="search" @submit.prevent="submitSearch">
        <IconField>
          <InputIcon class="pi pi-search" />
          <InputText
            v-model="search"
            :placeholder="t('shell.searchPlaceholder')"
            :aria-label="t('shell.searchAria')"
          />
        </IconField>
      </form>

      <div ref="pickerRef" class="topbar-pickers">
        <div class="scheme-picker">
          <Button
            class="scheme-trigger"
            icon="pi pi-palette"
            severity="secondary"
            text
            rounded
            :aria-label="t('shell.colorScheme')"
            :aria-expanded="schemeOpen"
            @click="schemeOpen = !schemeOpen"
          />

          <div
            v-if="schemeOpen"
            class="scheme-panel"
            role="menu"
            :aria-label="t('shell.schemesAria')"
          >
            <p class="scheme-panel-title">{{ t('shell.colorScheme') }}</p>

            <button
              v-for="scheme in colorSchemes"
              :key="scheme.id"
              type="button"
              class="scheme-option"
              :class="{ active: ui.scheme === scheme.id }"
              role="menuitemradio"
              :aria-checked="ui.scheme === scheme.id"
              @click="selectScheme(scheme.id)"
            >
              <span class="scheme-swatch" :style="{ backgroundColor: scheme.swatch.surface }">
                <span
                  class="scheme-swatch-dot"
                  :style="{ backgroundColor: scheme.swatch.primary }"
                />
              </span>
              <span class="scheme-option-name">{{ scheme.label }}</span>
              <i
                v-if="ui.scheme === scheme.id"
                class="pi pi-check scheme-option-check"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div class="language-picker">
          <Button
            class="language-trigger"
            icon="pi pi-globe"
            severity="secondary"
            text
            rounded
            :aria-label="t('shell.language')"
            :aria-expanded="languageOpen"
            @click="languageOpen = !languageOpen"
          />

          <div
            v-if="languageOpen"
            class="language-panel"
            role="menu"
            :aria-label="t('shell.languagesAria')"
          >
            <p class="scheme-panel-title">{{ t('shell.language') }}</p>

            <button
              v-for="option in locales"
              :key="option.value"
              type="button"
              class="language-option"
              :class="{ active: ui.locale === option.value }"
              role="menuitemradio"
              :aria-checked="ui.locale === option.value"
              @click="selectLocale(option.value)"
            >
              <span class="language-option-name">{{ option.label }}</span>
              <i
                v-if="ui.locale === option.value"
                class="pi pi-check language-option-check"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <Button
          class="theme-toggle"
          :icon="ui.isDark ? 'pi pi-sun' : 'pi pi-moon'"
          severity="secondary"
          text
          rounded
          :aria-label="ui.isDark ? t('shell.switchToLight') : t('shell.switchToDark')"
          @click="ui.toggleTheme()"
        />

        <Button
          class="user-menu-trigger"
          text
          severity="secondary"
          rounded
          :aria-label="t('shell.accountMenu', { name: auth.user?.displayName ?? 'user' })"
          @click="userMenuRef?.toggle($event)"
        >
          <Avatar :label="initials" shape="circle" class="user-menu-avatar" />
          <span class="user-menu-name">{{ auth.user?.displayName }}</span>
          <i class="pi pi-chevron-down user-menu-chevron" aria-hidden="true" />
        </Button>
      </div>

      <Menu ref="userMenuRef" :model="userMenuItems" popup class="user-menu-popup" />
    </header>

    <div class="shell-body">
      <ForumSidebar :collapsed="ui.sidebarCollapsed" />

      <main class="content">
        <router-view />
      </main>
    </div>

    <Toast position="top-right" />
    <ConfirmDialog />
  </div>
</template>
