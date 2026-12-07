import { client } from './client'
import type { User, UserPreferences } from './types'

export interface LoginPayload {
  userName: string
  password: string
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}

export async function me(): Promise<User> {
  const response = await client.get<User>('/auth/me')

  return response.data
}

export async function login(payload: LoginPayload): Promise<User> {
  const response = await client.post<User>('/auth/login', payload)

  return response.data
}

export async function logout(): Promise<void> {
  await client.post('/auth/logout')
}

export async function changePassword(payload: ChangePasswordPayload): Promise<void> {
  await client.post('/auth/change-password', payload)
}

// Saves the signed-in user's language and color scheme (PLAN.md Phase 7);
// the server validates both values and returns the updated profile.
export async function updatePreferences(payload: UserPreferences): Promise<User> {
  const response = await client.put<User>('/auth/me/preferences', payload)

  return response.data
}
