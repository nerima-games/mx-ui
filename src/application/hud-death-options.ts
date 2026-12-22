import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { attributeCell, textCell, writeHidden } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, translateUiMessage } from '../domain/ui-language.js'
import type { HudViewModel } from '../domain/hud-view-model.js'
import { messageText } from './screen-text.js'

export type HudDeathActions = Readonly<{
  onRespawn?: (() => void) | undefined
  /** Without it the death screen has no save-and-quit button. */
  onSaveQuit?: (() => void) | undefined
  /** Receives the coordinates as shown. Without it the death screen has no copy button. */
  onCopyCoordinates?: ((coordinates: string) => void) | undefined
}>

const SECONDS_PER_MINUTE = 60
const TIME_DIGITS = 2
const NONE = 0

const fill = (key: ScreenStringKey, language: UiLanguage, values: Readonly<Record<string, string | number>> = {}): UiMessageText => {
  let result: string = SCREEN_STRINGS[key][language]
  for (const [name, value] of Object.entries(values)) { result = result.replaceAll(`{${name}}`, String(value)) }
  return messageText(result)
}

const minutesAndSeconds = (totalSecs: number): string => {
  const whole = Math.ceil(totalSecs)
  return `${Math.floor(whole / SECONDS_PER_MINUTE)}:${String(whole % SECONDS_PER_MINUTE).padStart(TIME_DIGITS, '0')}`
}

type ButtonOptions = Readonly<{ name: string; action: () => void }>
const createDeathButton = (factory: DomElementFactory, death: DomElement, options: ButtonOptions): DomInteractiveElement => {
  const button = factory.createElement('button')
  inheritUiLanguage(death, button)
  button.setAttribute('data-mx-ui', options.name)
  button.setAttribute('type', 'button')
  button.style.setProperty('min-height', '44px')
  button.style.setProperty('padding', '8px 16px')
  button.addEventListener('click', options.action)
  death.appendChild(button)
  return button
}

const createDeathLine = (factory: DomElementFactory, death: DomElement, name: string) => {
  const line = factory.createElement('span')
  inheritUiLanguage(death, line)
  line.setAttribute('data-mx-ui', name)
  line.setAttribute('hidden', '')
  death.appendChild(line)
  return { hidden: attributeCell(line, 'hidden'), text: textCell(line) }
}

type DeathLine = ReturnType<typeof createDeathLine>
const writeLine = (line: DeathLine, resolve: ((language: UiLanguage) => UiMessageText) | undefined): void => {
  writeHidden(line.hidden, typeof resolve === 'undefined')
  if (typeof resolve !== 'undefined') { writeLocalizedTextUsing(line.text, resolve) }
}

const createCopy = (factory: DomElementFactory, death: DomElement, onCopy: (coordinates: string) => void) => {
  const state = { coordinates: '' }
  const action = (): void => onCopy(state.coordinates)
  const button = createDeathButton(factory, death, { action, name: 'death-copy-coordinates' })
  button.setAttribute('hidden', '')
  writeLocalizedTextUsing(textCell(button), (language) => fill('common.copyCoords', language))
  return { dispose: () => button.removeEventListener?.('click', action), hidden: attributeCell(button, 'hidden'), state }
}

const dropsText = (model: HudViewModel) => {
  const drops = model.presentation?.deathDrops
  if (!model.dead || typeof drops === 'undefined') { return }
  return (language: UiLanguage) => fill('death.items', language, { k: drops.kinds, n: drops.items })
}

const expiryText = (model: HudViewModel) => {
  const expiry = model.presentation?.deathExpiry
  if (!model.dead || typeof expiry === 'undefined') { return }
  return (language: UiLanguage) => fill('death.expiry', language, { lv: expiry.lostLevels, mss: minutesAndSeconds(expiry.remainingSecs) })
}

const markerText = (model: HudViewModel) => {
  if (!model.dead || model.presentation?.deathMarker !== true) { return }
  return (language: UiLanguage) => fill('death.markerNote', language)
}

export type HudDeathOptions = Readonly<{
  render: (model: HudViewModel) => void
  dispose: () => void
}>

type RespawnParts = Readonly<{ disabled: ReturnType<typeof attributeCell>; text: ReturnType<typeof textCell> }>

/**
 * The death screen parts a host opts into: coordinate copy, the dropped-item lines, save-and-quit and the
 * countdown that keeps the buttons disabled. Call `createLines` before the respawn button and `finish` after it.
 */
export const createHudDeathOptions = (factory: DomElementFactory, death: DomElement, actions: HudDeathActions) => {
  const copy = typeof actions.onCopyCoordinates === 'undefined' ? undefined : createCopy(factory, death, actions.onCopyCoordinates)
  const drops = createDeathLine(factory, death, 'death-drops')
  const expiry = createDeathLine(factory, death, 'death-expiry')
  const marker = createDeathLine(factory, death, 'death-marker-note')
  return {
    finish: (respawn: DomElement): HudDeathOptions => {
      const respawnParts: RespawnParts = { disabled: attributeCell(respawn, 'disabled'), text: textCell(respawn) }
      const { onSaveQuit } = actions
      const saveQuit = typeof onSaveQuit === 'undefined' ? undefined : createDeathButton(factory, death, { action: onSaveQuit, name: 'death-save-quit' })
      if (typeof saveQuit !== 'undefined') { writeLocalizedTextUsing(textCell(saveQuit), (language) => fill('death.saveQuit', language)) }
      const saveQuitDisabled = typeof saveQuit === 'undefined' ? undefined : attributeCell(saveQuit, 'disabled')
      // Writing the label only when the countdown moves keeps a steady frame free of allocations.
      const countdown = { shown: NONE }
      const writeRespawnLabel = (delay: number): void => {
        if (countdown.shown === delay) { return }
        countdown.shown = delay
        writeLocalizedTextUsing(respawnParts.text, (language) => delay > NONE
          ? fill('death.respawnIn', language, { s: delay })
          : translateUiMessage(language, 'hud.respawn'))
      }
      return {
        dispose: () => {
          copy?.dispose()
          if (typeof onSaveQuit !== 'undefined') { saveQuit?.removeEventListener?.('click', onSaveQuit) }
        },
        render: (model) => {
          const coordinates = model.presentation?.coordinates
          if (typeof copy !== 'undefined') {
            copy.state.coordinates = coordinates ?? ''
            writeHidden(copy.hidden, !model.dead || typeof coordinates === 'undefined')
          }
          writeLine(drops, dropsText(model))
          writeLine(expiry, expiryText(model))
          writeLine(marker, markerText(model))
          const delay = model.dead ? model.presentation?.respawnDelaySecs ?? NONE : NONE
          writeHidden(respawnParts.disabled, typeof actions.onRespawn === 'undefined' || delay > NONE)
          if (typeof saveQuitDisabled !== 'undefined') { writeHidden(saveQuitDisabled, delay > NONE) }
          writeRespawnLabel(Math.ceil(delay))
        },
      }
    },
  }
}
