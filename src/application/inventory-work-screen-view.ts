import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions, createInventoryView } from './inventory-view.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'

export type InventoryWorkScreenId = 'S10' | 'S21' | 'S22' | 'S23' | 'S24'

export type InventoryWorkScreen = Readonly<{
  content: DomElement
  root: DomElement
  renderInventory: (model: InventoryViewModel, interaction?: InventoryInteractionView) => ReturnType<InventoryView['render']>
}>

const createRoot = (factory: DomElementFactory, parent: DomElement, screen: InventoryWorkScreenId): DomElement => {
  const root = factory.createElement('section')
  root.setAttribute('data-screen', screen)
  root.setAttribute('data-screen-state', 'default')
  root.setAttribute('data-mx-ui', 'inventory-work-screen')
  root.setAttribute('role', 'dialog')
  declarePalette(root)
  root.style.setProperty('background-color', PALETTE_VAR.surface)
  root.style.setProperty('color', PALETTE_VAR.ink)
  parent.appendChild(root)
  return root
}

const createPlayerInventory = (factory: DomElementFactory, root: DomElement, actions?: InventoryViewActions): InventoryView => {
  const inventory = createInventoryView(factory, root, actions)
  inventory.root.removeAttribute('data-screen')
  inventory.root.removeAttribute('data-screen-state')
  return inventory
}

const playerRegions = (model: InventoryViewModel): InventoryViewModel => ({
  ...model,
  regions: model.regions.filter((region) => region.id === 'main' || region.id === 'hotbar'),
})

export const createInventoryWorkScreen = (
  factory: DomElementFactory,
  parent: DomElement,
  options: Readonly<{ screen: InventoryWorkScreenId; actions?: InventoryViewActions }>,
): InventoryWorkScreen => {
  const root = createRoot(factory, parent, options.screen)
  const content = factory.createElement('div')
  content.setAttribute('data-mx-ui', 'work-screen-content')
  root.appendChild(content)
  const inventory = createPlayerInventory(factory, root, options.actions)
  return {
    content,
    renderInventory: (model, interaction) => inventory.render(playerRegions(model), interaction),
    root,
  }
}
