import { Effect, Schema } from 'effect'
import {
  type QaNamespace,
  QaNamespaceNameSchema,
  type QaOperation,
  QaOperationNameSchema,
} from '@nerima-games/mc-kernel'
import {
  type UiQaGoalStage, UiQaGoalStageSchema,
  type UiQaMilliseconds,
  type UiQaOnboarding, UiQaOnboardingSchema,
  type UiQaOverlayTag, UiQaOverlayTagSchema,
  type UiQaSnapshot, type UiQaState, UiQaStateInputSchema, UiQaStateSchema,
  type UiQaText, UiQaTextSchema,
  type UiQaTiming, UiQaTimingSchema,
  type UiQaToast, UiQaToastSchema,
  uiQaStateFromSnapshot,
} from '../domain/ui-qa.js'

export const UI_QA_NAMESPACE_NAME: Schema.Schema.Type<typeof QaNamespaceNameSchema> =
  Schema.decodeUnknownSync(QaNamespaceNameSchema)('ui')
export const UI_QA_STATE_OPERATION_NAME: Schema.Schema.Type<typeof QaOperationNameSchema> =
  Schema.decodeUnknownSync(QaOperationNameSchema)('state')

export type UiQaStateOperation = QaOperation<
  typeof UiQaStateInputSchema,
  typeof UiQaStateSchema,
  Schema.SchemaError | UiQaSnapshotFailure
>

type UiQaSnapshotFailure = Readonly<{ readonly _tag: 'InvalidUiQaSnapshot'; readonly field: string }>

const decodeStrict = <CodecType extends Schema.Codec<unknown>>(
  schema: CodecType,
  input: unknown,
): Effect.Effect<CodecType['Type'], Schema.SchemaError, CodecType['DecodingServices']> =>
  Schema.decodeUnknownEffect(schema, { onExcessProperty: 'error' })(input)

const projectUiQaSnapshot = (
  snapshot: unknown,
): Effect.Effect<UiQaState, Schema.SchemaError | UiQaSnapshotFailure> => {
  const projection = uiQaStateFromSnapshot(snapshot)
  if ('failure' in projection) {
    return Effect.fail({ _tag: 'InvalidUiQaSnapshot', field: projection.failure.field })
  }
  return decodeStrict(UiQaStateSchema, projection)
}

const text = Schema.decodeUnknownSync(UiQaTextSchema)
const OverlaySchema: Schema.Codec<ReadonlyArray<UiQaOverlayTag>, unknown> = Schema.Array(UiQaOverlayTagSchema)
const TextsSchema: Schema.Codec<ReadonlyArray<UiQaText>, unknown> = Schema.Array(UiQaTextSchema)
const nullOr = Schema.NullOr
const FocusSchema: Schema.Codec<UiQaText | null, unknown> = nullOr(UiQaTextSchema)
const ToastsSchema: Schema.Codec<ReadonlyArray<UiQaToast>, unknown> = Schema.Array(UiQaToastSchema)
const TimingsSchema: Schema.Codec<ReadonlyArray<UiQaTiming>, unknown> = Schema.Array(UiQaTimingSchema)
const GoalSchema: Schema.Codec<UiQaGoalStage | null, unknown> = nullOr(UiQaGoalStageSchema)
type Observation<Output extends Schema.Codec<unknown>> = QaOperation<typeof UiQaStateInputSchema, Output, Schema.SchemaError>

export type UiQaReadings = Readonly<{
  overlayStack: () => ReadonlyArray<UiQaOverlayTag>
  focusedTestId: () => UiQaText | null
  visibleText: () => ReadonlyArray<UiQaText>
  toasts: () => ReadonlyArray<UiQaToast>
  lastScreenTimings: () => ReadonlyArray<UiQaTiming>
  onboarding: () => UiQaOnboarding
  goal: () => UiQaGoalStage | null
}>
export type UiQaObserver = Readonly<{
  read: UiQaReadings
  registerOverlaySource: (read: () => ReadonlyArray<UiQaOverlayTag>) => () => void
  registerOnboardingSource: (read: () => UiQaOnboarding) => () => void
  registerGoalSource: (read: () => UiQaGoalStage | null) => () => void
  dispose: () => void
}>
export type UiQaObserverOptions = Readonly<{
  root: Document | HTMLElement
  clock: () => UiQaMilliseconds
  nextFrame: (callback: () => void) => void
}>
export type UiQaObserverStart = Readonly<{
  observer: UiQaObserver
}>

const emptyOnboarding: UiQaOnboarding = { inventory: false, look: false, mine: false, move: false, pause: false }
const emptyReadings: UiQaReadings = {
  focusedTestId: () => null, goal: () => null, lastScreenTimings: () => [], onboarding: () => emptyOnboarding,
  overlayStack: () => [], toasts: () => [], visibleText: () => [],
}

const SHOW_TEXT = 4
const ELEMENT_NODE = 1
const TOAST_PREFIX = 'toast-'

const isVisible = (parent: Element, root: Document | HTMLElement, document: Document): boolean => {
  if (parent.closest('[data-allow-internal-ids], [hidden]')) {
    return false
  }
  let element: Element | null = parent
  while (element && root.contains(element)) {
    const style = document.defaultView?.getComputedStyle(element)
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse') {
      return false
    }
    element = element.parentElement
  }
  return true
}

const visibleText = (root: Document | HTMLElement, document: Document): ReadonlyArray<UiQaText> => {
  const result: Array<UiQaText> = []
  const walker = document.createTreeWalker(root, SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const parent = node.parentElement
    const value = node.textContent?.trim()
    if (parent && value && isVisible(parent, root, document)) {
      result.push(text(value))
    }
  }
  return result
}

const createSources = () => {
  const overlays = new Set<() => ReadonlyArray<UiQaOverlayTag>>()
  let onboarding: (() => UiQaOnboarding) | null = null
  let goal: (() => UiQaGoalStage | null) | null = null
  const registerOverlaySource = (source: () => ReadonlyArray<UiQaOverlayTag>): (() => void) => {
    overlays.add(source)
    return () => { overlays.delete(source) }
  }
  const registerOnboardingSource = (source: () => UiQaOnboarding): (() => void) => {
    onboarding = source
    return () => {
      if (onboarding === source) { onboarding = null }
    }
  }
  const registerGoalSource = (source: () => UiQaGoalStage | null): (() => void) => {
    goal = source
    return () => {
      if (goal === source) { goal = null }
    }
  }
  return {
    goal: () => goal?.() ?? null,
    onboarding: () => ({ ...(onboarding?.() ?? emptyOnboarding) }),
    overlayStack: () => Array.from(overlays).flatMap((source) => source()),
    registerGoalSource, registerOnboardingSource, registerOverlaySource,
  }
}

const focusedTestId = (root: Document | HTMLElement, document: Document): UiQaText | null => {
  const active = document.activeElement
  if (!active || !root.contains(active)) { return null }
  const id = active.getAttribute('data-testid')
  if (id === null) { return null }
  return text(id)
}

const isElement = (node: Node): node is Element => node.nodeType === ELEMENT_NODE

const withElement = (node: Node, action: (element: Element) => void): void => {
  if (isElement(node)) { action(node) }
}

const visit = (node: Node, action: (element: Element) => void): void => {
  withElement(node, (element) => {
    action(element)
    element.querySelectorAll('[data-screen], [data-testid^=toast-]').forEach(action)
  })
}

const createTracking = ({ clock, nextFrame }: UiQaObserverOptions) => {
  const timings: Array<UiQaTiming> = []
  const activeScreens = new Map<Element, UiQaTiming>()
  const activeToasts = new Map<Element, UiQaToast>()
  let disposed = false
  const add = (element: Element): void => {
    const screen = element.getAttribute('data-screen')
    if (screen && !element.closest('[hidden]') && !activeScreens.has(element)) {
      const entry: UiQaTiming = { firstPaintMs: clock(), readyMs: null, screen: text(screen) }
      activeScreens.set(element, entry)
      timings.push(entry)
      nextFrame(() => {
        if (!disposed) {
          const index = timings.indexOf(entry)
          timings[index] = { ...entry, readyMs: clock() }
        }
      })
    }
    const id = element.getAttribute('data-testid')
    if (id?.startsWith(TOAST_PREFIX) && !activeToasts.has(element)) {
      activeToasts.set(element, { kind: text(id.slice(TOAST_PREFIX.length)), shownAtMs: clock() })
    }
  }
  const remove = (element: Element): void => { activeScreens.delete(element); activeToasts.delete(element) }
  const attribute = (element: Element): void => {
    if (!element.hasAttribute('data-screen') || element.closest('[hidden]')) { activeScreens.delete(element) }
    if (!element.getAttribute('data-testid')?.startsWith(TOAST_PREFIX)) { activeToasts.delete(element) }
    add(element)
  }
  return {
    add,
    attribute,
    dispose: () => { disposed = true },
    lastScreenTimings: () => timings.map((entry) => ({ ...entry })),
    remove,
    toasts: () => Array.from(activeToasts.values()),
  }
}

const createMutationHandler = (root: Document | HTMLElement, tracking: ReturnType<typeof createTracking>) => (records: ReadonlyArray<MutationRecord>): void => {
  const add = (element: Element): void => { if (root.contains(element)) { tracking.add(element) } }
  const remove = (element: Element): void => { if (!root.contains(element)) { tracking.remove(element) } }
  for (const record of records) {
    if (record.type === 'attributes') {
      if (root.contains(record.target)) { visit(record.target, tracking.attribute) }
    } else {
      record.removedNodes.forEach((node) => visit(node, remove))
      record.addedNodes.forEach((node) => visit(node, add))
    }
  }
}

const startTracking = (root: Document | HTMLElement, mutationObserver: MutationObserver, tracking: ReturnType<typeof createTracking>): void => {
  mutationObserver.observe(root, { attributeFilter: ['data-screen', 'data-testid', 'hidden'], attributes: true, childList: true, subtree: true })
  if (root.nodeType === ELEMENT_NODE) {
    visit(root, tracking.add)
  } else {
    root.querySelectorAll('[data-screen], [data-testid^=toast-]').forEach(tracking.add)
  }
}

const documentFor = (root: Document | HTMLElement): Document => {
  if (root instanceof Document) { return root }
  return root.ownerDocument
}

const observerResult = ({ mutationObserver, read, tracking, sources }: Readonly<{
  mutationObserver: MutationObserver
  read: UiQaReadings
  tracking: ReturnType<typeof createTracking>
  sources: ReturnType<typeof createSources>
}>): UiQaObserverStart => ({
  observer: {
    dispose: () => { tracking.dispose(); mutationObserver.disconnect() },
    read,
    registerGoalSource: sources.registerGoalSource,
    registerOnboardingSource: sources.registerOnboardingSource,
    registerOverlaySource: sources.registerOverlaySource,
  },
})

const activateObserver = ({ root, document, tracking, sources }: Readonly<{
  root: Document | HTMLElement
  document: Document
  tracking: ReturnType<typeof createTracking>
  sources: ReturnType<typeof createSources>
}>): UiQaObserverStart => {
  const mutationObserver = new MutationObserver(createMutationHandler(root, tracking))
  const read: UiQaReadings = {
    focusedTestId: () => focusedTestId(root, document),
    goal: sources.goal,
    lastScreenTimings: tracking.lastScreenTimings,
    onboarding: sources.onboarding,
    overlayStack: sources.overlayStack,
    toasts: tracking.toasts,
    visibleText: () => visibleText(root, document),
  }
  startTracking(root, mutationObserver, tracking)
  return observerResult({ mutationObserver, read, sources, tracking })
}

export const startUiQaObserver = (options: UiQaObserverOptions): UiQaObserverStart => {
  const document = documentFor(options.root)
  const sources = createSources()
  const tracking = createTracking(options)
  return activateObserver({ document, root: options.root, sources, tracking })
}
const operation = <Output extends Schema.Codec<unknown>>(name: string, output: Output, read: () => Output['Type']): Observation<Output> => ({
  input: UiQaStateInputSchema,
  name: Schema.decodeUnknownSync(QaOperationNameSchema)(name),
  output,
  run: (input) => decodeStrict(UiQaStateInputSchema, input).pipe(Effect.flatMap(() => Effect.sync(read)), Effect.flatMap((value) => decodeStrict(output, value))),
})
export type UiQaNamespace = QaNamespace<Readonly<{
  state: UiQaStateOperation
  overlayStack: Observation<typeof OverlaySchema>
  focusedTestId: Observation<typeof FocusSchema>
  visibleText: Observation<typeof TextsSchema>
  toasts: Observation<typeof ToastsSchema>
  lastScreenTimings: Observation<typeof TimingsSchema>
  onboarding: Observation<typeof UiQaOnboardingSchema>
  goal: Observation<typeof GoalSchema>
}>, Readonly<Record<never, never>>>

export const createUiQaNamespace = (read: () => UiQaSnapshot, readings: UiQaReadings = emptyReadings): UiQaNamespace => {
  const state: UiQaStateOperation = {
    input: UiQaStateInputSchema, name: UI_QA_STATE_OPERATION_NAME, output: UiQaStateSchema,
    run: (input) => decodeStrict(UiQaStateInputSchema, input).pipe(Effect.flatMap(() => Effect.sync(read)), Effect.flatMap(projectUiQaSnapshot)),
  }
  return { command: {}, name: UI_QA_NAMESPACE_NAME, observe: {
    focusedTestId: operation('focusedTestId', FocusSchema, readings.focusedTestId),
    goal: operation('goal', GoalSchema, readings.goal),
    lastScreenTimings: operation('lastScreenTimings', TimingsSchema, readings.lastScreenTimings),
    onboarding: operation('onboarding', UiQaOnboardingSchema, readings.onboarding),
    overlayStack: operation('overlayStack', OverlaySchema, readings.overlayStack),
    state,
    toasts: operation('toasts', ToastsSchema, readings.toasts),
    visibleText: operation('visibleText', TextsSchema, readings.visibleText),
  } }
}
