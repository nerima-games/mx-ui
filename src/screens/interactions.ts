import type { DomElement, DomElementFactory, DomInteractiveElement } from '../application/dom-surface.js'
import { type ScreenIdentifier, type ScreenIndex, ScreenIndexSchema } from './values.js'
import { addDescription, removeDescription } from './description.js'
import { Schema } from 'effect'
import type { UiMessageText } from '../domain/ui-language.js'

export type ScreenSegmented = { readonly root: DomElement; readonly options: ReadonlyArray<DomInteractiveElement> }
const LAST_OFFSET = 1

export const updateScreenSegmented = (segmented: ScreenSegmented, selected: ScreenIndex): void => {
  const active = Math.min(selected, segmented.options.length - LAST_OFFSET)
  segmented.options.forEach((option, index) => {
    option.setAttribute('aria-checked', String(index === active))
    let tabIndex = '-1'
    if (index === active) { tabIndex = '0' }
    option.setAttribute('tabindex', tabIndex)
  })
}

const NEXT = 1
const PREVIOUS = -1
const NO_DIRECTION = 0
const screenIndex = Schema.decodeUnknownSync(ScreenIndexSchema)
const directionForKey = (key: string): number => {
  if (key === 'ArrowRight' || key === 'ArrowDown') { return NEXT }
  if (key === 'ArrowLeft' || key === 'ArrowUp') { return PREVIOUS }
  return NO_DIRECTION
}

export const createScreenSegmented = (factory: DomElementFactory, { key, label, choices, selected }: { key: ScreenIdentifier; label: UiMessageText; choices: ReadonlyArray<UiMessageText>; selected: ScreenIndex }): ScreenSegmented => {
  const root = factory.createElement('div')
  root.setAttribute('role', 'radiogroup')
  root.setAttribute('aria-label', label)
  root.setAttribute('data-testid', `seg-${key}`)
  const options = choices.map((choice) => {
    const button = factory.createElement('button')
    button.setAttribute('type', 'button')
    button.setAttribute('role', 'radio')
    button.textContent = choice
    root.appendChild(button)
    return button
  })
  const segmented = { options, root }
  options.forEach((option, index) => {
    option.addEventListener('click', () => updateScreenSegmented(segmented, screenIndex(index)))
    option.addEventListener('keydown', (event) => {
      if (!(event instanceof KeyboardEvent)) { return }
      const direction = directionForKey(event.key)
      if (direction === NO_DIRECTION) { return }
      event.preventDefault()
      const next = (index + direction + options.length) % options.length
      updateScreenSegmented(segmented, screenIndex(next))
      options[next]?.focus()
    })
  })
  updateScreenSegmented(segmented, selected)
  return segmented
}

export type ScreenTooltip = { readonly root: DomElement; readonly dispose: () => void }

const TOOLTIP_DELAY = 300
const attachTooltip = (root: DomElement, target: DomInteractiveElement, id: ScreenIdentifier): (() => void) => {
  const state: { timer: ReturnType<typeof setTimeout> | null; hovered: boolean; focused: boolean } = { focused: false, hovered: false, timer: null }
  const show = (): void => { if (state.timer === null) { state.timer = setTimeout(() => { state.timer = null; root.removeAttribute('hidden') }, TOOLTIP_DELAY) } }
  const hide = (): void => { if (state.timer !== null) { clearTimeout(state.timer) }; state.timer = null; root.setAttribute('hidden', '') }
  const handlers = {
    blur: (): void => { state.focused = false; if (!state.hovered) { hide() } },
    focus: (): void => { state.focused = true; show() },
    mouseenter: (): void => { state.hovered = true; show() },
    mouseleave: (): void => { state.hovered = false; if (!state.focused) { hide() } },
  }
  Object.entries(handlers).forEach(([event, handler]) => target.addEventListener(event, handler))
  return () => {
    hide()
    Object.entries(handlers).forEach(([event, handler]) => target.removeEventListener?.(event, handler))
    removeDescription(target, id)
  }
}

export const createScreenTooltip = (factory: DomElementFactory, target: DomInteractiveElement, { id, text }: { id: ScreenIdentifier; text: UiMessageText }): ScreenTooltip => {
  const root = factory.createElement('div')
  root.setAttribute('id', id)
  root.setAttribute('role', 'tooltip')
  root.setAttribute('data-testid', 'tooltip')
  root.setAttribute('hidden', '')
  root.textContent = text
  addDescription(target, id)
  return { dispose: attachTooltip(root, target, id), root }
}
