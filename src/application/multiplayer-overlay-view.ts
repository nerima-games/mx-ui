import type { DomElement, DomElementFactory, DomInputElement, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type ScreenQuantity, messageText, quantity, screenText } from './screen-text.js'
import { type TextCell, attributeCell, styleCell, textCell, writeAttribute, writeHidden, writeStyle, writeText } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import { ScreenIdentifierSchema } from '../screens/values.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import type { UiLanguage, UiMessageText } from '../domain/ui-language.js'
import type { UiQaOverlayTag } from '../domain/ui-qa.js'
import { setScreenIdentity } from '../screens/screen-root.js'

type Styles = Readonly<Record<string, string>>
const setStyles = (element: DomElement, styles: Styles): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

/** Who said it. Join and leave lines use `join`, deaths use `death`, advancements use `progress`. */
export type ChatTone = 'player' | 'join' | 'death' | 'progress'
export type ChatLine = {
  readonly tone: ChatTone
  /** The speaker. Only a `player` line shows it. */
  readonly name: UiMessageText
  readonly text: UiMessageText
  /** The server refused or lost the message; the line offers a retry. */
  readonly failed: boolean
}
export type Participant = {
  readonly name: UiMessageText
  readonly you: boolean
  readonly host: boolean
  readonly respawning: boolean
  /** Response time in milliseconds. The row of this client falls back to the model's `latency`. */
  readonly latency?: ScreenQuantity
}

/**
 * The four S19 states. `latency` is the response time of this client's own connection in milliseconds.
 * The list shows a quality mark only on rows that have a response time. Without `max` the title has no capacity.
 */
export type MultiplayerOverlayModel =
  | { readonly state: 'typing'; readonly lines: ReadonlyArray<ChatLine>; readonly rateLimited: boolean }
  | { readonly state: 'playerList'; readonly server: UiMessageText; readonly max?: ScreenQuantity; readonly participants: ReadonlyArray<Participant>; readonly latency: ScreenQuantity }
  | { readonly state: 'unstable'; readonly latency: ScreenQuantity }
  | { readonly state: 'disconnected'; readonly attempt: ScreenQuantity; readonly gaveUp: boolean }

export type MultiplayerOverlayCallbacks = {
  /** A non-empty message, trimmed. Never called while an IME is composing. */
  readonly send: (text: UiMessageText) => void
  /** Escape in the input. The draft stays in the input. */
  readonly close: () => void
  /** The index of a failed line in the last `typing` model. */
  readonly retry: (line: ScreenQuantity) => void
  readonly reconnectNow: () => void
  readonly quitToTitle: () => void
}

export type MultiplayerOverlayView = {
  readonly root: DomElement
  readonly render: (model: MultiplayerOverlayModel | undefined) => void
  /** The overlay stack as the UI QA observer reads it. An unstable connection opens no overlay. */
  readonly overlayTags: () => ReadonlyArray<UiQaOverlayTag>
  readonly destroy: () => void
}

type State = MultiplayerOverlayModel['state']
type Model<Name extends State> = Extract<MultiplayerOverlayModel, { readonly state: Name }>

const decodeIdentifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const ZERO = 0
const BACK = -1
const FORWARD = 1
const MAX_LENGTH = 256
const HISTORY_LIMIT = 20
const IME_KEY_CODE = 229
const NAME_HASH_FACTOR = 31
const GOOD_MS = 150
const FAIR_MS = 400
const FULL_HEIGHT = 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))'
const NAME_COLORS: ReadonlyArray<string> = [
  PALETTE_VAR.playerName1, PALETTE_VAR.playerName2, PALETTE_VAR.playerName3, PALETTE_VAR.playerName4,
  PALETTE_VAR.playerName5, PALETTE_VAR.playerName6, PALETTE_VAR.playerName7, PALETTE_VAR.playerName8,
]
const TONE_COLORS: Readonly<Record<ChatTone, string>> = {
  death: PALETTE_VAR.statusAlert,
  join: PALETTE_VAR.statusWarn,
  player: PALETTE_VAR.screenText,
  progress: PALETTE_VAR.inkMuted,
}
const TITLE_KEYS: Readonly<Record<'false' | 'true', ScreenStringKey>> = { false: 'net.lost.title', true: 'net.lost.gaveUp' }
const OVERLAY_TAGS: Readonly<Record<State, ReadonlyArray<UiQaOverlayTag>>> = {
  disconnected: ['disconnected'],
  playerList: ['playerList'],
  typing: ['chat'],
  unstable: [],
}
const PANEL_STYLES = { 'background-color': PALETTE_VAR.scrim, border: `2px solid ${PALETTE_VAR.slotBorder}`, 'box-sizing': 'border-box', padding: '12px 16px' } as const
const BUTTON_STYLES = { 'background-color': PALETTE_VAR.surfaceRaised, border: `2px solid ${PALETTE_VAR.slotBorder}`, color: PALETTE_VAR.screenText, 'font-family': 'inherit', 'font-size': '16px', 'min-height': '48px', 'min-width': '48px', padding: '0 24px', 'pointer-events': 'auto' } as const

/** A player keeps one colour: the name decides it, so every client agrees. */
const nameColor = (name: UiMessageText): string => {
  let hash = ZERO
  for (let index = ZERO; index < name.length; index += FORWARD) { hash = (hash * NAME_HASH_FACTOR + name.charCodeAt(index)) % NAME_COLORS.length }
  return NAME_COLORS.filter((_color, position) => position === hash).join('')
}

type Step = typeof BACK | typeof FORWARD
type LatencyBand = { readonly color: string; readonly glyph: string; readonly lagging: boolean }
const bandFor = (latency: number): LatencyBand => {
  if (latency < GOOD_MS) { return { color: PALETTE_VAR.statusOk, glyph: '●', lagging: false } }
  if (latency < FAIR_MS) { return { color: PALETTE_VAR.statusWarn, glyph: '▲', lagging: false } }
  return { color: PALETTE_VAR.statusAlert, glyph: '■', lagging: true }
}

type ElementOptions = { readonly parent: DomElement; readonly tag: string; readonly styles: Styles }
const createElement = (factory: DomElementFactory, root: DomElement, options: ElementOptions): DomElement => {
  const element = factory.createElement(options.tag)
  inheritUiLanguage(root, element)
  setStyles(element, options.styles)
  options.parent.appendChild(element)
  return element
}

type LabelOptions = { readonly parent: DomElement; readonly key: ScreenStringKey; readonly styles: Styles }
const createLabel = (factory: DomElementFactory, root: DomElement, options: LabelOptions): DomElement => {
  const label = createElement(factory, root, { parent: options.parent, styles: options.styles, tag: 'span' })
  writeLocalizedTextUsing(textCell(label), (language) => screenText(options.key, language))
  return label
}

type ButtonOptions = { readonly parent: DomElement; readonly name: string; readonly key: ScreenStringKey; readonly action: () => void }
const createButton = (factory: DomElementFactory, root: DomElement, options: ButtonOptions): DomInteractiveElement => {
  const button = factory.createElement('button')
  inheritUiLanguage(root, button)
  button.setAttribute('type', 'button')
  button.setAttribute('data-testid', `btn-S19-${options.name}`)
  setStyles(button, BUTTON_STYLES)
  button.addEventListener('click', options.action)
  options.parent.appendChild(button)
  writeLocalizedTextUsing(textCell(button), (language) => screenText(options.key, language))
  return button
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('div')
  setScreenIdentity(root, decodeIdentifier('S19'), decodeIdentifier('typing'))
  root.setAttribute('data-mx-ui', 'S19')
  root.setAttribute('hidden', '')
  declarePalette(root)
  setStyles(root, { 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', 'pointer-events': 'none', position: 'relative' })
  parent.appendChild(root)
  return root
}

type Rows<Row> = { readonly rows: Array<Row>; readonly make: (index: number) => Row }
const ensureRows = <Row>(source: Rows<Row>, length: number): ReadonlyArray<Row> => {
  while (source.rows.length < length) { source.rows.push(source.make(source.rows.length)) }
  return source.rows
}

/** ---- chat ---- */
type ChatRow = {
  readonly hidden: ReturnType<typeof attributeCell>
  readonly name: TextCell
  readonly nameColor: ReturnType<typeof styleCell>
  readonly nameHidden: ReturnType<typeof attributeCell>
  readonly retryHidden: ReturnType<typeof attributeCell>
  readonly text: TextCell
  readonly textColor: ReturnType<typeof styleCell>
}

type ChatRowOptions = { readonly list: DomElement; readonly index: number; readonly retry: (line: ScreenQuantity) => void }
const createChatRow = (factory: DomElementFactory, root: DomElement, options: ChatRowOptions): ChatRow => {
  const row = createElement(factory, root, { parent: options.list, styles: { 'background-color': PALETTE_VAR.scrim, margin: '2px 0', 'overflow-wrap': 'anywhere' }, tag: 'li' })
  const name = createElement(factory, root, { parent: row, styles: { 'font-weight': '700', 'margin-right': '8px' }, tag: 'span' })
  const text = createElement(factory, root, { parent: row, styles: {}, tag: 'span' })
  const retry = createButton(factory, root, { action: () => options.retry(quantity(options.index)), key: 'chat.sendFailed', name: `retry-${options.index}`, parent: row })
  retry.setAttribute('data-testid', `btn-S19-retry-${options.index}`)
  setStyles(retry, { 'font-size': '14px', 'margin-left': '8px', padding: '0 12px' })
  return { hidden: attributeCell(row, 'hidden'), name: textCell(name), nameColor: styleCell(name, 'color'), nameHidden: attributeCell(name, 'hidden'), retryHidden: attributeCell(retry, 'hidden'), text: textCell(text), textColor: styleCell(text, 'color') }
}

const writeChatRow = (row: ChatRow, line: ChatLine | null): void => {
  writeHidden(row.hidden, line === null)
  if (line === null) { return }
  const speaking = line.tone === 'player'
  writeHidden(row.nameHidden, !speaking)
  writeHidden(row.retryHidden, !line.failed)
  writeText(row.name, line.name)
  writeText(row.text, line.text)
  writeStyle(row.nameColor, nameColor(line.name))
  writeStyle(row.textColor, TONE_COLORS[line.tone])
}

const isComposing = (event: Event): boolean => Reflect.get(event, 'isComposing') === true || Reflect.get(event, 'keyCode') === IME_KEY_CODE

type Recall = { readonly sent: Array<string>; cursor: number; draft: string }
const recall = (input: DomInputElement, state: Recall, step: Step): void => {
  if (state.cursor === state.sent.length) { state.draft = input.value }
  state.cursor = Math.min(Math.max(state.cursor + step, ZERO), state.sent.length)
  input.value = state.sent[state.cursor] ?? state.draft
}

type InputOptions = { readonly input: DomInputElement; readonly count: TextCell; readonly callbacks: MultiplayerOverlayCallbacks }
const SEGMENTER = new Intl.Segmenter('und', { granularity: 'grapheme' })
const graphemes = (value: string): ReadonlyArray<string> => [...SEGMENTER.segment(value)].map((part) => part.segment)

/** The limit counts what a person sees as one character, so a pasted emoji sequence is never cut in half. */
const clamp = (input: DomInputElement): number => {
  const parts = graphemes(input.value)
  if (parts.length > MAX_LENGTH) { input.value = parts.slice(ZERO, MAX_LENGTH).join('') }
  return Math.min(parts.length, MAX_LENGTH)
}

const showCount = (options: InputOptions): void => {
  const length = clamp(options.input)
  writeLocalizedTextUsing(options.count, (language) => screenText('chat.count', language, { 'n': quantity(length) }))
}

const submit = (options: InputOptions, state: Recall): void => {
  const text = options.input.value.trim()
  if (text === '') { return }
  options.callbacks.send(messageText(text))
  state.sent.push(text)
  state.sent.splice(ZERO, state.sent.length - HISTORY_LIMIT)
  state.cursor = state.sent.length
  options.input.value = ''
  showCount(options)
}

const ARROWS: Readonly<Record<string, Step>> = { ArrowDown: FORWARD, ArrowUp: BACK }
const act = (event: Event, action: () => void): void => { event.preventDefault(); action() }
const handleKey = (options: InputOptions, state: Recall, event: Event): void => {
  if (isComposing(event)) { return }
  const key = String(Reflect.get(event, 'key'))
  if (key === 'Enter') { act(event, () => submit(options, state)) }
  if (key === 'Escape') { act(event, options.callbacks.close) }
  const step = ARROWS[key]
  if (typeof step !== 'undefined') { act(event, () => recall(options.input, state, step)) }
}

const createInput = (factory: DomElementFactory, root: DomElement, parent: DomElement): DomInputElement => {
  const input = factory.createElement('input')
  inheritUiLanguage(root, input)
  input.setAttribute('type', 'text')
  input.setAttribute('autocomplete', 'off')
  input.setAttribute('aria-labelledby', 'S19-chat-label')
  input.setAttribute('data-testid', 'input-S19-chat')
  setStyles(input, { 'background-color': PALETTE_VAR.scrim, border: `2px solid ${PALETTE_VAR.screenText}`, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, flex: '1', 'font-family': 'inherit', 'font-size': '16px', height: '44px', 'min-width': '0', padding: '0 12px' })
  parent.appendChild(input)
  return input
}

const createChatForm = (factory: DomElementFactory, root: DomElement, panel: DomElement) => {
  const form = createElement(factory, root, { parent: panel, styles: { 'align-items': 'center', 'background-color': PALETTE_VAR.scrim, display: 'flex', gap: '8px', 'margin-top': '8px' }, tag: 'div' })
  const label = createLabel(factory, root, { key: 'chat.to', parent: form, styles: { 'flex-shrink': '0' } })
  label.setAttribute('id', 'S19-chat-label')
  const input = createInput(factory, root, form)
  const count = createElement(factory, root, { parent: form, styles: { 'flex-shrink': '0', 'font-size': '14px' }, tag: 'span' })
  return { count: textCell(count), input }
}

const createChatPanel = (factory: DomElementFactory, root: DomElement) => {
  const panel = createElement(factory, root, { parent: root, styles: { 'box-sizing': 'border-box', 'margin-top': 'auto', 'max-width': '520px', 'padding-bottom': '16px', 'pointer-events': 'auto', width: '100%' }, tag: 'div' })
  const list = createElement(factory, root, { parent: panel, styles: { 'list-style': 'none', margin: '0', padding: '0' }, tag: 'ol' })
  list.setAttribute('role', 'log')
  list.setAttribute('aria-live', 'polite')
  const slow = createElement(factory, root, { parent: panel, styles: { 'background-color': PALETTE_VAR.scrim, color: PALETTE_VAR.statusWarn, margin: '4px 0 0' }, tag: 'p' })
  slow.setAttribute('role', 'status')
  writeLocalizedTextUsing(textCell(slow), (language) => screenText('chat.slowDown', language))
  return { list, panel, slow }
}

const createChat = (factory: DomElementFactory, root: DomElement, callbacks: MultiplayerOverlayCallbacks) => {
  const { list, panel, slow } = createChatPanel(factory, root)
  const { count, input } = createChatForm(factory, root, panel)
  const state: Recall = { cursor: ZERO, draft: '', sent: [] }
  const options: InputOptions = { callbacks, count, input }
  input.addEventListener('keydown', (event) => handleKey(options, state, event))
  input.addEventListener('input', () => showCount(options))
  const lines: Rows<ChatRow> = { make: (index) => createChatRow(factory, root, { index, list, retry: callbacks.retry }), rows: [] }
  return { hidden: attributeCell(panel, 'hidden'), input, lines, options, slow: attributeCell(slow, 'hidden') }
}

/** ---- player list ---- */
type PlayerRow = {
  readonly hidden: ReturnType<typeof attributeCell>
  readonly host: ReturnType<typeof attributeCell>
  readonly lag: ReturnType<typeof attributeCell>
  readonly name: TextCell
  readonly quality: TextCell
  readonly qualityColor: ReturnType<typeof styleCell>
  readonly qualityHidden: ReturnType<typeof attributeCell>
  readonly respawning: ReturnType<typeof attributeCell>
  readonly you: ReturnType<typeof attributeCell>
}

const createFlags = (factory: DomElementFactory, root: DomElement, row: DomElement) => {
  const you = createLabel(factory, root, { key: 'players.you', parent: row, styles: {} })
  const host = createLabel(factory, root, { key: 'players.host', parent: row, styles: { border: `1px solid ${PALETTE_VAR.statusBusy}`, 'font-size': '12px', padding: '0 6px' } })
  const respawning = createLabel(factory, root, { key: 'players.respawning', parent: row, styles: { color: PALETTE_VAR.inkMuted, 'font-size': '14px' } })
  return { host: attributeCell(host, 'hidden'), respawning: attributeCell(respawning, 'hidden'), you: attributeCell(you, 'hidden') }
}

const createQuality = (factory: DomElementFactory, root: DomElement, row: DomElement) => {
  const quality = createElement(factory, root, { parent: row, styles: { 'margin-left': 'auto' }, tag: 'span' })
  const glyph = createElement(factory, root, { parent: quality, styles: {}, tag: 'span' })
  glyph.setAttribute('aria-hidden', 'true')
  const lag = createLabel(factory, root, { key: 'players.lag', parent: quality, styles: { color: PALETTE_VAR.statusAlert, 'margin-left': '4px' } })
  return { lag: attributeCell(lag, 'hidden'), quality: textCell(glyph), qualityColor: styleCell(glyph, 'color'), qualityHidden: attributeCell(quality, 'hidden') }
}

const createPlayerRow = (factory: DomElementFactory, root: DomElement, list: DomElement): PlayerRow => {
  const item = createElement(factory, root, { parent: list, styles: { margin: '4px 0' }, tag: 'li' })
  const row = createElement(factory, root, { parent: item, styles: { 'align-items': 'baseline', display: 'flex', gap: '8px' }, tag: 'div' })
  const name = createElement(factory, root, { parent: row, styles: { 'font-weight': '700', 'overflow-wrap': 'anywhere' }, tag: 'span' })
  return { ...createFlags(factory, root, row), ...createQuality(factory, root, row), hidden: attributeCell(item, 'hidden'), name: textCell(name) }
}

type PlayerRowValues = { readonly participant: Participant; readonly latency: ScreenQuantity | undefined }
const valuesFor = (participant: Participant | undefined, latency: ScreenQuantity): PlayerRowValues | null => {
  if (typeof participant === 'undefined') { return null }
  if (participant.you) { return { latency: participant.latency ?? latency, participant } }
  return { latency: participant.latency, participant }
}

const writeQuality = (row: PlayerRow, latency: ScreenQuantity | undefined): void => {
  writeHidden(row.qualityHidden, typeof latency === 'undefined')
  if (typeof latency === 'undefined') { return }
  const band = bandFor(latency)
  writeHidden(row.lag, !band.lagging)
  writeText(row.quality, band.glyph)
  writeStyle(row.qualityColor, band.color)
}

const writePlayerRow = (row: PlayerRow, values: PlayerRowValues | null): void => {
  writeHidden(row.hidden, values === null)
  if (values === null) { return }
  const { latency, participant } = values
  writeText(row.name, participant.name)
  writeHidden(row.you, !participant.you)
  writeHidden(row.host, !participant.host)
  writeHidden(row.respawning, !participant.respawning)
  writeQuality(row, latency)
}

const createPlayers = (factory: DomElementFactory, root: DomElement, top: DomElement) => {
  const panel = createElement(factory, root, { parent: top, styles: { ...PANEL_STYLES, 'pointer-events': 'auto' }, tag: 'section' })
  panel.setAttribute('aria-labelledby', 'S19-players-title')
  const title = createElement(factory, root, { parent: panel, styles: { 'font-size': '18px', margin: '0' }, tag: 'h2' })
  title.setAttribute('id', 'S19-players-title')
  const list = createElement(factory, root, { parent: panel, styles: { 'list-style': 'none', margin: '8px 0 0', padding: '0' }, tag: 'ul' })
  const rows: Rows<PlayerRow> = { make: () => createPlayerRow(factory, root, list), rows: [] }
  return { hidden: attributeCell(panel, 'hidden'), rows, title: textCell(title) }
}

/** ---- connection ---- */
const createUnstable = (factory: DomElementFactory, root: DomElement, top: DomElement) => {
  const banner = createElement(factory, root, { parent: top, styles: { ...PANEL_STYLES, border: `2px solid ${PALETTE_VAR.statusWarn}`, margin: '0' }, tag: 'p' })
  banner.setAttribute('role', 'status')
  banner.setAttribute('data-testid', 'unstable-S19')
  return { hidden: attributeCell(banner, 'hidden'), text: textCell(banner) }
}

const createDialogPanel = (factory: DomElementFactory, root: DomElement) => {
  const dialog = createElement(factory, root, { parent: root, styles: { 'background-color': PALETTE_VAR.pauseScrim, 'flex-grow': '1', 'pointer-events': 'auto', position: 'relative' }, tag: 'div' })
  dialog.setAttribute('role', 'alertdialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-labelledby', 'S19-lost-title')
  const centre = createElement(factory, root, { parent: dialog, styles: { 'align-items': 'center', bottom: '0', 'box-sizing': 'border-box', display: 'flex', 'justify-content': 'center', left: '0', padding: '16px', position: 'absolute', right: '0', top: '0' }, tag: 'div' })
  const panel = createElement(factory, root, { parent: centre, styles: { ...PANEL_STYLES, 'max-width': '480px', 'text-align': 'center', width: '100%' }, tag: 'div' })
  const title = createElement(factory, root, { parent: panel, styles: { 'font-size': '24px', margin: '0' }, tag: 'h2' })
  title.setAttribute('id', 'S19-lost-title')
  return { dialog, panel, title }
}

const createDialog = (factory: DomElementFactory, root: DomElement, callbacks: MultiplayerOverlayCallbacks) => {
  const { dialog, panel, title } = createDialogPanel(factory, root)
  const retrying = createElement(factory, root, { parent: panel, styles: { margin: '16px 0 0' }, tag: 'p' })
  const note = createElement(factory, root, { parent: panel, styles: { margin: '16px 0 0' }, tag: 'p' })
  writeLocalizedTextUsing(textCell(note), (language) => screenText('net.lost.note', language))
  const buttons = createElement(factory, root, { parent: panel, styles: { display: 'flex', 'flex-wrap': 'wrap', gap: '8px', 'justify-content': 'center', 'margin-top': '24px' }, tag: 'div' })
  const reconnect = createButton(factory, root, { action: callbacks.reconnectNow, key: 'net.lost.now', name: 'reconnect', parent: buttons })
  const quit = createButton(factory, root, { action: callbacks.quitToTitle, key: 'common.toTitle', name: 'title', parent: buttons })
  return { hidden: attributeCell(dialog, 'hidden'), quit, reconnect, reconnectHidden: attributeCell(reconnect, 'hidden'), retrying: textCell(retrying), retryingHidden: attributeCell(retrying, 'hidden'), title: textCell(title) }
}

const createParts = (factory: DomElementFactory, parent: DomElement, callbacks: MultiplayerOverlayCallbacks) => {
  const root = createRoot(factory, parent)
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  const stage = createElement(factory, root, { parent: root, styles: { display: 'flex', 'flex-direction': 'column', 'min-height': FULL_HEIGHT }, tag: 'div' })
  const top = createElement(factory, stage, { parent: stage, styles: { margin: '16px auto 0', 'max-width': '480px', width: '100%' }, tag: 'div' })
  return { chat: createChat(factory, stage, callbacks), dialog: createDialog(factory, stage, callbacks), hidden, players: createPlayers(factory, stage, top), root, state: attributeCell(root, 'data-screen-state'), unstable: createUnstable(factory, stage, top) }
}
type Parts = ReturnType<typeof createParts>

const renderChat = (parts: Parts, model: Model<'typing'>): void => {
  const rows = ensureRows(parts.chat.lines, model.lines.length)
  for (const [index, row] of rows.entries()) { writeChatRow(row, model.lines[index] ?? null) }
  writeHidden(parts.chat.slow, !model.rateLimited)
  showCount(parts.chat.options)
}

type TitleValues = { readonly count: ScreenQuantity; readonly language: UiLanguage; readonly max: ScreenQuantity | undefined; readonly server: UiMessageText }
const playersTitle = ({ count, language, max, server }: TitleValues): UiMessageText => {
  if (typeof max !== 'undefined') { return screenText('players.title', language, { max, 'n': count, server }) }
  const template = SCREEN_STRINGS['players.title'][language].replace(' / {max}', '')
  return messageText(template.replace('{n}', () => String(count)).replace('{server}', () => server))
}

const renderPlayers = (parts: Parts, model: Model<'playerList'>): void => {
  const { max, participants, server } = model
  const rows = ensureRows(parts.players.rows, participants.length)
  for (const [index, row] of rows.entries()) {
    const participant = participants[index]
    writePlayerRow(row, valuesFor(participant, model.latency))
  }
  writeLocalizedTextUsing(parts.players.title, (language) => playersTitle({ count: quantity(participants.length), language, max, server }))
}

const renderUnstable = (parts: Parts, model: Model<'unstable'>): void => {
  writeLocalizedTextUsing(parts.unstable.text, (language) => screenText('net.unstable', language, { ms: model.latency }))
}

const renderDisconnected = (parts: Parts, model: Model<'disconnected'>): void => {
  const { dialog } = parts
  writeLocalizedTextUsing(dialog.title, (language) => screenText(TITLE_KEYS[`${model.gaveUp}`], language))
  writeLocalizedTextUsing(dialog.retrying, (language) => screenText('net.lost.retrying', language, { 'k': model.attempt }))
  writeHidden(dialog.retryingHidden, model.gaveUp)
  writeHidden(dialog.reconnectHidden, model.gaveUp)
}

const renderVisibility = (parts: Parts, state: State): void => {
  writeAttribute(parts.state, state)
  writeHidden(parts.hidden, false)
  writeHidden(parts.chat.hidden, state !== 'typing')
  writeHidden(parts.players.hidden, state !== 'playerList')
  writeHidden(parts.unstable.hidden, state !== 'unstable')
  writeHidden(parts.dialog.hidden, state !== 'disconnected')
}

const renderModel = (parts: Parts, model: MultiplayerOverlayModel): void => {
  renderVisibility(parts, model.state)
  if (model.state === 'typing') { renderChat(parts, model) }
  if (model.state === 'playerList') { renderPlayers(parts, model) }
  if (model.state === 'unstable') { renderUnstable(parts, model) }
  if (model.state === 'disconnected') { renderDisconnected(parts, model) }
}

const focusTarget = (parts: Parts, model: MultiplayerOverlayModel): DomInteractiveElement | null => {
  if (model.state === 'typing') { return parts.chat.input }
  if (model.state !== 'disconnected') { return null }
  if (model.gaveUp) { return parts.dialog.quit }
  return parts.dialog.reconnect
}

/**
 * The multiplayer overlay: chat input, the player list, the unstable-connection banner and the disconnect dialog.
 * It reports only this client's own connection quality. Escape in the input is reported through `close`; the draft stays.
 */
export const createMultiplayerOverlayView = (factory: DomElementFactory, parent: DomElement, callbacks: MultiplayerOverlayCallbacks): MultiplayerOverlayView => {
  const parts = createParts(factory, parent, callbacks)
  let current: State | null = null
  return {
    destroy: () => { writeHidden(parts.hidden, true); current = null },
    overlayTags: () => OVERLAY_TAGS[current ?? 'unstable'],
    render: (model) => {
      if (typeof model === 'undefined') { writeHidden(parts.hidden, true); current = null; return }
      renderModel(parts, model)
      if (model.state !== current) { focusTarget(parts, model)?.focus({ preventScroll: true }) }
      current = model.state
    },
    root: parts.root,
  }
}
