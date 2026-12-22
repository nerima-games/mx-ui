import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, type UiMessageText, translateUiMessage } from '../domain/ui-language.js'
import { attributeCell, textCell, writeHidden } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { HudViewModel } from '../domain/hud-view-model.js'
import { messageText } from './screen-text.js'

export type HudDeathActions = Readonly<{
  onRespawn?: (() => void) | undefined
  /** Without it the death screen has no save-and-quit button. */
  onSaveQuit?: (() => void) | undefined
  /** Receives the coordinates as shown. Without it the death screen has no copy button. */
  onCopyCoordinates?: ((coordinates: ShownCoordinates) => void) | undefined
}>

type ShownCoordinates = NonNullable<NonNullable<HudViewModel['presentation']>['coordinates']>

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

// For an element created hidden: the cell has to know that, or the first write that shows it is skipped.
const hiddenCell = (element: DomElement) => {
  const cell = attributeCell(element, 'hidden')
  cell.previous = ''
  return cell
}

const createDeathLine = (factory: DomElementFactory, death: DomElement, name: string) => {
  const line = factory.createElement('span')
  inheritUiLanguage(death, line)
  line.setAttribute('data-mx-ui', name)
  line.setAttribute('hidden', '')
  death.appendChild(line)
  return { hidden: hiddenCell(line), text: textCell(line) }
}

type DeathLine = ReturnType<typeof createDeathLine>
const writeLine = (line: DeathLine, resolve: ((language: UiLanguage) => UiMessageText) | undefined): void => {
  writeHidden(line.hidden, typeof resolve === 'undefined')
  if (typeof resolve !== 'undefined') { writeLocalizedTextUsing(line.text, resolve) }
}

const whenGiven = <Value, Result>(value: Value | undefined, build: (given: Value) => Result): Result | undefined => {
  if (typeof value === 'undefined') { return }
  return build(value)
}

const createCopy = (factory: DomElementFactory, death: DomElement, onCopy: (coordinates: ShownCoordinates) => void) => {
  const state: { coordinates: ShownCoordinates } = { coordinates: '' }
  const action = (): void => onCopy(state.coordinates)
  const button = createDeathButton(factory, death, { action, name: 'death-copy-coordinates' })
  button.setAttribute('hidden', '')
  writeLocalizedTextUsing(textCell(button), (language) => fill('common.copyCoords', language))
  return { dispose: () => button.removeEventListener?.('click', action), hidden: hiddenCell(button), state }
}

const createSaveQuit = (factory: DomElementFactory, death: DomElement, onSaveQuit: () => void) => {
  const button = createDeathButton(factory, death, { action: onSaveQuit, name: 'death-save-quit' })
  writeLocalizedTextUsing(textCell(button), (language) => fill('death.saveQuit', language))
  return { disabled: attributeCell(button, 'disabled'), dispose: () => button.removeEventListener?.('click', onSaveQuit) }
}

const dropsText = (model: HudViewModel) => {
  const drops = model.presentation?.deathDrops
  if (!model.dead || typeof drops === 'undefined') { return }
  return (language: UiLanguage) => fill('death.items', language, { 'k': drops.kinds, 'n': drops.items })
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

const respawnLabel = (language: UiLanguage, delay: number): UiMessageText => {
  if (delay > NONE) { return fill('death.respawnIn', language, { 's': delay }) }
  return translateUiMessage(language, 'hud.respawn')
}

const respawnDelay = (model: HudViewModel): number => {
  if (!model.dead) { return NONE }
  return model.presentation?.respawnDelaySecs ?? NONE
}

export type HudDeathOptions = Readonly<{
  render: (model: HudViewModel) => void
  dispose: () => void
}>

export type HudDeathBuilder = Readonly<{
  finish: (respawn: DomElement) => HudDeathOptions
}>

const createLines = (factory: DomElementFactory, death: DomElement) => {
  const drops = createDeathLine(factory, death, 'death-drops')
  const expiry = createDeathLine(factory, death, 'death-expiry')
  const marker = createDeathLine(factory, death, 'death-marker-note')
  return (model: HudViewModel): void => {
    writeLine(drops, dropsText(model))
    writeLine(expiry, expiryText(model))
    writeLine(marker, markerText(model))
  }
}

type Copy = ReturnType<typeof createCopy>
const renderCopy = (copy: Copy, model: HudViewModel): void => {
  const coordinates = model.presentation?.coordinates
  copy.state.coordinates = coordinates ?? ''
  writeHidden(copy.hidden, !model.dead || typeof coordinates === 'undefined')
}

/** Writing the label only when the countdown moves keeps a steady frame free of allocations. */
const createCountdown = (respawn: DomElement) => {
  const disabled = attributeCell(respawn, 'disabled')
  const text = textCell(respawn)
  const countdown = { shown: NONE }
  return {
    disabled,
    write: (delay: number): void => {
      if (countdown.shown === delay) { return }
      countdown.shown = delay
      writeLocalizedTextUsing(text, (language) => respawnLabel(language, delay))
    },
  }
}

/**
 * The death screen parts a host opts into: coordinate copy, the dropped-item lines, save-and-quit and the
 * countdown that keeps the buttons disabled. Call this before the respawn button exists and `finish` after it.
 */
export const createHudDeathOptions = (factory: DomElementFactory, death: DomElement, actions: HudDeathActions): HudDeathBuilder => {
  const copy = whenGiven(actions.onCopyCoordinates, (onCopy) => createCopy(factory, death, onCopy))
  const renderLines = createLines(factory, death)
  return {
    finish: (respawn) => {
      const countdown = createCountdown(respawn)
      const saveQuit = whenGiven(actions.onSaveQuit, (onSaveQuit) => createSaveQuit(factory, death, onSaveQuit))
      return {
        dispose: () => {
          copy?.dispose()
          saveQuit?.dispose()
        },
        render: (model) => {
          if (typeof copy !== 'undefined') { renderCopy(copy, model) }
          renderLines(model)
          const delay = respawnDelay(model)
          writeHidden(countdown.disabled, typeof actions.onRespawn === 'undefined' || delay > NONE)
          if (typeof saveQuit !== 'undefined') { writeHidden(saveQuit.disabled, delay > NONE) }
          countdown.write(Math.ceil(delay))
        },
      }
    },
  }
}
