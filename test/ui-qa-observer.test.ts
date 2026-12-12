// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { Effect, Schema } from 'effect'
import { createUiQaNamespace, startUiQaObserver } from '../src/application/ui-qa.js'
import { UiQaGoalStageSchema, UiQaMillisecondsSchema } from '../src/domain/ui-qa.js'
import { UiMessageTextSchema } from '../src/domain/ui-language.js'
import { ScreenIdentifierSchema } from '../src/screens/values.js'
import { createScreenToast, createScreenToastQueue, pushScreenToast } from '../src/screens/components.js'

const millis = Schema.decodeUnknownSync(UiQaMillisecondsSchema)
const goalStage = Schema.decodeUnknownSync(UiQaGoalStageSchema)

describe('UI QA observer', () => {
  it('observes the seven read-only operations and screen reappearance', async () => {
    document.body.innerHTML = '<main><p>Visible <span data-allow-internal-ids>private_id</span></p><p hidden>Hidden</p><button data-testid="focus">Focus</button></main>'
    const root = document.querySelector('main')
    if (!root) { throw new Error('Missing test root') }
    let now = 10
    const frames: Array<() => void> = []
    const started = startUiQaObserver({ root, clock: () => millis(now), nextFrame: (callback) => { frames.push(callback) } })
    const { observer } = started
    const unregisterFirst = observer.registerOverlaySource(() => ['pause', 'settings'])
    const unregisterSecond = observer.registerOverlaySource(() => ['inventory'])
    const unregisterOnboarding = observer.registerOnboardingSource(() => ({ look: true, move: false, mine: true, inventory: false, pause: true }))
    const unregisterGoal = observer.registerGoalSource(() => goalStage(3))
    const namespace = createUiQaNamespace(() => ({}), observer.read)
    const button = root.querySelector('button')
    if (!button) { throw new Error('Missing test button') }
    button.focus()
    const screen = document.createElement('section')
    screen.setAttribute('data-screen', 'S04')
    const toast = document.createElement('div')
    toast.setAttribute('data-testid', 'toast-saved')
    toast.textContent = 'Saved'
    screen.append(toast)
    root.append(screen)
    await Promise.resolve()
    expect(await Effect.runPromise(namespace.observe.overlayStack.run({}))).toEqual(['pause', 'settings', 'inventory'])
    expect(await Effect.runPromise(namespace.observe.focusedTestId.run({}))).toBe('focus')
    expect(await Effect.runPromise(namespace.observe.visibleText.run({}))).toEqual(['Visible', 'Focus', 'Saved'])
    expect(await Effect.runPromise(namespace.observe.toasts.run({}))).toEqual([{ kind: 'saved', shownAtMs: 10 }])
    expect(await Effect.runPromise(namespace.observe.lastScreenTimings.run({}))).toEqual([{ screen: 'S04', firstPaintMs: 10, readyMs: null }])
    expect(await Effect.runPromise(namespace.observe.onboarding.run({}))).toEqual({ look: true, move: false, mine: true, inventory: false, pause: true })
    expect(await Effect.runPromise(namespace.observe.goal.run({}))).toBe(3)
    now = 12
    frames.shift()?.()
    expect(await Effect.runPromise(namespace.observe.lastScreenTimings.run({}))).toEqual([{ screen: 'S04', firstPaintMs: 10, readyMs: 12 }])
    screen.remove()
    await Promise.resolve()
    expect(observer.read.toasts()).toEqual([])
    now = 15
    root.append(screen)
    await Promise.resolve()
    expect(observer.read.lastScreenTimings()).toEqual([{ screen: 'S04', firstPaintMs: 10, readyMs: 12 }, { screen: 'S04', firstPaintMs: 15, readyMs: null }])
    unregisterFirst()
    unregisterSecond()
    unregisterOnboarding()
    unregisterGoal()
    expect(observer.read.overlayStack()).toEqual([])
    expect(observer.read.onboarding()).toEqual({ look: false, move: false, mine: false, inventory: false, pause: false })
    expect(observer.read.goal()).toBeNull()
    expect(frames).toHaveLength(1)
    observer.dispose()
    frames.shift()?.()
    expect(observer.read.lastScreenTimings()[1]?.readyMs).toBeNull()
  })

  it('does not mutate sources or DOM when read repeatedly', async () => {
    document.body.innerHTML = '<main><p>text</p></main>'
    const root = document.querySelector('main')
    if (!root) { throw new Error('Missing test root') }
    const stack = ['pause', 'settings'] as const
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(1), nextFrame: (frame) => { frames.push(frame) } })
    observer.registerOverlaySource(() => stack)
    const namespace = createUiQaNamespace(() => ({}), observer.read)
    const before = root.outerHTML
    const results = await Promise.all(Array.from({ length: 3 }, async () => ({
      overlay: await Effect.runPromise(namespace.observe.overlayStack.run({})),
      visible: await Effect.runPromise(namespace.observe.visibleText.run({})),
    })))
    expect(results).toEqual(Array.from({ length: 3 }, () => ({ overlay: stack, visible: ['text'] })))
    expect(stack).toEqual(['pause', 'settings'])
    expect(root.outerHTML).toBe(before)
    observer.dispose()
  })

  it('returns defaults for every operation without a reader', async () => {
    const { observe } = createUiQaNamespace(() => ({}))
    const values = await Promise.all([
      Effect.runPromise(observe.focusedTestId.run({})), Effect.runPromise(observe.goal.run({})),
      Effect.runPromise(observe.lastScreenTimings.run({})), Effect.runPromise(observe.onboarding.run({})),
      Effect.runPromise(observe.overlayStack.run({})), Effect.runPromise(observe.toasts.run({})),
      Effect.runPromise(observe.visibleText.run({})),
    ])
    expect(values).toEqual([null, null, [], { inventory: false, look: false, mine: false, move: false, pause: false }, [], [], []])
  })

  it('keeps replacement sources and ignores unrelated DOM changes', async () => {
    document.body.innerHTML = '<button data-testid="outside">outside</button><main><div data-screen="S01"></div></main>'
    const root = document.querySelector('main')
    const button = document.querySelector('button')
    const screen = document.querySelector('div')
    if (!root || !button || !screen) { throw new Error('Missing test elements') }
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(1), nextFrame: (frame) => { frames.push(frame) } })
    const unregisterGoal = observer.registerGoalSource(() => goalStage(1))
    observer.registerGoalSource(() => goalStage(2))
    unregisterGoal()
    const unregisterOnboarding = observer.registerOnboardingSource(() => ({ inventory: false, look: false, mine: false, move: false, pause: false }))
    observer.registerOnboardingSource(() => ({ inventory: true, look: true, mine: true, move: true, pause: true }))
    unregisterOnboarding()
    expect(observer.read.goal()).toBe(2)
    expect(observer.read.onboarding().look).toBe(true)
    button.focus()
    expect(observer.read.focusedTestId()).toBeNull()
    screen.setAttribute('data-testid', 'toast-example')
    screen.append(document.createTextNode('test'))
    await Promise.resolve()
    expect(observer.read.toasts()).toEqual([{ kind: 'example', shownAtMs: 1 }])
    expect(observer.read.lastScreenTimings()).toHaveLength(1)
    observer.dispose()
  })

  it('retains toast timestamps across real queue redraws', async () => {
    const queue = createScreenToastQueue(document)
    const { root } = queue
    if (!(root instanceof HTMLElement)) { throw new Error('Missing queue root') }
    let now = 100
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(now), nextFrame: (frame) => { frames.push(frame) } })
    const identifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
    const message = Schema.decodeUnknownSync(UiMessageTextSchema)
    const first = createScreenToast(document, { failure: false, kind: identifier('a'), text: message('A') })
    pushScreenToast(queue, first)
    await Promise.resolve()
    now = 900
    pushScreenToast(queue, createScreenToast(document, { failure: false, kind: identifier('b'), text: message('B') }))
    await Promise.resolve()
    expect(observer.read.toasts()).toEqual([{ kind: 'a', shownAtMs: 100 }, { kind: 'b', shownAtMs: 900 }])
    first.setAttribute('data-screen', 'S01')
    await Promise.resolve()
    expect(observer.read.toasts()).toEqual([{ kind: 'a', shownAtMs: 100 }, { kind: 'b', shownAtMs: 900 }])
    observer.dispose()
  })

  it('records only screens present after a DOM mutation batch', async () => {
    const root = document.createElement('main')
    const left = document.createElement('div')
    const right = document.createElement('div')
    root.append(left, right)
    let now = 1
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(now), nextFrame: (frame) => { frames.push(frame) } })
    const screen = document.createElement('div')
    screen.setAttribute('data-screen', 'S01')
    left.append(screen)
    await Promise.resolve()
    now = 2
    right.append(screen)
    const transient = document.createElement('div')
    transient.setAttribute('data-screen', 'S02')
    root.append(transient)
    transient.setAttribute('data-screen', 'S03')
    transient.remove()
    await Promise.resolve()
    expect(observer.read.lastScreenTimings()).toEqual([{ firstPaintMs: 1, readyMs: null, screen: 'S01' }])
    observer.dispose()
  })

  it('records hidden screens when shown and each time they are shown again', async () => {
    const root = document.createElement('main')
    const parent = document.createElement('section')
    parent.hidden = true
    const screen = document.createElement('div')
    screen.setAttribute('data-screen', 'S04')
    parent.append(screen)
    root.append(parent)
    let now = 1
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(now), nextFrame: (frame) => { frames.push(frame) } })
    expect(observer.read.lastScreenTimings()).toEqual([])
    now = 2
    parent.hidden = false
    await Promise.resolve()
    expect(observer.read.lastScreenTimings()).toEqual([{ firstPaintMs: 2, readyMs: null, screen: 'S04' }])
    parent.hidden = true
    await Promise.resolve()
    now = 3
    parent.hidden = false
    await Promise.resolve()
    expect(observer.read.lastScreenTimings()).toEqual([{ firstPaintMs: 2, readyMs: null, screen: 'S04' }, { firstPaintMs: 3, readyMs: null, screen: 'S04' }])
    observer.dispose()
  })

  it('stops observing mutations after disposal', async () => {
    const root = document.createElement('main')
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(1), nextFrame: (frame) => { frames.push(frame) } })
    observer.dispose()
    const element = document.createElement('div')
    element.setAttribute('data-screen', 'S04')
    element.setAttribute('data-testid', 'toast-alert')
    root.append(element)
    await Promise.resolve()
    expect(observer.read.lastScreenTimings()).toEqual([])
    expect(observer.read.toasts()).toEqual([])
  })

  it('excludes text hidden by ancestors and visibility collapse', () => {
    document.body.innerHTML = '<main><div style="display:none"><span>hidden</span></div><span style="visibility:collapse">collapsed</span><span hidden style="display:block">hidden override</span><span>visible</span></main>'
    const root = document.querySelector('main')
    if (!root) { throw new Error('Missing test root') }
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(1), nextFrame: (frame) => { frames.push(frame) } })
    expect(observer.read.visibleText()).toEqual(['visible'])
    observer.dispose()
  })

  it('matches every operation name to its key and exposes only readers', () => {
    const root = document.createElement('main')
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(1), nextFrame: (frame) => { frames.push(frame) } })
    const { observe } = createUiQaNamespace(() => ({}), observer.read)
    expect(Object.entries(observe).map(([key, operation]) => [key, operation.name])).toEqual(
      Object.keys(observe).map((key) => [key, key]),
    )
    expect(Object.keys(observe)).toHaveLength(8)
    expect(Object.keys(observer.read).sort()).toEqual(['focusedTestId', 'goal', 'lastScreenTimings', 'onboarding', 'overlayStack', 'toasts', 'visibleText'])
    observer.dispose()
  })

  it('observes an initially present element root and a removed then restored screen id', async () => {
    const root = document.createElement('main')
    root.setAttribute('data-screen', 'S04')
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root, clock: () => millis(1), nextFrame: (frame) => { frames.push(frame) } })
    expect(observer.read.lastScreenTimings()).toHaveLength(1)
    root.removeAttribute('data-screen')
    await Promise.resolve()
    root.setAttribute('data-screen', 'S04')
    await Promise.resolve()
    expect(observer.read.lastScreenTimings()).toHaveLength(2)
    const first = observer.read.lastScreenTimings()
    const second = observer.read.lastScreenTimings()
    expect(first).not.toBe(second)
    expect(first[0]).not.toBe(second[0])
    const onboarding = { inventory: true, look: true, mine: false, move: false, pause: false }
    observer.registerOnboardingSource(() => onboarding)
    expect(observer.read.onboarding()).not.toBe(onboarding)
    observer.dispose()
  })

  it('observes initial document elements, changes and hidden styles', async () => {
    document.body.innerHTML = '<div data-screen="S01"><span style="display:none">hidden</span><span style="visibility:hidden">hidden too</span><button>unlabelled</button></div>'
    const frames: Array<() => void> = []
    const { observer } = startUiQaObserver({ root: document, clock: () => millis(4), nextFrame: (frame) => { frames.push(frame) } })
    const button = document.querySelector('button')
    if (!button) { throw new Error('Missing test button') }
    button.focus()
    expect(observer.read.focusedTestId()).toBeNull()
    expect(observer.read.visibleText()).toEqual(['unlabelled'])
    expect(observer.read.lastScreenTimings()).toEqual([{ firstPaintMs: 4, readyMs: null, screen: 'S01' }])
    const div = document.querySelector('div')
    if (!div) { throw new Error('Missing screen') }
    div.removeAttribute('data-screen')
    div.setAttribute('data-testid', 'toast-notice')
    await Promise.resolve()
    expect(observer.read.toasts()).toEqual([{ kind: 'notice', shownAtMs: 4 }])
    div.removeAttribute('data-testid')
    await Promise.resolve()
    expect(observer.read.toasts()).toEqual([])
    observer.dispose()
  })
})
