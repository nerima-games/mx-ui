import { Result, Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { createTradeScreen } from '../src/application/trade-screen-view'
import { decodeTradeSnapshot } from '../src/domain/trade-snapshot'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { ScreenIndexSchema } from '../src/screens/values'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { fakeDocument, fakeElement } from './fake-dom'

describe('trade work screen', () => {
  it('renders host selection and invokes host confirmation', () => {
    const result = decodeTradeSnapshot({ actor: 'player', villager: 'villager', profession: 'farmer', status: '', offers: [{ id: 'wheat', available: true, input: { item: 'wheat', count: 20 }, output: { item: 'emerald', count: 1 }, uses: 2, maxUses: 16 }] })
    if (Result.isFailure(result)) {
      return expect.fail('trade fixture must decode')
    }
    const [offer] = result.success.offers
    if (!offer) {
      return expect.fail('trade fixture needs an offer')
    }
    const factory = fakeDocument()
    let confirmed = 0
    const emitted: Array<unknown> = []
    const selected: Array<unknown> = []
    const bulk: Array<unknown> = []
    const view = createTradeScreen(factory, factory.createElement('main'), { trade: { onIntent: (intent) => { emitted.push(intent) } }, onSelect: (id) => { selected.push(id) }, onRequestBulk: (id, count) => { bulk.push([id, count]) }, onConfirmBulk: () => { confirmed += 1 } })
    const index = Schema.decodeUnknownSync(ScreenIndexSchema)
    const text = Schema.decodeUnknownSync(UiMessageTextSchema)
    const local = { en: text('Wheat'), ja: text('小麦') }
    const model = { trade: result.success, inventory: inventoryViewModel(emptyInventorySnapshot), profession: { en: text('Farmer'), ja: text('農家') }, level: index(2), experience: index(60), experienceMax: index(100), selected: { id: offer.id, name: local, give: local, get: local, have: index(34), missing: index(0), maxTrades: index(10) }, confirmation: { give: local, get: local } }
    expect(view.render(model)).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.findAll('data-mx-ui', 'trade-close')).toHaveLength(0)
    const output = fakeElement(root.find('data-mx-ui', 'trade-screen-output'))
    output.dispatch('click')
    fakeElement(root.find('data-mx-ui', 'work-close')).dispatch('click')
    fakeElement(root.find('data-mx-ui', 'trade-screen-offer')).dispatch('click')
    expect(selected).toEqual([offer.id])
    expect(fakeElement(root.find('data-mx-ui', 'trade-screen-offer')).attributes.get('data-trade-offer-id')).toBe(offer.id)
    expect(root.find('data-mx-ui', 'trade-screen-offer-row')?.attributes.get('aria-selected')).toBe('true')
    expect(emitted).toContainEqual({ _tag: 'CloseTradeUi' })
    expect(root.find('data-mx-ui', 'trade-screen-status')?.textContent).toContain('10')
    expect(root.find('data-mx-ui', 'trade-screen-confirmation')?.textContent).toBe('Give Wheat and receive Wheat')
    fakeElement(root.find('data-mx-ui', 'trade-screen-confirm')).dispatch('click')
    expect(confirmed).toBe(1)
    expect(view.render({ ...model, unlockLevels: [{ id: offer.id, level: index(3) }] })).toBe(Result.void)
    output.dispatch('click')
    expect(root.find('data-mx-ui', 'trade-screen-offer-reason')?.textContent).toBe('Unlocks when this villager reaches Journeyman')
    expect(root.find('data-mx-ui', 'trade-screen-offer')?.attributes.has('disabled')).toBe(true)
    fakeElement(root.find('data-mx-ui', 'trade-screen-offer')).dispatch('click')
    expect(selected).toEqual([offer.id])
    expect(root.find('data-mx-ui', 'trade-screen-output')?.attributes.has('disabled')).toBe(true)
    expect(view.render({ ...model, experienceMax: index(0) })).toEqual(Result.fail({ _tag: 'InvalidTradeScreenExperience' }))
    expect(view.render({ ...model, level: index(0) })).toEqual(Result.fail({ _tag: 'InvalidTradeScreenLevel' }))
    expect(view.render({ ...model, unlockLevels: [{ id: offer.id, level: index(6) }] })).toEqual(Result.fail({ _tag: 'InvalidTradeScreenLevel' }))
    const { confirmation: _confirmation, ...withoutConfirmation } = model
    expect(view.render({ ...withoutConfirmation, unlockLevels: [{ id: offer.id, level: index(3) }] })).toBe(Result.void)
    output.dispatch('click')
    expect(view.render(withoutConfirmation)).toBe(Result.void)
    output.dispatch('click')
    expect(emitted).toContainEqual({ _tag: 'TradeVillager', actor: model.trade.actor, offerId: offer.id, villager: model.trade.villager })
    const shiftClick = new Event('click')
    Object.defineProperty(shiftClick, 'shiftKey', { value: true })
    for (const listener of output.eventListeners.get('click') ?? []) {
      if (typeof listener === 'function') {
        listener(shiftClick)
      } else {
        listener.handleEvent(shiftClick)
      }
    }
    expect(bulk).toEqual([[offer.id, index(10)]])
    expect(view.render({ ...withoutConfirmation, selected: { ...model.selected, missing: index(4) } })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'trade-screen-status')?.textContent).toBe('Need 4 more Wheat')
    output.dispatch('click')
    expect(view.render({ ...withoutConfirmation, selected: { ...model.selected, maxTrades: index(0) } })).toBe(Result.void)
    output.dispatch('click')
    const { selected: _selected, ...withoutSelection } = withoutConfirmation
    expect(view.render(withoutSelection)).toBe(Result.void)
    expect(root.find('data-mx-ui', 'trade-screen-status')?.attributes.has('hidden')).toBe(true)
    output.dispatch('click')
    for (const level of [1, 4, 5]) {
      expect(view.render({ ...withoutSelection, level: index(level) })).toBe(Result.void)
    }
    const empty = decodeTradeSnapshot({ ...result.success, offers: [] })
    if (Result.isFailure(empty)) {
      return expect.fail('empty trade fixture must decode')
    }
    expect(view.render({ ...withoutSelection, trade: empty.success })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'trade-screen-offer-row')?.attributes.has('hidden')).toBe(true)
    const unavailable = decodeTradeSnapshot({ ...result.success, offers: [{ ...offer, available: false }] })
    if (Result.isFailure(unavailable)) {
      return expect.fail('unavailable trade fixture must decode')
    }
    expect(view.render({ ...withoutConfirmation, trade: unavailable.success })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'trade-screen-offer-reason')?.textContent).toBe('Out of stock. Restocks when the villager works at their job site')
    output.dispatch('click')
    const unknown = decodeTradeSnapshot({ ...result.success, offers: [{ ...offer, input: { item: 'unknown_item_id', count: 1 } }] })
    if (Result.isFailure(unknown)) {
      return expect.fail('unknown item fixture must decode')
    }
    expect(view.render({ ...model, trade: unknown.success })).toEqual(Result.fail({ _tag: 'InvalidTradeScreenItem' }))
    const invalidTrade = { ...model.trade }
    expect(Reflect.set(invalidTrade, 'actor', '')).toBe(true)
    expect(Result.isFailure(view.render({ ...model, trade: invalidTrade }))).toBe(true)
    const invalidInventory = { ...model.inventory }
    expect(Reflect.set(invalidInventory, 'regions', null)).toBe(true)
    expect(Result.isFailure(view.render({ ...model, inventory: invalidInventory }))).toBe(true)
  })
})
