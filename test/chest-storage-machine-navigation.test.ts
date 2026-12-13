// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { Schema } from 'effect'
import { createChestStorageMachineView } from '../src/application/chest-storage-machine-view'
import { moveFocusTarget } from '../src/application/inventory-navigation'
import { ChestStorageMachineDetailSchema, chestStorageMachineViewModel } from '../src/domain/chest-storage-machine-view-model'

describe('dispenser navigation', () => {
  it('moves within three columns and stops at each edge', () => {
    const parent = document.createElement('main')
    document.body.append(parent)
    const view = createChestStorageMachineView(document, parent)
    view.render(chestStorageMachineViewModel({
      chest: [], playerInventory: [], cursor: undefined, selectedSlot: undefined,
      kind: 'dispenser', powered: false, detail: { en: Schema.decodeUnknownSync(ChestStorageMachineDetailSchema)(''), ja: Schema.decodeUnknownSync(ChestStorageMachineDetailSchema)('') },
    }))
    const slots = parent.querySelectorAll<HTMLElement>('[data-focus-group="dispenser-slots"]:not([hidden])')
    expect(slots).toHaveLength(9)
    expect(parent.querySelectorAll('[data-focus-group="dispenser-slots"][tabindex="0"]')).toHaveLength(1)
    expect(parent.querySelectorAll('[data-focus-group="chest-storage-slots"][tabindex="0"]')).toHaveLength(1)
    for (const [index, direction, destination] of [
      [4, 'left', 3], [4, 'right', 5], [4, 'up', 1], [4, 'down', 7],
    ] as const) {
      expect(moveFocusTarget(parent, { group: 'dispenser-slots', index }, direction)).toBe(true)
      expect(document.activeElement).toBe(slots[destination])
    }
    for (const [index, direction] of [[3, 'left'], [5, 'right'], [1, 'up'], [7, 'down']] as const) {
      expect(moveFocusTarget(parent, { group: 'dispenser-slots', index }, direction)).toBe(false)
    }
    parent.remove()
  })
})
