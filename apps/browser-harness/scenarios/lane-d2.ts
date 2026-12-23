import { Schema } from 'effect'
import { AngleRadians } from '@nerima-games/mc-kernel'
import { createDeathMarkerView } from '../../../src/application/notification-death-marker'
import type { DomElement, DomHoverElement } from '../../../src/application/dom-surface'
import { createDebugOverlayView } from '../../../src/application/debug-overlay-view'
import { createNotSavingBadge } from '../../../src/application/not-saving-badge'
import { createNotificationView } from '../../../src/application/notification-view'
import { createGoalTrackerView } from '../../../src/application/goal-tracker-view'
import { createHudView } from '../../../src/application/hud-view'
import { SCREEN_STRINGS } from '../../../src/screens/strings'
import { createSaveIndicator } from '../../../src/application/save-indicator'
import { UiMessageTextSchema } from '../../../src/domain/ui-language'
import { ScreenIdentifierSchema, ScreenNumberSchema } from '../../../src/screens/values'
import { crowdedHudModel } from './crowded-hud-fixture'
import { saveActions, saveFixture, saveTime } from './save-status-fixture'
import type { ScenarioContext, ScenarioDefinition } from '../scenario-types'

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const id = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const numberValue = Schema.decodeUnknownSync(ScreenNumberSchema)
const hoverable = (element: DomElement): element is DomHoverElement =>
  'addEventListener' in element && typeof element.addEventListener === 'function' &&
  'removeEventListener' in element && typeof element.removeEventListener === 'function'
const createHover = (context: ScenarioContext): DomHoverElement => {
  const element = context.factory.createElement('div')
  if (!hoverable(element)) { throw new Error('Notification elements require hover events') }
  return element
}
const saves: ReadonlyArray<'failed' | 'retrying' | 'recovered'> = ['failed', 'retrying', 'recovered']
const saveScenarios: ReadonlyArray<ScenarioDefinition> = saves.map((state) => ({
  screen: 'd2', id: `save-${state}`, title: `Save ${state}`, surface: 'S14', isDefault: state === 'failed',
  mount: (context) => {
    const root = context.factory.createElement('div')
    root.setAttribute('data-mx-ui', 'd2')
    context.host.appendChild(root)
    const view = createSaveIndicator(context.factory, root, saveActions)
    const status = saveFixture(state, 0)
    let now = context.time
    const setTime = (seconds: number): void => { now = seconds; view.render(status, context.environment.lang ?? 'ja', saveTime(seconds)) }
    setTime(context.time)
    return { root, setTime, dispose: view.dispose, viewModel: () => ({ now, status }) }
  },
}))
const saveWithoutHistory: ScenarioDefinition = {
  screen: 'd2', id: 'save-failed-no-history', title: 'Save failed without history', surface: 'S14', isDefault: false,
  mount: (context) => {
    const root = context.factory.createElement('div')
    root.setAttribute('data-mx-ui', 'd2')
    context.host.appendChild(root)
    const view = createSaveIndicator(context.factory, root, { retry: () => null })
    const status = { state: 'failed', reason: 'quota', retryIn: text('0:24') } as const
    let now = context.time
    const setTime = (seconds: number): void => { now = seconds; view.render(status, context.environment.lang ?? 'ja', saveTime(seconds)) }
    setTime(context.time)
    return { root, setTime, dispose: view.dispose, viewModel: () => ({ now, status }) }
  },
}
const notifications: ReadonlyArray<ScenarioDefinition> = ['default', 'system'].map((variant) => ({
  screen: 'd2', id: `notifications-${variant}`, title: `Notifications ${variant}`, surface: 'S28', isDefault: false,
  mount: (context) => {
    let now = context.time
    const root = context.factory.createElement('div')
    root.setAttribute('data-mx-ui', 'd2-notifications')
    context.host.appendChild(root)
    const view = createNotificationView(context.factory, root, { clock: () => saveTime(now), createHoverElement: () => createHover(context), language: context.environment.lang ?? 'ja' })
    if (variant === 'default') {
      const marker = createDeathMarkerView(context.factory, root)
      marker.render({ distance: numberValue(84), bearing: AngleRadians(0.5), belowBoss: false }, context.environment.lang ?? 'ja')
      view.push({ kind: 'advancement', text: text('進捗を達成: 石器時代') })
      view.push({ kind: 'screenshot', text: text('スクリーンショットを保存しました'), open: () => root.setAttribute('data-screenshot-opened', '') })
      view.push({ kind: 'levelUp', text: text('レベル 5 になりました') })
    } else {
      view.push({ kind: 'inventoryFull', item: id('stone'), text: text('持ち物がいっぱいです') })
      view.push({ kind: 'bedMissing', text: text('ベッドが見つからないか、ふさがれていました') })
      view.push({ kind: 'travelFailed', text: text('移動できませんでした') })
    }
    const setTime = (seconds: number): void => { now = seconds; view.update() }
    return { root, setTime, dispose: view.dispose, viewModel: () => ({ now, variant }) }
  },
}))
const notSaving: ScenarioDefinition = {
  screen: 'd2', id: 'not-saving', title: 'Not saving', surface: 'S28', isDefault: false,
  mount: (context) => {
    const view = createNotSavingBadge(context.factory, context.host)
    view.render(true, context.environment.lang ?? 'ja')
    return { root: view.root, setTime: () => null, dispose: view.dispose, viewModel: () => ({ notSaving: true }) }
  },
}
const goalText = (key: 'goal.1' | 'goal.1.1' | 'goal.1.2' | 'goal.1.3' | 'goal.1.4' | 'goal.1.5' | 'goal.1.hint.1', language: 'ja' | 'en') => text(SCREEN_STRINGS[key][language].replace('{n}', '1'))
const notSavingCrowded: ScenarioDefinition = {
  screen: 'd2', id: 'not-saving-crowded', title: 'Not saving with the persistent HUD', surface: 'S28-crowded', isDefault: false,
  mount: (context) => {
    const language = context.environment.lang ?? 'ja'
    const root = context.factory.createElement('div')
    root.setAttribute('data-mx-ui', 'd2-crowded')
    root.setAttribute('data-screen', 'S28-crowded')
    root.style.setProperty('position', 'fixed')
    root.style.setProperty('inset', '0')
    context.host.appendChild(root)
    const hud = createHudView(context.factory, root, context.environment.motion)
    hud.root.style.setProperty('position', 'fixed')
    hud.root.style.setProperty('bottom', '0')
    hud.root.style.setProperty('width', '100%')
    hud.render(crowdedHudModel())
    const goals = createGoalTrackerView(context.factory, root)
    goals.render({ title: goalText('goal.1', language), stages: [
      { text: goalText('goal.1.1', language), status: 'current', hint: goalText('goal.1.hint.1', language) },
      { text: goalText('goal.1.2', language), status: 'pending' },
      { text: goalText('goal.1.3', language), status: 'pending' },
      { text: goalText('goal.1.4', language), status: 'pending' },
      { text: goalText('goal.1.5', language), status: 'pending' },
    ] }, language)
    createDeathMarkerView(context.factory, root).render({ distance: numberValue(84), bearing: AngleRadians(0.5), belowBoss: true }, language)
    const notificationsView = createNotificationView(context.factory, root, { clock: () => saveTime(context.time), createHoverElement: () => createHover(context), language })
    notificationsView.push({ kind: 'screenshot', text: text('スクリーンショットを保存しました'), open: () => null })
    notificationsView.push({ kind: 'bedMissing', text: text('ベッドが見つからないか、ふさがれていました') })
    notificationsView.push({ kind: 'travelFailed', text: text('移動できませんでした') })
    const badge = createNotSavingBadge(context.factory, root)
    badge.render(true, language)
    return { root, setTime: () => null, dispose: () => { goals.destroy(); notificationsView.dispose(); badge.dispose() }, viewModel: () => ({ notSaving: true }) }
  },
}
const targets = [
  ['log', '原木', 'oak_log', 'axis: y'],
  ['stone', '石', 'stone', '落ちる: いいえ（木のツルハシ以上が必要）'],
  ['repeater', 'リピーター', 'repeater', 'facing: north  delay: 2  powered: true'],
  ['comparator', 'コンパレーター', 'comparator', 'mode: 減算  out: 8'],
  ['wheat', '小麦', 'wheat_crop', '成長 4 / 7'],
  ['end-frame', 'エンドポータルの枠', 'end_portal_frame', 'アイ: あり  枠 11 / 12'],
] as const
const debugScenarios: ReadonlyArray<ScenarioDefinition> = targets.map(([key, name, identifier, detail]) => ({
  screen: 'd2', id: `debug-${key}`, title: `Debug ${key}`, surface: 'S20', isDefault: false,
  mount: (context) => {
    const view = createDebugOverlayView(context.factory, context.host, { chunkBorders: true, hitboxes: true })
    view.update({ cameraPose: undefined, dimension: undefined, worldTime: undefined, frame: undefined, gpuTimingSupported: undefined, latestGpuTimeMs: undefined, qualityPreset: undefined, chunk: undefined, biome: undefined, loadedChunkCount: undefined, faultCount: undefined })
    view.renderTelemetry({ version: text('v0.2.13'), build: text('release'), session: text('InGame'), world: numberValue(2), overlay: text('none'), pointer: text('locked'), input: text('keyboard + mouse'), p99: numberValue(21.4), targetFps: numberValue(65), light: text('sky 15 block 0'), difficulty: text('normal'), chunks: text('169/169 · pending 0'), entities: text('14 · hostile 0/8'), heap: text('182 / 512 MB'), renderer: text('WebGL2'), display: text('1280 × 720'), save: text('14:02 · next 14:07 · dirty 3'), stages: [{ name: text('render:draw'), milliseconds: numberValue(6.9), overBudget: false }, { name: text('render:chunk-mesh'), milliseconds: numberValue(4.2), overBudget: true }] })
    view.renderTarget({ name: text(name), id: id(identifier), details: [text(detail)] })
    view.root.removeAttribute('hidden')
    return { root: view.root, setTime: () => null, dispose: () => null, viewModel: () => ({ detail, identifier, name }) }
  },
}))
export const LANE_D2_SCENARIOS: ReadonlyArray<ScenarioDefinition> = [...saveScenarios, saveWithoutHistory, ...notifications, notSaving, notSavingCrowded, ...debugScenarios]
