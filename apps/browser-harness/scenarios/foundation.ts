import type { DomElement, DomElementFactory } from '../../../src/application/dom-surface'
import { declarePalette } from '../../../src/application/palette-css'
import { Schema } from 'effect'
import { UiMessageTextSchema } from '../../../src/domain/ui-language'
import { ScreenAssetSourceSchema, ScreenIdentifierSchema, ScreenIndexSchema, ScreenNumberSchema } from '../../../src/screens/values'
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
const identifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)
const asset = Schema.decodeUnknownSync(ScreenAssetSourceSchema)
const indexValue = Schema.decodeUnknownSync(ScreenIndexSchema)
const numberValue = Schema.decodeUnknownSync(ScreenNumberSchema)

const mark = (root: DomElement, name: string): DomElement => {
  root.setAttribute('data-mx-ui', name)
  return root
}

const addControls = (factory: DomElementFactory, root: DomElement): (() => void) => {
  const button = createScreenButton(factory, { name: identifier('play'), screen: identifier('foundation'), text: message('Play'), variant: 'primary' })
  const tooltip = createScreenTooltip(factory, button.root, { id: identifier('foundation-tooltip'), text: message('Start playing') })
  button.root.setAttribute('aria-label', 'Play')
  root.appendChild(mark(button.root, 'foundation-button'))
  root.appendChild(mark(createKeyCap(factory, message('Enter')), 'foundation-keycap'))
  root.appendChild(mark(createScreenReason(factory, root, { id: identifier('foundation-reason'), text: message('Choose a world first') }), 'foundation-reason'))
  root.appendChild(mark(tooltip.root, 'foundation-tooltip'))
  tooltip.root.removeAttribute('hidden')
  return tooltip.dispose
}

const addInputs = (factory: DomElementFactory, root: DomElement): void => {
  const slot = createScreenSlot(factory, { hud: true, index: indexValue(0), region: identifier('hotbar') })
  slot.root.setAttribute('aria-label', 'Hotbar slot 1')
  root.appendChild(mark(slot.root, 'foundation-slot'))
  root.appendChild(mark(createScreenItemIcon(factory, asset(icon), numberValue(3)), 'foundation-icon'))
  root.appendChild(mark(createScreenToggle(factory, { checked: true, key: identifier('music'), label: message('Music') }).root, 'foundation-toggle'))
  root.appendChild(mark(createScreenSlider(factory, { key: identifier('volume'), label: message('Volume'), max: numberValue(100), min: numberValue(0), value: numberValue(50) }).root, 'foundation-slider'))
  root.appendChild(mark(createScreenSegmented(factory, { choices: ['Easy', 'Normal', 'Hard'].map((choice) => message(choice)), key: identifier('difficulty'), label: message('Difficulty'), selected: indexValue(1) }).root, 'foundation-segmented'))
}

const addStatus = (factory: DomElementFactory, root: DomElement): void => {
  const progress = createScreenProgress(factory, { entries: [{ label: message('World'), state: 'active', stateLabel: message('Loading') }], label: message('Loading world'), now: numberValue(50), screen: identifier('foundation') })
  const queue = createScreenToastQueue(factory)
  const safe = createScreenButton(factory, { name: identifier('cancel'), screen: identifier('foundation'), text: message('Cancel'), variant: 'secondary' })
  const dialog = createScreenDialog(factory, safe.root, { labelId: identifier('foundation-dialog-title'), name: identifier('confirm') })
  const title = factory.createElement('h2')
  title.setAttribute('id', 'foundation-dialog-title')
  title.textContent = 'Leave world?'
  dialog.root.appendChild(title)
  pushScreenToast(queue, mark(createScreenToast(factory, { failure: false, kind: identifier('saved'), text: message('World saved') }), 'foundation-toast'))
  ;[mark(progress.root, 'foundation-progress'), mark(queue.root, 'foundation-toast-queue'), mark(dialog.root, 'foundation-dialog')].forEach((element) => root.appendChild(element))
}

const mountFoundation = ({ factory, host }: ScenarioContext): ScenarioMount => {
  const root = mark(factory.createElement('div'), 'foundation')
  const panel = mark(createScreenPanel(factory, identifier('foundation')), 'foundation-panel')
  declarePalette(root)
  const disposeTooltip = addControls(factory, panel)
  root.appendChild(panel)
  host.appendChild(root)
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
