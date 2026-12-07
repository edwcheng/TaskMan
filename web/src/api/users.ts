import { client } from './client'
import type { UserSummary } from './types'

export async function assignable(): Promise<UserSummary[]> {
  const response = await client.get<UserSummary[]>('/users/assignable')

  return response.data
}
