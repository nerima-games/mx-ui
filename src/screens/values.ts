import { type Brand, Schema } from 'effect'

export type ScreenIdentifier = string & Brand.Brand<'ScreenIdentifier'>
export const ScreenIdentifierSchema: Schema.Codec<ScreenIdentifier, string> = Schema.NonEmptyString.pipe(
  Schema.brand('ScreenIdentifier'),
)

export type ScreenAssetSource = string & Brand.Brand<'ScreenAssetSource'>
export const ScreenAssetSourceSchema: Schema.Codec<ScreenAssetSource, string> = Schema.NonEmptyString.pipe(
  Schema.brand('ScreenAssetSource'),
)

export type ScreenNumber = number & Brand.Brand<'ScreenNumber'>
export const ScreenNumberSchema: Schema.Codec<ScreenNumber, number> = Schema.Finite.pipe(
  Schema.brand('ScreenNumber'),
)

export type ScreenIndex = number & Brand.Brand<'ScreenIndex'>
const MIN_INDEX = 0
export const ScreenIndexSchema: Schema.Codec<ScreenIndex, number> = Schema.Int.check(
  Schema.isGreaterThanOrEqualTo(MIN_INDEX),
).pipe(Schema.brand('ScreenIndex'))
