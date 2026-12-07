import { client } from './client'
import type { Page, Reply } from './types'

export async function list(taskId: string, page = 1, pageSize = 50): Promise<Page<Reply>> {
  const response = await client.get<Page<Reply>>(`/tasks/${encodeURIComponent(taskId)}/replies`, {
    params: { page, pageSize },
  })

  return response.data
}

export async function create(taskId: string, body: string): Promise<Reply> {
  const response = await client.post<Reply>(`/tasks/${encodeURIComponent(taskId)}/replies`, {
    body,
  })

  return response.data
}

export async function update(replyId: string, body: string): Promise<Reply> {
  const response = await client.put<Reply>(`/replies/${encodeURIComponent(replyId)}`, { body })

  return response.data
}

export async function remove(replyId: string): Promise<void> {
  await client.delete(`/replies/${encodeURIComponent(replyId)}`)
}
