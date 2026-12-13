import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions, createInventoryView } from './inventory-view.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type RecipeBookView, type RecipeBookViewActions, createRecipeBookView } from './recipe-book-view.js'
import { Result, Schema } from 'effect'
import { type TextCell, attributeCell, textCell, writeHidden } from './dom-write.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema } from '../domain/ui-language.js'
import { addWorkClose, addWorkGuides, addWorkScreenStyle } from './inventory-screen-style.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import type { RecipeBookViewModel } from '../domain/recipe-book-view-model.js'
import { SCREEN_STRINGS } from '../screens/strings.js'

let headingNumber = 0
const HEADING_INCREMENT = 1
const TABLE_GRID_WIDTH = 3
const FIRST_INDEX = 0
const SINGLE_WIDTH = 1

export type InventoryScreenModel = Readonly<{ inventory: InventoryViewModel; recipes: RecipeBookViewModel; nextGoal?: Readonly<Record<UiLanguage, UiMessageText>> }>
export type InventoryScreenActions = Readonly<{ inventory?: InventoryViewActions; recipes?: RecipeBookViewActions; onClose?: () => void }>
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

const createHeading = (factory: DomElementFactory, root: DomElement): void => {
  headingNumber += HEADING_INCREMENT
  const heading = factory.createElement('h1')
  const headingId = `inventory-screen-title-${String(headingNumber)}`
  heading.setAttribute('id', headingId)
  root.setAttribute('aria-labelledby', headingId)
  inheritUiLanguage(root, heading)
  root.appendChild(heading)
  writeLocalizedTextUsing(textCell(heading), (language) => Schema.decodeUnknownSync(UiMessageTextSchema)(SCREEN_STRINGS['inv.title'][language]))
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  configureRoot(root)
  addWorkScreenStyle(factory, root, 'S08')
  inheritUiLanguage(parent, root)
  createHeading(factory, root)
  parent.appendChild(root)
  return root
}

type InventoryNotes = Readonly<{
  armour: ReturnType<typeof attributeCell>
  offhand: ReturnType<typeof attributeCell>
  table: ReturnType<typeof attributeCell>
  goal: TextCell
  goalHidden: ReturnType<typeof attributeCell>
}>

const inventoryLabel = (factory: DomElementFactory, root: DomElement, key: 'inv.crafting' | 'inv.canMake' | 'inv.descLegend' | 'inv.needsTable' | 'inv.offhand' | 'inv.armorSlot.head' | 'inv.armorSlot.chest' | 'inv.armorSlot.legs' | 'inv.armorSlot.feet'): DomElement => {
  const element = factory.createElement('p')
  element.setAttribute('data-mx-ui', key)
  inheritUiLanguage(root, element)
  root.appendChild(element)
  writeLocalizedTextUsing(textCell(element), (language) => Schema.decodeUnknownSync(UiMessageTextSchema)(SCREEN_STRINGS[key][language]))
  return element
}

const createArmourNotes = (factory: DomElementFactory, root: DomElement): DomElement => {
  const armour = factory.createElement('div')
  inheritUiLanguage(root, armour)
  root.appendChild(armour)
  for (const key of ['inv.armorSlot.head', 'inv.armorSlot.chest', 'inv.armorSlot.legs', 'inv.armorSlot.feet'] as const) {
    inventoryLabel(factory, armour, key)
  }
  return armour
}

const createGoal = (factory: DomElementFactory, root: DomElement): DomElement => {
  const goal = factory.createElement('p')
  goal.setAttribute('data-mx-ui', 'inv.nextGoal')
  inheritUiLanguage(root, goal)
  root.appendChild(goal)
  return goal
}

const createInventoryNotes = (factory: DomElementFactory, root: DomElement): InventoryNotes => {
  inventoryLabel(factory, root, 'inv.crafting')
  inventoryLabel(factory, root, 'inv.canMake')
  inventoryLabel(factory, root, 'inv.descLegend')
  const table = inventoryLabel(factory, root, 'inv.needsTable')
  const offhand = inventoryLabel(factory, root, 'inv.offhand')
  const armour = createArmourNotes(factory, root)
  const goal = createGoal(factory, root)
  return { armour: attributeCell(armour, 'hidden'), goal: textCell(goal), goalHidden: attributeCell(goal, 'hidden'), offhand: attributeCell(offhand, 'hidden'), table: attributeCell(table, 'hidden') }
}

const renderInventoryNotes = (notes: InventoryNotes, model: InventoryScreenModel): void => {
  writeHidden(notes.armour, !model.inventory.regions.some((region) => region.id === 'armour' && region.kind === 'slots'))
  writeHidden(notes.offhand, !model.inventory.regions.some((region) => region.id === 'offhand' && region.kind === 'slots'))
  writeHidden(notes.table, ![...model.recipes.craftable, ...model.recipes.uncraftable].some((entry) => entry.gridWidths.length === SINGLE_WIDTH && entry.gridWidths[FIRST_INDEX] === TABLE_GRID_WIDTH))
  const goal = model.nextGoal
  writeHidden(notes.goalHidden, typeof goal === 'undefined')
  if (typeof goal !== 'undefined') {
    writeLocalizedTextUsing(notes.goal, (language) => Schema.decodeUnknownSync(UiMessageTextSchema)(`${SCREEN_STRINGS['inv.nextGoal'][language]}: ${goal[language]}`))
  }
}

const renderScreen = (
  views: Readonly<{ inventory: InventoryView; recipes: RecipeBookView; notes: InventoryNotes }>,
  model: InventoryScreenModel,
  interaction: InventoryInteractionView | undefined,
): ReturnType<InventoryView['render']> => {
  const result = views.inventory.render(model.inventory, interaction)
  if (Result.isFailure(result)) {
    return result
  }
  views.recipes.render(model.recipes)
  renderInventoryNotes(views.notes, model)
  return result
}

export const createInventoryScreen = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: InventoryScreenActions,
): InventoryScreen => {
  const root = createRoot(factory, parent)
  addWorkClose(factory, root, actions?.onClose)
  const inventory = createInventoryView(factory, root, actions?.inventory)
  const recipes = createRecipeBookView(factory, root, actions?.recipes)
  const notes = createInventoryNotes(factory, root)
  addWorkGuides(factory, root)
  inventory.root.removeAttribute('data-screen')
  inventory.root.removeAttribute('data-screen-state')
  return { render: (model, interaction) => renderScreen({ inventory, notes, recipes }, model, interaction), root }
}
