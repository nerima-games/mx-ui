import type { DomElement } from '../application/dom-surface.js'
import type { ScreenIdentifier } from './values.js'
const EMPTY_COUNT = 0

const descriptions = (target: DomElement): string => {
  const getAttribute: unknown = Reflect.get(target, 'getAttribute')
  if (typeof getAttribute !== 'function') { return '' }
  const value: unknown = Reflect.apply(getAttribute, target, ['aria-describedby'])
  if (typeof value === 'string') { return value }
  return ''
}

export const addDescription = (target: DomElement, id: ScreenIdentifier): void => {
  const ids = new Set(descriptions(target).split(/\s+/u).filter(Boolean))
  ids.add(id)
  target.setAttribute('aria-describedby', [...ids].join(' '))
}

export const removeDescription = (target: DomElement, id: ScreenIdentifier): void => {
  const ids = descriptions(target).split(/\s+/u).filter((value) => value !== '' && value !== id)
  if (ids.length === EMPTY_COUNT) { target.removeAttribute('aria-describedby') } else { target.setAttribute('aria-describedby', ids.join(' ')) }
}
