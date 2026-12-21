import type { DomElement, DomElementFactory } from './dom-surface.js'
import { PALETTE_VAR, declarePalette } from './palette-css.js'
import { SCREEN_STRINGS, type ScreenStringKey } from '../screens/strings.js'
import type { CrosshairFeedback } from '../domain/crosshair-feedback.js'
import type { UiLanguage } from '../domain/ui-language.js'
import { decodeCrosshairFeedback } from '../domain/crosshair-feedback-validation.js'

export type CrosshairFeedbackView = Readonly<{
  readonly root: DomElement
  readonly render: (feedback: unknown, language: UiLanguage) => void
  readonly destroy: () => void
}>

const ZERO = 0
const ONE = 1
const PERCENT = 100
const SECONDS_PER_MINUTE = 60
const TIME_DIGITS = 2

const formatTime = (seconds: number): string => {
  const rounded = Math.ceil(seconds)
  return `${Math.floor(rounded / SECONDS_PER_MINUTE)}:${String(rounded % SECONDS_PER_MINUTE).padStart(TIME_DIGITS, '0')}`
}
const finiteNonnegative = (value: number): boolean => Number.isFinite(value) && value >= ZERO
const text = (key: ScreenStringKey, language: UiLanguage, values: Readonly<Record<string, string>> = {}): string => {
  let value: string = SCREEN_STRINGS[key][language]
  for (const [name, replacement] of Object.entries(values)) {
    value = value.replaceAll(`{${name}}`, replacement)
  }
  return value
}

type WrongTool = Extract<CrosshairFeedback, { kind: 'wrongTool' }>
type LongMining = Extract<CrosshairFeedback, { kind: 'longMining' }>
type Bow = Extract<CrosshairFeedback, { kind: 'bow' }>
type ShieldDisabled = Extract<CrosshairFeedback, { kind: 'shieldDisabled' }>
type Cooldown = Extract<CrosshairFeedback, { kind: 'cooldown' }>
type Absorption = Extract<CrosshairFeedback, { kind: 'absorption' }>
type Shear = Extract<CrosshairFeedback, { kind: 'shear' }>

const wrongToolText = (feedback: WrongTool, language: UiLanguage): string | undefined => {
  if (!feedback.mining.canHarvest) {
    return text('hud.feedback.wrongTool', language, { tool: feedback.toolName })
  }
  return
}
const miningText = (feedback: LongMining, language: UiLanguage): string | undefined => {
  const remaining = feedback.mining.remainingSecs
  if (remaining === null || !finiteNonnegative(remaining) || remaining === ZERO || !finiteNonnegative(feedback.progress) || feedback.progress > ONE) {
    return
  }
  return text('hud.feedback.longMining', language, { name: feedback.blockName, secs: String(Math.ceil(remaining)) })
}
const bowText = (feedback: Bow, language: UiLanguage): string | undefined => {
  if (!finiteNonnegative(feedback.drawSecs) || !Number.isInteger(feedback.arrows) || !finiteNonnegative(feedback.arrows)) {
    return
  }
  if (feedback.arrows === ZERO) {
    return text('hud.feedback.noArrows', language)
  }
  return text('hud.feedback.bow', language, Object.fromEntries([['t', Math.min(feedback.drawSecs, ONE).toFixed(ONE)]]))
}
const shieldText = (feedback: ShieldDisabled, language: UiLanguage): string | undefined => {
  if (finiteNonnegative(feedback.remainingSecs)) {
    return text('hud.feedback.shieldDisabled', language, { secs: String(Math.ceil(feedback.remainingSecs)) })
  }
  return
}
const cooldownText = (feedback: Cooldown, language: UiLanguage): string | undefined => {
  if (finiteNonnegative(feedback.remainingSecs)) {
    return text('hud.feedback.cooldown', language, { mss: formatTime(feedback.remainingSecs) })
  }
  return
}
const absorptionText = (feedback: Absorption, language: UiLanguage): string | undefined => {
  if (!Number.isInteger(feedback.points) || feedback.points <= ZERO) {
    return
  }
  return text('hud.hpAbsorb', language, Object.fromEntries([['hp', ''], ['n', String(feedback.points)]])).split(' · ')[ONE]
}
const shearText = (feedback: Shear, language: UiLanguage): string | undefined => {
  if (Number.isInteger(feedback.count) && feedback.count > ZERO) {
    return text('caption.pickupCount', language, Object.fromEntries([['name', feedback.item], ['n', String(feedback.count)]]))
  }
  return
}
type RemainingFeedback = Exclude<CrosshairFeedback, WrongTool | LongMining | Bow | ShieldDisabled | Extract<CrosshairFeedback, { kind: 'shield' | 'riding' }>>
type AnimalFeedback = Exclude<RemainingFeedback, Absorption | Extract<CrosshairFeedback, { kind: 'hungerNoSprint' | 'damageDirection' | 'fishing' }>>

const animalFeedbackText = (feedback: AnimalFeedback, language: UiLanguage): string | undefined => {
  if ('animal' in feedback) {
    if (feedback.kind === 'lure') { return text('caption.animalFollow', language, { animal: feedback.animal }) }
    return text('caption.animalLove', language, { animal: feedback.animal })
  }
  if (feedback.kind === 'cooldown') { return cooldownText(feedback, language) }
  if (feedback.kind === 'baby') { return text('caption.babyBorn', language) }
  return shearText(feedback, language)
}

const damageText = (feedback: Extract<CrosshairFeedback, { kind: 'damageDirection' }>, language: UiLanguage): string | undefined => {
  if (typeof feedback.fallDamage !== 'undefined') {
    if (!finiteNonnegative(feedback.fallDamage)) { return }
    return text('caption.fallDamage', language, Object.fromEntries([['n', String(feedback.fallDamage)]]))
  }
  return { back: '▼', front: '▲', left: '◀', right: '▶' }[feedback.direction]
}

const remainingFeedbackText = (feedback: RemainingFeedback, language: UiLanguage): string | undefined => {
  if (feedback.kind === 'hungerNoSprint') { return text('hud.feedback.hungerNoSprint', language, { max: '6' }) }
  if (feedback.kind === 'absorption') { return absorptionText(feedback, language) }
  if (feedback.kind === 'damageDirection') { return damageText(feedback, language) }
  if (feedback.kind === 'fishing') { return `▸ ${text('caption.fishBite', language)}` }
  return animalFeedbackText(feedback, language)
}

type EquippedFeedback = Exclude<CrosshairFeedback, WrongTool | LongMining | Bow>
const equippedFeedbackText = (feedback: EquippedFeedback, language: UiLanguage): string | undefined => {
  if (feedback.kind === 'shield') { return text('hud.feedback.shield', language) }
  if (feedback.kind === 'shieldDisabled') { return shieldText(feedback, language) }
  if (feedback.kind === 'riding') { return text('hud.feedback.riding', language).replace('Shift', '{key}').replace('{key}', () => feedback.key) }
  return remainingFeedbackText(feedback, language)
}

const feedbackText = (feedback: CrosshairFeedback, language: UiLanguage): string | undefined => {
  if (feedback.kind === 'wrongTool') { return wrongToolText(feedback, language) }
  if (feedback.kind === 'longMining') { return miningText(feedback, language) }
  if (feedback.kind === 'bow') { return bowText(feedback, language) }
  return equippedFeedbackText(feedback, language)
}

const layoutRoot = (root: DomElement): void => {
  root.style.setProperty('position', 'fixed')
  root.style.setProperty('inset', '0')
  root.style.setProperty('pointer-events', 'none')
  root.style.setProperty('color', PALETTE_VAR.screenText)
  root.style.setProperty('text-align', 'center')
}
const makeRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('div')
  root.setAttribute('data-mx-ui', 'crosshair-feedback')
  root.setAttribute('hidden', '')
  layoutRoot(root)
  declarePalette(root)
  parent.appendChild(root)
  return root
}
const isCaption = (feedback: CrosshairFeedback): boolean =>
  ['fishing', 'lure', 'love', 'baby', 'shear'].includes(feedback.kind) || (feedback.kind === 'damageDirection' && typeof feedback.fallDamage !== 'undefined')

const positionDamage = (content: DomElement, direction: Extract<CrosshairFeedback, { kind: 'damageDirection' }>['direction']): void => {
  if (direction === 'left') {
    content.style.setProperty('left', 'calc(50% - 36px)')
  } else {
    content.style.setProperty('left', 'calc(50% + 36px)')
  }
  content.style.setProperty('top', '50%')
}

const positionContent = (content: DomElement, feedback: CrosshairFeedback): void => {
  if (isCaption(feedback)) {
    content.style.setProperty('right', '24px')
    content.style.setProperty('top', '65%')
  } else if (feedback.kind === 'damageDirection') {
    positionDamage(content, feedback.direction)
  } else if (feedback.kind === 'longMining') {
    content.style.setProperty('left', '50%')
    content.style.setProperty('top', '50%')
    content.style.setProperty('transform', 'translate(-50%, -28px)')
  } else {
    content.style.setProperty('left', '50%')
    content.style.setProperty('top', 'calc(50% + 24px)')
    content.style.setProperty('transform', 'translateX(-50%)')
  }
}

const makeContent = (factory: DomElementFactory, root: DomElement, feedback: CrosshairFeedback): DomElement => {
  const content = factory.createElement('div')
  content.style.setProperty('position', 'absolute')
  content.style.setProperty('max-width', 'calc(100vw - 32px)')
  positionContent(content, feedback)
  root.appendChild(content)
  return content
}
const addDamageEdge = (factory: DomElementFactory, root: DomElement, feedback: Extract<CrosshairFeedback, { kind: 'damageDirection' }>): void => {
  const edge = factory.createElement('div')
  edge.setAttribute('data-mx-ui', 'damage-direction')
  edge.setAttribute('data-direction', feedback.direction)
  edge.style.setProperty('position', 'absolute')
  edge.style.setProperty('inset', '0')
  const shadow = { back: 'inset 0 -36px 32px -24px', front: 'inset 0 36px 32px -24px', left: 'inset 36px 0 32px -24px', right: 'inset -36px 0 32px -24px' }[feedback.direction]
  edge.style.setProperty('box-shadow', `${shadow} ${PALETTE_VAR.statusAlert}`)
  root.appendChild(edge)
}
const layoutShield = (shield: DomElement): void => {
  shield.style.setProperty('position', 'absolute')
  shield.style.setProperty('right', '32px')
  shield.style.setProperty('bottom', '32px')
  shield.style.setProperty('width', '48px')
  shield.style.setProperty('height', '64px')
  shield.style.setProperty('clip-path', 'polygon(0 0, 100% 0, 100% 65%, 50% 100%, 0 65%)')
  shield.style.setProperty('background-color', PALETTE_VAR.screenText)
}
const addShield = (factory: DomElementFactory, root: DomElement): void => {
  const shield = factory.createElement('div')
  shield.setAttribute('data-mx-ui', 'shield')
  layoutShield(shield)
  root.appendChild(shield)
}
const addDecorations = (factory: DomElementFactory, root: DomElement, feedback: CrosshairFeedback): void => {
  if (feedback.kind === 'damageDirection' && typeof feedback.fallDamage === 'undefined') {
    addDamageEdge(factory, root, feedback)
  }
  if (feedback.kind === 'shield' || feedback.kind === 'shieldDisabled') {
    addShield(factory, root)
  }
}
const styleProgress = (progress: DomElement, feedback: LongMining | Bow, fraction: number): void => {
  progress.style.setProperty('border', `2px solid ${PALETTE_VAR.screenText}`)
  progress.style.setProperty('margin', '0 auto')
  if (feedback.kind === 'longMining') {
    progress.style.setProperty('width', '56px')
    progress.style.setProperty('height', '56px')
    progress.style.setProperty('border-radius', '50%')
    progress.style.setProperty('background', `conic-gradient(${PALETTE_VAR.screenText} ${fraction * PERCENT}%, transparent 0)`)
    progress.style.setProperty('mask', 'radial-gradient(transparent 64%, black 66%)')
  } else {
    progress.style.setProperty('width', '48px')
    progress.style.setProperty('height', '6px')
  }
}
const progressFraction = (feedback: LongMining | Bow): number => {
  if (feedback.kind === 'longMining') {
    return feedback.progress
  }
  return Math.min(feedback.drawSecs, ONE)
}
const addProgressFill = (factory: DomElementFactory, progress: DomElement, feedback: LongMining | Bow): void => {
  const fill = factory.createElement('div')
  if (feedback.kind === 'longMining') {
    fill.style.setProperty('width', '0')
  } else {
    fill.style.setProperty('width', `${progressFraction(feedback) * PERCENT}%`)
  }
  fill.style.setProperty('height', '100%')
  fill.style.setProperty('background-color', PALETTE_VAR.screenText)
  progress.appendChild(fill)
}
type ProgressInput = Readonly<{ feedback: LongMining | Bow; message: string }>
const addProgress = (factory: DomElementFactory, content: DomElement, { feedback, message }: ProgressInput): void => {
  const progress = factory.createElement('div')
  const fraction = progressFraction(feedback)
  progress.setAttribute('role', 'progressbar')
  progress.setAttribute('aria-valuemin', '0')
  progress.setAttribute('aria-valuemax', '100')
  progress.setAttribute('aria-valuenow', String(Math.round(fraction * PERCENT)))
  progress.setAttribute('aria-label', message)
  styleProgress(progress, feedback, fraction)
  addProgressFill(factory, progress, feedback)
  content.appendChild(progress)
}
const feedbackColor = (feedback: CrosshairFeedback): string => {
  if (feedback.kind === 'wrongTool' || feedback.kind === 'shieldDisabled' || feedback.kind === 'hungerNoSprint' || feedback.kind === 'cooldown') {
    return PALETTE_VAR.statusWarn
  }
  if (feedback.kind === 'riding') {
    return PALETTE_VAR.statusInfo
  }
  return PALETTE_VAR.screenText
}
const addContent = (factory: DomElementFactory, content: DomElement, input: Readonly<{ feedback: CrosshairFeedback; message: string }>): void => {
  const { feedback, message } = input
  if (feedback.kind === 'longMining' || (feedback.kind === 'bow' && feedback.arrows > ZERO)) {
    addProgress(factory, content, { feedback, message })
  }
  const label = factory.createElement('div')
  label.style.setProperty('background-color', PALETTE_VAR.scrim)
  label.style.setProperty('color', feedbackColor(feedback))
  label.textContent = message
  content.appendChild(label)
}
const screenFor = (feedback: CrosshairFeedback): string => {
  if (['lure', 'love', 'cooldown', 'baby', 'shear'].includes(feedback.kind)) {
    return 'S34'
  }
  return 'S33'
}
const showFeedback = (factory: DomElementFactory, root: DomElement, input: Readonly<{ feedback: CrosshairFeedback; message: string }>): void => {
  root.removeAttribute('hidden')
  root.setAttribute('data-screen', screenFor(input.feedback))
  root.setAttribute('data-screen-state', input.feedback.kind)
  if (isCaption(input.feedback)) {
    root.setAttribute('aria-live', 'polite')
  } else {
    root.setAttribute('aria-live', 'off')
  }
  const content = makeContent(factory, root, input.feedback)
  addDecorations(factory, root, input.feedback)
  addContent(factory, content, input)
}

const prepareFeedback = (feedback: unknown, language: UiLanguage): Readonly<{ feedback: CrosshairFeedback; message: string; key: string }> | undefined => {
  const decoded = decodeCrosshairFeedback(feedback)
  if (typeof decoded === 'undefined' || (language !== 'en' && language !== 'ja')) { return }
  const message = feedbackText(decoded, language)
  if (typeof message === 'undefined') { return }
  let key = JSON.stringify([decoded, language])
  if (isCaption(decoded)) { key = JSON.stringify([decoded.kind, message]) }
  return { feedback: decoded, key, message }
}

export const createCrosshairFeedbackView = (factory: DomElementFactory, parent: DomElement): CrosshairFeedbackView => {
  const root = makeRoot(factory, parent)
  let previous = ''
  const destroy = (): void => {
    if (previous === '') { return }
    previous = ''
    root.textContent = ''
    root.setAttribute('hidden', '')
    root.removeAttribute('data-screen')
    root.removeAttribute('data-screen-state')
    root.removeAttribute('aria-live')
  }
  const render = (feedback: unknown, language: UiLanguage): void => {
    const prepared = prepareFeedback(feedback, language)
    if (typeof prepared === 'undefined') { destroy(); return }
    if (previous === prepared.key) { return }
    destroy()
    showFeedback(factory, root, prepared)
    previous = prepared.key
  }
  return { destroy, render, root }
}
