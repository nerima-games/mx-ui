import { BREWING_BOTTLE_SLOTS, BREWING_TIME_SECS, VANILLA_BREWING_RECIPES, getDisplayName } from '@nerima-games/mc-kernel'
import { type Brand, Result, Schema } from 'effect'
import { type BrewingBottleIndex, brewingViewModel } from '../domain/brewing-view-model.js'
import { type BrewingViewActions, createBrewingView } from './brewing-view.js'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import type { InventoryView, InventoryViewActions } from './inventory-view.js'
import { type StationFailure, createStationLine, createStationScreen, writeStationLine } from './enchanting-table-screen-common.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { inheritUiLanguage, setLocalizedAttribute, setLocalizedText, writeLocalizedTextUsing } from './ui-localization.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import type { ScreenIndex } from '../screens/values.js'
import { addWorkClose } from './inventory-screen-style.js'
import { textCell } from './dom-write.js'

type BrewingModel = ReturnType<typeof brewingViewModel>
export type BrewingBottleColor = string & Brand.Brand<'BrewingBottleColor'>
export const BrewingBottleColorSchema: Schema.Codec<BrewingBottleColor, string> = Schema.String.check(
  Schema.isPattern(/^#[0-9a-f]{6}$/iu),
).pipe(Schema.brand('BrewingBottleColor'))
export type BrewingBottleDetails = Readonly<{ color: BrewingBottleColor; tooltip: Readonly<Record<UiLanguage, UiMessageText>> }>
export type BrewingScreenModel = Readonly<{
  brewing: BrewingModel
  bottleDetails: readonly [BrewingBottleDetails | null, BrewingBottleDetails | null, BrewingBottleDetails | null]
  inventory: InventoryViewModel
  resultName: Readonly<Record<UiLanguage, UiMessageText>>
  resultCount: ScreenIndex
}>

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const ZERO = 0
const ONE = 1
const HUNDRED = 100
const OUT_OF_SCOPE_BREWING_ITEMS = new Set(['sugar', 'glistering_melon_slice'])
const FIRST_STAGE = 0
const SECOND_STAGE = 1
const THIRD_STAGE = 2
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const validStack = (value: unknown): boolean => typeof value === 'undefined' || (isRecord(value) && typeof value['item'] === 'string' && typeof value['count'] === 'number' && Number.isFinite(value['count']) && value['count'] >= ZERO)
const validBrewingModel = (value: unknown): boolean => {
  if (!isRecord(value) || !Array.isArray(value['bottles']) || value['bottles'].length !== BREWING_BOTTLE_SLOTS || !validStack(value['fuel']) || !validStack(value['ingredient'])) {
    return false
  }
  if (typeof value['fuelCharges'] !== 'number' || !Number.isFinite(value['fuelCharges']) || value['fuelCharges'] < ZERO || !isRecord(value['progress'])) {
    return false
  }
  if (!value['bottles'].every((bottle) => isRecord(bottle) && typeof bottle['messageId'] === 'string' && validStack(bottle['stack']))) {
    return false
  }
  if (value['progress']['_tag'] === 'Idle') {
    return true
  }
  return value['progress']['_tag'] === 'Brewing' && typeof value['progress']['remainingSecs'] === 'number' && Number.isFinite(value['progress']['remainingSecs']) && value['progress']['remainingSecs'] >= ZERO
}
const displayName = (id: string, language: UiLanguage): string => Result.getOrThrow(getDisplayName({ id, kind: 'item', language }))

const knownStack = (stack: BrewingModel['fuel']): boolean => {
  if (typeof stack === 'undefined') {
    return true
  }
  return Result.isSuccess(getDisplayName({ id: stack.item, kind: 'item', language: 'en' })) && Result.isSuccess(getDisplayName({ id: stack.item, kind: 'item', language: 'ja' }))
}

const knownItems = (model: BrewingModel): boolean => knownStack(model.fuel) && knownStack(model.ingredient) && model.bottles.every((bottle) => knownStack(bottle.stack))
const hasBottleDetails = (model: BrewingScreenModel): boolean => Array.isArray(model.bottleDetails) && model.bottleDetails.length === BREWING_BOTTLE_SLOTS && model.brewing.bottles.every((bottle, index) => typeof bottle.stack === 'undefined' || Boolean(model.bottleDetails[index]))

const recipeStage = (input: string): typeof FIRST_STAGE | typeof SECOND_STAGE | typeof THIRD_STAGE => {
  if (input === 'water_bottle') {
    return FIRST_STAGE
  }
  if (input === 'awkward_potion') {
    return SECOND_STAGE
  }
  return THIRD_STAGE
}

const createGuideStages = (factory: DomElementFactory, root: DomElement): readonly [DomElement, DomElement, DomElement] => {
  const stages = [factory.createElement('div'), factory.createElement('div'), factory.createElement('div')] as const
  for (const [index, stage] of stages.entries()) {
    stage.setAttribute('data-mx-ui', 'brewing-screen-guide-stage')
    stage.setAttribute('data-stage', String(index + ONE))
    stage.style.setProperty('border', '2px solid var(--ui-line)')
    stage.style.setProperty('padding', '8px')
    inheritUiLanguage(root, stage)
    root.appendChild(stage)
  }
  return stages
}

const createGuidePanel = (factory: DomElementFactory, root: DomElement): DomElement => {
  const guide = factory.createElement('div')
  guide.setAttribute('data-mx-ui', 'brewing-screen-guide-panel')
  root.appendChild(guide)
  inheritUiLanguage(root, guide)
  return guide
}

const createGuide = (factory: DomElementFactory, parent: DomElement): void => {
  const root = createGuidePanel(factory, parent)
  const title = createStationLine(factory, root, 'brewing-screen-guide')
  writeStationLine(title, 'brew.guide')
  const stages = createGuideStages(factory, root)
  const recipes = VANILLA_BREWING_RECIPES.filter((recipe) => ![recipe.ingredient, recipe.output].some((item) => OUT_OF_SCOPE_BREWING_ITEMS.has(item)))
  for (const recipe of recipes) {
    const line = createStationLine(factory, stages[recipeStage(recipe.input)], 'brewing-screen-guide-step')
    writeLocalizedTextUsing(textCell(line), (language) => text(SCREEN_STRINGS['brew.guideStep'][language]
      .replace('{a}', () => displayName(recipe.input, language))
      .replace('{b}', () => displayName(recipe.ingredient, language))
      .replace('{result}', () => displayName(recipe.output, language))))
  }
}

type SlotRole = 'brewing.fuel-slot' | 'brewing.ingredient-slot' | 'brewing.bottle-1' | 'brewing.bottle-2' | 'brewing.bottle-3'
const BOTTLE_SLOTS = [
  { bottle: 0, role: 'brewing.bottle-1' },
  { bottle: 1, role: 'brewing.bottle-2' },
  { bottle: 2, role: 'brewing.bottle-3' },
] as const

const appendSlotLabel = (factory: DomElementFactory, group: DomElement, role: SlotRole): void => {
  const label = factory.createElement('span')
  label.setAttribute('data-mx-ui', 'brewing-screen-slot-label')
  inheritUiLanguage(group, label)
  setLocalizedText(label, role)
  group.appendChild(label)
}

const createSlotGroup = (factory: DomElementFactory, root: DomElement, role: SlotRole): DomElement => {
  const group = factory.createElement('div')
  group.setAttribute('data-mx-ui', 'brewing-screen-slot-group')
  group.setAttribute('role', 'group')
  inheritUiLanguage(root, group)
  setLocalizedAttribute(group, 'aria-label', role)
  appendSlotLabel(factory, group, role)
  root.appendChild(group)
  return group
}

const createSlot = (factory: DomElementFactory, root: DomElement, options: Readonly<{ actions: BrewingViewActions; role: SlotRole; bottle?: BrewingBottleIndex }>): DomElement => {
  const group = createSlotGroup(factory, root, options.role)
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  button.setAttribute('data-mx-ui', 'brewing-screen-slot')
  button.style.setProperty('width', '56px')
  button.style.setProperty('height', '56px')
  inheritUiLanguage(root, button)
  button.addEventListener('click', () => {
    if (typeof options.bottle === 'undefined') {
      options.actions.onIntent({ _tag: 'InsertSelectedItem' })
    } else {
      options.actions.onIntent({ _tag: 'CollectBottle', bottle: options.bottle })
    }
  })
  group.appendChild(button)
  return button
}

const renderSlot = (slot: DomElement, stack: BrewingModel['fuel'], detail?: BrewingBottleDetails | null): void => {
  if (typeof stack === 'undefined') {
    slot.style.removeProperty('box-shadow')
    slot.removeAttribute('title')
    setLocalizedText(slot, 'brewing.empty')
    return
  }
  if (detail) {
    slot.style.setProperty('box-shadow', `inset 0 -8px ${detail.color}`)
  } else {
    slot.style.removeProperty('box-shadow')
  }
  writeLocalizedTextUsing(textCell(slot), (language) => {
    if (detail) {
      slot.setAttribute('title', detail.tooltip[language])
    } else {
      slot.removeAttribute('title')
    }
    return text(`${displayName(stack.item, language)} ×${String(stack.count)}`)
  })
}

type BrewingScreen = Readonly<{ root: DomElement; render: (model: BrewingScreenModel) => Result.Result<void, StationFailure<ReturnType<InventoryView['render']>> | { readonly _tag: 'InvalidBrewingScreenInput' }> }>

type BrewingReadings = Readonly<{ fuel: DomElement; time: DomElement; fuelSlot: DomElement; ingredientSlot: DomElement; bottles: ReadonlyArray<DomElement>; progress: DomElement }>

const configureProgress = (progress: DomElement): void => {
  progress.setAttribute('data-mx-ui', 'brewing-screen-progress')
  progress.setAttribute('role', 'progressbar')
  setLocalizedAttribute(progress, 'aria-label', 'brewing.stand')
  progress.setAttribute('aria-valuemin', '0')
  progress.setAttribute('aria-valuemax', '100')
  progress.style.setProperty('height', '80px')
  progress.style.setProperty('width', '12px')
  progress.style.setProperty('background', 'linear-gradient(to top, var(--ui-accent) var(--brewing-progress, 0%), var(--ui-line) var(--brewing-progress, 0%))')
}

const createProgress = (factory: DomElementFactory, content: DomElement): DomElement => {
  const progress = factory.createElement('div')
  inheritUiLanguage(content, progress)
  configureProgress(progress)
  content.appendChild(progress)
  return progress
}

const createReadings = (factory: DomElementFactory, content: DomElement, actions: BrewingViewActions): BrewingReadings => {
  const fuel = createStationLine(factory, content, 'brewing-screen-fuel')
  const time = createStationLine(factory, content, 'brewing-screen-time')
  const keepsGoing = createStationLine(factory, content, 'brewing-screen-keeps-going')
  const fuelSlot = createSlot(factory, content, { actions, role: 'brewing.fuel-slot' })
  const ingredientSlot = createSlot(factory, content, { actions, role: 'brewing.ingredient-slot' })
  const bottles = BOTTLE_SLOTS.map((slot) => createSlot(factory, content, { actions, ...slot }))
  writeStationLine(keepsGoing, 'brew.keepsGoing')
  return { bottles, fuel, fuelSlot, ingredientSlot, progress: createProgress(factory, content), time }
}

const renderActiveProgress = (readings: BrewingReadings, model: BrewingScreenModel, remainingSecs: number): void => {
  const percent = Math.max(ZERO, Math.min(HUNDRED, HUNDRED * (ONE - remainingSecs / BREWING_TIME_SECS)))
  readings.progress.setAttribute('aria-valuenow', percent.toFixed(ONE))
  readings.progress.style.setProperty('--brewing-progress', `${String(percent)}%`)
  readings.time.removeAttribute('hidden')
  writeLocalizedTextUsing(textCell(readings.time), (language) => text(SCREEN_STRINGS['brew.timeLeft'][language]
    .replace('{secs}', () => remainingSecs.toFixed(ONE))
    .replace('{result}', () => model.resultName[language])
    .replace('{n}', () => String(model.resultCount))))
}

const renderProgress = (readings: BrewingReadings, model: BrewingScreenModel): void => {
  const { progress: state } = model.brewing
  const { _tag: tag } = state
  if (tag === 'Brewing') {
    renderActiveProgress(readings, model, state.remainingSecs)
  } else {
    readings.time.setAttribute('hidden', '')
    readings.progress.setAttribute('aria-valuenow', '0')
    readings.progress.style.setProperty('--brewing-progress', '0%')
  }
}

const renderReadings = (readings: BrewingReadings, model: BrewingScreenModel): void => {
  renderSlot(readings.fuelSlot, model.brewing.fuel)
  renderSlot(readings.ingredientSlot, model.brewing.ingredient)
  for (const [index, slot] of readings.bottles.entries()) {
    renderSlot(slot, model.brewing.bottles[index]?.stack, model.bottleDetails[index])
  }
  writeStationLine(readings.fuel, 'brew.fuel', { 'n': model.brewing.fuelCharges })
  renderProgress(readings, model)
}

export const createBrewingScreen = (factory: DomElementFactory, parent: DomElement, actions: Readonly<{ brewing: BrewingViewActions; inventory?: InventoryViewActions }>): BrewingScreen => {
  const shell = createStationScreen(factory, parent, { inventory: actions.inventory, screen: 'S23', title: 'brew.title' })
  addWorkClose(factory, shell.root, () => actions.brewing.onIntent({ _tag: 'Close' }))
  const brewing = createBrewingView(factory, shell.content, { ...actions.brewing, close: false, heading: false })
  const readings = createReadings(factory, shell.content, actions.brewing)
  createGuide(factory, shell.content)
  const style = factory.createElement('style')
  style.textContent = '[data-screen="S23"] [data-mx-ui="work-screen-content"] { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; } [data-screen="S23"] [data-mx-ui="work-screen-content"] > h1 { grid-column: 1 / -1; } [data-screen="S23"] [data-mx-ui="brewing-screen-slot-group"] { display: flex; align-items: center; gap: 8px; } [data-screen="S23"] [data-mx-ui="brewing-screen-slot-label"] { min-width: 6em; } [data-screen="S23"] [data-mx-ui="brewing-screen-guide-panel"] { grid-column: 2; grid-row: 2 / span 12; min-width: 0; } @media (max-width: 640px) { [data-screen="S23"] [data-mx-ui="work-screen-content"] { display: block; } }'
  shell.root.appendChild(style)
  return {
    render: (model: BrewingScreenModel): Result.Result<void, StationFailure<ReturnType<InventoryView['render']>> | { readonly _tag: 'InvalidBrewingScreenInput' }> => {
      if (!validBrewingModel(model.brewing) || !knownItems(model.brewing) || !hasBottleDetails(model)) {
        return Result.fail({ _tag: 'InvalidBrewingScreenInput' as const })
      }
      const inventory = shell.renderInventory(model.inventory)
      if (Result.isFailure(inventory)) {
        return inventory
      }
      brewing.render(model.brewing)
      renderReadings(readings, model)
      return Result.void
    },
    root: shell.root,
  }
}
