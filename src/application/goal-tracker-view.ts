import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { Result, Schema } from 'effect'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
import type { GoalTrackerModel } from '../domain/goal-tracker.js'
import { SCREEN_STRINGS } from '../screens/strings.js'

const { Array: schemaArray, Literals: literals, Struct: struct } = Schema
const goalSchema = struct({
  stages: schemaArray(struct({ hint: Schema.optionalKey(UiMessageTextSchema), status: literals(['done', 'current', 'pending']), text: UiMessageTextSchema })),
  title: UiMessageTextSchema,
})

export type GoalTrackerView = Readonly<{
  readonly root: DomElement
  readonly render: (model: unknown, language: UiLanguage) => void
  readonly destroy: () => void
}>

const layoutRoot = (root: DomElement): void => {
  root.style.setProperty('position', 'fixed')
  root.style.setProperty('top', '24px')
  root.style.setProperty('left', '24px')
  root.style.setProperty('width', 'min(300px, calc(100% - 48px))')
  root.style.setProperty('background', PALETTE_VAR.onboardingPanel)
  root.style.setProperty('color', PALETTE_VAR.screenText)
  root.style.setProperty('padding', '12px')
  root.style.setProperty('box-sizing', 'border-box')
}

const makeRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('section')
  root.setAttribute('data-mx-ui', 'goal-tracker')
  root.setAttribute('hidden', '')
  declarePalette(root)
  layoutRoot(root)
  parent.appendChild(root)
  return root
}

const stagePrefix = (status: GoalTrackerModel['stages'][number]['status']): string => {
  if (status === 'done') {
    return '✓ '
  }
  if (status === 'current') {
    return '▸ '
  }
  return ''
}

const appendStage = (factory: DomElementFactory, list: DomElement, stage: GoalTrackerModel['stages'][number]): void => {
  const item = factory.createElement('li')
  item.setAttribute('data-goal-stage', stage.status)
  item.textContent = `${stagePrefix(stage.status)}${stage.text}`
  if (stage.status === 'current' && typeof stage.hint !== 'undefined') {
    const hint = factory.createElement('div')
    hint.textContent = stage.hint
    item.appendChild(hint)
  }
  list.appendChild(item)
}

type GoalContent = Readonly<{ model: GoalTrackerModel; language: UiLanguage }>

const appendHeading = (factory: DomElementFactory, root: DomElement, { model, language }: GoalContent): void => {
  const heading = factory.createElement('h2')
  heading.textContent = SCREEN_STRINGS['hud.goal.heading'][language]
  root.appendChild(heading)
  const title = factory.createElement('div')
  title.textContent = model.title
  root.appendChild(title)
  const progress = factory.createElement('div')
  const completed = model.stages.filter((stage) => stage.status === 'done').length
  progress.textContent = `${completed} / ${model.stages.length}`
  root.appendChild(progress)
}

const appendGoal = (factory: DomElementFactory, root: DomElement, content: GoalContent): void => {
  appendHeading(factory, root, content)
  const list = factory.createElement('ol')
  for (const stage of content.model.stages) {
    appendStage(factory, list, stage)
  }
  root.appendChild(list)
}

export const createGoalTrackerView = (factory: DomElementFactory, parent: DomElement): GoalTrackerView => {
  const root = makeRoot(factory, parent)
  const destroy = (): void => {
    root.textContent = ''
    root.setAttribute('hidden', '')
  }
  const render = (model: unknown, language: UiLanguage): void => {
    destroy()
    const result = Schema.decodeUnknownResult(goalSchema)(model)
    if (Result.isSuccess(result) && (language === 'en' || language === 'ja')) {
      root.removeAttribute('hidden')
      appendGoal(factory, root, { language, model: result.success })
    }
  }
  return { destroy, render, root }
}
