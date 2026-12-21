import { Schema } from 'effect'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { createGoalTrackerView } from '../src/application/goal-tracker-view.js'
import { UiMessageTextSchema } from '../src/domain/ui-language.js'

const text = Schema.decodeUnknownSync(UiMessageTextSchema)

describe('goal tracker', () => {
  it('hides malformed models without throwing', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createGoalTrackerView(document, document.body)
    const broken = new Proxy({}, { get: () => { throw new Error('invalid input') } })
    for (const value of [null, 'x', broken, { title: 'Goal', stages: null }]) {
      Reflect.apply(view.render, view, [value, 'en'])
      expect(document.querySelector('[data-mx-ui="goal-tracker"]')?.hasAttribute('hidden')).toBe(true)
    }
  })
  it('updates the completed count and current hint, then hides when finished', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createGoalTrackerView(document, document.body)
    view.render({ title: text('Pickaxe'), stages: [
      { text: text('Logs'), status: 'current', hint: text('Hold') },
      { text: text('Planks'), status: 'pending' },
    ] }, 'en')
    expect(document.body.textContent).toContain('0 / 2')
    expect(document.body.textContent).toContain('Hold')
    view.render({ title: text('Pickaxe'), stages: [
      { text: text('Logs'), status: 'done' },
      { text: text('Planks'), status: 'current', hint: text('Inventory') },
    ] }, 'en')
    expect(document.body.textContent).toContain('1 / 2')
    expect(document.body.textContent).not.toContain('Hold')
    expect(document.body.textContent).toContain('Inventory')
    view.render(undefined, 'en')
    expect(document.querySelector('[data-mx-ui="goal-tracker"]')?.hasAttribute('hidden')).toBe(true)
    expect(document.body.textContent).not.toContain('Pickaxe')
  })
})
