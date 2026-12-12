import { type Brand, Schema } from 'effect'
import {
  type CreativeInventoryItem,
  type CreativeInventoryViewModel,
  type CreativeItemCategory,
  type CreativeSearchQuery,
  creativeInventoryViewModel,
} from './creative-inventory-view-model.js'
import type { ItemDisplayNameResolver } from './item-display-name.js'
import type { SlotView } from './hud-view-model.js'

export type CreativeHotbarIndex = number & Brand.Brand<'CreativeHotbarIndex'>
export const CreativeHotbarIndexSchema: Schema.Codec<CreativeHotbarIndex, number> = Schema.Int.check(
  Schema.isBetween({ maximum: 8, minimum: 0 }),
).pipe(Schema.brand('CreativeHotbarIndex'))

export const CREATIVE_SCREEN_TABS = ['building', 'colored', 'natural', 'functional', 'redstone', 'tools', 'food', 'all'] as const
export type CreativeScreenTab = (typeof CREATIVE_SCREEN_TABS)[number]
export type CreativeScreenItemTab = Exclude<CreativeScreenTab, 'all'>

const COLORS = [
  'white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray',
  'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black',
] as const

const CATEGORY_TAB: Readonly<Record<CreativeItemCategory, CreativeScreenItemTab>> = {
  building: 'building',
  combat: 'tools',
  equipment: 'tools',
  food: 'food',
  materials: 'functional',
  miscellaneous: 'functional',
  nature: 'natural',
  redstone: 'redstone',
  transportation: 'functional',
}

export const creativeScreenItemTab = (item: Pick<CreativeInventoryItem, 'itemId' | 'category'>): CreativeScreenItemTab => {
  if (COLORS.some((color) => item.itemId.startsWith(`${color}_`))) {
    return 'colored'
  }
  return CATEGORY_TAB[item.category]
}

export type CreativeInventoryScreenModel = Readonly<{
  tab: CreativeScreenTab
  catalog: CreativeInventoryViewModel
  hotbar?: ReadonlyArray<SlotView>
}>

export const creativeInventoryScreenModel = (
  query: CreativeSearchQuery,
  tab: CreativeScreenTab = 'all',
  resolver?: ItemDisplayNameResolver,
): CreativeInventoryScreenModel => {
  const catalog = creativeInventoryViewModel(query, 'all', resolver)
  const categories = catalog.categories.map((category) => ({
    ...category,
    items: category.items.filter((item) => tab === 'all' || creativeScreenItemTab(item) === tab),
  }))
  return { catalog: { ...catalog, categories, items: categories.flatMap((category) => category.items) }, tab }
}
