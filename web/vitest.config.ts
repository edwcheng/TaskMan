import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    // The Playwright smoke test runs against a deployed stack, not vitest.
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
  },
})
