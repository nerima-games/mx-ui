import { Schema } from 'effect'
import { describe, expect, it, vi } from 'vitest'
import { createSaveIndicator } from '../src/application/save-indicator'
import { UiQaMillisecondsSchema } from '../src/domain/ui-qa'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { fakeDocument, fakeElement } from './fake-dom'
import { PALETTE_VAR } from '../src/application/palette-css'
import { ScreenNumberSchema } from '../src/screens/values'

const millis = Schema.decodeUnknownSync(UiQaMillisecondsSchema)
const text = Schema.decodeUnknownSync(UiMessageTextSchema)

describe('save status view', () => {
  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])('renders export %s and history %s', (hasExport, hasHistory) => {
    const factory = fakeDocument()
    const retry = vi.fn()
    const exportFile = vi.fn()
    const view = createSaveIndicator(factory, factory.createElement('main'), hasExport ? { retry, exportFile } : { retry })
    const failure = { state: 'failed', reason: 'quota', retryIn: text('0:24') } as const
    const history = { relative: text('3分前'), time: text('14:02') }
    view.render(hasHistory ? { ...failure, ...history } : failure, 'ja', millis(0))
    const root = fakeElement(view.root)
    expect(root.attributes.get('data-screen-state')).toBe('failed')
    expect(root.attributes.get('aria-live')).toBe('assertive')
    expect(root.children[6]?.children).toHaveLength(hasExport ? 2 : 1)
    expect(root.children[6]?.children[0]?.attributes.get('aria-label')).toBe('もう一度保存')
    expect(root.children[5]?.attributes.has('hidden')).toBe(!hasHistory)
    expect(root.children[5]?.textContent).toBe(hasHistory ? '最後に保存できたのは 3分前（14:02）' : '')
    view.render({ ...failure, ...history }, 'ja', millis(0))
    view.render(failure, 'ja', millis(0))
    expect(root.children[5]?.attributes.has('hidden')).toBe(true)
    expect(root.children[5]?.textContent).toBe('')
    root.children[6]?.children[0]?.dispatch('click')
    expect(retry).toHaveBeenCalledOnce()
    view.dispose()
  })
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
    expect(root.children[5]?.textContent).toContain('最後に保存できたのは 3分前（14:02）')
    expect(root.children[7]?.textContent).toContain('次の自動再試行まで 0:24')
    expect(root.style.properties.get('box-shadow')).toBe(`inset 0 0 0 2px ${PALETTE_VAR.statusAlert}`)
    root.children[6]?.children[0]?.dispatch('click')
    root.children[6]?.children[1]?.dispatch('click')
    expect(retry).toHaveBeenCalledOnce()
    expect(exportFile).toHaveBeenCalledOnce()
    const number = Schema.decodeUnknownSync(ScreenNumberSchema)
    view.render({ state: 'retrying', chunk: number(41), total: number(64) }, 'ja', millis(0))
    expect(root.children[3]?.textContent).toContain('チャンク 41 / 64')
    expect(root.attributes.get('role')).toBe('status')
    expect(root.attributes.get('aria-live')).toBe('polite')
    expect(root.style.properties.get('box-shadow')).toBe(`inset 0 0 0 2px ${PALETTE_VAR.statusInfo}`)
    view.render({ state: 'recovered', time: text('14:05'), since: millis(0) }, 'ja', millis(0))
    expect(root.children[3]?.textContent).toContain('保存しました（14:05）')
    expect(root.style.properties.get('box-shadow')).toBe(`inset 0 0 0 2px ${PALETTE_VAR.statusOk}`)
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
