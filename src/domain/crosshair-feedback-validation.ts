import type { CrosshairFeedback, TimedCrosshairEvent } from './crosshair-feedback.js'
import { HARVEST_TIERS, HARVEST_TOOL_CATEGORIES } from '@nerima-games/mc-kernel'
import { Result, Schema } from 'effect'
import { ScreenIndexSchema, ScreenNumberSchema } from '../screens/values.js'
import { UiMessageTextSchema } from './ui-language.js'

const { Literal: literal, Literals: literals, NullOr: nullOr, ReadonlyMap: readonlyMap, Struct: struct, Union: union } = Schema
const duration = Schema.Finite.pipe(Schema.brand('FixedDurationSecs'))
const mining = struct({
  canHarvest: Schema.Boolean,
  remainingSecs: nullOr(duration),
  requirement: struct({ category: literals(HARVEST_TOOL_CATEGORIES), minTier: literals(HARVEST_TIERS) }),
})
const wrongTool = struct({ kind: literal('wrongTool'), mining, toolName: UiMessageTextSchema })
const riding = struct({ key: UiMessageTextSchema, kind: literal('riding') })
const hunger = struct({ kind: literal('hungerNoSprint') })
const feedbackSchema = union([
  wrongTool,
  struct({ blockName: UiMessageTextSchema, kind: literal('longMining'), mining, progress: ScreenNumberSchema }),
  struct({ arrows: ScreenIndexSchema, drawSecs: ScreenNumberSchema, kind: literal('bow') }),
  struct({ kind: literal('shield') }),
  struct({ kind: literal('shieldDisabled'), remainingSecs: ScreenNumberSchema }),
  riding,
  hunger,
  struct({ kind: literal('absorption'), points: ScreenIndexSchema }),
  struct({ direction: literals(['left', 'right', 'front', 'back']), fallDamage: Schema.optionalKey(ScreenNumberSchema), kind: literal('damageDirection') }),
  struct({ kind: literal('fishing') }),
  struct({ animal: UiMessageTextSchema, kind: literals(['lure', 'love']) }),
  struct({ kind: literal('cooldown'), remainingSecs: ScreenNumberSchema }),
  struct({ kind: literal('baby') }),
  struct({ count: ScreenIndexSchema, item: UiMessageTextSchema, kind: literal('shear') }),
])
const eventSchema = union([
  struct({ blockType: Schema.NonEmptyString, feedback: wrongTool }),
  struct({ feedback: union([riding, hunger]) }),
])
const monotonicTime = Schema.Finite.pipe(Schema.brand('MonotonicTimeSecs'))
const stateSchema = struct({
  active: Schema.optional(struct({ feedback: union([wrongTool, riding, hunger]), untilSecs: Schema.Finite })),
  lastAtSecs: Schema.optional(monotonicTime),
  lastWrongToolByBlock: readonlyMap(Schema.String, monotonicTime),
})

export const isTimedCrosshairState: (input: unknown) => boolean = Schema.is(stateSchema)

export const decodeCrosshairFeedback = (input: unknown): CrosshairFeedback | undefined => {
  const result = Schema.decodeUnknownResult(feedbackSchema)(input)
  if (Result.isSuccess(result)) { return result.success }
  return
}

export const decodeTimedCrosshairEvent = (input: unknown): TimedCrosshairEvent | undefined => {
  const result = Schema.decodeUnknownResult(eventSchema)(input)
  if (Result.isSuccess(result)) { return result.success }
  return
}
