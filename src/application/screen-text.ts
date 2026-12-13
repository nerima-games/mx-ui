import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import type { DomElement } from './dom-surface.js'
import { Schema } from 'effect'

const decode = Schema.decodeUnknownSync(UiMessageTextSchema)

export const blankText: UiMessageText = decode('')

/** Resolve a screen string for one language, filling `{name}` placeholders. */
export const screenText = (key: ScreenStringKey, language: UiLanguage, values: Readonly<Record<string, string>> = {}): UiMessageText => {
  let result: string = SCREEN_STRINGS[key][language]
  for (const [name, value] of Object.entries(values)) { result = result.replaceAll(`{${name}}`, value) }
  return decode(result)
}

export const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
