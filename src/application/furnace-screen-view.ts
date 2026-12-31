import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type FurnaceInteractionView, type FurnaceView, type FurnaceViewActions, createFurnaceView } from './furnace-view.js'
import type { InventoryInteractionView, InventoryView, InventoryViewActions } from './inventory-view.js'
import { Result, Schema } from 'effect'
import { type TextCell, attributeCell, textCell, writeHidden } from './dom-write.js'
import { addWorkClose, addWorkGuides } from './inventory-screen-style.js'
import { inheritUiLanguage, setLocalizedAttribute, writeLocalizedTextUsing } from './ui-localization.js'
import type { FurnaceScreenModel } from '../domain/furnace-screen-model.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { UiMessageTextSchema } from '../domain/ui-language.js'
import { createInventoryWorkScreen } from './inventory-work-screen-view.js'

type RenderFailure<Rendered> = Rendered extends Result.Result<void, infer Failure> ? Failure : never

export type FurnaceScreen = Readonly<{
  root: DomElement
  render: (model: FurnaceScreenModel, interaction?: FurnaceInteractionView, inventoryInteraction?: InventoryInteractionView) => Result.Result<void, RenderFailure<ReturnType<FurnaceView['render']>> | RenderFailure<ReturnType<InventoryView['render']>>>
}>

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
let headingNumber = 0
const HEADING_INCREMENT = 1
const EMPTY_FUEL = 0

const createHeading = (factory: DomElementFactory, root: DomElement): void => {
  const heading = factory.createElement('h1')
  headingNumber += HEADING_INCREMENT
  const id = `furnace-screen-title-${String(headingNumber)}`
  heading.setAttribute('id', id)
  root.setAttribute('aria-labelledby', id)
  inheritUiLanguage(root, heading)
  root.appendChild(heading)
  writeLocalizedTextUsing(textCell(heading), (language) => text(SCREEN_STRINGS['furnace.title'][language]))
}

const createReading = (factory: DomElementFactory, parent: DomElement, id: string): TextCell => {
  const element = factory.createElement('p')
  element.setAttribute('data-mx-ui', id)
  inheritUiLanguage(parent, element)
  parent.appendChild(element)
  return textCell(element)
}

const createGuide = (factory: DomElementFactory, root: DomElement): void => {
  const guide = createReading(factory, root, 'furnace-fuel-guide')
  const note = createReading(factory, root, 'furnace-keeps-going')
  writeLocalizedTextUsing(guide, (language) => text(SCREEN_STRINGS['furnace.fuelGuide'][language].replace('{logItems}', '1.5').replace('{coalItems}', '8')))
  writeLocalizedTextUsing(note, (language) => text(SCREEN_STRINGS['furnace.keepsGoing'][language]))
}

const createMeter = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const meter = factory.createElement('div')
  meter.setAttribute('data-mx-ui', 'furnace-fuel-meter')
  meter.setAttribute('role', 'meter')
  meter.setAttribute('aria-valuemin', '0')
  meter.setAttribute('aria-valuemax', '100')
  inheritUiLanguage(parent, meter)
  setLocalizedAttribute(meter, 'aria-label', 'furnace.fuel-remaining')
  parent.appendChild(meter)
  return meter
}

const hideLegacyReadings = (factory: DomElementFactory, root: DomElement): void => {
  const style = factory.createElement('style')
  style.textContent = '[data-screen="S10"] [data-mx-ui="furnace-burn-progress"] { display: none; }'
  root.appendChild(style)
}

const workScreenOptions = (actions?: InventoryViewActions): Readonly<{ screen: 'S10'; actions?: InventoryViewActions }> => {
  if (typeof actions === 'undefined') {
    return { screen: 'S10' }
  }
  return { actions, screen: 'S10' }
}

type FurnaceReadings = Readonly<{ meter: DomElement; fuel: TextCell; time: TextCell; goal: TextCell; goalHidden: ReturnType<typeof attributeCell> }>

const createReadings = (factory: DomElementFactory, root: DomElement): FurnaceReadings => {
  const meter = createMeter(factory, root)
  const fuel = createReading(factory, meter, 'furnace-fuel-items')
  const time = createReading(factory, root, 'furnace-time-remaining')
  const goal = createReading(factory, root, 'furnace-goal-eat')
  const goalHidden = attributeCell(goal.element, 'hidden')
  writeHidden(goalHidden, true)
  createGuide(factory, root)
  return { fuel, goal, goalHidden, meter, time }
}

const fuelReading = (model: FurnaceScreenModel, language: 'en' | 'ja'): string => {
  if (model.fuelItemsRemaining === EMPTY_FUEL) {
    return SCREEN_STRINGS['furnace.noFuel'][language]
  }
  return SCREEN_STRINGS['furnace.fuelLeft'][language].replace('{n}', String(model.fuelItemsRemaining))
}

const updateReadings = (readings: FurnaceReadings, model: FurnaceScreenModel): void => {
  const { meter, fuel, time, goal, goalHidden } = readings
  meter.setAttribute('aria-valuenow', String(model.furnace.burnProgressPercent))
  writeLocalizedTextUsing(fuel, (language) => {
    const reading = fuelReading(model, language)
    meter.setAttribute('aria-valuetext', reading)
    return text(reading)
  })
  writeLocalizedTextUsing(time, (language) => text(SCREEN_STRINGS['furnace.timeLeft'][language].replace('{secs}', String(model.cookingSecondsRemaining))))
  writeHidden(goalHidden, typeof model.goalEatHunger === 'undefined')
  if (typeof model.goalEatHunger !== 'undefined') {
    writeLocalizedTextUsing(goal, (language) => text(SCREEN_STRINGS['furnace.goalEat'][language].replace('{n}', String(model.goalEatHunger))))
  }
}

export const createFurnaceScreen = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: Readonly<{ furnace?: FurnaceViewActions; inventory?: InventoryViewActions }>,
): FurnaceScreen => {
  const shell = createInventoryWorkScreen(factory, parent, workScreenOptions(actions?.inventory))
  addWorkClose(factory, shell.root, actions?.furnace?.onClose)
  createHeading(factory, shell.root)
  hideLegacyReadings(factory, shell.root)
  const { onClose: _onClose, ...furnaceActions } = actions?.furnace ?? {}
  const furnace = createFurnaceView(factory, shell.content, furnaceActions)
  const readings = createReadings(factory, shell.content)
  addWorkGuides(factory, shell.root)
  return {
    render: (model, interaction, inventoryInteraction) => {
      const result = furnace.render(model.furnace, interaction)
      if (Result.isFailure(result)) {
        return result
      }
      const inventoryResult = shell.renderInventory(model.inventory, inventoryInteraction)
      if (Result.isFailure(inventoryResult)) {
        return inventoryResult
      }
      updateReadings(readings, model)
      return Result.void
    },
    root: shell.root,
  }
}
