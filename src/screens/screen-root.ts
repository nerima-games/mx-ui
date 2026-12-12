import type { DomElement } from '../application/dom-surface.js'

export const setScreenIdentity = (root: DomElement, screen: string, state: string): void => {
  root.setAttribute('data-screen', screen)
  root.setAttribute('data-screen-state', state)
}
