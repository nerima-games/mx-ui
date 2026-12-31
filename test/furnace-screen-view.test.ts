import { describe, expect, it } from 'vitest'
import { Result, Schema } from 'effect'
import { createFurnaceScreen } from '../src/application/furnace-screen-view'
import { furnaceViewModel } from '../src/domain/furnace-view-model'
import { FurnaceFuelItemsSchema, FurnaceGoalHungerSchema, FurnaceSecondsSchema } from '../src/domain/furnace-screen-model'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { fakeDocument, fakeElement } from './fake-dom'
import { applyUiLanguage } from '../src/application/ui-localization'

describe('furnace screen', () => {
  it('enables player inventory slots when inventory interaction is supplied', () => {
    const factory = fakeDocument()
    const view = createFurnaceScreen(factory, factory.createElement('main'))
    const model = {
      furnace: furnaceViewModel({ input: undefined, fuel: undefined, output: undefined, cookProgress: 0, burnProgress: 0 }),
      inventory: inventoryViewModel(emptyInventorySnapshot),
      fuelItemsRemaining: Schema.decodeUnknownSync(FurnaceFuelItemsSchema)(0),
      cookingSecondsRemaining: Schema.decodeUnknownSync(FurnaceSecondsSchema)(0),
    }
    const inventoryInteraction = { focused: { kind: 'slot', region: 'main', index: 0 }, status: '' } as const
    expect(view.render(model, undefined, inventoryInteraction)).toBe(Result.void)
    const slot = fakeElement(view.root).find('data-region', 'main')?.find('data-slot-index', '0')
    expect(slot?.attributes.get('role')).toBe('button')
    expect(slot?.attributes.has('disabled')).toBe(false)
    expect(slot?.attributes.get('tabindex')).toBe('0')
  })
  it.each([false, true])('has one close button with callback=%s', (hasCallback) => {
    const factory = fakeDocument()
    let calls = 0
    const view = createFurnaceScreen(factory, factory.createElement('main'), hasCallback ? { furnace: { onClose: () => { calls += 1 } } } : {})
    const root = fakeElement(view.root)
    const buttons = [...root.findAll('data-mx-ui', 'work-close'), ...root.findAll('data-mx-ui', 'furnace-close')]
    expect(buttons).toHaveLength(1)
    if (hasCallback) {
      buttons[0]?.dispatch('click')
      expect(calls).toBe(1)
    }
  })
  it('rejects invalid goal hunger values', () => {
    const decode = Schema.decodeUnknownResult(FurnaceGoalHungerSchema)
    for (const value of [0, 0.25, 8]) {
      expect(Result.isSuccess(decode(value))).toBe(true)
    }
    for (const value of [-0.01, Infinity, -Infinity, NaN]) {
      expect(Result.isFailure(decode(value))).toBe(true)
    }
  })
  it('inherits a language applied before the work screen is mounted', () => {
    const factory = fakeDocument()
    const parent = Object.assign(factory.createElement('main'), { querySelectorAll: () => [] })
    expect(Result.isSuccess(applyUiLanguage(parent, 'ja'))).toBe(true)
    const root = fakeElement(createFurnaceScreen(factory, parent).root)
    expect(root.children.find((child) => child.tagName === 'h1')?.textContent).toBe('かまど')
  })
  it('accepts nonnegative finite cooking seconds and rejects invalid input', () => {
    const decode = Schema.decodeUnknownResult(FurnaceSecondsSchema)
    for (const value of [0, 0.25, 10]) {
      expect(Result.isSuccess(decode(value))).toBe(true)
    }
    for (const value of [-0.01, Infinity, NaN, '1']) {
      expect(Result.isFailure(decode(value))).toBe(true)
    }
  })
  it('renders the host supplied fuel and time values including zero and fractions', () => {
    const factory = fakeDocument()
    const view = createFurnaceScreen(factory, factory.createElement('main'))
    const model = {
      furnace: furnaceViewModel({ input: undefined, fuel: undefined, output: undefined, cookProgress: 0.6, burnProgress: 0.35 }),
      inventory: inventoryViewModel(emptyInventorySnapshot), fuelItemsRemaining: Schema.decodeUnknownSync(FurnaceFuelItemsSchema)(1.5), cookingSecondsRemaining: Schema.decodeUnknownSync(FurnaceSecondsSchema)(4.25),
    }
    view.render(model)
    const root = fakeElement(view.root)
    const meter = root.find('data-mx-ui', 'furnace-fuel-meter')
    expect(meter?.attributes.get('role')).toBe('meter')
    expect(meter?.attributes.get('aria-valuenow')).toBe('35')
    expect(root.find('data-mx-ui', 'furnace-fuel-items')?.textContent).toContain('1.5')
    expect(root.find('data-mx-ui', 'furnace-time-remaining')?.textContent).toContain('4.25')
    expect(root.find('data-mx-ui', 'furnace-goal-eat')?.attributes.has('hidden')).toBe(true)
    view.render({ ...model, goalEatHunger: Schema.decodeUnknownSync(FurnaceGoalHungerSchema)(8) })
    expect(root.find('data-mx-ui', 'furnace-goal-eat')?.textContent).toContain('+8')
    expect(root.find('data-mx-ui', 'furnace-goal-eat')?.attributes.has('hidden')).toBe(false)
    view.render({ ...model, fuelItemsRemaining: Schema.decodeUnknownSync(FurnaceFuelItemsSchema)(0), cookingSecondsRemaining: Schema.decodeUnknownSync(FurnaceSecondsSchema)(0) })
    expect(root.find('data-mx-ui', 'furnace-fuel-items')?.textContent).toBe('Out of fuel')
    expect(root.find('data-mx-ui', 'furnace-time-remaining')?.textContent).toContain('0')
    applyUiLanguage({ querySelectorAll: () => [...root.walk()] }, 'ja')
    expect(meter?.attributes.get('aria-valuetext')).toBe('燃料がありません')
  })

  it('forwards inventory actions and leaves readings unchanged for an invalid furnace', () => {
    const factory = fakeDocument()
    const view = createFurnaceScreen(factory, factory.createElement('main'), { inventory: {} })
    const furnace = furnaceViewModel({ input: undefined, fuel: undefined, output: undefined, cookProgress: 0, burnProgress: 0 })
    const invalid = { ...furnace }
    expect(Reflect.set(invalid, 'slots', null)).toBe(true)
    const model = { furnace: invalid, inventory: inventoryViewModel(emptyInventorySnapshot), fuelItemsRemaining: Schema.decodeUnknownSync(FurnaceFuelItemsSchema)(1), cookingSecondsRemaining: Schema.decodeUnknownSync(FurnaceSecondsSchema)(2) }
    expect(Result.isFailure(view.render(model))).toBe(true)
    const invalidInventory = { ...model.inventory }
    expect(Reflect.set(invalidInventory, 'regions', null)).toBe(true)
    expect(Result.isFailure(view.render({ ...model, furnace, inventory: invalidInventory }))).toBe(true)
    expect(fakeElement(view.root).find('data-mx-ui', 'furnace-time-remaining')?.textContent).toBe('')
  })
})
