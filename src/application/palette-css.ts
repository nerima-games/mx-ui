/**
 * How a palette token becomes a colour on a screen.
 *
 * ---------------------------------------------------------------------------
 * THE DECISION: custom properties, declared on the MOUNTED ROOT
 * ---------------------------------------------------------------------------
 *
 * Three ways were available. The choice is not about taste, and two of the three
 * arguments below come from constraints this repository had already written down
 * before there was anything to render.
 *
 * **Rejected — a generated stylesheet (`<style>` + class rules).** It needs
 * `document.head`, and `docs/public-api.md` §4-1 constraint 1 forbids mx-ui from
 * going looking for the document: 「`document` を自分で探しに行かない。探しに行くと、
 * 各画面プレビューが同一ページで複数の mx-ui を立てられなくなる」. A stylesheet is a
 * document-global object, so two mx-ui instances on one preview page would fight
 * over one set of rules — which is exactly the outcome that constraint exists to
 * prevent, arriving by a different route.
 *
 * **Rejected — inline `style="color: #e02828"` per element.** It writes the
 * token VALUE into every element that uses it, so `HEART` appears ten times in
 * the DOM for one heart row, and a re-render has to compare a colour string on
 * every icon on every frame. It also makes "did the palette reach the screen?"
 * a question with N answers instead of one.
 *
 * **Chosen — custom properties on the root element the host hands us**, with
 * every consuming element referencing `var(--mx-ui-heart)` and never a literal.
 * The token value is written exactly once per mount; a state change swaps WHICH
 * variable an element references, never a colour.
 *
 * ---------------------------------------------------------------------------
 * Why the ROOT and not `:root` / `<body>` — the interaction the task names
 * ---------------------------------------------------------------------------
 *
 * Custom properties inherit. That is what makes them cheap, and it is also the
 * thing to check against `domain/accessibility.ts`, which scopes the
 * daltonisation to the canvas and nothing else
 * (`COLOR_VISION_FILTER_TARGET = 'canvas'`, DN-UI-1a). The reference flipped
 * `data-color-vision` on `<body>` and let CSS narrow the filter down to the
 * canvas — a `<body>`-level hook narrowed by a selector.
 *
 * Declaring the palette at `:root` or on `<body>` would put the two in the same
 * scope, and the failure that becomes reachable is precisely the one DN-UI-1a
 * exists to forbid. `body[data-color-vision="protanopia"] { --mx-ui-heart: … }`
 * is a one-line, entirely natural rule for somebody who finds the hook and the
 * tokens sitting on the same element — and it re-tints UI chrome that was
 * authored to a contrast floor and measured against it, producing a HUD harder
 * to read than the one they started with. Keeping the tokens on mx-ui's own root
 * means no selector can be written that varies a token by colour-vision mode
 * without first reaching across two different elements on purpose.
 *
 * There is a second, sharper reason, and it is about the guarantee rather than
 * about a mistake. `domain/palette.ts` states G1 「against mx-ui's OWN surfaces
 * only」 and states what is NOT guaranteed: 「Anything drawn directly over the
 * rendered scene… a glyph over an arbitrary world pixel has no contrast floor
 * and mx-ui does not claim one」. Scoping the declarations to the mounted root
 * makes the set of elements that can SEE a token and the set of elements the
 * guarantee COVERS the same set, by construction. At `:root` the canvas subtree
 * is inside the first set and outside the second, and nothing would say so.
 *
 * ---------------------------------------------------------------------------
 * The one rule this file enforces
 * ---------------------------------------------------------------------------
 *
 * `domain/palette.ts` on `Rgb`: 「`hex` and `cssColor` render it for a
 * stylesheet; those are the only two ways a DOM layer should ever turn a token
 * into text, so that nobody re-derives `rgba(...)` by hand and drifts」. Every
 * value below is `cssColor(token)`. There is no colour literal in
 * `application/`, and `test/palette-css.test.ts` fails if a token is added to
 * `domain/palette.ts` without arriving here.
 */
import {
  DURABILITY_HIGH,
  DURABILITY_LOW,
  FOCUS_RING,
  FOCUS_RING_SHADOW,
  HEART,
  ICON_EMPTY,
  INK,
  INK_FAINT,
  INK_MUTED,
  LOADING_BACKGROUND,
  METER_TRACK,
  ONBOARDING_PANEL,
  ONBOARDING_PANEL_ALPHA,
  PAUSE_SCRIM,
  PAUSE_SCRIM_ALPHA,
  PLAYER_NAME_1,
  PLAYER_NAME_2,
  PLAYER_NAME_3,
  PLAYER_NAME_4,
  PLAYER_NAME_5,
  PLAYER_NAME_6,
  PLAYER_NAME_7,
  PLAYER_NAME_8,
  QUIT_BACKGROUND,
  type Rgb,
  SCREEN_TEXT,
  SCRIM,
  SCRIM_ALPHA,
  SHANK,
  SLOT_BORDER,
  SLOT_FILL,
  SLOT_FILL_ALPHA,
  SLOT_SELECTED,
  STARTUP_BACKGROUND,
  STATUS_ALERT,
  STATUS_BUSY,
  STATUS_INFO,
  STATUS_OK,
  STATUS_WARN,
  SURFACE,
  SURFACE_RAISED,
  TRAVEL_END,
  TRAVEL_NETHER,
  TRAVEL_OVERWORLD,
  TRAVEL_PORTAL,
  TRAVEL_PORTAL_HIGH,
  TRAVEL_PORTAL_LOW,
  TRAVEL_PORTAL_REDUCED,
  XP_FILL,
  XP_FILL_HIGHLIGHT,
  XP_LEVEL,
  cssColor,
} from '../domain/palette.js'
import type { DomElement } from './dom-surface.js'

/**
 * The prefix, and why it is not `--ui-` or `--color-`.
 *
 * mx-ui mounts inside a page it does not own — mc-compose's, or a preview's,
 * alongside mc-render's canvas. A custom property is inherited by everything
 * below the element that declares it, so a short name is a name that will
 * eventually collide with somebody else's.
 */
export const PALETTE_PROPERTY_PREFIX = '--mx-ui-'

/**
 * Every token, by the name the DOM knows it as.
 *
 * The keys are this file's vocabulary; the property names are what appears in
 * the document. Both are written out rather than derived from the constant names
 * in `domain/palette.ts`, because a rename there should be a visible diff here
 * and not a silently different property name in a shipped stylesheet.
 */
export const PALETTE_PROPERTY = {
  durabilityHigh: '--mx-ui-durability-high',
  durabilityLow: '--mx-ui-durability-low',
  focusRing: '--mx-ui-focus-ring',
  focusRingShadow: '--mx-ui-focus-ring-shadow',
  heart: '--mx-ui-heart',
  iconEmpty: '--mx-ui-icon-empty',
  ink: '--mx-ui-ink',
  inkFaint: '--mx-ui-ink-faint',
  inkMuted: '--mx-ui-ink-muted',
  loadingBackground: '--mx-ui-loading-background',
  meterTrack: '--mx-ui-meter-track',
  onboardingPanel: '--mx-ui-onboarding-panel',
  pauseScrim: '--mx-ui-pause-scrim',
  playerName1: '--mx-ui-player-name-1',
  playerName2: '--mx-ui-player-name-2',
  playerName3: '--mx-ui-player-name-3',
  playerName4: '--mx-ui-player-name-4',
  playerName5: '--mx-ui-player-name-5',
  playerName6: '--mx-ui-player-name-6',
  playerName7: '--mx-ui-player-name-7',
  playerName8: '--mx-ui-player-name-8',
  quitBackground: '--mx-ui-quit-background',
  screenText: '--mx-ui-screen-text',
  scrim: '--mx-ui-scrim',
  shank: '--mx-ui-shank',
  slotBorder: '--mx-ui-slot-border',
  slotFill: '--mx-ui-slot-fill',
  slotSelected: '--mx-ui-slot-selected',
  startupBackground: '--mx-ui-startup-background',
  statusAlert: '--mx-ui-status-alert',
  statusBusy: '--mx-ui-status-busy',
  statusInfo: '--mx-ui-status-info',
  statusOk: '--mx-ui-status-ok',
  statusWarn: '--mx-ui-status-warn',
  surface: '--mx-ui-surface',
  surfaceRaised: '--mx-ui-surface-raised',
  travelEnd: '--mx-ui-travel-end',
  travelNether: '--mx-ui-travel-nether',
  travelOverworld: '--mx-ui-travel-overworld',
  travelPortal: '--mx-ui-travel-portal',
  travelPortalHigh: '--mx-ui-travel-portal-high',
  travelPortalLow: '--mx-ui-travel-portal-low',
  travelPortalReduced: '--mx-ui-travel-portal-reduced',
  xpFill: '--mx-ui-xp-fill',
  xpFillHighlight: '--mx-ui-xp-fill-highlight',
  xpLevel: '--mx-ui-xp-level',
} as const

export type PaletteTokenName = keyof typeof PALETTE_PROPERTY

/**
 * The `Rgb` behind each property.
 *
 * Exported so `test/palette-css.test.ts` can sweep `domain/palette.ts` for
 * exported `Rgb` constants and check that every one of them is the source of a
 * property. A token defined and never surfaced is a token whose measured
 * guarantee describes nothing on screen — which is the gap this whole directory
 * exists to close, reappearing one token at a time.
 */
export const PALETTE_SOURCE: Readonly<Record<PaletteTokenName, Rgb>> = {
  durabilityHigh: DURABILITY_HIGH,
  durabilityLow: DURABILITY_LOW,
  focusRing: FOCUS_RING,
  focusRingShadow: FOCUS_RING_SHADOW,
  heart: HEART,
  iconEmpty: ICON_EMPTY,
  ink: INK,
  inkFaint: INK_FAINT,
  inkMuted: INK_MUTED,
  loadingBackground: LOADING_BACKGROUND,
  meterTrack: METER_TRACK,
  onboardingPanel: ONBOARDING_PANEL,
  pauseScrim: PAUSE_SCRIM,
  playerName1: PLAYER_NAME_1,
  playerName2: PLAYER_NAME_2,
  playerName3: PLAYER_NAME_3,
  playerName4: PLAYER_NAME_4,
  playerName5: PLAYER_NAME_5,
  playerName6: PLAYER_NAME_6,
  playerName7: PLAYER_NAME_7,
  playerName8: PLAYER_NAME_8,
  quitBackground: QUIT_BACKGROUND,
  screenText: SCREEN_TEXT,
  scrim: SCRIM,
  shank: SHANK,
  slotBorder: SLOT_BORDER,
  slotFill: SLOT_FILL,
  slotSelected: SLOT_SELECTED,
  startupBackground: STARTUP_BACKGROUND,
  statusAlert: STATUS_ALERT,
  statusBusy: STATUS_BUSY,
  statusInfo: STATUS_INFO,
  statusOk: STATUS_OK,
  statusWarn: STATUS_WARN,
  surface: SURFACE,
  surfaceRaised: SURFACE_RAISED,
  travelEnd: TRAVEL_END,
  travelNether: TRAVEL_NETHER,
  travelOverworld: TRAVEL_OVERWORLD,
  travelPortal: TRAVEL_PORTAL,
  travelPortalHigh: TRAVEL_PORTAL_HIGH,
  travelPortalLow: TRAVEL_PORTAL_LOW,
  travelPortalReduced: TRAVEL_PORTAL_REDUCED,
  xpFill: XP_FILL,
  xpFillHighlight: XP_FILL_HIGHLIGHT,
  xpLevel: XP_LEVEL,
}

/**
 * The two tokens that are not opaque.
 *
 * `SCRIM_ALPHA` is the reason G1 can be stated at all, and `domain/palette.ts`
 * records that 0.88 → 0.90 was the difference between a claim and an
 * aspiration. Losing the alpha on the way to the document would lose the
 * guarantee silently: the colour would still look approximately right.
 */
const PALETTE_ALPHA: Partial<Readonly<Record<PaletteTokenName, number>>> = {
  onboardingPanel: ONBOARDING_PANEL_ALPHA,
  pauseScrim: PAUSE_SCRIM_ALPHA,
  scrim: SCRIM_ALPHA,
  slotFill: SLOT_FILL_ALPHA,
}

const isPaletteTokenName = (name: string): name is PaletteTokenName => name in PALETTE_PROPERTY

type PaletteFields = { readonly [TokenName in PaletteTokenName]: string }

export const PALETTE_TOKEN_NAMES: ReadonlyArray<PaletteTokenName> = Object.keys(PALETTE_PROPERTY).filter(
  isPaletteTokenName,
)

/** The CSS text of each token — `cssColor` and nothing hand-written. */
export const PALETTE_VALUE: PaletteFields = Object.freeze({
  durabilityHigh: cssColor(PALETTE_SOURCE.durabilityHigh, PALETTE_ALPHA.durabilityHigh),
  durabilityLow: cssColor(PALETTE_SOURCE.durabilityLow, PALETTE_ALPHA.durabilityLow),
  focusRing: cssColor(PALETTE_SOURCE.focusRing, PALETTE_ALPHA.focusRing),
  focusRingShadow: cssColor(PALETTE_SOURCE.focusRingShadow, PALETTE_ALPHA.focusRingShadow),
  heart: cssColor(PALETTE_SOURCE.heart, PALETTE_ALPHA.heart),
  iconEmpty: cssColor(PALETTE_SOURCE.iconEmpty, PALETTE_ALPHA.iconEmpty),
  ink: cssColor(PALETTE_SOURCE.ink, PALETTE_ALPHA.ink),
  inkFaint: cssColor(PALETTE_SOURCE.inkFaint, PALETTE_ALPHA.inkFaint),
  inkMuted: cssColor(PALETTE_SOURCE.inkMuted, PALETTE_ALPHA.inkMuted),
  loadingBackground: cssColor(PALETTE_SOURCE.loadingBackground),
  meterTrack: cssColor(PALETTE_SOURCE.meterTrack, PALETTE_ALPHA.meterTrack),
  onboardingPanel: cssColor(PALETTE_SOURCE.onboardingPanel, PALETTE_ALPHA.onboardingPanel),
  pauseScrim: cssColor(PALETTE_SOURCE.pauseScrim, PALETTE_ALPHA.pauseScrim),
  playerName1: cssColor(PALETTE_SOURCE.playerName1),
  playerName2: cssColor(PALETTE_SOURCE.playerName2),
  playerName3: cssColor(PALETTE_SOURCE.playerName3),
  playerName4: cssColor(PALETTE_SOURCE.playerName4),
  playerName5: cssColor(PALETTE_SOURCE.playerName5),
  playerName6: cssColor(PALETTE_SOURCE.playerName6),
  playerName7: cssColor(PALETTE_SOURCE.playerName7),
  playerName8: cssColor(PALETTE_SOURCE.playerName8),
  quitBackground: cssColor(PALETTE_SOURCE.quitBackground),
  screenText: cssColor(PALETTE_SOURCE.screenText),
  scrim: cssColor(PALETTE_SOURCE.scrim, PALETTE_ALPHA.scrim),
  shank: cssColor(PALETTE_SOURCE.shank, PALETTE_ALPHA.shank),
  slotBorder: cssColor(PALETTE_SOURCE.slotBorder, PALETTE_ALPHA.slotBorder),
  slotFill: cssColor(PALETTE_SOURCE.slotFill, PALETTE_ALPHA.slotFill),
  slotSelected: cssColor(PALETTE_SOURCE.slotSelected, PALETTE_ALPHA.slotSelected),
  startupBackground: cssColor(PALETTE_SOURCE.startupBackground),
  statusAlert: cssColor(PALETTE_SOURCE.statusAlert, PALETTE_ALPHA.statusAlert),
  statusBusy: cssColor(PALETTE_SOURCE.statusBusy, PALETTE_ALPHA.statusBusy),
  statusInfo: cssColor(PALETTE_SOURCE.statusInfo, PALETTE_ALPHA.statusInfo),
  statusOk: cssColor(PALETTE_SOURCE.statusOk, PALETTE_ALPHA.statusOk),
  statusWarn: cssColor(PALETTE_SOURCE.statusWarn, PALETTE_ALPHA.statusWarn),
  surface: cssColor(PALETTE_SOURCE.surface, PALETTE_ALPHA.surface),
  surfaceRaised: cssColor(PALETTE_SOURCE.surfaceRaised, PALETTE_ALPHA.surfaceRaised),
  travelEnd: cssColor(PALETTE_SOURCE.travelEnd),
  travelNether: cssColor(PALETTE_SOURCE.travelNether),
  travelOverworld: cssColor(PALETTE_SOURCE.travelOverworld),
  travelPortal: cssColor(PALETTE_SOURCE.travelPortal),
  travelPortalHigh: cssColor(PALETTE_SOURCE.travelPortalHigh),
  travelPortalLow: cssColor(PALETTE_SOURCE.travelPortalLow),
  travelPortalReduced: cssColor(PALETTE_SOURCE.travelPortalReduced),
  xpFill: cssColor(PALETTE_SOURCE.xpFill, PALETTE_ALPHA.xpFill),
  xpFillHighlight: cssColor(PALETTE_SOURCE.xpFillHighlight, PALETTE_ALPHA.xpFillHighlight),
  xpLevel: cssColor(PALETTE_SOURCE.xpLevel, PALETTE_ALPHA.xpLevel),
})

/**
 * `var(--mx-ui-heart)` and its twenty-two siblings, built once at module load.
 *
 * Built rather than written out so the two can never disagree, and built ONCE so
 * that no render ever allocates a `var(...)` string. Every colour a renderer
 * writes comes from here, so a state change costs one comparison and at most one
 * `setProperty` of a short constant.
 */
export const PALETTE_VAR: PaletteFields = Object.freeze({
  durabilityHigh: `var(${PALETTE_PROPERTY.durabilityHigh})`,
  durabilityLow: `var(${PALETTE_PROPERTY.durabilityLow})`,
  focusRing: `var(${PALETTE_PROPERTY.focusRing})`,
  focusRingShadow: `var(${PALETTE_PROPERTY.focusRingShadow})`,
  heart: `var(${PALETTE_PROPERTY.heart})`,
  iconEmpty: `var(${PALETTE_PROPERTY.iconEmpty})`,
  ink: `var(${PALETTE_PROPERTY.ink})`,
  inkFaint: `var(${PALETTE_PROPERTY.inkFaint})`,
  inkMuted: `var(${PALETTE_PROPERTY.inkMuted})`,
  loadingBackground: `var(${PALETTE_PROPERTY.loadingBackground})`,
  meterTrack: `var(${PALETTE_PROPERTY.meterTrack})`,
  onboardingPanel: `var(${PALETTE_PROPERTY.onboardingPanel})`,
  pauseScrim: `var(${PALETTE_PROPERTY.pauseScrim})`,
  playerName1: `var(${PALETTE_PROPERTY.playerName1})`,
  playerName2: `var(${PALETTE_PROPERTY.playerName2})`,
  playerName3: `var(${PALETTE_PROPERTY.playerName3})`,
  playerName4: `var(${PALETTE_PROPERTY.playerName4})`,
  playerName5: `var(${PALETTE_PROPERTY.playerName5})`,
  playerName6: `var(${PALETTE_PROPERTY.playerName6})`,
  playerName7: `var(${PALETTE_PROPERTY.playerName7})`,
  playerName8: `var(${PALETTE_PROPERTY.playerName8})`,
  quitBackground: `var(${PALETTE_PROPERTY.quitBackground})`,
  screenText: `var(${PALETTE_PROPERTY.screenText})`,
  scrim: `var(${PALETTE_PROPERTY.scrim})`,
  shank: `var(${PALETTE_PROPERTY.shank})`,
  slotBorder: `var(${PALETTE_PROPERTY.slotBorder})`,
  slotFill: `var(${PALETTE_PROPERTY.slotFill})`,
  slotSelected: `var(${PALETTE_PROPERTY.slotSelected})`,
  startupBackground: `var(${PALETTE_PROPERTY.startupBackground})`,
  statusAlert: `var(${PALETTE_PROPERTY.statusAlert})`,
  statusBusy: `var(${PALETTE_PROPERTY.statusBusy})`,
  statusInfo: `var(${PALETTE_PROPERTY.statusInfo})`,
  statusOk: `var(${PALETTE_PROPERTY.statusOk})`,
  statusWarn: `var(${PALETTE_PROPERTY.statusWarn})`,
  surface: `var(${PALETTE_PROPERTY.surface})`,
  surfaceRaised: `var(${PALETTE_PROPERTY.surfaceRaised})`,
  travelEnd: `var(${PALETTE_PROPERTY.travelEnd})`,
  travelNether: `var(${PALETTE_PROPERTY.travelNether})`,
  travelOverworld: `var(${PALETTE_PROPERTY.travelOverworld})`,
  travelPortal: `var(${PALETTE_PROPERTY.travelPortal})`,
  travelPortalHigh: `var(${PALETTE_PROPERTY.travelPortalHigh})`,
  travelPortalLow: `var(${PALETTE_PROPERTY.travelPortalLow})`,
  travelPortalReduced: `var(${PALETTE_PROPERTY.travelPortalReduced})`,
  xpFill: `var(${PALETTE_PROPERTY.xpFill})`,
  xpFillHighlight: `var(${PALETTE_PROPERTY.xpFillHighlight})`,
  xpLevel: `var(${PALETTE_PROPERTY.xpLevel})`,
})

/**
 * Declare the whole palette on one element.
 *
 * Called once, on the root a view builds. Twenty-three `setProperty` calls at
 * mount and none thereafter — this is not on the frame path, and is the reason
 * nothing on the frame path ever writes a colour.
 */
export const declarePalette = (root: DomElement): void => {
  for (const name of PALETTE_TOKEN_NAMES) {
    root.style.setProperty(PALETTE_PROPERTY[name], PALETTE_VALUE[name])
  }
}
