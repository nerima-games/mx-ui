import { JSDOM } from 'jsdom'
import { Schema } from 'effect'
import { WorldSeedValueSchema } from '../src/domain/ui3-brand-schemas'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { describe, expect, it, vi } from 'vitest'
import { createStartupErrorView } from '../src/application/startup-error-view'

const seed = Schema.decodeUnknownSync(WorldSeedValueSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)

describe('startup errors', () => {
  it('dispatches each action offered by its error state', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const actions = { retry: vi.fn(), playWithoutSaving: vi.fn(), toTitle: vi.fn(), copyDetails: vi.fn(), update: vi.fn(), later: vi.fn(), saveAndReload: vi.fn(), openDirect: vi.fn() }
    const view = createStartupErrorView(document, document.body, actions)
    const cases = [
      ['webgl', 'retry'], ['storage', 'playWithoutSaving'], ['outdated', 'update'],
      ['outdated', 'later'], ['updated', 'saveAndReload'], ['framed', 'openDirect'],
    ] as const
    view.render({ kind: 'webgl' })
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S30-copyDetails"]')?.click()
    expect(actions.copyDetails).not.toHaveBeenCalled()
    for (const [kind, action] of cases) {
      view.render({ kind })
      const button = document.querySelector<HTMLButtonElement>(`[data-testid="btn-S30-${action}"]`)
      expect(button?.hidden).toBe(false)
      button?.click()
      expect(actions[action]).toHaveBeenCalledTimes(1)
    }
    view.render({ kind: 'crash', lastSave: message('14:20'), details: { version: message('1'), seed: seed(1), session: 'ingame', stage: 'render', error: 'stage-failed' } })
    const title = document.querySelector<HTMLButtonElement>('[data-testid="btn-S30-toTitle"]')
    title?.click()
    expect(actions.toTitle).toHaveBeenCalledTimes(1)
    view.destroy()
  })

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
    view.render({ kind: 'crash', lastSave: message('14:20'), details: {
      version: message('1.2.3'), seed: seed(123), session: 'ingame', stage: 'render', error: 'stage-failed',
    } })
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S30-copyDetails"]')?.click()
    expect(copyDetails).toHaveBeenCalledWith('version: 1.2.3\nseed: 123\nsession: ingame\nstage: render\nerror: stage-failed')
    Reflect.apply(view.render, undefined, [{ kind: 'crash', lastSave: message('14:20'), details: {
      version: message('private/path'), seed: Number.NaN, session: 'ingame', stage: 'render', error: 'stage-failed',
    } }])
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S30-copyDetails"]')?.click()
    expect(copyDetails).toHaveBeenLastCalledWith('version: unknown\nseed: unknown\nsession: ingame\nstage: render\nerror: stage-failed')
    expect(document.querySelector('details')?.hidden).toBe(false)
    view.render(undefined)
    expect(document.querySelector('[data-screen="S30"]')?.hasAttribute('hidden')).toBe(true)
  })
})
