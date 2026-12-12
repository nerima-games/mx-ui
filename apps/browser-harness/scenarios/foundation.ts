import type { DomElement, DomElementFactory } from '../../../src/application/dom-surface'
import {
  createKeyCap,
  createScreenButton,
  createScreenDialog,
  createScreenItemIcon,
  createScreenPanel,
  createScreenProgress,
  createScreenReason,
  createScreenSlider,
  createScreenSlot,
  createScreenToast,
  createScreenToastQueue,
  createScreenToggle,
  pushScreenToast,
} from '../../../src/screens/components'
import { createScreenSegmented, createScreenTooltip } from '../../../src/screens/interactions'
import type { ScenarioContext, ScenarioDefinition, ScenarioMount } from '../scenario-types'

const icon = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="16"%3E%3Crect width="16" height="16" fill="%23427939"/%3E%3C/svg%3E'

const addControls = (factory: DomElementFactory, root: DomElement): (() => void) => {
  const button = createScreenButton(factory, { name: 'play', screen: 'foundation', text: 'Play', variant: 'primary' })
  const tooltip = createScreenTooltip(factory, button.root, { id: 'foundation-tooltip', text: 'Start playing' })
  root.appendChild(button.root)
  root.appendChild(createKeyCap(factory, 'Enter'))
  root.appendChild(createScreenReason(factory, root, { id: 'foundation-reason', text: 'Choose a world first' }))
  root.appendChild(tooltip.root)
  tooltip.root.removeAttribute('hidden')
  return tooltip.dispose
}

const addInputs = (factory: DomElementFactory, root: DomElement): void => {
  root.appendChild(createScreenSlot(factory, { hud: true, index: 0, region: 'hotbar' }).root)
  root.appendChild(createScreenItemIcon(factory, icon, 3))
  root.appendChild(createScreenToggle(factory, { checked: true, key: 'music', label: 'Music' }).root)
  root.appendChild(createScreenSlider(factory, { key: 'volume', label: 'Volume', max: 100, min: 0, value: 50 }).root)
  root.appendChild(createScreenSegmented(factory, { choices: ['Easy', 'Normal', 'Hard'], key: 'difficulty', label: 'Difficulty', selected: 1 }).root)
}

const addStatus = (factory: DomElementFactory, root: DomElement): void => {
  const progress = createScreenProgress(factory, { entries: [{ label: 'World', state: 'active', stateLabel: 'Loading' }], label: 'Loading world', now: 50, screen: 'foundation' })
  const queue = createScreenToastQueue(factory)
  const safe = createScreenButton(factory, { name: 'cancel', screen: 'foundation', text: 'Cancel', variant: 'secondary' })
  const dialog = createScreenDialog(factory, safe.root, { labelId: 'foundation-dialog-title', name: 'confirm' })
  const title = factory.createElement('h2')
  title.setAttribute('id', 'foundation-dialog-title')
  title.textContent = 'Leave world?'
  dialog.root.appendChild(title)
  pushScreenToast(queue, createScreenToast(factory, { failure: false, kind: 'saved', text: 'World saved' }))
  ;[progress.root, queue.root, dialog.root].forEach((element) => root.appendChild(element))
}

const mountFoundation = ({ factory, host }: ScenarioContext): ScenarioMount => {
  const panel = createScreenPanel(factory, 'foundation')
  const disposeTooltip = addControls(factory, panel)
  host.appendChild(panel)
  addInputs(factory, panel)
  addStatus(factory, panel)
  return {
    dispose: () => { disposeTooltip(); host.textContent = '' },
    root: host,
    setTime: () => undefined,
    viewModel: () => ({ content: panel.textContent }),
  }
}

export const FOUNDATION_SCENARIOS: ReadonlyArray<ScenarioDefinition> = [{
  id: 'components',
  isDefault: true,
  mount: mountFoundation,
  screen: 'foundation',
  surface: 'Shared screen components',
  title: 'Shared components',
}]
