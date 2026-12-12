import { type ChestStorageInteractionView, type ChestStorageView, type ChestStorageViewActions, createChestStorageView } from './chest-storage-view.js'
import { type ChestStorageViewModel, LARGE_CHEST_STORAGE_SLOT_COUNT } from '../domain/chest-storage-view-model.js'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import { Result, Schema } from 'effect'
import { type TextCell, textCell } from './dom-write.js'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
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
  render: (model: ChestStorageContainerModel, interaction?: ChestStorageInteractionView) => ReturnType<ChestStorageView['render']>
}>

type ContainerElements = Readonly<{ description: TextCell; heading: TextCell; root: DomElement; used: TextCell }>
const text = Schema.decodeUnknownSync(UiMessageTextSchema)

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
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

const createElements = (factory: DomElementFactory, root: DomElement): ContainerElements => {
  const heading = factory.createElement('h1')
  const used = factory.createElement('p')
  const description = factory.createElement('p')
  used.setAttribute('data-mx-ui', 'storage-used')
  description.setAttribute('data-mx-ui', 'storage-description')
  for (const element of [heading, used, description]) {
    inheritUiLanguage(root, element)
    root.appendChild(element)
  }
  return { description: textCell(description), heading: textCell(heading), root, used: textCell(used) }
}

const createButtons = (factory: DomElementFactory, root: DomElement, actions: ChestStorageContainerActions | undefined): void => {
  const buttons = [
    ['chest.sort', actions?.onSort],
    ['chest.deposit', actions?.onDepositMatching],
    ['chest.takeAll', actions?.onTakeAll],
  ] as const
  for (const [key, action] of buttons) {
    const button = factory.createElement('button')
    button.setAttribute('type', 'button')
    inheritUiLanguage(root, button)
    root.appendChild(button)
    writeLocalizedTextUsing(textCell(button), (language) => text(SCREEN_STRINGS[key][language]))
    if (typeof action === 'function') {
      button.addEventListener('click', action)
    }
  }
}

const renderContainer = (
  elements: ContainerElements,
  storage: ChestStorageView,
  model: ChestStorageContainerModel,
  ...interaction: readonly [value?: ChestStorageInteractionView]
): ReturnType<ChestStorageView['render']> => {
  const [requested] = interaction
  const result = storage.render(model.storage, requested)
  if (Result.isFailure(result)) {
    return result
  }
  elements.root.setAttribute('data-screen-state', model.kind)
  const count = model.storage.chest.filter((slot) => !slot.empty).length
  writeLocalizedTextUsing(elements.heading, (language) => text(titleText(model, language)))
  writeLocalizedTextUsing(elements.used, (language) => text(SCREEN_STRINGS['chest.used'][language].replace('{used}', String(count)).replace('{total}', String(model.storage.chest.length))))
  writeLocalizedTextUsing(elements.description, (language) => text(descriptionText(model, language)))
  return result
}

export const createChestStorageContainerView = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: ChestStorageContainerActions,
): ChestStorageContainerView => {
  const root = createRoot(factory, parent)
  const elements = createElements(factory, root)
  createButtons(factory, root, actions)
  const storage = createChestStorageView(factory, root, actions)
  return { render: (model, interaction) => renderContainer(elements, storage, model, interaction), root }
}
