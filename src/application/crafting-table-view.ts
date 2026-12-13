import { type Brand, Schema } from 'effect'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions, createInventoryView } from './inventory-view.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { addWorkClose, addWorkGuides, addWorkScreenStyle } from './inventory-screen-style.js'
import { attributeCell, textCell, writeHidden } from './dom-write.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import type { RecipeBookViewActions } from './recipe-book-view.js'
import type { RecipeBookViewModel } from '../domain/recipe-book-view-model.js'
import type { RecipeId } from '@nerima-games/mc-kernel'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { createCraftingTableRecipes } from './crafting-table-recipes.js'

export type CraftingMissingCount = number & Brand.Brand<'CraftingMissingCount'>
const ZERO = 0
export const CraftingMissingCountSchema: Schema.Codec<CraftingMissingCount, number> = Schema.Finite.check(
  Schema.isGreaterThanOrEqualTo(ZERO),
).pipe(Schema.brand('CraftingMissingCount'))

export type CraftingTableRecipeDetail = Readonly<{
  recipeId: RecipeId
  nextGoal?: boolean
  missing?: ReadonlyArray<Readonly<{ name: Readonly<Record<UiLanguage, UiMessageText>>; count: CraftingMissingCount }>>
}>

export type CraftingTableViewModel = Readonly<{
  inventory: InventoryViewModel
  recipes: RecipeBookViewModel
  recipeDetails?: ReadonlyArray<CraftingTableRecipeDetail>
}>
export type CraftingTableViewActions = Readonly<{
  inventory?: InventoryViewActions
  recipes?: RecipeBookViewActions
  onClose?: () => void
}>
export type CraftingTableView = Readonly<{
  root: DomElement
  render: (model: CraftingTableViewModel, interaction?: InventoryInteractionView) => ReturnType<InventoryView['render']>
}>

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const TABLE_GRID_WIDTH = 3
const HEADING_INCREMENT = 1
let headingNumber = 0

const identifyRoot = (root: DomElement): void => {
  root.setAttribute('data-screen', 'S09')
  root.setAttribute('data-screen-state', 'default')
  root.setAttribute('data-mx-ui', 'crafting-table')
  root.setAttribute('role', 'dialog')
}

const styleRoot = (root: DomElement): void => {
  root.style.setProperty('display', 'grid')
  root.style.setProperty('grid-template-columns', 'minmax(0, 380px) minmax(0, 1fr)')
  root.style.setProperty('gap', '16px')
  root.style.setProperty('max-height', 'calc(100dvh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow-y', 'auto')
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  identifyRoot(root)
  styleRoot(root)
  addWorkScreenStyle(factory, root, 'S09')
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

const createHeading = (factory: DomElementFactory, root: DomElement): void => {
  const heading = factory.createElement('h1')
  headingNumber += HEADING_INCREMENT
  const headingId = `crafting-table-title-${String(headingNumber)}`
  heading.setAttribute('id', headingId)
  root.setAttribute('aria-labelledby', headingId)
  heading.style.setProperty('grid-column', '1 / -1')
  inheritUiLanguage(root, heading)
  root.appendChild(heading)
  writeLocalizedTextUsing(textCell(heading), (language) => text(SCREEN_STRINGS['table.title'][language]))
}

const forTable = (entries: RecipeBookViewModel['craftable']): RecipeBookViewModel['craftable'] =>
  entries.filter((entry) => entry.gridWidths.includes(TABLE_GRID_WIDTH)).map((entry) => ({ ...entry, gridWidths: [TABLE_GRID_WIDTH] }))

const tableRegions = (model: InventoryViewModel): InventoryViewModel['regions'] => {
  if (!Array.isArray(model.regions)) {
    return model.regions
  }
  return model.regions.filter((region) => region?.id !== 'armour' && region?.id !== 'offhand')
}

const createDetails = (factory: DomElementFactory, root: DomElement): ((model: CraftingTableViewModel) => void) => {
  const status = factory.createElement('p')
  status.setAttribute('data-mx-ui', 'table-status')
  inheritUiLanguage(root, status)
  root.appendChild(status)
  const statusHidden = attributeCell(status, 'hidden')
  return (model) => {
    const { kind } = model.inventory.crafting
    writeHidden(statusHidden, kind === 'unknown')
    if (kind !== 'unknown') {
      let key: 'table.status.ok' | 'table.status.noMatch' = 'table.status.noMatch'
      if (kind === 'match') {
        key = 'table.status.ok'
      }
      writeLocalizedTextUsing(textCell(status), (language) => text(SCREEN_STRINGS[key][language]))
    }
  }
}

const renderTable = (
  inventory: InventoryView,
  recipes: ReturnType<typeof createCraftingTableRecipes>,
  model: CraftingTableViewModel,
  ...interaction: readonly [value?: InventoryInteractionView]
): ReturnType<InventoryView['render']> => {
  const [requested] = interaction
  const result = inventory.render({
    ...model.inventory,
    regions: tableRegions(model.inventory),
  }, requested)
  recipes.render({ craftable: forTable(model.recipes.craftable), uncraftable: forTable(model.recipes.uncraftable) }, model.recipeDetails)
  return result
}

export const createCraftingTableView = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: CraftingTableViewActions,
): CraftingTableView => {
  const root = createRoot(factory, parent)
  addWorkClose(factory, root, actions?.onClose)
  createHeading(factory, root)
  const recipes = createCraftingTableRecipes(factory, root, actions?.recipes)
  const inventory = createInventoryView(factory, root, actions?.inventory)
  const renderDetails = createDetails(factory, root)
  addWorkGuides(factory, root)
  inventory.root.removeAttribute('data-screen')
  inventory.root.removeAttribute('data-screen-state')
  return { render: (model, interaction) => { renderDetails(model); return renderTable(inventory, recipes, model, interaction) }, root }
}
