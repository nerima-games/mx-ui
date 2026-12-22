import type { ScreenNumber } from '../screens/values.js'
import type { UiMessageText } from './ui-language.js'
import type { UiQaMilliseconds } from './ui-qa.js'

export type SaveFailureReason = 'quota' | 'permission' | 'conflict' | 'other'
export type SaveNotice =
  | (Readonly<{ state: 'failed'; reason: SaveFailureReason; retryIn: UiMessageText }> &
    (Readonly<{ relative: UiMessageText; time: UiMessageText }> | Readonly<{ relative?: never; time?: never }>))
  | Readonly<{ state: 'retrying'; chunk: ScreenNumber; total: ScreenNumber }>
  | Readonly<{ state: 'recovered'; time: UiMessageText; since: UiQaMilliseconds }>
export type SaveStatus = SaveNotice | Readonly<{ state: 'idle' }>
export const IDLE_SAVE_STATUS: SaveStatus = { state: 'idle' }
export const SAVED_VISIBLE_SECS = 5
const MILLISECONDS_PER_SECOND = 1000
export const RECOVERED_VISIBLE_MS: number = SAVED_VISIBLE_SECS * MILLISECONDS_PER_SECOND
export type SaveStatusInput = Exclude<SaveNotice, { state: 'recovered' }> | Readonly<{ state: 'recovered'; time: UiMessageText }>
export const saveStatus = (input: SaveStatusInput, now: UiQaMilliseconds): SaveNotice => {
  if (input.state === 'recovered') { return { ...input, since: now } }
  return input
}
// An unresolved save failure has no expiry so the player can act on it.
export const saveStatusMessage = (status: SaveStatus, now: UiQaMilliseconds): SaveNotice | undefined => {
  if (status.state === 'idle') { return }
  if (status.state === 'recovered' && now - status.since >= RECOVERED_VISIBLE_MS) { return }
  return status
}
