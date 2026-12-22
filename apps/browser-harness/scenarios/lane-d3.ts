import type { ScenarioDefinition } from '../scenario-types'
import { SPAWN_VITALS, HOTBAR_SIZE } from '@nerima-games/mc-sim'
import { createHudView } from '../../../src/application/hud-view'
import { hudViewModel } from '../../../src/domain/hud-view-model'
import { createHeldToolScreenView } from '../../../src/application/held-tool-screen-view'
import { heldToolHidesHud } from '../../../src/domain/held-tool-screen'
import { createTouchControlsView, type TouchControlsModel } from '../../../src/application/touch-controls-view'

const inputs = {
  map: { kind: 'map' },
  compass: { kind: 'compass', compass: { kind: 'target', bearingRadians: Math.PI / 2 } },
  clock: { kind: 'clock', clock: { kind: 'time', dayFraction: 0.5 } },
  spyglass: { kind: 'spyglass', active: true },
} as const

const heldToolScenarios: ReadonlyArray<ScenarioDefinition> = (Object.keys(inputs) as ReadonlyArray<keyof typeof inputs>).map((id) => ({
  screen: 'S32', id, title: id, surface: 'S32', isDefault: id === 'map',
  mount: (context) => {
    const root = context.factory.createElement('div')
    root.setAttribute('data-mx-ui', 'S32')
    context.host.appendChild(root)
    const hud = createHudView(context.factory, root, context.environment.motion)
    hud.root.style.setProperty('position', 'absolute')
    hud.root.style.setProperty('bottom', '0')
    hud.root.style.setProperty('width', '100%')
    hud.render(hudViewModel(SPAWN_VITALS, Array.from({ length: HOTBAR_SIZE }, () => undefined), 0))
    if (heldToolHidesHud(inputs[id])) { hud.root.setAttribute('hidden', '') }
    const view = createHeldToolScreenView(context.factory, root)
    view.render(inputs[id], context.environment.lang ?? 'ja')
    return { root, setTime: () => undefined, dispose: () => { view.destroy(); hud.dispose() }, viewModel: () => inputs[id] }
  },
}))

const touchScenario = (screen: string, id: string, use: TouchControlsModel['use']): ScenarioDefinition => ({
  screen, id, title: id, surface: 'S29', isDefault: true,
  mount: (context) => {
    const root = context.factory.createElement('div')
    root.setAttribute('data-mx-ui', screen)
    root.style.setProperty('position', 'relative')
    root.style.setProperty('height', `calc(100vh - ${context.environment.safe * 2}px)`)
    context.host.appendChild(root)
    const hud = createHudView(context.factory, root, context.environment.motion)
    hud.root.style.setProperty('position', 'absolute')
    hud.root.style.setProperty('bottom', '0')
    hud.root.style.setProperty('width', '100%')
    hud.render(hudViewModel(SPAWN_VITALS, Array.from({ length: HOTBAR_SIZE }, () => undefined), 0))
    const model: TouchControlsModel = { visible: true, sneak: false, use }
    const view = createTouchControlsView(context.factory, root)
    view.render(model, context.environment.lang ?? 'ja')
    return { root, setTime: () => undefined, dispose: () => { view.destroy(); hud.dispose() }, viewModel: () => model }
  },
})

export const LANE_D3_SCENARIOS: ReadonlyArray<ScenarioDefinition> = [
  ...heldToolScenarios,
  touchScenario('S29', 'default', 'hidden'),
  touchScenario('d3', 'touch-use-pressed', 'pressed'),
]
