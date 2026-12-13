// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createCreativeInventoryScreenView } from '../src/application/creative-inventory-screen-view'

describe('creative screen item actions', () => {
  it('distinguishes a single item from a stack on shift-click', () => {
    const host = document.createElement('main')
    document.body.replaceChildren(host)
    const takes: string[] = []
    createCreativeInventoryScreenView(document, host, {
      onTake: (operation) => takes.push(`one:${operation.itemId}`),
      onTakeStack: (operation) => takes.push(`stack:${operation.itemId}`),
    })
    const item = host.querySelector('[data-item-id="stone"]')
    expect(item).not.toBeNull()
    item?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    item?.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }))
    expect(takes).toEqual(['one:stone', 'stack:stone'])
  })
})
