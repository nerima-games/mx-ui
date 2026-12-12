import { JSDOM } from 'jsdom'
import { describe, expect, it, vi } from 'vitest'
import { createQuitView, type QuitViewModel } from '../src/application/quit-view'

const base: QuitViewModel = {
  mode: 'single', phase: 'running', step: 0, worldName: 'World', reason: 'disk full', lastSave: '14:02', chunksDone: 2, chunksTotal: 10,
}

describe('quit view', () => {
  it('shows ordered steps and requires confirmation before quitting without saving', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const quitWithoutSaving = vi.fn()
    const view = createQuitView(document, document.body, {
      retry: vi.fn(), exportThenQuit: vi.fn(), quitWithoutSaving, reload: vi.fn(), toTitle: vi.fn(),
    })
    view.render({ ...base, phase: 'failed', step: 1 })
    const rows = [...document.querySelectorAll('li')]
    expect(rows.map((row) => row.getAttribute('data-state'))).toEqual(['complete', 'failed', 'waiting', 'waiting'])
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('disk full')
    expect(document.body.textContent).toContain('14:02')
    const quit = document.querySelector<HTMLButtonElement>('[data-testid="btn-S13-quit"]')
    const confirm = document.querySelector<HTMLButtonElement>('[data-testid="btn-S13-confirm"]')
    const cancel = document.querySelector<HTMLButtonElement>('[data-testid="btn-S13-cancel"]')
    expect(quit).not.toBeNull()
    expect(confirm?.hidden).toBe(true)
    quit?.click()
    expect(quitWithoutSaving).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(cancel)
    view.render({ ...base, phase: 'failed', step: 1 })
    expect(confirm?.hidden).toBe(false)
    confirm?.click()
    expect(quitWithoutSaving).toHaveBeenCalledTimes(1)
    view.render({ ...base, phase: 'failed', step: 2 })
    expect(document.querySelector<HTMLButtonElement>('[data-testid="btn-S13-reload"]')?.hidden).toBe(false)
    expect(document.querySelector<HTMLButtonElement>('[data-testid="btn-S13-quit"]')?.hidden).toBe(true)
    view.render({ ...base, phase: 'running', step: 1 })
    expect(rows.map((row) => row.getAttribute('data-state'))).toEqual(['complete', 'complete', 'failed', 'waiting'])
    view.render({ ...base, phase: 'done', step: 3 })
    expect(rows.map((row) => row.getAttribute('data-state'))).toEqual(['complete', 'complete', 'complete', 'complete'])
  })
})
