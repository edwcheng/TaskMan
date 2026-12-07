<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import EmptyState from '../components/EmptyState.vue'

defineProps<{
  title: string
  note?: string
}>()

const { t } = useI18n()
</script>

<template>
  <EmptyState :title="title" :message="note ?? t('placeholders.comingSoon')" />
</template>
