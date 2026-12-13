import { Result, Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { createInventoryScreen } from '../src/application/inventory-screen-view'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { fakeDocument, fakeElement } from './fake-dom'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { applyUiLanguage } from '../src/application/ui-localization'
import { emptyInventory } from '@nerima-games/mc-sim'
import { recipeBookViewModel } from '../src/domain/recipe-book-view-model'

describe('inventory screen', () => {
  it('combines the inventory and recipe book under one screen', () => {
    const factory = fakeDocument()
    const view = createInventoryScreen(factory, factory.createElement('main'))
    const model = { inventory: inventoryViewModel(emptyInventorySnapshot), recipes: { craftable: [], uncraftable: [] } }
    expect(view.render(model)).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.attributes.get('data-screen')).toBe('S08')
    expect(root.find('data-mx-ui', 'inventory')).toBeDefined()
    expect(root.find('data-mx-ui', 'recipe-book')).toBeDefined()
    expect(root.find('data-region', 'main')?.findAll('data-mx-ui', 'slot')).toHaveLength(27)
    expect(root.find('data-region', 'hotbar')?.findAll('data-mx-ui', 'slot')).toHaveLength(9)
  })

  it('shows the next goal only when the host supplies it', () => {
    const factory = fakeDocument()
    const view = createInventoryScreen(factory, factory.createElement('main'))
    const model = { inventory: inventoryViewModel(emptyInventorySnapshot), recipes: { craftable: [], uncraftable: [] } }
    const goal = fakeElement(fakeElement(view.root).find('data-mx-ui', 'inv.nextGoal'))
    view.render(model)
    expect(goal.attributes.has('hidden')).toBe(true)
    const text = Schema.decodeUnknownSync(UiMessageTextSchema)
    view.render({ ...model, nextGoal: { en: text('Pickaxe'), ja: text('つるはし') } })
    expect(goal.attributes.has('hidden')).toBe(false)
    expect(goal.textContent).toContain('Pickaxe')
    view.render(model)
    expect(goal.attributes.has('hidden')).toBe(true)
  })

  it('returns the inventory failure without reading invalid regions', () => {
    const factory = fakeDocument()
    const view = createInventoryScreen(factory, factory.createElement('main'))
    const inventory = inventoryViewModel(emptyInventorySnapshot)
    Reflect.set(inventory, 'regions', null)
    expect(Result.isFailure(view.render({ inventory, recipes: { craftable: [], uncraftable: [] } }))).toBe(true)
  })

  it('inherits a language applied before the screen is mounted', () => {
    const factory = fakeDocument()
    const parent = Object.assign(factory.createElement('main'), { querySelectorAll: () => [] })
    expect(Result.isSuccess(applyUiLanguage(parent, 'ja'))).toBe(true)
    const root = fakeElement(createInventoryScreen(factory, parent).root)
    expect(root.children.find((child) => child.tagName === 'h1')?.textContent).toBe('持ち物')
  })

  it('shows equipment labels and the table guide when the model supplies them', () => {
    const recipes = recipeBookViewModel(emptyInventory())
    if (Result.isFailure(recipes)) {
      return expect.fail('kernel recipes must load')
    }
    const factory = fakeDocument()
    const view = createInventoryScreen(factory, factory.createElement('main'))
    const inventory = inventoryViewModel({ ...emptyInventorySnapshot, armour: Array.from({ length: 4 }, () => undefined), offhand: null })
    expect(Result.isSuccess(view.render({ inventory, recipes: recipes.success }))).toBe(true)
    const root = fakeElement(view.root)
    expect(root.find('data-mx-ui', 'inv.needsTable')?.attributes.has('hidden')).toBe(false)
    expect(root.find('data-mx-ui', 'inv.offhand')?.attributes.has('hidden')).toBe(false)
    expect(root.find('data-mx-ui', 'inv.armorSlot.head')?.textContent).not.toBe('')
  })
})
