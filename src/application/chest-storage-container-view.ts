import { type ChestStorageInteractionView, type ChestStorageView, type ChestStorageViewActions, createChestStorageView } from './chest-storage-view.js'
import { type ChestStorageViewModel, LARGE_CHEST_STORAGE_SLOT_COUNT } from '../domain/chest-storage-view-model.js'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import { Result, Schema } from 'effect'
import { type AttributeCell, type TextCell, attributeCell, textCell, writeHidden } from './dom-write.js'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
import { addWorkGuides, addWorkScreenStyle } from './inventory-screen-style.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import { SCREEN_STRINGS } from '../screens/strings.js'

export type ChestStorageContainerKind = 'chest' | 'ender' | 'shulker'
export type ChestStorageContainerModel = Readonly<{ kind: ChestStorageContainerKind; storage: ChestStorageViewModel }>
export type ChestStorageContainerActions = ChestStorageViewActions & Readonly<{
  onSort?: () => void
  onDepositMatching?: () => void
  onTakeAll?: () => void
}>
export type ChestStorageContainerView = Readonly<{
  root: DomElement
  render: (model: ChestStorageContainerModel | null, interaction?: ChestStorageInteractionView) => ReturnType<ChestStorageView['render']>
}>

type ContainerElements = Readonly<{ description: TextCell; descriptionHidden: AttributeCell; sortable: boolean; heading: TextCell; root: DomElement; used: TextCell }>
const text = Schema.decodeUnknownSync(UiMessageTextSchema)
let headingNumber = 0
const HEADING_INCREMENT = 1

const titleText = (model: ChestStorageContainerModel, language: UiLanguage): string => {
  if (model.kind === 'ender') {
    return SCREEN_STRINGS['chest.ender.title'][language]
  }
  if (model.kind === 'shulker') {
    return SCREEN_STRINGS['chest.shulker.title'][language]
  }
  if (model.storage.chest.length === LARGE_CHEST_STORAGE_SLOT_COUNT) {
    return SCREEN_STRINGS['chest.titleLarge'][language]
  }
  return SCREEN_STRINGS['chest.title'][language]
}

const descriptionText = (model: ChestStorageContainerModel, language: UiLanguage): string => {
  if (model.kind === 'ender') {
    return SCREEN_STRINGS['chest.ender.desc'][language]
  }
  if (model.kind === 'shulker') {
    return SCREEN_STRINGS['chest.shulker.desc'][language]
  }
  return SCREEN_STRINGS['chest.sortDesc'][language]
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  root.setAttribute('data-screen', 'S17')
  root.setAttribute('data-mx-ui', 'storage-container')
  root.setAttribute('role', 'dialog')
  root.style.setProperty('max-height', 'calc(100dvh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow-y', 'auto')
  addWorkScreenStyle(factory, root, 'S17')
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

const createHeading = (factory: DomElementFactory, root: DomElement): DomElement => {
  const heading = factory.createElement('h1')
  headingNumber += HEADING_INCREMENT
  const headingId = `storage-container-title-${String(headingNumber)}`
  heading.setAttribute('id', headingId)
  root.setAttribute('aria-labelledby', headingId)
  return heading
}

const createElements = (factory: DomElementFactory, root: DomElement, sortable: boolean): ContainerElements => {
  const heading = createHeading(factory, root)
  const used = factory.createElement('p')
  const description = factory.createElement('p')
  used.setAttribute('data-mx-ui', 'storage-used')
  description.setAttribute('data-mx-ui', 'storage-description')
  for (const element of [heading, used, description]) {
    inheritUiLanguage(root, element)
    root.appendChild(element)
  }
  return { description: textCell(description), descriptionHidden: attributeCell(description, 'hidden'), heading: textCell(heading), root, sortable, used: textCell(used) }
}

const createButton = (factory: DomElementFactory, root: DomElement, input: Readonly<{ key: 'chest.sort' | 'chest.deposit' | 'chest.takeAll'; action: () => void }>): void => {
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  button.style.setProperty('min-height', 'var(--ui-hit-min, 44px)')
  button.style.setProperty('min-width', 'var(--ui-hit-min, 44px)')
  inheritUiLanguage(root, button)
  root.appendChild(button)
  writeLocalizedTextUsing(textCell(button), (language) => text(SCREEN_STRINGS[input.key][language]))
  button.addEventListener('click', input.action)
}

const createButtons = (factory: DomElementFactory, root: DomElement, actions: ChestStorageContainerActions | undefined): void => {
  const buttons = [
    ['chest.sort', actions?.onSort],
    ['chest.deposit', actions?.onDepositMatching],
    ['chest.takeAll', actions?.onTakeAll],
  ] as const
  for (const [key, action] of buttons) {
    if (typeof action !== 'undefined') {
      createButton(factory, root, { action, key })
    }
  }
  if (typeof actions?.onDepositMatching === 'undefined') {
    return
  }
  const description = factory.createElement('p')
  inheritUiLanguage(root, description)
  root.appendChild(description)
  writeLocalizedTextUsing(textCell(description), (language) => text(SCREEN_STRINGS['chest.depositDesc'][language]))
}

const updateReadings = (elements: ContainerElements, model: ChestStorageContainerModel): void => {
  elements.root.setAttribute('data-screen-state', model.kind)
  const count = model.storage.chest.filter((slot) => !slot.empty).length
  writeLocalizedTextUsing(elements.heading, (language) => text(titleText(model, language)))
  writeLocalizedTextUsing(elements.used, (language) => text(SCREEN_STRINGS['chest.used'][language].replace('{used}', String(count)).replace('{total}', String(model.storage.chest.length))))
  writeLocalizedTextUsing(elements.description, (language) => text(descriptionText(model, language)))
  // The chest's description explains the sort button, so it leaves with the button.
  writeHidden(elements.descriptionHidden, model.kind === 'chest' && !elements.sortable)
}

const renderContainer = (
  elements: ContainerElements,
  storage: ChestStorageView,
  model: ChestStorageContainerModel | null,
  ...interaction: readonly [value?: ChestStorageInteractionView]
): ReturnType<ChestStorageView['render']> => {
  const [requested] = interaction
  if (model === null) {
    return Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'model' })
  }
  if (model.kind !== 'chest' && model.kind !== 'ender' && model.kind !== 'shulker') {
    return Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'kind' })
  }
  const result = storage.render(model.storage, requested)
  if (Result.isFailure(result)) {
    return result
  }
  updateReadings(elements, model)
  return result
}

export const createChestStorageContainerView = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: ChestStorageContainerActions,
): ChestStorageContainerView => {
  const root = createRoot(factory, parent)
  const elements = createElements(factory, root, typeof actions?.onSort !== 'undefined')
  createButtons(factory, root, actions)
  const storage = createChestStorageView(factory, root, actions)
  addWorkGuides(factory, root)
  return { render: (model, interaction) => renderContainer(elements, storage, model, interaction), root }
}
