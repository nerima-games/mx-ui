import { createMainMenuFlow } from '../../../src/application/main-menu-flow'
import { createCreateWorldView } from '../../../src/application/create-world-view'
import { createMainMenuTitleView } from '../../../src/application/main-menu-title-view'
import { createWorldListView, type WorldListItem } from '../../../src/application/world-list-view'
import { WorldIdSchema } from '@nerima-games/mc-kernel'
import { WorldNameTextSchema, WorldSeedValueSchema } from '../../../src/domain/ui3-brand-schemas'
import { Schema } from 'effect'
import { ScreenIndexSchema, ScreenNumberSchema } from '../../../src/screens/values'
import { UiMessageTextSchema } from '../../../src/domain/ui-language'
import { createLoadingSessionView, type LoadingSessionModel } from '../../../src/application/loading-session-view'
import { createStartupErrorView, type StartupErrorModel } from '../../../src/application/startup-error-view'
import { createMultiplayerJoinView, type MultiplayerJoinModel } from '../../../src/application/multiplayer-join-view'
import { createDimensionTravelView, type DimensionTravelViewModel } from '../../../src/application/dimension-travel-view'
import { applyUiLanguage } from '../../../src/application/ui-localization'
import { createQuitView, type QuitViewModel } from '../../../src/application/quit-view'
import type { ScenarioContext, ScenarioDefinition, ScenarioMount } from '../scenario-types'

const screenIndex = Schema.decodeUnknownSync(ScreenIndexSchema)
const number = Schema.decodeUnknownSync(ScreenNumberSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)
const seed = Schema.decodeUnknownSync(WorldSeedValueSchema)

const travelStates: ReadonlyArray<{ readonly id: string; readonly title: string; readonly model: DimensionTravelViewModel }> = [
  { id: 'portalWait', title: 'Portal wait', model: { phase: 'portalWait', elapsedSeconds: number(2) } },
  { id: 'travelNether', title: 'Nether', model: { phase: 'travel', destination: 'nether', done: screenIndex(108), total: screenIndex(169), x: number(14), z: number(-5), singlePlayer: true } },
  { id: 'travelEnd', title: 'End', model: { phase: 'travel', destination: 'end', done: screenIndex(108), total: screenIndex(169), x: number(0), z: number(0), singlePlayer: true } },
  { id: 'travelOverworld', title: 'Overworld', model: { phase: 'travel', destination: 'overworld', done: screenIndex(108), total: screenIndex(169), x: number(0), z: number(0), singlePlayer: true } },
]

const mountTravel = (context: ScenarioContext, model: DimensionTravelViewModel): ScenarioMount => {
  const view = createDimensionTravelView(context.factory, context.host)
  let current = model.phase === 'portalWait' ? { ...model, elapsedSeconds: number(Math.min(context.time, 4)), motion: context.environment.motion } : model
  const setTime = (seconds: number): void => {
    if (current.phase === 'portalWait') {
      current = { ...current, elapsedSeconds: number(Math.min(seconds, 4)) }
      view.render(current)
    }
  }
  view.render(current)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime, dispose: () => view.render(undefined), viewModel: () => current }
}

const quitStates: ReadonlyArray<{ readonly id: string; readonly title: string; readonly model: QuitViewModel }> = [
  { id: 'default', title: 'Saving', model: { mode: 'single', phase: 'running', step: 0, worldName: message('New World'), reason: message(''), lastSave: message(''), chunksDone: screenIndex(32), chunksTotal: screenIndex(64) } },
  { id: 'saveFails', title: 'Save failed', model: { mode: 'single', phase: 'failed', step: 0, worldName: message('New World'), reason: message('Storage full'), lastSave: message('14:02'), chunksDone: screenIndex(32), chunksTotal: screenIndex(64) } },
]

const mountQuit = (context: ScenarioContext, model: QuitViewModel): ScenarioMount => {
  const intent = (action: string): (() => void) => () => context.emitIntent({ action })
  const view = createQuitView(context.factory, context.host, {
    retry: intent('retry'), exportThenQuit: intent('exportThenQuit'), quitWithoutSaving: intent('quitWithoutSaving'),
    reload: intent('reload'), toTitle: intent('toTitle'),
  })
  view.render(model)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => model }
}

const joinStates: ReadonlyArray<{ readonly id: string; readonly title: string; readonly model: MultiplayerJoinModel }> = [
  { id: 'idle', title: 'Join server', model: { phase: 'idle', attempt: screenIndex(0), recent: [{ name: message('Recent server'), address: message('example.invalid:25565'), players: screenIndex(1), capacity: screenIndex(4), pingMs: number(42) }] } },
  { id: 'connecting', title: 'Connecting', model: { phase: 'connecting', step: 1, attempt: screenIndex(1), recent: [] } },
  { id: 'failed', title: 'Connection failed', model: { phase: 'failed', failure: { tag: 'Timeout' }, attempt: screenIndex(1), protocol: screenIndex(11), recent: [] } },
]

const mountJoin = (context: ScenarioContext, model: MultiplayerJoinModel): ScenarioMount => {
  const view = createMultiplayerJoinView(context.factory, context.host, {
    initial: { address: 'example.invalid:25565', displayName: 'Alex' },
    onJoin: (request) => context.emitIntent({ action: 'join', ...request }),
    onBack: () => context.emitIntent({ action: 'back' }),
  })
  view.render(model)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => model }
}

const loadingBase = { worldName: message('New World'), mode: 'survival', difficulty: 'normal', multiplayer: false, elapsedWithoutProgressSeconds: number(0) } as const
const loadingStates: ReadonlyArray<{ readonly id: string; readonly title: string; readonly model: LoadingSessionModel }> = [
  { id: 'default', title: 'Preparing', model: { ...loadingBase, phase: 'loading', stage: 0, fraction: number(0) } },
  { id: 'generate', title: 'Generating', model: { ...loadingBase, phase: 'loading', stage: 1, fraction: number(0.6), chunksDone: screenIndex(108), chunksTotal: screenIndex(169) } },
  { id: 'ready', title: 'Ready', model: { ...loadingBase, phase: 'ready' } },
  { id: 'failed', title: 'Failed', model: { ...loadingBase, phase: 'failed', stage: 2, reason: message('Terrain failed') } },
]
const mountLoading = (context: ScenarioContext, model: LoadingSessionModel): ScenarioMount => {
  const view = createLoadingSessionView(context.factory, context.host, {
    start: () => context.emitIntent({ action: 'start' }),
    cancel: () => context.emitIntent({ action: 'cancel' }),
  })
  view.render(model)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => model }
}

const errorStates: ReadonlyArray<{ readonly id: string; readonly title: string; readonly model: StartupErrorModel }> = [
  { id: 'webgl', title: '3D unavailable', model: { kind: 'webgl' } },
  { id: 'storage', title: 'Storage unavailable', model: { kind: 'storage' } },
  { id: 'crash', title: 'Stopped', model: { kind: 'crash', lastSave: message('14:02'), details: { version: message('1.2.3'), seed: seed(123), session: 'ingame', stage: 'render', error: 'stage-failed' } } },
  { id: 'outdated', title: 'Update available', model: { kind: 'outdated' } },
  { id: 'updated', title: 'Reload required', model: { kind: 'updated' } },
  { id: 'framed', title: 'Open directly', model: { kind: 'framed' } },
]
const mountError = (context: ScenarioContext, model: StartupErrorModel): ScenarioMount => {
  const intent = (action: string): (() => void) => () => context.emitIntent({ action })
  const view = createStartupErrorView(context.factory, context.host, {
    retry: intent('retry'), playWithoutSaving: intent('playWithoutSaving'), toTitle: intent('toTitle'),
    copyDetails: (details) => context.emitIntent({ action: 'copyDetails', details }),
    update: intent('update'), later: intent('later'), saveAndReload: intent('saveAndReload'), openDirect: intent('openDirect'),
  })
  view.render(model)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => model }
}

const world = (name: string, access: WorldListItem['access'] = 'ready'): WorldListItem => ({
  sessionId: Schema.decodeUnknownSync(WorldIdSchema)(name), name: Schema.decodeUnknownSync(WorldNameTextSchema)(name), access,
})
const titleStates: ReadonlyArray<{ readonly id: string; readonly worlds: ReadonlyArray<WorldListItem> }> = [
  { id: 'firstRun', worlds: [] }, { id: 'returning', worlds: [world('Mountain')] },
  { id: 'returningNeedsRecovery', worlds: [world('Mountain', 'needs-recovery')] },
  { id: 'lockedElsewhere', worlds: [world('Mountain', 'locked')] },
]
const mountTitle = (context: ScenarioContext, worlds: ReadonlyArray<WorldListItem>): ScenarioMount => {
  const intent = (action: string): (() => void) => () => context.emitIntent({ action })
  const view = createMainMenuTitleView(context.factory, context.host, {
    create: intent('create'), load: (item) => context.emitIntent({ action: 'load', world: item }),
    worlds: intent('worlds'), multiplayer: intent('multiplayer'), settings: intent('settings'), help: intent('help'),
    language: (language) => { if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, language) } },
  })
  view.render(worlds)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => worlds }
}
const mountCreate = (context: ScenarioContext): ScenarioMount => {
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  const existingNames: ReadonlyArray<string> = []
  const view = createCreateWorldView(context.factory, context.host, {
    existingNames, onCreateWorld: (request) => context.emitIntent({ action: 'create', request }),
    onBack: () => context.emitIntent({ action: 'back' }),
  })
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => ({ existingNames }) }
}
const listStates: ReadonlyArray<{ readonly id: string; readonly worlds: ReadonlyArray<WorldListItem> }> = [
  { id: 'empty', worlds: [] },
  { id: 'default', worlds: [world('Mountain'), world('Forest', 'needs-recovery'), world('Desert', 'locked'), world('Ocean', 'too-new'), world('Valley', 'upgrade')] },
  { id: 'showDelete', worlds: [world('Mountain')] },
]
const mountWorldList = (context: ScenarioContext, worlds: ReadonlyArray<WorldListItem>, showDelete: boolean): ScenarioMount => {
  const intent = (action: string): (() => void) => () => context.emitIntent({ action })
  const view = createWorldListView(context.factory, context.host, {
    play: (item) => context.emitIntent({ action: 'play', world: item }),
    remove: (item) => context.emitIntent({ action: 'remove', world: item }),
    exportWorld: (item) => context.emitIntent({ action: 'export', world: item }),
    create: intent('create'), back: intent('back'),
  })
  view.render(worlds)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) {
    applyUiLanguage(context.host, context.environment.lang ?? 'en')
    if (showDelete) { context.host.querySelector<HTMLButtonElement>('article [role="group"] > button:last-child')?.click() }
  }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => worlds }
}

const mountMenuFlow = (context: ScenarioContext): ScenarioMount => {
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  const intent = (action: string): (() => void) => () => context.emitIntent({ action })
  const view = createMainMenuFlow(context.factory, context.host, { callbacks: {
    onCreateWorld: (request) => context.emitIntent({ action: 'create', request }),
    onLoadWorld: (item) => context.emitIntent({ action: 'load', world: item }),
    onDeleteWorld: (item) => context.emitIntent({ action: 'delete', world: item }),
    onExportWorld: (item) => context.emitIntent({ action: 'export', world: item }),
    onOpenMultiplayer: intent('multiplayer'), onOpenSettings: intent('settings'),
  }, onHelp: intent('help'), onLanguage: (language) => { if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, language) } } })
  const worlds: ReadonlyArray<WorldListItem> = []
  view.render(worlds)
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
  return { root: view.root, setTime: () => undefined, dispose: view.destroy, viewModel: () => worlds }
}

export const LANE_A_SCENARIOS: ReadonlyArray<ScenarioDefinition> = [
  { id: 'default', title: 'Menu flow', screen: 'main-menu-flow', surface: 'Main menu flow', isDefault: true, mount: mountMenuFlow },
  ...titleStates.map(({ id, worlds }, index) => ({
    id, title: id, screen: 'S01', surface: 'Title', isDefault: index === 0,
    mount: (context: ScenarioContext) => mountTitle(context, worlds),
  })),
  { id: 'default', title: 'New world', screen: 'S02', surface: 'Create world', isDefault: true, mount: mountCreate },
  ...listStates.map(({ id, worlds }, index) => ({
    id, title: id, screen: 'S03', surface: 'World list', isDefault: index === 1,
    mount: (context: ScenarioContext) => mountWorldList(context, worlds, id === 'showDelete'),
  })),
  ...loadingStates.map(({ id, title, model }, index) => ({
    id, title, screen: 'S04', surface: 'Loading session', isDefault: index === 0,
    mount: (context: ScenarioContext) => mountLoading(context, model),
  })),
  ...errorStates.map(({ id, title, model }, index) => ({
    id, title, screen: 'S30', surface: 'Startup error', isDefault: index === 0,
    mount: (context: ScenarioContext) => mountError(context, model),
  })),
  ...joinStates.map(({ id, title, model }, index) => ({
    id, title, screen: 'S15', surface: 'Multiplayer join', isDefault: index === 0,
    mount: (context: ScenarioContext) => mountJoin(context, model),
  })),
  ...travelStates.map(({ id, title, model }, index) => ({
    id, title, screen: 'S25', surface: 'Dimension travel', isDefault: index === 0,
    mount: (context: ScenarioContext) => mountTravel(context, model),
  })),
  ...quitStates.map(({ id, title, model }, index) => ({
    id, title, screen: 'S13', surface: 'Saving and quitting', isDefault: index === 0,
    mount: (context: ScenarioContext) => mountQuit(context, model),
  })),
]
