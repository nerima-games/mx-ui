import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { ENCHANTING_OFFER_IDS, type EnchantingOfferId, type EnchantingTableViewModel } from '../domain/enchanting-table-view-model.js'
import { type EnchantingInteractionView, type EnchantingTableView, type EnchantingTableViewActions, createEnchantingTableView } from './enchanting-table-view.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions } from './inventory-view.js'
import { Result, Schema } from 'effect'
import { type StationFailure, createStationLine, createStationScreen, writeStationEffect, writeStationLine } from './enchanting-table-screen-common.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import type { ScreenIndex } from '../screens/values.js'
import { addWorkClose } from './inventory-screen-style.js'
import { textCell } from './dom-write.js'

export type EnchantingScreenOffer = Readonly<{
  effect: Readonly<Record<UiLanguage, UiMessageText>>
  requiredLevel: ScreenIndex
  levelCost: ScreenIndex
  lapisCost: ScreenIndex
  reason?: 'level' | 'lapis' | 'item'
}>
export type EnchantingScreenModel = Readonly<{
  enchanting: EnchantingTableViewModel | null
  inventory: InventoryViewModel
  playerLevel: ScreenIndex
  bookshelves?: ScreenIndex
  offers: ReadonlyArray<EnchantingScreenOffer>
}>

type EnchantingScreen = Readonly<{
  root: DomElement
  render: (model: EnchantingScreenModel, interaction?: EnchantingInteractionView | null, inventoryInteraction?: InventoryInteractionView) => Result.Result<void, StationFailure<ReturnType<EnchantingTableView['render']>> | StationFailure<ReturnType<InventoryView['render']>>>
}>
type OfferLines = { button: DomInteractiveElement; required: DomElement; effect: DomElement; cost: DomElement; reason: DomElement; activate: (() => void) | null }
type Readings = Readonly<{ level: DomElement; shelves: DomElement; hint: DomElement; offers: ReadonlyArray<OfferLines> }>
const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const createOfferText = (factory: DomElementFactory, button: DomElement, marker: string): DomElement => {
  const element = factory.createElement('span')
  element.setAttribute('data-mx-ui', marker)
  element.style.setProperty('display', 'block')
  inheritUiLanguage(button, element)
  button.appendChild(element)
  return element
}

const createOfferButton = (factory: DomElementFactory, content: DomElement, id: EnchantingOfferId): DomInteractiveElement => {
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  button.setAttribute('data-mx-ui', 'enchanting-screen-offer')
  button.setAttribute('data-operation-target', id)
  inheritUiLanguage(content, button)
  content.appendChild(button)
  return button
}

const createOfferLines = (factory: DomElementFactory, content: DomElement, id: EnchantingOfferId): OfferLines => {
  const button = createOfferButton(factory, content, id)
  const required = createOfferText(factory, button, 'enchant-required-level')
  const effect = createOfferText(factory, button, 'enchant-option')
  const cost = createOfferText(factory, button, 'enchant-cost')
  const reason = createOfferText(factory, button, 'enchant-reason')
  const lines: OfferLines = { activate: null, button, cost, effect, reason, required }
  button.addEventListener('click', () => lines.activate?.())
  return lines
}

const createReadings = (factory: DomElementFactory, content: DomElement): Readings => {
  const item = createStationLine(factory, content, 'enchant-item')
  const lapis = createStationLine(factory, content, 'enchant-lapis')
  const level = createStationLine(factory, content, 'enchant-level')
  const shelves = createStationLine(factory, content, 'enchant-shelves')
  const hint = createStationLine(factory, content, 'enchant-shelves-hint')
  writeStationLine(item, 'enchant.item')
  writeStationLine(lapis, 'enchant.lapis')
  writeStationLine(hint, 'enchant.shelvesHint')
  return { hint, level, offers: ENCHANTING_OFFER_IDS.map((id) => createOfferLines(factory, content, id)), shelves }
}

const renderReason = (line: DomElement, offer: EnchantingScreenOffer, level: ScreenIndex): void => {
  if (!offer.reason) {
    line.setAttribute('hidden', '')
    return
  }
  const keys = { item: 'enchant.notEnchantable', lapis: 'enchant.noLapis', level: 'enchant.noLevel' } as const
  line.removeAttribute('hidden')
  writeStationLine(line, keys[offer.reason], { 'c': offer.requiredLevel, 'n': level })
}

const configureOffer = (lines: OfferLines, offer: EnchantingScreenOffer, state: Readonly<{ existing: EnchantingTableViewModel['offers'][number] | undefined; actions: EnchantingTableViewActions | undefined }>): void => {
  const { existing, actions } = state
  lines.button.removeAttribute('hidden')
  if (!existing?.enchantmentId || existing.rejectionReason || offer.reason || !actions) {
    lines.button.setAttribute('disabled', '')
    lines.activate = null
    return
  }
  lines.button.removeAttribute('disabled')
  lines.activate = () => actions.onActivate(existing.id)
}

const renderFallbackReason = (lines: OfferLines, offer: EnchantingScreenOffer, existing: EnchantingTableViewModel['offers'][number] | undefined): void => {
  if (!offer.reason && existing?.rejectionReason) {
    const { rejectionReason } = existing
    lines.reason.removeAttribute('hidden')
    writeLocalizedTextUsing(textCell(lines.reason), () => text(rejectionReason))
  }
}

const renderOffer = (lines: OfferLines, offer: EnchantingScreenOffer | undefined, state: Readonly<{ level: ScreenIndex; existing: EnchantingTableViewModel['offers'][number] | undefined; actions: EnchantingTableViewActions | undefined }>): void => {
  if (!offer) {
    lines.button.setAttribute('hidden', '')
    lines.activate = null
    return
  }
  configureOffer(lines, offer, state)
  lines.required.textContent = `${offer.requiredLevel}`
  writeStationEffect(lines.effect, offer.effect)
  writeStationLine(lines.cost, 'enchant.cost', { 'a': offer.lapisCost, 'b': offer.levelCost, 'c': offer.requiredLevel })
  renderReason(lines.reason, offer, state.level)
  renderFallbackReason(lines, offer, state.existing)
}

const renderReadings = (readings: Readings, model: EnchantingScreenModel, actions: EnchantingTableViewActions | undefined): void => {
  writeStationLine(readings.level, 'enchant.level', { 'n': model.playerLevel })
  if (typeof model.bookshelves === 'undefined') {
    readings.shelves.setAttribute('hidden', '')
    readings.hint.setAttribute('hidden', '')
  } else {
    readings.shelves.removeAttribute('hidden')
    readings.hint.removeAttribute('hidden')
    writeStationLine(readings.shelves, 'enchant.shelves', { 'n': model.bookshelves })
  }
  for (const [index, lines] of readings.offers.entries()) {
    renderOffer(lines, model.offers[index], { actions, existing: model.enchanting?.offers[index], level: model.playerLevel })
  }
}

const addStyle = (factory: DomElementFactory, root: DomElement): void => {
  const style = factory.createElement('style')
  style.textContent = '[data-screen="S21"] [data-enchanting-slot] { width: 64px; height: 64px; } [data-screen="S21"] [data-mx-ui="enchanting-offers"] { display: none; } [data-screen="S21"] [data-mx-ui="enchanting-screen-offer"] { min-height: 72px; width: 100%; text-align: left; } [data-screen="S21"] [data-mx-ui="enchant-required-level"] { font-size: 24px; } [data-screen="S21"] [data-mx-ui="enchanting-screen-offer"]:disabled { border-style: dashed; } @media (min-width: 641px) { [data-screen="S21"] [data-mx-ui="work-screen-content"] { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } [data-screen="S21"] [data-mx-ui="work-screen-content"] > h1 { grid-column: 1 / -1; } [data-screen="S21"] [data-mx-ui="work-screen-content"] > :not(h1):not([data-mx-ui="enchanting-screen-offer"]) { grid-column: 1; } [data-screen="S21"] [data-mx-ui="enchanting-screen-offer"] { grid-column: 2; } [data-screen="S21"] [data-mx-ui="enchanting-screen-offer"]:nth-of-type(1) { grid-row: 2; } [data-screen="S21"] [data-mx-ui="enchanting-screen-offer"]:nth-of-type(2) { grid-row: 3; } [data-screen="S21"] [data-mx-ui="enchanting-screen-offer"]:nth-of-type(3) { grid-row: 4; } }'
  root.appendChild(style)
}

const enchantingActions = (actions: EnchantingTableViewActions | undefined): EnchantingTableViewActions | undefined => {
  if (!actions) {
    return
  }
  return { onActivate: actions.onActivate }
}

export const createEnchantingTableScreen = (factory: DomElementFactory, parent: DomElement, actions?: Readonly<{ enchanting?: EnchantingTableViewActions; inventory?: InventoryViewActions }>): EnchantingScreen => {
  const shell = createStationScreen(factory, parent, { inventory: actions?.inventory, screen: 'S21', title: 'enchant.title' })
  addWorkClose(factory, shell.root, actions?.enchanting?.onClose)
  const enchanting = createEnchantingTableView(factory, shell.content, enchantingActions(actions?.enchanting))
  addStyle(factory, shell.root)
  const readings = createReadings(factory, shell.content)
  return {
    render: (model, interaction, inventoryInteraction) => {
      const result = enchanting.render(model.enchanting, interaction)
      if (Result.isFailure(result)) {
        return result
      }
      const inventory = shell.renderInventory(model.inventory, inventoryInteraction)
      if (Result.isFailure(inventory)) {
        return inventory
      }
      renderReadings(readings, model, actions?.enchanting)
      return Result.void
    },
    root: shell.root,
  }
}
