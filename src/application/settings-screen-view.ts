import { type ActionItem, type ChoiceId, type ChoiceItem, type ChoiceValues, type NoteItem, SETTINGS_ITEMS, SETTINGS_TABS, type SettingsItem, type SliderId, type SliderItem, type ToggleId, type ToggleItem } from './settings-screen-items.js'
import type { DomElement, DomElementFactory, DomInputElement, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type ScreenQuantity, messageText, quantity, screenText } from './screen-text.js'
import { type TextCell, attributeCell, styleCell, textCell, writeAttribute, writeHidden, writeStyle, writeText } from './dom-write.js'
import type { UiLanguage, UiMessageText } from '../domain/ui-language.js'
import { inheritUiLanguage, uiLanguageForElement, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import { ScreenIdentifierSchema } from '../screens/values.js'
import type { ScreenStringKey } from '../screens/strings.js'
import type { SettingsTab } from '../domain/ui-overlay.js'
import { setScreenIdentity } from '../screens/screen-root.js'

type Styles = Readonly<Record<string, string>>
const setStyles = (element: DomElement, styles: Styles): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

export type { ChoiceId, ChoiceValues, SliderId, ToggleId }

/** A settings row, or one of the two blocks of the controls tab. */
export type SettingRowId = SettingsItem['id'] | 'keys' | 'gamepad'

/** One row of the key list. `key` is empty while the action has no key. */
export type KeyRow = {
  readonly action: UiMessageText
  readonly key: UiMessageText
  /** The row waits for the next key press. The host owns the capture, including Escape and Delete. */
  readonly listening: boolean
  readonly conflict: boolean
}
export type KeyConflict = { readonly 'a': UiMessageText; readonly 'b': UiMessageText; readonly key: UiMessageText }

type Common = {
  readonly sliders: Readonly<Record<SliderId, ScreenQuantity>>
  readonly toggles: Readonly<Record<ToggleId, boolean>>
  readonly choices: Readonly<ChoiceValues>
  /** What the search box holds. The view filters by it and highlights the match. */
  readonly query: UiMessageText
  /** The render distance suggested for this device. */
  readonly suggestedDistance: ScreenQuantity
  readonly keys: ReadonlyArray<KeyRow>
  readonly conflict: KeyConflict | null
  readonly gamepadConnected: boolean
  /** Only the host of a shared world changes its difficulty. */
  readonly difficultyLocked: boolean
  /** False after a failed save. */
  readonly saved: boolean
  /** The rows the host implements. A tab without any of them is hidden. Absent shows every row. */
  readonly rows?: ReadonlyArray<SettingRowId>
}

/** The two S12 states: opened from the title (no Game tab) or from the pause menu. */
export type SettingsScreenModel =
  | (Common & { readonly from: 'title'; readonly tab: Exclude<SettingsTab, 'game'> })
  | (Common & { readonly from: 'pause'; readonly tab: SettingsTab })

/** Each choice id pairs only with its own values. */
type ChoiceChanges = { readonly [Id in ChoiceId]: { readonly id: Id; readonly value: ChoiceValues[Id] } }
export type ChoiceChange = ChoiceChanges[ChoiceId]
const CHOICE_CHANGES: { readonly [Id in ChoiceId]: (value: ChoiceValues[Id]) => ChoiceChanges[Id] } = {
  colorblind: (value) => ({ id: 'colorblind', value }),
  difficulty: (value) => ({ id: 'difficulty', value }),
  language: (value) => ({ id: 'language', value }),
  quality: (value) => ({ id: 'quality', value }),
  uiScale: (value) => ({ id: 'uiScale', value }),
}
const choiceChange = <Id extends ChoiceId>(id: Id, value: ChoiceValues[Id]): ChoiceChanges[Id] => CHOICE_CHANGES[id](value)

export type SettingChange =
  | { readonly id: SliderId; readonly value: ScreenQuantity }
  | { readonly id: ToggleId; readonly value: boolean }
  | ChoiceChange

export type SettingsScreenCallbacks = {
  readonly change: (change: SettingChange) => void
  readonly selectTab: (tab: SettingsTab) => void
  readonly search: (query: UiMessageText) => void
  readonly back: () => void
  readonly resetTab: () => void
  /** The index of the key row that was activated. */
  readonly rebind: (row: ScreenQuantity) => void
  readonly showGuideAgain: () => void
}

export type SettingsScreenView = {
  readonly root: DomElement
  readonly render: (model: SettingsScreenModel | undefined) => void
  /** The overlay stack as the UI QA observer reads it. */
  readonly overlayTags: () => ReadonlyArray<'settings'>
  readonly destroy: () => void
}

type Context = { readonly factory: DomElementFactory; readonly root: DomElement; readonly callbacks: SettingsScreenCallbacks }
type Cell = ReturnType<typeof attributeCell>
type Label = { readonly pre: TextCell; readonly hit: TextCell; readonly post: TextCell }
type Control = (model: SettingsScreenModel) => void
type Row = { readonly item: SettingsItem; readonly hidden: Cell; readonly label: Label; readonly render: Control | null }
type Rows<Item> = { readonly rows: Array<Item>; readonly make: (index: number) => Item }

const decodeIdentifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const ZERO = 0
const ONE = 1
const NOT_FOUND = -1
const TAGS: Readonly<Record<'false' | 'true', ReadonlyArray<'settings'>>> = { false: [], true: ['settings'] }
const UNIT_SUFFIX: Readonly<Record<'degrees' | 'percent', string>> = { degrees: '°', percent: '%' }
const GLYPHS: Readonly<Record<'false' | 'true', string>> = { false: '○', true: '●' }
const TAB_INDEX: Readonly<Record<'false' | 'true', string>> = { false: '-1', true: '0' }
const BUTTON_STYLES = { 'background-color': PALETTE_VAR.surfaceRaised, border: `2px solid ${PALETTE_VAR.slotBorder}`, color: PALETTE_VAR.screenText, 'font-family': 'inherit', 'font-size': '16px', 'min-height': '48px', 'min-width': '48px', padding: '0 16px' } as const
const HIT_STYLES = { color: PALETTE_VAR.statusBusy, 'text-decoration': 'underline' } as const
const SMALL = { 'font-size': '13px', margin: '4px 0 0' } as const

type ElementOptions = { readonly parent: DomElement; readonly tag: string; readonly styles: Styles }
const createElement = (ctx: Context, options: ElementOptions): DomElement => {
  const element = ctx.factory.createElement(options.tag)
  inheritUiLanguage(ctx.root, element)
  setStyles(element, options.styles)
  options.parent.appendChild(element)
  return element
}

type ButtonOptions = { readonly parent: DomElement; readonly name: string; readonly action: () => void }
const createButton = (ctx: Context, options: ButtonOptions): DomInteractiveElement => {
  const button = ctx.factory.createElement('button')
  inheritUiLanguage(ctx.root, button)
  button.setAttribute('type', 'button')
  button.setAttribute('data-testid', `btn-S12-${options.name}`)
  setStyles(button, BUTTON_STYLES)
  button.addEventListener('click', options.action)
  options.parent.appendChild(button)
  return button
}

type NoteOptions = { readonly parent: DomElement; readonly key: ScreenStringKey; readonly styles: Styles }
const createNote = (ctx: Context, options: NoteOptions): { readonly element: DomElement; readonly hidden: Cell } => {
  const element = createElement(ctx, { parent: options.parent, styles: options.styles, tag: 'p' })
  writeLocalizedTextUsing(textCell(element), (language) => screenText(options.key, language))
  return { element, hidden: attributeCell(element, 'hidden') }
}

const ensureRows = <Item>(source: Rows<Item>, length: number): ReadonlyArray<Item> => {
  while (source.rows.length < length) { source.rows.push(source.make(source.rows.length)) }
  return source.rows
}

/** ---- label with the search hit marked ---- */
type Pieces = { readonly pre: string; readonly hit: string; readonly post: string }
const splitAt = (text: string, query: string): Pieces => {
  const index = text.toLowerCase().indexOf(query.toLowerCase())
  if (query === '' || index === NOT_FOUND) { return { hit: '', post: '', pre: text } }
  return { hit: text.slice(index, index + query.length), post: text.slice(index + query.length), pre: text.slice(ZERO, index) }
}

type LabelOptions = { readonly parent: DomElement; readonly id: string }
const createLabel = (ctx: Context, options: LabelOptions): Label => {
  const label = createElement(ctx, { parent: options.parent, styles: { 'font-weight': '700' }, tag: 'span' })
  label.setAttribute('id', `S12-label-${options.id}`)
  const pre = createElement(ctx, { parent: label, styles: {}, tag: 'span' })
  const hit = createElement(ctx, { parent: label, styles: HIT_STYLES, tag: 'span' })
  const post = createElement(ctx, { parent: label, styles: {}, tag: 'span' })
  return { hit: textCell(hit), post: textCell(post), pre: textCell(pre) }
}

const writeLabel = (label: Label, key: ScreenStringKey, query: UiMessageText): void => {
  const piece = (name: keyof Pieces) => (language: UiLanguage): UiMessageText => messageText(splitAt(screenText(key, language), query)[name])
  writeLocalizedTextUsing(label.pre, piece('pre'))
  writeLocalizedTextUsing(label.hit, piece('hit'))
  writeLocalizedTextUsing(label.post, piece('post'))
}

const matches = (item: SettingsItem, query: UiMessageText, language: UiLanguage): boolean => {
  const keys: Array<ScreenStringKey> = [item.label]
  if ('desc' in item && typeof item.desc !== 'undefined') { keys.push(item.desc) }
  return keys.some((key) => screenText(key, language).toLowerCase().includes(query.toLowerCase()))
}

/** ---- controls ---- */
type Slot = { readonly row: DomElement; readonly line: DomElement }

const createSlider = (ctx: Context, item: SliderItem, slot: Slot): Control => {
  const value = createElement(ctx, { parent: slot.line, styles: { 'margin-left': 'auto', 'min-width': '96px', 'text-align': 'right' }, tag: 'span' })
  const input: DomInputElement = ctx.factory.createElement('input')
  inheritUiLanguage(ctx.root, input)
  for (const [name, text] of Object.entries({ 'aria-labelledby': `S12-label-${item.id}`, 'data-testid': `slider-S12-${item.id}`, max: String(item.max), min: String(item.min), step: '1', type: 'range' })) { input.setAttribute(name, text) }
  setStyles(input, { 'box-sizing': 'border-box', 'min-height': '44px', width: '100%' })
  input.addEventListener('input', () => ctx.callbacks.change({ id: item.id, value: quantity(Number(input.value)) }))
  slot.row.appendChild(input)
  const display = textCell(value)
  return (model) => {
    const current = model.sliders[item.id]
    if (input.value !== String(current)) { input.value = String(current) }
    if (item.unit === 'chunks') { writeLocalizedTextUsing(display, (language) => screenText('settings.renderDistanceValue', language, { 'n': current })); return }
    writeText(display, `${current}${UNIT_SUFFIX[item.unit]}`)
  }
}

const withHint = (ctx: Context, item: SliderItem, slot: Slot): Control => {
  const control = createSlider(ctx, item, slot)
  if (item.id !== 'renderDistance') { return control }
  const hint = textCell(createElement(ctx, { parent: slot.row, styles: SMALL, tag: 'p' }))
  return (model) => {
    control(model)
    writeLocalizedTextUsing(hint, (language) => screenText('settings.renderDistanceHint', language, { 'n': model.suggestedDistance }))
  }
}

const BORDERS = { false: 'slotBorder', true: 'statusOk' } as const
const SWITCH_KEYS: Readonly<Record<'false' | 'true', ScreenStringKey>> = { false: 'common.off', true: 'common.on' }

type SwitchParts = { readonly border: ReturnType<typeof styleCell>; readonly checked: Cell; readonly text: TextCell }
const writeSwitch = (parts: SwitchParts, current: boolean): void => {
  writeAttribute(parts.checked, `${current}`)
  writeStyle(parts.border, PALETTE_VAR[BORDERS[`${current}`]])
  writeLocalizedTextUsing(parts.text, (language) => messageText(`${GLYPHS[`${current}`]} ${screenText(SWITCH_KEYS[`${current}`], language)}`))
}

const createToggle = (ctx: Context, item: ToggleItem, slot: Slot): Control => {
  const state = { current: false }
  const button = createButton(ctx, { action: () => ctx.callbacks.change({ id: item.id, value: !state.current }), name: `toggle-${item.id}`, parent: slot.line })
  for (const [name, text] of Object.entries({ 'aria-labelledby': `S12-label-${item.id}`, 'data-testid': `toggle-S12-${item.id}`, role: 'switch' })) { button.setAttribute(name, text) }
  setStyles(button, { 'margin-left': 'auto' })
  const parts: SwitchParts = { border: styleCell(button, 'border-color'), checked: attributeCell(button, 'aria-checked'), text: textCell(button) }
  return (model) => { state.current = model.toggles[item.id]; writeSwitch(parts, state.current) }
}

type Option<Id extends ChoiceId = ChoiceId> = ChoiceItem<Id>['options'][number]
const optionName = (option: Option, language: UiLanguage): UiMessageText => {
  if ('label' in option) { return screenText(option.label, language) }
  return option.name
}

type ChoiceButton = { readonly option: Option; readonly checked: Cell; readonly border: ReturnType<typeof styleCell>; readonly disabled: Cell; readonly text: TextCell }
const createChoiceButton = <Id extends ChoiceId>(ctx: Context, item: ChoiceItem<Id>, slot: Slot & { readonly group: DomElement }): (option: Option<Id>) => ChoiceButton => (option) => {
  const button = createButton(ctx, { action: () => ctx.callbacks.change(choiceChange(item.id, option.value)), name: `${item.id}-${option.value}`, parent: slot.group })
  button.setAttribute('role', 'radio')
  if (item.id === 'language') { button.setAttribute('lang', option.value) }
  return { border: styleCell(button, 'border-color'), checked: attributeCell(button, 'aria-checked'), disabled: attributeCell(button, 'disabled'), option, text: textCell(button) }
}

type ChoiceState = { readonly selected: boolean; readonly locked: boolean }
const writeChoiceButton = (button: ChoiceButton, state: ChoiceState): void => {
  writeAttribute(button.checked, `${state.selected}`)
  writeHidden(button.disabled, state.locked)
  writeStyle(button.border, PALETTE_VAR[BORDERS[`${state.selected}`]])
  writeLocalizedTextUsing(button.text, (language) => messageText(`${GLYPHS[`${state.selected}`]} ${optionName(button.option, language)}`))
}

const createChoice = <Id extends ChoiceId>(ctx: Context, item: ChoiceItem<Id>, slot: Slot): Control => {
  const group = createElement(ctx, { parent: slot.row, styles: { display: 'flex', 'flex-wrap': 'wrap', gap: '8px', 'margin-top': '8px' }, tag: 'div' })
  group.setAttribute('role', 'radiogroup')
  group.setAttribute('aria-labelledby', `S12-label-${item.id}`)
  const buttons = item.options.map(createChoiceButton(ctx, item, { ...slot, group }))
  const locked = createNote(ctx, { key: 'settings.difficultyHostOnly', parent: slot.row, styles: SMALL })
  return (model) => {
    const lockedNow = item.id === 'difficulty' && model.difficultyLocked
    writeHidden(locked.hidden, !lockedNow)
    for (const button of buttons) { writeChoiceButton(button, { locked: lockedNow, selected: model.choices[item.id] === button.option.value }) }
  }
}



const createAction = (ctx: Context, item: ActionItem, slot: Slot): null => {
  const button = createButton(ctx, { action: ctx.callbacks.showGuideAgain, name: item.id, parent: slot.line })
  writeLocalizedTextUsing(textCell(button), (language) => screenText(item.button, language))
  setStyles(button, { 'margin-left': 'auto' })
  return null
}

const createValue = (ctx: Context, item: NoteItem, slot: Slot): null => {
  const value = createElement(ctx, { parent: slot.line, styles: { 'margin-left': 'auto' }, tag: 'span' })
  writeLocalizedTextUsing(textCell(value), (language) => screenText(item.value, language))
  return null
}

const createExtra = (ctx: Context, item: SettingsItem, slot: Slot): Control | null => {
  if (item.kind === 'slider') { return withHint(ctx, item, slot) }
  if (item.kind === 'toggle') { return createToggle(ctx, item, slot) }
  if (item.kind === 'choice') { return createChoice(ctx, item, slot) }
  if (item.kind === 'action') { return createAction(ctx, item, slot) }
  return createValue(ctx, item, slot)
}

const createRow = (ctx: Context, parent: DomElement, item: SettingsItem): Row => {
  const row = createElement(ctx, { parent, styles: { margin: '16px 0' }, tag: 'div' })
  const line = createElement(ctx, { parent: row, styles: { 'align-items': 'center', display: 'flex', gap: '12px' }, tag: 'div' })
  const label = createLabel(ctx, { id: item.id, parent: line })
  const render = createExtra(ctx, item, { line, row })
  if ('desc' in item && typeof item.desc !== 'undefined') { createNote(ctx, { key: item.desc, parent: row, styles: SMALL }) }
  return { hidden: attributeCell(row, 'hidden'), item, label, render }
}

/** ---- keys and gamepad ---- */
type KeyLine = { readonly hidden: Cell; readonly action: TextCell; readonly text: TextCell; readonly border: ReturnType<typeof styleCell> }
const createKeyLine = (ctx: Context, list: DomElement, index: number): KeyLine => {
  const item = createElement(ctx, { parent: list, styles: { margin: '4px 0' }, tag: 'li' })
  const line = createElement(ctx, { parent: item, styles: { 'align-items': 'center', display: 'flex', gap: '12px', 'justify-content': 'space-between' }, tag: 'div' })
  const action = createElement(ctx, { parent: line, styles: {}, tag: 'span' })
  const button = createButton(ctx, { action: () => ctx.callbacks.rebind(quantity(index)), name: `key-${index}`, parent: line })
  return { action: textCell(action), border: styleCell(button, 'border-color'), hidden: attributeCell(item, 'hidden'), text: textCell(button) }
}

const createKeys = (ctx: Context, parent: DomElement) => {
  const block = createElement(ctx, { parent, styles: { margin: '24px 0' }, tag: 'div' })
  const title = createElement(ctx, { parent: block, styles: { 'font-size': '18px', margin: '0' }, tag: 'h2' })
  writeLocalizedTextUsing(textCell(title), (language) => screenText('settings.keys', language))
  createNote(ctx, { key: 'settings.keyHelp', parent: block, styles: SMALL })
  const conflict = createElement(ctx, { parent: block, styles: { color: PALETTE_VAR.statusWarn, margin: '8px 0 0' }, tag: 'p' })
  conflict.setAttribute('role', 'alert')
  const list = createElement(ctx, { parent: block, styles: { 'list-style': 'none', margin: '8px 0 0', padding: '0' }, tag: 'ul' })
  const lines: Rows<KeyLine> = { make: (index) => createKeyLine(ctx, list, index), rows: [] }
  return { conflict: textCell(conflict), hidden: attributeCell(block, 'hidden'), lines }
}

const createGamepad = (ctx: Context, parent: DomElement) => {
  const block = createElement(ctx, { parent, styles: { margin: '24px 0 0' }, tag: 'div' })
  const title = createElement(ctx, { parent: block, styles: { 'font-size': '18px', margin: '0' }, tag: 'h2' })
  writeLocalizedTextUsing(textCell(title), (language) => screenText('settings.gamepad', language))
  const none = createNote(ctx, { key: 'settings.gamepadNone', parent: block, styles: SMALL })
  return { hidden: attributeCell(block, 'hidden'), none: none.hidden }
}

const conflictText = (conflict: SettingsScreenModel['conflict'], language: UiLanguage): UiMessageText => {
  if (conflict === null) { return messageText('') }
  return screenText('settings.keyConflict', language, { 'a': conflict.a, 'b': conflict.b, key: conflict.key })
}

const KEY_BORDERS = { conflict: 'statusWarn', listening: 'screenText', plain: 'slotBorder' } as const
const keyState = (row: KeyRow): keyof typeof KEY_BORDERS => {
  if (row.listening) { return 'listening' }
  if (row.conflict) { return 'conflict' }
  return 'plain'
}

const keyText = (row: KeyRow, language: UiLanguage): UiMessageText => {
  if (row.listening) { return screenText('common.pressKey', language) }
  if (row.key === '') { return screenText('settings.keyUnbound', language) }
  return row.key
}

const writeKeyLine = (line: KeyLine, row: KeyRow | null): void => {
  writeHidden(line.hidden, row === null)
  if (row === null) { return }
  writeText(line.action, row.action)
  writeStyle(line.border, PALETTE_VAR[KEY_BORDERS[keyState(row)]])
  writeLocalizedTextUsing(line.text, (language) => keyText(row, language))
}

type KeysParts = ReturnType<typeof createKeys>
const renderKeys = (keys: KeysParts, model: SettingsScreenModel): void => {
  const lines = ensureRows(keys.lines, model.keys.length)
  for (const [index, line] of lines.entries()) { writeKeyLine(line, model.keys[index] ?? null) }
  const { conflict } = model
  writeLocalizedTextUsing(keys.conflict, (language) => conflictText(conflict, language))
}

/** ---- chrome ---- */
const VISUALLY_HIDDEN = { border: '0', clip: 'rect(0 0 0 0)', height: '1px', margin: '-1px', overflow: 'hidden', padding: '0', position: 'absolute', width: '1px' } as const

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  setScreenIdentity(root, decodeIdentifier('S12'), decodeIdentifier('title'))
  for (const [name, value] of Object.entries({ 'aria-labelledby': 'S12-title', 'aria-modal': 'true', 'data-mx-ui': 'S12', hidden: '', role: 'dialog' })) { root.setAttribute(name, value) }
  declarePalette(root)
  setStyles(root, { 'background-color': PALETTE_VAR.surface, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', 'max-height': '100%', 'overflow-y': 'auto', padding: '16px' })
  parent.appendChild(root)
  return root
}

const createSearchInput = (ctx: Context, header: DomElement): DomInputElement => {
  const search: DomInputElement = ctx.factory.createElement('input')
  inheritUiLanguage(ctx.root, search)
  for (const [name, value] of Object.entries({ autocomplete: 'off', 'data-testid': 'search-S12', id: 'S12-search', type: 'search' })) { search.setAttribute(name, value) }
  setStyles(search, { 'background-color': PALETTE_VAR.scrim, border: `2px solid ${PALETTE_VAR.slotBorder}`, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, flex: '1 1 160px', 'font-family': 'inherit', 'font-size': '16px', 'min-height': '44px', 'min-width': '0', padding: '0 12px' })
  search.addEventListener('input', () => ctx.callbacks.search(messageText(search.value)))
  header.appendChild(search)
  return search
}

const createSearch = (ctx: Context, header: DomElement): DomInputElement => {
  const label = createElement(ctx, { parent: header, styles: VISUALLY_HIDDEN, tag: 'label' })
  label.setAttribute('for', 'S12-search')
  writeLocalizedTextUsing(textCell(label), (language) => screenText('settings.search', language))
  return createSearchInput(ctx, header)
}

const createHeader = (ctx: Context) => {
  const header = createElement(ctx, { parent: ctx.root, styles: { 'align-items': 'center', display: 'flex', 'flex-wrap': 'wrap', gap: '12px' }, tag: 'div' })
  const back = createButton(ctx, { action: ctx.callbacks.back, name: 'back', parent: header })
  writeLocalizedTextUsing(textCell(back), (language) => screenText('common.back', language))
  const title = createElement(ctx, { parent: header, styles: { 'font-family': 'DotGothic16, monospace', 'font-size': '32px', 'font-weight': '400', margin: '0' }, tag: 'h1' })
  title.setAttribute('id', 'S12-title')
  writeLocalizedTextUsing(textCell(title), (language) => screenText('settings.title', language))
  return { back, search: createSearch(ctx, header) }
}

type TabParts = { readonly tab: SettingsTab; readonly button: DomInteractiveElement; readonly hidden: Cell; readonly selected: Cell; readonly tabIndex: Cell }
type TabState = { visible: ReadonlyArray<TabParts> }
const ARROW_OFFSETS: Readonly<Record<string, number>> = { ArrowDown: ONE, ArrowUp: -ONE }

const moveTab = (ctx: Context, state: TabState, tab: SettingsTab): ((event: Event) => void) => (event) => {
  const offset = ARROW_OFFSETS[String(Reflect.get(event, 'key'))]
  if (typeof offset === 'undefined') { return }
  event.preventDefault()
  const { length } = state.visible
  const target = (state.visible.findIndex((part) => part.tab === tab) + offset + length) % length
  for (const [position, part] of state.visible.entries()) { if (position === target) { ctx.callbacks.selectTab(part.tab); part.button.focus({ preventScroll: true }) } }
}

const createTabs = (ctx: Context, parent: DomElement, state: TabState): ReadonlyArray<TabParts> => {
  const list = createElement(ctx, { parent, styles: { display: 'flex', flex: '0 1 220px', 'flex-direction': 'column', gap: '4px', 'min-width': '0' }, tag: 'div' })
  list.setAttribute('role', 'tablist')
  list.setAttribute('aria-orientation', 'vertical')
  return SETTINGS_TABS.map(({ label, tab }) => {
    const button = createButton(ctx, { action: () => ctx.callbacks.selectTab(tab), name: `tab-${tab}`, parent: list })
    for (const [name, value] of Object.entries({ id: `S12-tab-${tab}`, role: 'tab' })) { button.setAttribute(name, value) }
    setStyles(button, { 'text-align': 'left' })
    button.addEventListener('keydown', moveTab(ctx, state, tab))
    writeLocalizedTextUsing(textCell(button), (language) => screenText(label, language))
    return { button, hidden: attributeCell(button, 'hidden'), selected: attributeCell(button, 'aria-selected'), tab, tabIndex: attributeCell(button, 'tabindex') }
  })
}

const KEYS_AT = SETTINGS_ITEMS.findIndex((item) => item.id === 'stickSensitivity')

const createPanel = (ctx: Context, parent: DomElement) => {
  const panel = createElement(ctx, { parent, styles: { flex: '1 1 280px', 'min-width': '0' }, tag: 'div' })
  panel.setAttribute('role', 'tabpanel')
  const head = SETTINGS_ITEMS.slice(ZERO, KEYS_AT).map((item) => createRow(ctx, panel, item))
  const keys = createKeys(ctx, panel)
  const gamepad = createGamepad(ctx, panel)
  const tail = SETTINGS_ITEMS.slice(KEYS_AT).map((item) => createRow(ctx, panel, item))
  const empty = createNote(ctx, { key: 'common.noResults', parent: panel, styles: { margin: '16px 0' } })
  return { empty: empty.hidden, gamepad, keys, labelledBy: attributeCell(panel, 'aria-labelledby'), rows: [...head, ...tail] }
}

const STATUS_KEYS: Readonly<Record<'false' | 'true', ScreenStringKey>> = { false: 'common.saveFailed', true: 'common.saved' }
const STATUS_COLORS = { false: 'statusWarn', true: 'inkMuted' } as const

const createFooter = (ctx: Context) => {
  const footer = createElement(ctx, { parent: ctx.root, styles: { 'align-items': 'center', display: 'flex', 'flex-wrap': 'wrap', gap: '12px', 'margin-top': '16px' }, tag: 'div' })
  const reset = createButton(ctx, { action: ctx.callbacks.resetTab, name: 'reset', parent: footer })
  writeLocalizedTextUsing(textCell(reset), (language) => screenText('common.resetTab', language))
  const status = createElement(ctx, { parent: footer, styles: { margin: '0' }, tag: 'p' })
  status.setAttribute('role', 'status')
  return { color: styleCell(status, 'color'), status: textCell(status) }
}

const closedCell = (root: DomElement): Cell => {
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  return hidden
}

const createParts = (factory: DomElementFactory, parent: DomElement, callbacks: SettingsScreenCallbacks) => {
  const root = createRoot(factory, parent)
  const ctx: Context = { callbacks, factory, root }
  const header = createHeader(ctx)
  const body = createElement(ctx, { parent: root, styles: { display: 'flex', 'flex-wrap': 'wrap', gap: '24px', 'margin-top': '16px' }, tag: 'div' })
  const state: TabState = { visible: [] }
  const tabs = createTabs(ctx, body, state)
  const panel = createPanel(ctx, body)
  const footer = createFooter(ctx)
  return { footer, header, hidden: closedCell(root), panel, root, state, stateCell: attributeCell(root, 'data-screen-state'), tabs }
}
type Parts = ReturnType<typeof createParts>

const offered = (id: SettingRowId, model: SettingsScreenModel): boolean => model.rows?.includes(id) ?? true

const blockShown = (id: 'keys' | 'gamepad', tab: SettingsTab, model: SettingsScreenModel): boolean =>
  tab === 'controls' && model.query === '' && offered(id, model)

const rowShown = (item: SettingsItem, model: SettingsScreenModel, language: UiLanguage): boolean =>
  item.tab === model.tab && offered(item.id, model) && (model.query === '' || matches(item, model.query, language))

const tabShown = (tab: SettingsTab, model: SettingsScreenModel, language: UiLanguage): boolean => {
  if (model.from === 'title' && tab === 'game') { return false }
  return blockShown('keys', tab, model) || blockShown('gamepad', tab, model) ||
    SETTINGS_ITEMS.some((item) => item.tab === tab && offered(item.id, model) && (model.query === '' || matches(item, model.query, language)))
}

const renderTabs = (parts: Parts, model: SettingsScreenModel, language: UiLanguage): void => {
  const shown = parts.tabs.filter((part) => tabShown(part.tab, model, language))
  parts.state.visible = shown
  const selectedShown = shown.some((part) => part.tab === model.tab)
  for (const part of parts.tabs) {
    const stop = part.tab === model.tab || (!selectedShown && part === shown[ZERO])
    writeHidden(part.hidden, !shown.includes(part))
    writeAttribute(part.selected, `${part.tab === model.tab}`)
    writeAttribute(part.tabIndex, TAB_INDEX[`${stop}`])
  }
}

const renderRow = (row: Row, model: SettingsScreenModel, language: UiLanguage): boolean => {
  const shown = rowShown(row.item, model, language)
  writeHidden(row.hidden, !shown)
  writeLabel(row.label, row.item.label, model.query)
  if (row.render !== null) { row.render(model) }
  return shown
}

const renderRows = (parts: Parts, model: SettingsScreenModel, language: UiLanguage): void => {
  const shown = parts.panel.rows.map((row) => renderRow(row, model, language))
  const keys = blockShown('keys', model.tab, model)
  const gamepad = blockShown('gamepad', model.tab, model)
  writeHidden(parts.panel.keys.hidden, !keys)
  writeHidden(parts.panel.gamepad.hidden, !gamepad)
  writeHidden(parts.panel.gamepad.none, model.gamepadConnected)
  writeHidden(parts.panel.empty, keys || gamepad || shown.includes(true))
}

const renderFooter = (parts: Parts, model: SettingsScreenModel): void => {
  const flag = `${model.saved}` as const
  writeLocalizedTextUsing(parts.footer.status, (language) => screenText(STATUS_KEYS[flag], language))
  writeStyle(parts.footer.color, PALETTE_VAR[STATUS_COLORS[flag]])
}

const focusTab = (parts: Parts, tab: SettingsTab): void => {
  for (const part of parts.tabs.filter((candidate) => candidate.tab === tab)) { part.button.focus({ preventScroll: true }) }
}

// Which tabs have content at all, whatever is being searched for.
const tabOffered = (tab: SettingsTab, model: SettingsScreenModel): boolean =>
  (tab === 'controls' && (offered('keys', model) || offered('gamepad', model))) ||
  SETTINGS_ITEMS.some((item) => item.tab === tab && offered(item.id, model))

const isTitleTab = (tab: SettingsTab): tab is Exclude<SettingsTab, 'game'> => tab !== 'game'

// A host may open a tab whose rows it does not offer. The first tab with content is shown in its place.
const offeredTab = (model: SettingsScreenModel): SettingsScreenModel => {
  if (tabOffered(model.tab, model)) { return model }
  const tabs = SETTINGS_TABS.map((entry) => entry.tab)
  if (model.from === 'pause') { return { ...model, tab: tabs.find((tab) => tabOffered(tab, model)) ?? model.tab } }
  return { ...model, tab: tabs.filter(isTitleTab).find((tab) => tabOffered(tab, model)) ?? model.tab }
}

// Writing the same value again would move the caret of a player who is typing.
const syncSearch = (parts: Parts, query: SettingsScreenModel['query']): void => {
  if (parts.header.search.value !== query) { parts.header.search.value = query }
}

const renderSettings = (parts: Parts, requested: SettingsScreenModel): void => {
  const language = uiLanguageForElement(parts.root)
  const model = offeredTab(requested)
  renderTabs(parts, model, language)
  renderKeys(parts.panel.keys, model)
  renderRows(parts, model, language)
  renderFooter(parts, model)
  writeAttribute(parts.stateCell, model.from)
  writeAttribute(parts.panel.labelledBy, `S12-tab-${model.tab}`)
  syncSearch(parts, model.query)
  writeHidden(parts.hidden, false)
}

/** The settings screen: tabs, search, controls, the key list, and the reset and save status. */
export const createSettingsScreenView = (factory: DomElementFactory, parent: DomElement, callbacks: SettingsScreenCallbacks): SettingsScreenView => {
  const parts = createParts(factory, parent, callbacks)
  let shown = false
  return {
    destroy: () => { writeHidden(parts.hidden, true); shown = false },
    overlayTags: () => TAGS[`${shown}`],
    render: (model) => {
      if (typeof model === 'undefined') { writeHidden(parts.hidden, true); shown = false; return }
      renderSettings(parts, model)
      if (!shown) { focusTab(parts, offeredTab(model).tab) }
      shown = true
    },
    root: parts.root,
  }
}
