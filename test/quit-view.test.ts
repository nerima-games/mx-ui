import { JSDOM } from 'jsdom'
import { Schema } from 'effect'
import { ScreenIndexSchema } from '../src/screens/values'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { describe, expect, it, vi } from 'vitest'
import { createQuitView, type QuitViewModel } from '../src/application/quit-view'
import { applyUiLanguage } from '../src/application/ui-localization'
import { SCREEN_STRINGS } from '../src/screens/strings'

const index = Schema.decodeUnknownSync(ScreenIndexSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)
const base: QuitViewModel = {
  mode: 'single', phase: 'running', step: 0, worldName: message('World'), reason: message('disk full'), lastSave: message('14:02'), chunksDone: index(2), chunksTotal: index(10),
}

describe('quit view', () => {
  it('offers recovery actions and resets for a multiplayer session', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const actions = { retry: vi.fn(), exportThenQuit: vi.fn(), quitWithoutSaving: vi.fn(), reload: vi.fn(), toTitle: vi.fn() }
    const view = createQuitView(document, document.body, actions)
    const button = (name: string) => document.querySelector<HTMLButtonElement>(`[data-testid="btn-S13-${name}"]`)
    view.render({ ...base, mode: 'single', phase: 'running', step: 0 })
    expect(document.body.textContent).toContain('2 / 10')
    view.render({ ...base, mode: 'single', phase: 'failed', step: 0 })
    button('retry')?.click()
    button('export')?.click()
    button('quit')?.click()
    button('cancel')?.click()
    expect(actions.retry).toHaveBeenCalledTimes(1)
    expect(actions.exportThenQuit).toHaveBeenCalledTimes(1)
    expect(actions.quitWithoutSaving).not.toHaveBeenCalled()
    view.render({ ...base, mode: 'single', phase: 'failed', step: 2 })
    button('reload')?.click()
    expect(actions.reload).toHaveBeenCalledTimes(1)
    view.render(undefined)
    view.render({ ...base, mode: 'multiplayer', phase: 'failed', step: 0 })
    expect(button('retry')?.hidden).toBe(false)
    view.render({ ...base, mode: 'multiplayer', phase: 'failed', step: 1 })
    expect(button('reload')?.hidden).toBe(false)
    view.render({ ...base, mode: 'multiplayer', phase: 'done', step: 2 })
    expect(document.querySelectorAll('li')[3]?.hidden).toBe(true)
    button('title')?.click()
    expect(actions.toTitle).toHaveBeenCalledTimes(1)
    view.destroy()
  })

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
    applyUiLanguage(document.body, 'ja')
    expect(document.querySelector('[role="alertdialog"]')?.getAttribute('aria-label')).toBe(SCREEN_STRINGS['pause.quitNoSaveDialog'].ja)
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
