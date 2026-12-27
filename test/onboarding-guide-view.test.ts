// @vitest-environment jsdom
import { messageText as text } from '../src/application/screen-text'
import { describe, expect, it } from 'vitest'
import { PALETTE_VAR } from '../src/application/palette-css'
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

  it('words the how-to lines around the buttons for gamepad input', () => {
    document.body.replaceChildren()
    const view = createOnboardingGuideView(document, document.body)
    const keys = { inventory: text('Back'), look: text('Right stick'), mine: text('RT'), move: text('Left stick'), pause: text('Start') }
    view.render({ ...base, input: 'gamepad', jumpKey: text('A'), keys })
    const how = (action: string) => row(document, action)?.querySelectorAll('span')[1]?.textContent
    expect(how('look')).toBe('Tilt Right stick')
    expect(how('mine')).toBe('Hold RT')
    expect(how('move')).toBe('Left stick to move, A to jump')
    applyUiLanguage(document.body, 'ja')
    expect(how('look')).toBe('Right stick を倒す')
    expect(how('mine')).toBe('RT を押し続ける')
  })

  it('drops the How to Play sentence only when the host says it has no such screen', () => {
    document.body.replaceChildren()
    const view = createOnboardingGuideView(document, document.body)
    const footer = () => document.querySelector('[data-mx-ui="S05"] > p:last-child')?.textContent
    view.render(base)
    expect(footer()).toBe(SCREEN_STRINGS['onboarding.footer'].en)
    view.render({ ...base, howToPlayHint: false })
    expect(footer()).toBe('Each control gets a check once you try it. F1 hides the HUD.')
    view.render({ ...base, howToPlayHint: true })
    expect(footer()).toBe(SCREEN_STRINGS['onboarding.footer'].en)
  })

  it('writes every row name and how-to line for keyboard and touch input', () => {
    document.body.replaceChildren()
    const view = createOnboardingGuideView(document, document.body)
    const names = {
      keyboard: { inventory: 'onboarding.inventory', look: 'onboarding.look', mine: 'onboarding.mine', move: 'onboarding.move', pause: 'onboarding.pause' },
      touch: { inventory: 'onboarding.inventory', look: 'onboarding.touch.look', mine: 'onboarding.touch.mine', move: 'onboarding.touch.move', pause: 'onboarding.pause' },
    } as const
    const hows = {
      keyboard: { inventory: 'onboarding.inventoryHow', look: 'onboarding.lookHow', mine: 'onboarding.mineHow', move: 'onboarding.moveHow', pause: 'onboarding.pauseHow' },
      touch: { inventory: 'onboarding.inventoryHow', look: 'onboarding.touch.lookHow', mine: 'onboarding.touch.mineHow', move: 'onboarding.touch.moveHow', pause: 'onboarding.pauseHow' },
    } as const
    for (const input of ['keyboard', 'touch'] as const) {
      view.render({ ...base, input })
      for (const action of ['look', 'move', 'mine', 'inventory', 'pause'] as const) {
        const parts = row(document, action)?.querySelectorAll('strong, span')
        const fill = (template: string): string => template.replaceAll('{keys}', base.keys[action]).replaceAll('{jump}', base.jumpKey)
        expect(parts?.[1]?.textContent, `${input} ${action} name`).toBe(SCREEN_STRINGS[names[input][action]].en)
        expect(parts?.[2]?.textContent, `${input} ${action} how`).toBe(fill(SCREEN_STRINGS[hows[input][action]].en))
      }
    }
  })

  it('lays rows out as specified: 56px rows, a 24px box, 16px bold name over 13px how, a warn outline when overdue', () => {
    document.body.replaceChildren()
    const view = createOnboardingGuideView(document, document.body)
    view.render({ ...base, overdue: true })
    const root = screenRoot(document)
    expect(root?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.onboardingPanel)
    expect(root?.style.maxHeight).toContain('--mx-ui-safe-area-top')
    expect(root?.style.maxHeight).toContain('--mx-ui-safe-area-bottom')
    for (const action of ['look', 'move', 'mine', 'inventory', 'pause']) {
      const line = row(document, action)
      expect(line?.style.minHeight, action).toBe('56px')
      expect(line?.getAttribute('aria-readonly'), action).toBe('true')
      expect(line?.querySelector<HTMLElement>('span')?.style.width, action).toBe('24px')
      expect(line?.querySelector<HTMLElement>('strong')?.style.fontSize, action).toBe('16px')
      expect(line?.querySelector<HTMLElement>('strong')?.style.fontWeight, action).toBe('700')
    }
    expect(row(document, 'mine')?.querySelectorAll<HTMLElement>('span')[1]?.style.fontSize).toBe('13px')
    expect(row(document, 'mine')?.style.outline).toContain(PALETTE_VAR.statusWarn)
  })
})
