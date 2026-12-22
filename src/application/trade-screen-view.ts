import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import type { InventoryView, InventoryViewActions } from './inventory-view.js'
import { Result, Schema } from 'effect'
import { type StationFailure, createStationLine, createStationScreen, writeStationLine } from './enchanting-table-screen-common.js'
import { type TradeSnapshot, decodeTradeSnapshot } from '../domain/trade-snapshot.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import type { ScreenIndex } from '../screens/values.js'
import type { TradeViewActions } from '../domain/trade-view-model.js'
import { addWorkClose } from './inventory-screen-style.js'
import { createTradeView } from './trade-view.js'
import { getDisplayName } from '@nerima-games/mc-kernel'
import { textCell } from './dom-write.js'

type LocalText = Readonly<Record<UiLanguage, UiMessageText>>
type OfferId = TradeSnapshot['offers'][number]['id']
type SelectedTrade = Readonly<{ id: OfferId; name: LocalText; give: LocalText; get: LocalText; have: ScreenIndex; missing: ScreenIndex; maxTrades: ScreenIndex }>
export type TradeScreenModel = Readonly<{
  trade: TradeSnapshot
  inventory: InventoryViewModel
  profession: LocalText
  level: ScreenIndex
  experience: ScreenIndex
  experienceMax: ScreenIndex
  selected?: SelectedTrade
  unlockLevels?: ReadonlyArray<Readonly<{ id: OfferId; level: ScreenIndex }>>
  confirmation?: Readonly<{ give: LocalText; get: LocalText }>
}>
export type TradeScreenActions = Readonly<{
  trade: TradeViewActions
  inventory?: InventoryViewActions
  onSelect: (offer: OfferId) => void
  onRequestBulk: (offer: OfferId, count: ScreenIndex) => void
  onConfirmBulk: () => void
}>

type TradeScreenError = StationFailure<ReturnType<InventoryView['render']>> | StationFailure<ReturnType<typeof decodeTradeSnapshot>> | { readonly _tag: 'InvalidTradeScreenExperience' | 'InvalidTradeScreenLevel' | 'InvalidTradeScreenItem' }
type TradeScreen = Readonly<{ root: DomElement; render: (model: TradeScreenModel) => Result.Result<void, TradeScreenError> }>
type TradeReadings = Readonly<{ stock: DomElement; status: DomElement; confirmation: DomElement; input: DomElement; experience: DomElement; output: DomInteractiveElement; confirm: DomInteractiveElement }>
type CurrentTrade = { model: TradeScreenModel | null }
type TradeOfferRow = { root: DomElement; button: DomInteractiveElement; reason: DomElement; id: OfferId | null; enabled: boolean }
type OfferList = Readonly<{ rows: Array<TradeOfferRow>; factory: DomElementFactory; content: DomElement; actions: TradeScreenActions }>
const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const MIN_LEVEL = 1
const LEVEL_TWO = 2
const LEVEL_THREE = 3
const LEVEL_FOUR = 4
const MAX_LEVEL = 5
const ZERO = 0
const BULK_CONFIRM_COUNT = 10
const PERCENT = 100
const LANGUAGES = ['en', 'ja'] as const

const levelKey = (level: ScreenIndex): 'trade.level.1' | 'trade.level.2' | 'trade.level.3' | 'trade.level.4' | 'trade.level.5' => {
  if (level === MIN_LEVEL) {
    return 'trade.level.1'
  }
  if (level === LEVEL_TWO) {
    return 'trade.level.2'
  }
  if (level === LEVEL_THREE) {
    return 'trade.level.3'
  }
  if (level === LEVEL_FOUR) {
    return 'trade.level.4'
  }
  return 'trade.level.5'
}
const validLevel = (level: ScreenIndex): boolean => level >= MIN_LEVEL && level <= MAX_LEVEL
const unlockLevel = (model: TradeScreenModel, id: OfferId): ScreenIndex | undefined => {
  const match = model.unlockLevels?.find((entry) => entry.id === id)
  if (match) {
    return match.level
  }
  return
}

const itemName = (id: string, language: UiLanguage): string => Result.getOrThrow(getDisplayName({ id: id.replace(/^minecraft:/, ''), kind: 'item', language }))
const knownItem = (id: string): boolean => LANGUAGES.every((language) => Result.isSuccess(getDisplayName({ id: id.replace(/^minecraft:/, ''), kind: 'item', language })))
const knownOffers = (model: TradeScreenModel): boolean => model.trade.offers.every((offer) => knownItem(offer.input.item) && knownItem(offer.output.item))

const renderStock = (stock: DomElement, level: ScreenIndex | undefined, offer: TradeSnapshot['offers'][number]): void => {
  if (typeof level !== 'undefined') {
    writeLocalizedTextUsing(textCell(stock), (language) => text(SCREEN_STRINGS['trade.locked'][language].replace('{levelName}', () => SCREEN_STRINGS[levelKey(level)][language])))
  } else if (!offer.available) {
    writeStationLine(stock, 'trade.outOfStock')
  } else {
    writeStationLine(stock, 'trade.stock', { 'n': Math.max(ZERO, offer.maxUses - offer.uses) })
  }
}

const createOfferButton = (factory: DomElementFactory, root: DomElement): DomInteractiveElement => {
  const button = factory.createElement('button')
  inheritUiLanguage(root, button)
  button.setAttribute('type', 'button')
  button.setAttribute('data-mx-ui', 'trade-screen-offer')
  root.appendChild(button)
  return button
}

const createOfferRow = (factory: DomElementFactory, content: DomElement, actions: TradeScreenActions): TradeOfferRow => {
  const root = factory.createElement('div')
  inheritUiLanguage(content, root)
  root.setAttribute('data-mx-ui', 'trade-screen-offer-row')
  root.setAttribute('role', 'option')
  const button = createOfferButton(factory, root)
  const reason = createStationLine(factory, root, 'trade-screen-offer-reason')
  const row: TradeOfferRow = { button, enabled: false, id: null, reason, root }
  button.addEventListener('click', () => {
    if (row.enabled && row.id !== null) {
      actions.onSelect(row.id)
    }
  })
  content.appendChild(root)
  return row
}

const writeEnabled = (button: DomElement, enabled: boolean): void => {
  if (enabled) {
    button.removeAttribute('disabled')
    return
  }
  button.setAttribute('disabled', '')
}

const hideOfferRow = (row: TradeOfferRow): void => {
  row.root.setAttribute('hidden', '')
  row.button.removeAttribute('data-trade-offer-id')
  row.id = null
  row.enabled = false
}

const renderOfferRow = (row: TradeOfferRow, model: TradeScreenModel, offer: TradeSnapshot['offers'][number]): void => {
  const level = unlockLevel(model, offer.id)
  row.id = offer.id
  row.button.setAttribute('data-trade-offer-id', offer.id)
  row.root.setAttribute('aria-selected', String(model.selected?.id === offer.id))
  row.enabled = offer.available && typeof level === 'undefined'
  row.root.removeAttribute('hidden')
  writeEnabled(row.button, row.enabled)
  writeLocalizedTextUsing(textCell(row.button), (language) => text(`${String(offer.input.count)} ${itemName(offer.input.item, language)} → ${String(offer.output.count)} ${itemName(offer.output.item, language)}`))
  renderStock(row.reason, level, offer)
}

const renderOfferRows = (list: OfferList, model: TradeScreenModel): void => {
  for (const [index, offer] of model.trade.offers.entries()) {
    let row = list.rows[index]
    if (!row) {
      row = createOfferRow(list.factory, list.content, list.actions)
      list.rows.push(row)
    }
    renderOfferRow(row, model, offer)
  }
  for (const row of list.rows.slice(model.trade.offers.length)) { hideOfferRow(row) }
}

const createSizedElement = (factory: DomElementFactory, content: DomElement, options: Readonly<{ name: string; size: string }>): DomInteractiveElement => {
  const element = factory.createElement('button')
  element.setAttribute('type', 'button')
  element.setAttribute('data-mx-ui', options.name)
  element.style.setProperty('width', options.size)
  element.style.setProperty('height', options.size)
  content.appendChild(element)
  return element
}

const createExperience = (factory: DomElementFactory, content: DomElement): DomElement => {
  const experience = factory.createElement('div')
  experience.setAttribute('data-mx-ui', 'trade-screen-experience')
  experience.setAttribute('role', 'meter')
  experience.setAttribute('aria-valuemin', '0')
  experience.style.setProperty('height', '8px')
  experience.style.setProperty('background', 'linear-gradient(to right, var(--ui-accent) var(--trade-experience, 0%), var(--ui-line) var(--trade-experience, 0%))')
  content.appendChild(experience)
  return experience
}

const createInput = (factory: DomElementFactory, content: DomElement): DomElement => {
  const input = factory.createElement('div')
  input.setAttribute('data-mx-ui', 'trade-screen-input')
  input.style.setProperty('width', '64px')
  input.style.setProperty('height', '64px')
  content.appendChild(input)
  return input
}

const createConfirm = (factory: DomElementFactory, content: DomElement, actions: TradeScreenActions): DomInteractiveElement => {
  const confirm = factory.createElement('button')
  confirm.setAttribute('type', 'button')
  confirm.setAttribute('data-mx-ui', 'trade-screen-confirm')
  content.appendChild(confirm)
  confirm.addEventListener('click', actions.onConfirmBulk)
  writeStationLine(confirm, 'trade.bulkOk')
  return confirm
}

const createReadings = (factory: DomElementFactory, content: DomElement, actions: TradeScreenActions): TradeReadings => {
  const stock = createStationLine(factory, content, 'trade-screen-stock')
  const status = createStationLine(factory, content, 'trade-screen-status')
  const confirmation = createStationLine(factory, content, 'trade-screen-confirmation')
  const input = createInput(factory, content)
  const experience = createExperience(factory, content)
  const output = createSizedElement(factory, content, { name: 'trade-screen-output', size: '76px' })
  const confirm = createConfirm(factory, content, actions)
  return { confirm, confirmation, experience, input, output, status, stock }
}

const handleOutput = (current: CurrentTrade, actions: TradeScreenActions, event: Event): void => {
  const { model } = current
  if (!model?.selected || model.confirmation || typeof unlockLevel(model, model.selected.id) !== 'undefined' || model.selected.missing > ZERO || model.selected.maxTrades === ZERO) {
    return
  }
  const offer = model.trade.offers.find((entry) => entry.id === model.selected?.id)
  if (!offer?.available) {
    return
  }
  if ('shiftKey' in event && event.shiftKey === true) {
    actions.onRequestBulk(model.selected.id, model.selected.maxTrades)
    return
  }
  actions.trade.onIntent({ _tag: 'TradeVillager', actor: model.trade.actor, offerId: model.selected.id, villager: model.trade.villager })
}

const renderHeading = (heading: DomElement, experience: DomElement, model: TradeScreenModel): void => {
  experience.setAttribute('aria-valuenow', String(model.experience))
  experience.setAttribute('aria-valuemax', String(model.experienceMax))
  experience.style.setProperty('--trade-experience', `${String(model.experience / model.experienceMax * PERCENT)}%`)
  writeLocalizedTextUsing(textCell(heading), (language) => text(SCREEN_STRINGS['trade.level'][language]
    .replace('{profession}', () => model.profession[language])
    .replace('{levelName}', () => SCREEN_STRINGS[levelKey(model.level)][language])
    .replace('{n}', () => {
      experience.setAttribute('aria-label', model.profession[language])
      return String(model.level)
    })))
}

const renderStatus = (status: DomElement, selected: SelectedTrade): void => {
  writeLocalizedTextUsing(textCell(status), (language) => {
    if (selected.missing > ZERO) {
      return text(SCREEN_STRINGS['trade.missing'][language].replace('{name}', () => selected.name[language]).replace('{n}', () => String(selected.missing)))
    }
    return text(SCREEN_STRINGS['trade.canTrade'][language].replace('{name}', () => selected.name[language]).replace('{n}', () => String(selected.maxTrades)).replace('{have}', () => String(selected.have)))
  })
}

const setSelectionVisibility = (readings: TradeReadings, visible: boolean): void => {
  for (const element of [readings.output, readings.input, readings.stock, readings.status]) {
    if (visible) {
      element.removeAttribute('hidden')
    } else {
      element.setAttribute('hidden', '')
    }
  }
}

const renderSelectedOffer = (readings: TradeReadings, model: TradeScreenModel, selection: Readonly<{ selected: SelectedTrade; offer: TradeSnapshot['offers'][number] }>): void => {
  const { offer, selected } = selection
  if (typeof unlockLevel(model, selected.id) !== 'undefined' || !offer.available || selected.missing > ZERO || selected.maxTrades === ZERO || model.confirmation) {
    readings.output.setAttribute('disabled', '')
  } else {
    readings.output.removeAttribute('disabled')
  }
  readings.output.setAttribute('data-requires-confirmation', String(selected.maxTrades >= BULK_CONFIRM_COUNT))
  writeLocalizedTextUsing(textCell(readings.input), (language) => selected.give[language])
  writeLocalizedTextUsing(textCell(readings.output), (language) => selected.get[language])
  renderStock(readings.stock, unlockLevel(model, selected.id), offer)
  renderStatus(readings.status, selected)
}

const renderSelected = (readings: TradeReadings, model: TradeScreenModel): void => {
  const { selected } = model
  const offer = model.trade.offers.find((entry) => entry.id === selected?.id)
  if (!selected || !offer) {
    setSelectionVisibility(readings, false)
    return
  }
  setSelectionVisibility(readings, true)
  renderSelectedOffer(readings, model, { offer, selected })
}

const renderConfirmation = (readings: TradeReadings, model: TradeScreenModel): void => {
  const { confirmation } = model
  if (!confirmation) {
    readings.confirm.setAttribute('hidden', '')
    readings.confirmation.setAttribute('hidden', '')
    return
  }
  readings.confirm.removeAttribute('hidden')
  readings.confirmation.removeAttribute('hidden')
  writeLocalizedTextUsing(textCell(readings.confirmation), (language) => text(SCREEN_STRINGS['trade.bulkConfirm'][language]
    .replace('{give}', () => confirmation.give[language]).replace('{get}', () => confirmation.get[language])))
}

const createOfferList = (factory: DomElementFactory, shell: ReturnType<typeof createStationScreen>, actions: TradeScreenActions): OfferList => {
  const style = factory.createElement('style')
  style.textContent = '[data-screen="S24"] [data-mx-ui="trade-offers"] { display: none; } [data-screen="S24"] [data-mx-ui="trade-screen-offer"]:disabled { border-style: dashed; } [data-screen="S24"] [data-mx-ui="trade-screen-offer-row"][aria-selected="true"] { outline: 2px solid var(--ui-accent); outline-offset: -2px; } [data-screen="S24"] [data-mx-ui="work-screen-content"] { display: grid; grid-template-columns: 400px minmax(0, 1fr); gap: 8px; } [data-screen="S24"] [data-mx-ui="work-screen-content"] > h1 { grid-column: 1 / -1; } [data-screen="S24"] [data-mx-ui="trade-screen-offers"] { width: 400px; grid-column: 1; grid-row: 3 / span 10; } [data-screen="S24"] [data-mx-ui="trade-screen-detail"] { grid-column: 2; } @media (max-width: 700px) { [data-screen="S24"] [data-mx-ui="work-screen-content"] { display: block; } [data-screen="S24"] [data-mx-ui="trade-screen-offers"] { width: 100%; } }'
  shell.root.appendChild(style)
  const offers = factory.createElement('div')
  offers.setAttribute('data-mx-ui', 'trade-screen-offers')
  offers.setAttribute('role', 'listbox')
  shell.content.appendChild(offers)
  return { actions, content: offers, factory, rows: [] }
}

const validateTrade = (model: TradeScreenModel): Result.Result<void, TradeScreenError> => {
  if (!validLevel(model.level) || model.unlockLevels?.some((entry) => !validLevel(entry.level))) {
    return Result.fail({ _tag: 'InvalidTradeScreenLevel' as const })
  }
  if (!knownOffers(model)) {
    return Result.fail({ _tag: 'InvalidTradeScreenItem' as const })
  }
  if (model.experienceMax === ZERO || model.experience > model.experienceMax) {
    return Result.fail({ _tag: 'InvalidTradeScreenExperience' as const })
  }
  return Result.void
}

const prepareTrade = (shell: ReturnType<typeof createStationScreen>, model: TradeScreenModel): Result.Result<TradeSnapshot, TradeScreenError> => {
  const decoded = decodeTradeSnapshot(model.trade)
  if (Result.isFailure(decoded)) {
    return decoded
  }
  const validation = validateTrade(model)
  if (Result.isFailure(validation)) {
    return Result.fail(validation.failure)
  }
  const inventory = shell.renderInventory(model.inventory)
  if (Result.isFailure(inventory)) {
    return Result.fail(inventory.failure)
  }
  return decoded
}

const renderTradeReadings = (view: Readonly<{ shell: ReturnType<typeof createStationScreen>; list: OfferList; readings: TradeReadings }>, model: TradeScreenModel): void => {
  inheritUiLanguage(view.shell.root, view.list.content)
  renderOfferRows(view.list, model)
  renderHeading(view.shell.heading, view.readings.experience, model)
  renderSelected(view.readings, model)
  renderConfirmation(view.readings, model)
}

const createDetail = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const detail = factory.createElement('div')
  detail.setAttribute('data-mx-ui', 'trade-screen-detail')
  parent.appendChild(detail)
  return detail
}

export const createTradeScreen = (factory: DomElementFactory, parent: DomElement, actions: TradeScreenActions): TradeScreen => {
  const shell = createStationScreen(factory, parent, { inventory: actions.inventory, screen: 'S24', title: 'trade.level' })
  addWorkClose(factory, shell.root, () => actions.trade.onIntent({ _tag: 'CloseTradeUi' }))
  const current: CurrentTrade = { model: null }
  const trade = createTradeView(factory, shell.content, { ...actions.trade, close: false })
  const list = createOfferList(factory, shell, actions)
  const readings = createReadings(factory, createDetail(factory, shell.content), actions)
  readings.output.addEventListener('click', (event) => handleOutput(current, actions, event))
  return {
    render: (model) => {
      const decoded = prepareTrade(shell, model)
      if (Result.isFailure(decoded)) {
        return Result.fail(decoded.failure)
      }
      trade.render(decoded.success)
      current.model = model
      renderTradeReadings({ list, readings, shell }, model)
      return Result.void
    },
    root: shell.root,
  }
}
