<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Paginator from 'primevue/paginator'
import Skeleton from 'primevue/skeleton'
import Tag from 'primevue/tag'
import * as forumApi from '../api/forums'
import * as taskApi from '../api/tasks'
import * as usersApi from '../api/users'
import type { Forum, TaskListItem, TaskQuery, UserSummary } from '../api/types'
import { problemMessage } from '../api/client'
import { parseTaskQuery, taskQueryToRouteQuery } from '../utils/taskQuery'
import EmptyState from '../components/EmptyState.vue'
import TaskCard from '../components/TaskCard.vue'
import TaskFilters from '../components/TaskFilters.vue'
import TaskTable from '../components/TaskTable.vue'

type ListMode = 'all' | 'forum' | 'mine'
type MineTab = 'assigned' | 'authored'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const mode = computed<ListMode>(() => {
  if (route.name === 'my-tasks') return 'mine'
  if (route.params.slug) return 'forum'
  return 'all'
})

const mineTab = computed<MineTab>(() => (route.query.tab === 'authored' ? 'authored' : 'assigned'))

const forum = ref<Forum | null>(null)
const tasks = ref<TaskListItem[]>([])
const totalRecords = ref(0)
const loading = ref(true)
const loadError = ref<string | null>(null)
const assignees = ref<UserSummary[]>([])

const query = computed(() => parseTaskQuery(route.query))

const heading = computed(() => {
  if (mode.value === 'forum') return forum.value?.name ?? t('taskList.forum')
  if (mode.value === 'mine') return t('taskList.myTasks')
  return t('taskList.allTasks')
})

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const current = query.value
    const params: taskApi.TaskListParams = {
      status: current.status,
      priority: current.priority,
      tag: current.tag || undefined,
      q: current.q || undefined,
      dueBefore: current.dueBefore ?? undefined,
      dueAfter: current.dueAfter ?? undefined,
      overdue: current.overdue,
      page: current.page,
      pageSize: current.pageSize,
      sort: current.sort,
    }

    if (mode.value === 'forum') {
      const slug = String(route.params.slug)
      const resolved = forum.value?.slug === slug ? forum.value : await forumApi.getByIdOrSlug(slug)

      forum.value = resolved
      params.forumId = resolved.id
    } else if (mode.value === 'mine') {
      if (mineTab.value === 'assigned') {
        params.assigneeId = 'me'
      } else {
        params.authorId = 'me'
      }
    }

    const page = await taskApi.list(params)

    tasks.value = page.items
    totalRecords.value = page.totalCount
  } catch (error) {
    loadError.value = problemMessage(error, t('taskList.loadError'))
    tasks.value = []
    totalRecords.value = 0
  } finally {
    loading.value = false
  }
}

// URL-driven: every filter, page, and tab change re-fetches from the query.
watch(
  () => route.fullPath,
  () => {
    if (mode.value !== 'forum') {
      forum.value = null
    }

    void load()
  },
  { immediate: true }
)

usersApi
  .assignable()
  .then((users) => {
    assignees.value = users
  })
  .catch(() => {
    // The assignee filter simply stays empty if the lookup fails.
  })

function onApplyFilters(next: TaskQuery): void {
  router.push({ query: taskQueryToRouteQuery(next) })
}

function onPage(event: { page: number }): void {
  // Paginator reports a zero-based page; the URL uses 1-based pages.
  router.push({
    query: taskQueryToRouteQuery({ ...query.value, page: event.page + 1 }),
  })
}

function setMineTab(tab: MineTab): void {
  const routeQuery = taskQueryToRouteQuery(query.value)

  router.push({ query: { ...routeQuery, tab } })
}

function createTask(): void {
  router.push(
    mode.value === 'forum' && forum.value
      ? { path: '/tasks/new', query: { forum: forum.value.id } }
      : { path: '/tasks/new' }
  )
}
</script>

<template>
  <div class="task-list-view">
    <header class="list-header">
      <div>
        <h1>{{ heading }}</h1>
        <p v-if="mode === 'forum' && forum?.description" class="list-description">
          {{ forum.description }}
        </p>
        <Tag
          v-if="mode === 'forum' && forum?.isArchived"
          :value="t('taskList.archivedReadonly')"
          severity="warn"
          rounded
        />
      </div>

      <Button
        v-if="!(mode === 'forum' && forum?.isArchived)"
        :label="t('common.newTask')"
        icon="pi pi-plus"
        @click="createTask()"
      />
    </header>

    <nav v-if="mode === 'mine'" class="mine-tabs" :aria-label="t('taskList.myTasksViewsAria')">
      <button
        type="button"
        class="mine-tab"
        :class="{ active: mineTab === 'assigned' }"
        @click="setMineTab('assigned')"
      >
        {{ t('taskList.assignedToMe') }}
      </button>
      <button
        type="button"
        class="mine-tab"
        :class="{ active: mineTab === 'authored' }"
        @click="setMineTab('authored')"
      >
        {{ t('taskList.authoredByMe') }}
      </button>
    </nav>

    <TaskFilters
      v-if="mode !== 'mine'"
      :model-value="query"
      :assignees="assignees"
      @apply="onApplyFilters"
    />

    <Message v-if="loadError" severity="error" :show-icon="false">{{ loadError }}</Message>

    <div v-if="loading" class="list-loading" aria-busy="true">
      <Skeleton v-for="row in 5" :key="row" height="2.5rem" class="list-skeleton" />
    </div>

    <template v-else-if="tasks.length > 0">
      <TaskTable :tasks="tasks" class="desktop-only" />
      <TaskCard :tasks="tasks" class="mobile-only" />

      <Paginator
        v-if="totalRecords > query.pageSize"
        :first="(query.page - 1) * query.pageSize"
        :total-records="totalRecords"
        :rows="query.pageSize"
        :page-link-size="5"
        @page="onPage"
      />
    </template>

    <EmptyState
      v-else
      :title="t('taskList.emptyTitle')"
      :message="
        mode === 'forum' && forum?.isArchived
          ? t('taskList.emptyForumArchived')
          : t('taskList.emptyHint')
      "
    >
      <Button
        v-if="!(mode === 'forum' && forum?.isArchived)"
        :label="t('common.newTask')"
        icon="pi pi-plus"
        @click="createTask()"
      />
    </EmptyState>
  </div>
</template>
