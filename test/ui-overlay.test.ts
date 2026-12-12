import { expectTypeOf, it } from 'vitest'
import type { UiOverlay } from '../src/domain/ui-overlay.js'
import type { UiQaOverlayTag } from '../src/domain/ui-qa.js'

type ExpectedTag = 'inventory' | 'creativeInventory' | 'container' | 'chat' | 'playerList' | 'sleeping' | 'death' | 'dimensionTravel' | 'ending' | 'disconnected' | 'pause' | 'settings' | 'howToPlay'

it('keeps the specified overlay tags', () => {
  expectTypeOf<UiOverlay['_tag']>().toEqualTypeOf<ExpectedTag>()
  expectTypeOf<UiQaOverlayTag>().toEqualTypeOf<ExpectedTag>()
})
