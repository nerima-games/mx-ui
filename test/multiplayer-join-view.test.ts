import { JSDOM } from 'jsdom'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createMultiplayerJoinView, type MultiplayerFailure } from '../src/application/multiplayer-join-view'

const failures: ReadonlyArray<{ readonly value: MultiplayerFailure; readonly en: string; readonly ja: string }> = [
  { value: { tag: 'Timeout' }, en: "Couldn't connect", ja: '接続できませんでした' },
  { value: { tag: 'Refused' }, en: 'Server not found', ja: '見つかりません' },
  { value: { tag: 'DnsFailed' }, en: 'Server not found', ja: '見つかりません' },
  { value: { tag: 'InsecureContext' }, en: 'unencrypted', ja: '暗号化されていない' },
  { value: { tag: 'OriginRejected' }, en: "doesn't allow", ja: '許可していません' },
  { value: { tag: 'ProtocolMismatch', server: '10', client: '11' }, en: 'Version mismatch', ja: 'バージョンが合いません' },
  { value: { tag: 'NameRejected', reason: 'Taken' }, en: "can't be used", ja: 'その表示名は使えません' },
  { value: { tag: 'Full', players: 4, capacity: 4 }, en: 'server is full', ja: '満員です' },
]

describe('multiplayer join view', () => {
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
      view.render({ phase: 'idle', attempt: 0, recent: [] })
      view.render({ phase: 'failed', attempt: 1, recent: [], failure: failure.value })
      applyUiLanguage(document.body, 'en')
      expect(document.querySelector('[role="alert"]')?.textContent).toContain(failure.en)
      applyUiLanguage(document.body, 'ja')
      expect(document.querySelector('[role="alert"]')?.textContent).toContain(failure.ja)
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
    view.render({ phase: 'idle', attempt: 0, recent: [{ name: 'Server', address: 'server.example:25565', players: 1, capacity: 4, pingMs: 12, serverVersion: '10', clientVersion: '11' }] })
    expect(join.disabled).toBe(true)
    expect(document.body.textContent).toContain('Version differs')
    const recent = Array.from(document.querySelectorAll('button')).find((button) => button.textContent?.includes('Server'))
    recent?.click()
    expect(address.value).toBe('server.example:25565')
    name.value = 'Alex'
    name.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(join.disabled).toBe(false)
    address.value = 'bad host'
    address.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(join.disabled).toBe(true)
  })
})
