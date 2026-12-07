<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import DatePicker from 'primevue/datepicker'
import InputText from 'primevue/inputtext'
import MultiSelect from 'primevue/multiselect'
import Select from 'primevue/select'
import type { TaskItemStatus, TaskPriority, TaskQuery, TaskSort, UserSummary } from '../api/types'
import { priorityOptions, statusOptions } from '../utils/taskMeta'
import { defaultTaskQuery } from '../utils/taskQuery'

const props = defineProps<{
  modelValue: TaskQuery
  assignees: UserSummary[]
}>()
const emit = defineEmits<{ apply: [query: TaskQuery] }>()

const { t } = useI18n()

interface FilterDraft {
  status: TaskItemStatus[]
  priority: TaskPriority[]
  assigneeId: string
  tag: string
  dueBefore: Date | null
  dueAfter: Date | null
  overdue: boolean
  sort: TaskSort
}

const SORT_VALUES: readonly TaskSort[] = ['activity', 'created', 'due', 'priority']

const sortOptions = computed(() =>
  SORT_VALUES.map((value) => ({ label: t(`sortOptions.${value}`), value }))
)

const statusOptionsList = computed(() => statusOptions(t))
const priorityOptionsList = computed(() => priorityOptions(t))

function toDraft(query: TaskQuery): FilterDraft {
  return {
    status: [...query.status],
    priority: [...query.priority],
    assigneeId: query.assigneeId ?? '',
    tag: query.tag,
    dueBefore: query.dueBefore ? new Date(`${query.dueBefore}T00:00:00`) : null,
    dueAfter: query.dueAfter ? new Date(`${query.dueAfter}T00:00:00`) : null,
    overdue: query.overdue,
    sort: query.sort,
  }
}

const draft = reactive<FilterDraft>(toDraft(props.modelValue))

// Re-sync the draft whenever the URL changes (back/forward navigation, clears).
watch(
  () => props.modelValue,
  (query) => Object.assign(draft, toDraft(query)),
  { deep: true }
)

const assigneeOptions = computed(() => [
  { label: t('taskFilters.anyone'), value: '' },
  { label: t('taskFilters.me'), value: 'me' },
  ...props.assignees.map((user) => ({ label: user.displayName, value: user.id })),
])

function toDateInput(value: Date | null): string | null {
  if (!value) return null

  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function apply(): void {
  emit('apply', {
    ...defaultTaskQuery(),
    status: draft.status,
    priority: draft.priority,
    assigneeId: draft.assigneeId === '' ? null : draft.assigneeId,
    tag: draft.tag.trim(),
    dueBefore: toDateInput(draft.dueBefore),
    dueAfter: toDateInput(draft.dueAfter),
    overdue: draft.overdue,
    page: 1,
    pageSize: props.modelValue.pageSize,
    sort: draft.sort,
  })
}

function clear(): void {
  emit('apply', { ...defaultTaskQuery(), pageSize: props.modelValue.pageSize })
}
</script>

<template>
  <form class="task-filters" @submit.prevent="apply()">
    <div class="task-filter-field">
      <label for="filter-status">{{ t('taskFilters.status') }}</label>
      <MultiSelect
        id="filter-status"
        v-model="draft.status"
        :options="statusOptionsList"
        option-label="label"
        option-value="value"
        :placeholder="t('taskFilters.anyStatus')"
        display="chip"
        :max-selected-labels="2"
      />
    </div>

    <div class="task-filter-field">
      <label for="filter-priority">{{ t('taskFilters.priority') }}</label>
      <MultiSelect
        id="filter-priority"
        v-model="draft.priority"
        :options="priorityOptionsList"
        option-label="label"
        option-value="value"
        :placeholder="t('taskFilters.anyPriority')"
        display="chip"
      />
    </div>

    <div class="task-filter-field">
      <label for="filter-assignee">{{ t('taskFilters.assignee') }}</label>
      <Select
        id="filter-assignee"
        v-model="draft.assigneeId"
        :options="assigneeOptions"
        option-label="label"
        option-value="value"
      />
    </div>

    <div class="task-filter-field">
      <label for="filter-tag">{{ t('taskFilters.tag') }}</label>
      <InputText id="filter-tag" v-model="draft.tag" :placeholder="t('taskFilters.anyTag')" />
    </div>

    <div class="task-filter-field">
      <label for="filter-due-before">{{ t('taskFilters.dueBefore') }}</label>
      <DatePicker
        id="filter-due-before"
        v-model="draft.dueBefore"
        date-format="yy-mm-dd"
        :show-button-bar="false"
      />
    </div>

    <div class="task-filter-field">
      <label for="filter-due-after">{{ t('taskFilters.dueAfter') }}</label>
      <DatePicker
        id="filter-due-after"
        v-model="draft.dueAfter"
        date-format="yy-mm-dd"
        :show-button-bar="false"
      />
    </div>

    <div class="task-filter-field task-filter-overdue">
      <Checkbox v-model="draft.overdue" binary input-id="filter-overdue" />
      <label for="filter-overdue">{{ t('taskFilters.overdueOnly') }}</label>
    </div>

    <div class="task-filter-field">
      <label for="filter-sort">{{ t('taskFilters.sort') }}</label>
      <Select
        id="filter-sort"
        v-model="draft.sort"
        :options="sortOptions"
        option-label="label"
        option-value="value"
      />
    </div>

    <div class="task-filter-actions">
      <Button type="submit" :label="t('common.apply')" icon="pi pi-filter" size="small" />
      <Button
        type="button"
        :label="t('common.clear')"
        severity="secondary"
        text
        size="small"
        @click="clear()"
      />
    </div>
  </form>
</template>
