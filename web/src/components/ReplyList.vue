<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'primevue/useconfirm'
import Button from 'primevue/button'
import * as replyApi from '../api/replies'
import type { Attachment, Reply } from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'
import { canEditReply } from '../utils/permissions'
import { formatDateTime } from '../utils/taskMeta'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'
import AttachmentList from './AttachmentList.vue'
import AttachmentUploader from './AttachmentUploader.vue'
import MarkdownEditor from './MarkdownEditor.vue'
import MarkdownPreview from './MarkdownPreview.vue'
import UserAvatar from './UserAvatar.vue'

defineProps<{ replies: Reply[] }>()
const emit = defineEmits<{ updated: [reply: Reply]; deleted: [id: string] }>()

const auth = useAuthStore()
const toasts = useToasts()
const confirmation = useConfirm()
const { t } = useI18n()
const ui = useUiStore()

const editingId = ref<string | null>(null)
const editBody = ref('')
const busyId = ref<string | null>(null)

function startEdit(reply: Reply): void {
  editingId.value = reply.id
  editBody.value = reply.body
}

function cancelEdit(): void {
  editingId.value = null
  editBody.value = ''
}

async function saveEdit(reply: Reply): Promise<void> {
  const text = editBody.value.trim()

  if (!text) return

  busyId.value = reply.id

  try {
    const updated = await replyApi.update(reply.id, text)
    toasts.success(t('replies.updatedToast'))
    cancelEdit()
    emit('updated', updated)
  } catch (error) {
    toasts.error(problemMessage(error, t('replies.updateError')))
  } finally {
    busyId.value = null
  }
}

function requestDelete(reply: Reply): void {
  confirmation.require({
    message: t('replies.deleteConfirm'),
    rejectProps: { label: t('common.cancel'), severity: 'secondary', text: true },
    acceptProps: { label: t('common.delete'), severity: 'danger' },
    accept: async () => {
      busyId.value = reply.id

      try {
        await replyApi.remove(reply.id)
        toasts.success(t('replies.deleteSuccess'))
        emit('deleted', reply.id)
      } catch (error) {
        toasts.error(problemMessage(error, t('replies.deleteError')))
      } finally {
        busyId.value = null
      }
    },
  })
}

function isEdited(reply: Reply): boolean {
  return reply.updatedAt !== reply.createdAt
}

function onAttachmentDeleted(reply: Reply, attachmentId: string): void {
  emit('updated', {
    ...reply,
    attachments: reply.attachments.filter((attachment) => attachment.id !== attachmentId),
  })
}

function onAttachmentUploaded(reply: Reply, attachment: Attachment): void {
  emit('updated', { ...reply, attachments: [...reply.attachments, attachment] })
}
</script>

<template>
  <ul class="reply-list">
    <li v-for="reply in replies" :key="reply.id" class="reply-item">
      <header class="reply-header">
        <UserAvatar :user="reply.author" />
        <div class="reply-header-text">
          <strong>{{ reply.author.displayName }}</strong>
          <span class="reply-time">
            {{ formatDateTime(reply.createdAt, ui.locale) }}
            <template v-if="isEdited(reply)">
              ·
              {{ t('replies.editedPrefix', { date: formatDateTime(reply.updatedAt, ui.locale) }) }}
            </template>
          </span>
        </div>

        <div v-if="canEditReply(reply, auth.user)" class="reply-actions">
          <Button
            icon="pi pi-pencil"
            severity="secondary"
            text
            rounded
            :aria-label="t('replies.editAria')"
            @click="startEdit(reply)"
          />
          <Button
            icon="pi pi-trash"
            severity="danger"
            text
            rounded
            :loading="busyId === reply.id"
            :aria-label="t('replies.deleteAria')"
            @click="requestDelete(reply)"
          />
        </div>
      </header>

      <MarkdownEditor v-if="editingId === reply.id" v-model="editBody" />
      <MarkdownPreview v-else :source="reply.body" />

      <div v-if="editingId === reply.id" class="reply-edit-actions">
        <Button
          :label="t('common.save')"
          size="small"
          :loading="busyId === reply.id"
          @click="saveEdit(reply)"
        />
        <Button
          :label="t('common.cancel')"
          size="small"
          severity="secondary"
          text
          @click="cancelEdit()"
        />
      </div>

      <footer class="reply-footer">
        <AttachmentList
          :attachments="reply.attachments"
          :parent-author-id="reply.author.id"
          @deleted="(id) => onAttachmentDeleted(reply, id)"
        />
        <AttachmentUploader
          :parent="{ kind: 'reply', id: reply.id }"
          @uploaded="(attachment) => onAttachmentUploaded(reply, attachment)"
        />
      </footer>
    </li>
  </ul>
</template>
