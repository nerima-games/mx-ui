import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
import { attributeCell, textCell, writeHidden } from './dom-write.js'
import { inheritUiLanguage, uiLanguageForElement, writeLocalizedTextUsing } from './ui-localization.js'
import type { SavedWorld } from '../domain/main-menu.js'
import { Schema } from 'effect'
import { tooNewText } from './main-menu-localization.js'

export type MainMenuTitleView = {
  readonly root: DomElement
  readonly render: (worlds: ReadonlyArray<SavedWorld>) => void
  readonly destroy: () => void
}

const decode = Schema.decodeUnknownSync(UiMessageTextSchema)
const localized = (key: ScreenStringKey, language: UiLanguage) => decode(SCREEN_STRINGS[key][language])
const titleState = (world: SavedWorld | null): 'firstRun' | 'returning' | 'returningNeedsRecovery' | 'lockedElsewhere' => {
  if (world === null) { return 'firstRun' }
  if (world.access === 'locked') { return 'lockedElsewhere' }
  if (world.access === 'needs-recovery') { return 'returningNeedsRecovery' }
  return 'returning'
}
const otherLanguage = (language: UiLanguage): UiLanguage => {
  if (language === 'ja') { return 'en' }
  return 'ja'
}

type TitleCallbacks = { readonly create: () => void; readonly load: (world: SavedWorld) => void; readonly worlds: () => void; readonly multiplayer: () => void; readonly settings: () => void; readonly help: () => void; readonly language?: (language: UiLanguage) => void }
type TitleButton = (key: ScreenStringKey, action: () => void) => DomInteractiveElement
type TitleParts = { readonly factory: DomElementFactory; readonly root: DomElement; readonly panel: DomElement }
type TitleActions = TitleParts & { readonly button: TitleButton; readonly callbacks: TitleCallbacks }
const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
const addTitleText = (parts: TitleParts, key: ScreenStringKey, tag: string): DomElement => {
  const element = parts.factory.createElement(tag)
  inheritUiLanguage(parts.root, element)
  writeLocalizedTextUsing(textCell(element), (language) => localized(key, language))
  parts.panel.appendChild(element)
  return element
}
const addTitleHills = (factory: DomElementFactory, root: DomElement): void => {
  const hills = factory.createElement('div')
  hills.setAttribute('aria-hidden', 'true')
  setStyles(hills, { 'background-color': '#1F3A2E', 'clip-path': 'polygon(0 35%, 10% 35%, 10% 25%, 22% 25%, 22% 35%, 35% 35%, 35% 50%, 47% 50%, 47% 35%, 58% 35%, 58% 20%, 70% 20%, 70% 8%, 80% 8%, 80% 25%, 90% 25%, 90% 35%, 100% 35%, 100% 100%, 0 100%)', inset: '50% 0 0', position: 'absolute' })
  root.appendChild(hills)
}
const createTitlePanel = (factory: DomElementFactory, root: DomElement): DomElement => {
  const panel = factory.createElement('div')
  setStyles(panel, { 'max-width': '620px', position: 'relative' })
  root.appendChild(panel)
  return panel
}
const createTitleParts = (factory: DomElementFactory, parent: DomElement): TitleParts => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S01')
  root.setAttribute('data-mx-ui', 'S01')
  setStyles(root, { 'background-image': 'linear-gradient(180deg, #0E1630 0%, #22335C 55%, #5B4E6E 100%)', 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'min-height': '100%', 'overflow-wrap': 'anywhere', 'overflow-y': 'auto', padding: 'clamp(32px, 12vh, 88px) clamp(24px, 7.5vw, 96px)', position: 'relative' })
  declarePalette(root)
  addTitleHills(factory, root)
  const panel = createTitlePanel(factory, root)
  parent.appendChild(root)
  return { factory, panel, root }
}
const addTitleHeading = (parts: TitleParts): void => {
  const heading = addTitleText(parts, 'app.title', 'h1')
  setStyles(heading, { 'font-family': 'DotGothic16, monospace', 'font-size': 'clamp(40px, 5.6vw, 72px)' })
  addTitleText(parts, 'title.tagline', 'p')
}
const makeTitleButton = (parts: TitleParts, listeners: Array<() => void>): TitleButton => (key, action) => {
  const element = parts.factory.createElement('button')
  inheritUiLanguage(parts.root, element)
  element.setAttribute('type', 'button')
  setStyles(element, { 'background-color': '#2A2F3A', border: '2px solid #0A0B0E', 'box-shadow': 'inset 0 -4px 0 #1A1D24, inset 0 2px 0 #4A5160', color: '#F2EFE6', 'font-family': 'DotGothic16, monospace', 'font-size': '18px', 'min-height': '52px' })
  writeLocalizedTextUsing(textCell(element), (language) => localized(key, language))
  element.addEventListener('click', action)
  listeners.push(() => element.removeEventListener?.('click', action))
  parts.panel.appendChild(element)
  return element
}
const PREVIOUS = -1
const NEXT = 1
const ARROW_STEPS: ReadonlyMap<string, number> = new Map([['ArrowDown', NEXT], ['ArrowUp', PREVIOUS]])

/** Move focus between the usable title buttons, in their reading order, wrapping at both ends. */
const bindArrowKeys = (buttons: ReadonlyArray<DomInteractiveElement>, usable: () => ReadonlyArray<DomInteractiveElement>, listeners: Array<() => void>): void => {
  for (const button of buttons) {
    const listener = (event: Event): void => {
      const step = ARROW_STEPS.get(String(Reflect.get(event, 'key')))
      if (typeof step === 'undefined') { return }
      event.preventDefault()
      const targets = usable()
      targets[(targets.indexOf(button) + step + targets.length) % targets.length]?.focus({ preventScroll: true })
    }
    button.addEventListener('keydown', listener)
    listeners.push(() => button.removeEventListener?.('keydown', listener))
  }
}

const addTitlePrimary = (actions: TitleActions, current: { latest: SavedWorld | null }) => {
  const primary = actions.button('title.newWorld', () => {
    if (current.latest === null || current.latest.access === 'locked') { actions.callbacks.create() } else { actions.callbacks.load(current.latest) }
  })
  primary.setAttribute('data-testid', 'btn-S01-primary')
  setStyles(primary, { 'background-color': '#6CC24A', color: '#0F1115', 'font-size': '26px', 'min-height': '76px', outline: '3px solid #F2A93B', 'outline-offset': '2px', width: 'min(440px, 100%)' })
  const description = actions.factory.createElement('p')
  inheritUiLanguage(actions.root, description)
  actions.panel.appendChild(description)
  const newWorld = actions.button('title.newWorld', actions.callbacks.create)
  return { description, newWorld, newWorldHidden: attributeCell(newWorld, 'hidden'), primary, primaryDisabled: attributeCell(primary, 'disabled') }
}
const addTitleFooter = (actions: TitleActions): ReadonlyArray<DomInteractiveElement> => {
  addTitleText(actions, 'title.keys', 'p')
  const howToPlay = actions.button('title.howToPlay', actions.callbacks.help)
  const languageButton = actions.button('title.language', () => actions.callbacks.language?.(otherLanguage(uiLanguageForElement(actions.root))))
  if (typeof actions.callbacks.language === 'undefined') { languageButton.setAttribute('disabled', '') }
  addTitleText(actions, 'title.audioHint', 'p')
  addTitleText(actions, 'title.storageNote', 'p')
  if (typeof actions.callbacks.language === 'undefined') { return [howToPlay] }
  return [howToPlay, languageButton]
}
const addTitleNavigation = (actions: TitleActions): ReadonlyArray<DomInteractiveElement> => {
  const navigation = actions.factory.createElement('div')
  setStyles(navigation, { display: 'grid', gap: '8px', 'grid-template-columns': 'repeat(3, minmax(0, 1fr))', 'max-width': '440px' })
  actions.panel.appendChild(navigation)
  const row = [
    actions.button('title.worlds', actions.callbacks.worlds),
    actions.button('title.multiplayer', actions.callbacks.multiplayer),
    actions.button('title.settings', actions.callbacks.settings),
  ]
  for (const button of row) { navigation.appendChild(button) }
  return [...row, ...addTitleFooter(actions)]
}

type TitleButtons = Readonly<{ primary: DomInteractiveElement; newWorld: DomInteractiveElement; navigation: ReadonlyArray<DomInteractiveElement> }>
const usableButtons = (current: { latest: SavedWorld | null }, buttons: TitleButtons) => (): ReadonlyArray<DomInteractiveElement> => {
  const state = titleState(current.latest)
  const hasNewWorld = state !== 'firstRun' && state !== 'lockedElsewhere'
  return [buttons.primary, buttons.newWorld, ...buttons.navigation].filter((button) => {
    if (button === buttons.primary) { return current.latest?.access !== 'too-new' }
    return button !== buttons.newWorld || hasNewWorld
  })
}

// Focus moves only when the first usable button changes, so a later render does not take focus back.
const createStartFocus = (usable: () => ReadonlyArray<DomInteractiveElement>): (() => void) => {
  const state: { start: DomInteractiveElement | null } = { start: null }
  return () => {
    const [first = null] = usable()
    if (first === null || first === state.start) { return }
    state.start = first
    first.focus({ preventScroll: true })
  }
}

const bindTitleFocus = (current: { latest: SavedWorld | null }, buttons: TitleButtons, listeners: Array<() => void>): (() => void) => {
  const usable = usableButtons(current, buttons)
  bindArrowKeys([buttons.primary, buttons.newWorld, ...buttons.navigation], usable, listeners)
  return createStartFocus(usable)
}

export const createMainMenuTitleView = (
  factory: DomElementFactory,
  parent: DomElement,
  callbacks: TitleCallbacks,
): MainMenuTitleView => {
  const parts = createTitleParts(factory, parent)
  const { root } = parts
  const listeners: Array<() => void> = []
  const current: { latest: SavedWorld | null } = { latest: null }
  const actions = { ...parts, button: makeTitleButton(parts, listeners), callbacks }
  addTitleHeading(parts)
  const { description, newWorld, newWorldHidden, primary, primaryDisabled } = addTitlePrimary(actions, current)
  const navigation = addTitleNavigation(actions)
  const focusStart = bindTitleFocus(current, { navigation, newWorld, primary }, listeners)
  return {
    destroy: () => { for (const remove of listeners) { remove() }; root.setAttribute('hidden', '') },
    render: (worlds) => {
      const [latest = null] = worlds
      current.latest = latest
      const state = titleState(latest)
      root.setAttribute('data-screen-state', state)
      writeHidden(primaryDisabled, latest?.access === 'too-new')
      writeLocalizedTextUsing(textCell(primary), (language) => {
        if (state === 'firstRun' || state === 'lockedElsewhere') { return localized('title.newWorld', language) }
        if (state === 'returningNeedsRecovery') { return localized('title.continueRecover', language) }
        return localized('title.continue', language)
      })
      writeLocalizedTextUsing(textCell(description), (language) => {
        if (latest === null) { return localized('title.newWorldSub', language) }
        if (latest.access === 'too-new') { return tooNewText(language) }
        if (latest.access === 'locked') {
          return decode(SCREEN_STRINGS['title.lockedElsewhere'][language].replace('{name}', latest.name))
        }
        if (latest.access === 'needs-recovery') { return localized('title.recoverSub', language) }
        return decode(latest.name)
      })
      writeHidden(newWorldHidden, state === 'firstRun' || state === 'lockedElsewhere')
      focusStart()
    },
    root,
  }
}
