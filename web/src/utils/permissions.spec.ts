import { describe, expect, it } from 'vitest'
import type { Attachment, Reply, TaskDetail, User } from '../api/types'
import {
  canChangeStatus,
  canDeleteAttachment,
  canEditReply,
  canEditTask,
  isTaskAuthor,
} from './permissions'

const author: User = {
  id: 'user-author',
  userName: 'author',
  displayName: 'Author',
  role: 'User',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
  preferences: null,
}

const assignee: User = {
  id: 'user-assignee',
  userName: 'assignee',
  displayName: 'Assignee',
  role: 'User',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
  preferences: null,
}

const other: User = {
  id: 'user-other',
  userName: 'other',
  displayName: 'Other',
  role: 'User',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
  preferences: null,
}

const admin: User = {
  id: 'user-admin',
  userName: 'admin',
  displayName: 'Admin',
  role: 'Admin',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  lastLoginAt: null,
  preferences: null,
}

const task: TaskDetail = {
  id: 'task-1',
  number: 42,
  title: 'Task',
  body: 'Body',
  status: 'Open',
  priority: 'Normal',
  tag: null,
  dueDate: null,
  forum: { id: 'forum-1', name: 'Forum', slug: 'forum', isArchived: false },
  author: { id: author.id, userName: author.userName, displayName: author.displayName },
  assignee: { id: assignee.id, userName: assignee.userName, displayName: assignee.displayName },
  createdAt: '2026-01-01T00:00:00Z',
  lastActivityAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  replyCount: 0,
  attachmentCount: 0,
  attachments: [],
}

const attachment: Attachment = {
  id: 'att-1',
  fileName: 'file.txt',
  contentType: 'text/plain',
  sizeBytes: 10,
  uploadedBy: {
    id: other.id,
    userName: other.userName,
    displayName: other.displayName,
  },
  createdAt: '2026-01-01T00:00:00Z',
}

const reply: Reply = {
  id: 'reply-1',
  body: 'Reply',
  author: { id: author.id, userName: author.userName, displayName: author.displayName },
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  attachments: [],
}

describe('task permissions', () => {
  it('identifies the author', () => {
    expect(isTaskAuthor(task, author)).toBe(true)
    expect(isTaskAuthor(task, other)).toBe(false)
    expect(isTaskAuthor(task, null)).toBe(false)
  })

  it('allows the author and admins to edit, denies others', () => {
    expect(canEditTask(task, author)).toBe(true)
    expect(canEditTask(task, admin)).toBe(true)
    expect(canEditTask(task, assignee)).toBe(false)
    expect(canEditTask(task, other)).toBe(false)
    expect(canEditTask(task, null)).toBe(false)
  })

  it('allows author, assignee, and admins to change status only', () => {
    expect(canChangeStatus(task, author)).toBe(true)
    expect(canChangeStatus(task, assignee)).toBe(true)
    expect(canChangeStatus(task, admin)).toBe(true)
    expect(canChangeStatus(task, other)).toBe(false)
  })
})

describe('reply permissions', () => {
  it('allows the reply author and admins, denies others', () => {
    expect(canEditReply(reply, author)).toBe(true)
    expect(canEditReply(reply, admin)).toBe(true)
    expect(canEditReply(reply, other)).toBe(false)
    expect(canEditReply(reply, null)).toBe(false)
  })
})

describe('attachment permissions', () => {
  it('allows the uploader, the parent author, and admins', () => {
    expect(canDeleteAttachment(attachment, task.author.id, other)).toBe(true)
    expect(canDeleteAttachment(attachment, task.author.id, author)).toBe(true)
    expect(canDeleteAttachment(attachment, task.author.id, admin)).toBe(true)
    expect(canDeleteAttachment(attachment, task.author.id, assignee)).toBe(false)
    expect(canDeleteAttachment(attachment, task.author.id, null)).toBe(false)
  })
})
