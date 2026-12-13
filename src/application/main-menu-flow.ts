import { type CreateWorldView, createCreateWorldView } from './create-world-view.js'
import { type DomElement, type DomElementFactory } from './dom-surface.js'
import { type LoadingSessionModel, createLoadingSessionView } from './loading-session-view.js'
import { type UiLanguage, UiMessageTextSchema } from '../domain/ui-language.js'
import { type WorldListItem, createWorldListView } from './world-list-view.js'
import type { CreateWorldRequest } from '../domain/main-menu.js'
import type { MainMenuCallbacks } from './main-menu-view.js'
import { Schema } from 'effect'
import { ScreenNumberSchema } from '../screens/values.js'
import { createMainMenuTitleView } from './main-menu-title-view.js'
import { inheritUiLanguage } from './ui-localization.js'

export type MainMenuFlow = {
  readonly root: DomElement
  readonly render: (worlds: ReadonlyArray<WorldListItem>) => void
  readonly renderLoading: (model: LoadingSessionModel) => void
  readonly destroy: () => void
}

type FlowOptions = {
  readonly callbacks: MainMenuCallbacks
  readonly onHelp: () => void
  readonly onLanguage?: (language: UiLanguage) => void
  readonly loadingActions?: { readonly start: () => void; readonly cancel: () => void }
}
type FlowScreen = 'title' | 'worlds' | 'create' | 'loading'
const INITIAL_PROGRESS = 0
const initialScreenNumber = Schema.decodeUnknownSync(ScreenNumberSchema)(INITIAL_PROGRESS)
const messageText = Schema.decodeUnknownSync(UiMessageTextSchema)
const setScreenVisible = (root: DomElement, visible: boolean): void => {
  if (visible) { root.removeAttribute('hidden') } else { root.setAttribute('hidden', '') }
}

const createFlowRoot = (factory: DomElementFactory, parent: DomElement): DomElement => {
  const root = factory.createElement('main')
  root.setAttribute('data-mx-ui', 'main-menu-flow')
  root.style.setProperty('height', 'calc(100vh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow-y', 'auto')
  inheritUiLanguage(parent, root)
  parent.appendChild(root)
  return root
}

class MainMenuFlowController implements MainMenuFlow {
  readonly root: DomElement
  private readonly loading: ReturnType<typeof createLoadingSessionView>
  private readonly title: ReturnType<typeof createMainMenuTitleView>
  private readonly list: ReturnType<typeof createWorldListView>
  private readonly factory: DomElementFactory
  private readonly options: FlowOptions
  private worlds: ReadonlyArray<WorldListItem> = []
  private createView: CreateWorldView | null = null
  private origin: 'title' | 'worlds' = 'title'

  constructor(factory: DomElementFactory, parent: DomElement, options: FlowOptions) {
    this.factory = factory
    this.options = options
    this.root = createFlowRoot(factory, parent)
    this.loading = createLoadingSessionView(factory, this.root, {
      cancel: () => options.loadingActions?.cancel(),
      start: () => options.loadingActions?.start(),
    })
    this.title = this.createTitle()
    this.list = this.createList()
    this.title.render([])
    this.list.render([])
    this.show('title')
  }

  private createTitle(): ReturnType<typeof createMainMenuTitleView> {
    const actions = {
      create: () => this.openCreate('title'),
      help: this.options.onHelp,
      load: (world: WorldListItem) => this.openExisting(world),
      multiplayer: () => this.options.callbacks.onOpenMultiplayer?.(),
      settings: () => this.options.callbacks.onOpenSettings?.(),
      worlds: () => this.show('worlds'),
    }
    const language = this.options.onLanguage
    if (typeof language !== 'undefined') {
      return createMainMenuTitleView(this.factory, this.root, { ...actions, language })
    }
    return createMainMenuTitleView(this.factory, this.root, actions)
  }

  private createList(): ReturnType<typeof createWorldListView> {
    return createWorldListView(this.factory, this.root, {
      back: () => this.show('title'),
      create: () => this.openCreate('worlds'),
      exportWorld: (world) => this.options.callbacks.onExportWorld?.(world),
      play: (world) => this.openExisting(world),
      remove: (world) => this.options.callbacks.onDeleteWorld?.(world),
    })
  }

  private show(screen: FlowScreen): void {
    setScreenVisible(this.title.root, screen === 'title')
    setScreenVisible(this.list.root, screen === 'worlds')
    if (screen !== 'create') { this.createView?.destroy(); this.createView = null }
    if (screen !== 'loading') { this.loading.render() }
  }

  private openExisting(world: WorldListItem): void {
    this.show('loading')
    this.loading.render({ difficulty: '', elapsedWithoutProgressSeconds: initialScreenNumber, fraction: initialScreenNumber, mode: '', multiplayer: false, phase: 'loading', stage: INITIAL_PROGRESS, worldName: messageText(world.name) })
    this.options.callbacks.onLoadWorld?.(world)
  }

  private submitWorld(request: CreateWorldRequest): void {
    this.show('loading')
    this.loading.render({ difficulty: request.difficulty, elapsedWithoutProgressSeconds: initialScreenNumber, fraction: initialScreenNumber, mode: request.mode, multiplayer: false, phase: 'loading', stage: INITIAL_PROGRESS, worldName: messageText(request.name) })
    this.options.callbacks.onCreateWorld?.(request)
  }

  private openCreate(from: 'title' | 'worlds'): void {
    this.origin = from
    this.createView?.destroy()
    this.createView = createCreateWorldView(this.factory, this.root, {
      existingNames: this.worlds.map((world) => world.name),
      onBack: () => this.show(this.origin),
      onCreateWorld: (request) => this.submitWorld(request),
    })
    this.show('create')
  }

  readonly render = (worlds: ReadonlyArray<WorldListItem>): void => {
    this.worlds = [...worlds].sort((left, right) => (right.lastPlayed ?? INITIAL_PROGRESS) - (left.lastPlayed ?? INITIAL_PROGRESS))
    this.title.render(this.worlds)
    this.list.render(this.worlds)
  }

  readonly renderLoading = (model: LoadingSessionModel): void => {
    this.show('loading')
    this.loading.render(model)
  }

  readonly destroy = (): void => {
    this.createView?.destroy()
    this.title.destroy()
    this.list.destroy()
    this.loading.destroy()
    this.root.setAttribute('hidden', '')
  }
}

export const createMainMenuFlow = (factory: DomElementFactory, parent: DomElement, options: FlowOptions): MainMenuFlow =>
  new MainMenuFlowController(factory, parent, options)
