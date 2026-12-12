import type { FurnaceViewModel } from './furnace-view-model.js'
import type { InventoryViewModel } from './inventory-view-model.js'

export type FurnaceScreenModel = Readonly<{
  furnace: FurnaceViewModel
  inventory: InventoryViewModel
  fuelItemsRemaining: number
  cookingSecondsRemaining: number
}>
