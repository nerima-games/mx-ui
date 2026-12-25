import { type Brand, Schema } from 'effect'
import { type UiMessageText, UiMessageTextSchema } from './ui-language.js'

const NO_BYTES = 0
export type ByteCount = number & Brand.Brand<'ByteCount'>
export const ByteCountSchema: Schema.Codec<ByteCount, number> = Schema.Int.check(
  Schema.isGreaterThanOrEqualTo(NO_BYTES),
).pipe(Schema.brand('ByteCount'))

const decode = Schema.decodeUnknownSync(UiMessageTextSchema)
const UNIT_STEP = 1000
const ONE_DECIMAL_BELOW = 10
const DECIMAL_SHIFT = 10
const UNITS = ['KB', 'MB', 'GB', 'TB'] as const

/** A byte count as a player reads it, in decimal units: `512 B`, `4.2 MB`, `95 GB`. */
export const byteSizeText = (bytes: ByteCount): UiMessageText => {
  let size: number = bytes
  let shown = 'B'
  for (const unit of UNITS) {
    if (Math.round(size) < UNIT_STEP) { break }
    size /= UNIT_STEP
    shown = unit
  }
  if (size < ONE_DECIMAL_BELOW) { return decode(`${Math.round(size * DECIMAL_SHIFT) / DECIMAL_SHIFT} ${shown}`) }
  return decode(`${Math.round(size)} ${shown}`)
}
