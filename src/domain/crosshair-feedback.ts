import type { FixedDurationSecs, HarvestToolRequirement, MonotonicTimeSecs } from '@nerima-games/mc-kernel'
import { Result, Schema } from 'effect'
import { ScreenIdentifierSchema, type ScreenIndex, type ScreenNumber, ScreenNumberSchema } from '../screens/values.js'
import type { UiMessageText } from './ui-language.js'

export type MiningFeedbackObservation = Readonly<{
  readonly remainingSecs: FixedDurationSecs | null
  readonly requirement: HarvestToolRequirement
  readonly canHarvest: boolean
}>

export type CrosshairFeedback =
  | Readonly<{ kind: 'wrongTool'; mining: MiningFeedbackObservation; toolName: UiMessageText }>
  | Readonly<{ kind: 'longMining'; mining: MiningFeedbackObservation; blockName: UiMessageText; progress: ScreenNumber }>
  | Readonly<{ kind: 'bow'; drawSecs: ScreenNumber; arrows: ScreenIndex }>
  | Readonly<{ kind: 'shield' }>
  | Readonly<{ kind: 'shieldDisabled'; remainingSecs: ScreenNumber }>
  | Readonly<{ kind: 'riding'; key: UiMessageText }>
  | Readonly<{ kind: 'hungerNoSprint' }>
  | Readonly<{ kind: 'absorption'; points: ScreenIndex }>
  | Readonly<{ kind: 'damageDirection'; direction: 'left' | 'right' | 'front' | 'back' }>
  | Readonly<{ kind: 'fishing' }>
  | Readonly<{ kind: 'lure' | 'love'; animal: UiMessageText }>
  | Readonly<{ kind: 'cooldown'; remainingSecs: ScreenNumber }>
  | Readonly<{ kind: 'baby' }>
  | Readonly<{ kind: 'shear'; item: UiMessageText; count: ScreenIndex }>

type BlockTypeEncoded = Schema.Codec.Encoded<typeof ScreenIdentifierSchema>
type TimeEncoded = Schema.Codec.Encoded<typeof ScreenNumberSchema>

export type TimedCrosshairEvent =
  | Readonly<{ feedback: Extract<CrosshairFeedback, { kind: 'wrongTool' }>; blockType: BlockTypeEncoded }>
  | Readonly<{ feedback: Extract<CrosshairFeedback, { kind: 'riding' | 'hungerNoSprint' }> }>

export type TimedCrosshairState = Readonly<{
  lastAtSecs?: MonotonicTimeSecs
  lastWrongToolByBlock: ReadonlyMap<BlockTypeEncoded, MonotonicTimeSecs>
  active?: Readonly<{ feedback: TimedCrosshairEvent['feedback']; untilSecs: TimeEncoded }>
}>

const WRONG_TOOL_SUPPRESSION_SECS = 30
const SHORT_FEEDBACK_SECS = 3
const RIDING_FEEDBACK_SECS = 5
const ZERO_SECS = 0

export const initialTimedCrosshairState = (): TimedCrosshairState => ({ lastWrongToolByBlock: new Map() })

const visibleState = (state: TimedCrosshairState, now: MonotonicTimeSecs): TimedCrosshairState => {
  if (typeof state.active !== 'undefined' && now < state.active.untilSecs) {
    return { ...state, lastAtSecs: now }
  }
  return { lastAtSecs: now, lastWrongToolByBlock: state.lastWrongToolByBlock }
}

const applyWrongTool = (
  state: TimedCrosshairState,
  now: MonotonicTimeSecs,
  event: Extract<TimedCrosshairEvent, { blockType: BlockTypeEncoded }>,
): TimedCrosshairState => {
  const decodedBlock = Schema.decodeUnknownResult(ScreenIdentifierSchema)(event.blockType)
  if (Result.isFailure(decodedBlock)) {
    return state
  }
  const last = state.lastWrongToolByBlock.get(decodedBlock.success)
  if (event.feedback.mining.canHarvest || (typeof last !== 'undefined' && now - last < WRONG_TOOL_SUPPRESSION_SECS)) {
    return state
  }
  const lastWrongToolByBlock = new Map(state.lastWrongToolByBlock)
  lastWrongToolByBlock.set(decodedBlock.success, now)
  return { active: { feedback: event.feedback, untilSecs: now + SHORT_FEEDBACK_SECS }, lastAtSecs: now, lastWrongToolByBlock }
}

const applyTimedEvent = (
  state: TimedCrosshairState,
  now: MonotonicTimeSecs,
  event: TimedCrosshairEvent,
): TimedCrosshairState => {
  if ('blockType' in event) {
    return applyWrongTool(state, now, event)
  }
  let duration = SHORT_FEEDBACK_SECS
  if (event.feedback.kind === 'riding') {
    duration = RIDING_FEEDBACK_SECS
  }
  return { ...state, active: { feedback: event.feedback, untilSecs: now + duration } }
}

export const advanceTimedCrosshair = (
  state: TimedCrosshairState,
  now: MonotonicTimeSecs,
  event?: TimedCrosshairEvent,
): TimedCrosshairState => {
  if (!Number.isFinite(now) || now < ZERO_SECS || (typeof state.lastAtSecs !== 'undefined' && now < state.lastAtSecs)) {
    return state
  }
  const current = visibleState(state, now)
  if (typeof event === 'undefined') {
    return current
  }
  return applyTimedEvent(current, now, event)
}
