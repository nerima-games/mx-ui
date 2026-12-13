import { type CreateWorldRequest, type GameDifficulty, type GameMode, parseWorldSeed } from '../domain/main-menu.js'
import { type DomElement, type DomElementFactory, type DomInputElement, type DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { Result, Schema } from 'effect'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import { WorldNameTextSchema, WorldTypeIdSchema } from '../domain/ui3-brand-schemas.js'
import { inheritUiLanguage, setLocalizedText, uiLanguageForElement, writeLocalizedTextUsing } from './ui-localization.js'
import { UiMessageTextSchema } from '../domain/ui-language.js'
import { textCell } from './dom-write.js'

const FIRST_SUFFIX = 1
const MAX_NAME_LENGTH = 32
const EMPTY_LENGTH = 0
const decode = Schema.decodeUnknownSync(UiMessageTextSchema)
let nextCreateId = 0

export type BonusChestControl = {
  readonly root: DomInteractiveElement
  readonly enabled: () => boolean
  readonly destroy: () => void
}
export type CreateWorldView = { readonly root: DomElement; readonly destroy: () => void }
type CreateOptions = { readonly existingNames: ReadonlyArray<string>; readonly onCreateWorld: (request: CreateWorldRequest) => void; readonly onBack: () => void }
type Listener = { readonly element: DomInteractiveElement; readonly type: string; readonly listener: EventListener }
type CreateParts = { readonly factory: DomElementFactory; readonly root: DomElement; readonly panel: DomElement; readonly listeners: Array<Listener> }
type RadioItem<Value extends string> = { readonly element: DomInteractiveElement; readonly value: Value }
type RadioHandlers = { readonly mode: (value: GameMode) => void; readonly difficulty: (value: GameDifficulty) => void; readonly worldType: (value: string) => void }

const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
const localized = (root: DomElement, element: DomElement, key: ScreenStringKey): void => {
  inheritUiLanguage(root, element)
  writeLocalizedTextUsing(textCell(element), (language) => decode(SCREEN_STRINGS[key][language]))
}
const bind = (parts: CreateParts, entry: Listener): void => {
  entry.element.addEventListener(entry.type, entry.listener)
  parts.listeners.push(entry)
}
const createBonusButton = (factory: DomElementFactory, parent: DomElement): DomInteractiveElement => {
  const root = factory.createElement('button')
  inheritUiLanguage(parent, root)
  root.setAttribute('type', 'button')
  root.setAttribute('role', 'switch')
  root.setAttribute('aria-checked', 'false')
  root.setAttribute('data-mx-ui', 'menu-bonus-chest')
  setStyles(root, { 'background-color': PALETTE_VAR.surfaceRaised, color: PALETTE_VAR.ink })
  writeLocalizedTextUsing(textCell(root), (language) => decode(SCREEN_STRINGS['create.bonusChest'][language]))
  parent.appendChild(root)
  return root
}
export const createBonusChestControl = (factory: DomElementFactory, parent: DomElement): BonusChestControl => {
  const root = createBonusButton(factory, parent)
  let checked = false
  const toggle = (): void => { checked = !checked; root.setAttribute('aria-checked', String(checked)) }
  root.addEventListener('click', toggle)
  return { destroy: () => root.removeEventListener?.('click', toggle), enabled: () => checked, root }
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S02')
  root.setAttribute('data-mx-ui', 'S02')
  setStyles(root, { 'background-image': 'linear-gradient(180deg, #0E1630 0%, #22335C 55%, #5B4E6E 100%)', 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'min-height': '100%', 'overflow-wrap': 'anywhere', 'overflow-y': 'auto', padding: '32px 16px' })
  declarePalette(root)
  parent.appendChild(root)
  return root
}
const createPanel = (factory: DomElementFactory, root: DomElement): DomElement => {
  const panel = factory.createElement('div')
  setStyles(panel, { 'background-color': 'rgba(18,20,26,.94)', border: '2px solid #0A0B0E', 'box-shadow': 'inset 0 0 0 2px #3A404D', 'box-sizing': 'border-box', margin: '0 auto', 'max-width': '760px', padding: '28px 36px' })
  root.appendChild(panel)
  return panel
}
const createButton = (parts: CreateParts, options: { readonly container: DomElement; readonly key: ScreenStringKey; readonly listener: EventListener }): DomInteractiveElement => {
  const element = parts.factory.createElement('button')
  element.setAttribute('type', 'button')
  setStyles(element, { 'background-color': '#2A2F3A', border: '2px solid #0A0B0E', color: '#F2EFE6', 'font-family': 'DotGothic16, monospace', 'font-size': '18px', 'min-height': '48px' })
  const buttonText = parts.factory.createElement('span')
  localized(parts.root, buttonText, options.key)
  element.appendChild(buttonText)
  bind(parts, { element, listener: options.listener, type: 'click' })
  options.container.appendChild(element)
  return element
}
const uniqueName = (base: string, names: ReadonlyArray<string>): string => {
  let suffix = FIRST_SUFFIX
  let candidate = base
  while (names.includes(candidate)) { suffix += FIRST_SUFFIX; candidate = `${base} (${suffix})` }
  return candidate
}
const attachInputLabel = (parts: CreateParts, options: { readonly container: DomElement; readonly input: DomInputElement; readonly key: ScreenStringKey }): void => {
  const label = parts.factory.createElement('label')
  const labelText = parts.factory.createElement('span')
  localized(parts.root, labelText, options.key)
  label.appendChild(labelText)
  label.appendChild(options.input)
  options.container.appendChild(label)
}
const createNameField = (parts: CreateParts, options: CreateOptions): DomInputElement => {
  const name = parts.factory.createElement('input')
  name.setAttribute('type', 'text')
  setStyles(name, { 'background-color': '#0C0D11', border: '2px solid #4A5160', 'box-sizing': 'border-box', color: '#F2EFE6', height: '48px', width: '100%' })
  name.setAttribute('data-testid', 'input-S02-name')
  name.value = uniqueName(SCREEN_STRINGS['create.nameDefault'][uiLanguageForElement(parts.root)], options.existingNames)
  attachInputLabel(parts, { container: parts.panel, input: name, key: 'create.name' })
  return name
}
const addHeading = (parts: CreateParts, key: ScreenStringKey, tag: string): DomElement => {
  const element = parts.factory.createElement(tag)
  localized(parts.root, element, key)
  parts.panel.appendChild(element)
  return element
}
const addRadioGroup = (parts: CreateParts, columns: string): DomElement => {
  const group = parts.factory.createElement('div')
  group.setAttribute('role', 'radiogroup')
  setStyles(group, { display: 'grid', gap: '12px', 'grid-template-columns': columns })
  parts.panel.appendChild(group)
  return group
}
const modeDescription = (value: GameMode): ScreenStringKey => {
  if (value === 'survival') { return 'create.mode.survivalDesc' }
  return 'create.mode.creativeDesc'
}
const createModeItem = (parts: CreateParts, group: DomElement, options: { readonly value: GameMode; readonly choose: (value: GameMode) => void }): RadioItem<GameMode> => {
  const element = createButton(parts, { container: group, key: `create.mode.${options.value}`, listener: () => options.choose(options.value) })
  element.setAttribute('role', 'radio')
  setStyles(element, { 'align-items': 'flex-start', display: 'flex', 'flex-direction': 'column', 'justify-content': 'center', 'min-height': '86px', padding: '10px 14px' })
  const description = parts.factory.createElement('span')
  setStyles(description, { 'font-family': 'Noto Sans JP, sans-serif', 'font-size': '13px' })
  localized(parts.root, description, modeDescription(options.value))
  element.appendChild(description)
  return { element, value: options.value }
}
const createModes = (parts: CreateParts, choose: RadioHandlers['mode']) => {
  addHeading(parts, 'create.mode', 'p')
  const group = addRadioGroup(parts, 'repeat(2, minmax(0, 1fr))')
  return (['survival', 'creative'] as const).map((value) => createModeItem(parts, group, { choose, value }))
}
const createDifficultyItem = (parts: CreateParts, group: DomElement, options: { readonly value: GameDifficulty; readonly choose: (value: GameDifficulty) => void }): RadioItem<GameDifficulty> => {
  const element = parts.factory.createElement('button')
  element.setAttribute('type', 'button')
  element.setAttribute('role', 'radio')
  setStyles(element, { border: '2px solid #0A0B0E', 'min-height': 'var(--ui-hit-min, 44px)' })
  inheritUiLanguage(parts.root, element)
  setLocalizedText(element, `settings.choice.difficulty.${options.value}`)
  bind(parts, { element, listener: () => options.choose(options.value), type: 'click' })
  group.appendChild(element)
  return { element, value: options.value }
}
const createDifficulties = (parts: CreateParts, choose: RadioHandlers['difficulty']) => {
  addHeading(parts, 'create.difficulty', 'p')
  const group = addRadioGroup(parts, 'repeat(auto-fit, minmax(var(--ui-hit-min, 44px), 1fr))')
  const buttons = (['peaceful', 'easy', 'normal', 'hard'] as const).map((value) => createDifficultyItem(parts, group, { choose, value }))
  const description = parts.factory.createElement('p')
  inheritUiLanguage(parts.root, description)
  parts.panel.appendChild(description)
  return { buttons, description: textCell(description) }
}
const worldTypeKey = (value: string): ScreenStringKey => {
  if (value === 'standard') { return 'create.worldType.default' }
  return 'create.worldType.flat'
}
const createTypeItem = (parts: CreateParts, group: DomElement, options: { readonly value: string; readonly choose: (value: string) => void }): RadioItem<string> => {
  const element = createButton(parts, { container: group, key: worldTypeKey(options.value), listener: () => options.choose(options.value) })
  element.setAttribute('role', 'radio')
  return { element, value: options.value }
}
const createSeed = (parts: CreateParts, advanced: DomElement) => {
  const seed = parts.factory.createElement('input')
  seed.setAttribute('data-testid', 'input-S02-seed')
  setStyles(seed, { 'box-sizing': 'border-box', 'min-height': 'var(--ui-hit-min, 44px)', width: '100%' })
  attachInputLabel(parts, { container: advanced, input: seed, key: 'create.seed' })
  const error = parts.factory.createElement('p')
  inheritUiLanguage(parts.root, error)
  setLocalizedText(error, 'menu.seed.invalid')
  error.setAttribute('hidden', '')
  advanced.appendChild(error)
  return { error, seed }
}
const createWorldTypes = (parts: CreateParts, advanced: DomElement, choose: RadioHandlers['worldType']) => {
  const group = parts.factory.createElement('div')
  advanced.appendChild(group)
  return (['standard', 'flat'] as const).map((value) => createTypeItem(parts, group, { choose, value }))
}
const createAdvancedSummary = (parts: CreateParts): DomElement => {
  const summary = parts.factory.createElement('summary')
  setStyles(summary, { 'min-height': 'var(--ui-hit-min, 44px)' })
  localized(parts.root, summary, 'create.advanced')
  return summary
}
const createAdvanced = (parts: CreateParts, choose: RadioHandlers['worldType']) => {
  const advanced = parts.factory.createElement('details')
  advanced.appendChild(createAdvancedSummary(parts))
  const { error, seed } = createSeed(parts, advanced)
  const types = createWorldTypes(parts, advanced, choose)
  const bonus = createBonusChestControl(parts.factory, advanced)
  setStyles(bonus.root, { 'min-height': 'var(--ui-hit-min, 44px)', 'min-width': 'var(--ui-hit-min, 44px)' })
  parts.panel.appendChild(advanced)
  return { bonus, error, seed, types }
}
const createReason = (parts: CreateParts) => {
  const reason = parts.factory.createElement('p')
  inheritUiLanguage(parts.root, reason)
  nextCreateId += FIRST_SUFFIX
  const id = `s02-name-reason-${nextCreateId}`
  reason.setAttribute('id', id)
  parts.panel.appendChild(reason)
  return { id, text: textCell(reason) }
}
const createFormActions = (parts: CreateParts, options: { readonly reasonId: string; readonly submit: () => void; readonly back: () => void }) => {
  const submit = createButton(parts, { container: parts.panel, key: 'create.submit', listener: options.submit })
  submit.setAttribute('data-testid', 'btn-S02-create')
  setStyles(submit, { 'background-color': '#6CC24A', bottom: '0', color: '#0F1115', 'min-height': '60px', position: 'sticky', width: '70%' })
  submit.setAttribute('aria-describedby', options.reasonId)
  createButton(parts, { container: parts.panel, key: 'create.cancel', listener: options.back })
  return submit
}
const createForm = (parts: CreateParts, options: CreateOptions, handlers: RadioHandlers & { readonly submit: () => void }) => {
  const heading = addHeading(parts, 'create.title', 'h1')
  setStyles(heading, { 'font-family': 'DotGothic16, monospace', 'font-size': '32px' })
  const name = createNameField(parts, options)
  const modes = createModes(parts, handlers.mode)
  const difficulties = createDifficulties(parts, handlers.difficulty)
  const advanced = createAdvanced(parts, handlers.worldType)
  const reason = createReason(parts)
  const submit = createFormActions(parts, { back: options.onBack, reasonId: reason.id, submit: handlers.submit })
  return { advanced, difficulties, modes, name, reason, submit }
}

const selectBorder = (element: DomElement, selected: boolean): void => {
  element.setAttribute('aria-checked', String(selected))
  if (selected) { element.style.setProperty('border-color', '#6CC24A') } else { element.style.setProperty('border-color', '#4A5160') }
}
const selectDifficulty = (element: DomElement, selected: boolean): void => {
  element.setAttribute('aria-checked', String(selected))
  if (selected) { setStyles(element, { 'background-color': '#6CC24A', color: '#0F1115' }) } else { setStyles(element, { 'background-color': '#2A2F3A', color: '#F2EFE6' }) }
}
const nameLength = (name: string): number => [...new Intl.Segmenter('und', { granularity: 'grapheme' }).segment(name.trim())].length

class CreateWorldController implements CreateWorldView {
  readonly root: DomElement
  private readonly parts: CreateParts
  private readonly form: ReturnType<typeof createForm>
  private readonly options: CreateOptions
  private mode: GameMode = 'survival'
  private difficulty: GameDifficulty = 'normal'
  private worldType = 'standard'
  private submitted = false

  constructor(factory: DomElementFactory, parent: DomElement, options: CreateOptions) {
    this.options = options
    this.root = createRoot(factory, parent)
    this.parts = { factory, listeners: [], panel: createPanel(factory, this.root), root: this.root }
    this.form = createForm(this.parts, options, {
      difficulty: (value) => { this.difficulty = value; this.refresh() },
      mode: (value) => { this.mode = value; this.refresh() },
      submit: () => this.submit(),
      worldType: (value) => { this.worldType = value; this.refresh() },
    })
    this.bindInputs()
    this.refresh()
  }
  private validName(): boolean {
    const length = nameLength(this.form.name.value)
    return length > EMPTY_LENGTH && length <= MAX_NAME_LENGTH
  }
  private showSeedError(): void {
    this.form.advanced.seed.setAttribute('aria-invalid', 'true')
    this.form.advanced.error.removeAttribute('hidden')
  }
  private createRequest(seed: CreateWorldRequest['seed']): CreateWorldRequest {
    return {
      difficulty: this.difficulty, mode: this.mode, name: Schema.decodeUnknownSync(WorldNameTextSchema)(this.form.name.value.trim()),
      seed, worldType: Schema.decodeUnknownSync(WorldTypeIdSchema)(this.worldType),
    }
  }
  private sendRequest(request: CreateWorldRequest): void {
    if (this.form.advanced.bonus.enabled()) { this.options.onCreateWorld({ ...request, bonusChest: true }); return }
    this.options.onCreateWorld(request)
  }
  private submit(): void {
    if (this.submitted || !this.validName()) { return }
    const parsed = parseWorldSeed(this.form.advanced.seed.value)
    if (Result.isFailure(parsed)) { this.showSeedError(); return }
    this.submitted = true
    this.refresh()
    this.sendRequest(this.createRequest(parsed.success))
  }
  private refreshChoices(): void {
    for (const item of this.form.modes) { selectBorder(item.element, item.value === this.mode) }
    for (const item of this.form.difficulties.buttons) { selectDifficulty(item.element, item.value === this.difficulty) }
    for (const item of this.form.advanced.types) { selectBorder(item.element, item.value === this.worldType) }
  }
  private refreshDifficulty(): void {
    writeLocalizedTextUsing(this.form.difficulties.description, (language) => {
      let key: ScreenStringKey = `create.diff.${this.difficulty}`
      if (this.mode === 'creative') { key = 'create.diff.creativeNote' }
      const value = SCREEN_STRINGS[key][language].replaceAll('{hardMul}', '1.5').replaceAll('{firstNightMin}', '9').replaceAll('{warnSecs}', '30')
      return decode(value)
    })
  }
  private refreshName(): void {
    let key: ScreenStringKey = 'create.nameEmpty'
    if (nameLength(this.form.name.value) > MAX_NAME_LENGTH) { key = 'create.nameTooLong' }
    writeLocalizedTextUsing(this.form.reason.text, (language) => {
      if (this.validName()) { return decode('') }
      return decode(SCREEN_STRINGS[key][language])
    })
    if (!this.validName() || this.submitted) { this.form.submit.setAttribute('disabled', '') } else { this.form.submit.removeAttribute('disabled') }
  }
  private refresh(): void { this.refreshChoices(); this.refreshDifficulty(); this.refreshName() }
  private bindInputs(): void {
    const nameChanged: EventListener = () => this.refresh()
    const seedChanged: EventListener = () => { this.form.advanced.seed.removeAttribute('aria-invalid'); this.form.advanced.error.setAttribute('hidden', '') }
    const submitOnEnter: EventListener = (event) => { if (Reflect.get(event, 'key') === 'Enter') { event.preventDefault(); this.submit() } }
    bind(this.parts, { element: this.form.name, listener: nameChanged, type: 'input' })
    bind(this.parts, { element: this.form.advanced.seed, listener: seedChanged, type: 'input' })
    bind(this.parts, { element: this.form.name, listener: submitOnEnter, type: 'keydown' })
    bind(this.parts, { element: this.form.advanced.seed, listener: submitOnEnter, type: 'keydown' })
  }
  readonly destroy = (): void => {
    for (const entry of this.parts.listeners) { entry.element.removeEventListener?.(entry.type, entry.listener) }
    this.form.advanced.bonus.destroy()
    this.root.setAttribute('hidden', '')
  }
}

export const createCreateWorldView = (factory: DomElementFactory, parent: DomElement, options: CreateOptions): CreateWorldView =>
  new CreateWorldController(factory, parent, options)
