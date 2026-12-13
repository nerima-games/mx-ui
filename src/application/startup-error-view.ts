import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { attributeCell, textCell, writeHidden } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import type { WorldSeedValue } from '../domain/ui3-brand-schemas.js'

export type StartupErrorModel =
  | { readonly kind: 'webgl' | 'storage' | 'outdated' | 'updated' | 'framed' }
  | { readonly kind: 'crash'; readonly lastSave: UiMessageText; readonly details: {
    readonly version: UiMessageText
    readonly seed: WorldSeedValue
    readonly session: 'title' | 'loading' | 'ingame' | 'unloading'
    readonly stage: 'save' | 'worldgen' | 'meshing' | 'render' | 'session'
    readonly error: 'unexpected' | 'context-lost' | 'stage-failed'
  } }

export type StartupErrorCallbacks = {
  readonly retry: () => void
  readonly playWithoutSaving: () => void
  readonly toTitle: () => void
  readonly copyDetails: (details: UiMessageText) => void
  readonly update: () => void
  readonly later: () => void
  readonly saveAndReload: () => void
  readonly openDirect: () => void
}

export type StartupErrorView = {
  readonly root: DomElement
  readonly render: (model: StartupErrorModel | undefined) => void
  readonly destroy: () => void
}

const decode = Schema.decodeUnknownSync(UiMessageTextSchema)
const localized = (key: ScreenStringKey, language: UiLanguage, values: Readonly<Record<string, string>> = {}) => {
  let value: string = SCREEN_STRINGS[key][language]
  for (const [name, replacement] of Object.entries(values)) { value = value.replaceAll(`{${name}}`, replacement) }
  return decode(value)
}

const validDiagnostic = (value: string, valid: boolean): string => {
  if (valid) { return value }
  return 'unknown'
}
const diagnosticSeed = (seed: number): string => {
  if (Number.isSafeInteger(seed)) { return String(seed) }
  return 'unknown'
}

const diagnostic = (model: Extract<StartupErrorModel, { kind: 'crash' }>): string => {
  const version = validDiagnostic(model.details.version, /^[0-9]+(?:\.[0-9]+){1,3}$/.test(model.details.version))
  const seed = diagnosticSeed(model.details.seed)
  const session = validDiagnostic(model.details.session, ['title', 'loading', 'ingame', 'unloading'].includes(model.details.session))
  const stage = validDiagnostic(model.details.stage, ['save', 'worldgen', 'meshing', 'render', 'session'].includes(model.details.stage))
  const error = validDiagnostic(model.details.error, ['unexpected', 'context-lost', 'stage-failed'].includes(model.details.error))
  return `version: ${version}\nseed: ${seed}\nsession: ${session}\nstage: ${stage}\nerror: ${error}`
}

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

const createErrorRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S30')
  root.setAttribute('data-mx-ui', 'S30')
  root.setAttribute('hidden', '')
  setStyles(root, { 'background-color': PALETTE_VAR.startupBackground, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'min-height': '100%', 'overflow-y': 'auto', padding: 'clamp(32px, 14vh, 110px) 16px' })
  declarePalette(root)
  parent.appendChild(root)
  return root
}

const createErrorContent = (factory: DomElementFactory, root: DomElement): DomElement => {
  const content = factory.createElement('div')
  setStyles(content, { 'background-color': '#241A1B', border: '2px solid #E05A4F', 'box-sizing': 'border-box', margin: '0 auto', 'max-width': '640px', padding: '28px 36px' })
  root.appendChild(content)
  return content
}

const addErrorFixes = (factory: DomElementFactory, root: DomElement, fixes: DomElement): void => {
  for (const key of ['error.webgl.fix1', 'error.webgl.fix2', 'error.webgl.fix3'] as const) {
    const row = factory.createElement('li')
    inheritUiLanguage(root, row)
    writeLocalizedTextUsing(textCell(row), (language) => localized(key, language))
    fixes.appendChild(row)
  }
}

const createErrorDetails = (factory: DomElementFactory, root: DomElement) => {
  const details = factory.createElement('details')
  const summary = factory.createElement('summary')
  setStyles(summary, { 'min-height': 'var(--ui-hit-min, 44px)' })
  const technical = factory.createElement('pre')
  for (const element of [details, summary, technical]) { inheritUiLanguage(root, element) }
  details.appendChild(summary)
  details.appendChild(technical)
  writeLocalizedTextUsing(textCell(summary), (language) => localized('common.details', language))
  return { details, technical }
}

const createErrorHeading = (factory: DomElementFactory): DomElement => {
  const heading = factory.createElement('h1')
  setStyles(heading, { 'font-family': 'DotGothic16, monospace', 'font-size': '32px' })
  return heading
}

const createErrorElements = (factory: DomElementFactory, root: DomElement, content: DomElement) => {
  const heading = createErrorHeading(factory)
  const body = factory.createElement('p')
  const fixes = factory.createElement('ol')
  const { details, technical } = createErrorDetails(factory, root)
  for (const element of [heading, body, fixes]) { inheritUiLanguage(root, element) }
  for (const element of [heading, body, fixes, details]) { content.appendChild(element) }
  addErrorFixes(factory, root, fixes)
  return { body, details, fixes, heading, technical }
}

type ErrorParts = { readonly factory: DomElementFactory; readonly root: DomElement; readonly content: DomElement }
const createErrorControl = (parts: ErrorParts, entry: readonly [string, ScreenStringKey, () => void]) => {
  const [name, key, callback] = entry
  const button = parts.factory.createElement('button')
  inheritUiLanguage(parts.root, button)
  button.setAttribute('type', 'button')
  setStyles(button, { 'background-color': '#2A2F3A', border: '2px solid #0A0B0E', color: '#F2EFE6', 'min-height': '48px', padding: '0 20px' })
  button.setAttribute('data-testid', `btn-S30-${name}`)
  writeLocalizedTextUsing(textCell(button), (language) => localized(key, language))
  button.addEventListener('click', callback)
  parts.content.appendChild(button)
  return { button, callback, hidden: attributeCell(button, 'hidden'), name }
}

const createErrorControls = (parts: ErrorParts, callbacks: StartupErrorCallbacks, current: { model: StartupErrorModel | null }) => {
  const buttons = [
    ['retry', 'common.retry', () => callbacks.retry()],
    ['playWithoutSaving', 'error.storage.playAnyway', () => callbacks.playWithoutSaving()],
    ['toTitle', 'quit.toTitle', () => callbacks.toTitle()],
    ['copyDetails', 'error.crash.copy', () => { if (current.model?.kind === 'crash') { callbacks.copyDetails(decode(diagnostic(current.model))) } }],
    ['update', 'error.outdated.update', () => callbacks.update()],
    ['later', 'error.outdated.later', () => callbacks.later()],
    ['saveAndReload', 'error.updated.action', () => callbacks.saveAndReload()],
    ['openDirect', 'error.framedLink', () => callbacks.openDirect()],
  ] as const
  return buttons.map((entry) => createErrorControl(parts, entry))
}

const ERROR_TITLES: Record<StartupErrorModel['kind'], ScreenStringKey> = {
  crash: 'error.crash.title', framed: 'error.framed', outdated: 'error.outdated.title',
  storage: 'error.storage.title', updated: 'error.updated.title', webgl: 'error.webgl.title',
}
const ERROR_BODIES: Partial<Record<StartupErrorModel['kind'], ScreenStringKey>> = {
  crash: 'error.crash.body', outdated: 'error.outdated.body', storage: 'error.storage.body', updated: 'error.updated.body',
}
const ERROR_ACTIONS: Record<StartupErrorModel['kind'], ReadonlyArray<string>> = {
  crash: ['toTitle', 'copyDetails'], framed: ['openDirect'], outdated: ['update', 'later'],
  storage: ['playWithoutSaving'], updated: ['saveAndReload'], webgl: ['retry'],
}
const createErrorCells = (root: DomElement, elements: ReturnType<typeof createErrorElements>) => {
  const rootHidden = attributeCell(root, 'hidden')
  rootHidden.previous = ''
  return {
    body: textCell(elements.body), details: attributeCell(elements.details, 'hidden'), fixes: attributeCell(elements.fixes, 'hidden'),
    heading: textCell(elements.heading), root, rootHidden, technical: textCell(elements.technical),
  }
}
type ErrorCells = ReturnType<typeof createErrorCells>
const errorBody = (model: StartupErrorModel, language: UiLanguage) => {
  const key = ERROR_BODIES[model.kind]
  if (typeof key === 'undefined') { return decode('') }
  if (model.kind === 'crash') { return localized(key, language, { time: model.lastSave }) }
  return localized(key, language)
}
const errorTechnical = (model: StartupErrorModel, language: UiLanguage) => {
  if (model.kind === 'crash') { return decode(diagnostic(model)) }
  if (model.kind === 'storage') { return localized('error.storage.body', language) }
  return decode('')
}
const renderError = (cells: ErrorCells, model: StartupErrorModel, controls: ReturnType<typeof createErrorControls>): void => {
  cells.root.setAttribute('data-screen-state', model.kind)
  writeLocalizedTextUsing(cells.heading, (language) => localized(ERROR_TITLES[model.kind], language))
  writeLocalizedTextUsing(cells.body, (language) => errorBody(model, language))
  writeHidden(cells.fixes, model.kind !== 'webgl')
  writeHidden(cells.details, model.kind !== 'crash' && model.kind !== 'storage')
  writeLocalizedTextUsing(cells.technical, (language) => errorTechnical(model, language))
  for (const control of controls) { writeHidden(control.hidden, !ERROR_ACTIONS[model.kind].includes(control.name)) }
}

export const createStartupErrorView = (factory: DomElementFactory, parent: DomElement, callbacks: StartupErrorCallbacks): StartupErrorView => {
  const root = createErrorRoot(factory, parent)
  const content = createErrorContent(factory, root)
  const cells = createErrorCells(root, createErrorElements(factory, root, content))
  const current: { model: StartupErrorModel | null } = { model: null }
  const controls = createErrorControls({ content, factory, root }, callbacks, current)
  return {
    destroy: () => {
      current.model = null
      for (const control of controls) { control.button.removeEventListener?.('click', control.callback) }
      writeHidden(cells.rootHidden, true)
    },
    render: (model) => {
      current.model = model ?? null
      writeHidden(cells.rootHidden, typeof model === 'undefined')
      if (typeof model === 'undefined') { return }
      renderError(cells, model, controls)
    },
    root,
  }
}
