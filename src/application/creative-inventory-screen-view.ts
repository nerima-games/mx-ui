import { CREATIVE_SCREEN_TABS, type CreativeHotbarIndex, CreativeHotbarIndexSchema, type CreativeInventoryScreenModel, type CreativeScreenTab, creativeInventoryScreenModel } from '../domain/creative-inventory-screen-model.js'
import { type CreativeInventoryViewOptions, createCreativeInventoryView } from './creative-inventory-view.js'
import { CreativeSearchQuerySchema, type CreativeTakeItemOperation } from '../domain/creative-inventory-view-model.js'
import type { DomElement, DomElementFactory, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type SlotButtonView, type SlotElement, createSlotElement, setSlotButtonView, updateSlotElement } from './slot-element.js'
import { type SlotView, slotView } from '../domain/hud-view-model.js'
import { attributeCell, textCell } from './dom-write.js'
import { clearLocalizedAttribute, inheritUiLanguage, uiLanguageForElement, writeLocalizedTextUsing } from './ui-localization.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { Schema } from 'effect'
import { UiMessageTextSchema } from '../domain/ui-language.js'
import { addWorkScreenStyle } from './inventory-screen-style.js'
import { itemDisplayNameValue } from './item-display-name.js'

export type CreativeInventoryDragSource =
  | Readonly<{ kind: 'catalog'; operation: CreativeTakeItemOperation }>
  | Readonly<{ index: CreativeHotbarIndex; kind: 'hotbar' }>

export type CreativeInventoryScreenActions = Readonly<{
  onTake?: (operation: CreativeTakeItemOperation) => void
  onTakeStack?: (operation: CreativeTakeItemOperation) => void
  onHotbarActivate?: (index: CreativeHotbarIndex) => void
  onDiscard?: (source: CreativeInventoryDragSource | null) => void
  onDropToHotbar?: (source: CreativeInventoryDragSource, index: CreativeHotbarIndex) => void
  onTabChange?: (tab: CreativeScreenTab) => void
}>

export type CreativeInventoryScreenView = Readonly<{
  root: DomElement
  render: (model: CreativeInventoryScreenModel) => void
}>

type ScreenState = {
  readonly actions: CreativeInventoryScreenActions | undefined
  readonly options: CreativeInventoryViewOptions | undefined
  current: CreativeInventoryScreenModel
  dragged: CreativeInventoryDragSource | null
  render: (model: CreativeInventoryScreenModel) => void
}

type ScreenContext = Readonly<{
  factory: DomElementFactory
  root: DomElement
  state: ScreenState
}>

type TabButton = Readonly<{ button: DomInteractiveElement; tab: CreativeScreenTab }>

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const HOTBAR_COUNT = 9
const DISPLAY_OFFSET = 1
const NO_SELECTION = -1
const EMPTY_SLOT: { readonly value?: never } = {}

const styleRoot = (root: DomElement): void => {
  root.style.setProperty('background-color', PALETTE_VAR.surface)
  root.style.setProperty('color', PALETTE_VAR.ink)
  root.style.setProperty('width', 'min(928px, 100%)')
  root.style.setProperty('box-sizing', 'border-box')
  root.style.setProperty('max-height', 'calc(100dvh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow-y', 'auto')
  root.style.setProperty('padding', '20px 24px')
}
const identifyRoot = (root: DomElement): void => {
  root.setAttribute('data-screen', 'S27')
  root.setAttribute('data-screen-state', 'default')
  root.setAttribute('data-mx-ui', 'creative-inventory-screen')
  root.setAttribute('role', 'dialog')
}

const addResponsiveStyle = (factory: DomElementFactory, root: DomElement): void => {
  const style = factory.createElement('style')
  style.textContent = '@media (max-width: 600px) { [data-mx-ui="creative-inventory-screen"] { padding: 8px; } [data-mx-ui="creative-screen-tabs"] { display: grid !important; grid-template-columns: repeat(4, minmax(0, 1fr)); width: 100%; gap: 2px !important; } [data-mx-ui="creative-screen-tab"] { min-width: 0; } }'
  root.appendChild(style)
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  identifyRoot(root)
  declarePalette(root)
  styleRoot(root)
  addWorkScreenStyle(factory, root, 'S27')
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  addResponsiveStyle(factory, root)
  return root
}


const nextModel = (state: ScreenState, tab: CreativeScreenTab, query = state.current.catalog.query): CreativeInventoryScreenModel => {
  const next = creativeInventoryScreenModel(query, tab, state.options?.displayNameResolver)
  if (typeof state.current.hotbar !== 'undefined') {
    return { ...next, hotbar: state.current.hotbar }
  }
  return next
}

const configureTab = (button: DomInteractiveElement, tab: CreativeScreenTab, index: number): void => {
  button.setAttribute('type', 'button')
  button.setAttribute('data-mx-ui', 'creative-screen-tab')
  button.setAttribute('role', 'tab')
  button.setAttribute('data-creative-tab', tab)
  button.setAttribute('data-focus-group', 'creative-screen-tabs')
  button.setAttribute('data-focus-index', String(index))
  button.setAttribute('data-focus-columns', String(CREATIVE_SCREEN_TABS.length))
  button.style.setProperty('min-height', 'var(--ui-hit-min, 44px)')
  button.style.setProperty('min-width', 'var(--ui-hit-min, 44px)')
}
const createTab = (context: ScreenContext, bar: DomElement, tab: CreativeScreenTab): TabButton => {
  const { factory, state } = context
  const button = factory.createElement('button')
  const index = CREATIVE_SCREEN_TABS.indexOf(tab)
  configureTab(button, tab, index)
  inheritUiLanguage(bar, button)
  bar.appendChild(button)
  const key = `creative.tab.${tab}` as const
  writeLocalizedTextUsing(textCell(button), (language) => text(SCREEN_STRINGS[key][language]))
  button.addEventListener('click', () => {
    state.render(nextModel(state, tab))
    state.actions?.onTabChange?.(tab)
  })
  return { button, tab }
}


const createTabs = (context: ScreenContext, parent: DomElement): ReadonlyArray<TabButton> => {
  const bar = context.factory.createElement('div')
  bar.setAttribute('data-mx-ui', 'creative-screen-tabs')
  bar.setAttribute('role', 'tablist')
  bar.style.setProperty('display', 'flex')
  bar.style.setProperty('gap', '4px')
  bar.style.setProperty('flex-wrap', 'wrap')
  inheritUiLanguage(parent, bar)
  parent.appendChild(bar)
  return CREATIVE_SCREEN_TABS.map((tab) => createTab(context, bar, tab))
}

const stackAction = (actions: CreativeInventoryScreenActions | undefined): Pick<CreativeInventoryScreenActions, 'onTakeStack'> => {
  if (typeof actions?.onTakeStack === 'function') {
    return { onTakeStack: actions.onTakeStack }
  }
  return {}
}
const createCatalog = (context: ScreenContext): ReturnType<typeof createCreativeInventoryView> => {
  const { actions, options } = context.state
  const catalog = createCreativeInventoryView(context.factory, context.root, {
    onCategoryChange: () => context.state.render(nextModel(context.state, 'all')),
    onDragEnd: () => { context.state.dragged = null },
    onDragItem: (operation) => { context.state.dragged = { kind: 'catalog', operation } },
    onSearchChange: (query) => context.state.render(nextModel(context.state, context.state.current.tab, query)),
    onTake: (operation) => actions?.onTake?.(operation),
    ...stackAction(actions),
  }, { ...options, hideCategoryTabs: true, scrollItems: true })
  catalog.root.removeAttribute('data-screen')
  catalog.root.removeAttribute('data-screen-state')
  clearLocalizedAttribute(attributeCell(catalog.search, 'aria-label'))
  clearLocalizedAttribute(attributeCell(catalog.search, 'placeholder'))
  catalog.search.style.setProperty('min-height', 'var(--ui-hit-min, 44px)')
  writeLocalizedTextUsing(textCell(catalog.title), (language) => {
    const title = SCREEN_STRINGS['creative.title'][language]
    const search = SCREEN_STRINGS['creative.search'][language]
    context.root.setAttribute('aria-label', title)
    catalog.search.setAttribute('aria-label', search)
    catalog.search.setAttribute('placeholder', search)
    return text(title)
  })
  return catalog
}


const connectHotbarSlot = (state: ScreenState, slot: SlotElement, index: CreativeHotbarIndex): void => {
  slot.root.setAttribute('draggable', 'true')
  slot.root.addEventListener('click', () => state.actions?.onHotbarActivate?.(index))
  slot.root.addEventListener('dragstart', () => { state.dragged = { index, kind: 'hotbar' } })
  slot.root.addEventListener('dragend', () => { state.dragged = null })
  slot.root.addEventListener('dragover', (event) => event.preventDefault())
  slot.root.addEventListener('drop', (event) => {
    event.preventDefault()
    if (state.dragged !== null) {
      state.actions?.onDropToHotbar?.(state.dragged, index)
    }
    state.dragged = null
  })
}

const createHotbar = (context: ScreenContext): ReadonlyArray<SlotElement> => {
  const hotbar = context.factory.createElement('div')
  hotbar.setAttribute('data-mx-ui', 'creative-hotbar')
  hotbar.style.setProperty('display', 'grid')
  hotbar.style.setProperty('grid-template-columns', 'repeat(9, minmax(0, 1fr))')
  hotbar.style.setProperty('max-width', '500px')
  context.root.appendChild(hotbar)
  return Array.from({ length: HOTBAR_COUNT }, (_unused, index) => {
    const slot = createSlotElement(context.factory, index)
    hotbar.appendChild(slot.root)
    connectHotbarSlot(context.state, slot, Schema.decodeUnknownSync(CreativeHotbarIndexSchema)(index))
    return slot
  })
}

const connectTrash = (state: ScreenState, trash: DomInteractiveElement): void => {
  trash.addEventListener('click', () => state.actions?.onDiscard?.(null))
  trash.addEventListener('dragover', (event) => event.preventDefault())
  trash.addEventListener('drop', (event) => {
    event.preventDefault()
    state.actions?.onDiscard?.(state.dragged)
    state.dragged = null
  })
}
const createTrash = (context: ScreenContext): void => {
  const trash = context.factory.createElement('button')
  trash.setAttribute('type', 'button')
  trash.setAttribute('data-mx-ui', 'creative-trash')
  trash.style.setProperty('border', '2px dashed var(--ui-danger)')
  trash.style.setProperty('min-height', 'var(--ui-hit-min, 44px)')
  trash.style.setProperty('min-width', 'var(--ui-hit-min, 44px)')
  context.root.appendChild(trash)
  inheritUiLanguage(context.root, trash)
  writeLocalizedTextUsing(textCell(trash), (language) => text(SCREEN_STRINGS['creative.trash'][language]))
  connectTrash(context.state, trash)
}


const createLegend = (context: ScreenContext): void => {
  const legend = context.factory.createElement('p')
  inheritUiLanguage(context.root, legend)
  context.root.appendChild(legend)
  writeLocalizedTextUsing(textCell(legend), (language) => text(SCREEN_STRINGS['creative.legend'][language]))
}

const slotLabel = (root: DomElement, item: SlotView, index: number): SlotButtonView => {
  const slot = String(index + DISPLAY_OFFSET)
  if (item.empty) {
    return { disabled: false, focused: false, label: '', localizedLabel: { key: 'hud.hotbar-slot-empty', values: { slot } }, tabStop: true }
  }
  return {
    disabled: false, focused: false, label: '',
    localizedLabel: { key: 'hud.hotbar-slot-item', values: { count: item.countLabel ?? '1', item: itemDisplayNameValue(item, uiLanguageForElement(root)), slot } },
    tabStop: true,
  }
}

const renderHotbar = (context: ScreenContext, slots: ReadonlyArray<SlotElement>, model: CreativeInventoryScreenModel): void => {
  for (const [index, slot] of slots.entries()) {
    const item = model.hotbar?.[index] ?? slotView(EMPTY_SLOT.value, index, NO_SELECTION)
    updateSlotElement(slot, item)
    setSlotButtonView(slot, slotLabel(context.root, item, index))
  }
}

type ScreenParts = Readonly<{
  catalog: ReturnType<typeof createCreativeInventoryView>
  slots: ReadonlyArray<SlotElement>
  tabs: ReadonlyArray<TabButton>
}>

const createParts = (context: ScreenContext): ScreenParts => {
  const catalog = createCatalog(context)
  const tabs = createTabs(context, catalog.categoryBar)
  const slots = createHotbar(context)
  createTrash(context)
  createLegend(context)
  return { catalog, slots, tabs }
}

const renderScreen = (context: ScreenContext, parts: ScreenParts, model: CreativeInventoryScreenModel): void => {
  context.state.current = model
  for (const { button, tab } of parts.tabs) {
    button.setAttribute('aria-selected', String(tab === model.tab))
  }
  parts.catalog.render(model.catalog)
  if (model.tab === 'all') {
    parts.catalog.setCategoryHighlight('all')
  } else {
    parts.catalog.setCategoryHighlight()
  }
  renderHotbar(context, parts.slots, model)
}

export const createCreativeInventoryScreenView = (
  factory: DomElementFactory,
  parent: DomElement,
  ...viewOptions: readonly [actions?: CreativeInventoryScreenActions, options?: CreativeInventoryViewOptions]
): CreativeInventoryScreenView => {
  const [actions, options] = viewOptions
  const root = createRoot(factory, parent)
  const renders: Array<ScreenState['render']> = []
  const state: ScreenState = { actions, current: creativeInventoryScreenModel(CreativeSearchQuerySchema.make('')), dragged: null, options, render: (model) => renders.forEach((render) => render(model)) }
  const context: ScreenContext = { factory, root, state }
  const parts = createParts(context)
  renders.push((model) => renderScreen(context, parts, model))
  state.render(state.current)
  return { render: (model) => state.render(model), root }
}
