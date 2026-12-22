// @vitest-environment jsdom
import { messageText as text, quantity as count } from '../src/application/screen-text'
import { type ChatLine, type MultiplayerOverlayModel, type Participant, createMultiplayerOverlayView } from '../src/application/multiplayer-overlay-view'
import { describe, expect, it, vi } from 'vitest'
import { PALETTE_VAR } from '../src/application/palette-css'
import { SCREEN_STRINGS } from '../src/screens/strings'
import { applyUiLanguage } from '../src/application/ui-localization'

const line = (overrides: Partial<ChatLine> = {}): ChatLine => ({ failed: false, name: text('Sam'), text: text('hello'), tone: 'player', ...overrides })
const typing = (lines: ReadonlyArray<ChatLine> = [], rateLimited = false): MultiplayerOverlayModel => ({ lines, rateLimited, state: 'typing' })
const PARTICIPANTS = [
  { host: true, name: text('Sam'), respawning: false, you: false },
  { host: false, name: text('Alex'), respawning: false, you: true },
  { host: false, name: text('Riley'), respawning: true, you: false },
] as const
const list = (latency: number, participants: ReadonlyArray<Participant> = PARTICIPANTS): MultiplayerOverlayModel => ({
  latency: count(latency),
  max: count(8),
  participants,
  server: text('Friends'),
  state: 'playerList',
})

const mount = () => {
  document.body.replaceChildren()
  const callbacks = { close: vi.fn(), quitToTitle: vi.fn(), reconnectNow: vi.fn(), retry: vi.fn(), send: vi.fn() }
  return { callbacks, view: createMultiplayerOverlayView(document, document.body, callbacks) }
}
const part = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const input = (): HTMLInputElement => document.querySelector('input') ?? document.createElement('input')
const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, ...init })
  input().dispatchEvent(event)
  return event
}
const type = (value: string): void => { input().value = value; input().dispatchEvent(new Event('input')) }
const rows = (): ReadonlyArray<HTMLElement> => Array.from(document.querySelectorAll<HTMLElement>('[role="log"] > li'))
const visibleRows = (): ReadonlyArray<HTMLElement> => rows().filter((row) => !row.hidden)

describe('multiplayer overlay view: chat', () => {
  it('lists the history, colours a name by its hash and a system line by its tone', () => {
    const { view } = mount()
    view.render(typing([line(), line({ name: text('Sam'), text: text('again') }), line({ name: text('Riley') }), line({ text: text('Riley joined'), tone: 'join' }), line({ text: text('Sam died'), tone: 'death' }), line({ text: text('Got an advancement'), tone: 'progress' })]))
    const spans = (index: number) => visibleRows()[index]?.querySelectorAll('span') ?? []
    expect(visibleRows()).toHaveLength(6)
    expect(spans(0)[1]?.textContent).toBe('hello')
    expect(spans(0)[0]?.style.color).toBe(spans(1)[0]?.style.color)
    expect(spans(0)[0]?.style.color).toMatch(/^var\(--mx-ui-player-name-[1-8]\)$/)
    expect(spans(3)[0]?.hidden).toBe(true)
    expect(spans(3)[1]?.style.color).toBe(PALETTE_VAR.statusWarn)
    expect(spans(4)[1]?.style.color).toBe(PALETTE_VAR.statusAlert)
    expect(spans(5)[1]?.style.color).toBe(PALETTE_VAR.inkMuted)
    expect(spans(2)[1]?.style.color).toBe(PALETTE_VAR.screenText)
  })

  it('spreads different names over the eight colours', () => {
    const { view } = mount()
    const names = [...'abcdefghijklmnopqrstuvwxyz']
    view.render(typing(names.map((name) => line({ name: text(name) }))))
    const colors = new Set(visibleRows().map((row) => row.querySelector('span')?.style.color))
    expect([...colors].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((index) => `var(--mx-ui-player-name-${index})`).sort())
  })

  it('hides rows the model no longer has and reuses them when lines return', () => {
    const { view } = mount()
    view.render(typing([line(), line(), line()]))
    view.render(typing([line({ text: text('only') })]))
    expect(visibleRows()).toHaveLength(1)
    expect(rows()).toHaveLength(3)
    view.render(typing([line(), line()]))
    expect(visibleRows()).toHaveLength(2)
    expect(rows()).toHaveLength(3)
  })

  it('offers a retry on a failed line that reports the line index', () => {
    const { callbacks, view } = mount()
    view.render(typing([line(), line({ failed: true })]))
    expect(part('btn-S19-retry-0')?.hidden).toBe(true)
    expect(part('btn-S19-retry-1')?.hidden).toBe(false)
    expect(part('btn-S19-retry-1')?.textContent).toBe(SCREEN_STRINGS['chat.sendFailed'].en)
    part('btn-S19-retry-1')?.click()
    expect(callbacks.retry).toHaveBeenCalledWith(1)
  })

  it('labels the input and counts what is typed', () => {
    const { view } = mount()
    view.render(typing())
    expect(input().hasAttribute('maxlength')).toBe(false)
    expect(document.getElementById(input().getAttribute('aria-labelledby') ?? '')?.textContent).toBe('To everyone')
    expect(document.querySelector('[role="log"]')?.getAttribute('aria-live')).toBe('polite')
    expect(input().parentElement?.textContent).toContain('0/256')
    type('hello')
    expect(input().parentElement?.textContent).toContain('5/256')
  })

  it('counts and limits the chat by grapheme, not by UTF-16 unit', () => {
    const { view } = mount()
    view.render(typing())
    type('😀'.repeat(200))
    expect(input().parentElement?.textContent).toContain('200/256')
    expect(input().value).toBe('😀'.repeat(200))
    type('👨‍👩‍👧'.repeat(256))
    expect(input().parentElement?.textContent).toContain('256/256')
    expect(input().value).toBe('👨‍👩‍👧'.repeat(256))
    type('か\u3099'.repeat(300))
    expect(input().value).toBe('か\u3099'.repeat(256))
    type('a'.repeat(257))
    expect(input().value).toBe('a'.repeat(256))
    type('a'.repeat(300))
    expect(input().value).toBe('a'.repeat(256))
    expect(input().parentElement?.textContent).toContain('256/256')
  })

  it('paints a scrim behind every chat line, the input row, and the slow-down note', () => {
    const { view } = mount()
    view.render(typing([line()]))
    const grounds = [document.querySelector('[role="log"] li'), input().parentElement, document.querySelector('[role="log"] ~ [role="status"]')]
    expect(grounds.map((element) => (element instanceof HTMLElement ? element.style.backgroundColor : ''))).toEqual([PALETTE_VAR.scrim, PALETTE_VAR.scrim, PALETTE_VAR.scrim])
  })

  it('focuses the input once when chat opens', () => {
    const { view } = mount()
    view.render(typing())
    expect(document.activeElement).toBe(input())
    input().blur()
    view.render(typing([line()]))
    expect(document.activeElement).not.toBe(input())
  })

  it('shows the slow-down notice only when the server refused a message', () => {
    const { view } = mount()
    view.render(typing())
    const notice = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="log"] ~ [role="status"]')
    expect(notice()?.hidden).toBe(true)
    view.render(typing([], true))
    expect(notice()?.hidden).toBe(false)
    expect(notice()?.textContent).toBe(SCREEN_STRINGS['chat.slowDown'].en)
  })

  it('sends a trimmed message on Enter and clears the input', () => {
    const { callbacks, view } = mount()
    view.render(typing())
    type('  hello there  ')
    const event = press('Enter')
    expect(callbacks.send).toHaveBeenCalledExactlyOnceWith('hello there')
    expect(event.defaultPrevented).toBe(true)
    expect(input().value).toBe('')
    expect(input().parentElement?.textContent).toContain('0/256')
  })

  it('sends nothing for an empty or blank input', () => {
    const { callbacks, view } = mount()
    view.render(typing())
    press('Enter')
    type('   ')
    press('Enter')
    expect(callbacks.send).not.toHaveBeenCalled()
    expect(input().value).toBe('   ')
  })

  it('does not send while an IME is composing', () => {
    const { callbacks, view } = mount()
    view.render(typing())
    type('にほん')
    const event = press('Enter', { isComposing: true })
    expect(callbacks.send).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
    press('Enter', { keyCode: 229 })
    expect(callbacks.send).not.toHaveBeenCalled()
    press('Escape', { isComposing: true })
    expect(callbacks.close).not.toHaveBeenCalled()
  })

  it('closes on Escape and keeps the draft', () => {
    const { callbacks, view } = mount()
    view.render(typing())
    type('half a thought')
    const event = press('Escape')
    expect(callbacks.close).toHaveBeenCalledOnce()
    expect(event.defaultPrevented).toBe(true)
    expect(input().value).toBe('half a thought')
  })

  it('recalls earlier messages with the arrows and restores the draft', () => {
    const { view } = mount()
    view.render(typing())
    for (const message of ['one', 'two', 'three']) { type(message); press('Enter') }
    type('draft')
    press('ArrowUp')
    expect(input().value).toBe('three')
    press('ArrowUp')
    press('ArrowUp')
    expect(input().value).toBe('one')
    press('ArrowUp')
    expect(input().value).toBe('one')
    press('ArrowDown')
    expect(input().value).toBe('two')
    press('ArrowDown')
    press('ArrowDown')
    expect(input().value).toBe('draft')
    press('ArrowDown')
    expect(input().value).toBe('draft')
  })

  it('remembers the last twenty messages only', () => {
    const { view } = mount()
    view.render(typing())
    for (let index = 1; index <= 25; index += 1) { type(`m${index}`); press('Enter') }
    for (let index = 0; index < 30; index += 1) { press('ArrowUp') }
    expect(input().value).toBe('m6')
  })
})

describe('multiplayer overlay view: player list', () => {
  it('titles the list with the server and the head count and marks you, the host and a respawning player', () => {
    const { view } = mount()
    view.render(list(40))
    expect(document.getElementById('S19-players-title')?.textContent).toBe('Friends · 3 / 8 players')
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-screen="S19"] ul > li'))
    expect(items).toHaveLength(3)
    const label = (item: HTMLElement | undefined, index: number): HTMLElement | undefined => Array.from(item?.querySelectorAll<HTMLElement>(':scope > div > span') ?? [])[index]
    expect(label(items[0], 0)?.textContent).toBe('Sam')
    expect(label(items[0], 1)?.hidden).toBe(true)
    expect(label(items[0], 2)?.hidden).toBe(false)
    expect(label(items[0], 2)?.textContent).toBe('Host')
    expect(label(items[1], 1)?.hidden).toBe(false)
    expect(label(items[1], 1)?.textContent).toBe('(you)')
    expect(label(items[2], 3)?.hidden).toBe(false)
    expect(label(items[2], 3)?.textContent).toBe('Respawning')
  })

  it('hides the rows of players who left', () => {
    const { view } = mount()
    view.render(list(40))
    view.render(list(40, [{ host: true, name: text('Sam'), respawning: false, you: true }]))
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-screen="S19"] ul > li'))
    expect(items.map((item) => item.hidden)).toEqual([false, true, true])
  })

  it('shows the quality of your own connection only, never one per participant', () => {
    const { view } = mount()
    view.render(list(40))
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-screen="S19"] ul > li'))
    const quality = (item: HTMLElement | undefined): HTMLElement | null => item?.querySelector<HTMLElement>(':scope > div > span:last-child') ?? null
    expect(quality(items[0])?.hidden).toBe(true)
    expect(quality(items[1])?.hidden).toBe(false)
    expect(quality(items[2])?.hidden).toBe(true)
    expect(document.body.textContent).not.toMatch(/\d\s*ms/)
  })

  it('bands your own latency by 150 and 400 ms with a shape as well as a colour', () => {
    const { view } = mount()
    const own = () => {
      const quality = document.querySelectorAll<HTMLElement>('[data-screen="S19"] ul > li')[1]?.querySelector<HTMLElement>(':scope > div > span:last-child')
      const [glyph, lag] = Array.from(quality?.querySelectorAll<HTMLElement>('span') ?? [])
      return { color: glyph?.style.color, glyph: glyph?.textContent, lag: lag?.hidden, lagText: lag?.textContent }
    }
    view.render(list(149))
    expect(own()).toMatchObject({ color: PALETTE_VAR.statusOk, glyph: '●', lag: true })
    view.render(list(150))
    expect(own()).toMatchObject({ color: PALETTE_VAR.statusWarn, glyph: '▲', lag: true })
    view.render(list(399))
    expect(own()).toMatchObject({ color: PALETTE_VAR.statusWarn, glyph: '▲', lag: true })
    view.render(list(400))
    expect(own()).toMatchObject({ color: PALETTE_VAR.statusAlert, glyph: '■', lag: false, lagText: 'Lagging' })
  })
})

describe('multiplayer overlay view: connection', () => {
  it('warns about an unstable connection with the measured response time and opens no overlay', () => {
    const { view } = mount()
    view.render({ latency: count(620), state: 'unstable' })
    expect(part('unstable-S19')?.textContent).toBe('Unstable connection (620 ms). Movement may lag.')
    expect(part('unstable-S19')?.getAttribute('role')).toBe('status')
    expect(part('unstable-S19')?.hidden).toBe(false)
    expect(view.overlayTags()).toEqual([])
    expect(document.activeElement).toBe(document.body)
  })

  it('reports the retry count, the saved-progress note and two exits when disconnected', () => {
    const { callbacks, view } = mount()
    view.render({ attempt: count(2), gaveUp: false, state: 'disconnected' })
    const dialog = document.querySelector('[role="alertdialog"]')
    expect(dialog?.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(dialog?.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('Lost connection to the server')
    expect(dialog?.textContent).toContain('Reconnecting… attempt 2 of 5')
    expect(dialog?.textContent).toContain(SCREEN_STRINGS['net.lost.note'].en)
    expect(document.activeElement).toBe(part('btn-S19-reconnect'))
    part('btn-S19-reconnect')?.click()
    part('btn-S19-title')?.click()
    expect(callbacks.reconnectNow).toHaveBeenCalledOnce()
    expect(callbacks.quitToTitle).toHaveBeenCalledOnce()
  })

  it('offers only the way back to the title after five failed attempts', () => {
    const { view } = mount()
    view.render({ attempt: count(5), gaveUp: true, state: 'disconnected' })
    expect(document.getElementById('S19-lost-title')?.textContent).toBe("Couldn't reconnect")
    expect(part('btn-S19-reconnect')?.hidden).toBe(true)
    expect(document.querySelector<HTMLElement>('[role="alertdialog"] p')?.hidden).toBe(true)
    expect(document.activeElement).toBe(part('btn-S19-title'))
  })
})

describe('multiplayer overlay view: states', () => {
  it('shows one panel per state and names the state on the root', () => {
    const { view } = mount()
    const shown = () => ({
      chat: document.querySelector<HTMLElement>('[role="log"]')?.parentElement?.hidden === false,
      dialog: document.querySelector<HTMLElement>('[role="alertdialog"]')?.hidden === false,
      list: document.getElementById('S19-players-title')?.parentElement?.hidden === false,
      unstable: part('unstable-S19')?.hidden === false,
    })
    const state = (): string | null | undefined => document.querySelector('[data-screen="S19"]')?.getAttribute('data-screen-state')
    view.render(typing())
    expect([state(), shown()]).toEqual(['typing', { chat: true, dialog: false, list: false, unstable: false }])
    view.render(list(10))
    expect([state(), shown()]).toEqual(['playerList', { chat: false, dialog: false, list: true, unstable: false }])
    view.render({ latency: count(700), state: 'unstable' })
    expect([state(), shown()]).toEqual(['unstable', { chat: false, dialog: false, list: false, unstable: true }])
    view.render({ attempt: count(1), gaveUp: false, state: 'disconnected' })
    expect([state(), shown()]).toEqual(['disconnected', { chat: false, dialog: true, list: false, unstable: false }])
  })

  it('never gives a toggled element an inline display, which would defeat its hidden attribute', () => {
    const { view } = mount()
    const models: ReadonlyArray<MultiplayerOverlayModel> = [typing([line()]), list(10), { latency: count(700), state: 'unstable' }, { attempt: count(1), gaveUp: true, state: 'disconnected' }]
    for (const model of models) {
      view.render(model)
      for (const element of document.querySelectorAll<HTMLElement>('[hidden]')) { expect(element.style.display, element.outerHTML.slice(0, 60)).toBe('') }
    }
    view.render(undefined)
    for (const element of document.querySelectorAll<HTMLElement>('[hidden]')) { expect(element.style.display, element.outerHTML.slice(0, 60)).toBe('') }
  })

  it('reports the chat, player list and disconnected overlays to the UI QA observer', () => {
    const { view } = mount()
    expect(view.overlayTags()).toEqual([])
    view.render(typing())
    expect(view.overlayTags()).toEqual(['chat'])
    view.render(list(10))
    expect(view.overlayTags()).toEqual(['playerList'])
    view.render({ latency: count(700), state: 'unstable' })
    expect(view.overlayTags()).toEqual([])
    view.render({ attempt: count(1), gaveUp: false, state: 'disconnected' })
    expect(view.overlayTags()).toEqual(['disconnected'])
    view.render(undefined)
    expect(view.overlayTags()).toEqual([])
  })

  it('hides on undefined and on destroy, and focuses again when chat reopens', () => {
    const { view } = mount()
    const root = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-screen="S19"]')
    expect(root()?.hidden).toBe(true)
    view.render(typing())
    expect(root()?.hidden).toBe(false)
    view.render(undefined)
    expect(root()?.hidden).toBe(true)
    input().blur()
    view.render(typing())
    expect(document.activeElement).toBe(input())
    view.destroy()
    expect(root()?.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
  })

  it('switches every string to Japanese', () => {
    const { view } = mount()
    view.render(list(40))
    applyUiLanguage(document.body, 'ja')
    expect(document.getElementById('S19-players-title')?.textContent).toBe('Friends · 3 / 8 人')
    view.render({ attempt: count(3), gaveUp: false, state: 'disconnected' })
    expect(document.getElementById('S19-lost-title')?.textContent).toBe('サーバとの接続が切れました')
    expect(part('btn-S19-reconnect')?.textContent).toBe('今すぐ再接続')
  })
})

describe('multiplayer overlay view: player list values the host may not have', () => {
  const title = (): string | null | undefined => document.getElementById('S19-players-title')?.textContent
  const marks = (): ReadonlyArray<boolean> => [...document.querySelectorAll<HTMLElement>('[aria-hidden="true"]')].map((glyph) => glyph.parentElement?.hidden === false)

  it('drops the capacity from the title without one', () => {
    const { view } = mount()
    view.render({ latency: count(40), participants: PARTICIPANTS, server: text('Friends'), state: 'playerList' })
    expect(title()).toBe('Friends · 3 players')
    applyUiLanguage(document.body, 'ja')
    expect(title()).toBe('Friends · 3 人')
  })

  it('marks only the rows that have a response time', () => {
    const { view } = mount()
    view.render(list(40, [{ ...PARTICIPANTS[0], latency: count(500) }, PARTICIPANTS[1], PARTICIPANTS[2]]))
    expect(marks()).toEqual([true, true, false])
  })
})
