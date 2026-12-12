import type { DomElement } from '../application/dom-surface.js'
import type { ScreenIdentifier } from './values.js'

export const setScreenIdentity = (root: DomElement, screen: ScreenIdentifier, state: ScreenIdentifier): void => {
  root.setAttribute('data-screen', screen)
  root.setAttribute('data-screen-state', state)
}
