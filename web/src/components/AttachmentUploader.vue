<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import * as attachmentApi from '../api/attachments'
import type { Attachment } from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'

const props = defineProps<{ parent: attachmentApi.AttachmentParent }>()
const emit = defineEmits<{ uploaded: [attachment: Attachment] }>()

const MAX_FILE_BYTES = 25 * 1024 * 1024

const toasts = useToasts()
const { t } = useI18n()
const busy = ref(false)

async function onFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]

  input.value = ''

  if (!file || busy.value) return

  if (file.size > MAX_FILE_BYTES) {
    toasts.error(t('attachments.tooLarge'))
    return
  }

  busy.value = true

  try {
    const attachment = await attachmentApi.upload(props.parent, file)
    toasts.success(t('attachments.uploadedToast', { name: attachment.fileName }))
    emit('uploaded', attachment)
  } catch (error) {
    toasts.error(problemMessage(error, t('attachments.uploadFailed')))
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="attachment-uploader">
    <label class="attachment-upload-label" :class="{ busy }">
      <!-- eslint-disable vue/html-self-closing -- void element stays self-closed -->
      <input
        type="file"
        class="visually-hidden"
        :aria-label="t('attachments.chooseFileAria')"
        :disabled="busy"
        @change="onFileSelected"
      />
      <!-- eslint-enable vue/html-self-closing -->
      <Button
        as="span"
        :label="t('attachments.uploadLabel')"
        icon="pi pi-upload"
        size="small"
        severity="secondary"
        :loading="busy"
      />
    </label>
  </div>
</template>
