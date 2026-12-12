import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type FurnaceInteractionView, type FurnaceViewActions, createFurnaceView } from './furnace-view.js'
import { Result, Schema } from 'effect'
import { type TextCell, textCell } from './dom-write.js'
import { inheritUiLanguage, setLocalizedAttribute, uiLanguageForElement, writeLocalizedTextUsing } from './ui-localization.js'
import type { FurnaceScreenModel } from '../domain/furnace-screen-model.js'
import type { InventoryViewActions } from './inventory-view.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { UiMessageTextSchema } from '../domain/ui-language.js'
import { createInventoryWorkScreen } from './inventory-work-screen-view.js'

export type FurnaceScreen = Readonly<{
  root: DomElement
  render: (model: FurnaceScreenModel, interaction?: FurnaceInteractionView) => void
}>

const text = Schema.decodeUnknownSync(UiMessageTextSchema)

const createReading = (factory: DomElementFactory, parent: DomElement, id: string): TextCell => {
  const element = factory.createElement('p')
  element.setAttribute('data-mx-ui', id)
  inheritUiLanguage(parent, element)
  parent.appendChild(element)
  return textCell(element)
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

export const createFurnaceScreen = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: Readonly<{ furnace?: FurnaceViewActions; inventory?: InventoryViewActions }>,
): FurnaceScreen => {
  const shell = createInventoryWorkScreen(factory, parent, workScreenOptions(actions?.inventory))
  hideLegacyReadings(factory, shell.root)
  const furnace = createFurnaceView(factory, shell.content, actions?.furnace)
  const meter = createMeter(factory, shell.content)
  const fuel = createReading(factory, meter, 'furnace-fuel-items')
  const time = createReading(factory, shell.content, 'furnace-time-remaining')
  return {
    render: (model, interaction) => {
      const result = furnace.render(model.furnace, interaction)
      if (Result.isFailure(result)) {
        return
      }
      shell.renderInventory(model.inventory)
      meter.setAttribute('aria-valuenow', String(model.furnace.burnProgressPercent))
      meter.setAttribute('aria-valuetext', SCREEN_STRINGS['furnace.fuelLeft'][uiLanguageForElement(meter)].replace('{n}', String(model.fuelItemsRemaining)))
      writeLocalizedTextUsing(fuel, (language) => text(SCREEN_STRINGS['furnace.fuelLeft'][language].replace('{n}', String(model.fuelItemsRemaining))))
      writeLocalizedTextUsing(time, (language) => text(SCREEN_STRINGS['furnace.timeLeft'][language].replace('{secs}', String(model.cookingSecondsRemaining))))
    },
    root: shell.root,
  }
}
