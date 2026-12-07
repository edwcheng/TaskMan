import { client } from './client'
import type { Forum } from './types'

export async function list(includeArchived = true): Promise<Forum[]> {
  const response = await client.get<Forum[]>('/forums', {
    params: { includeArchived },
  })

  return response.data
}

export async function getByIdOrSlug(idOrSlug: string): Promise<Forum> {
  const response = await client.get<Forum>(`/forums/${encodeURIComponent(idOrSlug)}`)

  return response.data
}

// The forum form sends the full record; an empty slug lets the API derive one
// from the name (create) or keep/regenerate it (update).
export interface ForumInput {
  name: string
  slug: string | null
  description: string | null
  sortOrder: number
  isArchived: boolean
}

export async function create(input: ForumInput): Promise<Forum> {
  const response = await client.post<Forum>('/forums', input)

  return response.data
}

export async function update(id: string, input: ForumInput): Promise<Forum> {
  const response = await client.put<Forum>(`/forums/${encodeURIComponent(id)}`, input)

  return response.data
}

// Only forums without tasks can be deleted; the API answers 409 otherwise.
export async function remove(id: string): Promise<void> {
  await client.delete(`/forums/${encodeURIComponent(id)}`)
}
