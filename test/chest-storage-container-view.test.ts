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

  it('wires container actions and returns storage validation failures', () => {
    const factory = fakeDocument()
    const calls: string[] = []
    const view = createChestStorageContainerView(factory, factory.createElement('main'), {
      onSort: () => calls.push('sort'), onDepositMatching: () => calls.push('deposit'), onTakeAll: () => calls.push('takeAll'),
    })
    const root = fakeElement(view.root)
    for (const button of root.children.filter((child) => child.tagName === 'button')) {
      button.dispatch('click')
    }
    expect(calls).toEqual(['sort', 'deposit', 'takeAll'])
    const storage = chestStorageViewModel({ chest: [], chestSlotCount: 27, playerInventory: [], cursor: undefined, selectedSlot: undefined })
    expect(Result.isFailure(view.render({ kind: 'chest', storage }, { focusedSlot: { region: 'chest', slot: 99 }, status: '' }))).toBe(true)
    expect(view.render(null)).toEqual(Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'model' }))
    const invalid = { kind: 'chest' as const, storage }
    expect(Reflect.set(invalid, 'kind', 'unknown')).toBe(true)
    expect(view.render(invalid)).toEqual(Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'kind' }))
  })

})
