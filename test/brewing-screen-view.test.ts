import { BrewingStateSchema, itemStack } from '@nerima-games/mc-sim'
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
    expect(root.find('data-mx-ui', 'brewing-screen-fuel')?.textContent).toContain('3')
    expect(root.find('data-mx-ui', 'brewing-screen-time')?.textContent).toContain('Awkward Potion')
    expect(root.findAll('data-mx-ui', 'brewing-screen-slot')).toHaveLength(5)
    const [fuelSlot, , bottleSlot] = root.findAll('data-mx-ui', 'brewing-screen-slot')
    fakeElement(fuelSlot).dispatch('click')
    fakeElement(bottleSlot).dispatch('click')
    expect(intents).toEqual([{ _tag: 'InsertSelectedItem' }, { _tag: 'CollectBottle' }])
    const guide = root.findAll('data-mx-ui', 'brewing-screen-guide-step').map((line) => line.textContent)
    expect(guide).toEqual([
      'Water Bottle + Nether Wart → Awkward Potion',
      'Awkward Potion + Spider Eye → Potion Of Poison',
      'Awkward Potion + Ghast Tear → Potion Of Regeneration',
      'Awkward Potion + Glowstone Dust → Potion Of Healing',
      'Potion Of Swiftness + Glowstone Dust → Potion of Swiftness II',
      'Potion Of Swiftness + Redstone Dust → Extended Potion of Swiftness',
      'Potion Of Healing + Glowstone Dust → Potion of Healing II',
    ])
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
