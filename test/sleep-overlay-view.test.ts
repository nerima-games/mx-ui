// @vitest-environment jsdom
import { messageText as text, quantity as count } from '../src/application/screen-text'
import { describe, expect, it, vi } from 'vitest'
import { PALETTE_VAR } from '../src/application/palette-css'
import { SCRIM_ALPHA } from '../src/domain/palette-tokens'
import { SCREEN_STRINGS } from '../src/screens/strings'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createSleepOverlayView } from '../src/application/sleep-overlay-view'

const sleeping = (progress: number) => ({ progress: count(progress), secs: count(5), state: 'sleeping' } as const)
const waiting = { asleep: count(1), awake: text('Sam, Riley'), state: 'waiting', total: count(3) } as const

const mount = () => {
  document.body.replaceChildren()
  const wake = vi.fn()
  return { view: createSleepOverlayView(document, document.body, { wake }), wake }
}
const root = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-screen="S18"]')
const part = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const REASONS = [
  ['NotNight', 'sleep.no.notNight'],
  ['TooFar', 'sleep.no.tooFar'],
  ['Obstructed', 'sleep.no.obstructed'],
  ['WrongDimension', 'sleep.no.dimension'],
] as const

describe('sleep overlay view', () => {
  it('darkens the screen from 0.4 to 0.9 and fills the bar while sleeping', () => {
    const { view } = mount()
    view.render(sleeping(0))
    expect(root()?.getAttribute('data-screen-state')).toBe('sleeping')
    expect(document.getElementById('S18-title')?.textContent).toBe(SCREEN_STRINGS['sleep.sleeping'].en)
    expect(part('note-S18')?.textContent).toBe('Morning comes after 5 seconds · Respawn point set to this bed')
    expect(Number(part('veil-S18')?.style.opacity) * SCRIM_ALPHA).toBeCloseTo(0.4, 5)
    view.render(sleeping(1))
    expect(Number(part('veil-S18')?.style.opacity) * SCRIM_ALPHA).toBeCloseTo(0.9, 5)
    view.render(sleeping(0.5))
    expect(Number(part('veil-S18')?.style.opacity) * SCRIM_ALPHA).toBeCloseTo(0.65, 5)
    const bar = document.querySelector('[role="progressbar"]')
    expect(bar?.getAttribute('aria-valuenow')).toBe('50')
    expect(bar?.getAttribute('aria-valuemax')).toBe('100')
    expect(bar?.getAttribute('aria-labelledby')).toBe('S18-title')
    expect(bar?.firstElementChild?.getAttribute('style')).toContain('width: 50%')
    view.render(sleeping(0.666))
    expect(bar?.getAttribute('aria-valuenow')).toBe('67')
    view.render(sleeping(7))
    expect(bar?.getAttribute('aria-valuenow')).toBe('100')
  })

  it('shows who is asleep and who is awake while waiting, without the bar or the respawn note', () => {
    const { view } = mount()
    view.render(waiting)
    expect(root()?.getAttribute('data-screen-state')).toBe('waiting')
    expect(document.getElementById('S18-title')?.textContent).toBe(SCREEN_STRINGS['sleep.waiting'].en)
    expect(part('count-S18')?.textContent).toBe('1 / 3 players sleeping')
    expect(part('awake-S18')?.textContent).toBe('Morning comes when everyone sleeps (Sam, Riley still awake)')
    expect(part('count-S18')?.nextElementSibling).toBe(part('awake-S18'))
    expect(part('count-S18')?.hidden).toBe(false)
    expect(part('note-S18')?.hidden).toBe(true)
    expect(document.querySelector<HTMLElement>('[role="progressbar"]')?.hidden).toBe(true)
    expect(Number(part('veil-S18')?.style.opacity) * SCRIM_ALPHA).toBeCloseTo(0.9, 5)
    view.render(sleeping(0.2))
    expect(part('count-S18')?.hidden).toBe(true)
    expect(part('awake-S18')?.hidden).toBe(true)
    expect(part('note-S18')?.hidden).toBe(false)
  })

  it.each(REASONS)('says why the bed cannot be used for %s in an alert and opens no overlay', (reason, key) => {
    const { view } = mount()
    view.render({ block: { reason }, state: 'blocked' })
    const toast = part('toast-S18')
    expect(root()?.getAttribute('data-screen-state')).toBe('blocked')
    expect(toast?.getAttribute('role')).toBe('alert')
    expect(toast?.hidden).toBe(false)
    expect(toast?.textContent).toBe(SCREEN_STRINGS[key].en)
    expect(document.querySelector<HTMLElement>('[role="dialog"]')?.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
  })

  it('puts the monster radius into the sentence, in both languages', () => {
    const { view } = mount()
    view.render({ block: { radius: count(8), reason: 'MonstersNearby' }, state: 'blocked' })
    expect(part('toast-S18')?.textContent).toBe("You can't sleep with monsters nearby (defeat or leave those within 8 blocks)")
    applyUiLanguage(document.body, 'ja')
    expect(part('toast-S18')?.textContent).toBe('近くに敵がいるため眠れません（8 ブロック以内の敵を倒すか、離れてください）')
  })

  it('takes focus once when the overlay opens, never for a toast, and keeps it on re-render', () => {
    const { view } = mount()
    const spy = vi.spyOn(HTMLElement.prototype, 'focus')
    view.render({ block: { reason: 'NotNight' }, state: 'blocked' })
    expect(spy).not.toHaveBeenCalled()
    view.render(sleeping(0))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith({ preventScroll: true })
    expect(document.activeElement).toBe(part('btn-S18-wake'))
    spy.mockClear()
    view.render(sleeping(0.5))
    view.render(waiting)
    expect(spy).not.toHaveBeenCalled()
    view.render({ block: { reason: 'NotNight' }, state: 'blocked' })
    view.render(sleeping(0))
    expect(spy).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })

  it('wakes on click, reports the sleeping tag only while the overlay is open, and hides on reset', () => {
    const { view, wake } = mount()
    expect(view.overlayTags()).toEqual([])
    view.render(sleeping(0))
    expect(view.overlayTags()).toEqual(['sleeping'])
    expect(part('btn-S18-wake')?.textContent).toBe(SCREEN_STRINGS['sleep.wake'].en)
    part('btn-S18-wake')?.click()
    expect(wake).toHaveBeenCalledTimes(1)
    view.render(waiting)
    expect(view.overlayTags()).toEqual(['sleeping'])
    view.render(undefined)
    expect(root()?.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
    view.render(sleeping(0))
    view.destroy()
    expect(root()?.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
  })

  it('paints a dark veil, a solid toast, and a styled wake button inside the safe area', () => {
    const { view } = mount()
    view.render(sleeping(0.3))
    expect(part('veil-S18')?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.scrim)
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')
    expect(dialog?.style.minHeight).toContain('--mx-ui-safe-area-top')
    expect(dialog?.style.minHeight).toContain('--mx-ui-safe-area-bottom')
    expect(dialog?.getAttribute('aria-labelledby')).toBe('S18-title')
    expect(dialog?.getAttribute('aria-modal')).toBe('true')
    expect(part('btn-S18-wake')?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.surfaceRaised)
    expect(part('btn-S18-wake')?.style.minHeight).toBe('56px')
    expect(part('toast-S18')?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.scrim)
    expect(document.getElementById('S18-title')?.style.fontFamily).toContain('DotGothic16')
  })
})
