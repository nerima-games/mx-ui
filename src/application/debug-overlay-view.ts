import {
  type DebugOverlayModel,
  type DebugOverlaySnapshot,
  debugOverlayModel,
} from '../domain/debug-overlay.js'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import type { ScreenIdentifier, ScreenNumber } from '../screens/values.js'
import {
  type UiLanguage,
  type UiMessageKey,
  type UiMessageText,
  UiMessageTextSchema,
  translateUiMessage,
} from '../domain/ui-language.js'
import { attributeCell, textCell, writeHidden, writeText } from './dom-write.js'
import { setLocalizedAttribute, writeLocalizedTextUsing } from './ui-localization.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { Schema } from 'effect'

export type DebugTarget = Readonly<{ name: UiMessageText; id: ScreenIdentifier; details: ReadonlyArray<UiMessageText> }>
export type DebugTelemetry = Readonly<{
  version: UiMessageText; build: UiMessageText; session: UiMessageText; world: ScreenNumber; overlay: UiMessageText
  pointer: UiMessageText; input: UiMessageText; p99: ScreenNumber; targetFps: ScreenNumber
  light: UiMessageText; difficulty: UiMessageText; chunks: UiMessageText; entities: UiMessageText
  heap: UiMessageText; renderer: UiMessageText; display: UiMessageText; save: UiMessageText
  stages: ReadonlyArray<Readonly<{ name: UiMessageText; milliseconds: ScreenNumber; overBudget: boolean }>>
}>

/** The F3 key combinations the host implements. The key line names only these, plus F2. */
export type DebugHostKeys = Readonly<{ chunkBorders?: boolean; hitboxes?: boolean }>

export type DebugOverlayView = Readonly<{
  root: DomElement
  render: (model: DebugOverlayModel) => void
  update: (snapshot: DebugOverlaySnapshot) => void
  renderTarget: (target: DebugTarget | undefined) => void
  renderTelemetry: (telemetry: DebugTelemetry | undefined) => void
}>

const optionalNumber = (language: UiLanguage, value: number | null): string => {
  if (value === null) {
    return translateUiMessage(language, 'debug.none')
  }

  return String(value)
}

const optionalBoolean = (language: UiLanguage, value: boolean | null): string => {
  if (value === null) {
    return translateUiMessage(language, 'debug.none')
  }
  if (value) {
    return translateUiMessage(language, 'debug.true')
  }
  return translateUiMessage(language, 'debug.false')
}

const coordinateLine = (language: UiLanguage, model: DebugOverlayModel): string => {
  if (model.coordinates === null) {
    return translateUiMessage(language, 'debug.none')
  }

  return `${String(model.coordinates.worldX)}, ${String(model.coordinates.worldY)}, ${String(model.coordinates.worldZ)}`
}

const chunkLine = (language: UiLanguage, model: DebugOverlayModel): string => {
  if (model.chunk === null) {
    return translateUiMessage(language, 'debug.none')
  }
  return `${String(model.chunk.chunkX)}, ${String(model.chunk.chunkZ)}`
}

const facingLine = (language: UiLanguage, model: DebugOverlayModel): string => {
  if (model.facing === null) {
    return translateUiMessage(language, 'debug.none')
  }

  return translateUiMessage(language, 'debug.yaw-pitch', {
    pitch: model.facing.pitchRadians,
    yaw: model.facing.yawRadians,
  })
}

const worldTimeLine = (language: UiLanguage, model: DebugOverlayModel): string => {
  if (model.worldTime === null) {
    return translateUiMessage(language, 'debug.none')
  }

  return translateUiMessage(language, 'debug.ticks', {
    dayLengthTicks: model.worldTime.dayLengthTicks,
    ticks: model.worldTime.ticks,
  })
}

const LAST_SEGMENT_INDEX = -1

const dimensionMessageKey = (dimension: string): UiMessageKey | null => {
  const id = dimension.split(':').at(LAST_SEGMENT_INDEX)?.toLowerCase()
  if (id === 'overworld') {
    return 'debug.dimension.overworld'
  }
  if (id === 'nether' || id === 'the_nether') {
    return 'debug.dimension.nether'
  }
  if (id === 'end' || id === 'the_end') {
    return 'debug.dimension.end'
  }
  return null
}

const qualityMessageKey = (quality: string): UiMessageKey | null => {
  if (quality === 'low') {
    return 'settings.choice.graphics.low'
  }
  if (quality === 'medium') {
    return 'settings.choice.graphics.medium'
  }
  if (quality === 'high') {
    return 'settings.choice.graphics.high'
  }
  if (quality === 'ultra') {
    return 'settings.choice.graphics.ultra'
  }
  return null
}

const optionalDimension = (language: UiLanguage, value: string | null): string => {
  if (value === null) {
    return translateUiMessage(language, 'debug.none')
  }
  const key = dimensionMessageKey(value)
  if (key === null) {
    return value
  }
  return translateUiMessage(language, key)
}

const optionalQuality = (language: UiLanguage, value: string | null): string => {
  if (value === null) {
    return translateUiMessage(language, 'debug.none')
  }
  const key = qualityMessageKey(value)
  if (key === null) {
    return value
  }
  return translateUiMessage(language, key)
}

const decodeUiMessageText = Schema.decodeUnknownSync(UiMessageTextSchema)
const STAGE_COUNT = 4
const START_INDEX = 0

const debugOverlayText = (language: UiLanguage, model: DebugOverlayModel): UiMessageText =>
  decodeUiMessageText([
    translateUiMessage(language, 'debug.fps', { fps: optionalNumber(language, model.fps) }),
    translateUiMessage(language, 'debug.coordinates', { coordinates: coordinateLine(language, model) }),
    translateUiMessage(language, 'debug.chunk', { chunk: chunkLine(language, model) }),
    translateUiMessage(language, 'debug.facing', { facing: facingLine(language, model) }),
    translateUiMessage(language, 'debug.dimension', { dimension: optionalDimension(language, model.dimension) }),
    translateUiMessage(language, 'debug.biome', { biome: model.biome ?? translateUiMessage(language, 'debug.none') }),
    translateUiMessage(language, 'debug.loaded-chunk-count', { count: optionalNumber(language, model.loadedChunkCount) }),
    translateUiMessage(language, 'debug.fault-count', { count: optionalNumber(language, model.faultCount) }),
    translateUiMessage(language, 'debug.world-time', { worldTime: worldTimeLine(language, model) }),
    translateUiMessage(language, 'debug.frame-delta', { seconds: optionalNumber(language, model.frameDeltaSecs) }),
    translateUiMessage(language, 'debug.gpu-timing-supported', { supported: optionalBoolean(language, model.gpuTimingSupported) }),
    translateUiMessage(language, 'debug.gpu-time', { milliseconds: optionalNumber(language, model.latestGpuTimeMs) }),
    translateUiMessage(language, 'debug.quality', { quality: optionalQuality(language, model.qualityPreset) }),
  ].join('\n'))

const createRoot = (factory: DomElementFactory): DomElement => {
  const root = factory.createElement('section')
  Object.entries({ 'data-allow-internal-ids': 'true', 'data-mx-ui': 'debug-overlay', 'data-screen': 'S20', hidden: '', role: 'region' }).forEach(([key, value]) => root.setAttribute(key, value))
  declarePalette(root)
  setLocalizedAttribute(root, 'aria-label', 'debug.overlay')
  Object.entries({ color: PALETTE_VAR.ink, 'font-family': 'monospace', 'font-size': '13px', 'white-space': 'pre' }).forEach(([key, value]) => root.style.setProperty(key, value))
  return root
}
const createAxes = (factory: DomElementFactory): DomElement => {
  const axes = factory.createElement('div')
  axes.setAttribute('aria-hidden', 'true')
  axes.setAttribute('data-debug-axes', '')
  axes.style.setProperty('position', 'fixed')
  axes.style.setProperty('left', '50%')
  axes.style.setProperty('top', '50%')
  ;([
    ['X', PALETTE_VAR.statusAlert, '0deg'],
    ['Y', PALETTE_VAR.statusOk, '-90deg'],
    ['Z', PALETTE_VAR.statusInfo, '135deg'],
  ] as const).forEach(([label, color, angle]) => {
    const axis = factory.createElement('span')
    axis.textContent = label
    axis.style.setProperty('position', 'absolute')
    axis.style.setProperty('width', '24px')
    axis.style.setProperty('border-top', `2px solid ${color}`)
    axis.style.setProperty('color', color)
    axis.style.setProperty('transform-origin', 'left center')
    axis.style.setProperty('transform', `rotate(${angle})`)
    axes.appendChild(axis)
  })
  return axes
}
const createStageRows = (factory: DomElementFactory, left: DomElement) => Array.from({ length: STAGE_COUNT }, () => {
  const row = factory.createElement('div')
  row.setAttribute('hidden', '')
  left.appendChild(row)
  const hidden = attributeCell(row, 'hidden')
  hidden.previous = ''
  return { color: '', hidden, row, text: textCell(row) }
})
const positionShortcuts = (shortcuts: DomElement): void => {
  shortcuts.style.setProperty('position', 'fixed')
  shortcuts.style.setProperty('left', 'var(--mx-ui-safe-area-left, env(safe-area-inset-left, 0px))')
  shortcuts.style.setProperty('bottom', 'var(--mx-ui-safe-area-bottom, env(safe-area-inset-bottom, 0px))')
}
const createPanels = (factory: DomElementFactory, root: DomElement) => {
  const columns = factory.createElement('div')
  Object.entries({ display: 'grid', gap: '16px', 'grid-template-columns': '1fr 1fr' }).forEach(([key, value]) => columns.style.setProperty(key, value))
  const left = factory.createElement('div'), leftText = factory.createElement('div'), right = factory.createElement('div'), shortcuts = factory.createElement('div')
  left.appendChild(leftText)
  const stageRows = createStageRows(factory, left)
  ;[left, right, shortcuts].forEach((element) => element.style.setProperty('background', PALETTE_VAR.scrim))
  positionShortcuts(shortcuts)
  ;[left, right].forEach((element) => columns.appendChild(element))
  ;[columns, shortcuts, createAxes(factory)].forEach((element) => root.appendChild(element))
  return { cell: textCell(leftText), rightCell: textCell(right), shortcutsCell: textCell(shortcuts), stageRows }
}
const stageStyle = (overBudget: boolean): readonly [string, string] => {
  if (overBudget) { return ['! ', 'var(--ui-warn-text)'] }
  return ['', 'var(--ui-text)']
}
const drawStage = (entry: ReturnType<typeof createStageRows>[number], stage: DebugTelemetry['stages'][number] | undefined): void => {
  writeHidden(entry.hidden, !stage)
  if (!stage) { return }
  const [prefix, color] = stageStyle(stage.overBudget)
  writeText(entry.text, `${prefix}${stage.name}: ${stage.milliseconds}ms`)
  if (entry.color !== color) { entry.row.style.setProperty('color', color); entry.color = color }
}
type F3Key = Extract<keyof typeof SCREEN_STRINGS, `f3.${string}`>
const f3 = (language: UiLanguage, key: F3Key, values: Readonly<Record<string, string | number>> = {}): string =>
  SCREEN_STRINGS[key][language].replace(/\{(?<name>\w+)\}/gu, (_match, name: string) => String(values[name] ?? '—'))
const f3Label = (language: UiLanguage, key: F3Key, value: string): string => `${SCREEN_STRINGS[key][language].split(' ')[START_INDEX]} ${value}`
const telemetryLeft = (language: UiLanguage, telemetry: DebugTelemetry, model: DebugOverlayModel): string[] => [
  f3(language, 'f3.version', { build: telemetry.build, version: telemetry.version }),
  f3(language, 'f3.session', { 'n': telemetry.world, overlay: telemetry.overlay, state: telemetry.session }),
  f3(language, 'f3.input', { device: telemetry.input, pointer: telemetry.pointer }),
  f3(language, 'f3.fps', { fps: model.fps ?? '—', p99: telemetry.p99, target: telemetry.targetFps }),
]
const telemetryDetails = (language: UiLanguage, telemetry: DebugTelemetry, model: DebugOverlayModel): string[] => [
  f3(language, 'f3.biome', { biome: model.biome ?? '—', sky: telemetry.light }),
  f3Label(language, 'f3.difficulty', telemetry.difficulty),
  f3Label(language, 'f3.chunks', telemetry.chunks),
  f3Label(language, 'f3.entities', telemetry.entities),
]
const telemetryRight = (language: UiLanguage, telemetry: DebugTelemetry): string[] => [
  f3Label(language, 'f3.heap', telemetry.heap),
  f3(language, 'f3.renderer', { renderer: telemetry.renderer }),
  f3Label(language, 'f3.screen', telemetry.display),
]
const KEY_SEPARATOR = ' · '
const shortcutText = (language: UiLanguage, hostKeys: DebugHostKeys): string => {
  const hidden = [!hostKeys.chunkBorders && 'F3+G ', !hostKeys.hitboxes && 'F3+B ']
  return f3(language, 'f3.keys').split(KEY_SEPARATOR)
    .filter((entry) => !hidden.some((prefix) => typeof prefix === 'string' && entry.startsWith(prefix)))
    .join(KEY_SEPARATOR)
}

export const createDebugOverlayView = (factory: DomElementFactory, parent: DomElement, hostKeys: DebugHostKeys = {}): DebugOverlayView => {
  const root = createRoot(factory)
  const { cell, rightCell, shortcutsCell, stageRows } = createPanels(factory, root)
  parent.appendChild(root)
  let current: DebugOverlayModel | null = null, target: DebugTarget | undefined | null = null, telemetry: DebugTelemetry | undefined | null = null
  const draw = (): void => {
    if (!current) { return }
    const model = current
    writeLocalizedTextUsing(cell, (language) => {
      const lines = [debugOverlayText(language, model)]
      if (telemetry) {
        lines.unshift(decodeUiMessageText(telemetryLeft(language, telemetry, model).join('\n')))
        lines.push(decodeUiMessageText(telemetryDetails(language, telemetry, model).join('\n')))
      }
      return decodeUiMessageText(lines.join('\n'))
    })
    const stages = [...(telemetry?.stages ?? [])].sort((left, right) => right.milliseconds - left.milliseconds).slice(START_INDEX, STAGE_COUNT)
    stageRows.forEach((entry, index) => drawStage(entry, stages[index]))
    writeLocalizedTextUsing(rightCell, (language) => {
      const lines: string[] = []
      if (telemetry) { lines.push(...telemetryRight(language, telemetry)) }
      if (target) { lines.push(`${f3(language, 'f3.target', { id: target.id, name: target.name })}\n${target.details.join('\n')}`) }
      if (telemetry) { lines.push(f3Label(language, 'f3.save', telemetry.save)) }
      return decodeUiMessageText(lines.join('\n'))
    })
    writeLocalizedTextUsing(shortcutsCell, (language) => decodeUiMessageText(shortcutText(language, hostKeys)))
  }
  const render = (model: DebugOverlayModel): void => { current = model; draw() }

  return {
    render,
    renderTarget: (next) => { target = next; draw() },
    renderTelemetry: (next) => { telemetry = next; draw() },
    root,
    update: (snapshot) => render(debugOverlayModel(snapshot)),
  }
}
