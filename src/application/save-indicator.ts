import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type SaveNotice, type SaveStatus, saveStatusMessage } from '../domain/save-status.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import type { UiLanguage } from '../domain/ui-language.js'
import type { UiQaMilliseconds } from '../domain/ui-qa.js'

export const SAVE_MESSAGES = ['failed', 'retrying', 'recovered'] as const
export const SAVE_STATUS_GLYPH = { failed: '✖', recovered: '✔', retrying: '⟳' } as const
export const SAVE_STATUS_LABEL: Readonly<Record<SaveNotice['state'], string>> = { failed: SCREEN_STRINGS['save.failed.title'].en, recovered: SCREEN_STRINGS['save.recovered'].en, retrying: SCREEN_STRINGS['save.retrying'].en }
export type SaveIndicator = Readonly<{ root: DomElement; render: (status: SaveStatus, language: UiLanguage, now: UiQaMilliseconds) => void; dispose: () => void }>
type Actions = Readonly<{ retry: () => void; exportFile?: () => void }>
type Parts = Readonly<{ root: DomElement; title: DomElement; detail: DomElement; last: DomElement; controls: DomElement; note: DomElement; retry: DomInteractiveElement; exportButton: DomInteractiveElement | null; glyphs: ReadonlyArray<Readonly<{ glyph: DomElement; state: SaveNotice['state'] }>> }>
const colors = { failed: PALETTE_VAR.statusAlert, recovered: PALETTE_VAR.statusOk, retrying: PALETTE_VAR.statusInfo } as const
const glyphColors = { ...colors, retrying: PALETTE_VAR.statusBusy } as const

const styleRoot = (root: DomElement): void => {
  root.setAttribute('data-screen', 'S14')
  root.setAttribute('data-mx-ui', 'save-indicator')
  root.setAttribute('role', 'status')
  root.setAttribute('aria-live', 'polite')
  root.setAttribute('hidden', '')
  declarePalette(root)
  Object.entries({ background: PALETTE_VAR.scrim, 'box-sizing': 'border-box', color: PALETTE_VAR.ink, 'margin-left': 'auto', 'max-width': '100%', padding: '16px 18px', position: 'relative', width: '420px' }).forEach(([key, value]) => root.style.setProperty(key, value))
}
const createGlyphs = (factory: DomElementFactory, root: DomElement): Parts['glyphs'] => SAVE_MESSAGES.map((state) => {
  const glyph = factory.createElement('span')
  glyph.setAttribute('data-save-glyph', state)
  glyph.setAttribute('aria-hidden', 'true')
  glyph.setAttribute('hidden', '')
  glyph.textContent = SAVE_STATUS_GLYPH[state]
  glyph.style.setProperty('color', glyphColors[state])
  root.appendChild(glyph)
  return { glyph, state }
})
const createButton = (factory: DomElementFactory, action: () => void): DomInteractiveElement => {
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  Object.entries({ background: PALETTE_VAR.surfaceRaised, color: PALETTE_VAR.ink, flex: '1', 'min-height': '44px' }).forEach(([key, value]) => button.style.setProperty(key, value))
  button.addEventListener('click', action)
  return button
}
const createControls = (factory: DomElementFactory, actions: Actions): Pick<Parts, 'controls' | 'retry' | 'exportButton'> => {
  const controls = factory.createElement('div')
  const retry = createButton(factory, actions.retry)
  let exportButton: DomInteractiveElement | null = null
  controls.style.setProperty('display', 'none')
  controls.style.setProperty('gap', '8px')
  controls.appendChild(retry)
  if (actions.exportFile) {
    exportButton = createButton(factory, actions.exportFile)
    controls.appendChild(exportButton)
  }
  return { controls, exportButton, retry }
}
const createParts = (factory: DomElementFactory, actions: Actions): Parts => {
  const root = factory.createElement('section')
  styleRoot(root)
  const glyphs = createGlyphs(factory, root)
  const title = factory.createElement('div'), detail = factory.createElement('div'), last = factory.createElement('div'), note = factory.createElement('div')
  const { controls, retry, exportButton } = createControls(factory, actions)
  ;[title, detail, last, controls, note].forEach((element) => root.appendChild(element))
  return { controls, detail, exportButton, glyphs, last, note, retry, root, title }
}
const showHistory = (parts: Parts, notice: Extract<SaveNotice, { state: 'failed' }>, language: UiLanguage): void => {
  if (typeof notice.relative === 'string') {
    parts.last.textContent = SCREEN_STRINGS['save.failed.last'][language].replace('{relative}', notice.relative).replace('{time}', notice.time)
    parts.last.removeAttribute('hidden')
  } else {
    parts.last.textContent = ''
    parts.last.setAttribute('hidden', '')
  }
}
const labelControls = (parts: Parts, language: UiLanguage): void => {
  parts.retry.textContent = SCREEN_STRINGS['save.failed.retry'][language]
  parts.retry.setAttribute('aria-label', SCREEN_STRINGS['save.failed.retry'][language])
  if (parts.exportButton) {
    parts.exportButton.textContent = SCREEN_STRINGS['save.failed.export'][language]
    parts.exportButton.setAttribute('aria-label', SCREEN_STRINGS['save.failed.export'][language])
  }
}
const showFailure = (parts: Parts, notice: Extract<SaveNotice, { state: 'failed' }>, language: UiLanguage): void => {
  parts.title.textContent = SCREEN_STRINGS['save.failed.title'][language]
  parts.detail.textContent = SCREEN_STRINGS[`save.reason.${notice.reason}`][language]
  showHistory(parts, notice, language)
  labelControls(parts, language)
  parts.note.textContent = SCREEN_STRINGS['save.failed.note'][language].replace('{mss}', notice.retryIn)
  ;[parts.detail, parts.controls, parts.note].forEach((element) => element.removeAttribute('hidden'))
  parts.controls.style.setProperty('display', 'flex')
}
const showOther = (parts: Parts, notice: Exclude<SaveNotice, { state: 'failed' }>, language: UiLanguage): void => {
  if (notice.state === 'retrying') { parts.title.textContent = SCREEN_STRINGS['save.retrying'][language].replace('{n}', String(notice.chunk)).replace('{total}', String(notice.total)) }
  else { parts.title.textContent = SCREEN_STRINGS['save.recovered'][language].replace('{time}', notice.time) }
  ;[parts.detail, parts.last, parts.controls, parts.note].forEach((element) => element.setAttribute('hidden', ''))
  parts.controls.style.setProperty('display', 'none')
}
const setAnnouncement = (root: DomElement, state: SaveNotice['state']): void => {
  if (state === 'failed') { root.setAttribute('role', 'alert'); root.setAttribute('aria-live', 'assertive') } else { root.setAttribute('role', 'status'); root.setAttribute('aria-live', 'polite') }
}
const showNotice = (parts: Parts, notice: SaveNotice, language: UiLanguage): void => {
  parts.root.style.setProperty('box-shadow', `inset 0 0 0 2px ${colors[notice.state]}`)
  parts.root.setAttribute('data-screen-state', notice.state)
  setAnnouncement(parts.root, notice.state)
  parts.glyphs.forEach(({ state, glyph }) => { if (state === notice.state) { glyph.removeAttribute('hidden') } else { glyph.setAttribute('hidden', '') } })
  parts.root.removeAttribute('hidden')
  if (notice.state === 'failed') { showFailure(parts, notice, language) } else { showOther(parts, notice, language) }
}
export const createSaveIndicator = (factory: DomElementFactory, parent: DomElement, actions: Actions): SaveIndicator => {
  const parts = createParts(factory, actions)
  parent.appendChild(parts.root)
  let previous: SaveNotice | undefined | null = null
  let previousLanguage: UiLanguage | null = null
  return {
    dispose: () => { parts.retry.removeEventListener?.('click', actions.retry); if (parts.exportButton && actions.exportFile) { parts.exportButton.removeEventListener?.('click', actions.exportFile) } },
    render: (status, language, now) => {
      const notice = saveStatusMessage(status, now)
      if (notice === previous && language === previousLanguage) { return }
      previous = notice
      previousLanguage = language
      if (!notice) { parts.root.setAttribute('hidden', ''); return }
      showNotice(parts, notice, language)
    },
    root: parts.root,
  }
}
