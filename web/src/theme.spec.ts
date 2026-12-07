import { describe, expect, it } from 'vitest'
import { applyColorScheme, colorSchemes, type ColorSchemeId } from './theme'

const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']

describe('colorSchemes', () => {
  it('offers several schemes with unique ids and labels', () => {
    expect(colorSchemes.length).toBeGreaterThanOrEqual(4)

    const ids = colorSchemes.map((scheme) => scheme.id)
    const labels = colorSchemes.map((scheme) => scheme.label)

    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('defines a complete primary ramp referencing a primitive palette', () => {
    for (const scheme of colorSchemes) {
      const primary = scheme.overrides.semantic.primary

      expect(Object.keys(primary).sort()).toEqual([...SHADES].sort())

      for (const value of Object.values(primary)) {
        expect(value).toMatch(/^\{[a-z]+\.\d+\}$/)
      }
    }
  })

  it('defines a complete light surface ramp of valid hex colors', () => {
    for (const scheme of colorSchemes) {
      const surface = scheme.overrides.semantic.colorScheme.light.surface

      // surface.0 is the page/card background; 50–950 complete the ramp.
      expect(Object.keys(surface)).toContain('0')
      expect(Object.keys(surface)).toHaveLength(12)

      for (const value of Object.values(surface)) {
        expect(value).toMatch(/^#[0-9a-f]{6}$/i)
      }
    }
  })

  it('includes light background tints instead of plain white', () => {
    const tinted = colorSchemes.filter(
      (scheme) => scheme.swatch.surface.toLowerCase() !== '#ffffff'
    )

    expect(tinted.length).toBeGreaterThanOrEqual(3)
  })

  it('ignores unknown scheme ids', () => {
    expect(() => applyColorScheme('not-a-scheme' as ColorSchemeId)).not.toThrow()
  })
})
