import type { UiMessageText } from './ui-language.js'

export type GoalTrackerStage = Readonly<{
  readonly text: UiMessageText
  readonly status: 'done' | 'current' | 'pending'
  readonly hint?: UiMessageText
}>

export type GoalTrackerModel = Readonly<{
  readonly title: UiMessageText
  readonly stages: ReadonlyArray<GoalTrackerStage>
}>
