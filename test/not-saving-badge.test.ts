import { describe, expect, it } from 'vitest'
import { createNotSavingBadge } from '../src/application/not-saving-badge'
import { fakeDocument, fakeElement } from './fake-dom'

const mount = () => {
  const factory = fakeDocument()
  const parent = fakeElement(factory.createElement('main'))
  const view = createNotSavingBadge(factory, parent)
  return { factory, parent, root: fakeElement(view.root), view }
}

describe('not saving badge', () => {
  it('stays hidden until the host reports that progress is not saved', () => {
    const { parent, root, view } = mount()
    expect(parent.children.at(-1)).toBe(root)
    expect(root.attributes.has('hidden')).toBe(true)
    view.render(false, 'ja')
    expect(root.attributes.has('hidden')).toBe(true)
    view.render(true, 'ja')
    expect(root.attributes.has('hidden')).toBe(false)
    expect(root.textContent).toBe('保存されません')
    expect(root.attributes.get('role')).toBe('status')
  })

  it('stays visible as time passes and follows the language and the state', () => {
    const { root, view } = mount()
    view.render(true, 'ja')
    view.render(true, 'en')
    expect(root.textContent).toBe('Not saving')
    expect(root.attributes.has('hidden')).toBe(false)
    view.render(false, 'en')
    expect(root.attributes.has('hidden')).toBe(true)
    view.render(true, 'en')
    expect(root.attributes.has('hidden')).toBe(false)
    view.dispose()
    expect(root.attributes.has('hidden')).toBe(true)
  })

  it('writes nothing when the same state is rendered again', () => {
    const { factory, view } = mount()
    view.render(true, 'ja')
    const mark = factory.mark()
    view.render(true, 'ja')
    expect(factory.since(mark)).toEqual([])
  })
})
