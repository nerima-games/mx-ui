import type { DomElement, DomElementFactory, DomHoverElement, DomInteractiveElement } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { type UiLanguage, type UiMessageText, UiMessageTextSchema, translateAchievementTitle } from '../domain/ui-language.js'
import { AchievementIdSchema } from '@nerima-games/mc-kernel'
import type { DomainEvent } from '@nerima-games/mc-sim'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { Schema } from 'effect'
import type { ScreenIdentifier } from '../screens/values.js'
import type { UiQaMilliseconds } from '../domain/ui-qa.js'

export type NotificationKind = 'advancement' | 'levelUp' | 'screenshot' | 'saved' | 'inventoryFull' | 'bedMissing' | 'spawnSet' | 'reconnected' | 'travelFailed' | 'qualityDown' | 'qualityUp' | 'lowerDistance' | 'softwareRenderer'
export type Notification =
  | Readonly<{ kind: Exclude<NotificationKind, 'inventoryFull' | 'screenshot' | 'lowerDistance'>; text: UiMessageText }>
  | Readonly<{ kind: 'inventoryFull'; item: ScreenIdentifier; text: UiMessageText }>
  | Readonly<{ kind: 'screenshot'; text: UiMessageText; open: () => void }>
  | Readonly<{ kind: 'lowerDistance'; text: UiMessageText; open: () => void }>
type AchievementEvent = Extract<DomainEvent, { readonly _tag: 'AchievementUnlocked' }>
export type NotificationView = Readonly<{ root: DomElement; push: (notification: Notification) => void; event: (event: DomainEvent) => void; pendingAchievements: () => ReadonlyArray<AchievementEvent>; update: () => void; dispose: () => void }>
export type NotificationOptions = Readonly<{ createHoverElement: () => DomHoverElement; clock: () => UiQaMilliseconds; language: UiLanguage }>
type Waiting = { notification: Notification; event: AchievementEvent | null }
type Slot = { root: DomHoverElement; text: DomElement; button: DomInteractiveElement; open: (() => void) | null; remaining: number; last: UiQaMilliseconds; hovered: boolean; active: boolean; sequence: number; current: Waiting | null }
type Queue = { root: DomElement; slots: Slot[]; waiting: Waiting[]; cleanups: Array<() => void>; sequence: number; inventoryShown: Map<ScreenIdentifier, UiQaMilliseconds>; options: NotificationOptions }
const CAPACITY = 3
const LIFETIME_MS = 5000
const LEVEL_INTERVAL = 5
const INVENTORY_COOLDOWN_MS = 10000
const ZERO = 0
const ONE = 1
const textValue = Schema.decodeUnknownSync(UiMessageTextSchema)
const encodeAchievement = Schema.encodeSync(AchievementIdSchema)

const createRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('div')
  root.setAttribute('data-screen', 'S28')
  root.setAttribute('data-mx-ui', 'notification-view')
  root.setAttribute('hidden', '')
  declarePalette(root)
  Object.entries({ display: 'none', 'flex-direction': 'column', gap: '8px', 'max-width': 'calc(100vw - 32px - var(--mx-ui-safe-area-left, env(safe-area-inset-left, 0px)) - var(--mx-ui-safe-area-right, env(safe-area-inset-right, 0px)))', position: 'fixed', right: 'calc(16px + var(--mx-ui-safe-area-right, env(safe-area-inset-right, 0px)))', top: 'calc(16px + var(--mx-ui-safe-area-top, env(safe-area-inset-top, 0px)))', width: '340px' }).forEach(([key, value]) => root.style.setProperty(key, value))
  parent.appendChild(root)
  return root
}
const prepareButton = (button: DomInteractiveElement, language: UiLanguage): void => {
  button.style.setProperty('min-height', 'var(--ui-hit-min, 44px)')
  button.style.setProperty('min-width', 'var(--ui-hit-min, 44px)')
  button.textContent = SCREEN_STRINGS['toast.screenshotOpen'][language]
}
const cooldownAllows = (queue: Queue, notification: Notification, now: UiQaMilliseconds): boolean => {
  if (notification.kind !== 'inventoryFull') { return true }
  const last = queue.inventoryShown.get(notification.item)
  if (typeof last === 'number' && now - last < INVENTORY_COOLDOWN_MS) { return false }
  queue.inventoryShown.set(notification.item, now)
  return true
}
const colors: Readonly<Record<NotificationKind, string>> = { advancement: PALETTE_VAR.statusAlert, bedMissing: PALETTE_VAR.statusAlert, inventoryFull: PALETTE_VAR.statusAlert, levelUp: PALETTE_VAR.statusOk, lowerDistance: PALETTE_VAR.statusInfo, qualityDown: PALETTE_VAR.statusInfo, qualityUp: PALETTE_VAR.statusInfo, reconnected: PALETTE_VAR.statusOk, saved: PALETTE_VAR.statusOk, screenshot: PALETTE_VAR.statusInfo, softwareRenderer: PALETTE_VAR.statusInfo, spawnSet: PALETTE_VAR.statusOk, travelFailed: PALETTE_VAR.statusAlert }
const roles: Readonly<Record<NotificationKind, 'alert' | 'status'>> = { advancement: 'status', bedMissing: 'status', inventoryFull: 'status', levelUp: 'status', lowerDistance: 'status', qualityDown: 'status', qualityUp: 'status', reconnected: 'status', saved: 'status', screenshot: 'status', softwareRenderer: 'status', spawnSet: 'status', travelFailed: 'alert' }
const showRoot = (root: DomElement): void => { root.removeAttribute('hidden'); root.style.setProperty('display', 'flex') }
const labelSlot = (slot: Slot, text: UiMessageText): void => { slot.text.textContent = text; slot.root.setAttribute('aria-label', text) }
const actionLabel = (kind: 'screenshot' | 'lowerDistance', language: UiLanguage): string => {
  if (kind === 'lowerDistance') { return SCREEN_STRINGS['toast.lowerDistanceOpen'][language] }
  return SCREEN_STRINGS['toast.screenshotOpen'][language]
}
const configureButton = (queue: Queue, slot: Slot, notification: Notification): void => {
  slot.open = null
  if (notification.kind === 'screenshot' || notification.kind === 'lowerDistance') {
    slot.open = notification.open
    slot.button.textContent = actionLabel(notification.kind, queue.options.language)
    slot.button.removeAttribute('hidden')
  } else { slot.button.setAttribute('hidden', '') }
}
const fillSlot = (queue: Queue, slot: Slot, waiting: Waiting): void => {
  const { notification } = waiting
  Object.assign(slot, { active: true, current: waiting, last: queue.options.clock(), remaining: LIFETIME_MS, sequence: queue.sequence })
  configureButton(queue, slot, notification)
  Object.entries({ 'box-shadow': `inset 0 0 0 2px ${colors[notification.kind]}`, color: PALETTE_VAR.ink, order: String(-queue.sequence) }).forEach(([key, value]) => slot.root.style.setProperty(key, value))
  labelSlot(slot, notification.text)
  Object.entries({ 'data-testid': `toast-${notification.kind}`, role: roles[notification.kind] }).forEach(([key, value]) => slot.root.setAttribute(key, value))
  slot.root.removeAttribute('hidden')
}
const update = (queue: Queue): void => {
  const now = queue.options.clock()
  queue.slots.forEach((slot) => {
    if (slot.active && !slot.hovered) { slot.remaining -= Math.max(ZERO, now - slot.last) }
    slot.last = now
    if (slot.active && slot.remaining <= ZERO) { slot.active = false; slot.current = null; slot.root.setAttribute('hidden', '') }
  })
  queue.slots.forEach((slot) => {
    if (slot.active) { return }
    const waiting = queue.waiting.shift()
    if (waiting) { queue.sequence += ONE; fillSlot(queue, slot, waiting); showRoot(queue.root) }
  })
  if (!queue.slots.some((slot) => slot.active)) { queue.root.setAttribute('hidden', ''); queue.root.style.setProperty('display', 'none') }
}
const wireSlot = (queue: Queue, slot: Slot): void => {
  const open = (): void => { slot.open?.() }
  const enter = (): void => { update(queue); slot.hovered = true }
  const leave = (): void => { update(queue); slot.hovered = false }
  slot.button.addEventListener('click', open)
  slot.root.addEventListener('mouseenter', enter)
  slot.root.addEventListener('mouseleave', leave)
  queue.cleanups.push(() => { slot.root.removeEventListener('mouseenter', enter); slot.root.removeEventListener('mouseleave', leave); slot.button.removeEventListener?.('click', open) })
}
const createSlot = (factory: DomElementFactory, queue: Queue): Slot => {
  const root = queue.options.createHoverElement(), text = factory.createElement('span'), button = factory.createElement('button')
  const slot: Slot = { active: false, button, current: null, hovered: false, last: queue.options.clock(), open: null, remaining: ZERO, root, sequence: ZERO, text }
  root.setAttribute('hidden', '')
  Object.entries({ background: PALETTE_VAR.scrim, 'box-sizing': 'border-box', padding: '10px 12px' }).forEach(([key, value]) => root.style.setProperty(key, value))
  Object.entries({ hidden: '', type: 'button' }).forEach(([key, value]) => button.setAttribute(key, value))
  prepareButton(button, queue.options.language)
  ;[text, button].forEach((element) => root.appendChild(element))
  wireSlot(queue, slot)
  queue.root.appendChild(root)
  return slot
}
const selectSlot = (queue: Queue, notification: Notification, event: AchievementEvent | null): Slot | null => {
  const free = queue.slots.find((item) => !item.active)
  if (!free && notification.kind === 'advancement') { queue.waiting.push({ event, notification }); return null }
  const slot = free ?? queue.slots.reduce((oldest, item) => {
    if (item.sequence < oldest.sequence) { return item }
    return oldest
  })
  if (slot.active && slot.current?.notification.kind === 'advancement') { queue.waiting.push(slot.current) }
  return slot
}
const push = (queue: Queue, notification: Notification, event: AchievementEvent | null = null): void => {
  update(queue)
  if (!cooldownAllows(queue, notification, queue.options.clock())) { return }
  const slot = selectSlot(queue, notification, event)
  if (!slot) { return }
  queue.sequence += ONE
  fillSlot(queue, slot, { event, notification })
  showRoot(queue.root)
}
const pushEvent = (queue: Queue, event: DomainEvent): void => {
  const { language } = queue.options
  if (event['_tag'] === 'AchievementUnlocked') {
    const name = translateAchievementTitle(language, encodeAchievement(event.achievement))
    push(queue, { kind: 'advancement', text: textValue(SCREEN_STRINGS['toast.advancement'][language].replace('{name}', name)) }, event)
  }
  if (event['_tag'] === 'LevelUp' && event.level % LEVEL_INTERVAL === ZERO) {
    push(queue, { kind: 'levelUp', text: textValue(SCREEN_STRINGS['toast.levelUp'][language].replace('{level}', String(event.level))) })
  }
}
export const createNotificationView = (factory: DomElementFactory, parent: DomElement, options: NotificationOptions): NotificationView => {
  const queue: Queue = { cleanups: [], inventoryShown: new Map(), options, root: createRoot(factory, parent), sequence: ZERO, slots: [], waiting: [] }
  queue.slots = Array.from({ length: CAPACITY }, () => createSlot(factory, queue))
  return {
    dispose: () => { queue.cleanups.forEach((cleanup) => cleanup()); queue.waiting.length = ZERO; queue.root.setAttribute('hidden', ''); queue.root.style.setProperty('display', 'none') },
    event: (event) => pushEvent(queue, event),
    pendingAchievements: () => queue.waiting.flatMap(({ event }) => {
      if (event) { return [event] }
      return []
    }),
    push: (notification) => push(queue, notification),
    root: queue.root,
    update: () => update(queue),
  }
}
