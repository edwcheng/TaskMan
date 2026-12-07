import type { ComposerTranslation } from 'vue-i18n'
import type { TaskItemStatus, TaskPriority } from '../api/types'
import type { Locale } from '../i18n'

export const TASK_STATUSES: readonly TaskItemStatus[] = [
  'Open',
  'InProgress',
  'Completed',
  'Closed',
  'OnHold',
]

export const TASK_PRIORITIES: readonly TaskPriority[] = ['Low', 'Normal', 'High', 'Urgent']

// Locale-aware label lookup; the value itself stays the API enum so filters
// and query strings never carry translated text.
export type Translate = ComposerTranslation

export function statusLabel(t: Translate, status: TaskItemStatus): string {
  return t(`status.${status}`)
}

export function statusOptions(t: Translate): { label: string; value: TaskItemStatus }[] {
  return TASK_STATUSES.map((status) => ({ label: statusLabel(t, status), value: status }))
}

export function priorityOptions(t: Translate): { label: string; value: TaskPriority }[] {
  return TASK_PRIORITIES.map((priority) => ({ label: t(`priority.${priority}`), value: priority }))
}

// PLAN.md section 12: Open blue, In Progress amber, Completed green,
// Closed gray, On Hold purple; Low gray, Normal blue, High orange, Urgent red.
export const STATUS_SEVERITIES: Record<TaskItemStatus, string> = {
  Open: 'info',
  InProgress: 'warn',
  Completed: 'success',
  Closed: 'secondary',
  OnHold: 'contrast',
}

export const PRIORITY_SEVERITIES: Record<TaskPriority, string> = {
  Low: 'secondary',
  Normal: 'info',
  High: 'warn',
  Urgent: 'danger',
}

// Intl date formatting follows the selected UI language.
const DATE_LOCALES: Record<Locale, string> = {
  en: 'en',
  'zh-TW': 'zh-Hant',
  'zh-CN': 'zh-Hans',
}

export function formatDate(iso: string | null, locale: Locale = 'en'): string {
  if (!iso) return '—'

  return new Intl.DateTimeFormat(DATE_LOCALES[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso))
}

export function formatDateTime(iso: string, locale: Locale = 'en'): string {
  return new Intl.DateTimeFormat(DATE_LOCALES[locale], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function formatBytes(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`

  const units = ['KB', 'MB', 'GB']
  let value = sizeBytes
  let unitIndex = -1

  do {
    value /= 1024
    unitIndex += 1
  } while (value >= 1024 && unitIndex < units.length - 1)

  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`
}

// Mirrors the server's overdue rule: due before today (server-local date) and
// not completed/closed.
export function isOverdue(task: { dueDate: string | null; status: TaskItemStatus }): boolean {
  if (!task.dueDate || task.status === 'Completed' || task.status === 'Closed') {
    return false
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return new Date(`${task.dueDate}T00:00:00`) < today
}
