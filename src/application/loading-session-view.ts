import type { DomElement, DomElementFactory } from './dom-surface.js'
import type { GameDifficulty, GameMode } from '../domain/main-menu.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import type { ScreenIndex, ScreenNumber } from '../screens/values.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema, translateUiMessage } from '../domain/ui-language.js'
import { attributeCell, textCell, writeAttribute, writeHidden } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'

const FIRST_STAGE = 0
const SECOND_STAGE = 1
const THIRD_STAGE = 2
const FOURTH_STAGE = 3
const COMPLETE_STAGE = 4
const FULL_PROGRESS = 1
const PERCENT = 100
const SLOW_SECONDS = 10
const PREPARE_WEIGHT = 0.1
const GENERATE_WEIGHT = 0.55
const MESH_WEIGHT = 0.2
const RENDER_WEIGHT = 0.15
const MESH_PREFIX = 0.65
const RENDER_PREFIX = 0.85
const WEIGHTS = [PREPARE_WEIGHT, GENERATE_WEIGHT, MESH_WEIGHT, RENDER_WEIGHT] as const
const PREFIX = [FIRST_STAGE, PREPARE_WEIGHT, MESH_PREFIX, RENDER_PREFIX] as const
type LoadingStage = typeof FIRST_STAGE | typeof SECOND_STAGE | typeof THIRD_STAGE | typeof FOURTH_STAGE

/** Set ready only after the renderer reports that the first chunk was drawn. */
export type LoadingSessionModel = {
  readonly worldName: UiMessageText
  readonly mode?: GameMode
  readonly difficulty?: GameDifficulty
  readonly multiplayer: boolean
  readonly elapsedWithoutProgressSeconds: ScreenNumber
} & (
  | { readonly phase: 'loading'; readonly stage: LoadingStage; readonly fraction: ScreenNumber; readonly chunksDone?: ScreenIndex; readonly chunksTotal?: ScreenIndex }
  | { readonly phase: 'ready' }
  | { readonly phase: 'failed'; readonly stage: LoadingStage; readonly reason: UiMessageText }
)

export type LoadingSessionView = {
  readonly root: DomElement
  readonly render: (model?: LoadingSessionModel | undefined) => void
  readonly destroy: () => void
}

const decode = Schema.decodeUnknownSync(UiMessageTextSchema)
const localized = (key: ScreenStringKey, language: UiLanguage, values: Readonly<Record<string, string>> = {}) => {
  let value: string = SCREEN_STRINGS[key][language]
  for (const [name, replacement] of Object.entries(values)) { value = value.replaceAll(`{${name}}`, replacement) }
  return decode(value)
}

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
const createLoadingRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S04')
  root.setAttribute('data-mx-ui', 'S04')
  root.setAttribute('hidden', '')
  setStyles(root, { 'background-color': PALETTE_VAR.loadingBackground, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'min-height': '100%', 'overflow-y': 'auto', padding: 'clamp(24px, 10vh, 90px) 16px' })
  declarePalette(root)
  parent.appendChild(root)
  return root
}
const createLoadingContent = (factory: DomElementFactory, root: DomElement): DomElement => {
  const content = factory.createElement('div')
  setStyles(content, { margin: '0 auto', 'max-width': '640px' })
  root.appendChild(content)
  return content
}
const createLoadingProgress = (factory: DomElementFactory) => {
  const progress = factory.createElement('div')
  progress.setAttribute('role', 'progressbar')
  progress.setAttribute('aria-valuemin', '0')
  progress.setAttribute('aria-valuemax', '100')
  setStyles(progress, { 'background-color': '#0D1014', height: '28px' })
  const fill = factory.createElement('div')
  setStyles(fill, { 'background-color': '#75A94A', height: '100%' })
  progress.appendChild(fill)
  return { fill, progress }
}
const createLoadingRow = (factory: DomElementFactory, root: DomElement, stages: DomElement) => {
  const row = factory.createElement('li')
  inheritUiLanguage(root, row)
  setStyles(row, { 'background-color': 'rgba(18,20,26,.88)', 'border-left': '8px solid #4A5160', 'box-sizing': 'border-box', 'margin-bottom': '6px', 'min-height': '40px', padding: '8px 12px' })
  stages.appendChild(row)
  return { element: row, text: textCell(row) }
}
const createLoadingTexts = (factory: DomElementFactory) => ({
  detail: factory.createElement('p'), heading: factory.createElement('h1'), meta: factory.createElement('p'),
  slow: factory.createElement('p'), tip: factory.createElement('p'),
})
const styleLoadingTexts = (texts: ReturnType<typeof createLoadingTexts>): void => {
  texts.meta.style.setProperty('text-align', 'center')
  setStyles(texts.heading, { 'font-family': 'DotGothic16, monospace', 'font-size': '40px', 'text-align': 'center' })
  setStyles(texts.tip, { 'background-color': 'rgba(18,20,26,.88)', border: '2px solid #3A404D', padding: '16px' })
}
const createLoadingElements = (factory: DomElementFactory, root: DomElement, content: DomElement) => {
  const texts = createLoadingTexts(factory)
  const { fill, progress } = createLoadingProgress(factory)
  const stages = factory.createElement('ol')
  setStyles(stages, { 'list-style': 'none', padding: '0' })
  styleLoadingTexts(texts)
  for (const element of [texts.meta, texts.heading, progress, stages, texts.detail, texts.slow, texts.tip]) {
    inheritUiLanguage(root, element)
    content.appendChild(element)
  }
  const rows = ([['loading.prepare', 'mp.step.connect'], ['loading.generate', 'mp.step.receive'], ['loading.mesh', 'loading.mesh'], ['loading.render', 'loading.render']] as const)
    .map(([single, multiplayer]) => ({ ...createLoadingRow(factory, root, stages), multiplayer, single }))
  return { ...texts, fill, progress, rows }
}
type LoadingState = { current: LoadingSessionModel | null; highest: number; started: boolean }
type LoadingParts = { readonly content: DomElement; readonly factory: DomElementFactory; readonly root: DomElement }
type LoadingCallbacks = { readonly start: () => void; readonly cancel: () => void }
const createLoadingButton = (parts: LoadingParts, name: string, key: ScreenStringKey) => {
  const button = parts.factory.createElement('button')
  button.setAttribute('type', 'button')
  setStyles(button, { 'background-color': '#2A2F3A', border: '2px solid #0A0B0E', color: '#F2EFE6', 'font-size': '18px', 'min-height': '52px', padding: '0 24px' })
  inheritUiLanguage(parts.root, button)
  button.setAttribute('data-testid', `btn-S04-${name}`)
  writeLocalizedTextUsing(textCell(button), (language) => localized(key, language))
  parts.content.appendChild(button)
  return button
}
const createLoadingControls = (parts: LoadingParts, callbacks: LoadingCallbacks, state: LoadingState) => {
  const start = createLoadingButton(parts, 'start', 'loading.clickToStart')
  const cancel = createLoadingButton(parts, 'cancel', 'loading.cancel')
  const onStart: EventListener = () => { if (state.current?.phase === 'ready' && !state.started) { state.started = true; callbacks.start() } }
  const onCancel: EventListener = () => { if (state.current !== null && state.current.phase !== 'ready') { callbacks.cancel() } }
  start.addEventListener('click', onStart)
  cancel.addEventListener('click', onCancel)
  return { cancel, onCancel, onStart, start }
}
const createLoadingCells = (root: DomElement, elements: ReturnType<typeof createLoadingElements>, controls: ReturnType<typeof createLoadingControls>) => {
  const rootHidden = attributeCell(root, 'hidden')
  rootHidden.previous = ''
  return {
    cancel: attributeCell(controls.cancel, 'hidden'), detail: textCell(elements.detail), elements,
    heading: textCell(elements.heading), meta: textCell(elements.meta), metaHidden: attributeCell(elements.meta, 'hidden'), root, rootHidden,
    slow: attributeCell(elements.slow, 'hidden'), start: attributeCell(controls.start, 'hidden'),
    value: attributeCell(elements.progress, 'aria-valuenow'),
  }
}
type LoadingCells = ReturnType<typeof createLoadingCells>
type LoadingRowState = 'complete' | 'waiting' | 'failed' | 'active'
const ROW_COLORS: Record<LoadingRowState, string> = { active: '#F2A93B', complete: '#6CC24A', failed: '#E05A4F', waiting: '#4A5160' }
const loadingStage = (model: LoadingSessionModel): number => {
  if (model.phase === 'ready') { return COMPLETE_STAGE }
  return model.stage
}
const loadingRowState = (model: LoadingSessionModel, index: number, stage: number): LoadingRowState => {
  if (index < stage) { return 'complete' }
  if (index > stage) { return 'waiting' }
  if (model.phase === 'failed') { return 'failed' }
  return 'active'
}
const updateLoadingRows = (cells: LoadingCells, model: LoadingSessionModel): void => {
  const stage = loadingStage(model)
  for (const [index, row] of cells.elements.rows.entries()) {
    let key: ScreenStringKey = row.single
    if (model.multiplayer) { key = row.multiplayer }
    const status = loadingRowState(model, index, stage)
    row.element.setAttribute('data-state', status)
    row.element.style.setProperty('border-left-color', ROW_COLORS[status])
    writeLocalizedTextUsing(row.text, (language) => localized(key, language))
  }
}
const loadingFraction = (fraction: number): number => {
  if (Number.isFinite(fraction)) { return Math.max(FIRST_STAGE, Math.min(FULL_PROGRESS, fraction)) }
  return FIRST_STAGE
}
const updateLoadingProgress = (cells: LoadingCells, model: LoadingSessionModel, state: LoadingState): void => {
  if (model.phase === 'loading') {
    state.highest = Math.max(state.highest, PREFIX[model.stage] + WEIGHTS[model.stage] * loadingFraction(model.fraction))
  }
  if (model.phase === 'ready') { state.highest = FULL_PROGRESS }
  const percent = Math.round(state.highest * PERCENT)
  writeAttribute(cells.value, String(percent))
  cells.elements.progress.setAttribute('aria-label', `${percent}%`)
  cells.elements.fill.style.setProperty('width', `${percent}%`)
}
const loadingDetail = (model: LoadingSessionModel, language: UiLanguage) => {
  if (model.phase === 'failed') { return decode(model.reason) }
  if (model.phase === 'loading' && typeof model.chunksDone !== 'undefined' && typeof model.chunksTotal !== 'undefined') {
    return localized('loading.chunks', language, { done: String(model.chunksDone), total: String(model.chunksTotal) })
  }
  return decode('')
}
const renderLoading = (cells: LoadingCells, model: LoadingSessionModel, state: LoadingState): void => {
  cells.root.setAttribute('data-screen-state', model.phase)
  updateLoadingProgress(cells, model, state)
  writeHidden(cells.metaHidden, typeof model.mode === 'undefined' && typeof model.difficulty === 'undefined')
  writeLocalizedTextUsing(cells.meta, (language) => {
    const values: Array<string> = []
    if (typeof model.mode !== 'undefined') { values.push(SCREEN_STRINGS[`create.mode.${model.mode}`][language]) }
    if (typeof model.difficulty !== 'undefined') { values.push(translateUiMessage(language, `settings.choice.difficulty.${model.difficulty}`)) }
    return decode(values.join(' · '))
  })
  cells.heading.element.textContent = model.worldName
  updateLoadingRows(cells, model)
  writeLocalizedTextUsing(cells.detail, (language) => loadingDetail(model, language))
  writeHidden(cells.start, model.phase !== 'ready')
  writeHidden(cells.cancel, model.phase === 'ready')
  writeHidden(cells.slow, model.phase !== 'loading' || model.elapsedWithoutProgressSeconds < SLOW_SECONDS)
}

export const createLoadingSessionView = (
  factory: DomElementFactory,
  parent: DomElement,
  callbacks: LoadingCallbacks,
): LoadingSessionView => {
  const root = createLoadingRoot(factory, parent)
  const content = createLoadingContent(factory, root)
  const elements = createLoadingElements(factory, root, content)
  const state: LoadingState = { current: null, highest: FIRST_STAGE, started: false }
  const controls = createLoadingControls({ content, factory, root }, callbacks, state)
  const cells = createLoadingCells(root, elements, controls)
  writeLocalizedTextUsing(textCell(elements.tip), (language) => localized('loading.tipFirst', language))
  writeLocalizedTextUsing(textCell(elements.slow), (language) => localized('loading.slow', language))
  return {
    destroy: () => {
      state.current = null
      controls.start.removeEventListener?.('click', controls.onStart)
      controls.cancel.removeEventListener?.('click', controls.onCancel)
      writeHidden(cells.rootHidden, true)
    },
    render: (model) => {
      state.current = model ?? null
      writeHidden(cells.rootHidden, typeof model === 'undefined')
      if (typeof model === 'undefined') { state.highest = FIRST_STAGE; state.started = false; return }
      renderLoading(cells, model, state)
    },
    root,
  }
}
