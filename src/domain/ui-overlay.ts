import type { BlockAddress, DimensionIdSchema, EntityId, WorldPosition } from '@nerima-games/mc-kernel'
import type { Schema } from 'effect'

type DimensionId = Schema.Schema.Type<typeof DimensionIdSchema>

export type ContainerKind = 'crafting' | 'furnace' | 'chest' | 'largeChest' | 'enchanting' | 'anvil' | 'brewing' | 'trading'
export type SettingsTab = 'video' | 'audio' | 'controls' | 'a11y' | 'lang' | 'game'
export type HelpTab = 'basics' | 'survive' | 'craft' | 'animals' | 'fight' | 'travel'

export type UiDeathCause =
  | { readonly _tag: 'Mob'; readonly id: EntityId }
  | { readonly _tag: 'Fall'; readonly height: number }
  | { readonly _tag: 'Player'; readonly name: string }
  | { readonly _tag: 'Drown' }
  | { readonly _tag: 'Starve' }
  | { readonly _tag: 'Lava' }
  | { readonly _tag: 'Fire' }
  | { readonly _tag: 'Explosion' }
  | { readonly _tag: 'Void' }

export type UiOverlay =
  | { readonly _tag: 'inventory' }
  | { readonly _tag: 'creativeInventory' }
  | { readonly _tag: 'container'; readonly kind: ContainerKind; readonly at: BlockAddress | EntityId }
  | { readonly _tag: 'chat'; readonly draft: string }
  | { readonly _tag: 'playerList' }
  | { readonly _tag: 'sleeping' }
  | { readonly _tag: 'death'; readonly cause: UiDeathCause; readonly at: WorldPosition }
  | { readonly _tag: 'dimensionTravel'; readonly to: DimensionId }
  | { readonly _tag: 'ending' }
  | { readonly _tag: 'disconnected'; readonly attempt: number }
  | { readonly _tag: 'pause' }
  | { readonly _tag: 'settings'; readonly from: 'title' | 'pause'; readonly tab: SettingsTab }
  | { readonly _tag: 'howToPlay'; readonly from: 'title' | 'pause'; readonly tab: HelpTab }

export type UiOverlayStack = ReadonlyArray<UiOverlay>
