import { Result, Schema } from 'effect'
import { ChunkAxis, DeltaTimeSecs, MonotonicTimeSecs } from '@nerima-games/mc-kernel'
import {
  INITIAL_PLAYER_POSE,
  cameraPoseOf,
} from '@nerima-games/mc-sim'
import { describe, expect, it } from 'vitest'
import {
  FaultCountSchema,
  FramesPerSecondSchema,
  LoadedChunkCountSchema,
  GpuTimeMillisecondsSchema,
  type DebugOverlayModel,
  type DebugOverlaySnapshot,
} from '../src/domain/debug-overlay'
import { createDebugOverlayView } from '../src/application/debug-overlay-view'
import { applyValidatedUiLanguage } from '../src/application/ui-localization'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { ScreenIdentifierSchema, ScreenNumberSchema } from '../src/screens/values'
import { fakeDocument, fakeElement, writeNames, type FakeElement } from './fake-dom'

const debugText = (root: FakeElement): string | null | undefined => root.children[0]?.children[0]?.children[0]?.textContent
const expectAxes = (root: FakeElement): void => {
  expect(root.children[2]?.children.map((axis) => axis.textContent)).toEqual(['X', 'Y', 'Z'])
  expect(root.children[2]?.children.map((axis) => axis.style.properties.get('color'))).toEqual(['var(--mx-ui-status-alert)', 'var(--mx-ui-status-ok)', 'var(--mx-ui-status-info)'])
  expect(root.children[2]?.children.map((axis) => axis.style.properties.get('transform'))).toEqual(['rotate(0deg)', 'rotate(-90deg)', 'rotate(135deg)'])
}
const expectTelemetryLanguage = (leftText: FakeElement | undefined, rightText: FakeElement | undefined): void => {
  expect(leftText?.textContent).toContain('Session playing')
  expect(leftText?.textContent).toContain('Input keyboard')
  expect(rightText?.textContent).toContain('Heap 100 MB')
  expect(rightText?.textContent).toContain('Save dirty 1')
  applyValidatedUiLanguage({ querySelectorAll: () => [leftText, rightText] }, 'ja')
  expect(leftText?.textContent).toContain('セッション playing')
  expect(leftText?.textContent).toContain('入力 keyboard')
  expect(rightText?.textContent).toContain('ヒープ 100 MB')
  expect(rightText?.textContent).toContain('保存 dirty 1')
  expect(rightText?.textContent).toContain('対象')
}

const emptySnapshot = (): DebugOverlaySnapshot => ({
  cameraPose: undefined,
  dimension: undefined,
  worldTime: undefined,
  frame: undefined,
  gpuTimingSupported: undefined,
  latestGpuTimeMs: undefined,
  qualityPreset: undefined,
  chunk: undefined,
  biome: undefined,
  loadedChunkCount: undefined,
  faultCount: undefined,
})

const facing = (yawRadians: number, pitchRadians: number): NonNullable<DebugOverlayModel['facing']> => {
  const result = cameraPoseOf(
    { ...INITIAL_PLAYER_POSE, yawRadians, pitchRadians },
    MonotonicTimeSecs(0),
  )
  if (Result.isSuccess(result)) {
    return {
      yawRadians: result.success.yawRadians,
      pitchRadians: result.success.pitchRadians,
    }
  }
  throw new Error('expected camera pose to be valid')
}

const populatedModel: DebugOverlayModel = {
  fps: Schema.decodeUnknownSync(FramesPerSecondSchema)(0),
  coordinates: { worldX: 0, worldY: 64, worldZ: -0.5 },
  chunk: null,
  loadedChunkCount: null,
  faultCount: null,
  facing: facing(0, -0.25),
  dimension: 'overworld',
  biome: null,
  worldTime: { ticks: 0, dayLengthTicks: 24_000 },
  frameDeltaSecs: DeltaTimeSecs(0),
  gpuTimingSupported: false,
  latestGpuTimeMs: Schema.decodeUnknownSync(GpuTimeMillisecondsSchema)(0),
  qualityPreset: 'low',
}

describe('createDebugOverlayView', () => {
  it('shows target details, orders the slowest stages, and marks stages over budget', () => {
    const factory = fakeDocument()
    const view = createDebugOverlayView(factory, factory.createElement('main'))
    const text = Schema.decodeUnknownSync(UiMessageTextSchema)
    const number = Schema.decodeUnknownSync(ScreenNumberSchema)
    view.renderTarget({ name: text('Log'), id: Schema.decodeUnknownSync(ScreenIdentifierSchema)('oak_log'), details: [text('axis: y')] })
    view.render(populatedModel)
    view.renderTarget({ name: text('Log'), id: Schema.decodeUnknownSync(ScreenIdentifierSchema)('oak_log'), details: [text('axis: y')] })
    view.renderTelemetry({ version: text('v1'), build: text('release'), session: text('playing'), world: number(1), overlay: text('none'), pointer: text('locked'), input: text('keyboard'), p99: number(20), targetFps: number(60), light: text('15'), difficulty: text('normal'), chunks: text('1'), entities: text('2'), heap: text('100 MB'), renderer: text('WebGL'), display: text('1280x720'), save: text('dirty 1'), stages: [{ name: text('fast'), milliseconds: number(1), overBudget: false }, { name: text('slow'), milliseconds: number(9), overBudget: true }] })
    const root = fakeElement(view.root)
    const left = root.children[0]?.children[0]
    expect(left?.children[1]?.textContent).toBe('! slow: 9ms')
    expect(left?.children[2]?.textContent).toBe('fast: 1ms')
    expect(left?.children[3]?.attributes.has('hidden')).toBe(true)
    expect(root.children[0]?.children[1]?.textContent).toContain('Log (oak_log)\naxis: y')
    expectAxes(root)
    expect(root.children[1]?.style.properties.get('bottom')).toContain('--mx-ui-safe-area-bottom')
    const leftText = left?.children[0]
    const rightText = root.children[0]?.children[1]
    expectTelemetryLanguage(leftText, rightText)
    view.renderTarget(undefined)
    expect(root.children[0]?.children[1]?.textContent).not.toContain('oak_log')
  })

  it('mounts an accessible, initially hidden debug region', () => {
    const factory = fakeDocument()
    const parent = fakeElement(factory.createElement('main'))
    const view = createDebugOverlayView(factory, parent)
    const root = fakeElement(view.root)

    expect(parent.children).toHaveLength(1)
    expect(root.tagName).toBe('section')
    expect(root.attributes.get('data-mx-ui')).toBe('debug-overlay')
    expect(root.attributes.get('data-allow-internal-ids')).toBe('true')
    expect(root.attributes.get('role')).toBe('region')
    expect(root.attributes.get('aria-label')).toBe('Debug overlay')
    expect(root.attributes.has('hidden')).toBe(true)
    expect(root.style.properties.get('white-space')).toBe('pre')
  })

  it('renders missing values in the default language and retains zero and false', () => {
    const factory = fakeDocument()
    const parent = factory.createElement('main')
    const view = createDebugOverlayView(factory, parent, { chunkBorders: true, hitboxes: true })
    const root = fakeElement(view.root)

    view.update(emptySnapshot())

    expect(debugText(root)).toBe(
      [
        'FPS: None',
        'Coordinates: None',
        'Chunk: None',
        'Facing: None',
        'Dimension: None',
        'Biome: None',
        'Loaded chunks: None',
        'Faults: None',
        'World time: None',
        'Frame delta: None',
        'GPU timing supported: None',
        'GPU time: None',
        'Quality: None',
      ].join('\n'),
    )

    expect(root.children[1]?.textContent).toContain('F3+G chunk borders')
    applyValidatedUiLanguage({ querySelectorAll: () => [root.children[1]] }, 'ja')
    expect(root.children[1]?.textContent).toContain('F3+G チャンク境界')
    view.render(populatedModel)

    expect(debugText(root)).toContain('FPS: 0')
    expect(debugText(root)).toContain('Coordinates: 0, 64, -0.5')
    expect(debugText(root)).toContain('Facing: Yaw: 0, Pitch: -0.25')
    expect(debugText(root)).toContain('Dimension: Overworld')
    expect(debugText(root)).toContain('World time: Ticks: 0, Day length: 24000')
    expect(debugText(root)).toContain('Frame delta: 0')
    expect(debugText(root)).toContain('GPU timing supported: No')
    expect(debugText(root)).toContain('GPU time: 0')
    expect(debugText(root)).toContain('Quality: Low')
  })

  it('updates with a public production frame and skips unchanged text writes', () => {
    const factory = fakeDocument()
    const parent = factory.createElement('main')
    const view = createDebugOverlayView(factory, parent)
    const root = fakeElement(view.root)
    const frame: NonNullable<DebugOverlaySnapshot['frame']> = {
      deltaSecs: DeltaTimeSecs(0.25),
      cameraPosition: { worldX: -1, worldY: 0, worldZ: 3 },
    }
    const snapshot: DebugOverlaySnapshot = {
      ...emptySnapshot(),
      frame,
    }

    view.update(snapshot)
    expect(debugText(root)).toContain('FPS: 4')
    expect(debugText(root)).toContain('Coordinates: -1, 0, 3')
    expect(debugText(root)).toContain('Frame delta: 0.25')

    const before = factory.mark()
    view.update(snapshot)
    expect(writeNames(factory.since(before))).toStrictEqual([])
  })

  it('displays host chunk, biome and counters and clears values that become unavailable', () => {
    const factory = fakeDocument()
    const view = createDebugOverlayView(factory, factory.createElement('main'))
    const root = fakeElement(view.root)
    view.update({
      ...emptySnapshot(),
      chunk: { chunkX: ChunkAxis(-2), chunkZ: ChunkAxis(0) },
      biome: 'plains',
      loadedChunkCount: Schema.decodeUnknownSync(LoadedChunkCountSchema)(12),
      faultCount: Schema.decodeUnknownSync(FaultCountSchema)(0),
    })
    expect(debugText(root)).toContain('Chunk: -2, 0')
    expect(debugText(root)).toContain('Biome: plains')
    expect(debugText(root)).toContain('Loaded chunks: 12')
    expect(debugText(root)).toContain('Faults: 0')

    view.update({ ...emptySnapshot(), loadedChunkCount: Schema.decodeUnknownSync(LoadedChunkCountSchema)(0), faultCount: Schema.decodeUnknownSync(FaultCountSchema)(5) })
    expect(debugText(root)).toContain('Chunk: None')
    expect(debugText(root)).toContain('Biome: None')
    expect(debugText(root)).toContain('Loaded chunks: 0')
    expect(debugText(root)).toContain('Faults: 5')

    view.update(emptySnapshot())
    expect(debugText(root)).toContain('Loaded chunks: None')
    expect(debugText(root)).toContain('Faults: None')
  })

  it('localizes supported dimensions and quality presets while preserving host extensions', () => {
    const factory = fakeDocument()
    const parent = factory.createElement('main')
    const view = createDebugOverlayView(factory, parent)
    const root = fakeElement(view.root)
    const dimensions = [
      ['minecraft:overworld', 'Dimension: Overworld'],
      ['minecraft:nether', 'Dimension: Nether'],
      ['minecraft:the_nether', 'Dimension: Nether'],
      ['minecraft:end', 'Dimension: The End'],
      ['minecraft:the_end', 'Dimension: The End'],
      ['mod:skylands', 'Dimension: mod:skylands'],
    ] as const

    for (const [dimension, expected] of dimensions) {
      view.render({ ...populatedModel, dimension: JSON.parse(JSON.stringify(dimension)), gpuTimingSupported: true })
      expect(debugText(root)).toContain(expected)
      expect(debugText(root)).toContain('GPU timing supported: Yes')
    }

    const qualities = [
      ['medium', 'Quality: Medium'],
      ['high', 'Quality: High'],
      ['ultra', 'Quality: Ultra'],
      ['cinematic', 'Quality: cinematic'],
    ] as const
    for (const [qualityPreset, expected] of qualities) {
      view.render({ ...populatedModel, qualityPreset: JSON.parse(JSON.stringify(qualityPreset)) })
      expect(debugText(root)).toContain(expected)
    }
  })
})

describe('debug overlay shortcuts', () => {
  it('lists only the toggles the host implements', () => {
    const shortcuts = (hostKeys?: Parameters<typeof createDebugOverlayView>[2]): string => {
      const factory = fakeDocument()
      const view = createDebugOverlayView(factory, factory.createElement('main'), hostKeys)
      view.update(emptySnapshot())
      return fakeElement(view.root).children[1]?.textContent ?? ''
    }
    expect(shortcuts()).not.toContain('F3+G')
    expect(shortcuts()).not.toContain('F3+B')
    expect(shortcuts({ chunkBorders: true })).toContain('F3+G')
    expect(shortcuts({ chunkBorders: true })).not.toContain('F3+B')
    expect(shortcuts({ hitboxes: true })).not.toContain('F3+G')
    expect(shortcuts({ hitboxes: true })).toContain('F3+B')
  })
})
