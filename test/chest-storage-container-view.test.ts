import { describe, expect, it } from 'vitest'
import { Result } from 'effect'
import { createChestStorageContainerView } from '../src/application/chest-storage-container-view'
import { chestStorageViewModel } from '../src/domain/chest-storage-view-model'
import { fakeDocument, fakeElement } from './fake-dom'

describe('storage containers', () => {
  it.each(['chest', 'ender', 'shulker'] as const)('renders the %s state', (kind) => {
    const factory = fakeDocument()
    const view = createChestStorageContainerView(factory, factory.createElement('main'))
    const storage = chestStorageViewModel({ chest: [], chestSlotCount: 27, playerInventory: [], cursor: undefined, selectedSlot: undefined })
    expect(view.render({ kind, storage })).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.attributes.get('data-screen-state')).toBe(kind)
    expect(root.find('data-mx-ui', 'storage-used')?.textContent).toContain('0 / 27')
    expect(root.find('data-mx-ui', 'storage-description')?.textContent).not.toBe('')
    expect(root.find('data-region', 'chest')?.findAll('data-mx-ui', 'slot').filter((slot) => !slot.attributes.has('hidden'))).toHaveLength(27)
  })
})
