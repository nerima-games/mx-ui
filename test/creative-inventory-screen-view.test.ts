import { ITEM_TYPES } from '@nerima-games/mc-kernel'
import { describe, expect, it } from 'vitest'
import { createCreativeInventoryScreenView } from '../src/application/creative-inventory-screen-view'
import { CREATIVE_SCREEN_TABS, CreativeHotbarIndexSchema, creativeInventoryScreenModel, creativeScreenItemTab } from '../src/domain/creative-inventory-screen-model'
import { CreativeSearchQuerySchema, creativeItemCategoryOf } from '../src/domain/creative-inventory-view-model'
import { Result, Schema } from 'effect'
import { fakeDocument, fakeElement } from './fake-dom'
import { slotView } from '../src/domain/hud-view-model'
import { applyUiLanguage } from '../src/application/ui-localization'
import { SCREEN_STRINGS } from '../src/screens/strings'

describe('creative screen categories', () => {
  it('uses the screen title and search text in both languages', () => {
    const factory = fakeDocument()
    const root = fakeElement(createCreativeInventoryScreenView(factory, factory.createElement('main')).root)
    const title = root.find('data-mx-ui', 'creative-title')
    const search = root.find('data-mx-ui', 'creative-search')
    for (const language of ['en', 'ja'] as const) {
      expect(Result.isSuccess(applyUiLanguage({ querySelectorAll: () => [...root.walk()] }, language))).toBe(true)
      expect(title?.textContent).toBe(SCREEN_STRINGS['creative.title'][language])
      expect(root.attributes.get('aria-label')).toBe(SCREEN_STRINGS['creative.title'][language])
      expect(search?.attributes.get('placeholder')).toBe(SCREEN_STRINGS['creative.search'][language])
      expect(search?.attributes.get('aria-label')).toBe(SCREEN_STRINGS['creative.search'][language])
    }
  })
  it('decodes only the nine hotbar indices', () => {
    const decode = Schema.decodeUnknownResult(CreativeHotbarIndexSchema)
    for (const value of [0, 8]) {
      expect(Result.isSuccess(decode(value))).toBe(true)
    }
    for (const value of [-1, 9, 0.5, '0']) {
      expect(Result.isFailure(decode(value))).toBe(true)
    }
  })
  it.each([
    ['stone', 'building'], ['sapling', 'natural'], ['apple', 'food'], ['redstone_dust', 'redstone'],
    ['stone_pickaxe', 'tools'], ['stone_sword', 'tools'], ['stick', 'functional'],
    ['snowball', 'functional'], ['rail', 'functional'],
    ['red_dye', 'colored'], ['light_blue_dye', 'colored'], ['red_mushroom', 'colored'],
  ] as const)('maps %s to %s', (itemId, expected) => {
    const category = creativeItemCategoryOf(itemId)
    expect(Result.isSuccess(category)).toBe(true)
    if (Result.isFailure(category)) {
      throw category.failure
    }
    expect(creativeScreenItemTab({ itemId, category: category.success })).toBe(expected)
  })

  it('gives all sixteen color prefixes priority', () => {
    const colors = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black']
    for (const color of colors) {
      const itemId = ITEM_TYPES.find((item) => item === `${color}_dye`)
      expect(itemId).toBeDefined()
      if (typeof itemId === 'undefined') {
        throw new Error(`Missing dye: ${color}`)
      }
      const category = creativeItemCategoryOf(itemId)
      if (Result.isFailure(category)) {
        throw category.failure
      }
      expect(creativeScreenItemTab({ itemId, category: category.success })).toBe('colored')
    }
  })

  it('renders eight tabs and filters the reused catalog when a tab is selected', () => {
    const factory = fakeDocument()
    const selected: string[] = []
    let discarded = 0
    const drops: unknown[] = []
    const view = createCreativeInventoryScreenView(factory, factory.createElement('main'), {
      onTabChange: (tab) => selected.push(tab), onDiscard: () => { discarded += 1 },
      onDropToHotbar: (source, index) => drops.push({ source, index }),
    })
    const root = fakeElement(view.root)
    expect(root.findAll('data-mx-ui', 'creative-screen-tab').map((button) => button.attributes.get('data-creative-tab'))).toEqual([...CREATIVE_SCREEN_TABS])
    const colored = fakeElement(root.find('data-creative-tab', 'colored'))
    colored.dispatch('click')
    expect(colored.attributes.get('aria-selected')).toBe('true')
    expect(selected).toEqual(['colored'])
    const slots = root.find('data-mx-ui', 'creative-hotbar')?.findAll('data-mx-ui', 'slot') ?? []
    expect(slots).toHaveLength(9)
    fakeElement(root.find('data-item-id', 'red_dye')).dispatch('dragstart')
    fakeElement(slots[2]).dispatch('drop')
    expect(drops).toEqual([{ source: { kind: 'catalog', operation: { kind: 'take-item', itemId: 'red_dye' } }, index: 2 }])
    fakeElement(root.find('data-mx-ui', 'creative-trash')).dispatch('click')
    expect(discarded).toBe(1)
    const shown = root.findAll('data-mx-ui', 'creative-item').filter((item) => !item.attributes.has('hidden'))
    const expected = creativeInventoryScreenModel(CreativeSearchQuerySchema.make(''), 'colored').catalog.items
    expect(shown.length).toBeGreaterThan(0)
    expect(shown.map((item) => item.attributes.get('data-item-id')).sort()).toEqual(expected.map((item) => item.itemId).sort())
  })

  it('preserves the hotbar while searching and forwards catalog and hotbar actions', () => {
    const factory = fakeDocument()
    const taken: unknown[] = []
    const stacks: unknown[] = []
    const activated: number[] = []
    const discarded: unknown[] = []
    const dropped: unknown[] = []
    const view = createCreativeInventoryScreenView(factory, factory.createElement('main'), {
      onTake: (item) => taken.push(item), onTakeStack: (item) => stacks.push(item),
      onHotbarActivate: (index) => activated.push(index), onDiscard: (source) => discarded.push(source),
      onDropToHotbar: (source, index) => dropped.push({ source, index }),
    })
    const root = fakeElement(view.root)
    const model = creativeInventoryScreenModel(CreativeSearchQuerySchema.make(''))
    view.render({ ...model, hotbar: [slotView({ itemId: 'stone', count: 1, durability: undefined }, 0, -1)] })
    const hotbar = root.find('data-mx-ui', 'creative-hotbar')?.findAll('data-mx-ui', 'slot') ?? []
    const first = fakeElement(hotbar[0])
    first.dispatch('click')
    first.dispatch('dragstart')
    fakeElement(hotbar[1]).dispatch('dragover')
    fakeElement(hotbar[1]).dispatch('drop')
    expect(activated).toEqual([0])
    expect(dropped).toEqual([{ source: { kind: 'hotbar', index: 0 }, index: 1 }])
    first.dispatch('dragstart')
    const trash = fakeElement(root.find('data-mx-ui', 'creative-trash'))
    trash.dispatch('dragover')
    trash.dispatch('drop')
    expect(discarded).toEqual([{ kind: 'hotbar', index: 0 }])
    first.dispatch('dragstart')
    first.dispatch('dragend')
    fakeElement(hotbar[1]).dispatch('drop')
    expect(dropped).toHaveLength(1)
    const stone = fakeElement(root.find('data-item-id', 'stone'))
    stone.dispatch('click')
    const click = stone.eventListeners.get('click')?.[0]
    if (typeof click !== 'function') {
      throw new Error('missing click listener')
    }
    click(Object.assign(new Event('click'), { shiftKey: true }))
    expect(taken).toHaveLength(1)
    expect(stacks).toHaveLength(1)
    stone.dispatch('dragstart')
    stone.dispatch('dragend')
    const search = fakeElement(root.find('data-mx-ui', 'creative-search'))
    search.value = 'stone'
    search.dispatch('input')
    fakeElement(root.find('data-category', 'all')).dispatch('click')
    expect(first.find('data-mx-ui', 'slot-item')?.textContent).not.toBe('')
  })
})
