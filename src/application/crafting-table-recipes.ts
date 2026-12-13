import { type CreativeItemCategory, CreativeSearchQuerySchema, creativeInventoryViewModel } from '../domain/creative-inventory-view-model.js'
import type { DomElement, DomElementFactory, DomInputElement, DomInteractiveElement } from './dom-surface.js'
import type { RecipeBookEntry, RecipeBookViewModel } from '../domain/recipe-book-view-model.js'
import { type RecipeBookView, type RecipeBookViewActions, createRecipeBookView } from './recipe-book-view.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { CraftingTableRecipeDetail } from './crafting-table-view.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { Schema } from 'effect'
import { UiMessageTextSchema } from '../domain/ui-language.js'
import { textCell } from './dom-write.js'

type Tab = 'craftable' | 'tools' | 'building' | 'all'
const TABS: readonly Tab[] = ['craftable', 'tools', 'building', 'all']
const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const query = Schema.decodeUnknownSync(CreativeSearchQuerySchema)

const matchesTab = (category: CreativeItemCategory, tab: Tab): boolean => {
  if (tab === 'all' || tab === 'craftable') {
    return true
  }
  if (tab === 'building') {
    return category === 'building'
  }
  return category === 'equipment' || category === 'combat'
}

type TableRecipes = Omit<RecipeBookView, 'render'> & Readonly<{
  render: (model: RecipeBookViewModel, details?: ReadonlyArray<CraftingTableRecipeDetail>) => void
}>

const createSearchHeading = (factory: DomElementFactory, controls: DomElement): DomElement => {
  const heading = factory.createElement('h2')
  inheritUiLanguage(controls, heading)
  controls.appendChild(heading)
  return heading
}

const createSearch = (factory: DomElementFactory, controls: DomElement): DomInputElement => {
  const heading = createSearchHeading(factory, controls)
  const search = factory.createElement('input')
  search.setAttribute('type', 'search')
  search.setAttribute('data-mx-ui', 'table-search')
  search.style.setProperty('min-height', 'var(--ui-hit-min, 44px)')
  inheritUiLanguage(controls, search)
  controls.appendChild(search)
  writeLocalizedTextUsing(textCell(heading), (language) => {
    search.setAttribute('aria-label', SCREEN_STRINGS['table.recipeBook'][language])
    return text(SCREEN_STRINGS['table.recipeBook'][language])
  })
  return search
}

const createControls = (factory: DomElementFactory, parent: DomElement): Readonly<{ root: DomElement; search: DomInputElement; tabs: DomElement }> => {
  const controls = factory.createElement('section')
  inheritUiLanguage(parent, controls)
  parent.appendChild(controls)
  const search = createSearch(factory, controls)
  const tabs = factory.createElement('div')
  tabs.setAttribute('role', 'tablist')
  inheritUiLanguage(controls, tabs)
  controls.appendChild(tabs)
  return { root: controls, search, tabs }
}

const createTab = (factory: DomElementFactory, tabs: DomElement, tab: Tab): DomInteractiveElement => {
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  button.setAttribute('role', 'tab')
  button.setAttribute('data-table-tab', tab)
  inheritUiLanguage(tabs, button)
  tabs.appendChild(button)
  writeLocalizedTextUsing(textCell(button), (language) => text(SCREEN_STRINGS[`table.tab.${tab}`][language]))
  return button
}

const createTabs = (factory: DomElementFactory, tabs: DomElement, select: (tab: Tab) => void): Map<Tab, DomInteractiveElement> => {
  const buttons = new Map<Tab, DomInteractiveElement>()
  for (const tab of TABS) {
    const button = createTab(factory, tabs, tab)
    button.addEventListener('click', () => select(tab))
    buttons.set(tab, button)
  }
  return buttons
}

const createController = (factory: DomElementFactory, panel: DomElement, actions?: RecipeBookViewActions): TableRecipes => {
  const { search, tabs } = createControls(factory, panel)
  const state: { selected: Tab; buttons: Map<Tab, DomInteractiveElement>; details: ReadonlyArray<CraftingTableRecipeDetail>; current: RecipeBookViewModel } = {
    buttons: new Map(), current: { craftable: [], uncraftable: [] }, details: [], selected: 'craftable',
  }
  const recipes = createRecipeBookView(factory, panel, actions, {
    tableDetails: (recipeId) => state.details.find((entry) => entry.recipeId === recipeId),
    tablePresentation: true,
  })
  const update = (): void => {
    const items = new Map(creativeInventoryViewModel(query(search.value)).items.map((item) => [item.itemId, item.category]))
    const filter = (entry: RecipeBookEntry): boolean => {
      const category = items.get(entry.recipe.output.item)
      return typeof category !== 'undefined' && matchesTab(category, state.selected)
    }
    const byGoal = (left: RecipeBookEntry, right: RecipeBookEntry): number =>
      Number(state.details.some((entry) => entry.recipeId === right.recipe.id && entry.nextGoal === true)) - Number(state.details.some((entry) => entry.recipeId === left.recipe.id && entry.nextGoal === true))
    let uncraftable = state.current.uncraftable.filter(filter).sort(byGoal)
    if (state.selected === 'craftable') {
      uncraftable = []
    }
    recipes.render({ craftable: state.current.craftable.filter(filter).sort(byGoal), uncraftable })
    for (const [tab, button] of state.buttons) {
      button.setAttribute('aria-selected', String(tab === state.selected))
    }
  }
  for (const [tab, button] of createTabs(factory, tabs, (nextTab) => { state.selected = nextTab; update() })) {
    state.buttons.set(tab, button)
  }
  search.addEventListener('input', update)
  return { ...recipes, render: (model, nextDetails = []) => { state.current = model; state.details = nextDetails; update() } }
}

export const createCraftingTableRecipes = (factory: DomElementFactory, parent: DomElement, actions?: RecipeBookViewActions): TableRecipes => {
  const panel = factory.createElement('div')
  inheritUiLanguage(parent, panel)
  parent.appendChild(panel)
  return createController(factory, panel, actions)
}
