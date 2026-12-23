import { type DomElement, type DomElementFactory } from './dom-surface.js'
import { attributeCell, textCell, writeHidden, writeText } from './dom-write.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import type { UiLanguage } from '../domain/ui-language.js'

export type NotSavingBadge = Readonly<{ root: DomElement; render: (notSaving: boolean, language: UiLanguage) => void; dispose: () => void }>

// The right offset clears the 340px toast column; the clamp keeps the badge on a narrow screen.
const STYLES = { background: PALETTE_VAR.scrim, 'box-shadow': `inset 0 0 0 2px ${PALETTE_VAR.statusAlert}`, 'box-sizing': 'border-box', color: PALETTE_VAR.ink, 'font-size': '13px', 'line-height': '20px', 'min-height': '36px', padding: '8px 10px', 'pointer-events': 'none', position: 'fixed', right: 'calc(min(364px, 100% - 200px) + var(--mx-ui-safe-area-right, env(safe-area-inset-right, 0px)))', top: 'calc(24px + var(--mx-ui-safe-area-top, env(safe-area-inset-top, 0px)))', 'white-space': 'nowrap' } as const

export const createNotSavingBadge = (factory: DomElementFactory, parent: DomElement): NotSavingBadge => {
  const root = factory.createElement('div')
  Object.entries({ 'data-mx-ui': 'not-saving-badge', 'data-screen': 'S28', 'data-testid': 'text-S28-notSaving', hidden: '', role: 'status' }).forEach(([key, value]) => root.setAttribute(key, value))
  declarePalette(root)
  Object.entries(STYLES).forEach(([key, value]) => root.style.setProperty(key, value))
  parent.appendChild(root)
  const hidden = attributeCell(root, 'hidden'), label = textCell(root)
  hidden.previous = ''
  return {
    dispose: () => writeHidden(hidden, true),
    render: (notSaving, language) => {
      writeText(label, SCREEN_STRINGS['hud.notSaving'][language])
      writeHidden(hidden, !notSaving)
    },
    root,
  }
}
