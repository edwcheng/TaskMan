import type { Attachment, Reply, TaskListItem, TaskDetail, User } from '../api/types'

// UI-side mirrors of the server permission matrix (PLAN.md section 10).
// The API remains the authority; these getters only hide unavailable actions.

function isAdmin(user: User | null): boolean {
  return user?.role === 'Admin'
}

export function isTaskAuthor(task: TaskListItem | TaskDetail, user: User | null): boolean {
  return user !== null && task.author.id === user.id
}

export function isTaskAssignee(task: TaskListItem | TaskDetail, user: User | null): boolean {
  return user !== null && task.assignee?.id === user.id
}

// Author or admin may edit every task field and delete the task.
export function canEditTask(task: TaskListItem | TaskDetail, user: User | null): boolean {
  return isAdmin(user) || isTaskAuthor(task, user)
}

// Author, assignee, or admin may change status only.
export function canChangeStatus(task: TaskListItem | TaskDetail, user: User | null): boolean {
  return canEditTask(task, user) || isTaskAssignee(task, user)
}

export function canEditReply(reply: Reply, user: User | null): boolean {
  return isAdmin(user) || reply.author.id === user?.id
}

// Uploader, the parent task/reply author, or admin may delete an attachment.
export function canDeleteAttachment(
  attachment: Attachment,
  parentAuthorId: string,
  user: User | null
): boolean {
  return isAdmin(user) || attachment.uploadedBy.id === user?.id || parentAuthorId === user?.id
}
