import { type AttributeCell, type TextCell, attributeCell, textCell, writeHidden } from './dom-write.js'
import { type ChestStorageInteractionView, type ChestStorageView, type ChestStorageViewActions, createChestStorageView } from './chest-storage-view.js'
import type { DomElement, DomElementFactory } from './dom-surface.js'
import { HOPPER_TRANSFER_COOLDOWN_TICKS, TICKS_PER_SECOND } from '@nerima-games/mc-sim'
import { Result, Schema } from 'effect'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
import { addWorkGuides, addWorkScreenStyle } from './inventory-screen-style.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { ChestStorageMachineViewModel } from '../domain/chest-storage-machine-view-model.js'
import { HOTBAR_SLOT_COUNT } from '../domain/hud-view-model.js'
import { SCREEN_STRINGS } from '../screens/strings.js'

export type ChestStorageMachineView = {
  readonly root: DomElement
  readonly render: (model: ChestStorageMachineViewModel | null, interaction?: ChestStorageInteractionView) => ReturnType<ChestStorageView['render']>
}

type MachineElements = Readonly<{ root: DomElement; rules: TextCell; rulesHidden: AttributeCell; status: TextCell; title: TextCell }>
const text = Schema.decodeUnknownSync(UiMessageTextSchema)
let headingNumber = 0
const HEADING_INCREMENT = 1
const HOPPER_CAPACITY = 5
const DISPENSER_CAPACITY = 9
const DISPENSER_COLUMNS = 3
const FIRST_SLOT = 0
const transferSeconds = String(HOPPER_TRANSFER_COOLDOWN_TICKS / TICKS_PER_SECOND)

const statusText = (model: ChestStorageMachineViewModel, language: UiLanguage): string => {
  if (model.kind === 'hopper') {
    if (model.powered) {
      return SCREEN_STRINGS['hopper.locked'][language]
    }
    return SCREEN_STRINGS['hopper.active'][language].replace('{target}', () => model.detail[language])
  }
  if (model.powered) {
    return SCREEN_STRINGS['dispenser.fired'][language].replace('{name}', () => model.detail[language])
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
  root.style.setProperty('max-height', 'calc(100dvh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow-y', 'auto')
  addWorkScreenStyle(factory, root, 'S31')
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

const createTitle = (factory: DomElementFactory, root: DomElement): DomElement => {
  const title = factory.createElement('h1')
  headingNumber += HEADING_INCREMENT
  const headingId = `storage-machine-title-${String(headingNumber)}`
  title.setAttribute('id', headingId)
  root.setAttribute('aria-labelledby', headingId)
  return title
}

const createElements = (factory: DomElementFactory, root: DomElement): MachineElements => {
  const title = createTitle(factory, root)
  const status = factory.createElement('p')
  const rules = factory.createElement('p')
  status.setAttribute('data-mx-ui', 'machine-status')
  status.setAttribute('role', 'status')
  rules.setAttribute('data-mx-ui', 'machine-rules')
  for (const element of [title, status, rules]) {
    inheritUiLanguage(root, element)
    root.appendChild(element)
  }
  return { root, rules: textCell(rules), rulesHidden: attributeCell(rules, 'hidden'), status: textCell(status), title: textCell(title) }
}

const screenState = (model: ChestStorageMachineViewModel): string => {
  if (model.powered) {
    return `${model.kind}Powered`
  }
  return model.kind
}

const updateReadings = (elements: MachineElements, model: ChestStorageMachineViewModel): void => {
  elements.root.setAttribute('data-screen-state', screenState(model))
  writeLocalizedTextUsing(elements.title, (language) => text(titleText(model, language)))
  writeLocalizedTextUsing(elements.status, (language) => text(statusText(model, language)))
  writeHidden(elements.rulesHidden, model.showRules !== true)
  writeLocalizedTextUsing(elements.rules, (language) => text(ruleText(model, language)))
}

const renderMachine = (elements: MachineElements, storage: ChestStorageView, input: readonly [ChestStorageMachineViewModel | null, ChestStorageInteractionView | undefined]): ReturnType<ChestStorageView['render']> => {
  const [model, interaction] = input
  if (model === null) {
    return Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'model' })
  }
  if (model.kind !== 'hopper' && model.kind !== 'dispenser') {
    return Result.fail({ _tag: 'InvalidChestStorageViewInput', field: 'kind' })
  }
  const result = storage.render(model.storage, interaction)
  if (Result.isFailure(result)) {
    return result
  }
  updateReadings(elements, model)
  return result
}

export const createChestStorageMachineView = (
  factory: DomElementFactory,
  parent: DomElement,
  actions?: ChestStorageViewActions,
): ChestStorageMachineView => {
  const root = createRoot(factory, parent)
  const elements = createElements(factory, root)
  const storage = createChestStorageView(factory, root, { ...actions, layout: {
    columns: (capacity) => {
      if (capacity === HOPPER_CAPACITY) {
        return HOPPER_CAPACITY
      }
      return DISPENSER_COLUMNS
    },
    focus: ({ target, focused, fallback, capacity }) => {
      if (capacity !== DISPENSER_CAPACITY) {
        return { ...fallback, extraTabStop: false }
      }
      const extraTabStop = (target.region === 'chest' && target.slot === FIRST_SLOT && focused.region === 'player') ||
        (target.region === 'player' && target.slot === HOTBAR_SLOT_COUNT && focused.region === 'chest')
      if (target.region === 'chest') {
        return { columns: DISPENSER_COLUMNS, extraTabStop, group: 'dispenser-slots', index: target.slot }
      }
      return { ...fallback, extraTabStop }
    },
  } })
  addWorkGuides(factory, root)
  return { render: (model, interaction) => renderMachine(elements, storage, [model, interaction]), root }
}
