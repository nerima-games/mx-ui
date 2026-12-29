import { Result, Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { createEnchantingTableScreen } from '../src/application/enchanting-table-screen-view'
import { enchantingTableViewModel } from '../src/domain/enchanting-table-view-model'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { ScreenIndexSchema } from '../src/screens/values'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { fakeDocument, fakeElement } from './fake-dom'

describe('enchanting work screen', () => {
  it('renders the supplied costs and rejects invalid child models', () => {
    const factory = fakeDocument()
    const view = createEnchantingTableScreen(factory, factory.createElement('main'))
    const index = Schema.decodeUnknownSync(ScreenIndexSchema)
    const text = Schema.decodeUnknownSync(UiMessageTextSchema)
    const model = {
      enchanting: enchantingTableViewModel({ item: undefined, lapis: undefined, offers: [undefined, undefined, undefined] }),
      inventory: inventoryViewModel(emptyInventorySnapshot), playerLevel: index(8), bookshelves: index(12),
      offers: [{ effect: { en: text('Efficiency'), ja: text('効率強化') }, requiredLevel: index(24), levelCost: index(3), lapisCost: index(3), reason: 'level' as const }],
    }
    expect(view.render(model)).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(view.render(model, { focusedTarget: 'lapis', status: 'Lapis selected' })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'enchanting-status')?.textContent).toBe('Lapis selected')
    expect(root.find('data-enchanting-slot', 'lapis')?.attributes.get('tabindex')).toBe('0')
    expect(root.find('data-mx-ui', 'enchant-level')?.textContent).toBe('Your level: 8')
    expect(root.find('data-mx-ui', 'enchant-shelves')?.textContent).toContain('12 / 15')
    expect(root.find('data-mx-ui', 'enchant-reason')?.textContent).toContain('24')
    const { bookshelves: _bookshelves, ...withoutBookshelves } = model
    const [offer] = model.offers
    if (!offer) {
      return expect.fail('fixture needs an offer')
    }
    expect(view.render({ ...withoutBookshelves, offers: [{ ...offer, reason: 'lapis' }] })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'enchant-shelves')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'enchant-reason')?.textContent).toBe('Not enough lapis lazuli')
    expect(view.render({ ...model, offers: [{ ...offer, reason: 'item' }] })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'enchant-reason')?.textContent).toBe("This can't be enchanted")
    const { reason: _reason, ...available } = offer
    expect(view.render({ ...model, offers: [available] })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'enchant-reason')?.attributes.has('hidden')).toBe(true)
    expect(Result.isFailure(view.render({ ...model, enchanting: null }))).toBe(true)
    const invalidEnchanting = { ...model.enchanting }
    expect(Reflect.set(invalidEnchanting, 'slots', null)).toBe(true)
    expect(Result.isFailure(view.render({ ...model, enchanting: invalidEnchanting }))).toBe(true)
    const invalidInventory = { ...model.inventory }
    expect(Reflect.set(invalidInventory, 'regions', null)).toBe(true)
    expect(Result.isFailure(view.render({ ...model, inventory: invalidInventory }))).toBe(true)
  })

  it('connects the existing inventory and enchanting actions', () => {
    const factory = fakeDocument()
    const activated: Array<string> = []
    const actions = { enchanting: { onActivate: (target: string) => { activated.push(target) } }, inventory: { onActivate: () => undefined } }
    const view = createEnchantingTableScreen(factory, factory.createElement('main'), actions)
    const index = Schema.decodeUnknownSync(ScreenIndexSchema)
    const text = Schema.decodeUnknownSync(UiMessageTextSchema)
    const enchanting = enchantingTableViewModel({ item: undefined, lapis: undefined, offers: [{ enchantmentId: 'minecraft:sharpness', enchantmentLevel: 1, levelCost: 1, lapisCost: 1 }, undefined, undefined] })
    const offer = { effect: { en: text('Sharpness'), ja: text('鋭さ') }, requiredLevel: index(5), levelCost: index(1), lapisCost: index(1) }
    const model = { enchanting, inventory: inventoryViewModel(emptyInventorySnapshot), playerLevel: index(8), offers: [offer] }
    expect(view.render(model)).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.find('data-mx-ui', 'work-close')).toBeDefined()
    const button = fakeElement(root.find('data-mx-ui', 'enchanting-screen-offer'))
    expect(button.find('data-mx-ui', 'enchant-required-level')?.textContent).toBe('5')
    expect(button.find('data-mx-ui', 'enchant-cost')?.textContent).toBe('Costs 1 lapis · 1 levels (requires level 5)')
    button.dispatch('click')
    expect(activated).toEqual(['offer-1'])
    const rejected = enchantingTableViewModel({ item: undefined, lapis: undefined, offers: [{ enchantmentId: 'minecraft:sharpness', enchantmentLevel: 1, levelCost: 1, lapisCost: 1, rejectionReason: 'Unavailable' }, undefined, undefined] })
    expect(view.render({ ...model, enchanting: rejected })).toBe(Result.void)
    expect(button.find('data-mx-ui', 'enchant-reason')?.textContent).toBe('Unavailable')
    expect(button.attributes.has('disabled')).toBe(true)
    expect(view.render({ ...model, offers: [{ ...offer, reason: 'level' as const }] })).toBe(Result.void)
    expect(button.attributes.has('disabled')).toBe(true)
    button.dispatch('click')
    expect(activated).toEqual(['offer-1'])
  })

  it('enables player inventory slots when inventory interaction is supplied', () => {
    const factory = fakeDocument()
    const view = createEnchantingTableScreen(factory, factory.createElement('main'))
    const index = Schema.decodeUnknownSync(ScreenIndexSchema)
    const model = {
      enchanting: enchantingTableViewModel({ item: undefined, lapis: undefined, offers: [undefined, undefined, undefined] }),
      inventory: inventoryViewModel(emptyInventorySnapshot),
      playerLevel: index(8),
      offers: [],
    }
    expect(view.render(model)).toBe(Result.void)
    const slot = fakeElement(view.root).find('data-region', 'main')?.findAll('data-mx-ui', 'slot')[0]
    expect(slot?.attributes.has('disabled')).toBe(true)

    expect(view.render(model, undefined, { focused: { kind: 'slot', region: 'main', index: 0 }, status: 'Item selected' })).toBe(Result.void)
    expect(slot?.attributes.get('role')).toBe('button')
    expect(slot?.attributes.has('disabled')).toBe(false)
  })
})
