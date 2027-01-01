# @nerima-games/mx-ui

## 0.22.1

### Patch Changes

- Display vanilla enchantments stored with namespaced identifiers.

## 0.22.0

### Minor Changes

- Allow furnace screens to render the player inventory with host interaction state.

### Patch Changes

- Pass host inventory interaction through anvil and enchanting screens, and categorize the new tree log and leaf items.

## 0.21.2

### Patch Changes

- Update kernel, simulation, and rendering dependency pins.
- Enable inventory interaction in anvil and enchanting screens, and categorize the new tree logs and leaves.

## 0.21.1

### Patch Changes

- Queue advancement notifications when all slots are occupied and expose waiting achievement events for language changes.

## 0.21.0

### Minor Changes

- `createOnboardingGuideView` accepts `input: 'gamepad'` with button wording, and an optional `howToPlayHint: false` that drops the "Press H for How to Play" sentence.

## 0.20.0

### Minor Changes

- Add cooking stations and smooth stone to the creative inventory.
  Show readable ingredient tag names in recipes and expose the tag name resolver.

- Add graphics quality and software renderer notifications.

## 0.19.0

### Minor Changes

- Show "withering" as the cause on the death screen when the Wither effect kills the player. `deathCause` accepts `'wither'`, the damage cause that mx-gameplay 0.26.0 adds.

## 0.18.1

### Patch Changes

- The icon image in a slot no longer starts an image drag of its own, so a drag that begins on the icon drags the slot. WebKit never delivered a drop for the image drag, which left the item where it was.

## 0.18.0

### Minor Changes

- List the `milk_bucket` item under the creative inventory's food category and move to the mc-kernel release that defines it.

- Say what killed the player in a full sentence on the death screen.
  
  - `HudPresentationSnapshot` gains optional `deathMob` (entity type ID) and `deathFallBlocks`.
  - Drowning, starvation, lava, fire, explosion and void deaths use their sentence without any host change.
  - A mob or fall death without its detail keeps the short label.

- Keep each world row to its play button and one "…" button.
  
  - The "…" button opens rename, duplicate, export and delete, in that order. Escape closes them.
  - A row now holds two direct buttons and a `role="group"` element with the other four. A host that styles or presses row buttons by position must follow.
  - The storage line shows sizes as KB, MB, GB or TB instead of plain byte counts.

## 0.17.0

### Minor Changes

- Add `createNotSavingBadge` for the persistent "Not saving" indicator, and the notification kinds `spawnSet`, `reconnected` and `travelFailed`.

## 0.16.0

### Minor Changes

- Screens now show only what the host provides.
  
  - Settings: the optional `rows` field limits the visible rows, the key list and the gamepad block.
  - How to play: an action without a key has no card.
  - Multiplayer join: `protocol` is optional and is left out when absent. The recent-server heading is hidden while the list is empty.
  - Player list: `max` and per-participant `latency` are optional. A response time is shown only for rows that have one.
  - Debug overlay: the F3+G and F3+B hints need `createDebugOverlayView(..., { chunkBorders: true, hitboxes: true })`.
  - Title: the arrow keys move between the buttons, and the first usable button takes focus on the first render.
  - Death screen: optional dropped-item, expiry, marker and respawn-delay values, and optional `onSaveQuit` and `onCopyCoordinates` actions.
  - Storage containers: buttons and their descriptions appear only for the actions the host handles.
  - Chest storage machine: the rules text needs `showRules: true`.
  - Anvil: `condition` is optional.
  - Trade: offer buttons carry `data-trade-offer-id`.
  - Brewing: the slots are labelled, and `CollectBottle` names the bottle it came from.
  - Inventory: the crafting output and grid have a stable size.
  - Recipe book: item names follow the interface language.

## 0.15.0

### Minor Changes

- Add the S29 touch controls view with a hold-to-use button, and name a spinning clock.

## 0.14.0

### Minor Changes

- Allow save indicators to omit the export action and last successful save time.

## 0.13.0

### Minor Changes

- Add the held tool screen view and its input schema.

## 0.12.0

### Minor Changes

- Add title, world creation and list, loading, multiplayer, quitting, travel, and startup error views. Add optional world access, play time, and bonus chest settings, plus screen palette tokens.

- Add the multiplayer overlay (S19: chat input, player list, unstable-connection banner, disconnect dialog) as `createMultiplayerOverlayView` with ja/en text and harness scenarios, and add the eight `PLAYER_NAME_1` to `PLAYER_NAME_8` palette tokens. The player list shows the response time quality of the local connection only; it has no per-participant latency.

- Add the pause (S07) and sleep (S18) screens as new views with ja/en text and harness scenarios, and add the `PAUSE_SCRIM` and `PAUSE_SCRIM_ALPHA` palette tokens. `createPauseMenuView` and `createSessionOverlays` now return `overlayTags`, so a host can pass them to the UI QA observer's `registerOverlaySource`. `/S07/default` now opens the new pause screen instead of the older pause menu scenario.

- Add the first-controls checklist (S05), How to Play (S16), and ending (S26) screens as new views with ja/en text and harness scenarios. Export `quantity`, `ScreenQuantity`, and `ScreenQuantitySchema` for the numeric model fields, add the `ONBOARDING_PANEL`, `ONBOARDING_PANEL_ALPHA`, and `STATUS_WARN` palette tokens, and let `DomInteractiveElement.focus` take an optional `{ preventScroll }` argument.

- Add the settings screen (S12) as a new view with ja/en text and harness scenarios `/S12/pause` and `/S12/title`. The view covers the six tabs, search with a highlighted match, the key list with a conflict note, and the reset and save status. Key capture, the Escape key, and persistence stay with the host. `PlaceholderName` gains `a`, `b`, and `key` for the key conflict text.

- Add inventory, crafting, furnace, storage, and creative work screens with overlay observation. Work screens provide named dialogs, localized guidance, and layouts for narrow viewports. The furnace screen reports failures from both its furnace and inventory renders. The creative screen uses the eight specification tabs and a 12-column item grid instead of nine columns. Existing inventory and creative roots now carry `data-screen` markers, `ChestStorageSlotCount` accepts 54 slots, and `UiMount` exposes `inventoryOverlayTags`.

- Add enchanting, anvil, brewing, and trading work screens that compose the existing station and inventory views.

- Add goal tracking and action feedback views, and update the sunset warning.

- Add timed notifications and debug details, and migrate the save indicator to failure, retry, and recovery states.
  
  Breaking changes: `createSaveIndicator` now takes actions, and `render` takes status, language, and time. `SaveMessage` and `SaveState` are removed; `SAVED_VISIBLE_SECS` changes from 3 to 5.

- Add shared screen foundations, validated screen value schemas, and a separate specification string catalog.

- Add screen scenario paths and shared responsive screen layout styles.

### Patch Changes

- Add read-only UI QA observations and an independent DOM observer.

- Update Vite and semver to resolve dependency audit vulnerabilities.

## 0.11.1

### Patch Changes

- Pin `@nerima-games/mc-sim` 0.12.0, `@nerima-games/mc-render` 0.15.0 and `@nerima-games/mc-audio` 0.7.0. No public API change.

- Update mc-kernel to 0.19.0, mc-render to 0.15.1, and mc-sim to 0.13.0, and classify map, copper block, and slime ball in the creative inventory. Override transitive mc-kernel dependencies to 0.19.0 to keep item types consistent; remove the override when dependencies upgrade to 0.19.0.

- Give the four pause-menu buttons a raised ground (`--mx-ui-surface-raised`) so their light label is readable. `data-pause-action` values are unchanged.

## 0.11.0

### Minor Changes

- Display host-supplied chunk coordinates, biome values, loaded chunk counts, and fault counts in the debug overlay and UI QA observations. Require all four snapshot keys, using mc-kernel's ChunkAxis and BiomeType plus the new LoadedChunkCount and FaultCount brands. Their counter schemas accept nonnegative safe integers. Pass undefined for unavailable snapshot values; the model and QA output always include both counters and preserve zero.

### Patch Changes

- Accept structured-cloned item display-name results in all views, including chest and furnace.

## 0.10.0

### Minor Changes

- [#60](https://github.com/nerima-games/mx-ui/pull/60) [`3aa818c`](https://github.com/nerima-games/mx-ui/commit/3aa818cf912b4b9bd472f6fa75034f48d391d8c2) Thanks [@takeokunn](https://github.com/takeokunn)! - Expose typed host inputs for HUD meters, status effects, time cues, and death details, with an on-respawn callback and host-triggered hit notification.

- [#58](https://github.com/nerima-games/mx-ui/pull/58) [`9509df4`](https://github.com/nerima-games/mx-ui/commit/9509df48454b58a73ad350b4791a1095ff27c6a0) Thanks [@takeokunn](https://github.com/takeokunn)! - Pin `@nerima-games/mc-kernel` 0.17.0, `@nerima-games/mc-sim` 0.11.1, `@nerima-games/mc-render` 0.11.0 and `@nerima-games/mc-audio` 0.6.0, and place the kernel's new `bookshelf` and `sticky_piston` items in the Creative building and redstone categories.

- [#59](https://github.com/nerima-games/mx-ui/pull/59) [`3feb289`](https://github.com/nerima-games/mx-ui/commit/3feb289db56ee9c8adaaaa351009232ae52f4207) Thanks [@takeokunn](https://github.com/takeokunn)! - Add host-driven menu and world controls, staged loading, complete settings, keyboard help, and chat views.

- [#58](https://github.com/nerima-games/mx-ui/pull/58) [`9509df4`](https://github.com/nerima-games/mx-ui/commit/9509df48454b58a73ad350b4791a1095ff27c6a0) Thanks [@takeokunn](https://github.com/takeokunn)! - Use the kernel item catalog and recipe table, and add item icons, accessible tooltips, a recipe book, and a searchable Creative inventory with typed host operations.

- [#59](https://github.com/nerima-games/mx-ui/pull/59) [`3feb289`](https://github.com/nerima-games/mx-ui/commit/3feb289db56ee9c8adaaaa351009232ae52f4207) Thanks [@takeokunn](https://github.com/takeokunn)! - This breaking contract change is recorded as a minor bump while mx-ui is still 0.x.
  
  **Breaking API change:** `crosshairViewModel` now returns `Result<CrosshairViewModel | undefined, InvalidCrosshairViewModelInput>` instead of `CrosshairViewModel | undefined`. It fails when `status` is null, an array, or not an object; when `status.modals` is not an array of supported screen IDs; when a supplied `breakProgress` is not a finite number; when a supplied `lastHitAtSecs` is not finite; when `nowSecs` is not finite; or when `pulseSecs` is non-finite or negative. Finite `breakProgress` values are clamped to 0–1, and omitted optional status fields remain valid.
  
  Callers must check the result before rendering. `Result.isFailure(result)` identifies invalid input; on success, `result.success` is still `CrosshairViewModel | undefined`. The success value is `undefined` when the crosshair is hidden because pointer lock was released.
  
  The public return contracts of `updateIconElement`, `updateSlotElement`, and `requireRootButton` also change to `Result`. The `render()` methods returned by `createAnvilView`, `createCaptionView`, `createChestStorageView`, `createCrosshairView`, `createEnchantingTableView`, `createFurnaceView`, `createHudView`, `createInventoryView`, `createMainMenuView`, and `createSettingsView` now return typed `Result` values with `void` success and view-specific failures, instead of `void`. Check each result with `Result.isFailure`; the success value is available at `.success`. `createMainMenuView` also exposes an `initializationResult` that callers should inspect.
  
  The object returned by `createSessionOverlays` now returns `Result` from `updateDebug` and `updateSettings`; successful `updateSettings` returns a `SettingsSnapshot`. It also exposes `initializationResult` and `updateSettingsSnapshot`. The object returned by `makeUiMount` adds `updateSettingsSnapshot`; `updateSettings` and `updateLanguage` retain their success values but may return additional typed settings, view, preference, and schema failures.
  
  The new `CreateSessionOverlaysOptions.onLanguageChange` callback must return its `Result`.
  
  `worldNameLabel` now declares `WorldNameText | UiMessageText` instead of `string`; both remain string values. Additional malformed-input overloads on model helpers preserve their existing return types for well-typed successful calls.

- [#57](https://github.com/nerima-games/mx-ui/pull/57) [`0580396`](https://github.com/nerima-games/mx-ui/commit/058039692f34dcebf6d5b01e5a94fa808e92406a) Thanks [@takeokunn](https://github.com/takeokunn)! - Add Japanese and English UI localization, a bundled PixelMplus12 font, keyboard navigation, UI scaling, and live accessibility controls.

## 0.9.1

### Patch Changes

- [#55](https://github.com/nerima-games/mx-ui/pull/55) [`26782cb`](https://github.com/nerima-games/mx-ui/commit/26782cb9939fa31b9547ad226e97e49a65e9f18f) Thanks [@takeokunn](https://github.com/takeokunn)! - Keep long anvil item names readable and record main-menu host intents in the browser harness.

## 0.9.0

### Minor Changes

- [#53](https://github.com/nerima-games/mx-ui/pull/53) [`6eed101`](https://github.com/nerima-games/mx-ui/commit/6eed101cfce6e830a06be48c0e9f0a5e8392a367) Thanks [@takeokunn](https://github.com/takeokunn)! - Expose the HUD hotbar as a named radiogroup with named radio slots and selected state for assistive technology.

- [#53](https://github.com/nerima-games/mx-ui/pull/53) [`6eed101`](https://github.com/nerima-games/mx-ui/commit/6eed101cfce6e830a06be48c0e9f0a5e8392a367) Thanks [@takeokunn](https://github.com/takeokunn)! - Add a Playwright browser harness with scenario controls, environment overrides, and live UI diagnostics.

### Patch Changes

- [#53](https://github.com/nerima-games/mx-ui/pull/53) [`6eed101`](https://github.com/nerima-games/mx-ui/commit/6eed101cfce6e830a06be48c0e9f0a5e8392a367) Thanks [@takeokunn](https://github.com/takeokunn)! - Improve main menu button contrast against raised surfaces.

- [#53](https://github.com/nerima-games/mx-ui/pull/53) [`6eed101`](https://github.com/nerima-games/mx-ui/commit/6eed101cfce6e830a06be48c0e9f0a5e8392a367) Thanks [@takeokunn](https://github.com/takeokunn)! - Wrap long caption and slot content, and constrain station slot grids to narrow containers.

## 0.8.0

### Minor Changes

- Align the audio, render, and simulation dependency pins with mc-audio 0.5.0, mc-render 0.10.0, and mc-sim 0.9.0.

## 0.7.0

### Minor Changes

- Align the published dependency APIs with Effect 4, mc-kernel 0.14, mc-sim 0.7, and mc-render 0.9.

- Align the UI with mc-sim 0.7.1, including the powered hopper cooldown fix.

## 0.6.0

### Minor Changes

- [#37](https://github.com/nerima-games/mx-ui/pull/37) [`0498eb8`](https://github.com/nerima-games/mx-ui/commit/0498eb89970fd79155cc73788db912c046468c02) Thanks [@takeokunn](https://github.com/takeokunn)! - Pin mc-kernel, mc-audio, and mc-sim to their current published minor releases.

### Patch Changes

- [#37](https://github.com/nerima-games/mx-ui/pull/37) [`0498eb8`](https://github.com/nerima-games/mx-ui/commit/0498eb89970fd79155cc73788db912c046468c02) Thanks [@takeokunn](https://github.com/takeokunn)! - Enforce the no-type-assertion rule as an error and align the documented package surface with the implementation.

## 0.5.4

### Patch Changes

- [#25](https://github.com/nerima-games/mx-ui/pull/25) [`8828bae`](https://github.com/nerima-games/mx-ui/commit/8828baefcccc882f3408258da78dc34bb36bdf50) Thanks [@takeokunn](https://github.com/takeokunn)! - Strengthen test coverage found by hand mutation testing across
  `domain/inventory-view-model.ts`, `application/inventory-navigation.ts`,
  `domain/palette-math.ts`, `domain/session-navigation.ts`, and
  `domain/caption.ts`; no source behaviour changed, only what the suite would
  notice if it did.
  
  - `moveInventoryTarget`'s up-move row boundary (`index === columns` exactly,
    the first column of a non-first row) had no test distinguishing it from a
    middle column, so an off-by-one there would silently jump to the region
    above instead of moving up in place.
  - `clampIndex`'s `Math.floor` on `selectedHotbarIndex` was unverified: a
    fractional index (a value no live caller should produce, but nothing
    enforced it) would leave every hotbar slot reading unselected rather than
    rounding down to a real one.
  - `slotSnapshotOf`'s `count` fallback for an absent slot was only exercised
    indirectly through `slotView`'s own independent fallback; a direct caller
    of this exported function (its declared type is `number`, never
    `undefined`) had no test confirming the promise holds without that second
    line of defence.
  - `simulateColorVision`'s per-channel rounding had no test that could tell a
    rounded result from an unrounded one — every existing case fed a colour
    whose simulation matrix row sums to 1 exactly, so the fractional
    intermediate the rounding exists for was never produced.
  - `createUniqueSessionId`'s collision-retry cap was verified to give up
    eventually, but not verified to give up after exactly the documented
    number of attempts rather than one more.
  - `applyCaptionSettings`'s identity-preserving return for an already-empty
    queue was only tested against the `emptyCaptionQueue` singleton itself,
    which the buggy code path also happens to return — so a structurally-equal
    but distinct empty queue object could have its identity silently replaced
    without the existing test noticing.

## 0.5.3

### Patch Changes

- [#22](https://github.com/nerima-games/mx-ui/pull/22) [`0f90742`](https://github.com/nerima-games/mx-ui/commit/0f90742d39306a2c307e17ff205450849ecea023) Thanks [@takeokunn](https://github.com/takeokunn)! - Record the styling/asset shipping decision in `docs/versioning.md` §4: mx-ui ships no external
  stylesheet, font, or image asset — palette colours and layout are custom properties and inline
  styles written by the JS the package already exports (`declarePalette`, `application/*.ts`), icons
  are Unicode glyphs, and the DN-UI-1a colour-vision filter ships as plain matrix values while its
  `<defs>` block and CSS scoping stay the host's asset, matching the reference split. `files` and
  `exports` need no addition; the previous "undecided" note predated the implementation that settled
  it. No source or public API changed.

## 0.5.2

### Patch Changes

- [#20](https://github.com/nerima-games/mx-ui/pull/20) [`383b5ca`](https://github.com/nerima-games/mx-ui/commit/383b5caa42859c1daeb737404f99dd136b85e84e) Thanks [@takeokunn](https://github.com/takeokunn)! - Align internal pins to the current published versions
  
  - `@nerima-games/mc-audio` to 0.2.8
  - `@nerima-games/mc-sim` to 0.4.2
  Each of these upstream releases contained a pin change and no source change,
  so no behaviour moves with this bump.

## 0.5.1

### Patch Changes

- [#18](https://github.com/nerima-games/mx-ui/pull/18) [`50fb434`](https://github.com/nerima-games/mx-ui/commit/50fb4341d3e17282783682a13127cef8330147cc) Thanks [@takeokunn](https://github.com/takeokunn)! - Pin @nerima-games/mc-kernel to 0.7.0 and @nerima-games/mc-sim to 0.4.1 (org toolchain pin set). No source changes were required: this repository's entire mc-kernel/mc-sim surface (`StageId`, `DeltaTimeSecs`, `GameModule`, `StageRegistration`, `FrameServices`-adjacent clock exports, and mc-sim's `Inventory`/`Slot`/`ItemStack`/`itemStack`/`INVENTORY_SLOT_COUNT`) is unchanged in shape across the jump, and every item id this repository names (`stone`, `stick`, `torch`, `coal`, `diamond`, `diamond_pickaxe`, `iron_helmet`, `iron_boots`, `shield`, `oak_planks`, `cobblestone`, `bread`) still resolves against kernel's current `ItemType` roster.

## 0.5.0

### Minor Changes

- [#16](https://github.com/nerima-games/mx-ui/pull/16) [`04a7d07`](https://github.com/nerima-games/mx-ui/commit/04a7d0776cb9c6ebd829e5a279e233b08e1af243) Thanks [@takeokunn](https://github.com/takeokunn)! - Add a listener-free settings screen projection (`createSettingsView`, `settingsViewModel`) lowered from mc-compose's `apps/web/settings-view.ts`, and the main menu's session-link builders (`sessionHref`, `createSessionHref`, `createUniqueSessionId`) lowered from `apps/web/session-navigation.ts`. The settings value rules and the Title⇄InGame session-lifecycle decision stay outside this repository — see the new modules' headers.

## 0.4.0

### Minor Changes

- [#14](https://github.com/nerima-games/mx-ui/pull/14) [`ba5d94d`](https://github.com/nerima-games/mx-ui/commit/ba5d94d8147e94536607d1b2b3351638ac296aa4) Thanks [@takeokunn](https://github.com/takeokunn)! - Repoint the frame-contract mirror to @nerima-games/mc-kernel 0.5.1 and adopt mc-sim 0.2.1 real inventory types (branded StackCount, closed ItemType vocabulary); the local Inventory/Slot/ItemStack copies and the inventory mirror test are gone.

### Patch Changes

- [#13](https://github.com/nerima-games/mx-ui/pull/13) [`b08dd11`](https://github.com/nerima-games/mx-ui/commit/b08dd111faff99a82b555f18f6557924c33b23ff) Thanks [@takeokunn](https://github.com/takeokunn)! - Complete the org toolchain devDependency pin set: knip 6.33.0 (its verify gate arrives in Wave 3; the pin belongs to the Wave 0 table) plus @effect/vitest 0.30.0 where it was missing.

## 0.3.9

### Patch Changes

- [#11](https://github.com/nerima-games/mx-ui/pull/11) [`e2c5b18`](https://github.com/nerima-games/mx-ui/commit/e2c5b18c7c911899b7fc0d8dbb968c25fb0b24f0) Thanks [@takeokunn](https://github.com/takeokunn)! - Toolchain frozen to org pin set (TypeScript 7.0.2, vitest 4.1.11, effect 3.22.1, node 24, pnpm 11.24.0); build switched to tsc emit; release workflow added
