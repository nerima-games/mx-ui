import { JSDOM } from 'jsdom'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { createWorldListView } from '../src/application/world-list-view'
import { asWorldId, asWorldNameText } from './helpers/ui3-brand-values'

describe('world list', () => {
  it('shows access restrictions and requires the exact name before deleting', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const play = vi.fn()
    const remove = vi.fn()
    const exportWorld = vi.fn()
    const view = createWorldListView(document, document.body, { play, remove, exportWorld, create: vi.fn(), back: vi.fn() })
    const worlds = [
      { sessionId: asWorldId('a'), name: asWorldNameText('かな'), access: 'needs-recovery' as const, playTime: '2 hours' },
      { sessionId: asWorldId('b'), name: asWorldNameText('Locked'), access: 'locked' as const },
      { sessionId: asWorldId('c'), name: asWorldNameText('New'), access: 'too-new' as const },
      { sessionId: asWorldId('d'), name: asWorldNameText('Old'), access: 'upgrade' as const },
      { sessionId: asWorldId('e'), name: asWorldNameText('Ready') },
    ]
    view.render(worlds)
    const rows = [...document.querySelectorAll('article')]
    expect(rows).toHaveLength(5)
    expect(rows[0]?.textContent).toContain('Recover and Play')
    expect(rows[1]?.querySelector('button')?.disabled).toBe(true)
    expect(rows[2]?.querySelector('button')?.disabled).toBe(true)
    expect(rows[3]?.textContent).toContain('Convert and Play')
    rows[0]?.querySelectorAll('button')[2]?.click()
    const confirm = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S03-confirm-delete"]'))
    const input = required(document.querySelector<HTMLInputElement>('[data-testid="input-S03-confirm-name"]'))
    expect(confirm.disabled).toBe(true)
    expect(document.activeElement?.textContent).toBe('Cancel')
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
    view.render(worlds, { used: 95, total: 100, worldBytes: 50, persistenceGranted: false })
    const meter = required(document.querySelector<HTMLElement>('[role="progressbar"]'))
    expect(meter.hidden).toBe(false)
    expect(meter.getAttribute('aria-valuenow')).toBe('95')
    expect(meter.firstElementChild).toHaveProperty('style.backgroundColor', 'rgb(242, 169, 59)')
    view.render(worlds)
    expect(meter.hidden).toBe(true)
  })
})
