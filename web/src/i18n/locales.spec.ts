import { describe, expect, it } from 'vitest'
import en from './locales/en'
import zhCN from './locales/zh-CN'
import zhTW from './locales/zh-TW'
import { locales } from './index'

// Collects every leaf key path in a catalog (objects only; arrays count as
// leaves — e.g. monthNames).
function leafPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : []
  }

  return Object.entries(value).flatMap(([key, child]) =>
    leafPaths(child, prefix ? `${prefix}.${key}` : key)
  )
}

describe('locale catalogs', () => {
  it('offers English, Traditional Chinese, and Simplified Chinese', () => {
    expect(locales.map((locale) => locale.value)).toEqual(['en', 'zh-TW', 'zh-CN'])
  })

  it('keeps every catalog in sync with the English source of truth', () => {
    const enPaths = leafPaths(en).sort()

    for (const catalog of [zhTW, zhCN]) {
      expect(leafPaths(catalog).sort()).toEqual(enPaths)
    }
  })

  it('translates the task statuses and priorities', () => {
    expect(zhTW.status.Open).toBe('開啟')
    expect(zhCN.status.Open).toBe('打开')
    expect(zhTW.priority.Urgent).toBe('緊急')
    expect(zhCN.priority.Urgent).toBe('紧急')
  })
})
