import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { createDimensionTravelView } from '../src/application/dimension-travel-view'

describe('dimension travel view', () => {
  it('shows the portal countdown and each destination with its terrain progress', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createDimensionTravelView(document, document.body)
    view.render({ phase: 'portalWait', elapsedSeconds: 1, motion: 'reduced' })
    const reducedBackground = document.querySelector<HTMLElement>('[data-screen="S25"]')?.style.backgroundColor
    view.render({ phase: 'portalWait', elapsedSeconds: 2, motion: 'reduced' })
    expect(document.querySelector<HTMLElement>('[data-screen="S25"]')?.style.backgroundColor).toBe(reducedBackground)
    expect(document.body.textContent).toContain('Travelling in 2 s')
    expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50')
    for (const [destination, expected] of [['nether', 'return portal'], ['end', 'dragon'], ['overworld', 'respawn point']] as const) {
      view.render({ phase: 'travel', destination, done: 32, total: 64, x: 14, z: -5, singlePlayer: true })
      expect(document.body.textContent).toContain(expected)
      expect(document.body.textContent).toContain('32 / 64 chunks')
      expect(document.body.textContent).toContain('Time is paused')
      expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50')
    }
    view.render({ phase: 'travel', destination: 'nether', done: 0, total: 0, x: 0, z: 0, singlePlayer: true })
    expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('0')
    view.render(undefined)
    expect(document.querySelector('[data-screen="S25"]')?.hasAttribute('hidden')).toBe(true)
  })
})
