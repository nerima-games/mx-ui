import { JSDOM } from 'jsdom'
import { Schema } from 'effect'
import { ScreenIndexSchema, ScreenNumberSchema } from '../src/screens/values'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createMultiplayerJoinView, type MultiplayerFailure } from '../src/application/multiplayer-join-view'

const index = Schema.decodeUnknownSync(ScreenIndexSchema)
const number = Schema.decodeUnknownSync(ScreenNumberSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)
const failures: ReadonlyArray<{ readonly value: MultiplayerFailure; readonly en: string; readonly ja: string }> = [
  { value: { tag: 'Timeout' }, en: "Couldn't connect", ja: '接続できませんでした' },
  { value: { tag: 'Refused' }, en: 'Server not found', ja: '見つかりません' },
  { value: { tag: 'DnsFailed' }, en: 'Server not found', ja: '見つかりません' },
  { value: { tag: 'InsecureContext' }, en: 'unencrypted', ja: '暗号化されていない' },
  { value: { tag: 'OriginRejected' }, en: "doesn't allow", ja: '許可していません' },
  { value: { tag: 'ProtocolMismatch', server: message('10'), client: message('11') }, en: 'Version mismatch', ja: 'バージョンが合いません' },
  { value: { tag: 'NameRejected', reason: message('Taken') }, en: "can't be used", ja: 'その表示名は使えません' },
  { value: { tag: 'Full', players: index(4), capacity: index(4) }, en: 'server is full', ja: '満員です' },
]

describe('multiplayer join view', () => {
  it('disables joining while connecting and shows servers without a response', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onJoin = vi.fn()
    const onBack = vi.fn()
    const view = createMultiplayerJoinView(document, document.body, { initial: { address: 'example.com', displayName: 'Alex' }, onJoin, onBack })
    const recent = [{ name: message('Offline'), address: message('offline.example'), players: index(0), capacity: index(4), pingMs: null }]
    view.render({ phase: 'connecting', attempt: index(1), step: 1, recent })
    const join = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S15-join"]'))
    expect(join.disabled).toBe(true)
    expect(document.body.textContent).toContain('Offline')
    join.dispatchEvent(new (required(document.defaultView).Event)('click'))
    expect(onJoin).not.toHaveBeenCalled()
    const hiddenRecent = required(document.querySelector<HTMLButtonElement>('button[hidden]'))
    hiddenRecent.click()
    expect(onJoin).not.toHaveBeenCalled()
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S15-back"]')).click()
    expect(onBack).toHaveBeenCalledTimes(1)
    view.render({ phase: 'idle', attempt: index(0), recent })
    const address = required(document.querySelector<HTMLInputElement>('[data-testid="input-S15-address"]'))
    address.value = 'bad host'
    address.dispatchEvent(new (required(document.defaultView).Event)('input'))
    applyUiLanguage(document.body, 'ja')
    expect(document.body.textContent).toContain('サーバのアドレスを host:port')
    view.destroy()
  })

  it('keeps entered values and describes every failure in both languages', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onJoin = vi.fn()
    const view = createMultiplayerJoinView(document, document.body, { initial: { address: 'example.invalid:25565', displayName: 'Alex' }, onJoin, onBack: vi.fn() })
    const address = document.querySelector<HTMLInputElement>('[data-testid="input-S15-address"]')
    const name = document.querySelector<HTMLInputElement>('[data-testid="input-S15-name"]')
    const join = document.querySelector<HTMLButtonElement>('[data-testid="btn-S15-join"]')
    expect(address).not.toBeNull()
    expect(name).not.toBeNull()
    for (const failure of failures) {
      view.render({ phase: 'idle', attempt: index(0), recent: [] })
      view.render({ phase: 'failed', attempt: index(1), protocol: index(11), recent: [], failure: failure.value })
      applyUiLanguage(document.body, 'en')
      expect(document.querySelector('[role="alert"]')?.textContent).toContain(failure.en)
      applyUiLanguage(document.body, 'ja')
      expect(document.querySelector('[role="alert"]')?.textContent).toContain(failure.ja)
      expect(document.body.textContent).toContain(`${failure.value.tag} · protocol 11 · 試行 1 回目`)
      expect(address?.value).toBe('example.invalid:25565')
      expect(name?.value).toBe('Alex')
      expect(document.activeElement).toBe(address)
    }
    join?.click()
    expect(onJoin).toHaveBeenCalledWith({ address: 'example.invalid:25565', displayName: 'Alex' })
  })

  it('validates inputs and reports version mismatch for recent servers', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createMultiplayerJoinView(document, document.body, { initial: { address: '', displayName: 'Al' }, onJoin: vi.fn(), onBack: vi.fn() })
    const address = required(document.querySelector<HTMLInputElement>('[data-testid="input-S15-address"]'))
    const name = required(document.querySelector<HTMLInputElement>('[data-testid="input-S15-name"]'))
    const join = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S15-join"]'))
    view.render({ phase: 'idle', attempt: index(0), recent: [{ name: message('Server'), address: message('server.example:25565'), players: index(1), capacity: index(4), pingMs: number(12), serverVersion: message('10'), clientVersion: message('11') }] })
    expect(join.disabled).toBe(true)
    expect(document.body.textContent).toContain('Version differs')
    const recent = Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('Server'))
    recent?.click()
    expect(address.value).toBe('server.example:25565')
    name.value = 'Alex'
    name.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(join.disabled).toBe(false)
    for (const [value, disabled] of [['ab', true], ['abc', false]] as const) {
      name.value = value
      name.dispatchEvent(new (required(document.defaultView).Event)('input'))
      expect(join.disabled).toBe(disabled)
    }
    address.value = 'bad host'
    address.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(join.disabled).toBe(true)
  })
})

describe('multiplayer join view: values the host may not have', () => {
  const mountJoin = () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createMultiplayerJoinView(document, document.body, { initial: { address: 'example.com', displayName: 'Alex' }, onJoin: vi.fn(), onBack: vi.fn() })
    return { document, view }
  }

  it('quotes the protocol of the host and leaves it out without one', () => {
    const { document, view } = mountJoin()
    view.render({ phase: 'failed', attempt: index(2), protocol: index(14), recent: [], failure: { tag: 'Timeout' } })
    expect(document.body.textContent).toContain('Timeout · protocol 14 · attempt 2')
    view.render({ phase: 'failed', attempt: index(3), recent: [], failure: { tag: 'Timeout' } })
    expect(document.body.textContent).toContain('Timeout · attempt 3')
    applyUiLanguage(document.body, 'ja')
    expect(document.body.textContent).toContain('Timeout · 試行 3 回目')
    expect(document.body.textContent).not.toContain('protocol')
  })

  it('has no recent-server heading until there is a server', () => {
    const { document, view } = mountJoin()
    view.render({ phase: 'idle', attempt: index(0), recent: [] })
    expect(required(document.querySelector<HTMLElement>('h2')).hidden).toBe(true)
    view.render({ phase: 'idle', attempt: index(0), recent: [{ name: message('Home'), address: message('home.example'), players: index(1), capacity: index(4), pingMs: null }] })
    expect(required(document.querySelector<HTMLElement>('h2')).hidden).toBe(false)
  })
})
