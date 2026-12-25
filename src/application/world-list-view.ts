import { ByteCountSchema, byteSizeText } from '../domain/byte-size.js'
import { type DomElement, type DomElementFactory, type DomInputElement, type DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import type { ScreenIndex, ScreenNumber } from '../screens/values.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { attributeCell, textCell, writeHidden } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { localizedAria, tooNewText } from './main-menu-localization.js'
import type { SavedWorld } from '../domain/main-menu.js'
import { Schema } from 'effect'

export type WorldListItem = SavedWorld & { readonly lastPlayed?: ScreenNumber; readonly description?: UiMessageText; readonly playTime?: UiMessageText }
export type WorldListStorage = { readonly used: ScreenIndex; readonly total: ScreenIndex; readonly worldBytes: ScreenIndex; readonly persistenceGranted: boolean }
export type WorldListView = {
  readonly root: DomElement
  readonly render: (worlds: ReadonlyArray<WorldListItem>, storage?: WorldListStorage) => void
  readonly destroy: () => void
}
type WorldListCallbacks = {
  readonly play: (world: WorldListItem) => void
  readonly remove: (world: WorldListItem) => void
  readonly exportWorld: (world: WorldListItem) => void
  readonly duplicate?: (world: WorldListItem) => void
  readonly rename?: (world: WorldListItem, name: string) => void
  readonly importWorld?: () => void
  readonly create: () => void
  readonly back: () => void
}
type Listener = { readonly element: DomInteractiveElement; readonly type: string; readonly listener: EventListener }
type RowMenu = { readonly more: DomInteractiveElement; readonly root: DomElement; readonly setOpen: (open: boolean) => void }
type ListParts = { readonly menu: { open: RowMenu | null }; readonly factory: DomElementFactory; readonly root: DomElement; readonly panel: DomElement; readonly listeners: Array<Listener> }
type RowActions = { readonly play: (world: WorldListItem) => void; readonly exportWorld: (world: WorldListItem) => void; readonly remove: (world: WorldListItem) => void; readonly rename: (world: WorldListItem) => void; readonly duplicate: (world: WorldListItem) => void; readonly canRename: boolean; readonly canDuplicate: boolean }
const ZERO = 0
const ONE = 1
const PERCENT = 100
const STORAGE_WARNING = 0.9
const KANA_OFFSET = 0x60
const decode = Schema.decodeUnknownSync(UiMessageTextSchema)
const byteCount = Schema.decodeUnknownSync(ByteCountSchema)
const localized = (key: ScreenStringKey, language: UiLanguage) => decode(SCREEN_STRINGS[key][language])
const searchable = (value: string): string => value.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g, (character) => String.fromCharCode(character.charCodeAt(ZERO) + KANA_OFFSET))
const setStyles = (element: DomElement, styles: Readonly<Record<string, string>>): void => {
  for (const [property, value] of Object.entries(styles)) { element.style.setProperty(property, value) }
}
const bind = (parts: ListParts, entry: Listener): void => {
  entry.element.addEventListener(entry.type, entry.listener)
  parts.listeners.push(entry)
}
const closeMenu = (parts: ListParts): void => {
  parts.menu.open?.setOpen(false)
  parts.menu.open = null
}
/** Escape closes an open menu from any control. The host leaves the screen on an Escape nobody prevented. */
const bindMenuEscape = (parts: ListParts, element: DomInteractiveElement): void => {
  bind(parts, { element, listener: (event) => {
    const { open } = parts.menu
    if (open === null || Reflect.get(event, 'key') !== 'Escape') { return }
    event.preventDefault()
    closeMenu(parts)
    open.more.focus()
  }, type: 'keydown' })
}
const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  inheritUiLanguage(parent, root)
  root.setAttribute('data-screen', 'S03')
  root.setAttribute('data-mx-ui', 'S03')
  setStyles(root, { 'background-image': 'linear-gradient(180deg, #0E1630, #22335C 55%, #5B4E6E)', 'box-sizing': 'border-box', color: PALETTE_VAR.screenText, 'font-family': 'Noto Sans JP, sans-serif', height: 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))', 'min-height': '100%', 'overflow-y': 'auto', padding: '32px 16px' })
  declarePalette(root)
  parent.appendChild(root)
  return root
}
const createPanel = (factory: DomElementFactory, root: DomElement): DomElement => {
  const panel = factory.createElement('div')
  setStyles(panel, { 'background-color': 'rgba(18,20,26,.95)', border: '2px solid #0A0B0E', margin: '0 auto', 'max-width': '1000px', padding: '24px' })
  root.appendChild(panel)
  return panel
}
const BUTTON_STYLES = { 'background-color': '#2A2F3A', border: '2px solid #0A0B0E', color: '#F2EFE6', 'min-height': '44px', padding: '0 12px' }
const createButton = (parts: ListParts, options: { readonly container: DomElement; readonly key: ScreenStringKey; readonly action: () => void }): DomInteractiveElement => {
  const element = parts.factory.createElement('button')
  inheritUiLanguage(parts.root, element)
  element.setAttribute('type', 'button')
  setStyles(element, BUTTON_STYLES)
  writeLocalizedTextUsing(textCell(element), (language) => localized(options.key, language))
  bind(parts, { element, listener: options.action, type: 'click' })
  bindMenuEscape(parts, element)
  options.container.appendChild(element)
  return element
}
const attachLabeledInput = (parts: ListParts, options: { readonly container: DomElement; readonly input: DomInputElement; readonly label: (language: UiLanguage) => ReturnType<typeof decode> }): void => {
  const wrapper = parts.factory.createElement('label')
  const labelText = parts.factory.createElement('span')
  inheritUiLanguage(parts.root, labelText)
  writeLocalizedTextUsing(textCell(labelText), options.label)
  wrapper.appendChild(labelText)
  wrapper.appendChild(options.input)
  options.container.appendChild(wrapper)
}
const createSearch = (parts: ListParts): DomInputElement => {
  const search = parts.factory.createElement('input')
  search.setAttribute('type', 'search')
  search.setAttribute('data-testid', 'input-S03-search')
  setStyles(search, { 'min-height': 'var(--ui-hit-min, 44px)' })
  bindMenuEscape(parts, search)
  attachLabeledInput(parts, { container: parts.panel, input: search, label: (language) => localized('worlds.search', language) })
  return search
}
const addListHeading = (parts: ListParts): void => {
  const heading = parts.factory.createElement('h1')
  inheritUiLanguage(parts.root, heading)
  writeLocalizedTextUsing(textCell(heading), (language) => localized('title.worlds', language))
  parts.panel.appendChild(heading)
}
const createListEmpty = (parts: ListParts): DomElement => {
  const empty = parts.factory.createElement('p')
  inheritUiLanguage(parts.root, empty)
  writeLocalizedTextUsing(textCell(empty), (language) => localized('worlds.empty', language))
  parts.panel.appendChild(empty)
  return empty
}
const createListElements = (parts: ListParts) => {
  addListHeading(parts)
  const search = createSearch(parts)
  const list = parts.factory.createElement('div')
  setStyles(list, { 'max-height': 'min(52vh, 420px)', 'overflow-y': 'auto' })
  parts.panel.appendChild(list)
  const empty = createListEmpty(parts)
  return { empty, list, search }
}
const createDialog = (parts: ListParts, options: { readonly role: string; readonly label: ScreenStringKey }): DomElement => {
  const dialog = parts.factory.createElement('div')
  dialog.setAttribute('role', options.role)
  localizedAria(parts, { element: dialog, key: options.label, parent: dialog })
  dialog.setAttribute('hidden', '')
  parts.panel.appendChild(dialog)
  return dialog
}
const createDeleteInput = (parts: ListParts, dialog: DomElement) => {
  const input = parts.factory.createElement('input')
  input.setAttribute('type', 'text')
  input.setAttribute('data-testid', 'input-S03-confirm-name')
  setStyles(input, { 'min-height': 'var(--ui-hit-min, 44px)' })
  attachLabeledInput(parts, { container: dialog, input, label: (language) => localized('worlds.deleteConfirmLabel', language) })
  return input
}
type DialogActions = { readonly confirmDelete: () => void; readonly cancelDelete: () => void; readonly changeDelete: () => void; readonly exportDelete: () => void; readonly confirmRename: () => void; readonly cancelRename: () => void; readonly changeRename: () => void }
let nextDeleteDialogId = ZERO
const labelDeleteDialog = (dialog: DomElement, heading: DomElement): void => {
  nextDeleteDialogId += ONE
  heading.setAttribute('id', `s03-delete-title-${nextDeleteDialogId}`)
  dialog.removeAttribute('aria-label')
  dialog.setAttribute('aria-labelledby', `s03-delete-title-${nextDeleteDialogId}`)
}
const createDeleteDescription = (parts: ListParts, dialog: DomElement) => {
  const heading = parts.factory.createElement('h2')
  const body = parts.factory.createElement('p')
  inheritUiLanguage(parts.root, heading)
  inheritUiLanguage(parts.root, body)
  labelDeleteDialog(dialog, heading)
  dialog.appendChild(heading)
  dialog.appendChild(body)
  return { body: textCell(body), heading: textCell(heading) }
}
const createDeleteDialog = (parts: ListParts, actions: DialogActions) => {
  const dialog = createDialog(parts, { label: 'worlds.deleteDialog', role: 'alertdialog' })
  const description = createDeleteDescription(parts, dialog)
  const input = createDeleteInput(parts, dialog)
  createButton(parts, { action: actions.exportDelete, container: dialog, key: 'worlds.deleteExport' })
  const cancel = createButton(parts, { action: actions.cancelDelete, container: dialog, key: 'common.cancel' })
  const confirm = createButton(parts, { action: actions.confirmDelete, container: dialog, key: 'worlds.deleteConfirm' })
  confirm.setAttribute('data-testid', 'btn-S03-confirm-delete')
  bind(parts, { element: input, listener: actions.changeDelete, type: 'input' })
  return { cancel, confirm, description, dialog, input }
}
const createRenameDialog = (parts: ListParts, actions: DialogActions) => {
  const dialog = createDialog(parts, { label: 'worlds.renameDialog', role: 'dialog' })
  const input = parts.factory.createElement('input')
  input.setAttribute('type', 'text')
  setStyles(input, { 'min-height': 'var(--ui-hit-min, 44px)' })
  localizedAria(parts, { element: input, key: 'worlds.worldName', parent: dialog })
  dialog.appendChild(input)
  const confirm = createButton(parts, { action: actions.confirmRename, container: dialog, key: 'worlds.rename' })
  const cancel = createButton(parts, { action: actions.cancelRename, container: dialog, key: 'common.cancel' })
  bind(parts, { element: input, listener: actions.changeRename, type: 'input' })
  return { cancel, confirm, dialog, input }
}
const addFooterButtons = (parts: ListParts, callbacks: WorldListCallbacks): void => {
  createButton(parts, { action: callbacks.create, container: parts.panel, key: 'title.newWorld' })
  const importButton = createButton(parts, { action: () => callbacks.importWorld?.(), container: parts.panel, key: 'worlds.import' })
  if (typeof callbacks.importWorld === 'undefined') { importButton.setAttribute('disabled', '') }
  createButton(parts, { action: callbacks.back, container: parts.panel, key: 'common.back' })
}
const createStorageMeterRoot = (parts: ListParts): DomElement => {
  const root = parts.factory.createElement('div')
  root.setAttribute('role', 'progressbar')
  root.setAttribute('aria-valuemin', '0')
  root.setAttribute('aria-valuemax', '100')
  root.setAttribute('hidden', '')
  setStyles(root, { 'background-color': '#0C0D11', height: '12px' })
  parts.panel.appendChild(root)
  return root
}
const createStorageMeter = (parts: ListParts) => {
  const root = createStorageMeterRoot(parts)
  const fill = parts.factory.createElement('div')
  setStyles(fill, { 'background-color': '#6CC24A', height: '100%' })
  root.appendChild(fill)
  const hidden = attributeCell(root, 'hidden')
  hidden.previous = ''
  return { fill, hidden, root }
}
const createFooter = (parts: ListParts, callbacks: WorldListCallbacks) => {
  addFooterButtons(parts, callbacks)
  const meter = createStorageMeter(parts)
  const storage = parts.factory.createElement('p')
  const persistence = parts.factory.createElement('p')
  for (const element of [storage, persistence]) { inheritUiLanguage(parts.root, element); parts.panel.appendChild(element) }
  return { meter, persistence: textCell(persistence), storage: textCell(storage) }
}
type RowState = { world: WorldListItem }
const createRowElement = (parts: ListParts, list: DomElement) => {
  const root = parts.factory.createElement('article')
  setStyles(root, { 'background-color': '#1C1F26', border: '2px solid #4A5160', margin: '8px 0', padding: '12px 16px' })
  const name = parts.factory.createElement('h2')
  const description = parts.factory.createElement('p')
  root.appendChild(name)
  root.appendChild(description)
  list.appendChild(root)
  return { description, hidden: attributeCell(root, 'hidden'), name, root }
}
const available = (world: WorldListItem): boolean => world.access !== 'locked' && world.access !== 'too-new'
const createRowPrimary = (parts: ListParts, row: ReturnType<typeof createRowElement>, options: { readonly state: RowState; readonly actions: RowActions }) => {
  const { actions, state } = options
  const play = createButton(parts, { action: () => { if (available(state.world)) { actions.play(state.world) } }, container: row.root, key: 'worlds.play' })
  return play
}
const createMenuGroup = (parts: ListParts): DomElement => {
  const root = parts.factory.createElement('div')
  root.setAttribute('role', 'group')
  root.setAttribute('hidden', '')
  return root
}
const createMenuButton = (parts: ListParts): DomInteractiveElement => {
  const more = parts.factory.createElement('button')
  more.setAttribute('type', 'button')
  more.setAttribute('aria-expanded', 'false')
  more.textContent = '…'
  setStyles(more, { ...BUTTON_STYLES, 'min-width': '44px' })
  return more
}
const createRowMenu = (parts: ListParts, row: ReturnType<typeof createRowElement>): RowMenu => {
  const root = createMenuGroup(parts)
  const more = createMenuButton(parts)
  for (const element of [more, root]) {
    localizedAria(parts, { element, key: 'worlds.more', parent: root })
    row.root.appendChild(element)
  }
  const setOpen = (open: boolean): void => {
    more.setAttribute('aria-expanded', String(open))
    if (open) { root.removeAttribute('hidden') } else { root.setAttribute('hidden', '') }
  }
  return { more, root, setOpen }
}
const addMenuItems = (parts: ListParts, menu: RowMenu, options: { readonly state: RowState; readonly actions: RowActions }): void => {
  const { actions, state } = options
  const addItem = (key: ScreenStringKey, action: (world: WorldListItem) => void): DomInteractiveElement => createButton(parts, { action: () => {
    closeMenu(parts)
    menu.more.focus()
    action(state.world)
  }, container: menu.root, key })
  const rename = addItem('worlds.rename', actions.rename)
  if (!actions.canRename) { rename.setAttribute('disabled', '') }
  const duplicate = addItem('worlds.duplicate', actions.duplicate)
  if (!actions.canDuplicate) { duplicate.setAttribute('disabled', '') }
  addItem('worlds.export', actions.exportWorld)
  addItem('worlds.delete', actions.remove)
}
const bindMenuToggle = (parts: ListParts, menu: RowMenu): void => {
  bind(parts, { element: menu.more, listener: () => {
    const opens = parts.menu.open !== menu
    closeMenu(parts)
    if (!opens) { return }
    menu.setOpen(true)
    parts.menu.open = menu
    // Safari does not focus a button on click, and Escape needs the focus inside.
    menu.more.focus()
  }, type: 'click' })
  bindMenuEscape(parts, menu.more)
}
const createRowOther = (parts: ListParts, row: ReturnType<typeof createRowElement>, options: { readonly state: RowState; readonly actions: RowActions }): void => {
  const menu = createRowMenu(parts, row)
  addMenuItems(parts, menu, options)
  bindMenuToggle(parts, menu)
}
const createRow = (parts: ListParts, list: DomElement, options: { readonly world: WorldListItem; readonly actions: RowActions }) => {
  const row = createRowElement(parts, list)
  const state: RowState = { world: options.world }
  const play = createRowPrimary(parts, row, { actions: options.actions, state })
  createRowOther(parts, row, { actions: options.actions, state })
  inheritUiLanguage(parts.root, row.description)
  return { ...row, descriptionText: textCell(row.description), play, state }
}
type WorldRow = ReturnType<typeof createRow>
const playKey = (world: WorldListItem): ScreenStringKey => {
  if (world.access === 'needs-recovery') { return 'worlds.recoverPlay' }
  if (world.access === 'upgrade') { return 'worlds.convertPlay' }
  return 'worlds.play'
}
const accessText = (world: WorldListItem, language: UiLanguage): string => {
  if (world.access === 'needs-recovery') { return localized('worlds.needsRecoveryDesc', language) }
  if (world.access === 'locked') { return localized('worlds.inUse', language) }
  if (world.access === 'upgrade') { return localized('worlds.old', language) }
  if (world.access === 'too-new') { return tooNewText(language) }
  return ''
}
const updateRowAvailability = (row: WorldRow, world: WorldListItem): void => {
  if (available(world)) { row.play.removeAttribute('disabled') } else { row.play.setAttribute('disabled', '') }
}
const updateRow = (row: WorldRow, world: WorldListItem, search: string): boolean => {
  row.state.world = world
  writeLocalizedTextUsing(textCell(row.play), (language) => localized(playKey(world), language))
  row.name.textContent = world.name
  writeLocalizedTextUsing(row.descriptionText, (language) => decode([world.description ?? '', accessText(world, language)].filter(Boolean).join(' · ')))
  row.root.setAttribute('data-world-access', world.access ?? 'ready')
  updateRowAvailability(row, world)
  const matches = searchable(world.name).includes(searchable(search))
  writeHidden(row.hidden, !matches)
  return matches
}
const storageDescription = (storage: WorldListStorage | undefined, language: UiLanguage) => {
  if (typeof storage === 'undefined') { return decode('') }
  let percent = ZERO
  if (storage.total > ZERO) { percent = Math.round(storage.used / storage.total * PERCENT) }
  const origin = SCREEN_STRINGS['worlds.storageOrigin'][language].replace('{used}', byteSizeText(byteCount(storage.used))).replace('{total}', byteSizeText(byteCount(storage.total))).replace('{pct}', String(percent))
  const own = SCREEN_STRINGS['worlds.storageMine'][language].replace('{mine}', byteSizeText(byteCount(storage.worldBytes)))
  return decode(`${origin} · ${own}`)
}
const storagePercent = (storage: WorldListStorage): number => {
  if (storage.total > ZERO) { return Math.round(Math.max(ZERO, Math.min(PERCENT, storage.used / storage.total * PERCENT))) }
  return ZERO
}
const updateStorageMeter = (meter: ReturnType<typeof createStorageMeter>, storage: WorldListStorage | undefined): void => {
  writeHidden(meter.hidden, typeof storage === 'undefined')
  if (typeof storage === 'undefined') { return }
  const percent = storagePercent(storage)
  meter.root.setAttribute('aria-valuenow', String(percent))
  meter.root.setAttribute('aria-label', `${percent}%`)
  meter.fill.style.setProperty('width', `${percent}%`)
  if (percent >= STORAGE_WARNING * PERCENT) { meter.fill.style.setProperty('background-color', '#F2A93B') } else { meter.fill.style.setProperty('background-color', '#6CC24A') }
}
const updateStorage = (footer: ReturnType<typeof createFooter>, storage: WorldListStorage | undefined): void => {
  writeLocalizedTextUsing(footer.storage, (language) => storageDescription(storage, language))
  if (typeof storage !== 'undefined' && storage.total > ZERO && storage.used / storage.total >= STORAGE_WARNING) { footer.storage.element.style.setProperty('color', '#F2A93B') } else { footer.storage.element.style.setProperty('color', '#C9CDD4') }
  updateStorageMeter(footer.meter, storage)
  writeLocalizedTextUsing(footer.persistence, (language) => {
    if (typeof storage !== 'undefined' && !storage.persistenceGranted) { return localized('worlds.persistDenied', language) }
    return decode('')
  })
}

class WorldListController implements WorldListView {
  readonly root: DomElement
  private readonly parts: ListParts
  private readonly elements: ReturnType<typeof createListElements>
  private readonly deleteDialog: ReturnType<typeof createDeleteDialog>
  private readonly renameDialog: ReturnType<typeof createRenameDialog>
  private readonly footer: ReturnType<typeof createFooter>
  private readonly callbacks: WorldListCallbacks
  private readonly rows = new Map<WorldListItem['sessionId'], WorldRow>()
  private worlds: ReadonlyArray<WorldListItem> = []
  private order: ReadonlyArray<WorldListItem['sessionId']> = []
  private deleting: WorldListItem | null = null
  private renaming: WorldListItem | null = null

  constructor(factory: DomElementFactory, parent: DomElement, callbacks: WorldListCallbacks) {
    this.callbacks = callbacks
    this.root = createRoot(factory, parent)
    this.parts = { factory, listeners: [], menu: { open: null }, panel: createPanel(factory, this.root), root: this.root }
    this.elements = createListElements(this.parts)
    const actions = this.dialogActions()
    this.deleteDialog = createDeleteDialog(this.parts, actions)
    this.renameDialog = createRenameDialog(this.parts, actions)
    this.footer = createFooter(this.parts, callbacks)
    bind(this.parts, { element: this.elements.search, listener: () => { closeMenu(this.parts); this.update() }, type: 'input' })
  }
  private dialogActions(): DialogActions {
    return {
      cancelDelete: () => this.cancelDelete(), cancelRename: () => this.cancelRename(), changeDelete: () => this.changeDelete(),
      changeRename: () => this.changeRename(), confirmDelete: () => this.confirmDelete(), confirmRename: () => this.confirmRename(),
      exportDelete: () => this.exportDelete(),
    }
  }
  private cancelDelete(): void { this.deleting = null; this.deleteDialog.dialog.setAttribute('hidden', '') }
  private cancelRename(): void { this.renaming = null; this.renameDialog.dialog.setAttribute('hidden', '') }
  private changeDelete(): void {
    if (this.deleting !== null && this.deleteDialog.input.value === this.deleting.name) { this.deleteDialog.confirm.removeAttribute('disabled') } else { this.deleteDialog.confirm.setAttribute('disabled', '') }
  }
  private changeRename(): void {
    if (this.renameDialog.input.value.trim() === '') { this.renameDialog.confirm.setAttribute('disabled', '') } else { this.renameDialog.confirm.removeAttribute('disabled') }
  }
  private confirmDelete(): void {
    if (this.deleting === null || this.deleteDialog.input.value !== this.deleting.name) { return }
    this.callbacks.remove(this.deleting)
    this.cancelDelete()
  }
  private confirmRename(): void {
    if (this.renaming === null || this.renameDialog.input.value.trim() === '') { return }
    this.callbacks.rename?.(this.renaming, this.renameDialog.input.value.trim())
    this.cancelRename()
  }
  private exportDelete(): void {
    if (this.deleting !== null) { this.callbacks.exportWorld(this.deleting) }
  }
  private openDelete(world: WorldListItem): void {
    this.deleting = world
    this.deleteDialog.input.value = ''
    writeLocalizedTextUsing(this.deleteDialog.description.heading, (language) => decode(SCREEN_STRINGS['worlds.deleteTitle'][language].replace('{name}', world.name)))
    writeLocalizedTextUsing(this.deleteDialog.description.body, (language) => decode(SCREEN_STRINGS['worlds.deleteBody'][language].replace('{playTime}', world.playTime ?? world.name)))
    this.changeDelete()
    this.deleteDialog.dialog.removeAttribute('hidden')
    this.deleteDialog.cancel.focus()
  }
  private openRename(world: WorldListItem): void {
    this.renaming = world
    this.renameDialog.input.value = world.name
    this.changeRename()
    this.renameDialog.dialog.removeAttribute('hidden')
    this.renameDialog.cancel.focus()
  }
  private rowActions(): RowActions {
    return {
      canDuplicate: typeof this.callbacks.duplicate !== 'undefined', canRename: typeof this.callbacks.rename !== 'undefined',
      duplicate: (world) => this.callbacks.duplicate?.(world), exportWorld: (world) => this.callbacks.exportWorld(world),
      play: (world) => this.callbacks.play(world), remove: (world) => this.openDelete(world), rename: (world) => this.openRename(world),
    }
  }
  private getRow(world: WorldListItem): WorldRow {
    const existing = this.rows.get(world.sessionId)
    if (typeof existing !== 'undefined') { return existing }
    const row = createRow(this.parts, this.elements.list, { actions: this.rowActions(), world })
    this.rows.set(world.sessionId, row)
    return row
  }
  private hideMissing(ids: ReadonlySet<WorldListItem['sessionId']>): void {
    for (const [id, row] of this.rows) { if (!ids.has(id)) { writeHidden(row.hidden, true) } }
  }
  private updateWorld(world: WorldListItem, isMoved: boolean): boolean {
    const row = this.getRow(world)
    if (isMoved) { this.elements.list.appendChild(row.root) }
    return updateRow(row, world, this.elements.search.value)
  }
  private updateWorlds(sorted: ReadonlyArray<WorldListItem>, ids: ReadonlySet<WorldListItem['sessionId']>): number {
    // Moving a row drops the focus from it, so only the rows from the first change on move.
    // Hidden rows of missing worlds stay before the listed ones.
    let isMoved = this.order.some((id) => !ids.has(id))
    let matches = ZERO
    for (const [index, world] of sorted.entries()) {
      isMoved ||= this.order[index] !== world.sessionId
      if (this.updateWorld(world, isMoved)) { matches += ONE }
    }
    this.order = [...ids]
    return matches
  }
  private update(): void {
    const sorted = [...this.worlds].sort((left, right) => (right.lastPlayed ?? ZERO) - (left.lastPlayed ?? ZERO))
    const ids = new Set(sorted.map((world) => world.sessionId))
    this.hideMissing(ids)
    const matches = this.updateWorlds(sorted, ids)
    if (matches === ZERO) { this.elements.empty.removeAttribute('hidden') } else { this.elements.empty.setAttribute('hidden', '') }
  }
  readonly render = (worlds: ReadonlyArray<WorldListItem>, storage?: WorldListStorage): void => {
    this.worlds = worlds
    this.update()
    updateStorage(this.footer, storage)
  }
  readonly destroy = (): void => {
    for (const entry of this.parts.listeners) { entry.element.removeEventListener?.(entry.type, entry.listener) }
    this.root.setAttribute('hidden', '')
  }
}

export const createWorldListView = (factory: DomElementFactory, parent: DomElement, callbacks: WorldListCallbacks): WorldListView =>
  new WorldListController(factory, parent, callbacks)
