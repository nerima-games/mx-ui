import { messageText as text, quantity as count } from '../../../src/application/screen-text'
import { applyUiLanguage } from '../../../src/application/ui-localization'
import { createEndingView, type EndingViewModel } from '../../../src/application/ending-view'
import { createHowToPlayView, type HowToPlayModel } from '../../../src/application/how-to-play-view'
import { createOnboardingGuideView, type OnboardingGuideModel } from '../../../src/application/onboarding-guide-view'
import type { ScenarioContext, ScenarioDefinition, ScenarioMount } from '../scenario-types'

const applyLanguage = (context: ScenarioContext): void => {
  if (typeof HTMLElement !== 'undefined' && context.host instanceof HTMLElement) { applyUiLanguage(context.host, context.environment.lang ?? 'en') }
}

const ending: EndingViewModel = { blocksMined: count(4812), days: count(12), deaths: count(3), playTime: text('9:41:07') }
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
  jumpKey: text('Space'),
  keys: { inventory: text('E'), look: text('Mouse'), mine: text('LMB'), move: text('WASD'), pause: text('Esc') },
  overdue: false,
}
const mountGuide = (context: ScenarioContext): ScenarioMount => {
  const view = createOnboardingGuideView(context.factory, context.host)
  view.render(guide)
  applyLanguage(context)
  return { dispose: view.destroy, root: view.root, setTime: () => undefined, viewModel: () => guide }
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

export const LANE_B_SCENARIOS: ReadonlyArray<ScenarioDefinition> = [
  { id: 'default', isDefault: true, mount: mountGuide, screen: 'S05', surface: 'Getting started', title: 'Getting started' },
  { id: 'default', isDefault: true, mount: mountHelp, screen: 'S16', surface: 'How to play', title: 'How to play' },
  { id: 'default', isDefault: true, mount: mountEnding, screen: 'S26', surface: 'Ending', title: 'Ending' },
]
