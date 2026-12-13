import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type InventoryWorkScreen, type InventoryWorkScreenId, createInventoryWorkScreen } from './inventory-work-screen-view.js'
import { type Result, Schema } from 'effect'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { AnvilViewModel } from '../domain/anvil-view-model.js'
import type { InventoryViewActions } from './inventory-view.js'
import type { ScreenIndex } from '../screens/values.js'
import { addWorkGuides } from './inventory-screen-style.js'
import { textCell } from './dom-write.js'

export type StationFailure<Rendered> = Rendered extends Result.Result<unknown, infer Failure> ? Failure : never

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
let nextHeading = 0
const HEADING_INCREMENT = 1
type StationLineMarker = 'anvil-screen-rename' | 'anvil-screen-hint' | 'anvil-screen-cost' | 'anvil-screen-warning' | 'anvil-screen-note' | 'anvil-screen-condition' | 'brewing-screen-guide' | 'brewing-screen-guide-step' | 'brewing-screen-fuel' | 'brewing-screen-time' | 'brewing-screen-keeps-going' | 'enchant-item' | 'enchant-lapis' | 'enchant-level' | 'enchant-shelves' | 'enchant-shelves-hint' | 'trade-screen-offer-reason' | 'trade-screen-stock' | 'trade-screen-status' | 'trade-screen-confirmation'
type StationSubstitutions = Readonly<Partial<Record<'a' | 'b' | 'c' | 'n' | 'cost' | 'level', AnvilViewModel['levelCost'] | ScreenIndex>>>

const createHeading = (factory: DomElementFactory, shell: InventoryWorkScreen, title: ScreenStringKey): DomElement => {
  const heading = factory.createElement('h1')
  nextHeading += HEADING_INCREMENT
  const id = `station-screen-title-${String(nextHeading)}`
  heading.setAttribute('id', id)
  shell.root.setAttribute('aria-labelledby', id)
  inheritUiLanguage(shell.root, heading)
  shell.content.appendChild(heading)
  writeLocalizedTextUsing(textCell(heading), (language) => text(SCREEN_STRINGS[title][language]))
  return heading
}

const shellOptions = (screen: InventoryWorkScreenId, inventory: InventoryViewActions | undefined): Readonly<{ screen: InventoryWorkScreenId; actions?: InventoryViewActions }> => {
  if (inventory) {
    return { actions: inventory, screen }
  }
  return { screen }
}

export const createStationScreen = (factory: DomElementFactory, parent: DomElement, options: Readonly<{ screen: InventoryWorkScreenId; title: ScreenStringKey; inventory?: InventoryViewActions | undefined }>): InventoryWorkScreen & Readonly<{ heading: DomElement }> => {
  const shell = createInventoryWorkScreen(factory, parent, shellOptions(options.screen, options.inventory))
  const heading = createHeading(factory, shell, options.title)
  addWorkGuides(factory, shell.root)
  return { ...shell, heading }
}

export const createStationLine = (factory: DomElementFactory, parent: DomElement, name: StationLineMarker): DomElement => {
  const element = factory.createElement('p')
  element.setAttribute('data-mx-ui', name)
  inheritUiLanguage(parent, element)
  parent.appendChild(element)
  return element
}

export const writeStationLine = (element: DomElement, key: ScreenStringKey, values: StationSubstitutions = {}): void => {
  writeLocalizedTextUsing(textCell(element), (language) => {
    let result: string = SCREEN_STRINGS[key][language]
    for (const [name, value] of Object.entries(values)) {
      result = result.replace(`{${name}}`, () => String(value))
    }
    return text(result)
  })
}

export const writeStationEffect = (element: DomElement, effect: Readonly<Record<UiLanguage, UiMessageText>>): void => {
  writeLocalizedTextUsing(textCell(element), (language) => text(SCREEN_STRINGS['enchant.option'][language].replace('{effect}', () => effect[language])))
}

const INTACT_STAGE = 1
const CHIPPED_STAGE = 2
const conditionKey = (stage: ScreenIndex): ScreenStringKey => {
  if (stage === INTACT_STAGE) {
    return 'anvil.stage.1'
  }
  if (stage === CHIPPED_STAGE) {
    return 'anvil.stage.2'
  }
  return 'anvil.stage.3'
}

export const writeStationCondition = (element: DomElement, stage: ScreenIndex): void => {
  writeLocalizedTextUsing(textCell(element), (language) => text(SCREEN_STRINGS['anvil.damage'][language]
    .replace('{stage}', () => SCREEN_STRINGS[conditionKey(stage)][language])
    .replace('{pct}', '12')))
}
