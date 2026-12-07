<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import EmptyState from '../components/EmptyState.vue'

const router = useRouter()
const { t } = useI18n()
</script>

<template>
  <EmptyState :title="t('notFound.title')" :message="t('notFound.message')">
    <template #icon>
      <i class="pi pi-exclamation-triangle" />
    </template>
    <Button
      :label="t('common.backToTasks')"
      icon="pi pi-arrow-left"
      @click="router.push('/tasks')"
    />
  </EmptyState>
</template>
