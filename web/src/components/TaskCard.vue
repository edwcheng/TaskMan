<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { TaskListItem } from '../api/types'
import { formatDate, formatDateTime, isOverdue } from '../utils/taskMeta'
import { useUiStore } from '../stores/ui'
import PriorityBadge from './PriorityBadge.vue'
import StatusBadge from './StatusBadge.vue'
import UserAvatar from './UserAvatar.vue'

defineProps<{ tasks: TaskListItem[] }>()

const { t } = useI18n()
const ui = useUiStore()
</script>

<template>
  <ul class="task-card-list">
    <li v-for="task in tasks" :key="task.id" class="task-card">
      <div class="task-card-head">
        <span class="task-number">T-{{ task.number }}</span>
        <StatusBadge :status="task.status" />
        <PriorityBadge :priority="task.priority" />
      </div>

      <router-link class="task-title" :to="`/tasks/${task.id}`">{{ task.title }}</router-link>

      <div class="task-card-meta">
        <router-link :to="`/forums/${task.forum.slug}`">{{ task.forum.name }}</router-link>
        <UserAvatar :user="task.assignee" />
        <span :class="{ 'task-overdue': isOverdue(task) }">
          {{ t('taskCard.duePrefix', { date: formatDate(task.dueDate, ui.locale) }) }}
        </span>
        <span>
          {{
            t('taskCard.counts', {
              replies: task.replyCount,
              files: task.attachmentCount,
            })
          }}
        </span>
        <span class="task-activity">{{ formatDateTime(task.lastActivityAt, ui.locale) }}</span>
      </div>
    </li>
  </ul>
</template>
