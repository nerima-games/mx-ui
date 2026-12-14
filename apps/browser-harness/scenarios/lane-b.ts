import { messageText as text, quantity as count } from '../../../src/application/screen-text'
import { applyUiLanguage } from '../../../src/application/ui-localization'
import { createEndingView, type EndingViewModel } from '../../../src/application/ending-view'
import { createHowToPlayView, type HowToPlayModel } from '../../../src/application/how-to-play-view'
import { createMultiplayerOverlayView, type MultiplayerOverlayModel } from '../../../src/application/multiplayer-overlay-view'
import { createOnboardingGuideView, type OnboardingGuideModel } from '../../../src/application/onboarding-guide-view'
import { createPauseOverlayView, type PauseOverlayModel } from '../../../src/application/pause-overlay-view'
import { createSettingsScreenView, type SettingsScreenModel } from '../../../src/application/settings-screen-view'
import { createSleepOverlayView, type SleepOverlayModel } from '../../../src/application/sleep-overlay-view'
import type { SettingsTab } from '../../../src/domain/ui-overlay'
import type { ScenarioContext, ScenarioDefinition, ScenarioMount } from '../scenario-types'

const applyLanguage = (context: ScenarioContext): void => {
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
}

const ending: EndingViewModel = { blocksMined: count(4812), days: count(12), deaths: count(3), playTime: text('9:41:07') }
const endings: Readonly<Record<'default' | 'singleDay', EndingViewModel>> = { default: ending, singleDay: { ...ending, days: count(1) } }
const mountEnding = (state: keyof typeof endings) => (context: ScenarioContext): ScenarioMount => {
  const model = endings[state]
  const view = createEndingView(context.factory, context.host, {
    openCredits: () => context.emitIntent({ action: 'credits' }),
    returnToOverworld: () => context.emitIntent({ action: 'returnToOverworld' }),
  })
  view.render(model)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => model }
}

const guide: OnboardingGuideModel = {
  collapsed: false,
  done: { inventory: false, look: true, mine: false, move: true, pause: false },
  input: 'keyboard',
  jumpKey: text('Space'),
  keys: { inventory: text('E'), look: text('Mouse'), mine: text('LMB'), move: text('WASD'), pause: text('Esc') },
  overdue: false,
}
const guides: Readonly<Record<'default' | 'touch' | 'overdue' | 'complete', OnboardingGuideModel>> = {
  complete: { ...guide, done: { inventory: true, look: true, mine: true, move: true, pause: true } },
  default: guide,
  overdue: { ...guide, overdue: true },
  touch: { ...guide, input: 'touch', keys: { inventory: text('Tap'), look: text('Drag'), mine: text('Hold'), move: text('Stick'), pause: text('Menu') } },
}
const mountGuide = (state: keyof typeof guides) => (context: ScenarioContext): ScenarioMount => {
  const model = guides[state]
  const view = createOnboardingGuideView(context.factory, context.host)
  view.render(model)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => model }
}

const help: HowToPlayModel = {
  keys: { chat: text('T'), drop: text('Q'), hotbar: text('1–9'), hud: text('F1'), inventory: text('E'), jump: text('Space'), mine: text('LMB'), move: text('WASD'), pick: text('MMB'), sneak: text('Shift'), sprint: text('Ctrl'), use: text('RMB'), view: text('F5') },
  rules: { breedMin: count(5), iframeSecs: count(0.5), sleepSecs: count(5), sprintMin: count(7), warnSecs: count(45) },
  tab: 'basics',
}
const mountHelp = (context: ScenarioContext): ScenarioMount => {
  let model = help
  const view = createHowToPlayView(context.factory, context.host, {
    back: () => context.emitIntent({ action: 'back' }),
    selectTab: (tab) => { model = { ...model, tab }; view.render(model); applyLanguage(context) },
  })
  view.render(model)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => model }
}

const SLEEP_SECS = 5
const MAX_PROGRESS = 1
const world = { details: text('Survival · Normal · Day 3, 12:40 · X 128 Y 64 Z -32'), lastSaved: text('3 seconds ago'), name: text('First World') }
const pauseModels: Readonly<Record<'default' | 'multiplayer' | 'relockFailed', PauseOverlayModel>> = {
  default: { multiplayer: false, participants: [], relockFailed: false, world },
  multiplayer: { multiplayer: true, participants: [text('Alex (you)'), text('Sam'), text('Riley')], relockFailed: false, world },
  relockFailed: { multiplayer: false, participants: [], relockFailed: true, world },
}
const mountPause = (state: keyof typeof pauseModels) => (context: ScenarioContext): ScenarioMount => {
  const model = pauseModels[state]
  const intent = (action: string) => () => context.emitIntent({ action })
  const view = createPauseOverlayView(context.factory, context.host, {
    copyAddress: intent('copyAddress'), openHowToPlay: intent('howToPlay'), openSettings: intent('settings'), quit: intent('quit'), resume: intent('resume'),
  })
  view.render(model)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => model }
}

const sleepModel = (seconds: number): SleepOverlayModel => ({ progress: count(Math.min(seconds / SLEEP_SECS, MAX_PROGRESS)), secs: count(SLEEP_SECS), state: 'sleeping' })
const staticSleepModels: Readonly<Record<'blocked' | 'waiting', SleepOverlayModel>> = {
  blocked: { block: { radius: count(8), reason: 'MonstersNearby' }, state: 'blocked' },
  waiting: { asleep: count(1), awake: text('Sam, Riley'), state: 'waiting', total: count(3) },
}
const initialSleepModel = (state: 'sleeping' | 'blocked' | 'waiting', time: number): SleepOverlayModel => {
  if (state === 'sleeping') { return sleepModel(time) }
  return staticSleepModels[state]
}
const mountSleep = (state: 'sleeping' | 'blocked' | 'waiting') => (context: ScenarioContext): ScenarioMount => {
  let model = initialSleepModel(state, context.time)
  const view = createSleepOverlayView(context.factory, context.host, { wake: () => context.emitIntent({ action: 'wake' }) })
  view.render(model)
  applyLanguage(context)
  const setTime = (seconds: number): void => {
    if (state !== 'sleeping') { return }
    model = sleepModel(seconds)
    view.render(model)
  }
  return { dispose: view.destroy, root: view.root, setTime, viewModel: () => model }
}

const settingsBase = {
  choices: { colorblind: 'none', difficulty: 'normal', language: 'en', quality: 'high', uiScale: 'm' },
  conflict: null,
  difficultyLocked: false,
  gamepadConnected: false,
  keys: [
    { action: text('Move forward'), conflict: false, key: text('W'), listening: false },
    { action: text('Jump'), conflict: false, key: text('Space'), listening: false },
    { action: text('Inventory'), conflict: false, key: text(''), listening: false },
  ],
  query: text(''),
  saved: true,
  sliders: { brightness: count(50), deadzone: count(10), fov: count(70), renderDistance: count(8), renderScale: count(100), sensitivity: count(100), stickSensitivity: count(100), volAmbient: count(70), volMaster: count(80), volMusic: count(60), volSfx: count(90) },
  suggestedDistance: count(8),
  toggles: { adaptive: true, captions: false, clouds: true, fullscreen: false, hintsGoals: true, invertY: false, reduceFlashing: false, reduceMotion: false, showFps: false, viewBob: true },
} as const
const settingsModels: Readonly<Record<'pause' | 'title', SettingsScreenModel>> = {
  pause: { ...settingsBase, from: 'pause', tab: 'video' },
  title: { ...settingsBase, from: 'title', tab: 'video' },
}
const withTab = (model: SettingsScreenModel, tab: SettingsTab): SettingsScreenModel => {
  if (model.from === 'pause') { return { ...model, tab } }
  if (tab === 'game') { return model }
  return { ...model, tab }
}
const mountSettings = (state: keyof typeof settingsModels) => (context: ScenarioContext): ScenarioMount => {
  let model = settingsModels[state]
  const intent = (action: string) => () => context.emitIntent({ action })
  const view = createSettingsScreenView(context.factory, context.host, {
    back: intent('back'),
    change: (change) => context.emitIntent({ action: 'change', id: change.id, value: change.value }),
    rebind: intent('rebind'),
    resetTab: intent('resetTab'),
    search: (query) => { model = { ...model, query }; view.render(model) },
    selectTab: (tab) => { model = withTab(model, tab); view.render(model) },
    showGuideAgain: intent('showGuideAgain'),
  })
  view.render(model)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => model }
}

const lines = [
  { failed: false, name: text('Sam'), text: text('Found iron by the river'), tone: 'player' },
  { failed: false, name: text(''), text: text('Riley joined'), tone: 'join' },
  { failed: false, name: text(''), text: text('Sam was slain by a zombie'), tone: 'death' },
  { failed: true, name: text('Alex'), text: text('Meet at the bed'), tone: 'player' },
] as const
const multiplayerModels: Readonly<Record<'typing' | 'playerList' | 'unstable' | 'disconnected', MultiplayerOverlayModel>> = {
  disconnected: { attempt: count(2), gaveUp: false, state: 'disconnected' },
  playerList: {
    latency: count(180),
    max: count(8),
    participants: [
      { host: true, name: text('Sam'), respawning: false, you: false },
      { host: false, name: text('Alex'), respawning: false, you: true },
      { host: false, name: text('Riley'), respawning: true, you: false },
    ],
    server: text('Friends server'),
    state: 'playerList',
  },
  typing: { lines, rateLimited: false, state: 'typing' },
  unstable: { latency: count(620), state: 'unstable' },
}
const mountMultiplayer = (state: keyof typeof multiplayerModels) => (context: ScenarioContext): ScenarioMount => {
  const model = multiplayerModels[state]
  const intent = (action: string) => () => context.emitIntent({ action })
  const view = createMultiplayerOverlayView(context.factory, context.host, {
    close: intent('close'), quitToTitle: intent('quitToTitle'), reconnectNow: intent('reconnectNow'), retry: intent('retry'), send: intent('send'),
  })
  view.render(model)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => model }
}

export const LANE_B_SCENARIOS: ReadonlyArray<ScenarioDefinition> = [
  { id: 'default', isDefault: true, mount: mountGuide('default'), screen: 'S05', surface: 'Getting started', title: 'Getting started' },
  { id: 'touch', isDefault: false, mount: mountGuide('touch'), screen: 'S05', surface: 'Getting started', title: 'Getting started on touch' },
  { id: 'overdue', isDefault: false, mount: mountGuide('overdue'), screen: 'S05', surface: 'Getting started', title: 'Getting started after three minutes' },
  { id: 'complete', isDefault: false, mount: mountGuide('complete'), screen: 'S05', surface: 'Getting started', title: 'Getting started completed' },
  { id: 'default', isDefault: true, mount: mountHelp, screen: 'S16', surface: 'How to play', title: 'How to play' },
  { id: 'default', isDefault: true, mount: mountEnding('default'), screen: 'S26', surface: 'Ending', title: 'Ending' },
  { id: 'singleDay', isDefault: false, mount: mountEnding('singleDay'), screen: 'S26', surface: 'Ending', title: 'Ending after one day' },
  { id: 'default', isDefault: true, mount: mountPause('default'), screen: 'S07', surface: 'Pause', title: 'Pause' },
  { id: 'multiplayer', isDefault: false, mount: mountPause('multiplayer'), screen: 'S07', surface: 'Pause', title: 'Pause in multiplayer' },
  { id: 'relockFailed', isDefault: false, mount: mountPause('relockFailed'), screen: 'S07', surface: 'Pause', title: 'Pause after the pointer lock was refused' },
  { id: 'sleeping', isDefault: true, mount: mountSleep('sleeping'), screen: 'S18', surface: 'Sleep', title: 'Sleeping' },
  { id: 'blocked', isDefault: false, mount: mountSleep('blocked'), screen: 'S18', surface: 'Sleep', title: 'Bed unusable' },
  { id: 'waiting', isDefault: false, mount: mountSleep('waiting'), screen: 'S18', surface: 'Sleep', title: 'Waiting for other players' },
  { id: 'pause', isDefault: true, mount: mountSettings('pause'), screen: 'S12', surface: 'Settings', title: 'Settings from the pause menu' },
  { id: 'title', isDefault: false, mount: mountSettings('title'), screen: 'S12', surface: 'Settings', title: 'Settings from the title screen' },
  { id: 'typing', isDefault: true, mount: mountMultiplayer('typing'), screen: 'S19', surface: 'Multiplayer', title: 'Typing in chat' },
  { id: 'playerList', isDefault: false, mount: mountMultiplayer('playerList'), screen: 'S19', surface: 'Multiplayer', title: 'Player list' },
  { id: 'unstable', isDefault: false, mount: mountMultiplayer('unstable'), screen: 'S19', surface: 'Multiplayer', title: 'Unstable connection' },
  { id: 'disconnected', isDefault: false, mount: mountMultiplayer('disconnected'), screen: 'S19', surface: 'Multiplayer', title: 'Disconnected' },
]
