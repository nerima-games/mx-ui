import { type Brand, Result, Schema } from 'effect'
import type { DomStyle } from './dom-surface.js'
import type { ScreenNumber } from '../screens/values.js'
import { decodeUiScale } from '../domain/accessibility.js'

export const UI_SCALE_PROPERTY = 'zoom' as const

export type UiScalePreference = 'auto' | number
export type UiScaleNumber = number & Brand.Brand<'UiScaleNumber'>
export const UiScaleNumberSchema: Schema.Codec<UiScaleNumber, number> = Schema.Number.pipe(Schema.brand('UiScaleNumber'))

const MIN_AUTO_SCALE = 0.85
const MAX_AUTO_SCALE = 1.4
export const REFERENCE_WIDTH = 1280
export const REFERENCE_HEIGHT = 720

const scaleNumber = Schema.decodeUnknownSync(UiScaleNumberSchema)

export const resolveUiScale = (preference: UiScalePreference, width: ScreenNumber, height: ScreenNumber): UiScaleNumber => {
  if (preference === 'auto') {
    return scaleNumber(Math.max(MIN_AUTO_SCALE, Math.min(MAX_AUTO_SCALE, width / REFERENCE_WIDTH, height / REFERENCE_HEIGHT)))
  }
  return scaleNumber(preference)
}

/** Applies a validated UI scale to an mx-ui-owned style declaration. */
export const applyUiScale = (
  style: DomStyle,
  input: unknown,
): ReturnType<typeof decodeUiScale> => {
  const decoded = decodeUiScale(input)
  if (Result.isFailure(decoded)) {
    return decoded
  }

  style.setProperty('--ui-scale', String(decoded.success))
  style.setProperty(UI_SCALE_PROPERTY, String(decoded.success))
  return decoded
}
