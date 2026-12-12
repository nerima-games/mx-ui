import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions, createInventoryView } from './inventory-view.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type RecipeBookView, type RecipeBookViewActions, createRecipeBookView } from './recipe-book-view.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import type { RecipeBookViewModel } from '../domain/recipe-book-view-model.js'

export type InventoryScreenModel = Readonly<{ inventory: InventoryViewModel; recipes: RecipeBookViewModel }>
export type InventoryScreenActions = Readonly<{ inventory?: InventoryViewActions; recipes?: RecipeBookViewActions }>
export type InventoryScreen = Readonly<{
  root: DomElement
  render: (model: InventoryScreenModel, interaction?: InventoryInteractionView) => ReturnType<InventoryView['render']>
}>

const configureRoot = (root: DomElement): void => {
  root.setAttribute('data-screen', 'S08')
  root.setAttribute('data-screen-state', 'default')
  root.setAttribute('data-mx-ui', 'inventory-screen')
  root.setAttribute('role', 'dialog')
  declarePalette(root)
  root.style.setProperty('background-color', PALETTE_VAR.surface)
  root.style.setProperty('color', PALETTE_VAR.ink)
  root.style.setProperty('box-sizing', 'border-box')
  root.style.setProperty('max-height', 'calc(100dvh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow-y', 'auto')
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  configureRoot(root)
  parent.appendChild(root)
  return root
}

const renderScreen = (
  inventory: InventoryView,
  recipes: RecipeBookView,
  model: InventoryScreenModel,
  ...interaction: readonly [value?: InventoryInteractionView]
): ReturnType<InventoryView['render']> => {
  const [requested] = interaction
  const result = inventory.render(model.inventory, requested)
  recipes.render(model.recipes)
  return result
}

export const createInventoryScreen = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: InventoryScreenActions,
): InventoryScreen => {
  const root = createRoot(factory, parent)
  const inventory = createInventoryView(factory, root, actions?.inventory)
  const recipes = createRecipeBookView(factory, root, actions?.recipes)
  inventory.root.removeAttribute('data-screen')
  inventory.root.removeAttribute('data-screen-state')
  return { render: (model, interaction) => renderScreen(inventory, recipes, model, interaction), root }
}
