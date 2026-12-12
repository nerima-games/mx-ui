import { Result } from 'effect'
import { describe, expect, it } from 'vitest'
import { createInventoryScreen } from '../src/application/inventory-screen-view'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { fakeDocument, fakeElement } from './fake-dom'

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
})
