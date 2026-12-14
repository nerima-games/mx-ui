import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { attributeCell, textCell, writeAttribute, writeHidden, writeText } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import { ScreenIdentifierSchema } from '../screens/values.js'
import type { ScreenStringKey } from '../screens/strings.js'
import type { UiMessageText } from '../domain/ui-language.js'
import type { UiQaOverlayTag } from '../domain/ui-qa.js'
import { screenText } from './screen-text.js'
import { setScreenIdentity } from '../screens/screen-root.js'

type Styles = Readonly<Record<string, string>>
const setStyles = (element: DomElement, styles: Styles): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

/** The world the player is paused in, already formatted by the host. */
export type PauseWorld = {
  readonly name: UiMessageText
  /** Mode, difficulty, day and time, and coordinates as one line. */
  readonly details: UiMessageText
  /** The relative time of the last autosave, such as "3 seconds ago". */
  readonly lastSaved: UiMessageText
}

export type PauseOverlayModel = {
  readonly multiplayer: boolean
  /** True while the browser has refused to lock the pointer again. */
  readonly relockFailed: boolean
  readonly world: PauseWorld
  /** Shown only in multiplayer. */
  readonly participants: ReadonlyArray<UiMessageText>
}

export type PauseOverlayCallbacks = {
  readonly resume: () => void
  readonly openSettings: () => void
  readonly openHowToPlay: () => void
  readonly copyAddress: () => void
  /** Save and quit in single player, disconnect in multiplayer. */
  readonly quit: () => void
}

export type PauseOverlayView = {
  readonly root: DomElement
  readonly render: (model: PauseOverlayModel | undefined) => void
  /** The overlay stack as the UI QA observer reads it. */
  readonly overlayTags: () => ReadonlyArray<UiQaOverlayTag>
  readonly destroy: () => void
}

type Flag = 'false' | 'true'
type ScreenState = 'default' | 'multiplayer' | 'relockFailed'
const decodeIdentifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const SEPARATOR = ' · '
const NO_TAGS: ReadonlyArray<UiQaOverlayTag> = []
const PAUSE_TAGS: ReadonlyArray<UiQaOverlayTag> = ['pause']
const TAGS: Readonly<Record<Flag, ReadonlyArray<UiQaOverlayTag>>> = { false: NO_TAGS, true: PAUSE_TAGS }
const TITLES: Readonly<Record<Flag, ScreenStringKey>> = { false: 'pause.title', true: 'pause.titleMp' }
const QUIT_KEYS: Readonly<Record<Flag, ScreenStringKey>> = { false: 'pause.saveQuit', true: 'pause.disconnect' }
const STATES: Readonly<Record<Flag, ScreenState>> = { false: 'default', true: 'multiplayer' }

const FULL_HEIGHT = 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))'
const ROOT_STYLES = { 'background-color': PALETTE_VAR.pauseScrim, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: FULL_HEIGHT, 'overflow-y': 'auto', position: 'relative' } as const
const SURFACE_STYLES = { appearance: 'none', background: 'none', border: '0', color: 'inherit', cursor: 'pointer', display: 'block', height: FULL_HEIGHT, left: '0', margin: '0', 'margin-bottom': `calc(-1 * ${FULL_HEIGHT})`, padding: '0', position: 'sticky', top: '0', width: '100%' } as const
const VISUALLY_HIDDEN = { clip: 'rect(0 0 0 0)', height: '1px', overflow: 'hidden', position: 'absolute', width: '1px' } as const
const BUTTON_STYLES = { 'background-color': PALETTE_VAR.surfaceRaised, border: `2px solid ${PALETTE_VAR.slotBorder}`, color: PALETTE_VAR.screenText, 'font-family': 'inherit', 'font-size': '16px', 'min-height': '56px', 'min-width': '48px', padding: '0 16px', 'pointer-events': 'auto' } as const
const PRIMARY_STYLES = { border: `2px solid ${PALETTE_VAR.statusOk}`, 'font-weight': '700', 'min-height': '60px' } as const
const PASS_THROUGH = { 'pointer-events': 'none', position: 'relative' } as const
const SMALL = { 'font-size': '13px', margin: '4px 0 0' } as const

type Parts = ReturnType<typeof createParts>
type Cells = ReturnType<typeof createCells>
type ElementOptions = { readonly parent: DomElement; readonly tag: string; readonly styles: Styles }
const createElement = (factory: DomElementFactory, root: DomElement, options: ElementOptions): DomElement => {
  const element = factory.createElement(options.tag)
  inheritUiLanguage(root, element)
  setStyles(element, options.styles)
  options.parent.appendChild(element)
  return element
}

type ButtonOptions = { readonly name: string; readonly action: () => void; readonly parent: DomElement; readonly styles: Styles }
const createButton = (factory: DomElementFactory, root: DomElement, options: ButtonOptions): DomInteractiveElement => {
  const button = factory.createElement('button')
  inheritUiLanguage(root, button)
  button.setAttribute('type', 'button')
  button.setAttribute('data-testid', `btn-S07-${options.name}`)
  setStyles(button, { ...BUTTON_STYLES, ...options.styles })
  button.addEventListener('click', options.action)
  options.parent.appendChild(button)
  return button
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  setScreenIdentity(root, decodeIdentifier('S07'), decodeIdentifier('default'))
  for (const [name, value] of Object.entries({ 'aria-labelledby': 'S07-title', 'aria-modal': 'true', 'data-mx-ui': 'S07', hidden: '', role: 'dialog' })) { root.setAttribute(name, value) }
  declarePalette(root)
  setStyles(root, ROOT_STYLES)
  parent.appendChild(root)
  return root
}

/** The whole screen is one resume target; the content above it lets clicks fall through. */
const createSurface = (factory: DomElementFactory, root: DomElement, resume: () => void): void => {
  const surface = factory.createElement('button')
  inheritUiLanguage(root, surface)
  surface.setAttribute('type', 'button')
  surface.setAttribute('tabindex', '-1')
  surface.setAttribute('data-testid', 'surface-S07')
  setStyles(surface, SURFACE_STYLES)
  surface.addEventListener('click', resume)
  root.appendChild(surface)
  const label = createElement(factory, root, { parent: surface, styles: VISUALLY_HIDDEN, tag: 'span' })
  writeLocalizedTextUsing(textCell(label), (language) => screenText('pause.clickAnywhereLabel', language))
}

const createHeader = (factory: DomElementFactory, root: DomElement) => {
  const header = createElement(factory, root, { parent: root, styles: { ...PASS_THROUGH, margin: '0 auto', 'max-width': '640px', 'text-align': 'center', width: '100%' }, tag: 'div' })
  const title = createElement(factory, root, { parent: header, styles: { 'font-family': 'DotGothic16, monospace', 'font-size': '40px', 'font-weight': '400', margin: '0' }, tag: 'h1' })
  title.setAttribute('id', 'S07-title')
  const hint = createElement(factory, root, { parent: header, styles: { border: `2px solid ${PALETTE_VAR.statusOk}`, 'box-sizing': 'border-box', margin: '16px 0 0', padding: '8px 16px' }, tag: 'p' })
  const relock = createElement(factory, root, { parent: header, styles: { color: PALETTE_VAR.statusWarn, margin: '16px 0 0' }, tag: 'p' })
  relock.setAttribute('role', 'alert')
  relock.setAttribute('data-testid', 'relock-S07')
  writeLocalizedTextUsing(textCell(hint), (language) => screenText('pause.clickAnywhere', language))
  writeLocalizedTextUsing(textCell(relock), (language) => screenText('pause.relockFailed', language))
  return { relock: attributeCell(relock, 'hidden'), title: textCell(title) }
}

type LabelledButton = readonly [DomInteractiveElement, ScreenStringKey]
const labelButtons = (buttons: ReadonlyArray<LabelledButton>): void => {
  for (const [button, key] of buttons) { writeLocalizedTextUsing(textCell(button), (language) => screenText(key, language)) }
}

const createMenu = (factory: DomElementFactory, root: DomElement, callbacks: PauseOverlayCallbacks) => {
  const menu = createElement(factory, root, { parent: root, styles: { ...PASS_THROUGH, display: 'grid', gap: '8px', margin: '24px auto 0', 'max-width': '400px', width: '100%' }, tag: 'div' })
  const resume = createButton(factory, root, { action: callbacks.resume, name: 'resume', parent: menu, styles: PRIMARY_STYLES })
  const pair = createElement(factory, root, { parent: menu, styles: { display: 'grid', gap: '8px', 'grid-template-columns': '1fr 1fr' }, tag: 'div' })
  const settings = createButton(factory, root, { action: callbacks.openSettings, name: 'settings', parent: pair, styles: {} })
  const howToPlay = createButton(factory, root, { action: callbacks.openHowToPlay, name: 'howToPlay', parent: pair, styles: {} })
  const copyAddress = createButton(factory, root, { action: callbacks.copyAddress, name: 'copyAddress', parent: menu, styles: {} })
  const quit = createButton(factory, root, { action: callbacks.quit, name: 'quit', parent: menu, styles: {} })
  labelButtons([[resume, 'pause.resume'], [settings, 'pause.settings'], [howToPlay, 'pause.howToPlay'], [copyAddress, 'pause.copyAddress']])
  return { copyAddress: attributeCell(copyAddress, 'hidden'), quit: textCell(quit), resume }
}

const createWorldPanel = (factory: DomElementFactory, root: DomElement, footer: DomElement) => {
  const world = createElement(factory, root, { parent: footer, styles: { 'max-width': '360px' }, tag: 'div' })
  const name = createElement(factory, root, { parent: world, styles: { display: 'block', 'font-size': '16px', 'font-weight': '700' }, tag: 'strong' })
  const details = createElement(factory, root, { parent: world, styles: SMALL, tag: 'p' })
  const saved = createElement(factory, root, { parent: world, styles: SMALL, tag: 'p' })
  return { details: textCell(details), name: textCell(name), saved: textCell(saved) }
}

const createNetworkPanel = (factory: DomElementFactory, root: DomElement, footer: DomElement) => {
  const network = createElement(factory, root, { parent: footer, styles: { 'max-width': '360px' }, tag: 'div' })
  const note = createElement(factory, root, { parent: network, styles: { 'font-size': '13px', margin: '0' }, tag: 'p' })
  const participants = createElement(factory, root, { parent: network, styles: { ...SMALL, 'font-weight': '700' }, tag: 'p' })
  writeLocalizedTextUsing(textCell(note), (language) => screenText('pause.mpNote', language))
  return { hidden: attributeCell(network, 'hidden'), participants: textCell(participants) }
}

const createFooter = (factory: DomElementFactory, root: DomElement) => {
  const footer = createElement(factory, root, { parent: root, styles: { ...PASS_THROUGH, 'align-items': 'flex-end', display: 'flex', 'flex-wrap': 'wrap', gap: '16px', 'justify-content': 'space-between', 'margin-top': 'auto', 'padding-top': '32px' }, tag: 'div' })
  const world = createWorldPanel(factory, root, footer)
  const network = createNetworkPanel(factory, root, footer)
  const legend = createElement(factory, root, { parent: footer, styles: { 'font-size': '13px', margin: '0' }, tag: 'p' })
  writeLocalizedTextUsing(textCell(legend), (language) => screenText('common.keyHintEsc', language))
  return { network, world }
}

const createCells = (factory: DomElementFactory, root: DomElement, callbacks: PauseOverlayCallbacks) => {
  createSurface(factory, root, callbacks.resume)
  const content = createElement(factory, root, { parent: root, styles: { 'box-sizing': 'border-box', display: 'flex', 'flex-direction': 'column', 'min-height': '100%', padding: '24px 16px', 'pointer-events': 'none', position: 'relative' }, tag: 'div' })
  const header = createHeader(factory, content)
  const menu = createMenu(factory, content, callbacks)
  const footer = createFooter(factory, content)
  return { footer, header, menu }
}

const createParts = (factory: DomElementFactory, parent: DomElement, callbacks: PauseOverlayCallbacks) => {
  const root = createRoot(factory, parent)
  const cells = createCells(factory, root, callbacks)
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  return { cells, hidden, root, state: attributeCell(root, 'data-screen-state') }
}

const screenState = (model: PauseOverlayModel): ScreenState => {
  if (model.relockFailed) { return 'relockFailed' }
  return STATES[`${model.multiplayer}`]
}

const renderTexts = (cells: Cells, model: PauseOverlayModel): void => {
  const flag = `${model.multiplayer}` as const
  writeLocalizedTextUsing(cells.header.title, (language) => screenText(TITLES[flag], language))
  writeLocalizedTextUsing(cells.menu.quit, (language) => screenText(QUIT_KEYS[flag], language))
  writeLocalizedTextUsing(cells.footer.world.saved, (language) => screenText('pause.lastSaved', language, { relative: model.world.lastSaved }))
  writeText(cells.footer.world.name, model.world.name)
  writeText(cells.footer.world.details, model.world.details)
  writeText(cells.footer.network.participants, model.participants.join(SEPARATOR))
}

const renderOverlay = (parts: Parts, model: PauseOverlayModel): void => {
  renderTexts(parts.cells, model)
  writeHidden(parts.cells.menu.copyAddress, !model.multiplayer)
  writeHidden(parts.cells.footer.network.hidden, !model.multiplayer)
  writeHidden(parts.cells.header.relock, !model.relockFailed)
  writeAttribute(parts.state, screenState(model))
  writeHidden(parts.hidden, false)
}

/** The pause overlay. Escape and the pointer lock stay with the host; this view only reports clicks. */
export const createPauseOverlayView = (factory: DomElementFactory, parent: DomElement, callbacks: PauseOverlayCallbacks): PauseOverlayView => {
  const parts = createParts(factory, parent, callbacks)
  let shown = false
  return {
    destroy: () => { writeHidden(parts.hidden, true); shown = false },
    overlayTags: () => TAGS[`${shown}`],
    render: (model) => {
      if (typeof model === 'undefined') { writeHidden(parts.hidden, true); shown = false; return }
      renderOverlay(parts, model)
      if (!shown) { parts.cells.menu.resume.focus({ preventScroll: true }) }
      shown = true
    },
    root: parts.root,
  }
}
