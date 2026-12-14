import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type ScreenQuantity, screenText } from './screen-text.js'
import { attributeCell, percentCell, styleCell, textCell, writeAttribute, writeHidden, writePercent, writeStyle } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { SCRIM_ALPHA } from '../domain/palette-tokens.js'
import { Schema } from 'effect'
import { ScreenIdentifierSchema } from '../screens/values.js'
import type { ScreenStringKey } from '../screens/strings.js'
import type { UiMessageText } from '../domain/ui-language.js'
import type { UiQaOverlayTag } from '../domain/ui-qa.js'
import { setScreenIdentity } from '../screens/screen-root.js'

type Styles = Readonly<Record<string, string>>
const setStyles = (element: DomElement, styles: Styles): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

/** Why the bed cannot be used. The tags are the reasons mx-gameplay reports. */
export type SleepBlock =
  | { readonly reason: 'NotNight' | 'TooFar' | 'Obstructed' | 'WrongDimension' }
  | { readonly reason: 'MonstersNearby'; readonly radius: ScreenQuantity }

export type SleepOverlayModel =
  | { readonly state: 'sleeping'; readonly progress: ScreenQuantity; readonly secs: ScreenQuantity }
  | { readonly state: 'waiting'; readonly asleep: ScreenQuantity; readonly total: ScreenQuantity; readonly awake: UiMessageText }
  | { readonly state: 'blocked'; readonly block: SleepBlock }

export type SleepOverlayView = {
  readonly root: DomElement
  readonly render: (model: SleepOverlayModel | undefined) => void
  /** The overlay stack as the UI QA observer reads it. A blocked bed opens no overlay. */
  readonly overlayTags: () => ReadonlyArray<UiQaOverlayTag>
  readonly destroy: () => void
}

export type SleepOverlayCallbacks = { readonly wake: () => void }

const decodeIdentifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const PERCENT = 100
const FULL = 1
const DARKEST = 0.9
const LIGHTEST = 0.4
const BLOCK_KEYS: Readonly<Record<SleepBlock['reason'], ScreenStringKey>> = {
  MonstersNearby: 'sleep.no.monsters',
  NotNight: 'sleep.no.notNight',
  Obstructed: 'sleep.no.obstructed',
  TooFar: 'sleep.no.tooFar',
  WrongDimension: 'sleep.no.dimension',
}
const NO_TAGS: ReadonlyArray<UiQaOverlayTag> = []
const SLEEP_TAGS: ReadonlyArray<UiQaOverlayTag> = ['sleeping']
const TAGS: Readonly<Record<'false' | 'true', ReadonlyArray<UiQaOverlayTag>>> = { false: NO_TAGS, true: SLEEP_TAGS }
const BUTTON_STYLES = { 'background-color': PALETTE_VAR.surfaceRaised, border: `2px solid ${PALETTE_VAR.slotBorder}`, color: PALETTE_VAR.screenText, 'font-family': 'inherit', 'font-size': '16px', 'margin-top': '24px', 'min-height': '56px', 'min-width': '48px', padding: '0 24px' } as const
const FULL_HEIGHT = 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))'

type ElementOptions = { readonly parent: DomElement; readonly tag: string; readonly styles: Styles }
const createElement = (factory: DomElementFactory, root: DomElement, options: ElementOptions): DomElement => {
  const element = factory.createElement(options.tag)
  inheritUiLanguage(root, element)
  setStyles(element, options.styles)
  options.parent.appendChild(element)
  return element
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('div')
  setScreenIdentity(root, decodeIdentifier('S18'), decodeIdentifier('sleeping'))
  root.setAttribute('data-mx-ui', 'S18')
  root.setAttribute('hidden', '')
  declarePalette(root)
  setStyles(root, { 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', position: 'relative' })
  parent.appendChild(root)
  return root
}

const createToast = (factory: DomElementFactory, root: DomElement) => {
  const toast = createElement(factory, root, { parent: root, styles: { 'background-color': PALETTE_VAR.scrim, border: `2px solid ${PALETTE_VAR.statusWarn}`, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, margin: '16px auto 0', 'max-width': '480px', padding: '12px 16px', 'text-align': 'center' }, tag: 'div' })
  toast.setAttribute('role', 'alert')
  toast.setAttribute('data-testid', 'toast-S18')
  return { hidden: attributeCell(toast, 'hidden'), text: textCell(toast) }
}

const createBar = (factory: DomElementFactory, root: DomElement, panel: DomElement) => {
  const track = createElement(factory, root, { parent: panel, styles: { 'background-color': PALETTE_VAR.meterTrack, height: '12px', margin: '16px 0 0', overflow: 'hidden' }, tag: 'div' })
  const fill = createElement(factory, root, { parent: track, styles: { 'background-color': PALETTE_VAR.statusOk, height: '100%' }, tag: 'div' })
  track.setAttribute('role', 'progressbar')
  track.setAttribute('aria-labelledby', 'S18-title')
  track.setAttribute('aria-valuemin', '0')
  track.setAttribute('aria-valuemax', String(PERCENT))
  return { hidden: attributeCell(track, 'hidden'), now: attributeCell(track, 'aria-valuenow'), width: percentCell(fill, 'width') }
}

type WakeOptions = { readonly panel: DomElement; readonly wake: () => void }
const createWake = (factory: DomElementFactory, root: DomElement, options: WakeOptions): DomInteractiveElement => {
  const button = factory.createElement('button')
  inheritUiLanguage(root, button)
  button.setAttribute('type', 'button')
  button.setAttribute('data-testid', 'btn-S18-wake')
  setStyles(button, BUTTON_STYLES)
  button.addEventListener('click', options.wake)
  options.panel.appendChild(button)
  writeLocalizedTextUsing(textCell(button), (language) => screenText('sleep.wake', language))
  return button
}

type Line = { readonly hidden: ReturnType<typeof attributeCell>; readonly text: ReturnType<typeof textCell> }
type LineOptions = { readonly panel: DomElement; readonly name: string }
const createLine = (factory: DomElementFactory, root: DomElement, options: LineOptions): Line => {
  const line = createElement(factory, root, { parent: options.panel, styles: { margin: '16px 0 0' }, tag: 'p' })
  line.setAttribute('data-testid', `${options.name}-S18`)
  return { hidden: attributeCell(line, 'hidden'), text: textCell(line) }
}

const createLines = (factory: DomElementFactory, root: DomElement, panel: DomElement) => {
  const title = createElement(factory, root, { parent: panel, styles: { 'font-family': 'DotGothic16, monospace', 'font-size': '32px', 'font-weight': '400', margin: '0' }, tag: 'h1' })
  title.setAttribute('id', 'S18-title')
  const bar = createBar(factory, root, panel)
  const count = createLine(factory, root, { name: 'count', panel })
  return { awake: createLine(factory, root, { name: 'awake', panel }), bar, count, note: createLine(factory, root, { name: 'note', panel }), title: textCell(title) }
}

const createVeil = (factory: DomElementFactory, root: DomElement, overlay: DomElement) => {
  const veil = createElement(factory, root, { parent: overlay, styles: { 'background-color': PALETTE_VAR.scrim, bottom: '0', left: '0', position: 'absolute', right: '0', top: '0' }, tag: 'div' })
  veil.setAttribute('data-testid', 'veil-S18')
  return styleCell(veil, 'opacity')
}

const createOverlay = (factory: DomElementFactory, root: DomElement, callbacks: SleepOverlayCallbacks) => {
  const overlay = createElement(factory, root, { parent: root, styles: { 'min-height': FULL_HEIGHT, position: 'relative' }, tag: 'div' })
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'S18-title')
  const opacity = createVeil(factory, root, overlay)
  const panel = createElement(factory, root, { parent: overlay, styles: { margin: '0 auto', 'max-width': '480px', padding: '96px 16px 24px', position: 'relative', 'text-align': 'center' }, tag: 'div' })
  const lines = createLines(factory, root, panel)
  return { ...lines, hidden: attributeCell(overlay, 'hidden'), opacity, wake: createWake(factory, root, { panel, wake: callbacks.wake }) }
}

const createParts = (factory: DomElementFactory, parent: DomElement, callbacks: SleepOverlayCallbacks) => {
  const root = createRoot(factory, parent)
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  const overlay = createOverlay(factory, root, callbacks)
  const toast = createToast(factory, root)
  return { hidden, overlay, root, state: attributeCell(root, 'data-screen-state'), toast }
}
type Parts = ReturnType<typeof createParts>
type Model<State extends SleepOverlayModel['state']> = Extract<SleepOverlayModel, { readonly state: State }>

const clamp = (progress: ScreenQuantity): number => Math.min(progress, FULL)
const opacityFor = (progress: number): string => String((LIGHTEST + (DARKEST - LIGHTEST) * progress) / SCRIM_ALPHA)

const renderSleeping = (parts: Parts, model: Model<'sleeping'>): void => {
  const { overlay } = parts
  const percent = Math.round(clamp(model.progress) * PERCENT)
  writeLocalizedTextUsing(overlay.title, (language) => screenText('sleep.sleeping', language))
  writeLocalizedTextUsing(overlay.note.text, (language) => screenText('sleep.note', language, { secs: model.secs }))
  writePercent(overlay.bar.width, percent)
  writeAttribute(overlay.bar.now, String(percent))
  writeStyle(overlay.opacity, opacityFor(clamp(model.progress)))
}

const renderWaiting = (parts: Parts, model: Model<'waiting'>): void => {
  const { overlay } = parts
  writeLocalizedTextUsing(overlay.title, (language) => screenText('sleep.waiting', language))
  writeLocalizedTextUsing(overlay.count.text, (language) => screenText('sleep.count', language, { 'm': model.total, 'n': model.asleep }))
  writeLocalizedTextUsing(overlay.awake.text, (language) => screenText('sleep.awake', language, { names: model.awake }))
  writeStyle(overlay.opacity, opacityFor(FULL))
}

const blockValues = (block: SleepBlock): Readonly<Partial<Record<'r', ScreenQuantity>>> => {
  if (block.reason === 'MonstersNearby') { return { 'r': block.radius } }
  return {}
}

const renderBlocked = (parts: Parts, block: SleepBlock): void => {
  const { reason } = block
  writeLocalizedTextUsing(parts.toast.text, (language) => screenText(BLOCK_KEYS[reason], language, blockValues(block)))
}

const renderVisibility = (parts: Parts, state: SleepOverlayModel['state']): void => {
  const sleeping = state === 'sleeping'
  const blocked = state === 'blocked'
  writeAttribute(parts.state, state)
  writeHidden(parts.hidden, false)
  writeHidden(parts.overlay.hidden, blocked)
  writeHidden(parts.toast.hidden, !blocked)
  writeHidden(parts.overlay.bar.hidden, !sleeping)
  writeHidden(parts.overlay.note.hidden, !sleeping)
  writeHidden(parts.overlay.count.hidden, sleeping)
  writeHidden(parts.overlay.awake.hidden, sleeping)
}

const renderModel = (parts: Parts, model: SleepOverlayModel): void => {
  renderVisibility(parts, model.state)
  if (model.state === 'sleeping') { renderSleeping(parts, model) }
  if (model.state === 'waiting') { renderWaiting(parts, model) }
  if (model.state === 'blocked') { renderBlocked(parts, model.block) }
}

/**
 * The sleep overlay. A blocked bed shows a toast and opens no overlay, so it reports no overlay tag and takes no focus.
 * Escape stays with the host, which sends `wake` itself.
 */
export const createSleepOverlayView = (factory: DomElementFactory, parent: DomElement, callbacks: SleepOverlayCallbacks): SleepOverlayView => {
  const parts = createParts(factory, parent, callbacks)
  let open = false
  return {
    destroy: () => { writeHidden(parts.hidden, true); open = false },
    overlayTags: () => TAGS[`${open}`],
    render: (model) => {
      if (typeof model === 'undefined') { writeHidden(parts.hidden, true); open = false; return }
      renderModel(parts, model)
      const opening = model.state !== 'blocked'
      if (opening && !open) { parts.overlay.wake.focus({ preventScroll: true }) }
      open = opening
    },
    root: parts.root,
  }
}
