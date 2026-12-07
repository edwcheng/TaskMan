<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AxiosError } from 'axios'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputSwitch from 'primevue/inputswitch'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Paginator from 'primevue/paginator'
import Password from 'primevue/password'
import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import { useConfirm } from 'primevue/useconfirm'
import * as usersApi from '../api/users'
import type { User, UserRole } from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import { formatDate, formatDateTime } from '../utils/taskMeta'
import EmptyState from '../components/EmptyState.vue'

const auth = useAuthStore()
const ui = useUiStore()
const toasts = useToasts()
const confirmation = useConfirm()
const { t } = useI18n()

const users = ref<User[]>([])
const totalRecords = ref(0)
const loading = ref(true)
const loadError = ref<string | null>(null)

const page = ref(1)
const pageSize = ref(25)

const filters = reactive({
  q: '',
  role: '' as '' | UserRole,
  isActive: '' as '' | 'true' | 'false',
})

const roleOptions = computed(() => [
  { label: t('role.Admin'), value: 'Admin' },
  { label: t('role.User'), value: 'User' },
])

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const result = await usersApi.list({
      q: filters.q.trim() || undefined,
      role: filters.role === '' ? undefined : filters.role,
      isActive: filters.isActive === '' ? undefined : filters.isActive === 'true',
      page: page.value,
      pageSize: pageSize.value,
    })

    users.value = result.items
    totalRecords.value = result.totalCount
  } catch (error) {
    loadError.value = problemMessage(error, t('adminUsers.loadError'))
    users.value = []
    totalRecords.value = 0
  } finally {
    loading.value = false
  }
}

onMounted(load)

function applyFilters(): void {
  page.value = 1
  void load()
}

function clearFilters(): void {
  filters.q = ''
  filters.role = ''
  filters.isActive = ''
  page.value = 1
  void load()
}

function onPage(event: { page: number }): void {
  // Paginator reports a zero-based page; the API uses 1-based pages.
  page.value = event.page + 1
  void load()
}

function isSelf(user: User): boolean {
  return auth.user?.id === user.id
}

function fieldErrors(error: unknown): Record<string, string[]> | null {
  if (error instanceof AxiosError && error.response?.status === 400) {
    const data = error.response.data as { errors?: Record<string, string[]> }

    return data.errors ?? null
  }

  return null
}

// --- Create ----------------------------------------------------------------

const createOpen = ref(false)
const createBusy = ref(false)
const createErrors = ref<Record<string, string[]> | null>(null)

const createForm = reactive({
  userName: '',
  displayName: '',
  password: '',
  role: 'User' as UserRole,
})

function openCreate(): void {
  createForm.userName = ''
  createForm.displayName = ''
  createForm.password = ''
  createForm.role = 'User'
  createErrors.value = null
  createOpen.value = true
}

async function submitCreate(): Promise<void> {
  if (createBusy.value) return

  createBusy.value = true
  createErrors.value = null

  try {
    await usersApi.create({
      userName: createForm.userName.trim(),
      displayName: createForm.displayName.trim(),
      password: createForm.password,
      role: createForm.role,
    })

    createOpen.value = false
    toasts.success(t('adminUsers.createdToast'))
    page.value = 1
    await load()
  } catch (error) {
    createErrors.value = fieldErrors(error)
    toasts.error(problemMessage(error, t('adminUsers.saveError')))
  } finally {
    createBusy.value = false
  }
}

// --- Edit ------------------------------------------------------------------

const editOpen = ref(false)
const editBusy = ref(false)
const editErrors = ref<Record<string, string[]> | null>(null)
const editing = ref<User | null>(null)

const editForm = reactive({
  displayName: '',
  role: 'User' as UserRole,
  isActive: true,
})

function openEdit(user: User): void {
  editing.value = user
  editForm.displayName = user.displayName
  editForm.role = user.role
  editForm.isActive = user.isActive
  editErrors.value = null
  editOpen.value = true
}

async function submitEdit(): Promise<void> {
  if (editBusy.value || !editing.value) return

  editBusy.value = true
  editErrors.value = null

  try {
    await usersApi.update(editing.value.id, {
      displayName: editForm.displayName.trim(),
      role: editForm.role,
      isActive: editForm.isActive,
    })

    editOpen.value = false
    toasts.success(t('adminUsers.updatedToast'))
    await load()
  } catch (error) {
    editErrors.value = fieldErrors(error)
    toasts.error(problemMessage(error, t('adminUsers.saveError')))
  } finally {
    editBusy.value = false
  }
}

// --- Deactivate ------------------------------------------------------------

function confirmDeactivate(user: User): void {
  confirmation.require({
    header: t('adminUsers.deactivateTitle'),
    message: t('adminUsers.deactivateConfirm', { name: user.displayName }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    accept: async () => {
      try {
        await usersApi.deactivate(user.id)
        toasts.success(t('adminUsers.deactivatedToast'))
        await load()
      } catch (error) {
        toasts.error(problemMessage(error, t('adminUsers.deactivateError')))
      }
    },
  })
}

// --- Reset password ----------------------------------------------------------

const resetOpen = ref(false)
const resetBusy = ref(false)
const resetErrors = ref<Record<string, string[]> | null>(null)
const resetting = ref<User | null>(null)
const resetPassword = ref('')

function openReset(user: User): void {
  resetting.value = user
  resetPassword.value = ''
  resetErrors.value = null
  resetOpen.value = true
}

async function submitReset(): Promise<void> {
  if (resetBusy.value || !resetting.value) return

  resetBusy.value = true
  resetErrors.value = null

  try {
    await usersApi.resetPassword(resetting.value.id, resetPassword.value)
    resetOpen.value = false
    toasts.success(t('adminUsers.resetToast'))
  } catch (error) {
    resetErrors.value = fieldErrors(error)
    toasts.error(problemMessage(error, t('adminUsers.resetError')))
  } finally {
    resetBusy.value = false
  }
}
</script>

<template>
  <div class="admin-view">
    <header class="list-header">
      <h1>{{ t('adminUsers.title') }}</h1>
      <Button :label="t('adminUsers.newUser')" icon="pi pi-user-plus" @click="openCreate()" />
    </header>

    <form class="task-filters admin-filters" role="search" @submit.prevent="applyFilters()">
      <div class="task-filter-field">
        <label for="admin-users-search">{{ t('adminUsers.searchPlaceholder') }}</label>
        <InputText id="admin-users-search" v-model="filters.q" />
      </div>

      <div class="task-filter-field">
        <label for="admin-users-role">{{ t('adminUsers.roleLabel') }}</label>
        <Select
          id="admin-users-role"
          v-model="filters.role"
          :options="roleOptions"
          option-label="label"
          option-value="value"
          :placeholder="t('adminUsers.anyRole')"
          show-clear
        />
      </div>

      <div class="task-filter-field">
        <label for="admin-users-status">{{ t('adminUsers.statusLabel') }}</label>
        <Select
          id="admin-users-status"
          v-model="filters.isActive"
          :options="[
            { label: t('adminUsers.activeOnly'), value: 'true' },
            { label: t('adminUsers.inactiveOnly'), value: 'false' },
          ]"
          option-label="label"
          option-value="value"
          :placeholder="t('adminUsers.anyStatus')"
          show-clear
        />
      </div>

      <div class="task-filter-actions">
        <Button type="submit" :label="t('common.apply')" icon="pi pi-filter" size="small" />
        <Button
          type="button"
          :label="t('common.clear')"
          severity="secondary"
          text
          size="small"
          @click="clearFilters()"
        />
      </div>
    </form>

    <Message v-if="loadError" severity="error" :show-icon="false">{{ loadError }}</Message>

    <div v-if="loading" class="list-loading" aria-busy="true">
      <Skeleton v-for="row in 5" :key="row" height="2.5rem" class="list-skeleton" />
    </div>

    <template v-else-if="users.length > 0">
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th scope="col">{{ t('adminUsers.usernameLabel') }}</th>
              <th scope="col">{{ t('adminUsers.displayNameLabel') }}</th>
              <th scope="col">{{ t('adminUsers.roleLabel') }}</th>
              <th scope="col">{{ t('adminUsers.statusLabel') }}</th>
              <th scope="col">{{ t('common.created') }}</th>
              <th scope="col">{{ t('adminUsers.lastLogin') }}</th>
              <th scope="col" class="admin-actions-col">{{ t('adminUsers.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id">
              <td class="admin-username">{{ user.userName }}</td>
              <td>{{ user.displayName }}</td>
              <td>
                <Tag
                  :value="t(`role.${user.role}`)"
                  :severity="user.role === 'Admin' ? 'warn' : 'info'"
                  rounded
                />
              </td>
              <td>
                <Tag
                  :value="user.isActive ? t('adminUsers.activeOnly') : t('adminUsers.inactiveOnly')"
                  :severity="user.isActive ? 'success' : 'danger'"
                  rounded
                />
              </td>
              <td>{{ formatDate(user.createdAt, ui.locale) }}</td>
              <td>
                {{
                  user.lastLoginAt
                    ? formatDateTime(user.lastLoginAt, ui.locale)
                    : t('adminUsers.never')
                }}
              </td>
              <td class="admin-actions">
                <Button
                  icon="pi pi-pencil"
                  text
                  severity="secondary"
                  size="small"
                  :aria-label="t('adminUsers.editAria', { name: user.displayName })"
                  @click="openEdit(user)"
                />
                <Button
                  icon="pi pi-key"
                  text
                  severity="secondary"
                  size="small"
                  :aria-label="t('adminUsers.resetAria', { name: user.displayName })"
                  @click="openReset(user)"
                />
                <Button
                  icon="pi pi-ban"
                  text
                  severity="danger"
                  size="small"
                  :aria-label="t('adminUsers.deactivateAria', { name: user.displayName })"
                  :disabled="isSelf(user)"
                  @click="confirmDeactivate(user)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <Paginator
        v-if="totalRecords > pageSize"
        :first="(page - 1) * pageSize"
        :total-records="totalRecords"
        :rows="pageSize"
        :page-link-size="5"
        @page="onPage"
      />
    </template>

    <EmptyState v-else :title="t('adminUsers.emptyTitle')" :message="t('adminUsers.emptyHint')">
      <Button :label="t('adminUsers.newUser')" icon="pi pi-user-plus" @click="openCreate()" />
    </EmptyState>

    <!-- Create dialog -->
    <Dialog
      v-model:visible="createOpen"
      modal
      :header="t('adminUsers.createTitle')"
      style="width: min(92vw, 26rem)"
      autofocus
    >
      <form class="dialog-form" @submit.prevent="submitCreate()">
        <Message v-if="createErrors" severity="error" :show-icon="false">
          <ul class="field-errors">
            <li v-for="(messages, field) in createErrors" :key="field">
              <strong>{{ field }}</strong>: {{ messages.join(' ') }}
            </li>
          </ul>
        </Message>

        <div class="form-field">
          <label for="create-user-name">{{ t('adminUsers.usernameLabel') }}</label>
          <InputText id="create-user-name" v-model="createForm.userName" required />
        </div>

        <div class="form-field">
          <label for="create-user-display">{{ t('adminUsers.displayNameLabel') }}</label>
          <InputText id="create-user-display" v-model="createForm.displayName" required />
        </div>

        <div class="form-field">
          <label for="create-user-password">{{ t('adminUsers.passwordLabel') }}</label>
          <Password
            id="create-user-password"
            v-model="createForm.password"
            :feedback="false"
            toggle-mask
            input-mode="password"
            required
          />
        </div>

        <div class="form-field">
          <label for="create-user-role">{{ t('adminUsers.roleLabel') }}</label>
          <Select
            id="create-user-role"
            v-model="createForm.role"
            :options="roleOptions"
            option-label="label"
            option-value="value"
          />
        </div>

        <div class="dialog-actions">
          <Button
            type="submit"
            :label="t('common.save')"
            icon="pi pi-check"
            :loading="createBusy"
          />
          <Button
            type="button"
            :label="t('common.cancel')"
            severity="secondary"
            text
            @click="createOpen = false"
          />
        </div>
      </form>
    </Dialog>

    <!-- Edit dialog -->
    <Dialog
      v-model:visible="editOpen"
      modal
      :header="t('adminUsers.editTitle')"
      style="width: min(92vw, 26rem)"
    >
      <form class="dialog-form" @submit.prevent="submitEdit()">
        <Message v-if="editErrors" severity="error" :show-icon="false">
          <ul class="field-errors">
            <li v-for="(messages, field) in editErrors" :key="field">
              <strong>{{ field }}</strong>: {{ messages.join(' ') }}
            </li>
          </ul>
        </Message>

        <p v-if="editing && isSelf(editing)" class="dialog-hint">
          {{ t('adminUsers.selfNotice') }}
        </p>

        <div class="form-field">
          <label for="edit-user-display">{{ t('adminUsers.displayNameLabel') }}</label>
          <InputText id="edit-user-display" v-model="editForm.displayName" required />
        </div>

        <div class="form-field">
          <label for="edit-user-role">{{ t('adminUsers.roleLabel') }}</label>
          <Select
            id="edit-user-role"
            v-model="editForm.role"
            :options="roleOptions"
            option-label="label"
            option-value="value"
            :disabled="Boolean(editing && isSelf(editing))"
          />
        </div>

        <div class="form-field form-field-switch">
          <label for="edit-user-active">{{ t('adminUsers.activeLabel') }}</label>
          <InputSwitch
            id="edit-user-active"
            v-model="editForm.isActive"
            :disabled="Boolean(editing && isSelf(editing))"
          />
        </div>

        <div class="dialog-actions">
          <Button type="submit" :label="t('common.save')" icon="pi pi-check" :loading="editBusy" />
          <Button
            type="button"
            :label="t('common.cancel')"
            severity="secondary"
            text
            @click="editOpen = false"
          />
        </div>
      </form>
    </Dialog>

    <!-- Reset password dialog -->
    <Dialog
      v-model:visible="resetOpen"
      modal
      :header="t('adminUsers.resetPasswordFor', { name: resetting?.displayName ?? '' })"
      style="width: min(92vw, 26rem)"
    >
      <form class="dialog-form" @submit.prevent="submitReset()">
        <Message v-if="resetErrors" severity="error" :show-icon="false">
          <ul class="field-errors">
            <li v-for="(messages, field) in resetErrors" :key="field">
              <strong>{{ field }}</strong>: {{ messages.join(' ') }}
            </li>
          </ul>
        </Message>

        <div class="form-field">
          <label for="reset-user-password">{{ t('adminUsers.newPasswordLabel') }}</label>
          <Password
            id="reset-user-password"
            v-model="resetPassword"
            :feedback="false"
            toggle-mask
            input-mode="password"
            required
            autofocus
          />
        </div>

        <div class="dialog-actions">
          <Button type="submit" :label="t('common.save')" icon="pi pi-check" :loading="resetBusy" />
          <Button
            type="button"
            :label="t('common.cancel')"
            severity="secondary"
            text
            @click="resetOpen = false"
          />
        </div>
      </form>
    </Dialog>
  </div>
</template>
