<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useConfirm } from 'primevue/useconfirm'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'
import * as replyApi from '../api/replies'
import * as taskApi from '../api/tasks'
import type { Attachment, Reply, TaskDetail, TaskItemStatus } from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'
import { canChangeStatus, canEditTask } from '../utils/permissions'
import {
  formatDate,
  formatDateTime,
  isOverdue,
  statusLabel,
  statusOptions,
} from '../utils/taskMeta'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import AttachmentList from '../components/AttachmentList.vue'
import AttachmentUploader from '../components/AttachmentUploader.vue'
import MarkdownPreview from '../components/MarkdownPreview.vue'
import PriorityBadge from '../components/PriorityBadge.vue'
import ReplyComposer from '../components/ReplyComposer.vue'
import ReplyList from '../components/ReplyList.vue'
import StatusBadge from '../components/StatusBadge.vue'
import UserAvatar from '../components/UserAvatar.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toasts = useToasts()
const confirmation = useConfirm()
const { t } = useI18n()
const ui = useUiStore()

const statusList = computed(() => statusOptions(t))

const task = ref<TaskDetail | null>(null)
const replies = ref<Reply[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const statusBusy = ref(false)

// Edit/delete follow the author-or-admin rule; the status picker additionally
// shows up for the assignee.
const canEdit = computed(() => task.value !== null && canEditTask(task.value, auth.user))
const canEditStatus = computed(() => task.value !== null && canChangeStatus(task.value, auth.user))

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const loaded = await taskApi.getById(String(route.params.id))
    task.value = loaded
    const page = await replyApi.list(loaded.id)

    replies.value = page.items
  } catch (error) {
    loadError.value = problemMessage(error, t('taskDetail.loadError'))
    task.value = null
  } finally {
    loading.value = false
  }
}

watch(() => route.params.id, load, { immediate: true })

async function changeStatus(status: TaskItemStatus): Promise<void> {
  if (!task.value || !canEditStatus.value || statusBusy.value) return

  statusBusy.value = true

  try {
    task.value = await taskApi.updateStatus(task.value.id, status)
    toasts.success(t('taskDetail.statusChanged', { status: statusLabel(t, status) }))
  } catch (error) {
    toasts.error(problemMessage(error, t('taskDetail.statusChangeError')))
  } finally {
    statusBusy.value = false
  }
}

function edit(): void {
  if (task.value) router.push(`/tasks/${task.value.id}/edit`)
}

function requestDelete(): void {
  const current = task.value

  if (!current) return

  confirmation.require({
    message: t('taskDetail.deleteConfirm', { title: current.title }),
    rejectProps: { label: t('common.cancel'), severity: 'secondary', text: true },
    acceptProps: { label: t('common.delete'), severity: 'danger' },
    accept: async () => {
      try {
        await taskApi.remove(current.id)
        toasts.success(t('taskDetail.deleteSuccess'))
        router.push({ path: '/tasks' })
      } catch (error) {
        toasts.error(problemMessage(error, t('taskDetail.deleteError')))
      }
    },
  })
}

function onAttachmentUploaded(attachment: Attachment): void {
  if (!task.value) return

  task.value = { ...task.value, attachments: [...task.value.attachments, attachment] }
}

function onAttachmentDeleted(id: string): void {
  if (!task.value) return

  task.value = {
    ...task.value,
    attachments: task.value.attachments.filter((attachment) => attachment.id !== id),
  }
}

function onReplyCreated(reply: Reply): void {
  replies.value = [...replies.value, reply]
}

function onReplyUpdated(reply: Reply): void {
  replies.value = replies.value.map((item) => (item.id === reply.id ? reply : item))
}

function onReplyDeleted(id: string): void {
  replies.value = replies.value.filter((item) => item.id !== id)
}
</script>

<template>
  <div class="task-detail-view">
    <Message v-if="loadError" severity="error" :show-icon="false">{{ loadError }}</Message>

    <div v-else-if="loading" class="detail-loading" aria-busy="true">
      <Skeleton height="2.5rem" class="detail-skeleton" />
      <Skeleton height="10rem" class="detail-skeleton" />
    </div>

    <template v-else-if="task">
      <header class="task-detail-header">
        <div class="task-detail-title-row">
          <h1>{{ task.title }}</h1>
          <StatusBadge :status="task.status" />
          <PriorityBadge :priority="task.priority" />
        </div>

        <div class="task-detail-subtitle">
          <span class="task-number">T-{{ task.number }}</span>
          <router-link :to="`/forums/${task.forum.slug}`">
            {{ task.forum.name }}
            <span v-if="task.forum.isArchived" class="task-archived">{{
              t('common.archived')
            }}</span>
          </router-link>
          <span v-if="task.tag" class="task-tag">{{ task.tag }}</span>
        </div>

        <div v-if="canEdit" class="task-detail-actions">
          <Button
            :label="t('common.edit')"
            icon="pi pi-pencil"
            severity="secondary"
            text
            @click="edit()"
          />
          <Button
            :label="t('common.delete')"
            icon="pi pi-trash"
            severity="danger"
            text
            @click="requestDelete()"
          />
        </div>
      </header>

      <div class="task-detail-layout">
        <main class="task-detail-main">
          <MarkdownPreview :source="task.body" />

          <section class="task-section" :aria-label="t('taskDetail.attachmentsAria')">
            <h2>{{ t('taskDetail.attachments') }}</h2>
            <AttachmentList
              :attachments="task.attachments"
              :parent-author-id="task.author.id"
              @deleted="onAttachmentDeleted"
            />
            <AttachmentUploader
              :parent="{ kind: 'task', id: task.id }"
              @uploaded="onAttachmentUploaded"
            />
          </section>

          <section class="task-section" :aria-label="t('taskDetail.repliesAria')">
            <h2>
              {{
                replies.length > 0
                  ? t('taskDetail.repliesCount', { count: replies.length })
                  : t('taskDetail.replies')
              }}
            </h2>

            <ReplyList :replies="replies" @updated="onReplyUpdated" @deleted="onReplyDeleted" />

            <ReplyComposer :task-id="task.id" @created="onReplyCreated" />
          </section>
        </main>

        <aside class="task-detail-sidebar">
          <dl class="task-meta">
            <div class="task-meta-row">
              <dt>{{ t('common.status') }}</dt>
              <dd>
                <Select
                  v-if="canEditStatus"
                  :model-value="task.status"
                  :options="statusList"
                  option-label="label"
                  option-value="value"
                  :disabled="statusBusy"
                  :aria-label="t('taskDetail.changeStatusAria')"
                  @change="
                    changeStatus(
                      ($event.originalEvent.target as HTMLSelectElement).value as TaskItemStatus
                    )
                  "
                />
                <StatusBadge v-else :status="task.status" />
              </dd>
            </div>
            <div class="task-meta-row">
              <dt>{{ t('common.priority') }}</dt>
              <dd><PriorityBadge :priority="task.priority" /></dd>
            </div>
            <div class="task-meta-row">
              <dt>{{ t('common.dueDate') }}</dt>
              <dd :class="{ 'task-overdue': isOverdue(task) }">
                {{ formatDate(task.dueDate, ui.locale) }}
              </dd>
            </div>
            <div class="task-meta-row">
              <dt>{{ t('common.author') }}</dt>
              <dd><UserAvatar :user="task.author" :show-name="true" /></dd>
            </div>
            <div class="task-meta-row">
              <dt>{{ t('common.assignee') }}</dt>
              <dd><UserAvatar :user="task.assignee" :show-name="true" /></dd>
            </div>
            <div class="task-meta-row">
              <dt>{{ t('common.created') }}</dt>
              <dd>{{ formatDateTime(task.createdAt, ui.locale) }}</dd>
            </div>
            <div class="task-meta-row">
              <dt>{{ t('common.lastActivity') }}</dt>
              <dd>{{ formatDateTime(task.lastActivityAt, ui.locale) }}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </template>
  </div>
</template>
