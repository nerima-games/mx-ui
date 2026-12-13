import { JSDOM } from 'jsdom'
import { Schema } from 'effect'
import { ScreenIndexSchema, ScreenNumberSchema } from '../src/screens/values'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { createLoadingSessionView, type LoadingSessionModel } from '../src/application/loading-session-view'

const number = Schema.decodeUnknownSync(ScreenNumberSchema)
const index = Schema.decodeUnknownSync(ScreenIndexSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)
const base = { worldName: message('World'), mode: 'survival', difficulty: 'normal', multiplayer: false, elapsedWithoutProgressSeconds: number(0) } as const

describe('loading session view', () => {
  it('handles cancellation, failures, and a new loading session', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const start = vi.fn()
    const cancel = vi.fn()
    const view = createLoadingSessionView(document, document.body, { start, cancel })
    const cancelButton = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S04-cancel"]'))
    cancelButton.click()
    expect(cancel).not.toHaveBeenCalled()
    Reflect.apply(view.render, undefined, [{ ...base, multiplayer: true, phase: 'loading', stage: 0, fraction: Number.NaN, elapsedWithoutProgressSeconds: number(60) }])
    expect(document.querySelector('li')?.textContent).toContain('Connect')
    expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('0')
    cancelButton.click()
    expect(cancel).toHaveBeenCalledTimes(1)
    view.render({ ...base, phase: 'failed', stage: 1, reason: message('Connection lost') })
    expect(document.body.textContent).toContain('Connection lost')
    expect(document.querySelectorAll('li')[1]?.getAttribute('data-state')).toBe('failed')
    view.render({ ...base, phase: 'ready' })
    cancelButton.click()
    expect(cancel).toHaveBeenCalledTimes(1)
    view.destroy()
    expect(document.querySelector('[data-screen="S04"]')?.hasAttribute('hidden')).toBe(true)
  })

  it('keeps progress monotonic and waits for the first draw before offering start', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const start = vi.fn()
    const cancel = vi.fn()
    const view = createLoadingSessionView(document, document.body, { start, cancel })
    const render = (model: LoadingSessionModel) => view.render(model)
    const meter = required(document.querySelector('[role="progressbar"]'))
    const startButton = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S04-start"]'))
    render({ ...base, phase: 'loading', stage: 1, fraction: number(0.5), chunksDone: index(5), chunksTotal: index(10) })
    expect(meter.getAttribute('aria-valuenow')).toBe('38')
    expect(startButton.hidden).toBe(true)
    startButton.click()
    expect(start).not.toHaveBeenCalled()
    render({ ...base, phase: 'loading', stage: 0, fraction: number(0) })
    expect(meter.getAttribute('aria-valuenow')).toBe('38')
    render({ ...base, phase: 'ready' })
    expect(view.root).not.toHaveProperty('hidden', true)
    expect(startButton.hidden).toBe(false)
    startButton.click()
    expect(start).toHaveBeenCalledTimes(1)
    expect(cancel).not.toHaveBeenCalled()
    view.render(undefined)
    expect(document.querySelector('[data-screen="S04"]')?.hasAttribute('hidden')).toBe(true)
  })
})
