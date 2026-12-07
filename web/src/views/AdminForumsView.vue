<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AxiosError } from 'axios'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import InputSwitch from 'primevue/inputswitch'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import { useConfirm } from 'primevue/useconfirm'
import * as forumsApi from '../api/forums'
import type { Forum } from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'
import { useForumsStore } from '../stores/forums'
import EmptyState from '../components/EmptyState.vue'

const toasts = useToasts()
const confirmation = useConfirm()
const forumsStore = useForumsStore()
const { t } = useI18n()

const forums = ref<Forum[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    forums.value = await forumsApi.list(true)
  } catch (error) {
    loadError.value = problemMessage(error, t('adminForums.loadError'))
    forums.value = []
  } finally {
    loading.value = false
  }
}

onMounted(load)

// Refreshes the table and the sidebar's cached list after admin changes.
async function reload(): Promise<void> {
  await load()
  await forumsStore.refresh().catch(() => undefined)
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
  name: '',
  slug: '',
  description: '',
  sortOrder: 0,
  isArchived: false,
})

function openCreate(): void {
  createForm.name = ''
  createForm.slug = ''
  createForm.description = ''
  createForm.sortOrder = 0
  createForm.isArchived = false
  createErrors.value = null
  createOpen.value = true
}

async function submitCreate(): Promise<void> {
  if (createBusy.value) return

  createBusy.value = true
  createErrors.value = null

  try {
    await forumsApi.create({
      name: createForm.name.trim(),
      slug: createForm.slug.trim() || null,
      description: createForm.description.trim() || null,
      sortOrder: createForm.sortOrder ?? 0,
      isArchived: createForm.isArchived,
    })

    createOpen.value = false
    toasts.success(t('adminForums.createdToast'))
    await reload()
  } catch (error) {
    createErrors.value = fieldErrors(error)
    toasts.error(problemMessage(error, t('adminForums.saveError')))
  } finally {
    createBusy.value = false
  }
}

// --- Edit ------------------------------------------------------------------

const editOpen = ref(false)
const editBusy = ref(false)
const editErrors = ref<Record<string, string[]> | null>(null)
const editing = ref<Forum | null>(null)

const editForm = reactive({
  name: '',
  slug: '',
  description: '',
  sortOrder: 0,
  isArchived: false,
})

function openEdit(forum: Forum): void {
  editing.value = forum
  editForm.name = forum.name
  editForm.slug = forum.slug
  editForm.description = forum.description ?? ''
  editForm.sortOrder = forum.sortOrder
  editForm.isArchived = forum.isArchived
  editErrors.value = null
  editOpen.value = true
}

async function submitEdit(): Promise<void> {
  if (editBusy.value || !editing.value) return

  editBusy.value = true
  editErrors.value = null

  try {
    await forumsApi.update(editing.value.id, {
      name: editForm.name.trim(),
      slug: editForm.slug.trim() || null,
      description: editForm.description.trim() || null,
      sortOrder: editForm.sortOrder ?? 0,
      isArchived: editForm.isArchived,
    })

    editOpen.value = false
    toasts.success(t('adminForums.updatedToast'))
    await reload()
  } catch (error) {
    editErrors.value = fieldErrors(error)
    toasts.error(problemMessage(error, t('adminForums.saveError')))
  } finally {
    editBusy.value = false
  }
}

// --- Delete ----------------------------------------------------------------

function confirmDelete(forum: Forum): void {
  confirmation.require({
    header: t('adminForums.deleteTitle'),
    message: t('adminForums.deleteConfirm', { name: forum.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    accept: async () => {
      try {
        await forumsApi.remove(forum.id)
        toasts.success(t('adminForums.deletedToast'))
        await reload()
      } catch (error) {
        toasts.error(problemMessage(error, t('adminForums.deleteError')))
      }
    },
  })
}
</script>

<template>
  <div class="admin-view">
    <header class="list-header">
      <h1>{{ t('adminForums.title') }}</h1>
      <Button :label="t('adminForums.newForum')" icon="pi pi-plus" @click="openCreate()" />
    </header>

    <p class="list-description">{{ t('adminForums.lede') }}</p>

    <Message v-if="loadError" severity="error" :show-icon="false">{{ loadError }}</Message>

    <div v-if="loading" class="list-loading" aria-busy="true">
      <Skeleton v-for="row in 4" :key="row" height="2.5rem" class="list-skeleton" />
    </div>

    <template v-else-if="forums.length > 0">
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th scope="col">{{ t('adminForums.nameLabel') }}</th>
              <th scope="col">{{ t('adminForums.slugLabel') }}</th>
              <th scope="col">{{ t('adminForums.descriptionLabel') }}</th>
              <th scope="col">{{ t('adminForums.sortLabel') }}</th>
              <th scope="col">{{ t('adminForums.statusLabel') }}</th>
              <th scope="col">{{ t('adminForums.tasksLabel') }}</th>
              <th scope="col" class="admin-actions-col">{{ t('adminForums.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="forum in forums" :key="forum.id">
              <td class="admin-username">{{ forum.name }}</td>
              <td>
                <code class="slug-code">{{ forum.slug }}</code>
              </td>
              <td class="admin-description">{{ forum.description ?? '—' }}</td>
              <td>{{ forum.sortOrder }}</td>
              <td>
                <Tag
                  :value="forum.isArchived ? t('common.archived') : t('adminForums.activeLabel')"
                  :severity="forum.isArchived ? 'secondary' : 'success'"
                  rounded
                />
              </td>
              <td>
                <span :title="t('adminForums.openTasksHint')">
                  {{ forum.openTaskCount }} / {{ forum.taskCount }}
                </span>
              </td>
              <td class="admin-actions">
                <Button
                  icon="pi pi-pencil"
                  text
                  severity="secondary"
                  size="small"
                  :aria-label="t('adminForums.editAria', { name: forum.name })"
                  @click="openEdit(forum)"
                />
                <Button
                  icon="pi pi-trash"
                  text
                  severity="danger"
                  size="small"
                  :aria-label="t('adminForums.deleteAria', { name: forum.name })"
                  :disabled="forum.taskCount > 0"
                  @click="confirmDelete(forum)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <EmptyState v-else :title="t('adminForums.emptyTitle')" :message="t('adminForums.emptyHint')">
      <Button :label="t('adminForums.newForum')" icon="pi pi-plus" @click="openCreate()" />
    </EmptyState>

    <!-- Create dialog -->
    <Dialog
      v-model:visible="createOpen"
      modal
      :header="t('adminForums.createTitle')"
      style="width: min(92vw, 28rem)"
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
          <label for="create-forum-name">{{ t('adminForums.nameLabel') }}</label>
          <InputText id="create-forum-name" v-model="createForm.name" required />
        </div>

        <div class="form-field">
          <label for="create-forum-slug">{{ t('adminForums.slugLabel') }}</label>
          <InputText id="create-forum-slug" v-model="createForm.slug" />
          <small class="field-hint">{{ t('adminForums.slugHint') }}</small>
        </div>

        <div class="form-field">
          <label for="create-forum-description">{{ t('adminForums.descriptionLabel') }}</label>
          <InputText id="create-forum-description" v-model="createForm.description" rows="3" />
        </div>

        <div class="form-field">
          <label for="create-forum-sort">{{ t('adminForums.sortLabel') }}</label>
          <InputNumber id="create-forum-sort" v-model="createForm.sortOrder" show-buttons />
        </div>

        <div class="form-field form-field-switch">
          <label for="create-forum-archived">{{ t('adminForums.archiveLabel') }}</label>
          <InputSwitch id="create-forum-archived" v-model="createForm.isArchived" />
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
      :header="t('adminForums.editTitle')"
      style="width: min(92vw, 28rem)"
    >
      <form class="dialog-form" @submit.prevent="submitEdit()">
        <Message v-if="editErrors" severity="error" :show-icon="false">
          <ul class="field-errors">
            <li v-for="(messages, field) in editErrors" :key="field">
              <strong>{{ field }}</strong>: {{ messages.join(' ') }}
            </li>
          </ul>
        </Message>

        <div class="form-field">
          <label for="edit-forum-name">{{ t('adminForums.nameLabel') }}</label>
          <InputText id="edit-forum-name" v-model="editForm.name" required />
        </div>

        <div class="form-field">
          <label for="edit-forum-slug">{{ t('adminForums.slugLabel') }}</label>
          <InputText id="edit-forum-slug" v-model="editForm.slug" />
          <small class="field-hint">{{ t('adminForums.slugHint') }}</small>
        </div>

        <div class="form-field">
          <label for="edit-forum-description">{{ t('adminForums.descriptionLabel') }}</label>
          <InputText id="edit-forum-description" v-model="editForm.description" rows="3" />
        </div>

        <div class="form-field">
          <label for="edit-forum-sort">{{ t('adminForums.sortLabel') }}</label>
          <InputNumber id="edit-forum-sort" v-model="editForm.sortOrder" show-buttons />
        </div>

        <div class="form-field form-field-switch">
          <label for="edit-forum-archived">{{ t('adminForums.archiveLabel') }}</label>
          <InputSwitch id="edit-forum-archived" v-model="editForm.isArchived" />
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
  </div>
</template>
