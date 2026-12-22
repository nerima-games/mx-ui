import { type Brand, Result, Schema } from 'effect'

const { Literal: literal, Struct: struct, Union: union } = Schema
const ZERO = 0
const ONE = 1

type Bearing = number & Brand.Brand<'HeldToolBearingRadians'>
type Fraction = number & Brand.Brand<'HeldToolDayFraction'>
type Compass<BearingValue> = Readonly<{ kind: 'target'; bearingRadians: BearingValue }> | Readonly<{ kind: 'spinning' }>
type Clock<FractionValue> = Readonly<{ kind: 'time'; dayFraction: FractionValue }> | Readonly<{ kind: 'spinning' }>
type Input<BearingValue, FractionValue> =
  | Readonly<{ kind: 'none' | 'map' | 'mapUnavailable' }>
  | Readonly<{ kind: 'compass'; compass: Compass<BearingValue> }>
  | Readonly<{ kind: 'clock'; clock: Clock<FractionValue> }>
  | Readonly<{ kind: 'spyglass'; active: boolean }>
/**
 * Held-tool values projected from gameplay observations.
 * A compass target's bearingRadians is positive to the left; gameplay wraps it
 * to (-π, π]. A clock's dayFraction is in [0, 1), with 0 at midnight.
 */
export type HeldToolScreenInput = Input<Bearing, Fraction>
export type HeldToolScreenInputEncoded = Input<Schema.Codec.Encoded<typeof bearing>, Schema.Codec.Encoded<typeof fraction>>

const bearing: Schema.Codec<Bearing, number> = Schema.Finite.pipe(Schema.brand('HeldToolBearingRadians'))
const fraction: Schema.Codec<Fraction, number> = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(ZERO), Schema.isLessThan(ONE)).pipe(Schema.brand('HeldToolDayFraction'))
const compass: Schema.Codec<Compass<Bearing>, Compass<number>> = union([
  struct({ bearingRadians: bearing, kind: literal('target') }),
  struct({ kind: literal('spinning') }),
])
const clock: Schema.Codec<Clock<Fraction>, Clock<number>> = union([
  struct({ dayFraction: fraction, kind: literal('time') }),
  struct({ kind: literal('spinning') }),
])

export const HeldToolScreenInputSchema: Schema.Codec<HeldToolScreenInput, HeldToolScreenInputEncoded> = union([
  struct({ kind: literal('none') }),
  struct({ kind: literal('map') }),
  struct({ kind: literal('mapUnavailable') }),
  struct({ compass, kind: literal('compass') }),
  struct({ clock, kind: literal('clock') }),
  struct({ active: Schema.Boolean, kind: literal('spyglass') }),
])
export const decodeHeldToolScreenInput: (input: unknown) => Result.Result<HeldToolScreenInput, unknown> = Schema.decodeUnknownResult(HeldToolScreenInputSchema, { onExcessProperty: 'error' })

/** The host hides the HUD layers while this returns true. */
export const heldToolHidesHud = (input: unknown): boolean => {
  const decoded = decodeHeldToolScreenInput(input)
  return Result.isSuccess(decoded) && decoded.success.kind === 'spyglass' && decoded.success.active
}
