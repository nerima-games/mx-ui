import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type ScreenQuantity, blankText, screenText } from './screen-text.js'
import { attributeCell, styleCell, textCell, writeAttribute, writeHidden, writeStyle, writeText } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { HelpTab } from '../domain/ui-overlay.js'
import { Schema } from 'effect'
import { ScreenIdentifierSchema } from '../screens/values.js'
import type { ScreenStringKey } from '../screens/strings.js'
import type { UiMessageText } from '../domain/ui-language.js'
import { setScreenIdentity } from '../screens/screen-root.js'

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

export const HELP_KEY_ACTIONS = ['move', 'jump', 'sprint', 'sneak', 'mine', 'use', 'pick', 'inventory', 'drop', 'hotbar', 'chat', 'view', 'hud'] as const
export type HelpKeyAction = (typeof HELP_KEY_ACTIONS)[number]

/** Rule constants the sentences quote, so the text cannot drift from the rules. */
export type HowToPlayRules = {
  readonly warnSecs: ScreenQuantity
  readonly sleepSecs: ScreenQuantity
  readonly sprintMin: ScreenQuantity
  readonly iframeSecs: ScreenQuantity
  readonly breedMin: ScreenQuantity
}

export type HowToPlayModel = {
  readonly tab: HelpTab
  /** The current binding of every key card, generated from the player's settings. An action without one has no card. */
  readonly keys: Readonly<Partial<Record<HelpKeyAction, UiMessageText>>>
  readonly rules: HowToPlayRules
}

export type HowToPlayCallbacks = {
  readonly selectTab: (tab: HelpTab) => void
  readonly back: () => void
}

export type HowToPlayView = {
  readonly root: DomElement
  readonly render: (model: HowToPlayModel | undefined) => void
  readonly destroy: () => void
}

export const HOW_TO_PLAY_TABS: ReadonlyArray<{ readonly tab: HelpTab; readonly label: ScreenStringKey }> = [
  { label: 'help.tab.basics', tab: 'basics' },
  { label: 'help.tab.firstNight', tab: 'survive' },
  { label: 'help.tab.crafting', tab: 'craft' },
  { label: 'help.tab.animals', tab: 'animals' },
  { label: 'help.tab.fighting', tab: 'fight' },
  { label: 'help.tab.netherEnd', tab: 'travel' },
]

const PAGE_LINES: Readonly<Record<HelpTab, ReadonlyArray<ScreenStringKey>>> = {
  animals: ['help.animals'],
  basics: [],
  craft: ['help.firstNight.2', 'help.firstNight.4', 'help.firstNight.5'],
  fight: ['help.iframes', 'help.sprintRule'],
  survive: ['help.firstNight.1', 'help.firstNight.2', 'help.firstNight.3', 'help.firstNight.4', 'help.firstNight.5', 'help.firstNight.6', 'help.sleepRule'],
  travel: ['help.netherEnd'],
}
const LINE_COUNT = Math.max(...Object.values(PAGE_LINES).map((entries) => entries.length))
const KEY_LABELS: Readonly<Record<HelpKeyAction, ScreenStringKey>> = {
  chat: 'help.key.chat', drop: 'help.key.drop', hotbar: 'help.key.hotbar', hud: 'help.key.hud', inventory: 'help.key.inventory',
  jump: 'help.key.jump', mine: 'help.key.mine', move: 'help.key.move', pick: 'help.key.pick', sneak: 'help.key.sneak',
  sprint: 'help.key.sprint', use: 'help.key.use', view: 'help.key.view',
}
const NEXT_TAB: Readonly<Record<HelpTab, HelpTab>> = { animals: 'fight', basics: 'survive', craft: 'animals', fight: 'travel', survive: 'craft', travel: 'basics' }
const PREVIOUS_TAB: Readonly<Record<HelpTab, HelpTab>> = { animals: 'craft', basics: 'travel', craft: 'survive', fight: 'animals', survive: 'basics', travel: 'fight' }
const ARROW_TARGETS: ReadonlyMap<string, Readonly<Record<HelpTab, HelpTab>>> = new Map([['ArrowLeft', PREVIOUS_TAB], ['ArrowRight', NEXT_TAB]])
const TAB_INDEX = { false: '-1', true: '0' } as const
const decodeIdentifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  setScreenIdentity(root, decodeIdentifier('S16'), decodeIdentifier('default'))
  root.setAttribute('data-mx-ui', 'S16')
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-labelledby', 'S16-title')
  root.setAttribute('hidden', '')
  declarePalette(root)
  setStyles(root, { 'background-color': PALETTE_VAR.surface, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', 'max-height': '100%', 'overflow-y': 'auto', padding: '16px' })
  parent.appendChild(root)
  return root
}

const BUTTON_STYLES = { 'background-color': PALETTE_VAR.surfaceRaised, border: `2px solid ${PALETTE_VAR.slotBorder}`, color: PALETTE_VAR.screenText, 'font-family': 'inherit', 'font-size': '16px', 'min-height': '48px', 'min-width': '48px', padding: '0 16px' } as const

const createButton = (factory: DomElementFactory, root: DomElement): DomInteractiveElement => {
  const button = factory.createElement('button')
  inheritUiLanguage(root, button)
  button.setAttribute('type', 'button')
  setStyles(button, BUTTON_STYLES)
  return button
}

const tabRecord = <Value>(make: (tab: HelpTab) => Value): Readonly<Record<HelpTab, Value>> => ({
  animals: make('animals'), basics: make('basics'), craft: make('craft'), fight: make('fight'), survive: make('survive'), travel: make('travel'),
})

type TabButtons = Readonly<Record<HelpTab, DomInteractiveElement>>
type TabOptions = { readonly callbacks: HowToPlayCallbacks; readonly list: DomElement }
const arrowTargets = (event: Event): Readonly<Record<HelpTab, HelpTab>> | null => {
  if (!(event instanceof KeyboardEvent)) { return null }
  return ARROW_TARGETS.get(event.key) ?? null
}
const bindTab = (buttons: TabButtons, tab: HelpTab, callbacks: HowToPlayCallbacks): void => {
  buttons[tab].addEventListener('click', () => callbacks.selectTab(tab))
  buttons[tab].addEventListener('keydown', (event) => {
    const targets = arrowTargets(event)
    if (targets === null) { return }
    event.preventDefault()
    callbacks.selectTab(targets[tab])
    buttons[targets[tab]].focus()
  })
}

const createTabs = (factory: DomElementFactory, root: DomElement, options: TabOptions) => {
  const buttons: TabButtons = tabRecord(() => createButton(factory, root))
  return HOW_TO_PLAY_TABS.map(({ label, tab }) => {
    const button = buttons[tab]
    options.list.appendChild(button)
    button.setAttribute('role', 'tab')
    button.setAttribute('data-testid', `tab-S16-${tab}`)
    bindTab(buttons, tab, options.callbacks)
    return { aria: attributeCell(button, 'aria-selected'), button, label: textCell(button), name: label, tab, tabIndex: attributeCell(button, 'tabindex') }
  })
}

const CARD_STYLES = { 'align-items': 'center', 'background-color': PALETTE_VAR.surfaceRaised, border: `2px solid ${PALETTE_VAR.slotBorder}`, 'box-sizing': 'border-box', display: 'flex', gap: '12px', 'justify-content': 'space-between', 'min-height': '48px', padding: '8px 12px' } as const
const DECK_STYLES = { display: 'grid', gap: '8px', 'grid-template-columns': 'repeat(auto-fill, minmax(140px, 1fr))' } as const

type CardParts = { readonly card: DomElement; readonly keys: DomElement; readonly label: DomElement }
const styleCard = (parts: CardParts): void => {
  setStyles(parts.card, CARD_STYLES)
  setStyles(parts.label, { 'font-size': '13px' })
  setStyles(parts.keys, { 'font-family': 'DotGothic16, monospace', 'font-size': '18px', 'font-weight': '700' })
}

const createCards = (factory: DomElementFactory, root: DomElement, deck: DomElement) => HELP_KEY_ACTIONS.map((action) => {
  const card = factory.createElement('div')
  const label = factory.createElement('span')
  const keys = factory.createElement('kbd')
  for (const element of [label, keys]) { inheritUiLanguage(root, element); card.appendChild(element) }
  styleCard({ card, keys, label })
  deck.appendChild(card)
  return { action, display: styleCell(card, 'display'), hidden: attributeCell(card, 'hidden'), keys: textCell(keys), label: textCell(label) }
})

const createLines = (factory: DomElementFactory, root: DomElement, list: DomElement) => Array.from({ length: LINE_COUNT }, () => {
  const item = factory.createElement('li')
  inheritUiLanguage(root, item)
  setStyles(item, { margin: '8px 0' })
  list.appendChild(item)
  return { hidden: attributeCell(item, 'hidden'), text: textCell(item) }
})

const stylePanel = (deck: DomElement, list: DomElement): void => {
  setStyles(deck, DECK_STYLES)
  setStyles(list, { margin: '12px 0', 'padding-left': '20px' })
}

type PanelElements = { readonly deck: DomElement; readonly grid: DomElement; readonly list: DomElement; readonly panel: DomElement }
const assemblePanel = (elements: PanelElements): void => {
  stylePanel(elements.deck, elements.list)
  elements.grid.appendChild(elements.deck)
  elements.panel.appendChild(elements.grid)
  elements.panel.appendChild(elements.list)
}

const createPanel = (factory: DomElementFactory, root: DomElement) => {
  const panel = factory.createElement('div')
  const grid = factory.createElement('div')
  const deck = factory.createElement('div')
  const list = factory.createElement('ul')
  panel.setAttribute('role', 'tabpanel')
  for (const element of [panel, grid, deck, list]) { inheritUiLanguage(root, element) }
  assemblePanel({ deck, grid, list, panel })
  return { cards: createCards(factory, root, deck), grid, lines: createLines(factory, root, list), panel }
}

const createHeader = (factory: DomElementFactory, root: DomElement) => {
  const title = factory.createElement('h1')
  const list = factory.createElement('div')
  title.setAttribute('id', 'S16-title')
  list.setAttribute('role', 'tablist')
  setStyles(title, { 'font-family': 'DotGothic16, monospace', 'font-size': '32px', 'font-weight': '400', margin: '0 0 12px' })
  setStyles(list, { display: 'flex', 'flex-wrap': 'wrap', gap: '4px' })
  for (const element of [title, list]) { inheritUiLanguage(root, element); root.appendChild(element) }
  return { list, title }
}

const createBack = (factory: DomElementFactory, root: DomElement, callbacks: HowToPlayCallbacks): DomInteractiveElement => {
  const back = createButton(factory, root)
  root.appendChild(back)
  back.setAttribute('data-testid', 'btn-S16-back')
  back.addEventListener('click', callbacks.back)
  return back
}

const createHelpParts = (factory: DomElementFactory, parent: DomElement, callbacks: HowToPlayCallbacks) => {
  const root = createRoot(factory, parent)
  const header = createHeader(factory, root)
  const tabs = createTabs(factory, root, { callbacks, list: header.list })
  const panel = createPanel(factory, root)
  root.appendChild(panel.panel)
  const back = createBack(factory, root, callbacks)
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  return { back, backText: textCell(back), gridHidden: attributeCell(panel.grid, 'hidden'), hidden, panel, root, tabs, title: textCell(header.title) }
}
type HelpParts = ReturnType<typeof createHelpParts>

const TAB_WEIGHTS = { false: '400', true: '700' } as const
const TAB_UNDERLINES = { false: '4px solid transparent', true: `4px solid ${PALETTE_VAR.statusWarn}` } as const
const TAB_GROUNDS = { false: PALETTE_VAR.surface, true: PALETTE_VAR.surfaceRaised } as const

const renderTabs = (parts: HelpParts, model: HowToPlayModel): void => {
  for (const entry of parts.tabs) {
    const selected = entry.tab === model.tab
    setStyles(entry.button, { 'background-color': TAB_GROUNDS[`${selected}`], 'border-bottom': TAB_UNDERLINES[`${selected}`], 'font-weight': TAB_WEIGHTS[`${selected}`] })
    writeLocalizedTextUsing(entry.label, (language) => screenText(entry.name, language))
    writeAttribute(entry.aria, String(selected))
    writeAttribute(entry.tabIndex, TAB_INDEX[`${selected}`])
  }
}

const cardDisplay = (binding: HowToPlayModel['keys'][HelpKeyAction]) => {
  if (typeof binding === 'undefined') { return 'none' }
  return CARD_STYLES.display
}

const renderCards = (parts: HelpParts, model: HowToPlayModel): void => {
  writeHidden(parts.gridHidden, model.tab !== 'basics')
  for (const card of parts.panel.cards) {
    const binding = model.keys[card.action]
    writeHidden(card.hidden, typeof binding === 'undefined')
    // The card's inline `display: flex` would override the `hidden` attribute.
    writeStyle(card.display, cardDisplay(binding))
    writeLocalizedTextUsing(card.label, (language) => screenText(KEY_LABELS[card.action], language))
    writeText(card.keys, binding ?? blankText)
  }
}

const renderLines = (parts: HelpParts, model: HowToPlayModel): void => {
  const keys = PAGE_LINES[model.tab]
  parts.panel.lines.forEach((line, index) => {
    const key = keys[index]
    writeHidden(line.hidden, typeof key === 'undefined')
    writeLocalizedTextUsing(line.text, (language) => {
      if (typeof key === 'undefined') { return blankText }
      return screenText(key, language, model.rules)
    })
  })
}

const renderHelp = (parts: HelpParts, model: HowToPlayModel): void => {
  writeLocalizedTextUsing(parts.title, (language) => screenText('help.title', language))
  writeLocalizedTextUsing(parts.backText, (language) => screenText('common.back', language))
  renderTabs(parts, model)
  renderCards(parts, model)
  renderLines(parts, model)
}

/** The six-tab help page. Tab selection is controlled by the caller through `selectTab`. */
export const createHowToPlayView = (factory: DomElementFactory, parent: DomElement, callbacks: HowToPlayCallbacks): HowToPlayView => {
  const parts = createHelpParts(factory, parent, callbacks)
  return {
    destroy: () => { parts.back.removeEventListener?.('click', callbacks.back); parts.root.setAttribute('hidden', '') },
    render: (model) => {
      writeHidden(parts.hidden, typeof model === 'undefined')
      if (typeof model !== 'undefined') { renderHelp(parts, model) }
    },
    root: parts.root,
  }
}
