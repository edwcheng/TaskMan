<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useConfirm } from 'primevue/useconfirm'
import Button from 'primevue/button'
import * as attachmentApi from '../api/attachments'
import type { Attachment } from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'
import { canDeleteAttachment } from '../utils/permissions'
import { formatBytes, formatDateTime } from '../utils/taskMeta'
import { useAuthStore } from '../stores/auth'
import { useUiStore } from '../stores/ui'

const props = defineProps<{
  attachments: Attachment[]
  parentAuthorId: string
}>()
const emit = defineEmits<{ deleted: [id: string] }>()

const auth = useAuthStore()
const toasts = useToasts()
const confirmation = useConfirm()
const { t } = useI18n()
const ui = useUiStore()
const busyId = ref<string | null>(null)

function requestDelete(attachment: Attachment): void {
  confirmation.require({
    message: t('attachments.deleteConfirm', { name: attachment.fileName }),
    rejectProps: { label: t('common.cancel'), severity: 'secondary', text: true },
    acceptProps: { label: t('common.delete'), severity: 'danger' },
    accept: async () => {
      busyId.value = attachment.id

      try {
        await attachmentApi.remove(attachment.id)
        toasts.success(t('attachments.deletedToast'))
        emit('deleted', attachment.id)
      } catch (error) {
        toasts.error(problemMessage(error, t('attachments.deleteFailed')))
      } finally {
        busyId.value = null
      }
    },
  })
}
</script>

<template>
  <ul class="attachment-list">
    <li v-for="attachment in attachments" :key="attachment.id" class="attachment-row">
      <a
        class="attachment-name"
        :href="attachmentApi.downloadUrl(attachment.id)"
        :title="t('attachments.downloadTitle', { name: attachment.fileName })"
      >
        <i class="pi pi-paperclip" aria-hidden="true" />
        {{ attachment.fileName }}
      </a>

      <span class="attachment-meta">
        {{ formatBytes(attachment.sizeBytes) }} · {{ attachment.uploadedBy.displayName }} ·
        {{ formatDateTime(attachment.createdAt, ui.locale) }}
      </span>

      <Button
        v-if="canDeleteAttachment(attachment, props.parentAuthorId, auth.user)"
        class="attachment-delete"
        icon="pi pi-trash"
        severity="danger"
        text
        rounded
        :loading="busyId === attachment.id"
        :aria-label="t('attachments.deleteAria', { name: attachment.fileName })"
        @click="requestDelete(attachment)"
      />
    </li>
  </ul>
</template>
