import { Result, Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { createAnvilScreen } from '../src/application/anvil-screen-view'
import { anvilViewModel } from '../src/domain/anvil-view-model'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { ScreenIndexSchema } from '../src/screens/values'
import { fakeDocument, fakeElement } from './fake-dom'

describe('anvil work screen', () => {
  it('shows the cost, condition and expensive warning', () => {
    const factory = fakeDocument()
    const view = createAnvilScreen(factory, factory.createElement('main'))
    const index = Schema.decodeUnknownSync(ScreenIndexSchema)
    const model = { anvil: anvilViewModel({ primaryInput: undefined, secondaryInput: undefined, output: undefined, name: '', levelCost: 40, rejectionReason: undefined }), inventory: inventoryViewModel(emptyInventorySnapshot), playerLevel: index(8), condition: index(1), invalidCombination: false }
    expect(view.render(model)).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(view.render(model, { focusedTarget: 'name', status: 'Name selected' })).toBe(Result.void)
    expect(root.find('data-mx-ui', 'anvil-status')?.textContent).toBe('Name selected')
    expect(root.find('data-mx-ui', 'anvil-name')?.attributes.get('tabindex')).toBe('0')
    expect(root.find('data-mx-ui', 'anvil-screen-cost')?.textContent).toContain('40')
    expect(root.find('data-mx-ui', 'anvil-screen-warning')?.textContent).toBe('Too expensive')
    expect(root.attributes.has('data-invalid-output')).toBe(true)
    const { condition: _condition, ...unknownCondition } = model
    expect(view.render(unknownCondition)).toBe(Result.void)
    expect(root.find('data-mx-ui', 'anvil-screen-condition')?.attributes.has('hidden')).toBe(true)
    expect(view.render(model)).toBe(Result.void)
    expect(root.find('data-mx-ui', 'anvil-screen-condition')?.attributes.has('hidden')).toBe(false)
    expect(view.render({ ...model, condition: index(0) })).toEqual(Result.fail({ _tag: 'InvalidAnvilCondition' }))
    expect(view.render({ ...model, condition: index(4) })).toEqual(Result.fail({ _tag: 'InvalidAnvilCondition' }))
    const affordable = { ...model, anvil: { ...model.anvil, levelCost: 2 }, condition: index(2), invalidCombination: true }
    expect(view.render(affordable)).toBe(Result.void)
    expect(root.find('data-mx-ui', 'anvil-screen-warning')?.textContent).toBe("These can't be combined")
    expect(view.render({ ...affordable, condition: index(3), invalidCombination: false })).toBe(Result.void)
    expect(root.attributes.has('data-invalid-output')).toBe(false)
    const invalidInventory = { ...model.inventory }
    expect(Reflect.set(invalidInventory, 'regions', null)).toBe(true)
    expect(Result.isFailure(view.render({ ...model, inventory: invalidInventory }))).toBe(true)
    expect(Result.isFailure(view.render({ ...model, anvil: null }))).toBe(true)
    const invalidAnvil = { ...model.anvil }
    expect(Reflect.set(invalidAnvil, 'slots', null)).toBe(true)
    expect(Result.isFailure(view.render({ ...model, anvil: invalidAnvil }))).toBe(true)
  })

  it('limits submitted names to 50 graphemes', () => {
    const factory = fakeDocument()
    let received = ''
    const view = createAnvilScreen(factory, factory.createElement('main'), { anvil: { onNameChange: (name) => { received = name } } })
    const input = fakeElement(fakeElement(view.root).find('data-mx-ui', 'anvil-name'))
    input.value = `${'a'.repeat(49)}e\u0301extra`
    input.dispatch('input')
    expect(received).toBe(`${'a'.repeat(49)}e\u0301`)
    expect(input.value).toBe(received)
    input.value = 'short'
    input.dispatch('input')
    expect(received).toBe('short')
  })

  it('enables player inventory slots when inventory interaction is supplied', () => {
    const factory = fakeDocument()
    const view = createAnvilScreen(factory, factory.createElement('main'))
    const index = Schema.decodeUnknownSync(ScreenIndexSchema)
    const model = {
      anvil: anvilViewModel({ primaryInput: undefined, secondaryInput: undefined, output: undefined, name: '', levelCost: 1, rejectionReason: undefined }),
      inventory: inventoryViewModel(emptyInventorySnapshot),
      playerLevel: index(8),
      invalidCombination: false,
    }
    expect(view.render(model)).toBe(Result.void)
    const slot = fakeElement(view.root).find('data-region', 'main')?.findAll('data-mx-ui', 'slot')[0]
    expect(slot?.attributes.has('disabled')).toBe(true)

    expect(view.render(model, undefined, { focused: { kind: 'slot', region: 'main', index: 0 }, status: 'Item selected' })).toBe(Result.void)
    expect(slot?.attributes.get('role')).toBe('button')
    expect(slot?.attributes.has('disabled')).toBe(false)
  })
})
