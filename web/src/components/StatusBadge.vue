<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Tag from 'primevue/tag'
import type { TaskItemStatus } from '../api/types'
import { statusLabel, STATUS_SEVERITIES } from '../utils/taskMeta'

defineProps<{ status: TaskItemStatus }>()

const { t } = useI18n()
</script>

<template>
  <Tag :value="statusLabel(t, status)" :severity="STATUS_SEVERITIES[status]" rounded />
</template>
