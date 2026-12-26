import { describe, expect, it } from 'vitest'
import { Result, Schema } from 'effect'
import { CraftingMissingCountSchema, createCraftingTableView } from '../src/application/crafting-table-view'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { fakeDocument, fakeElement } from './fake-dom'
import { applyUiLanguage } from '../src/application/ui-localization'
import { emptyInventory } from '@nerima-games/mc-sim'
import { recipeBookViewModel } from '../src/domain/recipe-book-view-model'
import { craftingIngredient } from '@nerima-games/mc-kernel'

describe('crafting table', () => {
  it('rejects invalid shortage counts', () => {
    const decode = Schema.decodeUnknownResult(CraftingMissingCountSchema)
    for (const value of [0, 0.25, 8]) {
      expect(Result.isSuccess(decode(value))).toBe(true)
    }
    for (const value of [-0.01, Infinity, -Infinity, NaN]) {
      expect(Result.isFailure(decode(value))).toBe(true)
    }
  })

  it('returns a typed failure for invalid inventory regions', () => {
    const factory = fakeDocument()
    const view = createCraftingTableView(factory, factory.createElement('main'))
    for (const regions of [null, 'invalid', [null], [{ id: 'invalid' }]]) {
      const inventory = { ...inventoryViewModel(emptyInventorySnapshot) }
      expect(Reflect.set(inventory, 'regions', regions)).toBe(true)
      expect(view.render({ inventory, recipes: { craftable: [], uncraftable: [] } })).toEqual(Result.fail({ _tag: 'InvalidInventoryViewInput', field: 'model' }))
    }
  })
  it('renders a three by three grid and player storage alongside the recipe book', () => {
    const document = fakeDocument()
    const view = createCraftingTableView(document, document.createElement('main'))
    const inventory = inventoryViewModel({
      ...emptyInventorySnapshot,
      crafting: { gridWidth: 3, grid: Array.from({ length: 9 }, () => undefined), result: { _tag: 'NoMatch' } },
    })
    expect(view.render({ inventory, recipes: { craftable: [], uncraftable: [] } })).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.attributes.get('data-screen')).toBe('S09')
    expect(root.find('data-mx-ui', 'recipe-book')).toBeDefined()
    expect(root.find('data-region', 'crafting-grid')?.findAll('data-mx-ui', 'slot')).toHaveLength(9)
    expect(root.find('data-region', 'main')?.findAll('data-mx-ui', 'slot')).toHaveLength(27)
    expect(root.find('data-region', 'hotbar')?.findAll('data-mx-ui', 'slot')).toHaveLength(9)
    expect(root.find('data-region', 'armour')).toBeUndefined()
  })

  it('renders the Japanese title when the parent requests Japanese', () => {
    const document = fakeDocument()
    const parent = document.createElement('main')
    const view = createCraftingTableView(document, parent)
    const root = fakeElement(view.root)
    applyUiLanguage({ querySelectorAll: () => [...root.walk()] }, 'ja')
    expect(root.children.find((child) => child.tagName === 'h1')?.textContent).toBe('作業台')
  })

  it('closes through the host callback and disables close without one', () => {
    const factory = fakeDocument()
    let calls = 0
    const view = createCraftingTableView(factory, factory.createElement('main'), { onClose: () => { calls += 1 } })
    const close = fakeElement(fakeElement(view.root).find('data-mx-ui', 'work-close'))
    expect(close.textContent).toBe('Close Esc')
    close.dispatch('click')
    expect(calls).toBe(1)
    const withoutAction = createCraftingTableView(factory, factory.createElement('main'))
    expect(fakeElement(fakeElement(withoutAction.root).find('data-mx-ui', 'work-close')).attributes.has('disabled')).toBe(true)
  })

  it('shows only table-compatible recipes and only their three-wide placement action', () => {
    const available = recipeBookViewModel(emptyInventory())
    if (Result.isFailure(available)) {
      return expect.fail('kernel recipes must load')
    }
    const [first, second] = available.success.uncraftable
    if (typeof first === 'undefined' || typeof second === 'undefined') {
      return expect.fail('kernel recipes must include two entries')
    }
    const factory = fakeDocument()
    const view = createCraftingTableView(factory, factory.createElement('main'))
    view.render({
      inventory: inventoryViewModel(emptyInventorySnapshot),
      recipes: { craftable: [{ ...first, gridWidths: [2, 3] }], uncraftable: [{ ...second, gridWidths: [2] }] },
    })
    const root = fakeElement(view.root)
    const card = fakeElement(fakeElement(root.find('data-mx-ui', 'recipe-book-craftable')).find('data-recipe-id', first.recipe.id))
    expect(card.attributes.has('hidden')).toBe(false)
    expect(card.find('data-mx-ui', 'table-recipe-badge')?.textContent).toBe('Craftable')
    expect(card.find('data-mx-ui', 'table-recipe-ingredients')?.textContent).not.toBe('')
    expect(card.findAll('data-mx-ui', 'recipe-book-place').map((button) => button.attributes.get('data-grid-width'))).toEqual(['3'])
    expect(fakeElement(root.find('data-mx-ui', 'recipe-book-uncraftable')).find('data-recipe-id', second.recipe.id)).toBeUndefined()
    const search = fakeElement(root.find('data-mx-ui', 'table-search'))
    search.value = 'no matching item'
    search.dispatch('input')
    expect(card.attributes.has('hidden')).toBe(true)
    search.value = ''
    search.dispatch('input')
    expect(card.attributes.has('hidden')).toBe(false)
    for (const tab of ['craftable', 'tools', 'building', 'all']) {
      const button = fakeElement(root.find('data-table-tab', tab))
      button.dispatch('click')
      expect(button.attributes.get('aria-selected')).toBe('true')
    }
    view.render({
      inventory: inventoryViewModel(emptyInventorySnapshot),
      recipes: { craftable: [], uncraftable: [{ ...second, gridWidths: [3] }] },
    })
    const missingCard = fakeElement(fakeElement(root.find('data-mx-ui', 'recipe-book-uncraftable')).find('data-recipe-id', second.recipe.id))
    expect(missingCard.find('data-mx-ui', 'table-recipe-badge')?.textContent).toBe('Missing items')
  })

  it('shows host goal and shortage only when supplied', () => {
    const available = recipeBookViewModel(emptyInventory())
    if (Result.isFailure(available)) {
      return expect.fail('kernel recipes must load')
    }
    const [first, second] = available.success.uncraftable
    if (typeof first === 'undefined' || typeof second === 'undefined') {
      return expect.fail('two recipes are required')
    }
    const factory = fakeDocument()
    const view = createCraftingTableView(factory, factory.createElement('main'))
    const root = fakeElement(view.root)
    const status = fakeElement(root.find('data-mx-ui', 'table-status'))
    const model = { inventory: inventoryViewModel(emptyInventorySnapshot), recipes: { craftable: [{ ...first, gridWidths: [3] as const }], uncraftable: [{ ...second, gridWidths: [3] as const }] } }
    view.render(model)
    expect(root.find('data-table-tab', 'craftable')?.attributes.get('aria-selected')).toBe('true')
    fakeElement(root.find('data-table-tab', 'all')).dispatch('click')
    const goal = fakeElement(fakeElement(root.find('data-mx-ui', 'recipe-book-craftable')).find('data-recipe-id', first.recipe.id))
    const missingCard = fakeElement(fakeElement(root.find('data-mx-ui', 'recipe-book-uncraftable')).find('data-recipe-id', second.recipe.id))
    const missing = fakeElement(missingCard.find('data-mx-ui', 'table-recipe-missing'))
    expect(goal.find('data-mx-ui', 'table-recipe-badge')?.textContent).toBe('Craftable')
    expect(missing.attributes.has('hidden')).toBe(true)
    expect(status.attributes.has('hidden')).toBe(true)
    const value = Schema.decodeUnknownSync(UiMessageTextSchema)
    view.render({ ...model, recipeDetails: [{ recipeId: first.recipe.id, nextGoal: true }, { recipeId: second.recipe.id, missing: [{ count: Schema.decodeUnknownSync(CraftingMissingCountSchema)(2), name: { en: value('sticks'), ja: value('棒') } }] }] })
    expect(goal.find('data-mx-ui', 'table-recipe-badge')?.textContent).toBe('Next goal')
    expect(missing.textContent).toBe('Need 2 more sticks')
    expect(missing.attributes.has('hidden')).toBe(false)
    view.render({ ...model, recipeDetails: [{ recipeId: second.recipe.id, missing: [] }] })
    expect(missing.attributes.has('hidden')).toBe(true)
    view.render({ ...model, inventory: { ...model.inventory, crafting: { kind: 'no-match' } } })
    expect(status.textContent).toBe('Nothing matches this pattern')
    const main = model.inventory.regions.find((region) => region.id === 'main')
    if (main?.kind !== 'slots' || typeof main.slots[0] === 'undefined') {
      return expect.fail('inventory must contain a main slot')
    }
    view.render({ ...model, inventory: { ...model.inventory, crafting: { kind: 'match', output: main.slots[0] } } })
    expect(status.textContent).toBe('Ready to craft')
    view.render(model)
    expect(goal.find('data-mx-ui', 'table-recipe-badge')?.textContent).toBe('Craftable')
    expect(missing.attributes.has('hidden')).toBe(true)
  })

  it('renders ingredients for the kernel recipe catalog', () => {
    const available = recipeBookViewModel(emptyInventory())
    if (Result.isFailure(available)) {
      return expect.fail('kernel recipes must load')
    }
    const entries = [...available.success.craftable, ...available.success.uncraftable]
      .map((entry) => ({ ...entry, gridWidths: [3] as const }))
    expect(entries.length).toBeGreaterThan(0)
    const factory = fakeDocument()
    const view = createCraftingTableView(factory, factory.createElement('main'))
    view.render({ inventory: inventoryViewModel(emptyInventorySnapshot), recipes: { craftable: entries, uncraftable: [] } })
    const ingredients = fakeElement(view.root).findAll('data-mx-ui', 'table-recipe-ingredients')
    expect(ingredients.length).toBe(entries.length * 2)
    expect(ingredients.every((element) => element.textContent !== '')).toBe(true)
    const oakPlanks = fakeElement(fakeElement(view.root).find('data-recipe-id', 'minecraft:oak-planks'))
    expect(oakPlanks.find('data-mx-ui', 'table-recipe-ingredients')?.textContent).toBe('Oak Log 1')
    const root = fakeElement(view.root)
    applyUiLanguage({ querySelectorAll: () => [...root.walk()] }, 'ja')
    expect(oakPlanks.find('data-mx-ui', 'table-recipe-ingredients')?.textContent).toBe('オークの原木 1')
  })

  it('places the supplied next goal first on the initial render', () => {
    const available = recipeBookViewModel(emptyInventory())
    if (Result.isFailure(available)) {
      return expect.fail('kernel recipes must load')
    }
    const [first, second] = available.success.uncraftable
    if (typeof first === 'undefined' || typeof second === 'undefined') {
      return expect.fail('two recipes are required')
    }
    const factory = fakeDocument()
    const view = createCraftingTableView(factory, factory.createElement('main'))
    view.render({
      inventory: inventoryViewModel(emptyInventorySnapshot),
      recipes: { craftable: [{ ...first, gridWidths: [3] }, { ...second, gridWidths: [3] }], uncraftable: [] },
      recipeDetails: [{ recipeId: first.recipe.id, nextGoal: false }, { recipeId: second.recipe.id, nextGoal: true }],
    })
    const cards = fakeElement(fakeElement(view.root).find('data-mx-ui', 'recipe-book-craftable')).findAll('data-mx-ui', 'recipe-book-entry')
    expect(cards.map((card) => card.attributes.get('data-recipe-id'))).toEqual([second.recipe.id, first.recipe.id])
    expect(cards[0]?.find('data-mx-ui', 'table-recipe-badge')?.textContent).toBe('Next goal')
  })

  it('shows localized names for tagged ingredients', () => {
    const available = recipeBookViewModel(emptyInventory())
    const tag = craftingIngredient('#minecraft:logs')
    const otherTag = craftingIngredient('#planks')
    if (Result.isFailure(available) || Result.isFailure(tag) || Result.isFailure(otherTag)) {
      return expect.fail('kernel recipe and tag must load')
    }
    const first = available.success.uncraftable.find((entry) => entry.recipe['_tag'] === 'Shapeless')
    if (typeof first === 'undefined' || first.recipe['_tag'] !== 'Shapeless') {
      return expect.fail('a shapeless recipe is required')
    }
    const factory = fakeDocument()
    const view = createCraftingTableView(factory, factory.createElement('main'))
    view.render({
      inventory: inventoryViewModel(emptyInventorySnapshot),
      recipes: { craftable: [{ ...first, gridWidths: [3], recipe: { ...first.recipe, ingredients: [tag.success, otherTag.success] } }], uncraftable: [] },
    })
    const root = fakeElement(view.root)
    expect(root.find('data-mx-ui', 'table-recipe-ingredients')?.textContent).toBe('Logs 1 · planks 1')
    applyUiLanguage({ querySelectorAll: () => [...root.walk()] }, 'ja')
    expect(root.find('data-mx-ui', 'table-recipe-ingredients')?.textContent).toBe('原木 1 · planks 1')
  })

  it('filters building and tool recipes by their item categories', () => {
    const available = recipeBookViewModel(emptyInventory())
    if (Result.isFailure(available)) {
      return expect.fail('kernel recipes must load')
    }
    const building = available.success.uncraftable.find((entry) => entry.recipe.output.item === 'oak_planks')
    const tool = available.success.uncraftable.find((entry) => entry.recipe.output.item === 'wooden_pickaxe')
    const weapon = available.success.uncraftable.find((entry) => entry.recipe.output.item === 'wooden_sword')
    if (typeof building === 'undefined' || typeof tool === 'undefined' || typeof weapon === 'undefined') {
      return expect.fail('building, tool, and weapon recipes are required')
    }
    const factory = fakeDocument()
    const view = createCraftingTableView(factory, factory.createElement('main'))
    view.render({
      inventory: inventoryViewModel(emptyInventorySnapshot),
      recipes: { craftable: [{ ...building, gridWidths: [3] }, { ...tool, gridWidths: [3] }, { ...weapon, gridWidths: [3] }], uncraftable: [] },
    })
    const root = fakeElement(view.root)
    const cards = fakeElement(root.find('data-mx-ui', 'recipe-book-craftable'))
    const buildingCard = fakeElement(cards.find('data-recipe-id', building.recipe.id))
    const toolCard = fakeElement(cards.find('data-recipe-id', tool.recipe.id))
    const weaponCard = fakeElement(cards.find('data-recipe-id', weapon.recipe.id))
    fakeElement(root.find('data-table-tab', 'building')).dispatch('click')
    expect(buildingCard.attributes.has('hidden')).toBe(false)
    expect(toolCard.attributes.has('hidden')).toBe(true)
    fakeElement(root.find('data-table-tab', 'tools')).dispatch('click')
    expect(buildingCard.attributes.has('hidden')).toBe(true)
    expect(toolCard.attributes.has('hidden')).toBe(false)
    expect(weaponCard.attributes.has('hidden')).toBe(false)
  })
})
