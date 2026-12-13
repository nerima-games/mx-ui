import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { attributeCell, textCell, writeHidden, writeText } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import type { ScreenIndex } from '../screens/values.js'

const FIRST_STEP = 0
const SECOND_STEP = 1
const THIRD_STEP = 2
const FOURTH_STEP = 3
const STEP_COUNT = 4
const BEFORE_FIRST_STEP = -1
type QuitStep = typeof FIRST_STEP | typeof SECOND_STEP | typeof THIRD_STEP | typeof FOURTH_STEP

export type QuitViewModel = {
  readonly mode: 'single' | 'multiplayer'
  readonly phase: 'running' | 'failed' | 'done'
  readonly step: QuitStep
  readonly worldName: UiMessageText
  readonly reason: UiMessageText
  readonly lastSave: UiMessageText
  readonly chunksDone: ScreenIndex
  readonly chunksTotal: ScreenIndex
}

export type QuitViewCallbacks = {
  readonly retry: () => void
  readonly exportThenQuit: () => void
  readonly quitWithoutSaving: () => void
  readonly reload: () => void
  readonly toTitle: () => void
}

export type QuitView = {
  readonly root: DomElement
  readonly render: (model: QuitViewModel | undefined) => void
  readonly destroy: () => void
}

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const statusLabels = {
  en: { active: 'In progress', complete: 'Done', failed: 'Failed', waiting: 'Waiting' },
  ja: { active: '処理中', complete: '完了', failed: '失敗', waiting: '待機' },
} as const
const localized = (key: ScreenStringKey, language: UiLanguage, values: Readonly<Record<string, string>> = {}) => {
  let result: string = SCREEN_STRINGS[key][language]
  for (const [name, value] of Object.entries(values)) { result = result.replaceAll(`{${name}}`, value) }
  return text(result)
}

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
const createQuitRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S13')
  root.setAttribute('data-mx-ui', 'S13')
  root.setAttribute('hidden', '')
  setStyles(root, { 'background-color': PALETTE_VAR.quitBackground, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'min-height': '100%', 'overflow-y': 'auto', padding: 'clamp(24px, 12vh, 96px) 16px' })
  declarePalette(root)
  parent.appendChild(root)
  return root
}
const createQuitContent = (factory: DomElementFactory, root: DomElement): DomElement => {
  const content = factory.createElement('div')
  setStyles(content, { margin: '0 auto', 'max-width': '600px' })
  root.appendChild(content)
  return content
}
const createQuitText = (factory: DomElementFactory) => ({
  actions: factory.createElement('div'), heading: factory.createElement('h1'), list: factory.createElement('ol'),
  loss: factory.createElement('p'), message: factory.createElement('p'), world: factory.createElement('p'),
})
const styleQuitText = (elements: ReturnType<typeof createQuitText>): void => {
  setStyles(elements.heading, { 'font-family': 'DotGothic16, monospace', 'font-size': '40px', 'text-align': 'center' })
  elements.world.style.setProperty('text-align', 'center')
  setStyles(elements.list, { 'list-style': 'none', padding: '0' })
}
const createQuitRow = (factory: DomElementFactory, root: DomElement, list: DomElement) => {
  const row = factory.createElement('li')
  const label = factory.createElement('span')
  const status = factory.createElement('span')
  for (const element of [label, status]) { inheritUiLanguage(root, element); row.appendChild(element) }
  setStyles(row, { 'align-items': 'center', 'background-color': 'rgba(18,20,26,.88)', 'border-left': '8px solid #4A5160', display: 'flex', 'justify-content': 'space-between', 'margin-bottom': '8px', 'min-height': '48px', padding: '0 16px' })
  list.appendChild(row)
  return { hidden: attributeCell(row, 'hidden'), label: textCell(label), root: row, status: textCell(status) }
}
const createQuitElements = (factory: DomElementFactory, root: DomElement, content: DomElement) => {
  const elements = createQuitText(factory)
  styleQuitText(elements)
  for (const element of [elements.heading, elements.world, elements.list, elements.message, elements.loss, elements.actions]) {
    inheritUiLanguage(root, element)
    content.appendChild(element)
  }
  const rows = Array.from({ length: STEP_COUNT }, () => createQuitRow(factory, root, elements.list))
  return { ...elements, rows }
}
type QuitParts = { readonly actions: DomElement; readonly factory: DomElementFactory; readonly root: DomElement; readonly listeners: Array<() => void> }
type QuitConfirmation = {
  confirming: boolean
  readonly hidden: ReturnType<typeof attributeCell>
  readonly controls: Array<ReturnType<typeof attributeCell>>
  quit: DomInteractiveElement | null
  cancel: DomInteractiveElement | null
}
type QuitButtonOptions = { readonly name: string; readonly key: ScreenStringKey; readonly action: () => void; readonly container: DomElement }
const updateConfirmation = (confirmation: QuitConfirmation): void => {
  writeHidden(confirmation.hidden, !confirmation.confirming)
  for (const cell of confirmation.controls) { writeHidden(cell, !confirmation.confirming) }
}
const createQuitButton = (parts: QuitParts, options: QuitButtonOptions): DomInteractiveElement => {
  const element = parts.factory.createElement('button')
  inheritUiLanguage(parts.root, element)
  element.setAttribute('type', 'button')
  setStyles(element, { 'background-color': '#2A2F3A', border: '2px solid #0A0B0E', color: '#F2EFE6', 'min-height': '48px', padding: '0 16px' })
  element.setAttribute('data-testid', `btn-S13-${options.name}`)
  writeLocalizedTextUsing(textCell(element), (language) => localized(options.key, language))
  element.addEventListener('click', options.action)
  parts.listeners.push(() => element.removeEventListener?.('click', options.action))
  options.container.appendChild(element)
  return element
}
const createQuitDialog = (parts: QuitParts): DomElement => {
  const dialog = parts.factory.createElement('div')
  dialog.setAttribute('role', 'alertdialog')
  dialog.setAttribute('aria-label', 'Quit without saving')
  parts.actions.appendChild(dialog)
  return dialog
}
const createQuitSaveControls = (parts: QuitParts, callbacks: QuitViewCallbacks, confirmation: QuitConfirmation) => {
  const retry = createQuitButton(parts, { action: callbacks.retry, container: parts.actions, key: 'save.failed.retry', name: 'retry' })
  const exportButton = createQuitButton(parts, { action: callbacks.exportThenQuit, container: parts.actions, key: 'pause.exportThenQuit', name: 'export' })
  const quit = createQuitButton(parts, { action: () => { confirmation.confirming = true; updateConfirmation(confirmation); confirmation.cancel?.focus() }, container: parts.actions, key: 'pause.quitNoSave', name: 'quit' })
  confirmation.quit = quit
  return { exportButton, quit, retry }
}
const createQuitDialogControls = (parts: QuitParts, callbacks: QuitViewCallbacks, options: { readonly confirmation: QuitConfirmation; readonly dialog: DomElement }): void => {
  const { confirmation, dialog } = options
  const confirm = createQuitButton(parts, { action: () => { confirmation.confirming = false; updateConfirmation(confirmation); callbacks.quitWithoutSaving() }, container: dialog, key: 'pause.quitNoSave', name: 'confirm' })
  const cancel = createQuitButton(parts, { action: () => { confirmation.confirming = false; updateConfirmation(confirmation); confirmation.quit?.focus() }, container: dialog, key: 'common.cancel', name: 'cancel' })
  confirmation.cancel = cancel
  confirmation.controls.push(attributeCell(confirm, 'hidden'), attributeCell(cancel, 'hidden'))
  updateConfirmation(confirmation)
}
const createQuitControls = (parts: QuitParts, callbacks: QuitViewCallbacks) => {
  const dialog = createQuitDialog(parts)
  const confirmation: QuitConfirmation = { cancel: null, confirming: false, controls: [], hidden: attributeCell(dialog, 'hidden'), quit: null }
  const { exportButton, quit, retry } = createQuitSaveControls(parts, callbacks, confirmation)
  createQuitDialogControls(parts, callbacks, { confirmation, dialog })
  const reload = createQuitButton(parts, { action: callbacks.reload, container: parts.actions, key: 'quit.reload', name: 'reload' })
  const title = createQuitButton(parts, { action: callbacks.toTitle, container: parts.actions, key: 'quit.toTitle', name: 'title' })
  return {
    confirmation,
    controls: { exportButton: attributeCell(exportButton, 'hidden'), quit: attributeCell(quit, 'hidden'), reload: attributeCell(reload, 'hidden'), retry: attributeCell(retry, 'hidden'), title: attributeCell(title, 'hidden') },
  }
}
const createQuitCells = (root: DomElement, elements: ReturnType<typeof createQuitElements>, controls: ReturnType<typeof createQuitControls>) => {
  const rootHidden = attributeCell(root, 'hidden')
  rootHidden.previous = ''
  return {
    ...controls, elements, heading: textCell(elements.heading), loss: textCell(elements.loss), message: textCell(elements.message),
    root, rootHidden, world: textCell(elements.world),
  }
}
type QuitCells = ReturnType<typeof createQuitCells>
type QuitRowState = 'complete' | 'waiting' | 'failed' | 'active'
const QUIT_ROW_COLORS: Record<QuitRowState, string> = { active: '#F2A93B', complete: '#6CC24A', failed: '#E05A4F', waiting: '#4A5160' }
const quitRowState = (model: QuitViewModel, index: number): QuitRowState => {
  if (model.phase === 'done' || index < model.step) { return 'complete' }
  if (index > model.step) { return 'waiting' }
  if (model.phase === 'failed') { return 'failed' }
  return 'active'
}
const quitKeys = (model: QuitViewModel): ReadonlyArray<ScreenStringKey> => {
  if (model.mode === 'single') { return ['quit.step.world', 'quit.step.player', 'quit.step.stop', 'quit.step.cleanup'] }
  return ['quit.step.disconnect', 'quit.step.stop', 'quit.step.cleanup']
}
const quitChunkDetail = (model: QuitViewModel, index: number, status: QuitRowState): string => {
  if (index === FIRST_STEP && model.mode === 'single' && status === 'active') { return ` ${model.chunksDone} / ${model.chunksTotal}` }
  return ''
}
const writeQuitStatus = (row: ReturnType<typeof createQuitRow>, status: QuitRowState): void => {
  row.root.style.setProperty('display', 'flex')
  row.root.setAttribute('data-state', status)
  row.root.style.setProperty('border-left-color', QUIT_ROW_COLORS[status])
}
const updateQuitRow = (row: ReturnType<typeof createQuitRow>, model: QuitViewModel, entry: { readonly index: number; readonly key: ScreenStringKey | undefined }): void => {
  const { key } = entry
  writeHidden(row.hidden, typeof key === 'undefined')
  if (typeof key === 'undefined') { row.root.style.setProperty('display', 'none'); return }
  const status = quitRowState(model, entry.index)
  writeQuitStatus(row, status)
  writeLocalizedTextUsing(row.label, (language) => localized(key, language))
  const chunkDetail = quitChunkDetail(model, entry.index, status)
  writeLocalizedTextUsing(row.status, (language) => text(`${statusLabels[language][status]}${chunkDetail}`))
}
const updateQuitRows = (cells: QuitCells, model: QuitViewModel): void => {
  const keys = quitKeys(model)
  for (const [index, row] of cells.elements.rows.entries()) { updateQuitRow(row, model, { index, key: keys[index] }) }
}
const quitSaveFailed = (model: QuitViewModel): boolean => {
  if (model.phase !== 'failed') { return false }
  if (model.mode === 'single') { return model.step < THIRD_STEP }
  return model.step < SECOND_STEP
}
const quitMessage = (model: QuitViewModel, language: UiLanguage) => {
  if (quitSaveFailed(model)) { return localized('quit.saveFailed', language, { reason: model.reason }) }
  if (model.phase === 'failed') { return localized('quit.cleanupFailed', language) }
  if (model.phase === 'running') { return localized('quit.dontClose', language) }
  return text('')
}
const quitLoss = (model: QuitViewModel, language: UiLanguage) => {
  if (quitSaveFailed(model)) { return localized('quit.saveFailedLoss', language, { time: model.lastSave }) }
  return text('')
}
const updateQuitActions = (cells: QuitCells, model: QuitViewModel): void => {
  const saveFailed = quitSaveFailed(model)
  if (!saveFailed) { cells.confirmation.confirming = false }
  updateConfirmation(cells.confirmation)
  writeHidden(cells.controls.retry, !saveFailed)
  writeHidden(cells.controls.exportButton, !saveFailed)
  writeHidden(cells.controls.quit, !saveFailed)
  writeHidden(cells.controls.reload, model.phase !== 'failed' || saveFailed)
  writeHidden(cells.controls.title, model.phase !== 'done')
}
const renderQuit = (cells: QuitCells, model: QuitViewModel): void => {
  cells.root.setAttribute('data-screen-state', model.phase)
  writeLocalizedTextUsing(cells.heading, (language) => localized('quit.title', language))
  writeText(cells.world, model.worldName)
  updateQuitRows(cells, model)
  if (model.phase === 'failed') { cells.elements.message.setAttribute('role', 'alert') } else { cells.elements.message.removeAttribute('role') }
  writeLocalizedTextUsing(cells.message, (language) => quitMessage(model, language))
  writeLocalizedTextUsing(cells.loss, (language) => quitLoss(model, language))
  updateQuitActions(cells, model)
}
type QuitProgress = { highestStep: number; finished: boolean }
const acceptQuitProgress = (progress: QuitProgress, model: QuitViewModel | undefined): boolean => {
  if (typeof model === 'undefined') { return true }
  if (progress.finished || model.step < progress.highestStep) { return false }
  progress.highestStep = model.step
  progress.finished = model.phase === 'done'
  return true
}
const resetQuit = (cells: QuitCells, progress: QuitProgress): void => {
  progress.highestStep = BEFORE_FIRST_STEP
  progress.finished = false
  cells.confirmation.confirming = false
  updateConfirmation(cells.confirmation)
}

export const createQuitView = (factory: DomElementFactory, parent: DomElement, callbacks: QuitViewCallbacks): QuitView => {
  const root = createQuitRoot(factory, parent)
  const content = createQuitContent(factory, root)
  const elements = createQuitElements(factory, root, content)
  const listeners: Array<() => void> = []
  const controls = createQuitControls({ actions: elements.actions, factory, listeners, root }, callbacks)
  const cells = createQuitCells(root, elements, controls)
  const progress: QuitProgress = { finished: false, highestStep: BEFORE_FIRST_STEP }
  return {
    destroy: () => {
      for (const remove of listeners) { remove() }
      writeHidden(cells.rootHidden, true)
    },
    render: (model) => {
      if (!acceptQuitProgress(progress, model)) { return }
      writeHidden(cells.rootHidden, typeof model === 'undefined')
      if (typeof model === 'undefined') { resetQuit(cells, progress); return }
      renderQuit(cells, model)
    },
    root,
  }
}
