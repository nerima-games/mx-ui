import { describe, expect, it } from 'vitest'
import { Result } from 'effect'
import { createCraftingTableView } from '../src/application/crafting-table-view'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { fakeDocument, fakeElement } from './fake-dom'
import { applyUiLanguage } from '../src/application/ui-localization'

describe('crafting table', () => {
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
})
