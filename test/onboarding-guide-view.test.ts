// @vitest-environment jsdom
import { messageText as text } from '../src/application/screen-text'
import { describe, expect, it } from 'vitest'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createOnboardingGuideView, type OnboardingGuideModel } from '../src/application/onboarding-guide-view'
import { SCREEN_STRINGS } from '../src/screens/strings'

const base: OnboardingGuideModel = {
  collapsed: false,
  done: { inventory: false, look: true, mine: false, move: true, pause: false },
  input: 'keyboard',
  jumpKey: text('Space'),
  keys: { inventory: text('E'), look: text('Mouse'), mine: text('LMB'), move: text('WASD'), pause: text('Esc') },
  overdue: false,
}
const row = (document: Document, action: string) => document.querySelector<HTMLElement>(`[data-testid="row-S05-${action}"]`)

const screenRoot = (document: Document): HTMLElement | null => document.querySelector<HTMLElement>('[data-screen="S05"]')

describe('onboarding guide view', () => {
  it('checks the tried actions, counts them, and reports them to the UI QA observer', () => {
    document.body.replaceChildren()
    const view = createOnboardingGuideView(document, document.body)
    expect(view.observation()).toEqual({ inventory: false, look: false, mine: false, move: false, pause: false })
    view.render(base)
    expect(screenRoot(document)?.hidden).toBe(false)
    expect(screenRoot(document)?.getAttribute('data-screen')).toBe('S05')
    expect(document.querySelector('[data-testid="count-S05"]')?.textContent).toBe('2 / 5')
    expect(row(document, 'look')?.getAttribute('aria-checked')).toBe('true')
    expect(row(document, 'mine')?.getAttribute('aria-checked')).toBe('false')
    expect(row(document, 'move')?.textContent).toContain('WASD to move, Space to jump')
    expect(view.observation()).toEqual({ inventory: false, look: true, mine: false, move: true, pause: false })
    expect(document.querySelector('[role="status"]')?.getAttribute('style') ?? '').toContain('display: none')
  })

  it('highlights only unfinished rows when overdue and shows the completion message at five', () => {
    document.body.replaceChildren()
    const view = createOnboardingGuideView(document, document.body)
    view.render({ ...base, overdue: true })
    expect(row(document, 'mine')?.style.outline).toContain('solid')
    expect(row(document, 'look')?.style.outline).toBe('none')
    const all = { inventory: true, look: true, mine: true, move: true, pause: true }
    view.render({ ...base, done: all })
    expect(document.querySelector('[role="status"]')?.textContent).toBe(SCREEN_STRINGS['onboarding.done'].en)
    expect(document.querySelector('[role="status"]')?.getAttribute('style') ?? '').toContain('display: block')
  })

  it('switches to touch wording, follows the language, and hides when collapsed or cleared', () => {
    document.body.replaceChildren()
    const view = createOnboardingGuideView(document, document.body)
    view.render({ ...base, input: 'touch' })
    expect(row(document, 'look')?.textContent).toContain(SCREEN_STRINGS['onboarding.touch.lookHow'].en)
    expect(row(document, 'inventory')?.textContent).toContain(SCREEN_STRINGS['onboarding.inventoryHow'].en)
    applyUiLanguage(document.body, 'ja')
    expect(row(document, 'move')?.textContent).toContain(SCREEN_STRINGS['onboarding.touch.moveHow'].ja)
    view.render({ ...base, collapsed: true })
    expect(screenRoot(document)?.hidden).toBe(true)
    view.render(base)
    view.render(undefined)
    expect(screenRoot(document)?.hidden).toBe(true)
    expect(view.observation().look).toBe(false)
    view.destroy()
    expect(screenRoot(document)?.hidden).toBe(true)
  })
})
