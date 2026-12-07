<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Tag from 'primevue/tag'
import type { TaskPriority } from '../api/types'
import { PRIORITY_SEVERITIES } from '../utils/taskMeta'

defineProps<{ priority: TaskPriority }>()

const { t } = useI18n()
</script>

<template>
  <Tag :value="t(`priority.${priority}`)" :severity="PRIORITY_SEVERITIES[priority]" rounded />
</template>
