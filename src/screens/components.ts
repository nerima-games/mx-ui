import type { DomElement, DomElementFactory, DomInputElement, DomInteractiveElement } from '../application/dom-surface.js'
import type { ScreenAssetSource, ScreenIdentifier, ScreenIndex, ScreenNumber } from './values.js'
import { type SlotElement, createSlotElement } from '../application/slot-element.js'
import type { UiMessageText } from '../domain/ui-language.js'
import { addDescription } from './description.js'

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'
export type ScreenButton = { readonly root: DomInteractiveElement }
export type ScreenToggle = { readonly root: DomInteractiveElement; checked: boolean }
export type ScreenSlider = { readonly root: DomElement; readonly input: DomInputElement; readonly value: DomElement }
export type ScreenProgress = { readonly root: DomElement; readonly steps: DomElement }
export type ScreenProgressStep = { readonly label: UiMessageText; readonly stateLabel: UiMessageText; readonly state: 'waiting' | 'active' | 'complete' | 'failed' }
export type ScreenToastQueue = { readonly root: DomElement; readonly items: Array<DomElement> }
export type ScreenDialog = { readonly root: DomElement; readonly safeButton: DomInteractiveElement }
const PROGRESS_MIN = 0
const PROGRESS_MAX = 100

export const createScreenButton = (factory: DomElementFactory, { screen, name, text, variant }: { screen: ScreenIdentifier; name: ScreenIdentifier; text: UiMessageText; variant: ButtonVariant }): ScreenButton => {
  const root = factory.createElement('button')
  root.setAttribute('type', 'button')
  root.setAttribute('data-testid', `btn-${screen}-${name}`)
  root.setAttribute('data-variant', variant)
  root.setAttribute('data-screen-button', '')
  root.style.setProperty('min-height', '48px')
  if (variant === 'primary') { root.style.setProperty('min-height', '56px') }
  root.textContent = text
  return { root }
}

export const createKeyCap = (factory: DomElementFactory, key: UiMessageText): DomElement => {
  const root = factory.createElement('span')
  root.setAttribute('aria-hidden', 'true')
  root.textContent = key
  return root
}

export const createScreenPanel = (factory: DomElementFactory, screen: ScreenIdentifier, labelId?: ScreenIdentifier): DomElement => {
  const root = factory.createElement('section')
  root.setAttribute('data-testid', `panel-${screen}`)
  root.style.setProperty('border', '2px solid var(--ui-ink)')
  root.style.setProperty('box-shadow', 'inset 0 0 0 2px var(--ui-line)')
  if (typeof labelId === 'string') {
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-labelledby', labelId)
  }
  return root
}

export const createScreenSlot = (factory: DomElementFactory, { region, index, hud }: { region: ScreenIdentifier; index: ScreenIndex; hud: boolean }): SlotElement => {
  const slot = createSlotElement(factory, index)
  slot.root.setAttribute('aria-label', '空きスロット')
  slot.root.setAttribute('data-testid', `slot-${region}-${index}`)
  let size = '48px'
  if (hud) { size = '56px' }
  slot.root.style.setProperty('width', size)
  slot.root.style.setProperty('height', size)
  return slot
}

const ITEM_ICON_SIZE = 16
export const createScreenItemIcon = (factory: DomElementFactory, source: ScreenAssetSource, scale: ScreenNumber): DomElement => {
  const root = factory.createElement('img')
  root.setAttribute('src', source)
  root.setAttribute('alt', '')
  root.setAttribute('aria-hidden', 'true')
  root.style.setProperty('width', `${ITEM_ICON_SIZE * scale}px`)
  root.style.setProperty('height', `${ITEM_ICON_SIZE * scale}px`)
  root.style.setProperty('image-rendering', 'pixelated')
  return root
}

export const updateScreenToggle = (toggle: ScreenToggle, checked: boolean): void => {
  toggle.checked = checked
  toggle.root.setAttribute('aria-checked', String(checked))
}

const styleToggle = (root: DomInteractiveElement): void => {
  root.style.setProperty('width', '64px')
  root.style.setProperty('height', '32px')
}

export const createScreenToggle = (factory: DomElementFactory, { key, label, checked }: { key: ScreenIdentifier; label: UiMessageText; checked: boolean }): ScreenToggle => {
  const root = factory.createElement('button')
  root.setAttribute('type', 'button')
  root.setAttribute('role', 'switch')
  root.setAttribute('aria-label', label)
  root.setAttribute('data-testid', `toggle-${key}`)
  styleToggle(root)
  const toggle = { checked, root }
  updateScreenToggle(toggle, checked)
  root.addEventListener('click', () => updateScreenToggle(toggle, !toggle.checked))
  return toggle
}

export const updateScreenSlider = (slider: ScreenSlider, value: ScreenNumber): void => {
  slider.input.value = String(value)
  slider.value.textContent = String(value)
}

const configureSliderInput = (input: DomInputElement, id: string, bounds: { min: number; max: number }): void => {
  input.setAttribute('type', 'range')
  input.setAttribute('id', id)
  input.setAttribute('data-testid', id)
  input.setAttribute('min', String(bounds.min))
  input.setAttribute('max', String(bounds.max))
}

const createSliderParts = (factory: DomElementFactory, id: string, label: string): ScreenSlider => {
  const root = factory.createElement('div')
  const caption = factory.createElement('label')
  const input = factory.createElement('input')
  const output = factory.createElement('output')
  Object.assign(caption, { textContent: label })
  caption.setAttribute('for', id)
  ;[caption, input, output].forEach((element) => root.appendChild(element))
  return { input, root, value: output }
}

export const createScreenSlider = (factory: DomElementFactory, { key, label, min, max, value }: { key: ScreenIdentifier; label: UiMessageText; min: ScreenNumber; max: ScreenNumber; value: ScreenNumber }): ScreenSlider => {
  const id = `slider-${key}`
  const slider = createSliderParts(factory, id, label)
  configureSliderInput(slider.input, id, { max, min })
  slider.input.addEventListener('input', () => { slider.value.textContent = slider.input.value })
  updateScreenSlider(slider, value)
  return slider
}

export const updateScreenProgress = (progress: ScreenProgress, now: ScreenNumber): void => {
  progress.root.setAttribute('aria-valuenow', String(Math.max(PROGRESS_MIN, Math.min(PROGRESS_MAX, now))))
}

const configureProgress = (root: DomElement, screen: string, label: string): void => {
  root.setAttribute('role', 'progressbar')
  root.setAttribute('aria-label', label)
  root.setAttribute('data-testid', `progress-${screen}`)
  root.setAttribute('aria-valuemin', '0')
  root.setAttribute('aria-valuemax', '100')
}

const populateProgress = (factory: DomElementFactory, steps: DomElement, entries: ReadonlyArray<ScreenProgressStep>): void => {
  for (const entry of entries) {
    const item = factory.createElement('li')
    item.setAttribute('data-state', entry.state)
    item.textContent = `${entry.label}: ${entry.stateLabel}`
    steps.appendChild(item)
  }
}

export const createScreenProgress = (factory: DomElementFactory, { screen, label, now, entries = [] }: { screen: ScreenIdentifier; label: UiMessageText; now: ScreenNumber; entries?: ReadonlyArray<ScreenProgressStep> }): ScreenProgress => {
  const root = factory.createElement('div')
  const steps = factory.createElement('ol')
  configureProgress(root, screen, label)
  populateProgress(factory, steps, entries)
  root.appendChild(steps)
  const progress = { root, steps }
  updateScreenProgress(progress, now)
  return progress
}

export const createScreenToast = (factory: DomElementFactory, { kind, text, failure }: { kind: ScreenIdentifier; text: UiMessageText; failure: boolean }): DomElement => {
  const root = factory.createElement('div')
  root.setAttribute('role', 'status')
  if (failure) { root.setAttribute('role', 'alert') }
  root.setAttribute('data-testid', `toast-${kind}`)
  root.textContent = text
  return root
}

export const createScreenToastQueue = (factory: DomElementFactory): ScreenToastQueue => {
  const root = factory.createElement('div')
  root.style.setProperty('position', 'fixed')
  root.style.setProperty('top', '0')
  root.style.setProperty('right', '0')
  return { items: [], root }
}

const MAX_TOASTS = 3
export const pushScreenToast = (queue: ScreenToastQueue, toast: DomElement): void => {
  queue.items.push(toast)
  if (queue.items.length > MAX_TOASTS) { queue.items.shift() }
  queue.root.textContent = ''
  queue.items.forEach((item) => queue.root.appendChild(item))
}

export const createScreenReason = (factory: DomElementFactory, target: DomElement, { id, text }: { id: ScreenIdentifier; text: UiMessageText }): DomElement => {
  const root = factory.createElement('span')
  root.setAttribute('id', id)
  root.textContent = text
  addDescription(target, id)
  return root
}

export const createScreenDialog = (factory: DomElementFactory, safeButton: DomInteractiveElement, { name, labelId }: { name: ScreenIdentifier; labelId: ScreenIdentifier }): ScreenDialog => {
  const root = factory.createElement('section')
  root.setAttribute('role', 'alertdialog')
  root.setAttribute('aria-labelledby', labelId)
  root.setAttribute('data-testid', `dialog-${name}`)
  root.appendChild(safeButton)
  return { root, safeButton }
}

export const focusScreenDialog = (dialog: ScreenDialog): void => { dialog.safeButton.focus() }
