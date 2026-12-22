import { type AttributeCell, type TextCell, attributeCell, textCell, writeAttribute, writeHidden, writeText } from './dom-write.js'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { Result, Schema } from 'effect'
import { SCREEN_STRINGS } from '../screens/strings.js'
import type { UiLanguage } from '../domain/ui-language.js'

const { Boolean: schemaBoolean, Literals: literals, Struct: struct } = Schema

const modelSchema = struct({ sneak: schemaBoolean, use: literals(['hidden', 'released', 'pressed']), visible: schemaBoolean })

export type TouchControlsModel = Readonly<{
  visible: boolean
  /** Whether the sneak toggle is on. */
  sneak: boolean
  /** The hold-to-use button: absent, waiting for a finger, or in use. */
  use: 'hidden' | 'released' | 'pressed'
}>

/** The elements the host registers as touch targets. They live as long as the view. */
export type TouchControlsElements = Readonly<{ jump: DomElement; sneak: DomElement; inventory: DomElement; pause: DomElement; use: DomElement; stick: DomElement }>

export type TouchControlsView = Readonly<{
  root: DomElement
  elements: TouchControlsElements
  render: (model: unknown, language: UiLanguage) => Result.Result<void, Readonly<{ _tag: 'InvalidTouchControlsModel' }>>
  destroy: () => void
}>

type Styles = Readonly<Record<string, string>>

// Offsets from the S29 design board (844×390), measured from the safe area.
const TOP_ROW = 16
const EDGE = 44
const BOTTOM_ROW = 48
const PAUSE_RIGHT = 104
const SNEAK_RIGHT = 128
/** Jump's 72px height plus an 8px gap above the bottom row. */
const USE_BOTTOM = 128
/** Centres the 64px use button over the 72px jump button. */
const USE_RIGHT = 48

const inset = (side: 'bottom' | 'left' | 'right' | 'top', pixels: number): string =>
  `calc(var(--mx-ui-safe-area-${side}, env(safe-area-inset-${side}, 0px)) + ${pixels}px)`

const setStyles = (element: DomElement, styles: Styles): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}

const ROOT_STYLES: Styles = { bottom: '0', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', left: '0', 'pointer-events': 'none', position: 'absolute', right: '0', top: '0' }
const CONTROL_STYLES: Styles = { '-webkit-touch-callout': 'none', '-webkit-user-select': 'none', 'background-color': PALETTE_VAR.scrim, border: `2px solid ${PALETTE_VAR.slotBorder}`, 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'inherit', padding: '0', 'pointer-events': 'auto', position: 'absolute', 'touch-action': 'none', 'user-select': 'none' }
const HELP_STYLES: Styles = { 'background-color': PALETTE_VAR.scrim, 'box-sizing': 'border-box', 'font-size': '12px', left: '50%', 'line-height': '18px', margin: '0', padding: '6px 10px', position: 'absolute', 'text-align': 'center', top: inset('top', TOP_ROW), transform: 'translateX(-50%)', width: 'min(348px, 100%)', 'word-break': 'keep-all' }

const append = (factory: DomElementFactory, parent: DomElement, styles: Styles): DomElement => {
  const element = factory.createElement('div')
  setStyles(element, styles)
  parent.appendChild(element)
  return element
}

const appendButton = (factory: DomElementFactory, parent: DomElement, styles: Styles): DomElement => {
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  setStyles(button, { ...CONTROL_STYLES, ...styles })
  parent.appendChild(button)
  return button
}

const appendStick = (factory: DomElementFactory, root: DomElement): DomElement => {
  const stick = append(factory, root, { ...CONTROL_STYLES, 'border-radius': '50%', bottom: inset('bottom', BOTTOM_ROW), height: '132px', left: inset('left', EDGE), width: '132px' })
  stick.setAttribute('role', 'group')
  append(factory, stick, { 'background-color': PALETTE_VAR.screenText, 'border-radius': '50%', height: '44px', left: '42px', opacity: '0.7', position: 'absolute', top: '42px', width: '44px' })
  return stick
}

const appendElements = (factory: DomElementFactory, root: DomElement): TouchControlsElements => ({
  inventory: appendButton(factory, root, { 'font-size': '10px', height: '52px', right: inset('right', EDGE), top: inset('top', TOP_ROW), width: '52px' }),
  jump: appendButton(factory, root, { bottom: inset('bottom', BOTTOM_ROW), 'font-size': '13px', height: '72px', right: inset('right', EDGE), width: '72px' }),
  pause: appendButton(factory, root, { 'font-size': '18px', 'font-weight': '700', height: '52px', right: inset('right', PAUSE_RIGHT), top: inset('top', TOP_ROW), width: '52px' }),
  sneak: appendButton(factory, root, { bottom: inset('bottom', BOTTOM_ROW), 'font-size': '12px', height: '52px', right: inset('right', SNEAK_RIGHT), width: '56px' }),
  stick: appendStick(factory, root),
  use: appendButton(factory, root, { bottom: inset('bottom', USE_BOTTOM), 'font-size': '13px', height: '64px', right: inset('right', USE_RIGHT), width: '64px' }),
})

const BUTTON_NAMES = ['inventory', 'jump', 'sneak', 'use'] as const
type ButtonName = (typeof BUTTON_NAMES)[number]
const BUTTON_LABELS = { inventory: 'touch.inventory', jump: 'touch.jump', sneak: 'touch.sneak', use: 'touch.use' } as const

type Cells = Readonly<{
  hidden: AttributeCell
  screen: AttributeCell
  screenState: AttributeCell
  help: TextCell
  labels: Readonly<Record<ButtonName, TextCell>>
  stickName: AttributeCell
  pauseName: AttributeCell
  sneakPressed: AttributeCell
  sneakState: AttributeCell
  useHidden: AttributeCell
  useState: AttributeCell
}>

const createCells = (root: DomElement, help: DomElement, elements: TouchControlsElements): Cells => ({
  help: textCell(help),
  hidden: attributeCell(root, 'hidden'),
  labels: { inventory: textCell(elements.inventory), jump: textCell(elements.jump), sneak: textCell(elements.sneak), use: textCell(elements.use) },
  pauseName: attributeCell(elements.pause, 'aria-label'),
  screen: attributeCell(root, 'data-screen'),
  screenState: attributeCell(root, 'data-screen-state'),
  sneakPressed: attributeCell(elements.sneak, 'aria-pressed'),
  sneakState: attributeCell(elements.sneak, 'data-state'),
  stickName: attributeCell(elements.stick, 'aria-label'),
  useHidden: attributeCell(elements.use, 'hidden'),
  useState: attributeCell(elements.use, 'data-state'),
})

const writeLabels = (cells: Cells, language: UiLanguage): void => {
  for (const name of BUTTON_NAMES) {
    writeText(cells.labels[name], SCREEN_STRINGS[BUTTON_LABELS[name]][language])
  }
  writeText(cells.help, SCREEN_STRINGS['touch.help'][language])
  writeAttribute(cells.stickName, SCREEN_STRINGS['touch.stick'][language])
  writeAttribute(cells.pauseName, SCREEN_STRINGS['touch.pause'][language])
}

const writeShown = (cells: Cells, visible: boolean): void => {
  writeHidden(cells.hidden, !visible)
  if (visible) {
    writeAttribute(cells.screen, 'S29')
    writeAttribute(cells.screenState, 'default')
    return
  }
  writeAttribute(cells.screen)
  writeAttribute(cells.screenState)
}

const pressedState = (pressed: boolean): 'pressed' | 'released' => {
  if (pressed) { return 'pressed' }
  return 'released'
}

const paint = (button: DomElement, pressed: boolean): void => {
  if (pressed) {
    setStyles(button, { 'background-color': PALETTE_VAR.surfaceRaised, 'border-color': PALETTE_VAR.slotSelected })
    return
  }
  setStyles(button, { 'background-color': PALETTE_VAR.scrim, 'border-color': PALETTE_VAR.slotBorder })
}

const writeUse = (cells: Cells, elements: TouchControlsElements, use: TouchControlsModel['use']): void => {
  writeHidden(cells.useHidden, use === 'hidden')
  const state = pressedState(use === 'pressed')
  if (cells.useState.previous === state) { return }
  writeAttribute(cells.useState, state)
  paint(elements.use, state === 'pressed')
}

const writeSneak = (cells: Cells, elements: TouchControlsElements, sneak: boolean): void => {
  writeAttribute(cells.sneakPressed, String(sneak))
  const state = pressedState(sneak)
  if (cells.sneakState.previous === state) { return }
  writeAttribute(cells.sneakState, state)
  paint(elements.sneak, sneak)
}

const makeRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('div')
  root.setAttribute('data-mx-ui', 'touch-controls')
  root.setAttribute('hidden', '')
  declarePalette(root)
  setStyles(root, ROOT_STYLES)
  parent.appendChild(root)
  return root
}

export const createTouchControlsView = (factory: DomElementFactory, parent: DomElement): TouchControlsView => {
  const root = makeRoot(factory, parent)
  const help = append(factory, root, HELP_STYLES)
  const elements = appendElements(factory, root)
  elements.pause.textContent = 'II'
  const cells = createCells(root, help, elements)
  cells.hidden.previous = ''
  const destroy = (): void => { writeShown(cells, false) }
  const render: TouchControlsView['render'] = (model, language) => {
    const decoded = Schema.decodeUnknownResult(modelSchema, { onExcessProperty: 'error' })(model)
    if (Result.isFailure(decoded)) { destroy(); return Result.fail({ _tag: 'InvalidTouchControlsModel' }) }
    writeLabels(cells, language)
    writeSneak(cells, elements, decoded.success.sneak)
    writeUse(cells, elements, decoded.success.use)
    writeShown(cells, decoded.success.visible)
    return Result.void
  }
  return { destroy, elements, render, root }
}
