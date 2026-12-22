import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { Result, Schema } from 'effect'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type ScreenIndex, ScreenIndexSchema, type ScreenNumber } from '../screens/values.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { attributeCell, textCell, writeHidden } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'

const FIRST_STEP = 0
const SECOND_STEP = 1
const THIRD_STEP = 2
const MIN_NAME_LENGTH = 3
const MAX_NAME_LENGTH = 16
type JoinStep = typeof FIRST_STEP | typeof SECOND_STEP | typeof THIRD_STEP

export type MultiplayerFailure =
  | { readonly tag: 'Timeout' | 'Refused' | 'DnsFailed' | 'InsecureContext' | 'OriginRejected' }
  | { readonly tag: 'ProtocolMismatch'; readonly server: UiMessageText; readonly client: UiMessageText }
  | { readonly tag: 'NameRejected'; readonly reason: UiMessageText }
  | { readonly tag: 'Full'; readonly players: ScreenIndex; readonly capacity: ScreenIndex }

export type MultiplayerJoinModel = {
  readonly attempt: ScreenIndex
  /** The protocol number the host speaks, quoted in the failure detail. Absent leaves it out. */
  readonly protocol?: ScreenIndex
  readonly recent: ReadonlyArray<{ readonly name: UiMessageText; readonly address: UiMessageText; readonly players: ScreenIndex; readonly capacity: ScreenIndex; readonly pingMs: ScreenNumber | null; readonly serverVersion?: UiMessageText; readonly clientVersion?: UiMessageText }>
} & (
  | { readonly phase: 'idle' }
  | { readonly phase: 'connecting'; readonly step: JoinStep }
  | { readonly phase: 'failed'; readonly failure: MultiplayerFailure }
)

export type MultiplayerJoinView = {
  readonly root: DomElement
  readonly render: (model: MultiplayerJoinModel) => void
  readonly destroy: () => void
}

let nextJoinId = 0
const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const localized = (key: ScreenStringKey, language: UiLanguage, values: Readonly<Record<string, string>> = {}) => {
  let result: string = SCREEN_STRINGS[key][language]
  for (const [name, value] of Object.entries(values)) { result = result.replaceAll(`{${name}}`, value) }
  return text(result)
}

const technicalDetail = (model: Extract<MultiplayerJoinModel, { readonly phase: 'failed' }>, language: UiLanguage) => {
  const values = { 'n': String(model.attempt), tag: model.failure.tag }
  if (typeof model.protocol === 'undefined') {
    const template = SCREEN_STRINGS['mp.fail.detail'][language].replace(' · protocol {protocol}', '')
    return text(template.replace('{tag}', values.tag).replace('{n}', values.n))
  }
  return localized('mp.fail.detail', language, { ...values, protocol: String(model.protocol) })
}

const failureMessage = (failure: MultiplayerFailure, language: UiLanguage) => {
  switch (failure.tag) {
    case 'Timeout': return localized('mp.fail.timeout', language, { secs: '10' })
    case 'Refused':
    case 'DnsFailed': return localized('mp.fail.notFound', language)
    case 'InsecureContext': return localized('mp.fail.insecure', language)
    case 'OriginRejected': return localized('mp.fail.origin', language)
    case 'ProtocolMismatch': return localized('mp.fail.protocol', language, { client: failure.client, server: failure.server })
    case 'NameRejected': return localized('mp.fail.name', language, { serverReason: failure.reason })
    default: return localized('mp.fail.full', language, { max: String(failure.capacity), 'n': String(failure.players) })
  }
}

const validAddress = (address: string): boolean => {
  const parsed = Result.try({ catch: () => false, try: () => new URL(`wss://${address}`) })
  if (Result.isFailure(parsed)) { return false }
  const url = parsed.success
  return url.hostname.length > FIRST_STEP && url.username === '' && url.password === '' && url.pathname === '/' && url.search === '' && url.hash === ''
}

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
const createJoinRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S15')
  root.setAttribute('data-mx-ui', 'S15')
  setStyles(root, { 'background-image': 'linear-gradient(180deg, #0E1630, #22335C 55%, #5B4E6E)', 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'min-height': '100%', 'overflow-y': 'auto', padding: '40px 16px' })
  declarePalette(root)
  parent.appendChild(root)
  return root
}
const createJoinPanel = (factory: DomElementFactory, root: DomElement): DomElement => {
  const panel = factory.createElement('div')
  setStyles(panel, { 'background-color': 'rgba(18,20,26,.95)', border: '2px solid #0A0B0E', 'box-shadow': 'inset 0 0 0 2px #3A404D', 'box-sizing': 'border-box', margin: '0 auto', 'max-width': '960px', padding: '28px 36px' })
  root.appendChild(panel)
  return panel
}
type JoinParts = { readonly factory: DomElementFactory; readonly root: DomElement; readonly panel: DomElement }
type JoinFieldOptions = { readonly key: ScreenStringKey; readonly marker: string; readonly value: string; readonly container: DomElement }
const createJoinLabel = (parts: JoinParts, options: JoinFieldOptions) => {
  const label = parts.factory.createElement('label')
  const labelText = parts.factory.createElement('span')
  setStyles(label, { display: 'flex', flex: '1 1 280px', 'flex-direction': 'column', gap: '8px', 'min-width': '0' })
  inheritUiLanguage(parts.root, labelText)
  writeLocalizedTextUsing(textCell(labelText), (language) => localized(options.key, language))
  label.appendChild(labelText)
  options.container.appendChild(label)
  return label
}
const createJoinInput = (parts: JoinParts, options: JoinFieldOptions) => {
  const input = parts.factory.createElement('input')
  setStyles(input, { 'background-color': '#0C0D11', border: '2px solid #4A5160', 'box-sizing': 'border-box', color: '#F2EFE6', 'font-size': '17px', height: '48px', padding: '0 14px' })
  input.setAttribute('type', 'text')
  input.setAttribute('data-testid', options.marker)
  input.value = options.value
  return input
}
const createJoinField = (parts: JoinParts, options: JoinFieldOptions) => {
  const label = createJoinLabel(parts, options)
  const input = createJoinInput(parts, options)
  label.appendChild(input)
  return input
}
const createJoinFields = (parts: JoinParts, initial: { readonly address: string; readonly displayName: string }) => {
  const heading = parts.factory.createElement('h1')
  setStyles(heading, { 'font-family': 'DotGothic16, monospace', 'font-size': '32px' })
  inheritUiLanguage(parts.root, heading)
  writeLocalizedTextUsing(textCell(heading), (language) => localized('mp.title', language))
  parts.panel.appendChild(heading)
  const fields = parts.factory.createElement('div')
  setStyles(fields, { display: 'flex', 'flex-wrap': 'wrap', gap: '16px' })
  parts.panel.appendChild(fields)
  return {
    address: createJoinField(parts, { container: fields, key: 'mp.address', marker: 'input-S15-address', value: initial.address }),
    displayName: createJoinField(parts, { container: fields, key: 'mp.displayName', marker: 'input-S15-name', value: initial.displayName }),
  }
}
const createJoinAuxiliary = (parts: JoinParts) => ({
  detail: parts.factory.createElement('p'), hint: parts.factory.createElement('p'), message: parts.factory.createElement('p'),
  recent: parts.factory.createElement('div'), recentHeading: parts.factory.createElement('h2'),
  steps: parts.factory.createElement('ol'), validation: parts.factory.createElement('p'),
})
const prepareJoinAuxiliary = (parts: JoinParts, elements: ReturnType<typeof createJoinAuxiliary>): string => {
  setStyles(elements.message, { 'background-color': '#2A1A18', border: '2px solid #FF6B5E', color: '#F2EFE6', padding: '14px 16px' })
  nextJoinId += SECOND_STEP
  const validationId = `s15-validation-${nextJoinId}`
  elements.validation.setAttribute('id', validationId)
  for (const element of [elements.message, elements.detail, elements.steps, elements.recentHeading, elements.recent, elements.hint, elements.validation]) { inheritUiLanguage(parts.root, element); parts.panel.appendChild(element) }
  writeLocalizedTextUsing(textCell(elements.recentHeading), (language) => localized('mp.recent', language))
  writeLocalizedTextUsing(textCell(elements.hint), (language) => localized('mp.needServer', language))
  return validationId
}
const createJoinSteps = (parts: JoinParts, steps: DomElement) => {
  const keys: ReadonlyArray<ScreenStringKey> = ['mp.step.connect', 'mp.step.version', 'mp.step.receive']
  return keys.map((key) => {
    const row = parts.factory.createElement('li')
    inheritUiLanguage(parts.root, row)
    writeLocalizedTextUsing(textCell(row), (language) => localized(key, language))
    steps.appendChild(row)
    return row
  })
}
const MAX_RECENT_SERVERS = 5
const createRecentButtons = (parts: JoinParts, recent: DomElement) => Array.from({ length: MAX_RECENT_SERVERS }, () => {
  const button = parts.factory.createElement('button')
  button.setAttribute('type', 'button')
  setStyles(button, { 'min-height': 'var(--ui-hit-min, 44px)', 'min-width': 'var(--ui-hit-min, 44px)' })
  inheritUiLanguage(parts.root, button)
  recent.appendChild(button)
  return { button, hidden: attributeCell(button, 'hidden'), label: textCell(button) }
})
const attachJoinButtons = (parts: JoinParts, buttons: ReadonlyArray<DomInteractiveElement>): void => {
  for (const button of buttons) { button.setAttribute('type', 'button'); inheritUiLanguage(parts.root, button); parts.panel.appendChild(button) }
}
const createJoinButtons = (parts: JoinParts, validationId: string) => {
  const join = parts.factory.createElement('button')
  const back = parts.factory.createElement('button')
  attachJoinButtons(parts, [join, back])
  join.setAttribute('data-testid', 'btn-S15-join')
  join.setAttribute('aria-describedby', validationId)
  back.setAttribute('data-testid', 'btn-S15-back')
  writeLocalizedTextUsing(textCell(back), (language) => localized('common.back', language))
  setStyles(join, { 'background-color': '#6CC24A', border: '2px solid #0A0B0E', color: '#0F1115', 'font-size': '22px', 'min-height': '56px', padding: '0 28px' })
  setStyles(back, { 'background-color': '#2A2F3A', border: '2px solid #0A0B0E', color: '#F2EFE6', 'min-height': '56px', 'min-width': 'var(--ui-hit-min, 44px)' })
  return { back, join }
}
type JoinOptions = {
  readonly initial: { readonly address: string; readonly displayName: string }
  readonly onJoin: (request: { readonly address: string; readonly displayName: string }) => void
  readonly onBack: () => void
}
const createJoinStructure = (parts: JoinParts, initial: JoinOptions['initial']) => {
  const fields = createJoinFields(parts, initial)
  const auxiliary = createJoinAuxiliary(parts)
  const validationId = prepareJoinAuxiliary(parts, auxiliary)
  const stepRows = createJoinSteps(parts, auxiliary.steps)
  const recentButtons = createRecentButtons(parts, auxiliary.recent)
  const buttons = createJoinButtons(parts, validationId)
  return { ...fields, auxiliary, buttons, recentButtons, stepRows }
}
const createJoinCells = (root: DomElement, elements: ReturnType<typeof createJoinStructure>) => ({
  alert: textCell(elements.auxiliary.message), elements, joinLabel: textCell(elements.buttons.join), recentHeadingHidden: attributeCell(elements.auxiliary.recentHeading, 'hidden'), root,
  stepsHidden: attributeCell(elements.auxiliary.steps, 'hidden'), technical: textCell(elements.auxiliary.detail),
  validation: textCell(elements.auxiliary.validation),
})
type JoinCells = ReturnType<typeof createJoinCells>
type JoinState = { current: MultiplayerJoinModel; lastPhase: MultiplayerJoinModel['phase'] }
const joinNameLength = (cells: JoinCells): number => [...new Intl.Segmenter('und', { granularity: 'grapheme' }).segment(cells.elements.displayName.value)].length
const canJoin = (cells: JoinCells, state: JoinState): boolean => {
  const length = joinNameLength(cells)
  return state.current.phase !== 'connecting' && validAddress(cells.elements.address.value.trim()) && length >= MIN_NAME_LENGTH && length <= MAX_NAME_LENGTH
}
const validationMessage = (cells: JoinCells, state: JoinState, language: UiLanguage) => {
  if (state.current.phase === 'connecting') { return localized('mp.step.connect', language) }
  if (!validAddress(cells.elements.address.value.trim())) {
    return localized('mp.addressInvalid', language)
  }
  const length = joinNameLength(cells)
  if (length < MIN_NAME_LENGTH || length > MAX_NAME_LENGTH) { return localized('mp.displayNameRule', language) }
  return text('')
}
const updateJoinAvailability = (cells: JoinCells, state: JoinState): void => {
  if (canJoin(cells, state)) { cells.elements.buttons.join.removeAttribute('disabled') } else { cells.elements.buttons.join.setAttribute('disabled', '') }
  writeLocalizedTextUsing(cells.validation, (language) => validationMessage(cells, state, language))
}
const bindJoinEvents = (cells: JoinCells, state: JoinState, options: JoinOptions): Array<() => void> => {
  const listeners: Array<() => void> = []
  const bind = (element: DomInteractiveElement, type: string, listener: EventListener): void => {
    element.addEventListener(type, listener)
    listeners.push(() => element.removeEventListener?.(type, listener))
  }
  const update = (): void => updateJoinAvailability(cells, state)
  bind(cells.elements.address, 'input', update)
  bind(cells.elements.displayName, 'input', update)
  bind(cells.elements.buttons.join, 'click', () => {
    if (canJoin(cells, state)) { options.onJoin({ address: cells.elements.address.value.trim(), displayName: cells.elements.displayName.value }) }
  })
  bind(cells.elements.buttons.back, 'click', options.onBack)
  cells.elements.recentButtons.forEach((row, index) => bind(row.button, 'click', () => {
    const server = state.current.recent[index]
    if (typeof server !== 'undefined') { cells.elements.address.value = server.address; update() }
  }))
  return listeners
}
type RecentServer = MultiplayerJoinModel['recent'][number]
const versionDiffers = (server: RecentServer): boolean =>
  typeof server.serverVersion !== 'undefined' && typeof server.clientVersion !== 'undefined' && server.serverVersion !== server.clientVersion
const recentServerText = (server: RecentServer, language: UiLanguage) => {
  let label = `${server.name} · ${server.address} · ${localized('mp.noResponse', language)}`
  if (server.pingMs !== null) {
    label = localized('mp.recentRow', language, { address: server.address, max: String(server.capacity), name: server.name, ping: String(server.pingMs), players: String(server.players) })
  }
  const { clientVersion, serverVersion } = server
  if (typeof clientVersion !== 'undefined' && typeof serverVersion !== 'undefined' && clientVersion !== serverVersion) {
    label += ` · ${localized('mp.versionDiffers', language, { client: clientVersion, server: serverVersion })}`
  }
  return text(label)
}
const updateRecentServer = (row: ReturnType<typeof createRecentButtons>[number], server: RecentServer | undefined): void => {
  writeHidden(row.hidden, typeof server === 'undefined')
  if (typeof server === 'undefined') { return }
  if (versionDiffers(server)) { row.button.style.setProperty('color', '#EAA253') } else { row.button.style.setProperty('color', 'inherit') }
  writeLocalizedTextUsing(row.label, (language) => recentServerText(server, language))
}
const joinStepState = (index: number, step: JoinStep): string => {
  if (index < step) { return 'complete' }
  if (index === step) { return 'active' }
  return 'waiting'
}
const setJoinFailureVisible = (cells: JoinCells, failed: boolean): void => {
  const { address, auxiliary } = cells.elements
  if (failed) {
    auxiliary.message.removeAttribute('hidden')
    auxiliary.message.setAttribute('role', 'alert')
    address.setAttribute('aria-invalid', 'true')
    address.style.setProperty('border-color', '#E85B4D')
  } else {
    auxiliary.message.setAttribute('hidden', '')
    auxiliary.message.removeAttribute('role')
    address.removeAttribute('aria-invalid')
    address.style.removeProperty('border-color')
  }
}
const updateJoinFailure = (cells: JoinCells, model: MultiplayerJoinModel, state: JoinState): void => {
  if (model.phase === 'failed' && state.lastPhase !== 'failed') { cells.elements.address.focus() }
  state.lastPhase = model.phase
  setJoinFailureVisible(cells, model.phase === 'failed')
}
const updateJoinMessages = (cells: JoinCells, model: MultiplayerJoinModel): void => {
  writeLocalizedTextUsing(cells.alert, (language) => {
    if (model.phase === 'failed') { return failureMessage(model.failure, language) }
    return text('')
  })
  writeLocalizedTextUsing(cells.technical, (language) => {
    if (model.phase === 'failed') { return technicalDetail(model, language) }
    return text('')
  })
  writeLocalizedTextUsing(cells.joinLabel, (language) => {
    if (model.phase === 'failed') { return localized('mp.joinAgain', language) }
    return localized('mp.join', language)
  })
}
const updateJoinSteps = (cells: JoinCells, model: MultiplayerJoinModel): void => {
  writeHidden(cells.stepsHidden, model.phase !== 'connecting')
  if (model.phase === 'connecting') {
    for (const [index, row] of cells.elements.stepRows.entries()) { row.setAttribute('data-state', joinStepState(index, model.step)) }
  }
}
const renderJoin = (cells: JoinCells, state: JoinState, model: MultiplayerJoinModel): void => {
  state.current = model
  cells.root.setAttribute('data-screen-state', model.phase)
  updateJoinFailure(cells, model, state)
  updateJoinMessages(cells, model)
  updateJoinSteps(cells, model)
  writeHidden(cells.recentHeadingHidden, model.recent.length === FIRST_STEP)
  cells.elements.recentButtons.forEach((row, index) => updateRecentServer(row, model.recent[index]))
  updateJoinAvailability(cells, state)
}

export const createMultiplayerJoinView = (
  factory: DomElementFactory,
  parent: DomElement,
  options: JoinOptions,
): MultiplayerJoinView => {
  const root = createJoinRoot(factory, parent)
  const panel = createJoinPanel(factory, root)
  const parts = { factory, panel, root }
  const cells = createJoinCells(root, createJoinStructure(parts, options.initial))
  const state: JoinState = { current: { attempt: Schema.decodeUnknownSync(ScreenIndexSchema)(FIRST_STEP), phase: 'idle', recent: [] }, lastPhase: 'idle' }
  const listeners = bindJoinEvents(cells, state, options)
  return {
    destroy: () => {
      for (const remove of listeners) { remove() }
      root.setAttribute('hidden', '')
    },
    render: (model) => renderJoin(cells, state, model),
    root,
  }
}
