import { applyUiLanguage } from '../../../src/application/ui-localization'
import { createEndingView, type EndingViewModel } from '../../../src/application/ending-view'
import { createHowToPlayView, type HowToPlayModel } from '../../../src/application/how-to-play-view'
import { createOnboardingGuideView, type OnboardingGuideModel } from '../../../src/application/onboarding-guide-view'
import type { ScenarioContext, ScenarioDefinition, ScenarioMount } from '../scenario-types'

const applyLanguage = (context: ScenarioContext): void => {
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
}

const ending: EndingViewModel = { blocksMined: 4812, days: 12, deaths: 3, playTime: '9:41:07' }
const mountEnding = (context: ScenarioContext): ScenarioMount => {
  const view = createEndingView(context.factory, context.host, {
    openCredits: () => context.emitIntent({ action: 'credits' }),
    returnToOverworld: () => context.emitIntent({ action: 'returnToOverworld' }),
  })
  view.render(ending)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => ending }
}

const guide: OnboardingGuideModel = {
  collapsed: false,
  done: { inventory: false, look: true, mine: false, move: true, pause: false },
  input: 'keyboard',
  jumpKey: 'Space',
  keys: { inventory: 'E', look: 'Mouse', mine: 'LMB', move: 'WASD', pause: 'Esc' },
  overdue: false,
}
const mountGuide = (context: ScenarioContext): ScenarioMount => {
  const view = createOnboardingGuideView(context.factory, context.host)
  view.render(guide)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => guide }
}

const help: HowToPlayModel = {
  keys: { chat: 'T', drop: 'Q', hotbar: '1–9', hud: 'F1', inventory: 'E', jump: 'Space', mine: 'LMB', move: 'WASD', pick: 'MMB', sneak: 'Shift', sprint: 'Ctrl', use: 'RMB', view: 'F5' },
  rules: { breedMin: 5, iframeSecs: 0.5, sleepSecs: 5, sprintMin: 7, warnSecs: 45 },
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

export const LANE_B_SCENARIOS: ReadonlyArray<ScenarioDefinition> = [
  { id: 'default', isDefault: true, mount: mountGuide, screen: 'S05', surface: 'Getting started', title: 'Getting started' },
  { id: 'default', isDefault: true, mount: mountHelp, screen: 'S16', surface: 'How to play', title: 'How to play' },
  { id: 'default', isDefault: true, mount: mountEnding, screen: 'S26', surface: 'Ending', title: 'Ending' },
]
