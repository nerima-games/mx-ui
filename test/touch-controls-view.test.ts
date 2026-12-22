import { describe, expect, it } from 'vitest'
import { Result } from 'effect'
import { createTouchControlsView } from '../src/application/touch-controls-view'
import { fakeDocument, fakeElement, writeNames } from './fake-dom'

const shown = { visible: true, sneak: false, use: 'hidden' } as const

const mount = () => {
  const factory = fakeDocument()
  const view = createTouchControlsView(factory, factory.createElement('div'))
  const { elements } = view
  return { factory, view, root: fakeElement(view.root), use: fakeElement(elements.use), sneak: fakeElement(elements.sneak), jump: fakeElement(elements.jump) }
}

describe('touch controls', () => {
  it('stays hidden and unmarked until a visible model arrives', () => {
    const { view, root } = mount()
    expect(root.attributes.has('hidden')).toBe(true)
    view.render({ ...shown, visible: false }, 'ja')
    expect(root.attributes.has('hidden')).toBe(true)
    expect(root.attributes.has('data-screen')).toBe(false)
    view.render(shown, 'ja')
    expect(root.attributes.has('hidden')).toBe(false)
    expect(root.attributes.get('data-screen')).toBe('S29')
    expect(root.attributes.get('data-screen-state')).toBe('default')
  })

  it('shows the use button only while there is something to hold', () => {
    const { view, use } = mount()
    view.render(shown, 'ja')
    expect(use.attributes.has('hidden')).toBe(true)
    view.render({ ...shown, use: 'released' }, 'ja')
    expect(use.attributes.has('hidden')).toBe(false)
    expect(use.attributes.get('data-state')).toBe('released')
    expect(use.textContent).toBe('使う')
    view.render({ ...shown, use: 'pressed' }, 'en')
    expect(use.attributes.get('data-state')).toBe('pressed')
    expect(use.textContent).toBe('Use')
  })

  it('reflects the sneak toggle', () => {
    const { view, sneak } = mount()
    view.render(shown, 'ja')
    expect(sneak.attributes.get('aria-pressed')).toBe('false')
    view.render({ ...shown, sneak: true }, 'ja')
    expect(sneak.attributes.get('aria-pressed')).toBe('true')
    expect(sneak.attributes.get('data-state')).toBe('pressed')
  })

  it('keeps the same elements and writes nothing for an unchanged model', () => {
    const { factory, view } = mount()
    const { elements } = view
    view.render(shown, 'ja')
    const mark = factory.mark()
    view.render(shown, 'ja')
    expect(writeNames(factory.since(mark))).toEqual([])
    expect(view.elements).toBe(elements)
  })

  it('hides itself and fails on an invalid model', () => {
    const { view, root } = mount()
    for (const model of [null, {}, { ...shown, use: 'held' }, { ...shown, extra: 1 }]) {
      view.render(shown, 'ja')
      expect(view.render(model, 'ja')).toEqual(Result.fail({ _tag: 'InvalidTouchControlsModel' }))
      expect(root.attributes.has('hidden')).toBe(true)
      expect(root.attributes.has('data-screen')).toBe(false)
    }
  })

  it('hides on destroy and can be shown again', () => {
    const { view, root, jump } = mount()
    view.render(shown, 'ja')
    view.destroy()
    view.destroy()
    expect(root.attributes.has('hidden')).toBe(true)
    view.render(shown, 'en')
    expect(root.attributes.has('hidden')).toBe(false)
    expect(jump.textContent).toBe('Jump')
  })
})
