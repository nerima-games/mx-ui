import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import type { ScreenIndex, ScreenNumber } from '../screens/values.js'
import { attributeCell, textCell, writeAttribute, writeHidden } from './dom-write.js'
import { inheritUiLanguage, setLocalizedAttribute, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import { UiMessageTextSchema } from '../domain/ui-language.js'

export type DimensionTravelViewModel =
  | { readonly phase: 'portalWait'; readonly elapsedSeconds: ScreenNumber; readonly motion?: 'full' | 'reduced' }
  | { readonly phase: 'travel'; readonly destination: 'nether' | 'end' | 'overworld'; readonly done: ScreenIndex; readonly total: ScreenIndex; readonly 'x': ScreenNumber; readonly 'z': ScreenNumber; readonly singlePlayer: boolean }

export type DimensionTravelView = {
  readonly root: DomElement
  readonly render: (model: DimensionTravelViewModel | undefined) => void
}

const decodeText = Schema.decodeUnknownSync(UiMessageTextSchema)
const ZERO = 0
const PORTAL_SECONDS = 4
const PERCENT = 100
const HALF_SWAY = 0.5
const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
const names = {
  en: { end: 'the End', nether: 'the Nether', overworld: 'the Overworld' },
  ja: { end: 'エンド', nether: 'ネザー', overworld: '元の世界' },
} as const

const formatted = (key: ScreenStringKey, language: 'en' | 'ja', values: Readonly<Record<string, string>> = {}) => {
  let message: string = SCREEN_STRINGS[key][language]
  for (const [name, value] of Object.entries(values)) { message = message.replaceAll(`{${name}}`, value) }
  return decodeText(message)
}

const createTravelRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S25')
  root.setAttribute('data-mx-ui', 'S25')
  root.setAttribute('role', 'status')
  root.setAttribute('hidden', '')
  setStyles(root, {
    'align-content': 'start',
    'background-image': 'linear-gradient(90deg, rgba(255,255,255,.05) 50%, transparent 50%), linear-gradient(rgba(255,255,255,.05) 50%, transparent 50%)',
    'background-size': '48px 48px',
    'box-sizing': 'border-box',
    color: PALETTE_VAR.screenText,
    display: 'none',
    'font-family': 'Noto Sans JP, sans-serif',
    'font-weight': '400',
    'grid-template-columns': 'minmax(0, 600px)',
    height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))',
    'justify-content': 'center',
    'min-height': '100%',
    'overflow-y': 'auto',
    padding: 'clamp(40px, 27vh, 200px) 16px 24px',
    'text-align': 'center',
  })
  declarePalette(root)
  parent.appendChild(root)
  return root
}

const createTravelProgress = (factory: DomElementFactory) => {
  const progress = factory.createElement('div')
  progress.setAttribute('role', 'progressbar')
  progress.setAttribute('aria-valuemin', '0')
  progress.setAttribute('aria-valuemax', '100')
  setStyles(progress, { 'background-color': '#0C0D11', border: '2px solid #0A0B0E', 'box-sizing': 'border-box', height: '22px', 'justify-self': 'center', width: 'min(480px, 100%)' })
  const fill = factory.createElement('div')
  setStyles(fill, { 'background-color': '#C24A8A', height: '100%' })
  progress.appendChild(fill)
  return { fill, progress }
}

const styleTravelText = (heading: DomElement, note: DomElement, safe: DomElement): void => {
  setStyles(heading, { 'font-family': 'DotGothic16, monospace', 'font-size': '40px', 'font-weight': '400', margin: '0 0 18px' })
  safe.style.setProperty('font-size', '12px')
  setStyles(note, { 'background-color': 'rgba(12, 10, 18, 0.8)', border: '2px solid #0A0B0E', 'font-size': '14px', 'line-height': '22px', padding: '12px 16px' })
}

const createTravelElements = (factory: DomElementFactory, root: DomElement) => {
  const heading = factory.createElement('h1')
  const { fill, progress } = createTravelProgress(factory)
  const detail = factory.createElement('p')
  const note = factory.createElement('p')
  const safe = factory.createElement('p')
  styleTravelText(heading, note, safe)
  for (const element of [heading, progress, detail, note, safe]) {
    inheritUiLanguage(root, element)
    root.appendChild(element)
  }
  return { detail, fill, heading, note, progress, safe }
}

const createTravelCells = (root: DomElement, elements: ReturnType<typeof createTravelElements>) => {
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  return {
    detail: textCell(elements.detail), elements, heading: textCell(elements.heading), hidden,
    note: textCell(elements.note), noteHidden: attributeCell(elements.note, 'hidden'),
    progress: attributeCell(elements.progress, 'aria-valuenow'), root,
    safe: textCell(elements.safe), safeHidden: attributeCell(elements.safe, 'hidden'),
  }
}

type TravelCells = ReturnType<typeof createTravelCells>

const travelBackground = (model: DimensionTravelViewModel): string => {
  if (model.phase === 'travel') { return { end: PALETTE_VAR.travelEnd, nether: PALETTE_VAR.travelNether, overworld: PALETTE_VAR.travelOverworld }[model.destination] }
  if (model.motion === 'reduced') { return PALETTE_VAR.travelPortalReduced }
  const sway = Math.sin(model.elapsedSeconds * Math.PI)
  if (sway > HALF_SWAY) { return PALETTE_VAR.travelPortalHigh }
  if (sway < -HALF_SWAY) { return PALETTE_VAR.travelPortalLow }
  return PALETTE_VAR.travelPortal
}

const updateTravelProgress = (cells: TravelCells, model: DimensionTravelViewModel): void => {
  let fraction = ZERO
  if (model.phase === 'portalWait') { fraction = model.elapsedSeconds / PORTAL_SECONDS }
  if (model.phase === 'travel' && model.total > ZERO) { fraction = model.done / model.total }
  const clamped = Math.round(Math.max(ZERO, Math.min(PERCENT, fraction * PERCENT)))
  writeAttribute(cells.progress, String(clamped))
  setLocalizedAttribute(cells.elements.progress, 'aria-label', 'loading.progress', { percent: String(clamped) })
  cells.elements.fill.style.setProperty('width', `${clamped}%`)
}

const travelNote = (model: DimensionTravelViewModel, language: 'en' | 'ja') => {
  if (model.phase === 'portalWait') { return decodeText('') }
  if (model.destination === 'nether') {
    return decodeText(`${formatted('travel.note.nether1', language, { 'x': String(model.x), 'z': String(model.z) })} / ${formatted('travel.note.nether2', language)}`)
  }
  if (model.destination === 'end') { return decodeText(`${formatted('travel.note.end1', language)} / ${formatted('travel.note.end2', language)}`) }
  return formatted('travel.note.overworld', language)
}

const updateTravelText = (cells: TravelCells, model: DimensionTravelViewModel): void => {
  writeLocalizedTextUsing(cells.heading, (language) => {
    if (model.phase === 'portalWait') { return formatted('travel.portalWait', language, { dimension: names[language].nether }) }
    return formatted('travel.heading', language, { dimension: names[language][model.destination] })
  })
  writeLocalizedTextUsing(cells.detail, (language) => {
    if (model.phase === 'portalWait') { return formatted('travel.portalWaitNote', language, { secs: String(Math.max(ZERO, PORTAL_SECONDS - model.elapsedSeconds)) }) }
    return formatted('travel.preparing', language, { 'n': String(model.done), total: String(model.total) })
  })
  writeLocalizedTextUsing(cells.note, (language) => travelNote(model, language))
  writeLocalizedTextUsing(cells.safe, (language) => {
    if (model.phase === 'portalWait' || !model.singlePlayer) { return decodeText('') }
    return formatted('travel.safe', language)
  })
}

const updateTravel = (cells: TravelCells, model: DimensionTravelViewModel): void => {
  const waiting = model.phase === 'portalWait'
  writeHidden(cells.noteHidden, waiting)
  writeHidden(cells.safeHidden, waiting || !model.singlePlayer)
  if (waiting) { cells.root.setAttribute('data-screen-state', 'portalWait') } else { cells.root.setAttribute('data-screen-state', model.destination) }
  cells.root.style.setProperty('background-color', travelBackground(model))
  updateTravelProgress(cells, model)
  updateTravelText(cells, model)
}

export const createDimensionTravelView = (factory: DomElementFactory, parent: DomElement): DimensionTravelView => {
  const root = createTravelRoot(factory, parent)
  const cells = createTravelCells(root, createTravelElements(factory, root))
  return { render: (model) => {
    writeHidden(cells.hidden, typeof model === 'undefined')
    if (typeof model === 'undefined') { root.style.setProperty('display', 'none'); return }
    root.style.setProperty('display', 'grid')
    updateTravel(cells, model)
  }, root }
}
