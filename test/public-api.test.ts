/**
 * The barrel is pinned explicitly.
 *
 * `index.ts` is what mc-compose imports. A re-export dropped from it is
 * invisible to every other test here — they all import the modules directly —
 * while breaking the only consumer that matters. Same reasoning as
 * `mc-kernel/test/public-api.test.ts`.
 *
 * The accessibility block below is pinned for a second reason on top of that
 * one. plan.md §3.13 asks for those four assets to be CARRIED OVER from the
 * reference, and an asset that is carried over and then quietly dropped is
 * indistinguishable from one that was never carried over. Listing them by name
 * makes the drop a test failure.
 */
import { describe, expect, it } from '@effect/vitest'
import { Effect } from 'effect'
import * as ui from '../src/index'
import type {
  AchievementToast,
  AchievementToastIcon,
  AchievementToastSubscription,
  AchievementToastTitle,
  AchievementToastView,
  BrewingBottleView,
  BrewingIntent,
  BrewingOperation,
  BrewingSnapshot,
  BrewingStackView,
  BrewingView,
  BrewingViewActions,
  BrewingViewModel,
  DebugOverlayModel,
  DebugOverlaySnapshot,
  DebugOverlayView,
  ColorVisionFilterController,
  ColorVisionMode,
  CreativeInventoryView,
  CreativeInventoryViewActions,
  CreativeInventoryViewOptions,
  CreativeInventoryViewModel,
  CreativeInventoryCategoryView,
  CreativeInventoryItem,
  CreativeItemCategory,
  CreativeItemCategoryFilter,
  CreativeTakeItemFailure,
  CreativeTakeItemOperation,
  FramesPerSecond,
  GpuTimeMilliseconds,
  HudPresentationSnapshot,
  InventoryNavigationDirection,
  ItemDisplayName,
  ItemDisplayNameFailure,
  ItemDisplayNameOptions,
  ItemDisplayNameResolver,
  ItemDisplayNameResolverFailure,
  ItemIcon,
  ItemIconFailure,
  ItemIconResolver,
  ItemIconResolverFailure,
  ItemIconView,
  OnboardingCallbacks,
  OnboardingInput,
  OnboardingIntent,
  OnboardingView,
  OnboardingViewModel,
  PauseMenuCallbacks,
  PauseMenuHostIntent,
  PauseMenuView,
  PauseMenuViewModel,
  SelectedHotbarSlot,
  RecipeBookView,
  RecipeBookViewActions,
  RecipeBookViewOptions,
  RecipeBookEntry,
  RecipeBookViewModel,
  RecipeBookViewModelFailure,
  RecipeGridWidth,
  RecipePlacementFailure,
  RecipePlacementOperation,
  TradeProfession,
  TradeSnapshot,
  TradeView,
  TradeViewActions,
  TradeViewIntent,
  UiLanguage,
  UiLanguageFailure,
  UiMount,
  MotionPreference,
  MotionPreferenceController,
  MotionSetting,
  UiQaDebugOverlayState,
  UiQaNamespace,
  UiQaSnapshot,
  UiQaState,
  UiQaStateOperation,
} from '../src/index'
import { rebind } from '../src/domain/accessibility'
import { hudViewModel } from '../src/domain/hud-view-model'
import { escapePressed } from '../src/domain/modal-stack'
import { UI_STAGE_IDS } from '../src/stages/stage-ids'

describe('public API surface', () => {
  it.effect('re-exports the stage registration contract — the part mc-compose actually consumes', () =>
    Effect.sync(() => {
      const contract = [
        'HeldToolScreenInputSchema',
        'createHeldToolScreenView',
        'createTouchControlsView',
        'heldToolHidesHud',
        'uiStages',
        'makeUiStages',
        // the full plan.md §4.1 module — Layer plus an Effect-valued
        // `frameStages`. Expressible only since the vertical-slice spike; see
        // `stages/registration.ts` on why the array was the obstacle.
        'uiModule',
        'makeUiFrameState',
        'SelectedHotbarSlotSchema',
        'UI_STAGE_IDS',
        'UPSTREAM_STAGE_IDS',
      ]

      for (const name of contract) {
        expect(Object.keys(ui)).toContain(name)
      }
    }),
  )

  // REGRESSION: `stages/*.ts` import `StageId` and `DeltaTimeSecs` straight
  // from @nerima-games/mc-kernel (Wave 1, W1-M7 deleted the local stand-in
  // this repository used to carry). The barrel must not `export *` a kernel
  // re-export path either, or it would publish `StageId` and `DeltaTimeSecs`
  // as API of a package that does not own them. mc-sim, mc-render and
  // mc-playground-kit mention their mirrors in an `index.ts` comment and
  // re-export nothing; this repository matches.
  it.effect('REGRESSION: does not republish mc-kernel’s vocabulary as its own', () =>
    Effect.sync(() => {
      const kernelsToOwn = ['StageId', 'DeltaTimeSecs']
      for (const name of kernelsToOwn) {
        expect(Object.keys(ui)).not.toContain(name)
      }
    }),
  )

  it.effect('REGRESSION: every accessibility asset plan.md §3.13 asks to carry over is still exported', () =>
    Effect.sync(() => {
      const accessibility = [
        // 色覚モード — feColorMatrix daltonisation, canvas only
        'COLOR_VISION_MODES',
        'COLOR_VISION_FILTER_TARGET',
        'colorVisionAttribute',
        // …and the daltonisation ITSELF. The four names above are the SWITCH,
        // and a switch with no matrix behind it corrects nothing: the reference
        // kept the matrices in `index.html:445-460` and they were left there
        // when the rest was carried over. `pnpm preview --stats` reported the
        // half-carry as F5. Pinned here for the same reason as everything else
        // in this list — carried over and then quietly dropped is
        // indistinguishable from never carried over.
        'colorVisionMatrix',
        'colorVisionMatrixValues',
        'applyColorVisionMatrix',
        'COLOR_VISION_FILTER_COLOR_SPACE',
        // reduced-motion
        'resolveMotionPreference',
        'animationDurationMs',
        'shouldAnimate',
        // キーリマッピングUI
        'REBIND_CLEAR_KEYS',
        'rebind',
        'unboundActions',
        // サウンド字幕
        'MAX_VISIBLE_CAPTIONS',
        'CAPTION_LIFETIME_SECS',
        'captionLines',
      ]

      for (const name of accessibility) {
        expect(Object.keys(ui)).toContain(name)
      }
    }),
  )

  it.effect('exports the UI4 language, font, scale, and live accessibility APIs', () =>
    Effect.sync(() => {
      const ui4Apis = [
        'UI_LANGUAGES',
        'UiLanguageSchema',
        'decodeUiLanguage',
        'UI_TRANSLATION_KEY_COUNT',
        'applyUiLanguage',
        'GAME_FONT_FAMILY',
        'GAME_FONT_STACK',
        'GAME_FONT_STYLESHEET_EXPORT',
        'applyUiScale',
        'UI_SCALE_MIN',
        'UI_SCALE_MAX',
        'createColorVisionFilterController',
        'createMotionPreferenceController',
        'focusTargetForElement',
        'moveFocusTarget',
        'inventoryFocusTargetForElement',
      ]

      for (const name of ui4Apis) {
        expect(Object.keys(ui)).toContain(name)
      }
      expect(Object.keys(ui)).not.toContain('setSlotFocusTarget')
      expect(ui.UI_LANGUAGES).toStrictEqual(['en', 'ja'])
      expect(ui.UI_SCALE_MIN).toBe(0.75)
      expect(ui.UI_SCALE_MAX).toBe(1.5)
      expect(ui.UI_TRANSLATION_KEY_COUNT).toBe(471)
    }),
  )

  it.effect('exports the item presentation, recipe book, and Creative catalog contracts', () =>
    Effect.sync(() => {
      const itemUiApis = [
        'defaultItemDisplayNameResolver',
        'resolveItemDisplayName',
        'resolveItemIcon',
        'itemIconView',
        'CREATIVE_ITEM_CATEGORIES',
        'creativeItemCategoryOf',
        'creativeInventoryViewModel',
        'creativeTakeOperationOf',
        'recipeBookViewModel',
        'recipeCraftableInInventory',
        'recipePlacementOperationOf',
        'createCreativeInventoryView',
        'createRecipeBookView',
      ]

      for (const name of itemUiApis) {
        expect(Object.keys(ui)).toContain(name)
      }
      expect(ui.defaultItemDisplayNameResolver).toBeTypeOf('function')
      expect(ui.resolveItemIcon).toBeTypeOf('function')
    }),
  )

  it.effect('keeps the item presentation and screen contracts available from the package root', () =>
    Effect.sync(() => {
      type Ui1Types = [
        ItemDisplayName,
        ItemDisplayNameFailure,
        ItemDisplayNameOptions,
        ItemDisplayNameResolver,
        ItemDisplayNameResolverFailure,
        ItemIcon,
        ItemIconFailure,
        ItemIconResolver,
        ItemIconResolverFailure,
        ItemIconView,
        CreativeInventoryView,
        CreativeInventoryViewActions,
        CreativeInventoryViewOptions,
        CreativeInventoryCategoryView,
        CreativeInventoryItem,
        CreativeInventoryViewModel,
        CreativeItemCategory,
        CreativeItemCategoryFilter,
        CreativeTakeItemFailure,
        CreativeTakeItemOperation,
        RecipeBookView,
        RecipeBookViewActions,
        RecipeBookViewOptions,
        RecipeBookEntry,
        RecipeBookViewModel,
        RecipeBookViewModelFailure,
        RecipeGridWidth,
        RecipePlacementFailure,
        RecipePlacementOperation,
      ]
      const typeContract: Ui1Types | undefined = undefined
      expect(typeContract).toBeUndefined()
    }),
  )

  it.effect('re-exports the W4 A–D presentation APIs through the package root', () =>
    Effect.sync(() => {
      const streamApis = [
        'AchievementToastIconSchema',
        'AchievementToastTitleSchema',
        'AchievementToastSchema',
        'achievementToastFromEvent',
        'ACHIEVEMENT_TOAST_EVENT_SUBSCRIBER_CAPACITY',
        'AchievementToastEventBusLayer',
        'startAchievementToastSubscriber',
        'createAchievementToastView',
        'FramesPerSecondSchema',
        'GpuTimeMillisecondsSchema',
        'debugOverlayModel',
        'createDebugOverlayView',
        'UiQaStateInputSchema',
        'UiQaStateSchema',
        'uiQaStateFromSnapshot',
        'UI_QA_NAMESPACE_NAME',
        'UI_QA_STATE_OPERATION_NAME',
        'createUiQaNamespace',
        'TradeSnapshotSchema',
        'decodeTradeSnapshot',
        'tradeViewModel',
        'createTradeView',
        'brewingViewModel',
        'createBrewingView',
        'onboardingViewModel',
        'createOnboardingView',
        'PAUSE_MENU_ACTION_LABEL',
        'SAVE_AND_QUIT_TO_TITLE_INTENT',
        'pauseMenuViewModel',
        'escapePauseMenu',
        'openPauseSettings',
        'closePauseSettings',
        'resumePauseMenu',
        'createPauseMenuView',
        'createPauseOverlayView',
        'createSleepOverlayView',
        'PAUSE_SCRIM',
      ]

      for (const name of streamApis) {
        expect(Object.keys(ui)).toContain(name)
      }
    }),
  )

  it.effect('keeps the W4 A–D type contracts available from the package root', () =>
    Effect.sync(() => {
      type StreamTypes = [
        AchievementToast,
        AchievementToastIcon,
        AchievementToastSubscription,
        AchievementToastSubscription['join'],
        AchievementToastTitle,
        AchievementToastView,
        BrewingBottleView,
        BrewingIntent,
        BrewingOperation,
        BrewingSnapshot,
        BrewingStackView,
        BrewingView,
        BrewingViewActions,
        BrewingViewModel,
        DebugOverlayModel,
        DebugOverlaySnapshot,
        DebugOverlayView,
        FramesPerSecond,
        GpuTimeMilliseconds,
        OnboardingCallbacks,
        OnboardingInput,
        OnboardingIntent,
        OnboardingView,
        OnboardingViewModel,
        PauseMenuCallbacks,
        SelectedHotbarSlot,
        PauseMenuHostIntent,
        PauseMenuView,
        PauseMenuViewModel,
        TradeProfession,
        TradeSnapshot,
        TradeView,
        TradeViewActions,
        TradeViewIntent,
        UiQaDebugOverlayState,
        UiQaNamespace,
        UiQaSnapshot,
        UiQaState,
        UiQaStateOperation,
      ]
      const typeContract: StreamTypes | undefined = undefined
      expect(typeContract).toBeUndefined()
    }),
  )

  it.effect('keeps the UI4 type contracts available from the package root', () =>
    Effect.sync(() => {
      type Ui4Types = [
        UiLanguage,
        UiLanguageFailure,
        HudPresentationSnapshot,
        ColorVisionMode,
        MotionSetting,
        MotionPreference,
        ColorVisionFilterController,
        MotionPreferenceController,
        InventoryNavigationDirection,
        UiMount,
      ]
      const ui4Types: Ui4Types | undefined = undefined
      expect(ui4Types).toBeUndefined()

      const moveFocus: UiMount['moveFocus'] = (_direction: InventoryNavigationDirection) => true
      expect(moveFocus('right')).toBe(true)
      const notifyHit: UiMount['notifyHit'] = () => undefined
      notifyHit()
    }),
  )

  it.effect('re-exports the view-model domain and the modal stack, which the per-screen previews drive', () =>
    Effect.sync(() => {
      const internal = [
        'HEALTH_POINTS_PER_HEART',
        'DEFAULT_MAX_HEALTH_POINTS',
        'DEFAULT_MAX_HUNGER_POINTS',
        'HOTBAR_SLOT_COUNT',
        'iconRow',
        'hudViewModel',
        'HudPresentationSnapshotSchema',
        'hudPresentationView',
        'spawnSnapshot',
        'emptyModalStack',
        'topOf',
        'openScreen',
        'closeScreen',
        'escapePressed',
        'gameplayInputSuppressed',
        'pointerLockReleased',
        'EXPERIENCE_MODULE_STAGE_PREFIXES',
        'OWN_STAGE_PREFIX',
        // The save indicator's timing, which is a derivation like any other:
        // pure, clock-free (DN-UI-10) and testable without a document.
        'IDLE_SAVE_STATUS',
        'SAVED_VISIBLE_SECS',
        'saveStatus',
        'saveStatusMessage',
        // One derivation for "which of the nine slots is this number", shared by
        // mc-sim's selection and by the keyboard's focus (DN-UI-7c).
        'hotbarSlotIndex',
        // The menu's navigation, which is the half of a menu that is not a
        // click, and the loading screen's floor, which is the whole of what the
        // reference needed a stopwatch to observe.
        'initialMainMenuState',
        'openPanel',
        'backToRoot',
        'worldNameLabel',
        'mainMenuViewModel',
        'LOADING_MINIMUM_VISIBLE_SECS',
        'loadingStatus',
        'loadingScreenView',
        'CROSSHAIR_PULSE_SECS',
        'crosshairViewModel',
        'ENDER_DRAGON_DEFAULT_NAME',
        'bossHealthBarViewModel',
        'strongholdLocatorViewModel',
        'PORTAL_EYE_SLOT_COUNT',
        'portalEyeProgressViewModel',
        'dragonDefeatPresentationKey',
        'dragonDefeatRewardNotification',
        'CHEST_STORAGE_SLOT_COUNT',
        'chestStorageViewModel',
        'chestStorageSlotClickIntent',
        'chestStorageCloseIntent',
        'ANVIL_OPERATION_TARGETS',
        'anvilViewModel',
        'ENCHANTING_OPERATION_TARGETS',
        'enchantingTableViewModel',
      ]

      for (const name of internal) {
        expect(Object.keys(ui)).toContain(name)
      }
    }),
  )

  it.effect('re-exports the DOM layer — the part that turns a view model into elements', () =>
    Effect.sync(() => {
      const dom = [
        // The renderers.
        'createHudView',
        'createGoalTrackerView',
        'createCrosshairFeedbackView',
        'createCaptionView',
        'createInventoryView',
        'createChestStorageView',
        'createAnvilView',
        'createEnchantingTableView',
        // The two screens `docs/e2e-triage.md` §2.1 recorded as 「その画面が mx-ui に
        // まだ無い」. They are pinned for the same reason the accessibility assets
        // are: a screen that was built and then quietly dropped from the barrel
        // is indistinguishable from one that was never built, and the triage row
        // that depends on it would go on reading 「移植済み」.
        'createMainMenuView',
        'createLoadingView',
        'makeUiMount',
        // The reticle. Pinned because its destination was doubted twice and
        // settled twice (`docs/e2e-triage.md` #15): dropping it from the barrel
        // would make it look unbuilt again.
        'createCrosshairView',
        'createCreativeInventoryView',
        'createRecipeBookView',
        // The autosave indicator, and the two names a translation layer or a
        // preview needs to reach its strings. It is pinned here because it is the
        // component the palette survey's headline finding is about: `STATUS_OK`
        // and `STATUS_BUSY` reached no element until it existed, so dropping it
        // would put the survey's fix back to being about numbers (DN-UI-13g/h).
        'createNotSavingBadge',
        'createSaveIndicator',
        'SAVE_STATUS_GLYPH',
        'SAVE_STATUS_LABEL',
        // The focus ring's two halves: the widths that carry the `weight`
        // channel, and — through `HudView.setKeyboardFocus` — the seam where
        // whoever owns input says where the keyboard went (DN-UI-13i).
        'FOCUS_RING_WIDTH',
        'FOCUS_RING_SHADOW_WIDTH',
        'setSlotTabStop',
        'setSlotKeyboardFocus',
        // The palette's consumer. Until this existed, the guarantee in
        // `domain/palette.ts` was proved about numbers and about nothing on a
        // screen — `docs/testing.md` §4 criterion 4 was ⚠️ for exactly that.
        'declarePalette',
        'PALETTE_PROPERTY',
        'PALETTE_VAR',
        'PALETTE_VALUE',
        // The colour-vision switch, finally with a consumer (DN-UI-1a).
        'applyColorVision',
        'COLOR_VISION_ATTRIBUTE',
      ]

      for (const name of dom) {
        expect(Object.keys(ui)).toContain(name)
      }
    }),
  )

  it.effect('REGRESSION: exports no way for a renderer to take a key (DN-UI-4)', () =>
    Effect.sync(() => {
      // The Escape decision has one owner: `escapePressed`, at frame level, paired
      // with mc-render's input design. The barrel must not hand a consumer a
      // renderer-side listener API, because the second owner is how one press
      // closes two screens.
      const listenerShaped = Object.keys(ui).filter(
        (name) => name.toLowerCase().includes('listener') || name.toLowerCase().includes('eventtarget'),
      )
      expect(listenerShaped).toStrictEqual([])
    }),
  )

  it.effect('exposes the same implementations through the barrel as through the modules', () =>
    Effect.sync(() => {
      expect(ui.rebind).toBe(rebind)
      expect(ui.hudViewModel).toBe(hudViewModel)
      expect(ui.escapePressed).toBe(escapePressed)
      expect(ui.UI_STAGE_IDS).toBe(UI_STAGE_IDS)
    }),
  )

  it.effect('REGRESSION: exports nothing that would let a consumer resolve a total stage order', () =>
    Effect.sync(() => {
      // plan.md §2.3-3: the total order is mc-compose's alone.
      const forbidden = ['sortStages', 'stageOrder', 'totalOrder', 'framePipeline', 'runFrame']
      for (const name of forbidden) {
        expect(Object.keys(ui)).not.toContain(name)
      }
    }),
  )
})
