import { client } from './client'
import type { Attachment } from './types'

export type AttachmentParent = { kind: 'task'; id: string } | { kind: 'reply'; id: string }

function parentPath(parent: AttachmentParent): string {
  return parent.kind === 'task'
    ? `/tasks/${encodeURIComponent(parent.id)}/attachments`
    : `/replies/${encodeURIComponent(parent.id)}/attachments`
}

export async function upload(parent: AttachmentParent, file: File): Promise<Attachment> {
  const form = new FormData()

  form.append('file', file)

  const response = await client.post<Attachment>(parentPath(parent), form)

  return response.data
}

export async function remove(id: string): Promise<void> {
  await client.delete(`/attachments/${encodeURIComponent(id)}`)
}

// Plain URLs work because the session cookie authorizes downloads (PLAN.md
// section 5). Inline rendering is restricted server-side to raster images.
export function downloadUrl(id: string): string {
  return `/api/attachments/${encodeURIComponent(id)}`
}

export function inlineUrl(id: string): string {
  return `/api/attachments/${encodeURIComponent(id)}?inline=1`
}
