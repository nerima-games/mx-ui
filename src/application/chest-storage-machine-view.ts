import { type ChestStorageView, type ChestStorageViewActions, createChestStorageView } from './chest-storage-view.js'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import { HOPPER_TRANSFER_COOLDOWN_TICKS, TICKS_PER_SECOND } from '@nerima-games/mc-sim'
import { Result, Schema } from 'effect'
import { type TextCell, textCell } from './dom-write.js'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { ChestStorageMachineViewModel } from '../domain/chest-storage-machine-view-model.js'
import { SCREEN_STRINGS } from '../screens/strings.js'

export type ChestStorageMachineView = {
  readonly root: DomElement
  readonly render: (model: ChestStorageMachineViewModel) => ReturnType<ChestStorageView['render']>
}

type MachineElements = Readonly<{ root: DomElement; rules: TextCell; status: TextCell; title: TextCell }>
const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const transferSeconds = String(HOPPER_TRANSFER_COOLDOWN_TICKS / TICKS_PER_SECOND)

const statusText = (model: ChestStorageMachineViewModel, language: UiLanguage): string => {
  if (model.kind === 'hopper') {
    if (model.powered) {
      return SCREEN_STRINGS['hopper.locked'][language]
    }
    return SCREEN_STRINGS['hopper.active'][language].replace('{target}', model.detail[language])
  }
  if (model.powered) {
    return SCREEN_STRINGS['dispenser.fired'][language].replace('{name}', model.detail[language])
  }
  return SCREEN_STRINGS['dispenser.idle'][language]
}

const titleText = (model: ChestStorageMachineViewModel, language: UiLanguage): string => {
  if (model.kind === 'hopper') {
    return SCREEN_STRINGS['hopper.title'][language]
  }
  return SCREEN_STRINGS['dispenser.title'][language]
}

const ruleText = (model: ChestStorageMachineViewModel, language: UiLanguage): string => {
  if (model.kind === 'hopper') {
    return SCREEN_STRINGS['hopper.rule'][language].replace('{secs}', transferSeconds)
  }
  return SCREEN_STRINGS['dispenser.rule'][language]
}

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  root.setAttribute('data-mx-ui', 'storage-machine')
  root.setAttribute('role', 'dialog')
  root.setAttribute('data-screen', 'S31')
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

const createElements = (factory: DomElementFactory, root: DomElement): MachineElements => {
  const title = factory.createElement('h1')
  const status = factory.createElement('p')
  const rules = factory.createElement('p')
  status.setAttribute('data-mx-ui', 'machine-status')
  status.setAttribute('role', 'status')
  rules.setAttribute('data-mx-ui', 'machine-rules')
  for (const element of [title, status, rules]) {
    inheritUiLanguage(root, element)
    root.appendChild(element)
  }
  return { root, rules: textCell(rules), status: textCell(status), title: textCell(title) }
}

const screenState = (model: ChestStorageMachineViewModel): string => {
  if (model.powered) {
    return `${model.kind}Powered`
  }
  return model.kind
}

const renderMachine = (elements: MachineElements, storage: ChestStorageView, model: ChestStorageMachineViewModel): ReturnType<ChestStorageView['render']> => {
  const result = storage.render(model.storage)
  if (Result.isFailure(result)) {
    return result
  }
  elements.root.setAttribute('data-screen-state', screenState(model))
  writeLocalizedTextUsing(elements.title, (language) => text(titleText(model, language)))
  writeLocalizedTextUsing(elements.status, (language) => text(statusText(model, language)))
  writeLocalizedTextUsing(elements.rules, (language) => text(ruleText(model, language)))
  return result
}

export const createChestStorageMachineView = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: ChestStorageViewActions,
): ChestStorageMachineView => {
  const root = createRoot(factory, parent)
  const elements = createElements(factory, root)
  const storage = createChestStorageView(factory, root, actions)
  return { render: (model) => renderMachine(elements, storage, model), root }
}
