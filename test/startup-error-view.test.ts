import { JSDOM } from 'jsdom'
import { describe, expect, it, vi } from 'vitest'
import { createStartupErrorView } from '../src/application/startup-error-view'

describe('startup errors', () => {
  it('renders all six states and copies only structured crash details', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const copyDetails = vi.fn()
    const view = createStartupErrorView(document, document.body, {
      retry: vi.fn(), playWithoutSaving: vi.fn(), toTitle: vi.fn(), copyDetails,
      update: vi.fn(), later: vi.fn(), saveAndReload: vi.fn(), openDirect: vi.fn(),
    })
    for (const kind of ['webgl', 'storage', 'outdated', 'updated', 'framed'] as const) {
      view.render({ kind })
      expect(document.querySelector('[data-screen="S30"]')?.getAttribute('data-screen-state')).toBe(kind)
      expect(document.querySelector('h1')?.textContent).not.toBe('')
    }
    view.render({ kind: 'crash', lastSave: '14:20', details: {
      version: '1.2.3', seed: 123, session: 'ingame', stage: 'render', error: 'stage-failed',
    } })
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S30-copyDetails"]')?.click()
    expect(copyDetails).toHaveBeenCalledWith('version: 1.2.3\nseed: 123\nsession: ingame\nstage: render\nerror: stage-failed')
    view.render({ kind: 'crash', lastSave: '14:20', details: {
      version: 'private/path', seed: Number.NaN, session: 'ingame', stage: 'render', error: 'stage-failed',
    } })
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S30-copyDetails"]')?.click()
    expect(copyDetails).toHaveBeenLastCalledWith('version: unknown\nseed: unknown\nsession: ingame\nstage: render\nerror: stage-failed')
    expect(document.querySelector('details')?.hidden).toBe(false)
    view.render(undefined)
    expect(document.querySelector('[data-screen="S30"]')?.hasAttribute('hidden')).toBe(true)
  })
})
