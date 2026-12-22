import { BrewingStateSchema, itemStack } from '@nerima-games/mc-sim'
import { VANILLA_BREWING_RECIPES, getDisplayName } from '@nerima-games/mc-kernel'
import { Result, Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { BrewingBottleColorSchema, createBrewingScreen } from '../src/application/brewing-screen-view'
import { applyUiLanguage } from '../src/application/ui-localization'
import { type BrewingIntent, brewingViewModel } from '../src/domain/brewing-view-model'
import { emptyInventorySnapshot, inventoryViewModel } from '../src/domain/inventory-view-model'
import { ScreenIndexSchema } from '../src/screens/values'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { fakeDocument, fakeElement } from './fake-dom'

describe('brewing work screen', () => {
  it('renders fuel, result and kernel recipe guide', () => {
    const factory = fakeDocument()
    const intents: Array<BrewingIntent> = []
    const view = createBrewingScreen(factory, factory.createElement('main'), { brewing: { onIntent: (intent) => { intents.push(intent) } } })
    const state = Schema.decodeUnknownSync(BrewingStateSchema)({ bottles: [undefined, undefined, undefined], ingredient: undefined, fuel: undefined, fuelCharges: 3, brewProgressSecs: 10 })
    const text = Schema.decodeUnknownSync(UiMessageTextSchema)
    const model = { brewing: brewingViewModel(state), bottleDetails: [null, null, null] as const, inventory: inventoryViewModel(emptyInventorySnapshot), resultName: { en: text('Awkward Potion'), ja: text('奇妙なポーション') }, resultCount: Schema.decodeUnknownSync(ScreenIndexSchema)(3) }
    expect(view.render(model)).toBe(Result.void)
    const root = fakeElement(view.root)
    expect(root.findAll('data-brewing-operation', 'close')).toHaveLength(0)
    fakeElement(root.find('data-mx-ui', 'work-close')).dispatch('click')
    expect(intents).toEqual([{ _tag: 'Close' }])
    intents.length = 0
    expect(root.find('data-mx-ui', 'brewing-screen-fuel')?.textContent).toContain('3')
    expect(root.find('data-mx-ui', 'brewing-screen-time')?.textContent).toContain('Awkward Potion')
    expect(root.findAll('data-mx-ui', 'brewing-screen-slot')).toHaveLength(5)
    const [fuelSlot, , bottleSlot] = root.findAll('data-mx-ui', 'brewing-screen-slot')
    fakeElement(fuelSlot).dispatch('click')
    fakeElement(bottleSlot).dispatch('click')
    expect(intents).toEqual([{ _tag: 'InsertSelectedItem' }, { _tag: 'CollectBottle', bottle: 0 }])
    expect(root.findAll('data-mx-ui', 'brewing-screen-slot-label').map((label) => label.textContent)).toEqual(['Fuel', 'Ingredient', 'Bottle 1', 'Bottle 2', 'Bottle 3'])
    const guide = root.findAll('data-mx-ui', 'brewing-screen-guide-step').map((line) => line.textContent)
    const excluded = new Set(['sugar', 'glistering_melon_slice'])
    const name = (id: string): string => Result.getOrThrow(getDisplayName({ id, kind: 'item', language: 'en' }))
    const expected = VANILLA_BREWING_RECIPES.filter((recipe) => !excluded.has(recipe.ingredient) && !excluded.has(recipe.output)).map((recipe) => `${name(recipe.input)} + ${name(recipe.ingredient)} → ${name(recipe.output)}`)
    expect(guide).toHaveLength(expected.length)
    for (const line of expected) {
      expect(guide.filter((entry) => entry === line)).toHaveLength(1)
    }
    expect(guide.join(' ')).not.toContain(name('sugar'))
    expect(guide.join(' ')).not.toContain(name('glistering_melon_slice'))
    for (const progress of [19.95, 20 / 3, 7.3]) {
      const fractional = Schema.decodeUnknownSync(BrewingStateSchema)({ ...state, brewProgressSecs: progress })
      expect(view.render({ ...model, brewing: brewingViewModel(fractional) })).toBe(Result.void)
      expect(root.find('data-mx-ui', 'brewing-screen-time')?.textContent).toContain((20 - progress).toFixed(1))
      expect(root.find('data-mx-ui', 'brewing-screen-progress')?.attributes.get('aria-valuenow')).toBe((progress * 5).toFixed(1))
    }
    expect(root.findAll('data-mx-ui', 'brewing-screen-guide-stage')).toHaveLength(3)
    const invalid = { ...model.inventory }
    Reflect.set(invalid, 'regions', null)
    expect(Result.isFailure(view.render({ ...model, inventory: invalid }))).toBe(true)
    for (const [field, value] of [['bottles', []], ['fuelCharges', Number.NaN], ['bottles', [null, null, null]], ['progress', { _tag: 'Brewing', remainingSecs: -1 }], ['fuel', { item: 'not_a_real_item', count: 1 }]] as const) {
      const brewing = { ...model.brewing }
      expect(Reflect.set(brewing, field, value)).toBe(true)
      expect(view.render({ ...model, brewing })).toEqual(Result.fail({ _tag: 'InvalidBrewingScreenInput' }))
    }
  })

  it('uses decoded bottle colors and localized host tooltips', () => {
    const color = Schema.decodeUnknownResult(BrewingBottleColorSchema)
    expect(Result.isFailure(color('red'))).toBe(true)
    expect(Result.isFailure(color('#12345g'))).toBe(true)
    const validColor = Schema.decodeUnknownSync(BrewingBottleColorSchema)('#3b6fd9')
    const text = Schema.decodeUnknownSync(UiMessageTextSchema)
    const bottleStack = Result.getOrThrow(itemStack('potion_of_swiftness', 1))
    const state = Schema.decodeUnknownSync(BrewingStateSchema)({ bottles: [bottleStack, undefined, undefined], ingredient: undefined, fuel: undefined, fuelCharges: 0, brewProgressSecs: 0 })
    const details = { color: validColor, tooltip: { en: text('Speed · 180 seconds'), ja: text('俊敏 · 180 秒') } }
    const model = { brewing: brewingViewModel(state), bottleDetails: [details, null, null] as const, inventory: inventoryViewModel(emptyInventorySnapshot), resultName: { en: text('Speed'), ja: text('俊敏') }, resultCount: Schema.decodeUnknownSync(ScreenIndexSchema)(1) }
    const factory = fakeDocument()
    const view = createBrewingScreen(factory, factory.createElement('main'), { brewing: { onIntent: () => undefined } })
    expect(view.render(model)).toBe(Result.void)
    expect(view.render({ ...model, bottleDetails: [null, null, null] })).toEqual(Result.fail({ _tag: 'InvalidBrewingScreenInput' }))
    const root = fakeElement(view.root)
    const [, , bottle] = root.findAll('data-mx-ui', 'brewing-screen-slot')
    expect(bottle?.attributes.get('title')).toBe('Speed · 180 seconds')
    expect(bottle?.style.properties.get('box-shadow')).toBe('inset 0 -8px #3b6fd9')
    expect(Result.isSuccess(applyUiLanguage({ querySelectorAll: () => [...root.walk()] }, 'ja'))).toBe(true)
    expect(bottle?.attributes.get('title')).toBe('俊敏 · 180 秒')
  })
})
