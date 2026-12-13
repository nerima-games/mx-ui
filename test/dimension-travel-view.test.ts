import { JSDOM } from 'jsdom'
import { Schema } from 'effect'
import { ScreenIndexSchema, ScreenNumberSchema } from '../src/screens/values'
import { describe, expect, it } from 'vitest'
import { createDimensionTravelView } from '../src/application/dimension-travel-view'

const index = Schema.decodeUnknownSync(ScreenIndexSchema)
const number = Schema.decodeUnknownSync(ScreenNumberSchema)

describe('dimension travel view', () => {
  it('shows the portal countdown and each destination with its terrain progress', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createDimensionTravelView(document, document.body)
    view.render({ phase: 'portalWait', elapsedSeconds: number(0.5), motion: 'full' })
    const highBackground = document.querySelector<HTMLElement>('[data-screen="S25"]')?.style.backgroundColor
    view.render({ phase: 'portalWait', elapsedSeconds: number(1.5), motion: 'full' })
    const lowBackground = document.querySelector<HTMLElement>('[data-screen="S25"]')?.style.backgroundColor
    expect(highBackground).not.toBe(lowBackground)
    view.render({ phase: 'portalWait', elapsedSeconds: number(1), motion: 'reduced' })
    const reducedBackground = document.querySelector<HTMLElement>('[data-screen="S25"]')?.style.backgroundColor
    view.render({ phase: 'portalWait', elapsedSeconds: number(2), motion: 'reduced' })
    expect(document.querySelector<HTMLElement>('[data-screen="S25"]')?.style.backgroundColor).toBe(reducedBackground)
    expect(document.body.textContent).toContain('Travelling in 2 s')
    expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50')
    for (const [destination, expected] of [['nether', 'return portal'], ['end', 'dragon'], ['overworld', 'respawn point']] as const) {
      view.render({ phase: 'travel', destination, done: index(32), total: index(64), x: number(14), z: number(-5), singlePlayer: true })
      expect(document.body.textContent).toContain(expected)
      expect(document.body.textContent).toContain('32 / 64 chunks')
      expect(document.body.textContent).toContain('Time is paused')
      expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50')
    }
    view.render({ phase: 'travel', destination: 'nether', done: index(0), total: index(0), x: number(0), z: number(0), singlePlayer: true })
    expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('0')
    view.render(undefined)
    expect(document.querySelector('[data-screen="S25"]')?.hasAttribute('hidden')).toBe(true)
  })
})
