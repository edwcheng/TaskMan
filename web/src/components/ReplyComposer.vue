<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Message from 'primevue/message'
import * as replyApi from '../api/replies'
import type { Reply } from '../api/types'
import { problemMessage } from '../api/client'
import { useToasts } from '../composables/toasts'
import MarkdownEditor from './MarkdownEditor.vue'

const props = defineProps<{ taskId: string }>()
const emit = defineEmits<{ created: [reply: Reply] }>()

const toasts = useToasts()
const { t } = useI18n()
const body = ref('')
const busy = ref(false)
const error = ref<string | null>(null)

async function submit(): Promise<void> {
  const text = body.value.trim()

  if (!text || busy.value) return

  busy.value = true
  error.value = null

  try {
    const reply = await replyApi.create(props.taskId, text)
    body.value = ''
    emit('created', reply)
  } catch (err) {
    error.value = problemMessage(err, t('replies.postError'))
    toasts.error(error.value)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="reply-composer" @submit.prevent="submit">
    <MarkdownEditor v-model="body" />
    <Message v-if="error" severity="error" :show-icon="false">{{ error }}</Message>
    <div class="reply-composer-actions">
      <Button type="submit" :label="t('replies.postReply')" icon="pi pi-send" :loading="busy" />
    </div>
  </form>
</template>
