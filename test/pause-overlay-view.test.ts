// @vitest-environment jsdom
import { messageText as text } from '../src/application/screen-text'
import { describe, expect, it, vi } from 'vitest'
import { PALETTE_VAR } from '../src/application/palette-css'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createPauseOverlayView } from '../src/application/pause-overlay-view'
import { SCREEN_STRINGS } from '../src/screens/strings'

const world = { details: text('Survival · Normal · Day 3'), lastSaved: text('3 seconds ago'), name: text('First World') }
const single = { multiplayer: false, participants: [], relockFailed: false, world }
const together = { ...single, multiplayer: true, participants: [text('Alex'), text('Sam')] }

const callbacks = () => ({ copyAddress: vi.fn(), openHowToPlay: vi.fn(), openSettings: vi.fn(), quit: vi.fn(), resume: vi.fn() })
const mount = (spies = callbacks()) => {
  document.body.replaceChildren()
  return { spies, view: createPauseOverlayView(document, document.body, spies) }
}
const root = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-screen="S07"]')
const button = (name: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="btn-S07-${name}"]`)
const networkPanel = (): HTMLElement | null | undefined =>
  [...document.querySelectorAll('p')].find((line) => line.textContent === SCREEN_STRINGS['pause.mpNote'].en)?.parentElement
const relock = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-testid="relock-S07"]')

describe('pause overlay view', () => {
  it('orders the resume action before the secondary actions', () => {
    const { view } = mount()
    view.render(together)
    expect([...document.querySelectorAll('[data-testid^="btn-S07-"]')].map((element) => element.getAttribute('data-testid'))).toEqual([
      'btn-S07-resume', 'btn-S07-settings', 'btn-S07-howToPlay', 'btn-S07-copyAddress', 'btn-S07-quit',
    ])
  })
  it('shows the single player menu with the world and no multiplayer parts', () => {
    const { view } = mount()
    expect(root()?.hidden).toBe(true)
    view.render(single)
    expect(root()?.hidden).toBe(false)
    expect(root()?.getAttribute('data-screen-state')).toBe('default')
    expect(document.getElementById('S07-title')?.textContent).toBe(SCREEN_STRINGS['pause.title'].en)
    expect(button('quit')?.textContent).toBe(SCREEN_STRINGS['pause.saveQuit'].en)
    expect(button('copyAddress')?.hidden).toBe(true)
    expect(document.body.textContent).toContain('First World')
    expect(document.body.textContent).toContain('Survival · Normal · Day 3')
    expect(document.body.textContent).toContain('✓ Last saved 3 seconds ago (autosaves every 5 seconds)')
    expect(document.body.textContent).toContain(SCREEN_STRINGS['common.keyHintEsc'].en)
    expect(networkPanel()?.hidden).toBe(true)
    expect(relock()?.hidden).toBe(true)
  })

  it('shows the multiplayer title, the disconnect label, the time note, and the participants', () => {
    const { view } = mount()
    view.render(together)
    expect(root()?.getAttribute('data-screen-state')).toBe('multiplayer')
    expect(document.getElementById('S07-title')?.textContent).toBe(SCREEN_STRINGS['pause.titleMp'].en)
    expect(button('quit')?.textContent).toBe(SCREEN_STRINGS['pause.disconnect'].en)
    expect(button('copyAddress')?.hidden).toBe(false)
    expect(button('copyAddress')?.textContent).toBe(SCREEN_STRINGS['pause.copyAddress'].en)
    expect(document.body.textContent).toContain(SCREEN_STRINGS['pause.mpNote'].en)
    expect(document.body.textContent).toContain('Alex · Sam')
    expect(networkPanel()?.hidden).toBe(false)
    view.render(single)
    expect(networkPanel()?.hidden).toBe(true)
    expect(button('copyAddress')?.hidden).toBe(true)
    expect(document.getElementById('S07-title')?.textContent).toBe(SCREEN_STRINGS['pause.title'].en)
  })

  it('announces a refused pointer lock under the heading and clears it when the lock succeeds', () => {
    const { view } = mount()
    view.render({ ...single, relockFailed: true })
    expect(root()?.getAttribute('data-screen-state')).toBe('relockFailed')
    expect(relock()?.hidden).toBe(false)
    expect(relock()?.getAttribute('role')).toBe('alert')
    expect(relock()?.textContent).toBe(SCREEN_STRINGS['pause.relockFailed'].en)
    expect(relock()?.style.color).toBe(PALETTE_VAR.statusWarn)
    view.render(single)
    expect(relock()?.hidden).toBe(true)
    expect(root()?.getAttribute('data-screen-state')).toBe('default')
  })

  it('makes the whole screen a resume target and routes each button to its callback', () => {
    const { spies, view } = mount()
    view.render(together)
    const surface = document.querySelector<HTMLElement>('[data-testid="surface-S07"]')
    expect(surface?.textContent).toBe(SCREEN_STRINGS['pause.clickAnywhereLabel'].en)
    expect(surface?.style.position).toBe('sticky')
    expect(surface?.style.width).toBe('100%')
    expect(surface?.getAttribute('tabindex')).toBe('-1')
    surface?.click()
    for (const name of ['resume', 'settings', 'howToPlay', 'copyAddress', 'quit']) { button(name)?.click() }
    expect(spies.resume).toHaveBeenCalledTimes(2)
    expect(spies.openSettings).toHaveBeenCalledTimes(1)
    expect(spies.openHowToPlay).toHaveBeenCalledTimes(1)
    expect(spies.copyAddress).toHaveBeenCalledTimes(1)
    expect(spies.quit).toHaveBeenCalledTimes(1)
  })

  it('lets clicks on the text fall through and keeps the controls clickable', () => {
    const { view } = mount()
    view.render(together)
    const cover = (element: Element | null | undefined): string | undefined => element?.parentElement?.style.pointerEvents
    expect(cover(document.getElementById('S07-title'))).toBe('none')
    expect(cover(button('resume'))).toBe('none')
    expect(button('resume')?.style.pointerEvents).toBe('auto')
    expect(button('quit')?.style.pointerEvents).toBe('auto')
  })

  it('has a translucent pause ground inside the safe area and styled buttons', () => {
    const { view } = mount()
    view.render(single)
    expect(root()?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.pauseScrim)
    expect(root()?.style.height).toContain('--mx-ui-safe-area-top')
    expect(root()?.style.height).toContain('--mx-ui-safe-area-bottom')
    expect(root()?.getAttribute('aria-labelledby')).toBe('S07-title')
    expect(root()?.getAttribute('aria-modal')).toBe('true')
    for (const name of ['resume', 'settings', 'howToPlay', 'quit']) {
      expect(button(name)?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.surfaceRaised)
      expect(Number.parseInt(button(name)?.style.minHeight ?? '0', 10)).toBeGreaterThanOrEqual(56)
    }
    expect(button('resume')?.style.minHeight).toBe('60px')
    expect(document.getElementById('S07-title')?.style.fontFamily).toContain('DotGothic16')
  })

  it('focuses the resume button once without scrolling and keeps focus on re-render', () => {
    const { view } = mount()
    const spy = vi.spyOn(HTMLElement.prototype, 'focus')
    view.render(single)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith({ preventScroll: true })
    expect(document.activeElement).toBe(button('resume'))
    button('settings')?.focus()
    spy.mockClear()
    view.render(together)
    expect(spy).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(button('settings'))
    view.render(undefined)
    view.render(single)
    expect(spy).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })

  it('reports the pause overlay to the observer only while shown, and follows the language', () => {
    const { view } = mount()
    expect(view.overlayTags()).toEqual([])
    view.render(single)
    expect(view.overlayTags()).toEqual(['pause'])
    applyUiLanguage(document.body, 'ja')
    expect(button('resume')?.textContent).toBe(SCREEN_STRINGS['pause.resume'].ja)
    expect(document.getElementById('S07-title')?.textContent).toBe(SCREEN_STRINGS['pause.title'].ja)
    expect(document.body.textContent).toContain('✓ 最後の保存 3 seconds ago（自動保存は 5 秒ごと）')
    view.render(undefined)
    expect(view.overlayTags()).toEqual([])
    expect(root()?.hidden).toBe(true)
    view.render(single)
    view.destroy()
    expect(root()?.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
  })
})
