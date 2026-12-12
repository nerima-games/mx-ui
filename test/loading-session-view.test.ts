import { JSDOM } from 'jsdom'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { createLoadingSessionView, type LoadingSessionModel } from '../src/application/loading-session-view'

const base = { worldName: 'World', mode: 'Survival', difficulty: 'Normal', multiplayer: false, elapsedWithoutProgressSeconds: 0 } as const

describe('loading session view', () => {
  it('keeps progress monotonic and waits for the first draw before offering start', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const start = vi.fn()
    const cancel = vi.fn()
    const view = createLoadingSessionView(document, document.body, { start, cancel })
    const render = (model: LoadingSessionModel) => view.render(model)
    const meter = required(document.querySelector('[role="progressbar"]'))
    const startButton = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S04-start"]'))
    render({ ...base, phase: 'loading', stage: 1, fraction: 0.5, chunksDone: 5, chunksTotal: 10 })
    expect(meter.getAttribute('aria-valuenow')).toBe('38')
    expect(startButton.hidden).toBe(true)
    startButton.click()
    expect(start).not.toHaveBeenCalled()
    render({ ...base, phase: 'loading', stage: 0, fraction: 0 })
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
