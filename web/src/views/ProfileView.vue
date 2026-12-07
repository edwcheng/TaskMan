<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Password from 'primevue/password'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import * as authApi from '../api/auth'
import { problemMessage } from '../api/client'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { useToasts } from '../composables/toasts'
import { locales, type Locale } from '../i18n'
import { colorSchemes, type ColorSchemeId } from '../theme'
import { formatDate, formatDateTime } from '../utils/taskMeta'

const auth = useAuthStore()
const ui = useUiStore()
const toasts = useToasts()
const { t } = useI18n()

const user = computed(() => auth.user)

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const passwordBusy = ref(false)
const passwordError = ref<string | null>(null)

async function submitPassword(): Promise<void> {
  if (passwordBusy.value) return

  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    passwordError.value = t('profile.passwordMismatch')
    return
  }

  passwordBusy.value = true
  passwordError.value = null

  try {
    await authApi.changePassword({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword,
    })

    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirmPassword = ''
    toasts.success(t('profile.passwordChangedToast'))
  } catch (error) {
    passwordError.value = problemMessage(error, t('profile.passwordChangeError'))
  } finally {
    passwordBusy.value = false
  }
}

const languageOptions = computed(() =>
  locales.map((option) => ({ label: option.label, value: option.value }))
)

function selectScheme(id: ColorSchemeId): void {
  ui.setScheme(id)
}

function selectLocale(value: Locale): void {
  ui.setLocale(value)
}
</script>

<template>
  <div class="profile-view">
    <header class="list-header">
      <h1>{{ t('profile.title') }}</h1>
    </header>

    <section v-if="user" class="profile-card" aria-labelledby="profile-account-heading">
      <h2 id="profile-account-heading" class="section-title">
        {{ t('profile.accountSection') }}
      </h2>

      <dl class="profile-details">
        <div>
          <dt>{{ t('profile.usernameLabel') }}</dt>
          <dd>{{ user.userName }}</dd>
        </div>
        <div>
          <dt>{{ t('profile.displayNameLabel') }}</dt>
          <dd>{{ user.displayName }}</dd>
        </div>
        <div>
          <dt>{{ t('profile.roleLabel') }}</dt>
          <dd>
            <Tag
              :value="t(`role.${user.role}`)"
              :severity="user.role === 'Admin' ? 'warn' : 'info'"
              rounded
            />
          </dd>
        </div>
        <div>
          <dt>{{ t('profile.memberSince') }}</dt>
          <dd>{{ formatDate(user.createdAt, ui.locale) }}</dd>
        </div>
        <div>
          <dt>{{ t('profile.lastLogin') }}</dt>
          <dd>
            {{
              user.lastLoginAt ? formatDateTime(user.lastLoginAt, ui.locale) : t('adminUsers.never')
            }}
          </dd>
        </div>
      </dl>
    </section>

    <section class="profile-card" aria-labelledby="profile-preferences-heading">
      <h2 id="profile-preferences-heading" class="section-title">
        {{ t('profile.preferencesSection') }}
      </h2>
      <p class="list-description">{{ t('profile.preferencesHint') }}</p>

      <div class="form-field">
        <label for="profile-language">{{ t('profile.languageLabel') }}</label>
        <Select
          id="profile-language"
          :model-value="ui.locale"
          :options="languageOptions"
          option-label="label"
          option-value="value"
          @update:model-value="(value) => selectLocale(value as Locale)"
        />
      </div>

      <div class="form-field">
        <span class="field-label">{{ t('profile.colorSchemeLabel') }}</span>
        <div class="scheme-options" role="radiogroup" :aria-label="t('profile.colorSchemeLabel')">
          <button
            v-for="scheme in colorSchemes"
            :key="scheme.id"
            type="button"
            class="scheme-option"
            :class="{ active: ui.scheme === scheme.id }"
            role="radio"
            :aria-checked="ui.scheme === scheme.id"
            @click="selectScheme(scheme.id)"
          >
            <span class="scheme-swatch" :style="{ backgroundColor: scheme.swatch.surface }">
              <span class="scheme-swatch-dot" :style="{ backgroundColor: scheme.swatch.primary }" />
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
    </section>

    <section class="profile-card" aria-labelledby="profile-password-heading">
      <h2 id="profile-password-heading" class="section-title">
        {{ t('profile.passwordSection') }}
      </h2>

      <form class="dialog-form" @submit.prevent="submitPassword()">
        <Message v-if="passwordError" severity="error" :show-icon="false">
          {{ passwordError }}
        </Message>

        <div class="form-field">
          <label for="profile-current-password">{{ t('profile.currentPasswordLabel') }}</label>
          <Password
            id="profile-current-password"
            v-model="passwordForm.currentPassword"
            :feedback="false"
            toggle-mask
            input-mode="password"
            required
          />
        </div>

        <div class="form-field">
          <label for="profile-new-password">{{ t('profile.newPasswordLabel') }}</label>
          <Password
            id="profile-new-password"
            v-model="passwordForm.newPassword"
            toggle-mask
            prompt-label="Password requirements"
            input-mode="password"
            required
          />
        </div>

        <div class="form-field">
          <label for="profile-confirm-password">{{ t('profile.confirmPasswordLabel') }}</label>
          <Password
            id="profile-confirm-password"
            v-model="passwordForm.confirmPassword"
            :feedback="false"
            toggle-mask
            input-mode="password"
            required
          />
        </div>

        <div class="dialog-actions">
          <Button
            type="submit"
            :label="t('profile.changePassword')"
            icon="pi pi-key"
            :loading="passwordBusy"
          />
        </div>
      </form>
    </section>
  </div>
</template>
