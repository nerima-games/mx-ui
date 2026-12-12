import { describe, expect, it } from 'vitest'
import { createFurnaceScreen } from '../src/application/furnace-screen-view'
import { furnaceViewModel } from '../src/domain/furnace-view-model'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { fakeDocument, fakeElement } from './fake-dom'

describe('furnace screen', () => {
  it('renders the host supplied fuel and time values including zero and fractions', () => {
    const factory = fakeDocument()
    const view = createFurnaceScreen(factory, factory.createElement('main'))
    const model = {
      furnace: furnaceViewModel({ input: undefined, fuel: undefined, output: undefined, cookProgress: 0.6, burnProgress: 0.35 }),
      inventory: inventoryViewModel(emptyInventorySnapshot), fuelItemsRemaining: 1.5, cookingSecondsRemaining: 4.25,
    }
    view.render(model)
    const root = fakeElement(view.root)
    const meter = root.find('data-mx-ui', 'furnace-fuel-meter')
    expect(meter?.attributes.get('role')).toBe('meter')
    expect(meter?.attributes.get('aria-valuenow')).toBe('35')
    expect(root.find('data-mx-ui', 'furnace-fuel-items')?.textContent).toContain('1.5')
    expect(root.find('data-mx-ui', 'furnace-time-remaining')?.textContent).toContain('4.25')
    view.render({ ...model, fuelItemsRemaining: 0, cookingSecondsRemaining: 0 })
    expect(root.find('data-mx-ui', 'furnace-fuel-items')?.textContent).toContain('0')
    expect(root.find('data-mx-ui', 'furnace-time-remaining')?.textContent).toContain('0')
  })
})
