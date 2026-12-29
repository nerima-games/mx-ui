import { type AnvilInteractionView, type AnvilView, type AnvilViewActions, createAnvilView } from './anvil-view.js'
import type { DomElement, DomElementFactory, DomInputElement, DomInteractiveElement } from './dom-surface.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions } from './inventory-view.js'
import { type StationFailure, createStationLine, createStationScreen, writeStationCondition, writeStationLine } from './enchanting-table-screen-common.js'
import type { AnvilViewModel } from '../domain/anvil-view-model.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import { Result } from 'effect'
import type { ScreenIndex } from '../screens/values.js'
import { addWorkClose } from './inventory-screen-style.js'

export type AnvilScreenModel = Readonly<{
  anvil: AnvilViewModel | null
  inventory: InventoryViewModel
  playerLevel: ScreenIndex
  /** Damage stage 1 to 3. Without it the screen says nothing about damage. */
  condition?: ScreenIndex
  invalidCombination: boolean
}>

type AnvilScreen = Readonly<{
  root: DomElement
  render: (model: AnvilScreenModel, interaction?: AnvilInteractionView | null, inventoryInteraction?: InventoryInteractionView) => Result.Result<void, StationFailure<ReturnType<AnvilView['render']>> | StationFailure<ReturnType<InventoryView['render']>> | { readonly _tag: 'InvalidAnvilCondition' }>
}>
type AnvilReadings = Readonly<{ cost: DomElement; warning: DomElement; condition: DomElement; disabledOutput: DomElement }>
const TOO_EXPENSIVE = 40
const MIN_CONDITION = 1
const MAX_CONDITION = 3
const MAX_NAME_GRAPHEMES = 50
const segmenter = new Intl.Segmenter([], { granularity: 'grapheme' })
const FIRST_GRAPHEME = 0

const createDisabledOutput = (factory: DomElementFactory, content: DomElement): DomElement => {
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  button.setAttribute('disabled', '')
  button.setAttribute('data-mx-ui', 'anvil-screen-disabled-output')
  button.setAttribute('hidden', '')
  content.appendChild(button)
  return button
}

const createReadings = (factory: DomElementFactory, content: DomElement): AnvilReadings => {
  const rename = createStationLine(factory, content, 'anvil-screen-rename')
  const hint = createStationLine(factory, content, 'anvil-screen-hint')
  const cost = createStationLine(factory, content, 'anvil-screen-cost')
  const warning = createStationLine(factory, content, 'anvil-screen-warning')
  const note = createStationLine(factory, content, 'anvil-screen-note')
  const condition = createStationLine(factory, content, 'anvil-screen-condition')
  writeStationLine(rename, 'anvil.rename')
  writeStationLine(hint, 'anvil.renameHint')
  writeStationLine(note, 'anvil.repeatNote')
  return { condition, cost, disabledOutput: createDisabledOutput(factory, content), warning }
}

const addStyle = (factory: DomElementFactory, root: DomElement): void => {
  const style = factory.createElement('style')
  style.textContent = '[data-screen="S22"][data-invalid-output] [data-anvil-slot="output"] { display: none; } [data-screen="S22"] [data-anvil-slot] { width: 64px; height: 64px; } [data-screen="S22"] [data-anvil-slot="output"] { width: 76px; height: 76px; } [data-screen="S22"] [data-mx-ui="anvil-screen-warning"] { color: var(--ui-danger); } [data-screen="S22"] [data-mx-ui="anvil"] { display: flex; flex-direction: column; } [data-screen="S22"] [data-mx-ui="anvil-name"] { order: -1; }'
  root.appendChild(style)
}

const showWarning = (root: DomElement, readings: AnvilReadings, key: 'anvil.tooExpensive' | 'anvil.invalid'): void => {
  root.setAttribute('data-invalid-output', '')
  readings.disabledOutput.removeAttribute('hidden')
  readings.warning.removeAttribute('hidden')
  writeStationLine(readings.warning, key)
  writeStationLine(readings.disabledOutput, key)
}

const renderCondition = (element: DomElement, condition: AnvilScreenModel['condition']): void => {
  if (typeof condition === 'undefined') {
    element.setAttribute('hidden', '')
    return
  }
  element.removeAttribute('hidden')
  writeStationCondition(element, condition)
}

const renderReadings = (root: DomElement, readings: AnvilReadings, model: AnvilScreenModel & Readonly<{ anvil: AnvilViewModel }>): void => {
  writeStationLine(readings.cost, 'anvil.cost', { cost: model.anvil.levelCost, level: model.playerLevel })
  renderCondition(readings.condition, model.condition)
  if (model.anvil.levelCost >= TOO_EXPENSIVE) {
    showWarning(root, readings, 'anvil.tooExpensive')
  } else if (model.invalidCombination) {
    showWarning(root, readings, 'anvil.invalid')
  } else {
    root.removeAttribute('data-invalid-output')
    readings.disabledOutput.setAttribute('hidden', '')
    readings.warning.setAttribute('hidden', '')
  }
}

const limitedName = (value: string): string => Array.from(segmenter.segment(value), ({ segment }) => segment).slice(FIRST_GRAPHEME, MAX_NAME_GRAPHEMES).join('')

const anvilFactory = (factory: DomElementFactory): DomElementFactory => {
  function createElement(tagName: 'input'): DomInputElement
  function createElement(tagName: 'button'): DomInteractiveElement
  function createElement(tagName: string): DomElement
  function createElement(tagName: string): DomElement {
    if (tagName === 'input') {
      const input = factory.createElement('input')
      input.addEventListener('input', () => { input.value = limitedName(input.value) })
      return input
    }
    if (tagName === 'button') {
      return factory.createElement('button')
    }
    return factory.createElement(tagName)
  }
  return { createElement }
}

const renderInventoryAndReadings = (model: AnvilScreenModel & Readonly<{ anvil: AnvilViewModel }>, context: Readonly<{ shell: ReturnType<typeof createStationScreen>; readings: AnvilReadings; inventoryInteraction?: InventoryInteractionView }>): ReturnType<AnvilScreen['render']> => {
  const { shell, readings } = context
  const inventory = shell.renderInventory(model.inventory, context.inventoryInteraction)
  if (Result.isFailure(inventory)) {
    return inventory
  }
  renderReadings(shell.root, readings, model)
  return Result.void
}

const renderAnvilScreen = (model: AnvilScreenModel, anvil: AnvilView, context: Readonly<{ shell: ReturnType<typeof createStationScreen>; readings: AnvilReadings; interaction?: AnvilInteractionView | null | undefined; inventoryInteraction?: InventoryInteractionView }>): ReturnType<AnvilScreen['render']> => {
  if (typeof model.condition !== 'undefined' && (model.condition < MIN_CONDITION || model.condition > MAX_CONDITION)) {
    return Result.fail({ _tag: 'InvalidAnvilCondition' as const })
  }
  if (model.anvil === null) {
    return anvil.render(null, context.interaction)
  }
  const result = anvil.render(model.anvil, context.interaction)
  if (Result.isFailure(result)) {
    return result
  }
  return renderInventoryAndReadings({ ...model, anvil: model.anvil }, context)
}

export const createAnvilScreen = (factory: DomElementFactory, parent: DomElement, actions?: Readonly<{ anvil?: AnvilViewActions; inventory?: InventoryViewActions }>): AnvilScreen => {
  const shell = createStationScreen(factory, parent, { inventory: actions?.inventory, screen: 'S22', title: 'anvil.title' })
  addWorkClose(factory, shell.root, actions?.anvil?.onClose)
  const { onClose: _onClose, ...anvilActions } = actions?.anvil ?? {}
  const anvil = createAnvilView(anvilFactory(factory), shell.content, anvilActions)
  const readings = createReadings(factory, shell.content)
  addStyle(factory, shell.root)
  return {
    render: (model, interaction, inventoryInteraction) => renderAnvilScreen(model, anvil, {
      ...(typeof inventoryInteraction === 'undefined' ? {} : { inventoryInteraction }),
      interaction,
      readings,
      shell,
    }),
    root: shell.root,
  }
}
