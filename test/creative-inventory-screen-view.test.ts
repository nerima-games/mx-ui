import { ITEM_TYPES } from '@nerima-games/mc-kernel'
import { describe, expect, it } from 'vitest'
import { createCreativeInventoryScreenView } from '../src/application/creative-inventory-screen-view'
import { CREATIVE_SCREEN_TABS, creativeInventoryScreenModel, creativeScreenItemTab } from '../src/domain/creative-inventory-screen-model'
import { CreativeSearchQuerySchema, creativeItemCategoryOf } from '../src/domain/creative-inventory-view-model'
import { Result } from 'effect'
import { fakeDocument, fakeElement } from './fake-dom'

describe('creative screen categories', () => {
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
    expect(colored.attributes.get('aria-pressed')).toBe('true')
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
})
