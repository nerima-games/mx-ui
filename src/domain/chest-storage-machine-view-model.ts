import { type Brand, Schema } from 'effect'
import { type ChestStorageSnapshot, type ChestStorageViewModel, chestStorageViewModel } from './chest-storage-view-model.js'
import type { ItemDisplayNameOptions } from './item-display-name.js'
import type { UiLanguage } from './ui-language.js'

export type ChestStorageMachineDetail = string & Brand.Brand<'ChestStorageMachineDetail'>
export const ChestStorageMachineDetailSchema: Schema.Codec<ChestStorageMachineDetail, string> = Schema.String.pipe(Schema.brand('ChestStorageMachineDetail'))

export type ChestStorageMachineKind = 'hopper' | 'dispenser'
export type ChestStorageMachineSnapshot = Omit<ChestStorageSnapshot, 'chestSlotCount'> & Readonly<{
  kind: ChestStorageMachineKind
  powered: boolean
  detail: Readonly<Record<UiLanguage, ChestStorageMachineDetail>>
  /** Show the fixed rule sentences. Only a host whose machine behaves as they say sets it. */
  showRules?: boolean
}>
export type ChestStorageMachineViewModel = Readonly<{
  kind: ChestStorageMachineKind
  powered: boolean
  detail: Readonly<Record<UiLanguage, ChestStorageMachineDetail>>
  showRules?: boolean
  storage: ChestStorageViewModel
}>

const HOPPER_SLOTS = 5
const DISPENSER_SLOTS = 9

const machineCapacity = (kind: ChestStorageMachineKind): typeof HOPPER_SLOTS | typeof DISPENSER_SLOTS => {
  if (kind === 'hopper') {
    return HOPPER_SLOTS
  }
  return DISPENSER_SLOTS
}

export const chestStorageMachineViewModel = (
  snapshot: ChestStorageMachineSnapshot,
  names?: ItemDisplayNameOptions,
): ChestStorageMachineViewModel => ({
  detail: snapshot.detail,
  kind: snapshot.kind,
  powered: snapshot.powered,
  ...typeof snapshot.showRules === 'undefined' ? {} : { showRules: snapshot.showRules },
  storage: chestStorageViewModel({ ...snapshot, chestSlotCount: machineCapacity(snapshot.kind) }, names),
})
