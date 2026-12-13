import { describe, expect, it } from 'vitest'
import { Result, Schema } from 'effect'
import { createChestStorageMachineView } from '../src/application/chest-storage-machine-view'
import { ChestStorageMachineDetailSchema, chestStorageMachineViewModel } from '../src/domain/chest-storage-machine-view-model'
import { fakeDocument, fakeElement } from './fake-dom'

const base = { chest: [], playerInventory: [], cursor: undefined, selectedSlot: undefined }

describe('machine storage screens', () => {
  it('decodes machine detail text and rejects non-string values', () => {
    const decode = Schema.decodeUnknownResult(ChestStorageMachineDetailSchema)
    expect(Result.isSuccess(decode(''))).toBe(true)
    expect(Result.isFailure(decode(0))).toBe(true)
  })

  it.each([
    ['hopper', false, 'hopper', 5],
    ['hopper', true, 'hopperPowered', 5],
    ['dispenser', false, 'dispenser', 9],
    ['dispenser', true, 'dispenserPowered', 9],
  ] as const)('renders %s powered=%s', (kind, powered, state, count) => {
    const factory = fakeDocument()
    const view = createChestStorageMachineView(factory, factory.createElement('main'))
    const model = chestStorageMachineViewModel({ ...base, kind, powered, detail: { en: Schema.decodeUnknownSync(ChestStorageMachineDetailSchema)('furnace'), ja: Schema.decodeUnknownSync(ChestStorageMachineDetailSchema)('かまど') } })
    expect(view.render(model)).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.attributes.get('data-screen')).toBe('S31')
    expect(root.attributes.get('data-screen-state')).toBe(state)
    expect(root.find('data-region', 'chest')?.findAll('data-mx-ui', 'slot').filter((slot) => !slot.attributes.has('hidden'))).toHaveLength(count)
    expect(root.find('data-mx-ui', 'machine-status')?.textContent).not.toBe('')
    expect(root.find('data-mx-ui', 'machine-rules')?.textContent).not.toBe('')
  })

  it('returns a failure for invalid storage data', () => {
    const factory = fakeDocument()
    const view = createChestStorageMachineView(factory, factory.createElement('main'))
    const model = chestStorageMachineViewModel({ ...base, kind: 'hopper', powered: false, detail: { en: Schema.decodeUnknownSync(ChestStorageMachineDetailSchema)('furnace'), ja: Schema.decodeUnknownSync(ChestStorageMachineDetailSchema)('かまど') } })
    const storage = { ...model.storage }
    expect(Reflect.set(storage, 'chest', null)).toBe(true)
    expect(Result.isFailure(view.render({ ...model, storage }))).toBe(true)
    expect(view.render(null)).toEqual(Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'model' }))
    const invalidKind = { ...model }
    expect(Reflect.set(invalidKind, 'kind', 'unknown')).toBe(true)
    expect(view.render(invalidKind)).toEqual(Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'kind' }))
  })
})
