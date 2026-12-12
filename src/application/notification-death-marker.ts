import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import type { AngleRadians } from '@nerima-games/mc-kernel'
import { SCREEN_STRINGS } from '../screens/strings.js'
import type { ScreenNumber } from '../screens/values.js'
import type { UiLanguage } from '../domain/ui-language.js'

export type DeathMarker = Readonly<{ distance: ScreenNumber; bearing: AngleRadians; belowBoss: boolean }>
export type DeathMarkerView = Readonly<{ root: DomElement; render: (marker: DeathMarker | undefined, language: UiLanguage) => void }>
const styleRoot = (root: DomElement): void => {
  root.setAttribute('hidden', '')
  root.setAttribute('data-mx-ui', 'death-marker')
  root.setAttribute('role', 'status')
  declarePalette(root)
  root.style.setProperty('position', 'fixed')
  root.style.setProperty('left', '50%')
  root.style.setProperty('transform', 'translateX(-50%)')
  root.style.setProperty('background', PALETTE_VAR.scrim)
  root.style.setProperty('max-width', 'calc(100vw - 32px - var(--mx-ui-safe-area-left, env(safe-area-inset-left, 0px)) - var(--mx-ui-safe-area-right, env(safe-area-inset-right, 0px)))')
}
const createArrow = (factory: DomElementFactory): DomElement => {
  const arrow = factory.createElement('span')
  arrow.textContent = '▲'
  arrow.setAttribute('aria-hidden', 'true')
  arrow.style.setProperty('display', 'inline-block')
  return arrow
}
export const createDeathMarkerView = (factory: DomElementFactory, parent: DomElement): DeathMarkerView => {
  const root = factory.createElement('div')
  styleRoot(root)
  const arrow = createArrow(factory)
  const text = factory.createElement('span')
  root.appendChild(arrow)
  root.appendChild(text)
  parent.appendChild(root)
  return { render: (marker, language) => {
    if (!marker) { root.setAttribute('hidden', ''); return }
    if (marker.belowBoss) { root.style.setProperty('top', 'calc(64px + var(--mx-ui-safe-area-top, env(safe-area-inset-top, 0px)))') } else { root.style.setProperty('top', 'calc(16px + var(--mx-ui-safe-area-top, env(safe-area-inset-top, 0px)))') }
    arrow.style.setProperty('transform', `rotate(${marker.bearing}rad)`)
    text.textContent = SCREEN_STRINGS['hud.deathMarker'][language].replace('▲ ', '').replace('{d}', String(marker.distance))
    root.setAttribute('aria-label', text.textContent)
    root.removeAttribute('hidden')
  }, root }
}
