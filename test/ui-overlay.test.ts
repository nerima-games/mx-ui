import { expect, expectTypeOf, it } from 'vitest'
import { UiChatDraftSchema, UiFallHeightSchema, type UiOverlay, UiPlayerNameSchema, UiReconnectAttemptSchema } from '../src/domain/ui-overlay.js'
import type { UiQaOverlayTag } from '../src/domain/ui-qa.js'
import { Result, Schema } from 'effect'

type ExpectedTag = 'inventory' | 'creativeInventory' | 'container' | 'chat' | 'playerList' | 'sleeping' | 'death' | 'dimensionTravel' | 'ending' | 'disconnected' | 'pause' | 'settings' | 'howToPlay'

it('keeps the specified overlay tags', () => {
  expectTypeOf<UiOverlay['_tag']>().toEqualTypeOf<ExpectedTag>()
  expectTypeOf<UiQaOverlayTag>().toEqualTypeOf<ExpectedTag>()
})

it('decodes overlay values and rejects values of the wrong type', () => {
  for (const schema of [UiChatDraftSchema, UiPlayerNameSchema]) {
    expect(Result.isSuccess(Schema.decodeUnknownResult(schema)(''))).toBe(true)
    expect(Result.isFailure(Schema.decodeUnknownResult(schema)(1))).toBe(true)
  }
  for (const schema of [UiFallHeightSchema, UiReconnectAttemptSchema]) {
    expect(Result.isSuccess(Schema.decodeUnknownResult(schema)(0))).toBe(true)
    expect(Result.isFailure(Schema.decodeUnknownResult(schema)('0'))).toBe(true)
  }
})
