<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Avatar from 'primevue/avatar'
import type { UserSummary } from '../api/types'

const props = withDefaults(
  defineProps<{
    user: UserSummary | null
    size?: 'normal' | 'large' | 'xlarge'
    showName?: boolean
  }>(),
  { size: 'normal', showName: false }
)

const { t } = useI18n()

const initials = computed(() => {
  const name = props.user?.displayName ?? props.user?.userName ?? '?'

  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
})
</script>

<template>
  <span class="user-avatar" :title="user?.displayName ?? user?.userName ?? t('common.unassigned')">
    <Avatar :label="user ? initials : '—'" shape="circle" :size="size" />
    <span v-if="showName" class="user-avatar-name">
      {{ user?.displayName ?? t('common.unassigned') }}
    </span>
  </span>
</template>
