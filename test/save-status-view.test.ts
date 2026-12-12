import { Schema } from 'effect'
import { describe, expect, it, vi } from 'vitest'
import { createSaveIndicator } from '../src/application/save-indicator'
import { UiQaMillisecondsSchema } from '../src/domain/ui-qa'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { fakeDocument, fakeElement } from './fake-dom'

const millis = Schema.decodeUnknownSync(UiQaMillisecondsSchema)
const text = Schema.decodeUnknownSync(UiMessageTextSchema)

describe('save status view', () => {
  it('shows a Japanese alert immediately and exposes retry and export actions', () => {
    const factory = fakeDocument()
    const retry = vi.fn()
    const exportFile = vi.fn()
    const view = createSaveIndicator(factory, factory.createElement('main'), { retry, exportFile })
    view.render({ state: 'failed', reason: 'quota', relative: text('3分前'), time: text('14:02'), retryIn: text('0:24') }, 'ja', millis(0))
    const root = fakeElement(view.root)
    expect(root.attributes.get('role')).toBe('alert')
    expect(root.attributes.has('hidden')).toBe(false)
    expect(root.children[3]?.textContent).toBe('自動保存に失敗しました')
    expect(root.children[4]?.textContent).toBe('このブラウザの保存容量が足りません。')
    root.children[6]?.children[0]?.dispatch('click')
    root.children[6]?.children[1]?.dispatch('click')
    expect(retry).toHaveBeenCalledOnce()
    expect(exportFile).toHaveBeenCalledOnce()
  })
  it('expires the recovery confirmation at five seconds', () => {
    const factory = fakeDocument()
    const view = createSaveIndicator(factory, factory.createElement('main'), { retry: vi.fn(), exportFile: vi.fn() })
    const notice = { state: 'recovered' as const, time: text('14:05'), since: millis(1000) }
    view.render(notice, 'ja', millis(5999))
    expect(fakeElement(view.root).attributes.has('hidden')).toBe(false)
    view.render(notice, 'ja', millis(6000))
    expect(fakeElement(view.root).attributes.has('hidden')).toBe(true)
  })
})
