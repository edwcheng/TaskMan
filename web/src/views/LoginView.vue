<script setup lang="ts">
import { AxiosError } from 'axios'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Password from 'primevue/password'
import { problemMessage, retryAfterSeconds } from '../api/client'
import { useAuthStore } from '../stores/auth'
import { safeReturnTo } from '../utils/returnUrl'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { t } = useI18n()

const userName = ref('')
const password = ref('')
const busy = ref(false)
const error = ref<string | null>(null)

const destination = computed(() => safeReturnTo(route.query.return) ?? '/')

async function submit() {
  if (busy.value) return

  busy.value = true
  error.value = null

  try {
    await auth.login(userName.value.trim(), password.value)
    router.push(destination.value)
  } catch (err) {
    if (err instanceof AxiosError && err.response?.status === 429) {
      const wait = retryAfterSeconds(err)
      error.value = wait ? t('login.tooMany429', { wait }) : t('login.tooMany429NoWait')
    } else {
      error.value = problemMessage(err, t('login.failed'))
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <form class="login-card" @submit.prevent="submit">
      <p class="login-eyebrow">TaskMan</p>
      <h1 class="login-title">{{ t('login.title') }}</h1>
      <p class="login-lede">{{ t('login.lede') }}</p>

      <Message v-if="error" severity="error" class="login-error" :show-icon="false">{{
        error
      }}</Message>

      <div class="login-field">
        <label for="login-username">{{ t('login.username') }}</label>
        <InputText
          id="login-username"
          v-model="userName"
          autocomplete="username"
          required
          autofocus
        />
      </div>

      <div class="login-field">
        <label for="login-password">{{ t('login.password') }}</label>
        <Password
          v-model="password"
          :feedback="false"
          toggle-mask
          input-mode="password"
          input-id="login-password"
          autocomplete="current-password"
          required
        />
      </div>

      <Button type="submit" :label="t('login.submit')" :loading="busy" class="login-submit" />
    </form>
  </div>
</template>
