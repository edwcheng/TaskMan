<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { AxiosError } from 'axios'
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'
import * as forumApi from '../api/forums'
import * as taskApi from '../api/tasks'
import * as usersApi from '../api/users'
import type {
  Forum,
  TaskDetail,
  TaskInput,
  TaskItemStatus,
  TaskPriority,
  UserSummary,
} from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'
import { canEditTask } from '../utils/permissions'
import { priorityOptions, statusOptions } from '../utils/taskMeta'
import { useAuthStore } from '../stores/auth'
import AttachmentList from '../components/AttachmentList.vue'
import AttachmentUploader from '../components/AttachmentUploader.vue'
import MarkdownEditor from '../components/MarkdownEditor.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toasts = useToasts()
const { t } = useI18n()

const statusList = computed(() => statusOptions(t))
const priorityList = computed(() => priorityOptions(t))

const isEdit = computed(() => route.name === 'task-edit')
const taskId = computed(() => (isEdit.value ? String(route.params.id) : null))

const TITLE_MAX = 200

const existing = ref<TaskDetail | null>(null)
const forums = ref<Forum[]>([])
const assignees = ref<UserSummary[]>([])

const title = ref('')
const body = ref('')
const status = ref<TaskItemStatus>('Open')
const priority = ref<TaskPriority>('Normal')
const tag = ref('')
const dueDate = ref<Date | null>(null)
const assigneeId = ref('')
const forumId = ref('')

const loading = ref(isEdit.value)
const loadError = ref<string | null>(null)
const busy = ref(false)
const errors = ref<Record<string, string[]> | null>(null)

const forumOptions = computed(() => {
  // Archived forums stay selectable only when the task already lives in one.
  return forums.value
    .filter((forum) => !forum.isArchived || forum.id === existing.value?.forum.id)
    .map((forum) => ({ label: forum.name, value: forum.id }))
})

const assigneeOptions = computed(() => [
  { label: t('common.unassigned'), value: '' },
  ...assignees.value.map((user) => ({ label: user.displayName, value: user.id })),
])

function toDate(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00`) : null
}

function fromDate(value: Date | null): string | null {
  if (!value) return null

  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

onMounted(async () => {
  try {
    const [forumList, userList] = await Promise.all([forumApi.list(), usersApi.assignable()])

    forums.value = forumList
    assignees.value = userList

    if (!isEdit.value) {
      // Preset the forum when "New task" was launched from a forum page.
      const requested = route.query.forum

      if (typeof requested === 'string' && forumList.some((forum) => forum.id === requested)) {
        forumId.value = requested
      } else {
        forumId.value = forumList.find((forum) => !forum.isArchived)?.id ?? ''
      }

      loading.value = false
      return
    }
  } catch (error) {
    loadError.value = problemMessage(error, t('taskForm.formDataError'))
    loading.value = false
    return
  }

  try {
    const task = await taskApi.getById(taskId.value!)

    if (!canEditTask(task, auth.user)) {
      loadError.value = t('taskForm.noPermission')
      loading.value = false
      return
    }

    existing.value = task
    title.value = task.title
    body.value = task.body
    status.value = task.status
    priority.value = task.priority
    tag.value = task.tag ?? ''
    dueDate.value = toDate(task.dueDate)
    assigneeId.value = task.assignee?.id ?? ''
    forumId.value = task.forum.id
  } catch (error) {
    loadError.value = problemMessage(error, t('taskForm.taskError'))
  } finally {
    loading.value = false
  }
})

function buildInput(): TaskInput {
  const trimmedTag = tag.value.trim()

  return {
    forumId: forumId.value,
    title: title.value.trim(),
    body: body.value,
    status: status.value,
    priority: priority.value,
    tag: trimmedTag === '' ? null : trimmedTag,
    dueDate: fromDate(dueDate.value),
    assigneeId: assigneeId.value === '' ? null : assigneeId.value,
  }
}

async function submit(): Promise<void> {
  if (busy.value) return

  busy.value = true
  errors.value = null

  try {
    const saved = isEdit.value
      ? await taskApi.update(taskId.value!, buildInput())
      : await taskApi.create(buildInput())

    toasts.success(t(isEdit.value ? 'taskForm.updatedToast' : 'taskForm.createdToast'))
    router.push(`/tasks/${saved.id}`)
  } catch (error) {
    // The API reports per-field problems in `errors: { field: [messages] }`.
    if (error instanceof AxiosError && error.response?.status === 400) {
      const data = error.response.data as { errors?: Record<string, string[]> }

      errors.value = data.errors ?? null
    }

    toasts.error(problemMessage(error, t('taskForm.saveError')))
  } finally {
    busy.value = false
  }
}

function cancel(): void {
  router.push(isEdit.value && taskId.value ? `/tasks/${taskId.value}` : '/tasks')
}
</script>

<template>
  <div class="task-form-view">
    <h1>{{ isEdit ? t('taskForm.editTask') : t('taskForm.newTask') }}</h1>

    <Message v-if="loadError" severity="error" :show-icon="false">{{ loadError }}</Message>

    <div v-else-if="loading" class="detail-loading" aria-busy="true">
      <Skeleton height="2.5rem" class="detail-skeleton" />
      <Skeleton height="12rem" class="detail-skeleton" />
    </div>

    <form v-else class="task-form" @submit.prevent="submit()">
      <Message v-if="errors" severity="error" :show-icon="false">
        <ul class="field-errors">
          <li v-for="(messages, field) in errors" :key="field">
            <strong>{{ field }}</strong>: {{ messages.join(' ') }}
          </li>
        </ul>
      </Message>

      <div class="form-field">
        <label for="task-title">{{ t('taskForm.titleLabel') }}</label>
        <InputText
          id="task-title"
          v-model="title"
          required
          :maxlength="TITLE_MAX"
          :invalid="Boolean(errors?.title)"
        />
      </div>

      <div class="form-row">
        <div class="form-field">
          <label for="task-forum">{{ t('taskForm.forumLabel') }}</label>
          <Select
            id="task-forum"
            v-model="forumId"
            :options="forumOptions"
            option-label="label"
            option-value="value"
            required
          />
        </div>

        <div class="form-field">
          <label for="task-status">{{ t('taskForm.statusLabel') }}</label>
          <Select
            id="task-status"
            v-model="status"
            :options="statusList"
            option-label="label"
            option-value="value"
          />
        </div>

        <div class="form-field">
          <label for="task-priority">{{ t('taskForm.priorityLabel') }}</label>
          <Select
            id="task-priority"
            v-model="priority"
            :options="priorityList"
            option-label="label"
            option-value="value"
          />
        </div>
      </div>

      <div class="form-row">
        <div class="form-field">
          <label for="task-tag">{{ t('taskForm.tagLabel') }}</label>
          <InputText id="task-tag" v-model="tag" :placeholder="t('common.optional')" />
        </div>

        <div class="form-field">
          <label for="task-due">{{ t('taskForm.dueDateLabel') }}</label>
          <DatePicker
            id="task-due"
            v-model="dueDate"
            date-format="yy-mm-dd"
            :show-button-bar="false"
          />
        </div>

        <div class="form-field">
          <label for="task-assignee">{{ t('taskForm.assigneeLabel') }}</label>
          <Select
            id="task-assignee"
            v-model="assigneeId"
            :options="assigneeOptions"
            option-label="label"
            option-value="value"
          />
        </div>
      </div>

      <div class="form-field">
        <span class="form-label">{{ t('taskForm.descriptionLabel') }}</span>
        <MarkdownEditor v-model="body" />
      </div>

      <!-- Existing attachments on the edit screen; uploads/removals hit the API directly. -->
      <section
        v-if="isEdit && existing"
        class="form-field"
        :aria-label="t('taskForm.existingAttachmentsAria')"
      >
        <span class="form-label">{{ t('taskForm.attachmentsLabel') }}</span>
        <AttachmentList
          :attachments="existing.attachments"
          :parent-author-id="existing.author.id"
        />
        <AttachmentUploader :parent="{ kind: 'task', id: taskId! }" />
      </section>

      <div class="task-form-actions">
        <Button
          type="submit"
          :label="isEdit ? t('taskForm.submitSave') : t('taskForm.submitCreate')"
          icon="pi pi-check"
          :loading="busy"
        />
        <Button
          type="button"
          :label="t('common.cancel')"
          severity="secondary"
          text
          @click="cancel()"
        />
      </div>
    </form>
  </div>
</template>
