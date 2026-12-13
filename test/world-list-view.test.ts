import { JSDOM } from 'jsdom'
import { Schema } from 'effect'
import { ScreenIndexSchema, ScreenNumberSchema } from '../src/screens/values'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createWorldListView } from '../src/application/world-list-view'
import { SCREEN_STRINGS } from '../src/screens/strings'
import { asWorldId, asWorldNameText } from './helpers/ui3-brand-values'

const index = Schema.decodeUnknownSync(ScreenIndexSchema)
const number = Schema.decodeUnknownSync(ScreenNumberSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)

describe('world list', () => {
  it('routes row actions and updates storage and removed worlds', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const actions = { play: vi.fn(), remove: vi.fn(), exportWorld: vi.fn(), create: vi.fn(), back: vi.fn(), rename: vi.fn(), duplicate: vi.fn(), importWorld: vi.fn() }
    const view = createWorldListView(document, document.body, actions)
    const world = { sessionId: asWorldId('a'), name: asWorldNameText('First'), lastPlayed: number(1) }
    const later = { sessionId: asWorldId('b'), name: asWorldNameText('Later'), lastPlayed: number(2) }
    view.render([world, later], { used: index(30), total: index(100), worldBytes: index(10), persistenceGranted: true })
    const closedDelete = required(document.querySelector<HTMLElement>('[role="alertdialog"]'))
    const closedName = required(closedDelete.querySelector<HTMLInputElement>('input'))
    closedName.dispatchEvent(new (required(document.defaultView).Event)('input'))
    required(closedDelete.querySelector<HTMLButtonElement>('[data-testid="btn-S03-confirm-delete"]')).dispatchEvent(new (required(document.defaultView).Event)('click'))
    required(closedDelete.querySelector<HTMLButtonElement>('button')).click()
    expect(actions.remove).not.toHaveBeenCalled()
    expect(actions.exportWorld).not.toHaveBeenCalled()
    const closedRename = required(document.querySelector<HTMLElement>('[role="dialog"]'))
    required(closedRename.querySelector<HTMLButtonElement>('button')).click()
    expect(actions.rename).not.toHaveBeenCalled()
    const rows = [...document.querySelectorAll('article')]
    expect(rows[0]?.textContent).toContain('Later')
    const row = required(rows[1])
    const buttons = row.querySelectorAll('button')
    buttons[0]?.click()
    buttons[1]?.click()
    buttons[4]?.click()
    expect(actions.play).toHaveBeenCalledWith(world)
    expect(actions.exportWorld).toHaveBeenCalledWith(world)
    expect(actions.duplicate).toHaveBeenCalledWith(world)
    buttons[3]?.click()
    const dialog = required(document.querySelector<HTMLElement>('[role="dialog"]'))
    const input = required(dialog.querySelector<HTMLInputElement>('input'))
    input.value = ' '
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(dialog.querySelector<HTMLButtonElement>('button')?.disabled).toBe(true)
    dialog.querySelector<HTMLButtonElement>('button')?.dispatchEvent(new (required(document.defaultView).Event)('click'))
    expect(actions.rename).not.toHaveBeenCalled()
    required(dialog.querySelectorAll<HTMLButtonElement>('button')[1]).click()
    expect(dialog.hidden).toBe(true)
    buttons[3]?.click()
    input.value = '  Renamed  '
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    required(dialog.querySelector<HTMLButtonElement>('button')).click()
    expect(actions.rename).toHaveBeenCalledWith(world, 'Renamed')
    expect(dialog.hidden).toBe(true)
    const meter = required(document.querySelector<HTMLElement>('[role="progressbar"]'))
    expect(meter.getAttribute('aria-valuenow')).toBe('30')
    view.render([later], { used: index(1), total: index(0), worldBytes: index(0), persistenceGranted: true })
    expect(row.hidden).toBe(true)
    expect(meter.getAttribute('aria-valuenow')).toBe('0')
    required([...document.querySelectorAll('button')].find((button) => button.textContent === 'Import from File')).click()
    expect(actions.importWorld).toHaveBeenCalledTimes(1)
    applyUiLanguage(document.body, 'ja')
    expect(document.body.textContent).toContain(SCREEN_STRINGS['worlds.search'].ja)
    expect(dialog.getAttribute('aria-label')).toBe(SCREEN_STRINGS['worlds.renameDialog'].ja)
    expect(input.getAttribute('aria-label')).toBe(SCREEN_STRINGS['worlds.worldName'].ja)
    expect(closedDelete.getAttribute('aria-label')).toBe(SCREEN_STRINGS['worlds.deleteDialog'].ja)
    view.destroy()
    expect(document.querySelector('[data-screen="S03"]')?.hasAttribute('hidden')).toBe(true)
  })

  it('shows access restrictions and requires the exact name before deleting', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const play = vi.fn()
    const remove = vi.fn()
    const exportWorld = vi.fn()
    const view = createWorldListView(document, document.body, { play, remove, exportWorld, create: vi.fn(), back: vi.fn() })
    const worlds = [
      { sessionId: asWorldId('a'), name: asWorldNameText('かな'), access: 'needs-recovery' as const, playTime: message('2 hours') },
      { sessionId: asWorldId('b'), name: asWorldNameText('Locked'), access: 'locked' as const },
      { sessionId: asWorldId('c'), name: asWorldNameText('New'), access: 'too-new' as const },
      { sessionId: asWorldId('d'), name: asWorldNameText('Old'), access: 'upgrade' as const },
      { sessionId: asWorldId('e'), name: asWorldNameText('Ready') },
    ]
    view.render(worlds)
    const rows = [...document.querySelectorAll('article')]
    applyUiLanguage(document.body, 'ja')
    expect(rows[2]?.textContent).toContain('この版では開けません')
    applyUiLanguage(document.body, 'en')
    expect(rows).toHaveLength(5)
    expect(rows[0]?.textContent).toContain('Recover and Play')
    expect(rows[1]?.querySelector('button')?.disabled).toBe(true)
    rows[1]?.querySelector('button')?.dispatchEvent(new (required(document.defaultView).Event)('click'))
    expect(play).not.toHaveBeenCalled()
    expect(rows[2]?.querySelector('button')?.disabled).toBe(true)
    expect(rows[3]?.textContent).toContain('Convert and Play')
    rows[0]?.querySelectorAll('button')[2]?.click()
    const confirm = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S03-confirm-delete"]'))
    const input = required(document.querySelector<HTMLInputElement>('[data-testid="input-S03-confirm-name"]'))
    expect(confirm.disabled).toBe(true)
    expect(document.activeElement?.textContent).toBe('Cancel')
    document.activeElement?.dispatchEvent(new (required(document.defaultView).Event)('click'))
    expect(remove).not.toHaveBeenCalled()
    rows[0]?.querySelectorAll('button')[2]?.click()
    confirm.dispatchEvent(new (required(document.defaultView).Event)('click'))
    expect(remove).not.toHaveBeenCalled()
    const dialog = required(document.querySelector('[role="alertdialog"]'))
    expect(dialog.textContent).toContain('Delete "かな"?')
    expect(dialog.textContent).toContain('2 hours of progress')
    Array.from(dialog.querySelectorAll('button')).find((button) => button.textContent === 'Export')?.click()
    expect(exportWorld).toHaveBeenCalledWith(worlds[0])
    input.value = 'かな'
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(confirm.disabled).toBe(false)
    confirm.click()
    expect(remove).toHaveBeenCalledWith(worlds[0])
    const search = required(document.querySelector<HTMLInputElement>('[data-testid="input-S03-search"]'))
    search.value = 'カナ'
    search.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(rows[0]?.hidden).toBe(false)
    expect(rows[1]?.hidden).toBe(true)
    view.render(worlds, { used: index(95), total: index(100), worldBytes: index(50), persistenceGranted: false })
    const meter = required(document.querySelector<HTMLElement>('[role="progressbar"]'))
    expect(meter.hidden).toBe(false)
    expect(meter.getAttribute('aria-valuenow')).toBe('95')
    expect(meter.firstElementChild).toHaveProperty('style.backgroundColor', 'rgb(242, 169, 59)')
    for (const [used, color] of [[89, 'rgb(108, 194, 74)'], [90, 'rgb(242, 169, 59)']] as const) {
      view.render(worlds, { used: index(used), total: index(100), worldBytes: index(50), persistenceGranted: true })
      expect(meter.firstElementChild).toHaveProperty('style.backgroundColor', color)
    }
    view.render(worlds)
    expect(meter.hidden).toBe(true)
  })
})
