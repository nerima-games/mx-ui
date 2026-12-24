import { HOTBAR_SIZE, SPAWN_VITALS } from '@nerima-games/mc-sim'
import { Schema } from 'effect'
import { HudPresentationSnapshotSchema } from '../../../src/domain/hud-presentation'
import { type HudViewModel, hudViewModel } from '../../../src/domain/hud-view-model'

export const crowdedHudModel = (): HudViewModel => hudViewModel(SPAWN_VITALS, Array.from({ length: HOTBAR_SIZE }, () => undefined), {
  selectedHotbarSlot: 0,
  presentation: Schema.decodeUnknownSync(HudPresentationSnapshotSchema)({ time: { dayLengthTicks: 24000, ticks: 12300 } }),
})
