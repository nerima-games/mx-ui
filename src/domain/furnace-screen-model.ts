import { type Brand, Schema } from 'effect'
import type { FurnaceViewModel } from './furnace-view-model.js'
import type { InventoryViewModel } from './inventory-view-model.js'

export type FurnaceFuelItems = number & Brand.Brand<'FurnaceFuelItems'>
export type FurnaceSeconds = number & Brand.Brand<'FurnaceSeconds'>
const ZERO = 0
export const FurnaceFuelItemsSchema: Schema.Codec<FurnaceFuelItems, number> = Schema.Number.pipe(Schema.brand('FurnaceFuelItems'))
export const FurnaceSecondsSchema: Schema.Codec<FurnaceSeconds, number> = Schema.Finite.check(
  Schema.isGreaterThanOrEqualTo(ZERO),
).pipe(Schema.brand('FurnaceSeconds'))

export type FurnaceScreenModel = Readonly<{
  furnace: FurnaceViewModel
  inventory: InventoryViewModel
  fuelItemsRemaining: FurnaceFuelItems
  cookingSecondsRemaining: FurnaceSeconds
}>
