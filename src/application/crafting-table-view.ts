import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions, createInventoryView } from './inventory-view.js'
import { type RecipeBookView, type RecipeBookViewActions, createRecipeBookView } from './recipe-book-view.js'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import type { RecipeBookViewModel } from '../domain/recipe-book-view-model.js'
import { Schema } from 'effect'
import { textCell } from './dom-write.js'

export type CraftingTableViewModel = Readonly<{
  inventory: InventoryViewModel
  recipes: RecipeBookViewModel
}>
export type CraftingTableViewActions = Readonly<{
  inventory?: InventoryViewActions
  recipes?: RecipeBookViewActions
}>
export type CraftingTableView = Readonly<{
  root: DomElement
  render: (model: CraftingTableViewModel, interaction?: InventoryInteractionView) => ReturnType<InventoryView['render']>
}>

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const TABLE_GRID_WIDTH = 3

const titleText = (language: UiLanguage): string => {
  if (language === 'ja') {
    return '作業台'
  }
  return 'Crafting table'
}

const identifyRoot = (root: DomElement): void => {
  root.setAttribute('data-screen', 'S09')
  root.setAttribute('data-screen-state', 'default')
  root.setAttribute('data-mx-ui', 'crafting-table')
  root.setAttribute('role', 'dialog')
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  identifyRoot(root)
  root.style.setProperty('display', 'grid')
  root.style.setProperty('grid-template-columns', 'minmax(0, 380px) minmax(0, 1fr)')
  root.style.setProperty('gap', '16px')
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

const createHeading = (factory: DomElementFactory, root: DomElement): void => {
  const heading = factory.createElement('h1')
  heading.style.setProperty('grid-column', '1 / -1')
  inheritUiLanguage(root, heading)
  root.appendChild(heading)
  writeLocalizedTextUsing(textCell(heading), (language) => text(titleText(language)))
}

const forTable = (entries: RecipeBookViewModel['craftable']): RecipeBookViewModel['craftable'] =>
  entries.filter((entry) => entry.gridWidths.includes(TABLE_GRID_WIDTH)).map((entry) => ({ ...entry, gridWidths: [TABLE_GRID_WIDTH] }))

const renderTable = (
  inventory: InventoryView,
  recipes: RecipeBookView,
  model: CraftingTableViewModel,
  ...interaction: readonly [value?: InventoryInteractionView]
): ReturnType<InventoryView['render']> => {
  const [requested] = interaction
  const result = inventory.render({
    ...model.inventory,
    regions: model.inventory.regions.filter((region) => region.id === 'crafting-grid' || region.id === 'main' || region.id === 'hotbar'),
  }, requested)
  recipes.render({ craftable: forTable(model.recipes.craftable), uncraftable: forTable(model.recipes.uncraftable) })
  return result
}

export const createCraftingTableView = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: CraftingTableViewActions,
): CraftingTableView => {
  const root = createRoot(factory, parent)
  createHeading(factory, root)
  const recipes = createRecipeBookView(factory, root, actions?.recipes)
  const inventory = createInventoryView(factory, root, actions?.inventory)
  inventory.root.removeAttribute('data-screen')
  inventory.root.removeAttribute('data-screen-state')
  return { render: (model, interaction) => renderTable(inventory, recipes, model, interaction), root }
}
