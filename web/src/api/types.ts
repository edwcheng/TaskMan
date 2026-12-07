// Wire types mirror the API's System.Text.Json output: camelCase properties,
// enums serialized as PascalCase strings (see JsonStringEnumConverter in
// TaskMan.Api/Program.cs).

import type { Locale } from '../i18n'
import type { ColorSchemeId } from '../theme'

export type TaskItemStatus = 'Open' | 'InProgress' | 'Completed' | 'Closed' | 'OnHold'

export type TaskPriority = 'Low' | 'Normal' | 'High' | 'Urgent'

export type UserRole = 'User' | 'Admin'

// Per-user display preferences (PLAN.md Phase 7); null until the user has
// saved them, in which case the web app keeps its localStorage defaults.
export interface UserPreferences {
  locale: Locale
  colorScheme: ColorSchemeId
}

export interface User {
  id: string
  userName: string
  displayName: string
  role: UserRole
  isActive: boolean
  createdAt: string
  lastLoginAt: string | null
  preferences: UserPreferences | null
}

export interface UserSummary {
  id: string
  userName: string
  displayName: string
}

export interface Forum {
  id: string
  name: string
  slug: string
  description: string | null
  sortOrder: number
  isArchived: boolean
  createdAt: string
  taskCount: number
  openTaskCount: number
  lastActivityAt: string | null
}

export interface ForumSummary {
  id: string
  name: string
  slug: string
  isArchived: boolean
}

export interface Attachment {
  id: string
  fileName: string
  contentType: string
  sizeBytes: number
  uploadedBy: UserSummary
  createdAt: string
}

export type TaskSort = 'activity' | 'created' | 'due' | 'priority'

export interface TaskListItem {
  id: string
  number: number
  title: string
  status: TaskItemStatus
  priority: TaskPriority
  tag: string | null
  dueDate: string | null
  forum: ForumSummary
  author: UserSummary
  assignee: UserSummary | null
  createdAt: string
  lastActivityAt: string
  replyCount: number
  attachmentCount: number
}

export interface TaskDetail extends TaskListItem {
  body: string
  updatedAt: string
  attachments: Attachment[]
}

export interface Reply {
  id: string
  body: string
  author: UserSummary
  createdAt: string
  updatedAt: string
  attachments: Attachment[]
}

// The task form sends the full record on create and update; nullable fields
// are sent as null to clear them (the API replaces the whole task on PUT).
export interface TaskInput {
  forumId: string
  title: string
  body: string
  status: TaskItemStatus
  priority: TaskPriority
  tag: string | null
  dueDate: string | null
  assigneeId: string | null
}

// Task list filters; repeated status/priority values become repeated query
// parameters. assigneeId accepts the literal 'me' (see PLAN.md section 11).
export interface TaskQuery {
  status: TaskItemStatus[]
  priority: TaskPriority[]
  assigneeId: string | null
  authorId: string | null
  tag: string
  q: string
  dueBefore: string | null
  dueAfter: string | null
  overdue: boolean
  page: number
  pageSize: number
  sort: TaskSort
}

export interface Page<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  errors?: Record<string, string[]>
}
