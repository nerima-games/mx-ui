import { Result } from 'effect'
import { describe, expect, it } from 'vitest'
import { createInventoryWorkScreen } from '../src/application/inventory-work-screen-view'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { fakeDocument, fakeElement } from './fake-dom'

describe('work screen inventory', () => {
  it.each(['S10', 'S21', 'S22', 'S23', 'S24'] as const)('shows player inventory on %s', (screen) => {
    const factory = fakeDocument()
    const view = createInventoryWorkScreen(factory, factory.createElement('main'), { screen })
    expect(view.renderInventory(inventoryViewModel(emptyInventorySnapshot))).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.attributes.get('data-screen')).toBe(screen)
    expect(root.find('data-region', 'main')?.findAll('data-mx-ui', 'slot')).toHaveLength(27)
    expect(root.find('data-region', 'hotbar')?.findAll('data-mx-ui', 'slot')).toHaveLength(9)
    expect(root.find('data-region', 'armour')).toBeUndefined()
  })
})
