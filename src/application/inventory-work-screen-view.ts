import type { DomElement, DomElementFactory } from './dom-surface.js'
import { type InventoryInteractionView, type InventoryView, type InventoryViewActions, createInventoryView } from './inventory-view.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import type { InventoryViewModel } from '../domain/inventory-view-model.js'
import { addWorkScreenStyle } from './inventory-screen-style.js'
import { inheritUiLanguage } from './ui-localization.js'

export type InventoryWorkScreenId = 'S10' | 'S21' | 'S22' | 'S23' | 'S24'

export type InventoryWorkScreen = Readonly<{
  content: DomElement
  root: DomElement
  renderInventory: (model: InventoryViewModel, interaction?: InventoryInteractionView) => ReturnType<InventoryView['render']>
}>

const identifyRoot = (root: DomElement, screen: InventoryWorkScreenId): void => {
  root.setAttribute('data-screen', screen)
  root.setAttribute('data-screen-state', 'default')
  root.setAttribute('data-mx-ui', 'inventory-work-screen')
  root.setAttribute('role', 'dialog')
}

const styleRoot = (root: DomElement): void => {
  declarePalette(root)
  root.style.setProperty('background-color', PALETTE_VAR.surface)
  root.style.setProperty('color', PALETTE_VAR.ink)
  root.style.setProperty('max-height', 'calc(100dvh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow-y', 'auto')
}

const createRoot = (factory: DomElementFactory, parent: DomElement, screen: InventoryWorkScreenId): DomElement => {
  const root = factory.createElement('section')
  identifyRoot(root, screen)
  styleRoot(root)
  addWorkScreenStyle(factory, root, screen)
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

const createPlayerInventory = (factory: DomElementFactory, root: DomElement, actions?: InventoryViewActions): InventoryView => {
  const inventory = createInventoryView(factory, root, actions)
  inventory.root.removeAttribute('data-screen')
  inventory.root.removeAttribute('data-screen-state')
  return inventory
}

const playerRegions = (model: InventoryViewModel): InventoryViewModel => {
  if (!Array.isArray(model.regions)) {
    return model
  }
  return { ...model, regions: model.regions.filter((region) => region.id === 'main' || region.id === 'hotbar') }
}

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
