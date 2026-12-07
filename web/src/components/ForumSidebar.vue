<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToasts } from '../composables/toasts'
import { useAuthStore } from '../stores/auth'
import { useForumsStore } from '../stores/forums'

defineProps<{ collapsed: boolean }>()

const auth = useAuthStore()
const forums = useForumsStore()
const toasts = useToasts()
const { t } = useI18n()

onMounted(() => {
  forums.load().catch(() => toasts.error(t('taskList.loadError')))
})
</script>

<template>
  <nav class="sidebar" :class="{ collapsed }" :aria-label="t('sidebar.mainNavigation')">
    <ul class="sidebar-list">
      <li>
        <router-link class="sidebar-item" to="/tasks">{{ t('sidebar.allTasks') }}</router-link>
      </li>
      <li>
        <router-link class="sidebar-item" to="/my-tasks">{{ t('sidebar.myTasks') }}</router-link>
      </li>

      <li class="sidebar-heading">{{ t('sidebar.forums') }}</li>
      <li v-for="forum in forums.forums" :key="forum.id">
        <router-link class="sidebar-item" :to="`/forums/${forum.slug}`">
          {{ forum.name }}
          <span v-if="forum.isArchived" class="sidebar-flag">{{ t('common.archived') }}</span>
        </router-link>
      </li>

      <template v-if="auth.isAdmin">
        <li class="sidebar-heading">{{ t('sidebar.admin') }}</li>
        <li>
          <router-link class="sidebar-item" to="/admin/users">{{ t('sidebar.users') }}</router-link>
        </li>
        <li>
          <router-link class="sidebar-item" to="/admin/forums">
            {{ t('shell.forumManagement') }}
          </router-link>
        </li>
      </template>
    </ul>
  </nav>
</template>
