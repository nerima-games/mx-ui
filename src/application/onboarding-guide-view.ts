import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { attributeCell, textCell, writeAttribute, writeHidden, writeText } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { quantity, screenText } from './screen-text.js'
import { Schema } from 'effect'
import { ScreenIdentifierSchema } from '../screens/values.js'
import type { ScreenStringKey } from '../screens/strings.js'
import type { UiMessageText } from '../domain/ui-language.js'
import type { UiQaOnboarding } from '../domain/ui-qa.js'
import { setScreenIdentity } from '../screens/screen-root.js'

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

export const ONBOARDING_GUIDE_ACTIONS = ['look', 'move', 'mine', 'inventory', 'pause'] as const
export type OnboardingGuideAction = (typeof ONBOARDING_GUIDE_ACTIONS)[number]

export type OnboardingGuideModel = {
  readonly input: 'keyboard' | 'touch' | 'gamepad'
  readonly done: Readonly<Record<OnboardingGuideAction, boolean>>
  /** The current binding of each action, as displayed on the right of its row. */
  readonly keys: Readonly<Record<OnboardingGuideAction, UiMessageText>>
  readonly jumpKey: UiMessageText
  /** True once the host has waited three minutes without all five checks. */
  readonly overdue: boolean
  readonly collapsed: boolean
  /** False while the host has no How to Play screen behind H. Defaults to true. */
  readonly howToPlayHint?: boolean
}

export type OnboardingGuideView = {
  readonly root: DomElement
  readonly render: (model: OnboardingGuideModel | undefined) => void
  /** The five checks as the UI QA observer reads them. */
  readonly observation: () => UiQaOnboarding
  readonly destroy: () => void
}

type RowKeys = { readonly name: ScreenStringKey; readonly how: ScreenStringKey }
const KEYBOARD_ROWS: Readonly<Record<OnboardingGuideAction, RowKeys>> = {
  inventory: { how: 'onboarding.inventoryHow', name: 'onboarding.inventory' },
  look: { how: 'onboarding.lookHow', name: 'onboarding.look' },
  mine: { how: 'onboarding.mineHow', name: 'onboarding.mine' },
  move: { how: 'onboarding.moveHow', name: 'onboarding.move' },
  pause: { how: 'onboarding.pauseHow', name: 'onboarding.pause' },
}
const TOUCH_ROWS: Readonly<Record<OnboardingGuideAction, RowKeys>> = {
  ...KEYBOARD_ROWS,
  look: { how: 'onboarding.touch.lookHow', name: 'onboarding.touch.look' },
  mine: { how: 'onboarding.touch.mineHow', name: 'onboarding.touch.mine' },
  move: { how: 'onboarding.touch.moveHow', name: 'onboarding.touch.move' },
}
const GAMEPAD_ROWS: Readonly<Record<OnboardingGuideAction, RowKeys>> = {
  ...KEYBOARD_ROWS,
  look: { how: 'onboarding.gamepad.lookHow', name: 'onboarding.look' },
  mine: { how: 'onboarding.gamepad.mineHow', name: 'onboarding.mine' },
}
const ROWS_BY_INPUT = { gamepad: GAMEPAD_ROWS, keyboard: KEYBOARD_ROWS, touch: TOUCH_ROWS } as const
const FOOTERS = { false: 'onboarding.footerWithoutHowToPlay', true: 'onboarding.footer' } as const
const EMPTY_OBSERVATION: UiQaOnboarding = { inventory: false, look: false, mine: false, move: false, pause: false }
const MARKS = { false: '', true: '✓' } as const
const OUTLINES = { false: 'none', true: `2px solid ${PALETTE_VAR.statusWarn}` } as const
const COMPLETION_DISPLAY = { false: 'none', true: 'block' } as const
const decodeIdentifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)

const ROOT_STYLES = { 'background-color': PALETTE_VAR.onboardingPanel, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', 'margin-left': '32px', 'margin-top': '104px', 'max-height': 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px) - 104px)', 'max-width': '388px', 'overflow-y': 'auto', padding: '12px 16px', width: 'calc(100% - 32px)' } as const

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  setScreenIdentity(root, decodeIdentifier('S05'), decodeIdentifier('default'))
  root.setAttribute('data-mx-ui', 'S05')
  root.setAttribute('role', 'region')
  root.setAttribute('hidden', '')
  declarePalette(root)
  setStyles(root, ROOT_STYLES)
  parent.appendChild(root)
  return root
}

type RowOptions = { readonly action: OnboardingGuideAction; readonly list: DomElement }
const MARK_STYLES = { 'align-items': 'center', border: `2px solid ${PALETTE_VAR.screenText}`, 'box-sizing': 'border-box', display: 'flex', 'flex-shrink': '0', height: '24px', 'justify-content': 'center', width: '24px' } as const
const ROW_STYLES = { 'align-items': 'center', display: 'flex', gap: '12px', 'min-height': '56px' } as const
type RowElements = { readonly how: DomElement; readonly keys: DomElement; readonly mark: DomElement; readonly name: DomElement; readonly text: DomElement }
const styleRowElements = (elements: RowElements): void => {
  setStyles(elements.mark, MARK_STYLES)
  setStyles(elements.text, { flex: '1' })
  setStyles(elements.name, { display: 'block', 'font-size': '16px', 'font-weight': '700' })
  setStyles(elements.how, { display: 'block', 'font-size': '13px' })
  setStyles(elements.keys, { 'font-family': 'DotGothic16, monospace', 'margin-left': 'auto' })
}
const createRowElements = (factory: DomElementFactory, root: DomElement) => {
  const elements = { how: factory.createElement('span'), keys: factory.createElement('kbd'), mark: factory.createElement('span'), name: factory.createElement('strong'), row: factory.createElement('div'), text: factory.createElement('div') }
  elements.mark.setAttribute('aria-hidden', 'true')
  styleRowElements(elements)
  for (const element of [elements.name, elements.how]) { inheritUiLanguage(root, element); elements.text.appendChild(element) }
  for (const element of [elements.mark, elements.text, elements.keys]) { inheritUiLanguage(root, element); elements.row.appendChild(element) }
  return elements
}
const createRow = (factory: DomElementFactory, root: DomElement, options: RowOptions) => {
  const elements = createRowElements(factory, root)
  elements.row.setAttribute('role', 'checkbox')
  elements.row.setAttribute('aria-readonly', 'true')
  elements.row.setAttribute('data-testid', `row-S05-${options.action}`)
  setStyles(elements.row, ROW_STYLES)
  options.list.appendChild(elements.row)
  return { action: options.action, aria: attributeCell(elements.row, 'aria-checked'), how: textCell(elements.how), keys: textCell(elements.keys), mark: textCell(elements.mark), name: textCell(elements.name), root: elements.row }
}
type Row = ReturnType<typeof createRow>

const renderRow = (row: Row, model: OnboardingGuideModel): void => {
  const keys = ROWS_BY_INPUT[model.input][row.action]
  const done = model.done[row.action]
  const overdue = model.overdue && !done
  writeAttribute(row.aria, String(done))
  row.root.setAttribute('data-done', String(done))
  row.root.style.setProperty('outline', OUTLINES[`${overdue}`])
  writeText(row.mark, MARKS[`${done}`])
  writeText(row.keys, model.keys[row.action])
  writeLocalizedTextUsing(row.name, (language) => screenText(keys.name, language))
  writeLocalizedTextUsing(row.how, (language) => screenText(keys.how, language, { jump: model.jumpKey, keys: model.keys[row.action] }))
}

type ChromeElements = { readonly footer: DomElement; readonly header: DomElement; readonly title: DomElement }
const styleChrome = (elements: ChromeElements): void => {
  setStyles(elements.header, { 'align-items': 'baseline', display: 'flex', 'justify-content': 'space-between' })
  setStyles(elements.title, { 'font-family': 'DotGothic16, monospace', 'font-size': '20px', 'font-weight': '400', margin: '0' })
  setStyles(elements.footer, { 'font-size': '13px', margin: '8px 0 0' })
}
const labelChrome = (elements: { readonly count: DomElement; readonly done: DomElement; readonly list: DomElement }): void => {
  elements.list.setAttribute('role', 'group')
  elements.count.setAttribute('data-testid', 'count-S05')
  elements.done.setAttribute('role', 'status')
}
const createChrome = (factory: DomElementFactory, root: DomElement) => {
  const elements = { count: factory.createElement('span'), done: factory.createElement('p'), footer: factory.createElement('p'), header: factory.createElement('div'), list: factory.createElement('div'), title: factory.createElement('h2') }
  for (const element of [elements.title, elements.count]) { inheritUiLanguage(root, element); elements.header.appendChild(element) }
  for (const element of [elements.header, elements.list, elements.done, elements.footer]) { inheritUiLanguage(root, element); root.appendChild(element) }
  styleChrome(elements)
  labelChrome(elements)
  return elements
}

const createGuideParts = (factory: DomElementFactory, parent: DomElement) => {
  const root = createRoot(factory, parent)
  const chrome = createChrome(factory, root)
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  const rows = ONBOARDING_GUIDE_ACTIONS.map((action) => createRow(factory, root, { action, list: chrome.list }))
  const cells = { count: textCell(chrome.count), done: textCell(chrome.done), footer: textCell(chrome.footer), title: textCell(chrome.title) }
  return { cells, completion: chrome.done, hidden, root, rows }
}
type GuideParts = ReturnType<typeof createGuideParts>

const renderGuide = (parts: GuideParts, model: OnboardingGuideModel): void => {
  const total = ONBOARDING_GUIDE_ACTIONS.filter((action) => model.done[action]).length
  const complete = total === ONBOARDING_GUIDE_ACTIONS.length
  writeLocalizedTextUsing(parts.cells.title, (language) => screenText('onboarding.title', language))
  writeLocalizedTextUsing(parts.cells.count, (language) => screenText('onboarding.count', language, { 'n': quantity(total) }))
  writeLocalizedTextUsing(parts.cells.done, (language) => screenText('onboarding.done', language))
  writeLocalizedTextUsing(parts.cells.footer, (language) => screenText(FOOTERS[`${model.howToPlayHint ?? true}`], language))
  parts.completion.style.setProperty('display', COMPLETION_DISPLAY[`${complete}`])
  for (const row of parts.rows) { renderRow(row, model) }
}

/** The five-action checklist shown at the first InGame. Time-based collapse stays with the host. */
export const createOnboardingGuideView = (factory: DomElementFactory, parent: DomElement): OnboardingGuideView => {
  const parts = createGuideParts(factory, parent)
  let observed = EMPTY_OBSERVATION
  return {
    destroy: () => { parts.root.setAttribute('hidden', '') },
    observation: () => observed,
    render: (model) => {
      writeHidden(parts.hidden, typeof model === 'undefined' || model.collapsed)
      if (typeof model === 'undefined') { observed = EMPTY_OBSERVATION; return }
      observed = { ...model.done }
      renderGuide(parts, model)
    },
    root: parts.root,
  }
}
