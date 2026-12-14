import { type ScreenQuantity, quantity as count, messageText as text } from './screen-text.js'
import type { ScreenStringKey } from '../screens/strings.js'
import type { SettingsTab } from '../domain/ui-overlay.js'
import type { UiMessageText } from '../domain/ui-language.js'

export type SliderId =
  | 'renderDistance'
  | 'fov'
  | 'brightness'
  | 'renderScale'
  | 'volMaster'
  | 'volMusic'
  | 'volSfx'
  | 'volAmbient'
  | 'sensitivity'
  | 'stickSensitivity'
  | 'deadzone'

export type ToggleId =
  | 'adaptive'
  | 'showFps'
  | 'viewBob'
  | 'clouds'
  | 'fullscreen'
  | 'invertY'
  | 'captions'
  | 'reduceMotion'
  | 'reduceFlashing'
  | 'hintsGoals'

/** The value each choice setting can take. */
export type ChoiceValues = {
  readonly quality: 'low' | 'medium' | 'high' | 'custom'
  readonly uiScale: 's' | 'm' | 'l' | 'xl'
  readonly colorblind: 'none' | 'protan' | 'deutan' | 'tritan'
  readonly language: 'ja' | 'en'
  readonly difficulty: 'peaceful' | 'easy' | 'normal' | 'hard'
}
export type ChoiceId = keyof ChoiceValues

export type SliderUnit = 'chunks' | 'degrees' | 'percent'

type Described = { readonly desc?: ScreenStringKey }
export type SliderItem = Described & { readonly kind: 'slider'; readonly id: SliderId; readonly tab: SettingsTab; readonly label: ScreenStringKey; readonly min: ScreenQuantity; readonly max: ScreenQuantity; readonly unit: SliderUnit }
export type ToggleItem = Described & { readonly kind: 'toggle'; readonly id: ToggleId; readonly tab: SettingsTab; readonly label: ScreenStringKey }
export type ChoiceItem<Id extends ChoiceId = ChoiceId> = Described & {
  readonly kind: 'choice'
  readonly id: Id
  readonly tab: SettingsTab
  readonly label: ScreenStringKey
  /** An option is named by a screen string, or by its own name when it is not translated (the languages). */
  readonly options: ReadonlyArray<{ readonly value: ChoiceValues[Id] } & ({ readonly label: ScreenStringKey } | { readonly name: UiMessageText })>
}
export type ActionItem = Described & { readonly kind: 'action'; readonly id: 'onboarding'; readonly tab: SettingsTab; readonly label: ScreenStringKey; readonly button: ScreenStringKey }
export type NoteItem = { readonly kind: 'note'; readonly id: 'autosave'; readonly tab: SettingsTab; readonly label: ScreenStringKey; readonly value: ScreenStringKey }
export type SettingsItem = SliderItem | ToggleItem | ChoiceItem | ActionItem | NoteItem


type Bounds = { readonly max: number; readonly min: number }
const bounds = (raw: Bounds): { readonly max: ScreenQuantity; readonly min: ScreenQuantity } => ({ max: count(raw.max), min: count(raw.min) })
const DISTANCE = bounds({ max: 16, min: 2 })
const FIELD_OF_VIEW = bounds({ max: 110, min: 50 })
const PERCENT = bounds({ max: 100, min: 0 })
const SCALE = bounds({ max: 100, min: 50 })
const SENSITIVITY = bounds({ max: 200, min: 1 })
const DEADZONE = bounds({ max: 30, min: 0 })

export const SETTINGS_TABS: ReadonlyArray<{ readonly tab: SettingsTab; readonly label: ScreenStringKey }> = [
  { label: 'settings.tab.video', tab: 'video' },
  { label: 'settings.tab.audio', tab: 'audio' },
  { label: 'settings.tab.controls', tab: 'controls' },
  { label: 'settings.tab.access', tab: 'a11y' },
  { label: 'settings.tab.language', tab: 'lang' },
  { label: 'settings.tab.game', tab: 'game' },
]

const difficulty: ChoiceItem<'difficulty'> = {
  id: 'difficulty',
  kind: 'choice',
  label: 'settings.difficulty',
  options: [
    { label: 'common.diffPeaceful', value: 'peaceful' },
    { label: 'common.diffEasy', value: 'easy' },
    { label: 'common.diffNormal', value: 'normal' },
    { label: 'common.diffHard', value: 'hard' },
  ],
  tab: 'game',
}
const quality: ChoiceItem<'quality'> = {
  id: 'quality',
  kind: 'choice',
  label: 'settings.quality',
  options: [
    { label: 'settings.quality.low', value: 'low' },
    { label: 'settings.quality.medium', value: 'medium' },
    { label: 'settings.quality.high', value: 'high' },
    { label: 'settings.quality.custom', value: 'custom' },
  ],
  tab: 'video',
}
const uiScale: ChoiceItem<'uiScale'> = {
  id: 'uiScale',
  kind: 'choice',
  label: 'settings.uiScale',
  options: [
    { label: 'settings.uiScale.s', value: 's' },
    { label: 'settings.uiScale.m', value: 'm' },
    { label: 'settings.uiScale.l', value: 'l' },
    { label: 'settings.uiScale.xl', value: 'xl' },
  ],
  tab: 'a11y',
}
const colorblind: ChoiceItem<'colorblind'> = {
  id: 'colorblind',
  kind: 'choice',
  label: 'settings.colorblind',
  options: [
    { label: 'settings.colorblind.none', value: 'none' },
    { label: 'settings.colorblind.protan', value: 'protan' },
    { label: 'settings.colorblind.deutan', value: 'deutan' },
    { label: 'settings.colorblind.tritan', value: 'tritan' },
  ],
  tab: 'a11y',
}
const language: ChoiceItem<'language'> = {
  id: 'language',
  kind: 'choice',
  label: 'settings.tab.language',
  options: [{ name: text('日本語'), value: 'ja' }, { name: text('English'), value: 'en' }],
  tab: 'lang',
}

/** Every control of the specification, in the order each tab lists them. */
export const SETTINGS_ITEMS: ReadonlyArray<SettingsItem> = [
  { id: 'renderDistance', kind: 'slider', label: 'settings.renderDistance', ...DISTANCE, tab: 'video', unit: 'chunks' },
  quality,
  { id: 'fov', kind: 'slider', label: 'settings.fov', ...FIELD_OF_VIEW, tab: 'video', unit: 'degrees' },
  { id: 'brightness', kind: 'slider', label: 'settings.brightness', ...PERCENT, tab: 'video', unit: 'percent' },
  { desc: 'settings.adaptiveDesc', id: 'adaptive', kind: 'toggle', label: 'settings.adaptive', tab: 'video' },
  { id: 'renderScale', kind: 'slider', label: 'settings.renderScale', ...SCALE, tab: 'video', unit: 'percent' },
  { desc: 'settings.showFpsDesc', id: 'showFps', kind: 'toggle', label: 'settings.showFps', tab: 'video' },
  { desc: 'settings.viewBobDesc', id: 'viewBob', kind: 'toggle', label: 'settings.viewBob', tab: 'video' },
  { id: 'clouds', kind: 'toggle', label: 'settings.clouds', tab: 'video' },
  { id: 'fullscreen', kind: 'toggle', label: 'settings.fullscreen', tab: 'video' },
  { id: 'volMaster', kind: 'slider', label: 'settings.volMaster', ...PERCENT, tab: 'audio', unit: 'percent' },
  { id: 'volMusic', kind: 'slider', label: 'settings.volMusic', ...PERCENT, tab: 'audio', unit: 'percent' },
  { id: 'volSfx', kind: 'slider', label: 'settings.volSfx', ...PERCENT, tab: 'audio', unit: 'percent' },
  { id: 'volAmbient', kind: 'slider', label: 'settings.volAmbient', ...PERCENT, tab: 'audio', unit: 'percent' },
  { id: 'sensitivity', kind: 'slider', label: 'settings.sensitivity', ...SENSITIVITY, tab: 'controls', unit: 'percent' },
  { id: 'invertY', kind: 'toggle', label: 'settings.invertY', tab: 'controls' },
  { id: 'stickSensitivity', kind: 'slider', label: 'settings.stickSensitivity', ...SENSITIVITY, tab: 'controls', unit: 'percent' },
  { id: 'deadzone', kind: 'slider', label: 'settings.deadzone', ...DEADZONE, tab: 'controls', unit: 'percent' },
  { id: 'captions', kind: 'toggle', label: 'settings.captions', tab: 'a11y' },
  uiScale,
  colorblind,
  { id: 'reduceMotion', kind: 'toggle', label: 'settings.reduceMotion', tab: 'a11y' },
  { id: 'reduceFlashing', kind: 'toggle', label: 'settings.reduceFlashing', tab: 'a11y' },
  { id: 'hintsGoals', kind: 'toggle', label: 'settings.hintsGoals', tab: 'a11y' },
  language,
  difficulty,
  { id: 'autosave', kind: 'note', label: 'settings.autosave', tab: 'game', value: 'settings.autosaveValue' },
  { button: 'settings.onboardingShow', desc: 'settings.onboardingDesc', id: 'onboarding', kind: 'action', label: 'settings.onboarding', tab: 'game' },
]
