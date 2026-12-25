import { type Brand, Schema } from 'effect'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'

const ZERO = 0

export type ScreenQuantity = number & Brand.Brand<'ScreenQuantity'>
export const ScreenQuantitySchema: Schema.Codec<ScreenQuantity, number> = Schema.Number.check(Schema.isFinite(), Schema.isGreaterThanOrEqualTo(ZERO)).pipe(Schema.brand('ScreenQuantity'))

export type PlaceholderName = 'a' | 'b' | 'h' | 'key' | 'days' | 'deaths' | 'mined' | 'time' | 'jump' | 'keys' | 'n' | 'm' | 'mob' | 'names' | 'r' | 'relative' | 'secs' | 'warnSecs' | 'sleepSecs' | 'sprintMin' | 'iframeSecs' | 'breedMin' | 'k' | 'max' | 'ms' | 'server'
export type PlaceholderValues = Readonly<Partial<Record<PlaceholderName, UiMessageText | ScreenQuantity>>>

export const messageText: (input: unknown) => UiMessageText = Schema.decodeUnknownSync(UiMessageTextSchema)
export const quantity: (input: unknown) => ScreenQuantity = Schema.decodeUnknownSync(ScreenQuantitySchema)

export const blankText: UiMessageText = messageText('')

/** Resolve a screen string for one language, filling `{name}` placeholders. */
export const screenText = (key: ScreenStringKey, language: UiLanguage, values: PlaceholderValues = {}): UiMessageText => {
  let result: string = SCREEN_STRINGS[key][language]
  for (const [name, value] of Object.entries(values)) { result = result.replaceAll(`{${name}}`, String(value)) }
  return messageText(result)
}
