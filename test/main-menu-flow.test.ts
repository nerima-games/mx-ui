import { JSDOM } from 'jsdom'
import { Schema } from 'effect'
import { ScreenNumberSchema } from '../src/screens/values'
import { UiMessageTextSchema, translateUiMessage } from '../src/domain/ui-language'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { createMainMenuFlow } from '../src/application/main-menu-flow'
import { applyUiLanguage } from '../src/application/ui-localization'
import { SCREEN_STRINGS } from '../src/screens/strings'
import { asWorldId, asWorldNameText } from './helpers/ui3-brand-values'

const number = Schema.decodeUnknownSync(ScreenNumberSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)

describe('main menu flow', () => {
  it('routes navigation, creation cancellation, and loading actions', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const callbacks = { onOpenMultiplayer: vi.fn(), onOpenSettings: vi.fn(), onExportWorld: vi.fn(), onDeleteWorld: vi.fn(), onLoadWorld: vi.fn() }
    const onHelp = vi.fn()
    const onLanguage = vi.fn()
    const loadingActions = { start: vi.fn(), cancel: vi.fn() }
    const view = createMainMenuFlow(document, document.body, { callbacks, onHelp, onLanguage, loadingActions })
    const world = { sessionId: asWorldId('world'), name: asWorldNameText('World') }
    view.render([world])
    const title = required(document.querySelector('[data-screen="S01"]'))
    const clickTitle = (label: string) => required([...title.querySelectorAll('button')].find((button) => button.textContent === label)).click()
    clickTitle('Multiplayer')
    clickTitle('Settings')
    clickTitle('How to Play')
    clickTitle('日本語 · English')
    expect(callbacks.onOpenMultiplayer).toHaveBeenCalledTimes(1)
    expect(callbacks.onOpenSettings).toHaveBeenCalledTimes(1)
    expect(onHelp).toHaveBeenCalledTimes(1)
    expect(onLanguage).toHaveBeenCalledWith('ja')
    clickTitle('Worlds')
    const list = required(document.querySelector('[data-screen="S03"]'))
    expect(list.hasAttribute('hidden')).toBe(false)
    const row = required(list.querySelector('article'))
    required([...row.querySelectorAll('button')].find((button) => button.textContent === 'Export to File')).click()
    expect(callbacks.onExportWorld).toHaveBeenCalledWith(world)
    required([...row.querySelectorAll('button')].find((button) => button.textContent === 'Delete…')).click()
    const confirmName = required(list.querySelector<HTMLInputElement>('[data-testid="input-S03-confirm-name"]'))
    confirmName.value = 'World'
    confirmName.dispatchEvent(new (required(document.defaultView).Event)('input'))
    required(list.querySelector<HTMLButtonElement>('[data-testid="btn-S03-confirm-delete"]')).click()
    expect(callbacks.onDeleteWorld).toHaveBeenCalledWith(world)
    required([...list.querySelectorAll('button')].find((button) => button.textContent === 'New World')).click()
    const create = required(document.querySelector('[data-screen="S02"]:not([hidden])'))
    required([...create.querySelectorAll('button')].find((button) => button.textContent === 'Cancel')).click()
    expect(list.hasAttribute('hidden')).toBe(false)
    required([...list.querySelectorAll('button')].find((button) => button.textContent === 'Back')).click()
    expect(title.hasAttribute('hidden')).toBe(false)
    clickTitle('Worlds')
    required(row.querySelector<HTMLButtonElement>('button')).click()
    expect(callbacks.onLoadWorld).toHaveBeenCalledWith(world)
    expect(document.querySelector('[data-screen="S04"] p')?.hasAttribute('hidden')).toBe(true)
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S04-cancel"]')).click()
    expect(loadingActions.cancel).toHaveBeenCalledTimes(1)
    view.renderLoading({ worldName: message('World'), mode: 'survival', difficulty: 'normal', multiplayer: false, elapsedWithoutProgressSeconds: number(0), phase: 'ready' })
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S04-start"]')).click()
    expect(loadingActions.start).toHaveBeenCalledTimes(1)
    view.destroy()
  })

  it('opens creation in one click and passes the request to the existing callback', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onCreateWorld = vi.fn(() => {
      expect(document.querySelector('[data-screen="S04"]')?.hasAttribute('hidden')).toBe(false)
    })
    const view = createMainMenuFlow(document, document.body, { callbacks: { onCreateWorld }, onHelp: vi.fn() })
    view.render([])
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S01-primary"]')).click()
    expect(document.querySelector('[data-screen="S01"]')?.hasAttribute('hidden')).toBe(true)
    expect(document.querySelector('[data-screen="S02"]')?.hasAttribute('hidden')).toBe(false)
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S02-create"]')).click()
    expect(onCreateWorld).toHaveBeenCalledTimes(1)
    expect(onCreateWorld).toHaveBeenCalledWith(expect.objectContaining({ mode: 'survival', difficulty: 'normal' }))
    const loading = required(document.querySelector('[data-screen="S04"]'))
    for (const language of ['ja', 'en'] as const) {
      applyUiLanguage(document.body, language)
      expect(loading.textContent).toContain(`${SCREEN_STRINGS['create.mode.survival'][language]} · ${translateUiMessage(language, 'settings.choice.difficulty.normal')}`)
    }
    expect(document.querySelector('[data-screen="S02"]')?.hasAttribute('hidden')).toBe(true)
  })

  it('continues the most recently played world even when input is unsorted', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onLoadWorld = vi.fn()
    const view = createMainMenuFlow(document, document.body, { callbacks: { onLoadWorld }, onHelp: vi.fn() })
    const older = { sessionId: asWorldId('older'), name: asWorldNameText('Older'), lastPlayed: number(1) }
    const newer = { sessionId: asWorldId('newer'), name: asWorldNameText('Newer'), lastPlayed: number(2) }
    const undated = { sessionId: asWorldId('undated'), name: asWorldNameText('Undated') }
    view.render([older, undated, newer])
    view.render([undated, older, newer])
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S01-primary"]')).click()
    expect(onLoadWorld).toHaveBeenCalledWith(newer)
  })
})
