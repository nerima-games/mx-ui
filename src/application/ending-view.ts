import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type ScreenQuantity, screenText } from './screen-text.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import { ScreenIdentifierSchema } from '../screens/values.js'
import type { ScreenStringKey } from '../screens/strings.js'
import type { UiMessageText } from '../domain/ui-language.js'
import { setScreenIdentity } from '../screens/screen-root.js'
import { textCell } from './dom-write.js'

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

export type EndingViewModel = {
  readonly days: ScreenQuantity
  readonly playTime: UiMessageText
  readonly blocksMined: ScreenQuantity
  readonly deaths: ScreenQuantity
}

export type EndingViewCallbacks = {
  readonly returnToOverworld: () => void
  readonly openCredits: () => void
}

export type EndingView = {
  readonly root: DomElement
  readonly render: (model: EndingViewModel | undefined) => void
  readonly destroy: () => void
}

type TextCell = ReturnType<typeof textCell>
type Paragraph = { readonly cell: TextCell; readonly key: ScreenStringKey }
type EndingParts = {
  readonly back: DomInteractiveElement
  readonly credits: DomInteractiveElement
  readonly heading: TextCell
  readonly paragraphs: ReadonlyArray<Paragraph>
  readonly root: DomElement
  readonly stats: TextCell
}

const decodeIdentifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const ONE_DAY = 1
const PARAGRAPHS: ReadonlyArray<ScreenStringKey> = ['ending.p1', 'ending.p2', 'ending.p3', 'ending.p4', 'ending.p5', 'ending.p6', 'ending.p7', 'ending.p8']

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  setScreenIdentity(root, decodeIdentifier('S26'), decodeIdentifier('default'))
  root.setAttribute('data-mx-ui', 'S26')
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-labelledby', 'S26-heading')
  root.setAttribute('hidden', '')
  declarePalette(root)
  setStyles(root, { 'background-color': PALETTE_VAR.loadingBackground, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'overflow-y': 'auto', padding: 'clamp(24px, 8vh, 64px) 16px' })
  parent.appendChild(root)
  return root
}

type TextOptions = { readonly parent: DomElement; readonly tag: string }
const createText = (factory: DomElementFactory, root: DomElement, options: TextOptions): DomElement => {
  const element = factory.createElement(options.tag)
  inheritUiLanguage(root, element)
  options.parent.appendChild(element)
  return element
}

const BUTTON_STYLES = { 'background-color': PALETTE_VAR.surfaceRaised, border: `2px solid ${PALETTE_VAR.slotBorder}`, color: PALETTE_VAR.screenText, 'font-family': 'inherit', 'font-size': '16px', 'min-height': '56px', 'min-width': '48px', padding: '0 24px' } as const

type ButtonOptions = { readonly name: string; readonly key: ScreenStringKey; readonly action: () => void; readonly parent: DomElement }
const createButton = (factory: DomElementFactory, root: DomElement, options: ButtonOptions): DomInteractiveElement => {
  const button = factory.createElement('button')
  inheritUiLanguage(root, button)
  button.setAttribute('type', 'button')
  button.setAttribute('data-testid', `btn-S26-${options.name}`)
  setStyles(button, BUTTON_STYLES)
  writeLocalizedTextUsing(textCell(button), (language) => screenText(options.key, language))
  button.addEventListener('click', options.action)
  options.parent.appendChild(button)
  return button
}

const createBody = (factory: DomElementFactory, root: DomElement, content: DomElement) => {
  const heading = createText(factory, root, { parent: content, tag: 'h1' })
  heading.setAttribute('id', 'S26-heading')
  setStyles(heading, { 'font-family': 'DotGothic16, monospace', 'font-size': '40px', 'font-weight': '400', 'text-align': 'center' })
  const paragraphs = PARAGRAPHS.map((key) => ({ cell: textCell(createText(factory, root, { parent: content, tag: 'p' })), key }))
  const stats = createText(factory, root, { parent: content, tag: 'p' })
  stats.setAttribute('data-testid', 'stats-S26')
  return { heading: textCell(heading), paragraphs, stats: textCell(stats) }
}

const createEndingParts = (factory: DomElementFactory, parent: DomElement, callbacks: EndingViewCallbacks): EndingParts => {
  const root = createRoot(factory, parent)
  const content = createText(factory, root, { parent: root, tag: 'div' })
  setStyles(content, { margin: '0 auto', 'max-width': '640px' })
  const body = createBody(factory, root, content)
  const actions = createText(factory, root, { parent: content, tag: 'div' })
  setStyles(actions, { display: 'flex', 'flex-wrap': 'wrap', gap: '12px', 'margin-top': '24px' })
  const back = createButton(factory, root, { action: callbacks.returnToOverworld, key: 'ending.return', name: 'return', parent: actions })
  const credits = createButton(factory, root, { action: callbacks.openCredits, key: 'ending.credits', name: 'credits', parent: actions })
  return { ...body, back, credits, root }
}

const paragraphKey = (key: ScreenStringKey, days: ScreenQuantity): ScreenStringKey => {
  if (key === 'ending.p4' && days === ONE_DAY) { return 'ending.p4.one' }
  return key
}

const renderEnding = (parts: EndingParts, model: EndingViewModel): void => {
  writeLocalizedTextUsing(parts.heading, (language) => screenText('ending.heading', language))
  for (const { cell, key } of parts.paragraphs) {
    writeLocalizedTextUsing(cell, (language) => screenText(paragraphKey(key, model.days), language, { days: model.days }))
  }
  writeLocalizedTextUsing(parts.stats, (language) => screenText('ending.stats', language, { days: model.days, deaths: model.deaths, mined: model.blocksMined, time: model.playTime }))
  parts.root.removeAttribute('hidden')
}

/** The first-clear ending. It never closes on Escape and never scrolls by itself. */
export const createEndingView = (factory: DomElementFactory, parent: DomElement, callbacks: EndingViewCallbacks): EndingView => {
  const parts = createEndingParts(factory, parent, callbacks)
  let shown = false
  return {
    destroy: () => {
      parts.back.removeEventListener?.('click', callbacks.returnToOverworld)
      parts.credits.removeEventListener?.('click', callbacks.openCredits)
      parts.root.setAttribute('hidden', '')
    },
    render: (model) => {
      if (typeof model === 'undefined') { parts.root.setAttribute('hidden', ''); shown = false; return }
      renderEnding(parts, model)
      if (!shown) { parts.back.focus({ preventScroll: true }) }
      shown = true
    },
    root: parts.root,
  }
}
