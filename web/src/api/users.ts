import { client } from './client'
import type { Page, User, UserRole, UserSummary } from './types'

export async function assignable(): Promise<UserSummary[]> {
  const response = await client.get<UserSummary[]>('/users/assignable')

  return response.data
}

export interface UserListParams {
  q?: string
  role?: UserRole
  isActive?: boolean
  page?: number
  pageSize?: number
}

export async function list(params: UserListParams = {}): Promise<Page<User>> {
  const response = await client.get<Page<User>>('/users', { params })

  return response.data
}

export interface CreateUserInput {
  userName: string
  displayName: string
  password: string
  role: UserRole
}

export async function create(input: CreateUserInput): Promise<User> {
  const response = await client.post<User>('/users', input)

  return response.data
}

export interface UpdateUserInput {
  displayName: string
  role: UserRole
  isActive: boolean
}

export async function update(id: string, input: UpdateUserInput): Promise<User> {
  const response = await client.put<User>(`/users/${encodeURIComponent(id)}`, input)

  return response.data
}

export async function deactivate(id: string): Promise<void> {
  await client.delete(`/users/${encodeURIComponent(id)}`)
}

export async function resetPassword(id: string, newPassword: string): Promise<void> {
  await client.post(`/users/${encodeURIComponent(id)}/reset-password`, { newPassword })
}
