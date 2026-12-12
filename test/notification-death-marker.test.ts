import { AngleRadians } from '@nerima-games/mc-kernel'
import { Schema } from 'effect'
import { expect, it } from 'vitest'
import { createDeathMarkerView } from '../src/application/notification-death-marker'
import { ScreenNumberSchema } from '../src/screens/values'
import { fakeDocument, fakeElement } from './fake-dom'

it('shows direction and distance until the marker is cleared', () => {
  const factory = fakeDocument()
  const view = createDeathMarkerView(factory, factory.createElement('main'))
  const root = fakeElement(view.root)
  view.render({ distance: Schema.decodeUnknownSync(ScreenNumberSchema)(84), bearing: AngleRadians(1), belowBoss: true }, 'ja')
  expect(root.attributes.has('hidden')).toBe(false)
  expect(root.style.properties.get('top')).toBe('calc(64px + var(--mx-ui-safe-area-top, env(safe-area-inset-top, 0px)))')
  expect(root.children[0]?.style.properties.get('transform')).toBe('rotate(1rad)')
  expect(root.children[1]?.textContent).toBe('倒れた場所 84m')
  view.render(undefined, 'ja')
  expect(root.attributes.has('hidden')).toBe(true)
})
