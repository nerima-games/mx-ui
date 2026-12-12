import { Schema } from 'effect'
import { UiMessageTextSchema } from '../../../src/domain/ui-language'
import { type UiQaMilliseconds, UiQaMillisecondsSchema } from '../../../src/domain/ui-qa'
import { ScreenNumberSchema } from '../../../src/screens/values'
import { type SaveStatus, saveStatus } from '../../../src/domain/save-status'

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
export const saveTime = (seconds: number): UiQaMilliseconds => Schema.decodeUnknownSync(UiQaMillisecondsSchema)(seconds * 1000)
const count = Schema.decodeUnknownSync(ScreenNumberSchema)
export const saveFixture = (state: 'failed' | 'retrying' | 'recovered', seconds: number): SaveStatus => {
  if (state === 'failed') { return { state, reason: 'quota', relative: text('3 minutes ago'), time: text('14:02'), retryIn: text('0:24') } }
  if (state === 'retrying') { return { state, chunk: count(41), total: count(64) } }
  return saveStatus({ state, time: text('14:05') }, saveTime(seconds))
}
export const saveActions: Readonly<{ retry: () => void; exportFile: () => void }> = { retry: () => null, exportFile: () => null }
