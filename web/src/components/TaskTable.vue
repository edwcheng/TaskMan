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
  <div class="task-table-wrap">
    <table class="task-table">
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">{{ t('taskTable.task') }}</th>
          <th scope="col">{{ t('taskTable.forum') }}</th>
          <th scope="col">{{ t('taskTable.status') }}</th>
          <th scope="col">{{ t('taskTable.priority') }}</th>
          <th scope="col">{{ t('taskTable.assignee') }}</th>
          <th scope="col">{{ t('taskTable.due') }}</th>
          <th scope="col">{{ t('taskTable.replies') }}</th>
          <th scope="col">{{ t('taskTable.files') }}</th>
          <th scope="col">{{ t('taskTable.activity') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="task in tasks" :key="task.id">
          <td class="task-number">T-{{ task.number }}</td>
          <td>
            <router-link class="task-title" :to="`/tasks/${task.id}`">{{ task.title }}</router-link>
            <span v-if="task.tag" class="task-tag">{{ task.tag }}</span>
          </td>
          <td>
            <router-link :to="`/forums/${task.forum.slug}`">
              {{ task.forum.name }}
              <span v-if="task.forum.isArchived" class="task-archived">{{
                t('common.archived')
              }}</span>
            </router-link>
          </td>
          <td><StatusBadge :status="task.status" /></td>
          <td><PriorityBadge :priority="task.priority" /></td>
          <td>
            <UserAvatar :user="task.assignee" />
          </td>
          <td :class="{ 'task-overdue': isOverdue(task) }">
            {{ formatDate(task.dueDate, ui.locale) }}
          </td>
          <td class="task-count">{{ task.replyCount }}</td>
          <td class="task-count">{{ task.attachmentCount }}</td>
          <td class="task-activity">{{ formatDateTime(task.lastActivityAt, ui.locale) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
