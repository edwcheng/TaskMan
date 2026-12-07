import Aura from '@primevue/themes/aura'
import { definePreset, updatePreset } from '@primeuix/themes'

// TaskMan identity: indigo primary on Aura's slate color scheme. The slate
// scheme is already Aura's default surface palette, so only the primary
// palette is swapped; the {indigo.N} references resolve against the
// primitive palettes bundled with the Aura preset.
export const taskmanPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{indigo.50}',
      100: '{indigo.100}',
      200: '{indigo.200}',
      300: '{indigo.300}',
      400: '{indigo.400}',
      500: '{indigo.500}',
      600: '{indigo.600}',
      700: '{indigo.700}',
      800: '{indigo.800}',
      900: '{indigo.900}',
      950: '{indigo.950}',
    },
  },
})

export type ColorSchemeId = 'slate' | 'cream' | 'mint' | 'lavender' | 'rose'

// A type alias (not an interface) so it satisfies the index-signature-based
// Preset shape that updatePreset expects.
export type SchemeOverrides = {
  semantic: {
    primary: Record<string, string>
    colorScheme: {
      light: {
        // surface.0 is the page/card background, surface.100 hover,
        // surface.200 borders, surface.500 muted text, surface.700 body text.
        surface: Record<string, string>
      }
    }
  }
}

export interface ColorScheme {
  id: ColorSchemeId
  label: string
  // Colors shown in the scheme picker swatch (surface tint + primary).
  swatch: { surface: string; primary: string }
  overrides: SchemeOverrides
}

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

// Builds a full primary ramp that references one of Aura's bundled primitive
// palettes (teal, violet, rose, …), so hover/active shades stay consistent.
function paletteRef(name: string): Record<string, string> {
  return Object.fromEntries(SHADES.map((shade) => [String(shade), `{${name}.${shade}}`]))
}

export const colorSchemes: ColorScheme[] = [
  {
    id: 'slate',
    label: 'Slate',
    swatch: { surface: '#ffffff', primary: '#6366f1' },
    overrides: {
      semantic: {
        primary: paletteRef('indigo'),
        colorScheme: {
          light: {
            surface: {
              0: '#ffffff',
              50: '#f8fafc',
              100: '#f1f5f9',
              200: '#e2e8f0',
              300: '#cbd5e1',
              400: '#94a3b8',
              500: '#64748b',
              600: '#475569',
              700: '#334155',
              800: '#1e293b',
              900: '#0f172a',
              950: '#020617',
            },
          },
        },
      },
    },
  },
  {
    id: 'cream',
    label: 'Cream',
    swatch: { surface: '#fffdf6', primary: '#6366f1' },
    overrides: {
      semantic: {
        primary: paletteRef('indigo'),
        colorScheme: {
          light: {
            surface: {
              0: '#fffdf6',
              50: '#faf6ec',
              100: '#f1ebdc',
              200: '#e4dcc8',
              300: '#d0c5aa',
              400: '#a89b7f',
              500: '#857a63',
              600: '#675e4b',
              700: '#4f4839',
              800: '#3b362b',
              900: '#292620',
              950: '#1a1813',
            },
          },
        },
      },
    },
  },
  {
    id: 'mint',
    label: 'Mint',
    swatch: { surface: '#f7fcf9', primary: '#14b8a6' },
    overrides: {
      semantic: {
        primary: paletteRef('teal'),
        colorScheme: {
          light: {
            surface: {
              0: '#f7fcf9',
              50: '#eef7f1',
              100: '#dfeee5',
              200: '#c6ddd0',
              300: '#a4c6b4',
              400: '#7ba58e',
              500: '#58836c',
              600: '#446a56',
              700: '#365445',
              800: '#2a4036',
              900: '#1e2d26',
              950: '#14201a',
            },
          },
        },
      },
    },
  },
  {
    id: 'lavender',
    label: 'Lavender',
    swatch: { surface: '#fbfaff', primary: '#8b5cf6' },
    overrides: {
      semantic: {
        primary: paletteRef('violet'),
        colorScheme: {
          light: {
            surface: {
              0: '#fbfaff',
              50: '#f4f2fb',
              100: '#e9e5f5',
              200: '#d6d0e9',
              300: '#bcb2d8',
              400: '#9c8fc2',
              500: '#7d6ea9',
              600: '#65578d',
              700: '#504571',
              800: '#3d3556',
              900: '#2a253c',
              950: '#1b1828',
            },
          },
        },
      },
    },
  },
  {
    id: 'rose',
    label: 'Rose',
    swatch: { surface: '#fffbfc', primary: '#f43f5e' },
    overrides: {
      semantic: {
        primary: paletteRef('rose'),
        colorScheme: {
          light: {
            surface: {
              0: '#fffbfc',
              50: '#fbf1f3',
              100: '#f5e3e7',
              200: '#e8ccd4',
              300: '#d5a9b5',
              400: '#bc8392',
              500: '#9d5f70',
              600: '#7f4a58',
              700: '#653a46',
              800: '#4d2d36',
              900: '#352027',
              950: '#221419',
            },
          },
        },
      },
    },
  },
]

// Merges a scheme's token overrides into the live PrimeVue preset. PrimeVue
// components listen for the theme:change event and re-inject their styles,
// so the whole UI (including dark mode, which follows the primary palette)
// updates immediately without a reload.
export function applyColorScheme(id: ColorSchemeId): void {
  const scheme = colorSchemes.find((candidate) => candidate.id === id)

  if (!scheme) {
    return
  }

  updatePreset(scheme.overrides)
}
