import { client } from './client'
import type { Page, TaskDetail, TaskInput, TaskListItem, TaskQuery, TaskItemStatus } from './types'

export interface TaskListParams extends Partial<TaskQuery> {
  forumId?: string
}

function toSearchParams(query: TaskListParams): URLSearchParams {
  const params = new URLSearchParams()

  query.status?.forEach((value) => params.append('status', value))
  query.priority?.forEach((value) => params.append('priority', value))

  if (query.assigneeId) params.set('assigneeId', query.assigneeId)
  if (query.authorId) params.set('authorId', query.authorId)
  if (query.tag) params.set('tag', query.tag)
  if (query.q) params.set('q', query.q)
  if (query.dueBefore) params.set('dueBefore', query.dueBefore)
  if (query.dueAfter) params.set('dueAfter', query.dueAfter)
  if (query.overdue) params.set('overdue', 'true')
  if (query.page && query.page > 1) params.set('page', String(query.page))
  if (query.pageSize && query.pageSize !== 25) params.set('pageSize', String(query.pageSize))
  if (query.sort && query.sort !== 'activity') params.set('sort', query.sort)

  return params
}

export async function list(query: TaskListParams = {}): Promise<Page<TaskListItem>> {
  const { forumId, ...rest } = query
  const path = forumId ? `/forums/${encodeURIComponent(forumId)}/tasks` : '/tasks'

  const response = await client.get<Page<TaskListItem>>(path, {
    params: toSearchParams(rest),
  })

  return response.data
}

export async function getById(id: string): Promise<TaskDetail> {
  const response = await client.get<TaskDetail>(`/tasks/${encodeURIComponent(id)}`)

  return response.data
}

export async function create(input: TaskInput): Promise<TaskDetail> {
  const response = await client.post<TaskDetail>('/tasks', input)

  return response.data
}

export async function update(id: string, input: TaskInput): Promise<TaskDetail> {
  const response = await client.put<TaskDetail>(`/tasks/${encodeURIComponent(id)}`, input)

  return response.data
}

export async function updateStatus(id: string, status: TaskItemStatus): Promise<TaskDetail> {
  const response = await client.patch<TaskDetail>(`/tasks/${encodeURIComponent(id)}/status`, {
    status,
  })

  return response.data
}

export async function remove(id: string): Promise<void> {
  await client.delete(`/tasks/${encodeURIComponent(id)}`)
}
