import { test, expect, type Page } from '@playwright/test'

// Smoke test against the Compose stack (PLAN.md §14): login, create forum and
// task, reply, upload/download an attachment, and change task status. Run it
// with the stack up:
//
//   docker compose up --build
//   E2E_PASSWORD=<seeded admin password> npm --prefix web run e2e
//
// Names carry a run id so repeated runs never collide; the test data stays
// behind (the stack is disposable, and forum deletion is blocked while tasks
// exist, which is itself the expected behaviour).

const USERNAME = process.env.E2E_USERNAME ?? 'admin'
const PASSWORD = process.env.E2E_PASSWORD ?? 'change-this-password'

const runId = `${Date.now()}`
const forumName = `E2E Forum ${runId}`
const taskTitle = `E2E Task ${runId}`
const replyText = `Smoke reply ${runId}`
const attachmentName = `smoke-${runId}.txt`
const attachmentContent = `TaskMan smoke attachment ${runId}\n`

let taskUrl = ''

async function signIn(page: Page): Promise<void> {
  await page.goto('/login')
  await page.fill('#login-username', USERNAME)
  await page.fill('#login-password', PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/tasks$/)
}

test.describe('smoke', () => {
  test.describe.configure({ mode: 'serial' })

  test('signs in as the seeded admin', async ({ page }) => {
    await signIn(page)

    await expect(page).toHaveURL(/\/tasks$/)
    await expect(page.getByRole('heading', { name: 'All tasks' })).toBeVisible()
  })

  test('creates a forum', async ({ page }) => {
    await signIn(page)
    await page.goto('/admin/forums')

    await page.getByRole('button', { name: 'New forum' }).first().click()
    await page.fill('#create-forum-name', forumName)
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()

    await expect(page.getByRole('table').getByText(forumName)).toBeVisible()
  })

  test('creates a task in the forum', async ({ page }) => {
    await signIn(page)
    await page.goto('/tasks/new')

    await page.fill('#task-title', taskTitle)
    await page.locator('#task-forum').click()
    await page.getByRole('option', { name: forumName }).click()
    await page.getByRole('button', { name: 'Create task' }).click()

    await page.waitForURL(/\/tasks\/[0-9a-f-]{36}$/)
    taskUrl = page.url()

    await expect(page.getByRole('heading', { name: taskTitle })).toBeVisible()
  })

  test('posts a reply', async ({ page }) => {
    await signIn(page)
    await page.goto(taskUrl)

    await page.locator('.reply-composer textarea').fill(replyText)
    await page.getByRole('button', { name: 'Post reply' }).click()

    await expect(page.getByText(replyText)).toBeVisible()
  })

  test('uploads and downloads an attachment', async ({ page }) => {
    await signIn(page)
    await page.goto(taskUrl)

    await page
      .getByRole('region', { name: 'Attachments' })
      .locator('input[type="file"]')
      .setInputFiles({
        name: attachmentName,
        mimeType: 'text/plain',
        buffer: Buffer.from(attachmentContent),
      })

    await expect(page.getByRole('listitem').filter({ hasText: attachmentName })).toBeVisible()

    const download = page.waitForEvent('download')
    await page.getByRole('link', { name: attachmentName }).click()

    const file = await download
    expect(file.suggestedFilename()).toBe(attachmentName)

    const stream = await file.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk))

    expect(Buffer.concat(chunks).toString()).toBe(attachmentContent)
  })

  test('changes the task status', async ({ page }) => {
    await signIn(page)
    await page.goto(taskUrl)

    await page.getByLabel('Change status').click()
    await page.getByRole('option', { name: 'In Progress' }).click()

    await expect(page.locator('.p-tag').filter({ hasText: 'In Progress' })).toBeVisible()
  })
})
