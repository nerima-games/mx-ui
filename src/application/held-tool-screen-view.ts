import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type HeldToolScreenInput, decodeHeldToolScreenInput } from '../domain/held-tool-screen.js'
import { Result } from 'effect'
import { SCREEN_STRINGS } from '../screens/strings.js'
import type { UiLanguage } from '../domain/ui-language.js'

export type HeldToolScreenView = Readonly<{
  root: DomElement
  render: (input: unknown, language: UiLanguage) => Result.Result<void, Readonly<{ _tag: 'InvalidHeldToolScreenInput' }>>
  destroy: () => void
}>

const FOUR = 4
const THREE = 3
const QUARTER_PI = Math.PI / FOUR
const THREE_QUARTERS_PI = THREE * QUARTER_PI
const DAWN = 0.25
const DAY = 0.30
const DUSK = 0.70
const NIGHT = 0.75
const compassDirection = (bearing: number): 'front' | 'back' | 'left' | 'right' => {
  if (Math.abs(bearing) <= QUARTER_PI) { return 'front' }
  if (bearing > QUARTER_PI && bearing < THREE_QUARTERS_PI) { return 'left' }
  if (bearing < -QUARTER_PI && bearing > -THREE_QUARTERS_PI) { return 'right' }
  return 'back'
}
const clockPhase = (fraction: number): 'night' | 'dawn' | 'day' | 'dusk' => {
  if (fraction < DAWN || fraction >= NIGHT) { return 'night' }
  if (fraction < DAY) { return 'dawn' }
  if (fraction < DUSK) { return 'day' }
  return 'dusk'
}
type Presentation = Readonly<{ state: string; label: string; status: string }>
const clockPresentation = (input: Extract<HeldToolScreenInput, { kind: 'clock' }>, language: UiLanguage): Presentation => {
  if (input.clock.kind === 'spinning') { return { label: SCREEN_STRINGS['held.clockSpinning'][language], state: 'clock', status: '' } }
  const label = SCREEN_STRINGS['held.clockLabel'][language].replace('{phase}', SCREEN_STRINGS[`held.clock.${clockPhase(input.clock.dayFraction)}`][language])
  return { label, state: 'clock', status: '' }
}
const instrumentPresentation = (input: HeldToolScreenInput, language: UiLanguage): Presentation => {
  const empty = { label: '', state: '', status: '' }
  if (input.kind === 'compass') {
    if (input.compass.kind === 'spinning') { return { ...empty, label: SCREEN_STRINGS['held.compassSpinning'][language], state: 'compass' } }
    const label = SCREEN_STRINGS['held.compassLabel'][language].replace('{dir}', SCREEN_STRINGS[`held.dir.${compassDirection(input.compass.bearingRadians)}`][language])
    return { ...empty, label, state: 'compass' }
  }
  if (input.kind === 'clock') { return clockPresentation(input, language) }
  return empty
}
const presentation = (input: HeldToolScreenInput, language: UiLanguage): Presentation => {
  const empty = { label: '', state: '', status: '' }
  if (input.kind === 'mapUnavailable') { return { ...empty, status: 'unavailable' } }
  if (input.kind === 'map') { return { ...empty, label: SCREEN_STRINGS['held.mapLabel'][language], state: 'map' } }
  if (input.kind === 'spyglass' && input.active) { return { ...empty, state: 'spyglass' } }
  return instrumentPresentation(input, language)
}

const addImage = (factory: DomElementFactory, root: DomElement, label: string): void => {
  const image = factory.createElement('span')
  image.setAttribute('role', 'img')
  image.setAttribute('aria-label', label)
  image.style.setProperty('position', 'absolute')
  image.style.setProperty('width', '1px')
  image.style.setProperty('height', '1px')
  image.style.setProperty('overflow', 'hidden')
  image.style.setProperty('clip-path', 'inset(50%)')
  root.appendChild(image)
}
const show = (factory: DomElementFactory, root: DomElement, next: ReturnType<typeof presentation>): void => {
  if (next.state !== '') {
    root.setAttribute('data-screen', 'S32')
    root.setAttribute('data-screen-state', next.state)
  }
  if (next.status !== '') { root.setAttribute('data-held-tool-status', next.status) }
  if (next.label !== '') { addImage(factory, root, next.label) }
}
const clearRoot = (root: DomElement): void => {
  root.textContent = ''
  root.removeAttribute('data-screen')
  root.removeAttribute('data-screen-state')
  root.removeAttribute('data-held-tool-status')
}
const makeRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('div')
  root.setAttribute('data-mx-ui', 'held-tool-screen')
  parent.appendChild(root)
  return root
}

const makeController = (factory: DomElementFactory, root: DomElement): Omit<HeldToolScreenView, 'root'> => {
  let previous = ''
  const destroy = (): void => {
    if (previous === '') { return }
    clearRoot(root)
    previous = ''
  }
  const update = (next: Presentation): void => {
    const key = JSON.stringify(next)
    if (key === previous) { return }
    destroy()
    show(factory, root, next)
    previous = key
  }
  const render: HeldToolScreenView['render'] = (input, language) => {
    const decoded = decodeHeldToolScreenInput(input)
    if (Result.isFailure(decoded)) { destroy(); return Result.fail({ _tag: 'InvalidHeldToolScreenInput' }) }
    update(presentation(decoded.success, language))
    return Result.void
  }
  return { destroy, render }
}

export const createHeldToolScreenView = (factory: DomElementFactory, parent: DomElement): HeldToolScreenView => {
  const root = makeRoot(factory, parent)
  return { ...makeController(factory, root), root }
}
