import type { DomElement, DomElementFactory } from './dom-surface.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { Schema } from 'effect'
import { textCell } from './dom-write.js'

const decode = Schema.decodeUnknownSync(UiMessageTextSchema)

export const tooNewText = (language: UiLanguage): UiMessageText => decode(SCREEN_STRINGS['worlds.tooNew'][language].replace(/\s*[（(][^()（）]*\{x\}[^()（）]*[）)]/u, ''))

export const localizedAria = (parts: { readonly factory: DomElementFactory; readonly root: DomElement }, options: { readonly parent: DomElement; readonly element: DomElement; readonly key: ScreenStringKey }): void => {
  const marker = parts.factory.createElement('span')
  marker.setAttribute('hidden', '')
  inheritUiLanguage(parts.root, marker)
  options.parent.appendChild(marker)
  writeLocalizedTextUsing(textCell(marker), (language) => {
    const value = decode(SCREEN_STRINGS[options.key][language])
    options.element.setAttribute('aria-label', value)
    return value
  })
}
