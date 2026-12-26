/**
 * The HUD, rendered — and the four properties that make it worth having.
 *
 * These are written with plain `it` rather than `it.effect`, per DN-UI-2 and
 * `docs/testing.md` §3. Nothing here forks a fiber, so the deadlock is not
 * reachable today; the rule is followed anyway, because the first test that DOES
 * fork will be written by copying one of these.
 *
 * There is no jsdom and no `@vitest-environment` pragma. `test/fake-dom.ts`
 * implements the same structural types a real `Document` satisfies — proved by
 * `test/dom-surface.test.ts` — so the choice recorded as undecided in
 * `docs/testing.md` §3「document をどうやって与えるか — 未決」 turns out to have a
 * third answer: neither A nor B, because a renderer written against a narrow
 * surface does not need an environment at all.
 */
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { EntityHealthPoints, StackCount, itemStack, type ItemType } from '@nerima-games/mc-kernel'
import { Result, Schema } from 'effect'
import {
  DEFAULT_MAX_HEALTH_POINTS,
  DEFAULT_MAX_HUNGER_POINTS,
  HOTBAR_SIZE,
  InventoryCarriedSlotSchema,
  SPAWN_VITALS,
  TICKS_PER_SECOND,
  VitalsSchema,
  type InventoryCarriedSlot,
  type Vitals,
} from '@nerima-games/mc-sim'
import {
  HEALTH_POINTS_PER_HEART,
  hotbarSlotIndex,
  hudViewModel as projectHudViewModel,
  slotView,
} from '../src/domain/hud-view-model'
import { HEART, ICON_EMPTY, SCRIM, SCRIM_ALPHA, cssColor } from '../src/domain/palette'
import { createHudView, EXPERIENCE_TRANSITION_MS } from '../src/application/hud-view'
import { itemDisplayNameValue } from '../src/application/item-display-name.js'
import { applyUiLanguage } from '../src/application/ui-localization.js'
import { writeAttribute } from '../src/application/dom-write'
import { createIconElement, updateIconElement } from '../src/application/icon-element'
import {
  createSlotElement,
  FOCUS_RING_SHADOW_WIDTH,
  FOCUS_RING_WIDTH,
  setSlotButtonView,
  setSlotFocusTarget,
  updateSlotElement,
} from '../src/application/slot-element'
import { PALETTE_PROPERTY, PALETTE_VAR } from '../src/application/palette-css'
import { hudIconDataUri } from '../src/application/hud-icons.generated'
import { ItemDisplayNameSchema, type ItemDisplayNameOptions } from '../src/domain/item-display-name'
import { HudPresentationSnapshotSchema, type HudPresentationSnapshot } from '../src/domain/hud-presentation'
import { fakeDocument, fakeElement, writeNames, type FakeElement } from './fake-dom'
import { fakeItemDisplayNameOptions } from './helpers/item-display-name'

const mount = (motion: 'full' | 'reduced' = 'full') => {
  const factory = fakeDocument()
  const parent = fakeElement(factory.createElement('body'))
  const view = createHudView(factory, parent, motion)
  return { factory, parent, view, root: fakeElement(view.root) }
}

describe('HUD feedback cues', () => {
  it('rejects malformed optional feedback before writing the HUD', () => {
    const { factory, view } = mount()
    const model = projectHudViewModel(SPAWN_VITALS, Array.from({ length: HOTBAR_SIZE }, () => undefined), { selectedHotbarSlot: 0 })
    const invalid = [
      { vitals: null },
      { vitals: { healthPoints: -1, maxHealthPoints: 20, hungerPoints: 20, maxHungerPoints: 20 } },
      { hotbarFeedback: null },
      { hotbarFeedback: { kind: 'bow', slotIndex: 9, arrows: 1 } },
      { hotbarFeedback: { kind: 'bow', slotIndex: -1, arrows: 1 } },
      { hotbarFeedback: { kind: 'bow', slotIndex: 0, arrows: -1 } },
      { hotbarFeedback: { kind: 'bow', slotIndex: 0, arrows: 1.5 } },
      { hotbarFeedback: { kind: 'bow', slotIndex: 0, arrows: Number.NaN } },
      { hotbarFeedback: { kind: 'shieldDisabled', slotIndex: 0, remainingSecs: Number.NaN } },
      { hotbarFeedback: { kind: 'shieldDisabled', slotIndex: 0, remainingSecs: -1 } },
      { hotbarFeedback: { kind: 'unknown', slotIndex: 0 } },
      { hungerWarning: 'yes' },
    ]
    for (const fields of invalid) {
      const before = factory.mark()
      expect(Reflect.apply(view.render, view, [{ ...model, ...fields }])).toStrictEqual(Result.fail({ _tag: 'InvalidHudViewInput', field: 'model' }))
      expect(writeNames(factory.since(before))).toStrictEqual([])
    }
  })

  it('updates the selected slot and hunger outline without repeated frame writes', () => {
    const { factory, root, view } = mount()
    const model = projectHudViewModel(SPAWN_VITALS, Array.from({ length: HOTBAR_SIZE }, () => undefined), { selectedHotbarSlot: 0 })
    const bow = { ...model, hotbarFeedback: { kind: 'bow' as const, slotIndex: 0, arrows: 16 }, hungerWarning: true }
    view.render(bow)
    expect(view.render({ ...model, hotbarFeedback: { kind: 'bow', slotIndex: 0, arrows: 9007199254740992 } })).toStrictEqual(Result.succeed(undefined))
    view.render(bow)
    const cells = root.findAll('data-mx-ui', 'hotbar-feedback')
    expect(cells[0]?.textContent).toBe('16')
    expect(cells[0]?.attributes.has('hidden')).toBe(false)
    expect(cells[1]?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'shank-row')?.style.properties.get('outline')).toContain('solid')
    const before = factory.mark()
    view.render(bow)
    expect(writeNames(factory.since(before))).toStrictEqual([])
    view.render({ ...model, hotbarFeedback: { kind: 'shieldDisabled', slotIndex: 1, remainingSecs: 4 } })
    expect(cells[0]?.attributes.has('hidden')).toBe(true)
    expect(cells[1]?.textContent).toBe('4')
    expect(cells[1]?.style.properties.get('height')).toBe('80%')
    expect(root.find('data-mx-ui', 'shank-row')?.style.properties.has('outline')).toBe(false)
    view.render(model)
    expect(cells[1]?.attributes.has('hidden')).toBe(true)
  })
})

const emptyHotbar = Array.from(
  { length: HOTBAR_SIZE },
  (): InventoryCarriedSlot => undefined,
)

const hudViewModel = (
  vitals: Vitals = SPAWN_VITALS,
  hotbarSlots: ReadonlyArray<InventoryCarriedSlot> = emptyHotbar,
  selectedHotbarSlot = 0,
  itemDisplayNameOptions?: ItemDisplayNameOptions,
  presentation?: HudPresentationSnapshot,
) => projectHudViewModel(vitals, hotbarSlots, { itemDisplayNameOptions, presentation, selectedHotbarSlot })

const damaged = (healthPoints: number): Vitals => ({
  ...SPAWN_VITALS,
  healthPoints: EntityHealthPoints(healthPoints),
})

const EXPANDED_MAX_HEALTH_POINTS = 30

const maxedVitals = (): Vitals => ({
  ...SPAWN_VITALS,
  healthPoints: EntityHealthPoints(EXPANDED_MAX_HEALTH_POINTS),
  maxHealthPoints: EntityHealthPoints(EXPANDED_MAX_HEALTH_POINTS),
})

const carriedSlot = (
  item: ItemType,
  count: number,
  durability: { readonly current: number; readonly max: number },
): InventoryCarriedSlot => {
  const result = itemStack(item, StackCount(count))
  if (Result.isFailure(result)) {
    throw new Error('test item stack must be valid')
  }
  return { ...result.success, durability }
}

const decodeOwnerVitals = Schema.decodeUnknownResult(VitalsSchema, {
  onExcessProperty: 'error',
})

// mc-sim exports this synchronous schema as Schema<unknown>, which omits the
// no-service decoder metadata needed by decodeUnknownResult.
const isOwnerCarriedSlot = Schema.is(InventoryCarriedSlotSchema)

const decodeOwnerVitalsOrThrow = (input: unknown): Vitals => {
  const decoded = decodeOwnerVitals(input)
  if (Result.isFailure(decoded)) {
    throw decoded.failure
  }
  return decoded.success
}

const assertOwnerCarriedSlot = (slot: InventoryCarriedSlot): InventoryCarriedSlot => {
  if (!isOwnerCarriedSlot(slot)) {
    throw new Error('owner carried-slot schema must accept a valid slot')
  }
  return slot
}

const expectOwnerSchemaFailure = <A>(
  decoded: Result.Result<A, Schema.SchemaError>,
): void => {
  expect(Result.isFailure(decoded)).toBe(true)
  if (Result.isFailure(decoded)) {
    expect(decoded.failure).toBeInstanceOf(Schema.SchemaError)
  }
}

const ownerCarriedSlotForCount = (count: number): Exclude<InventoryCarriedSlot, undefined> => {
  const stack = itemStack('stone', StackCount(count))
  if (Result.isFailure(stack)) {
    throw stack.failure
  }
  if (stack.success === undefined) {
    throw new Error('test item stack must contain one item')
  }
  assertOwnerCarriedSlot(stack.success)
  return stack.success
}

const validOwnerVitalsArbitrary = fc
  .record({
    maxHealthPoints: fc.integer({ min: 1, max: 40 }),
    healthOffset: fc.integer({ min: 0, max: 40 }),
    maxHungerPoints: fc.integer({ min: 0, max: 40 }),
    hungerOffset: fc.integer({ min: 0, max: 40 }),
    saturationOffset: fc.integer({ min: 0, max: 40 }),
    exhaustion: fc.double({ min: 0, max: 3.999, noNaN: true }),
    foodTimerSecs: fc.double({ min: 0, max: 3.999, noNaN: true }),
    totalExperience: fc.integer({ min: 0, max: 10_000 }),
    lastDamageCause: fc.option(fc.string({ maxLength: 12 }), { nil: undefined }),
  })
  .map(
    ({
      maxHealthPoints,
      healthOffset,
      maxHungerPoints,
      hungerOffset,
      saturationOffset,
      ...rest
    }) => {
      const hungerPoints = Math.min(hungerOffset, maxHungerPoints)
      return {
        ...rest,
        healthPoints: Math.min(healthOffset, maxHealthPoints),
        maxHealthPoints,
        hungerPoints,
        maxHungerPoints,
        saturation: Math.min(saturationOffset, hungerPoints),
      }
    },
  )

const validHotbarCountsArbitrary = fc.array(
  fc.option(fc.integer({ min: 1, max: 64 }), { nil: undefined }),
  { minLength: 0, maxLength: HOTBAR_SIZE },
)

const pointsShownByIcons = (icons: ReadonlyArray<'full' | 'half' | 'empty'>): number =>
  icons.reduce((total, icon) => total + (icon === 'full' ? 2 : icon === 'half' ? 1 : 0), 0)

describe('the HUD renderer applies the palette', () => {
  it('declares every token as a custom property on its own root, and nowhere else', () => {
    const { root } = mount()

    // THE point of the whole directory: the guarantee in `domain/palette.ts` is
    // stated about numbers, and this is where a number becomes a colour on an
    // element. `#e02828` is the value the survey MOVED — `<reference-impl>`'s
    // `#c81919` reaches only 2.61:1 over the worst world pixel — so this
    // assertion is the one that would catch a renderer quietly using the
    // reference's colour instead of the measured one.
    expect(root.style.properties.get(PALETTE_PROPERTY.heart)).toBe(cssColor(HEART))
    expect(root.style.properties.get(PALETTE_PROPERTY.iconEmpty)).toBe(cssColor(ICON_EMPTY))
    // SCRIM carries its alpha. 0.88 → 0.90 was 「the difference between a claim
    // and an aspiration」; a token that arrived opaque would look right and be
    // wrong.
    expect(root.style.properties.get(PALETTE_PROPERTY.scrim)).toBe(cssColor(SCRIM, SCRIM_ALPHA))

    // Declared on mx-ui's root, not on the host's parent. `application/palette-css.ts`
    // explains the two reasons: a `:root` declaration would put the tokens in
    // the same scope as the canvas's colour-vision attribute (the DN-UI-1a
    // failure), and would make the set of elements that can see a token wider
    // than the set the guarantee covers.
    const parentProperties = [...(mount().parent.style.properties.keys())]
    expect(parentProperties.filter((name) => name.startsWith('--mx-ui-'))).toStrictEqual([])
  })

  it('references tokens by name everywhere else — no element carries a colour literal', () => {
    const { view, root } = mount()
    view.render(hudViewModel(SPAWN_VITALS))

    for (const element of root.walk()) {
      for (const [property, value] of element.style.properties) {
        if (property.startsWith('--mx-ui-')) {
          // The declaration itself, on the root. Checked above.
          expect(element).toBe(root)
        } else {
          // Everything else that mentions a colour mentions it as `var(...)`.
          expect(value.includes('#')).toBe(false)
          expect(value.includes('rgba(')).toBe(false)
        }
      }
    }

    const heart = root.find('data-icon', 'heart')
    expect(heart?.children[0]?.attributes.get('data-hud-icon')).toBe('health-full')
    expect(heart?.children[0]?.attributes.get('src')).toBe(hudIconDataUri('health-full'))
  })

  it('carries the icon distinction on SHAPE and LENGTH as well as colour (palette G3)', () => {
    // `CRITICAL_PAIRS` declares heart-full / heart-empty as
    // `alsoDistinguishedBy: ['shape', 'position']`, and G3 says a pair that
    // declares a channel must actually have it. A renderer that recoloured one
    // glyph would keep every number in `surveyPalette` green and delete the
    // redundancy that underwrites the reference's decision to leave the DOM HUD
    // uncorrected (`<reference-impl>/index.html:416`).
    const { view, root } = mount()
    view.render(hudViewModel(damaged(19)))

    const hearts = root.findAll('data-icon', 'heart')
    const fullHeartCount = DEFAULT_MAX_HEALTH_POINTS / HEALTH_POINTS_PER_HEART
    expect(hearts).toHaveLength(fullHeartCount)

    const iconNames = hearts.map((icon) => icon.children[0]?.attributes.get('data-hud-icon'))
    expect(new Set(iconNames)).toStrictEqual(new Set(['health-full', 'health-half']))
    expect(hearts.at(-1)?.children[0]?.attributes.get('src')).toBe(hudIconDataUri('health-half'))
    const halfFill = hearts.at(-1)?.children[0]?.children[1]
    expect(halfFill?.style.properties.get('mask-image')).toBe(`url("${hudIconDataUri('health-full')}")`)
    expect(halfFill?.style.properties.get('clip-path')).toBe('inset(0 50% 0 0)')
    expect(hearts.map((icon) => icon.attributes.get('data-icon-state'))).toStrictEqual([
      ...Array<string>(fullHeartCount - 1).fill('full'),
      'half',
    ])
  })

  it('gives health and hunger distinct generated marks independent of hue', () => {
    const { view, root } = mount()
    view.render(hudViewModel(SPAWN_VITALS))

    const heart = root.find('data-icon', 'heart')
    const shank = root.find('data-icon', 'shank')
    expect(heart?.children[0]?.attributes.get('data-hud-icon')).toBe('health-full')
    expect(shank?.children[0]?.attributes.get('data-hud-icon')).toBe('hunger-full')
    expect(heart?.children[0]?.attributes.get('src')).not.toBe(shank?.children[0]?.attributes.get('src'))
    expect(root.findAll('data-icon', 'shank')).toHaveLength(DEFAULT_MAX_HUNGER_POINTS / 2)

    const halfHungerVitals = Schema.decodeUnknownSync(VitalsSchema)({
      ...SPAWN_VITALS,
      hungerPoints: 19,
      saturation: 19,
    })
    view.render(hudViewModel(halfHungerVitals))
    const halfShank = root.findAll('data-icon', 'shank').at(-1)?.children[0]
    expect(halfShank?.attributes.get('data-hud-icon')).toBe('hunger-half')
    expect(halfShank?.children[1]?.style.properties.get('mask-image')).toBe(`url("${hudIconDataUri('hunger-full')}")`)
    expect(halfShank?.children[1]?.style.properties.get('clip-path')).toBe('inset(0 50% 0 0)')
  })
})

describe('the HUD renderer is idempotent', () => {
  it('REGRESSION: a re-render with an unchanged model mutates nothing at all', () => {
    // plan.md §5.2. `ui:hud-sync` runs every frame and the HUD's inputs change
    // on a handful of them; a renderer that rebuilds its tree — or that
    // reassigns `textContent` to the string it already holds, which destroys and
    // recreates a text node — spends the frame path on work with no observable
    // effect. Counting mutations makes that a fact rather than a benchmark.
    //
    // Both assertions below project to strings before comparing, and that is not
    // cosmetic. A `Mutation` holds its `target`, a `FakeElement` holds the shared
    // log, and the log holds every `Mutation` — so `toStrictEqual([])` on the raw
    // array sends the reporter round that cycle and exhausts the heap on the ONLY
    // day it matters, which is the day a write appears. A green assertion never
    // walks the objects, so the hazard is invisible until the regression it
    // guards actually happens and the runner dies instead of naming the write.
    const { factory, view } = mount()
    const model = hudViewModel(damaged(13))

    view.render(model)
    const before = factory.mark()
    view.render(model)
    expect(writeNames(factory.since(before))).toStrictEqual([])

    // And with an equal-but-not-identical model, so the diff is on VALUES rather
    // than on object identity — a renderer that memoised the reference would
    // pass the assertion above and fail this one.
    view.render(hudViewModel(damaged(13)))
    expect(writeNames(factory.since(before))).toStrictEqual([])
  })

  it('writes only what changed when one heart changes', () => {
    const { factory, view, root } = mount()
    view.render(hudViewModel(damaged(20)))
    const before = factory.mark()
    view.render(hudViewModel(damaged(19)))

    const written = factory.since(before)
    // Exactly one icon moved: its state attribute and its clip width. Nothing
    // else in the HUD — not the other nine hearts, not the hotbar, not the XP
    // bar — and above all no colour, because colours are `var()` references
    // installed at mount.
    expect(written.map((mutation) => `${mutation.kind}:${mutation.name}`)).toStrictEqual([
      'attribute:data-icon-state',
      'attribute:data-hud-icon',
      'attribute:src',
      'style:clip-path',
    ])
    const hearts = root.findAll('data-icon', 'heart')
    expect(hearts[DEFAULT_MAX_HEALTH_POINTS / HEALTH_POINTS_PER_HEART - 1]?.attributes.get('data-icon-state')).toBe('half')
  })

  it('creates no element on a steady frame, and grows the row only when the maximum does', () => {
    const { factory, view } = mount()
    view.render(hudViewModel(SPAWN_VITALS))
    const created = factory.created.length

    for (let frame = 0; frame < 16; frame += 1) {
      view.render(hudViewModel(damaged(20 - frame)))
    }
    expect(factory.created.length).toBe(created)

    view.render(
      hudViewModel(maxedVitals()),
    )
    // Owner supplied max health expands the projected row from ten hearts to fifteen.
    expect(factory.created.length).toBeGreaterThan(created)
  })

  it('hides a surplus icon rather than removing it, and stops writing once hidden', () => {
    const { factory, view, root } = mount()
    view.render(hudViewModel(maxedVitals()))
    view.render(hudViewModel(SPAWN_VITALS))

    const hearts = root.findAll('data-icon', 'heart')
    expect(hearts).toHaveLength(EXPANDED_MAX_HEALTH_POINTS / HEALTH_POINTS_PER_HEART)
    expect(hearts[14]?.attributes.get('hidden')).toBe('')

    const before = factory.mark()
    view.render(hudViewModel(SPAWN_VITALS))
    expect(writeNames(factory.since(before))).toStrictEqual([])
  })
})

describe('supplemental HUD presentation surfaces', () => {
  const supplementalPresentation = () => Schema.decodeUnknownSync(HudPresentationSnapshotSchema)({
    absorptionPoints: 3,
    armor: { current: 9, max: 20 },
    deathCause: 'fall',
    healthCondition: 'poison',
    oxygen: { current: 5, max: 10 },
    position: { xCoordinate: 1.25, yCoordinate: 64, zCoordinate: -3.25 },
    statusEffects: [
      { category: 'positive', remainingSecs: 12.2 },
      { category: 'negative', remainingSecs: 1.1 },
    ],
    time: { dayLengthTicks: 24_000, ticks: 12_600 },
  })

  it('uses condition-specific heart art for a living player', () => {
    const { root, view } = mount()
    const presentation = supplementalPresentation()

    view.render(hudViewModel(damaged(19), emptyHotbar, 0, undefined, presentation))
    expect(root.find('data-icon', 'heart')?.children[0]?.attributes.get('data-hud-icon')).toBe('poison-full')
    const poisonHalf = root.findAll('data-icon', 'heart').at(-1)?.children[0]
    expect(poisonHalf?.attributes.get('data-hud-icon')).toBe('poison-half')
    expect(poisonHalf?.children[1]?.style.properties.get('mask-image')).toBe(`url("${hudIconDataUri('poison-full')}")`)
    expect(poisonHalf?.children[1]?.style.properties.get('clip-path')).toBe('inset(0 50% 0 0)')
    const witherPresentation = Schema.decodeUnknownSync(HudPresentationSnapshotSchema)({
      healthCondition: 'wither',
    })
    view.render(hudViewModel(damaged(19), emptyHotbar, 0, undefined, witherPresentation))
    expect(root.find('data-icon', 'heart')?.children[0]?.attributes.get('data-hud-icon')).toBe('wither-full')
    const witherHalf = root.findAll('data-icon', 'heart').at(-1)?.children[0]
    expect(witherHalf?.attributes.get('data-hud-icon')).toBe('wither-half')
    expect(witherHalf?.children[1]?.style.properties.get('mask-image')).toBe(`url("${hudIconDataUri('wither-full')}")`)
    expect(witherHalf?.children[1]?.style.properties.get('clip-path')).toBe('inset(0 50% 0 0)')
  })

  it('renders meters and the dusk warning from the supplied snapshot', () => {
    const { root, view } = mount()
    const presentation = supplementalPresentation()
    view.render(hudViewModel(damaged(19), emptyHotbar, 0, undefined, presentation))
    expect(root.find('data-mx-ui', 'absorption-row')?.attributes.has('hidden')).toBe(false)
    expect(root.find('data-mx-ui', 'absorption-value')?.textContent).toBe('3 / 3')
    expect(root.find('data-mx-ui', 'armor-row')?.attributes.get('aria-label')).toBe('Armor')
    expect(root.findAll('data-mx-ui', 'armor-row')[0]?.findAll('data-mx-ui', 'hud-asset-icon')).toHaveLength(10)
    expect(root.find('data-mx-ui', 'oxygen-value')?.textContent).toBe('5 / 10')
    const oxygenIcons = root.find('data-mx-ui', 'oxygen-row')?.findAll('data-mx-ui', 'hud-asset-icon')
    expect(oxygenIcons?.[2]?.children[0]?.attributes.get('data-hud-icon')).toBe('oxygen-half')
    expect(oxygenIcons?.[2]?.children[0]?.attributes.get('src')).toBe(hudIconDataUri('oxygen-half'))
    expect(root.find('data-mx-ui', 'time-cue')?.attributes.has('hidden')).toBe(false)
    expect(root.find('data-mx-ui', 'time-cue')?.find('data-hud-icon', 'time-dusk')).toBeDefined()
    expect(root.find('data-mx-ui', 'sunset-warning')?.find('data-hud-icon', 'sunset-warning')).toBeDefined()
    expect(root.find('data-mx-ui', 'time-label')?.textContent).toBe('Dusk')
    expect(root.find('data-mx-ui', 'sunset-warning-label')?.textContent).toBe('Sunset in 0:30')
  })

  it('expands sunset advice, collapses it, and hides it for peaceful mode', () => {
    const { root, view } = mount()
    const dayLengthTicks = 1200 * TICKS_PER_SECOND
    const nightStart = Math.round(dayLengthTicks * 0.55)
    const renderTime = (ticks: number, peaceful = false): void => {
      const presentation = Schema.decodeUnknownSync(HudPresentationSnapshotSchema)({ time: { dayLengthTicks, ticks, peaceful } })
      view.render(hudViewModel(SPAWN_VITALS, emptyHotbar, 0, undefined, presentation))
    }
    const warning = root.find('data-mx-ui', 'sunset-warning')
    const body = root.find('data-mx-ui', 'sunset-warning-body')
    expect(body?.attributes.has('role')).toBe(false)
    renderTime(nightStart - 45 * TICKS_PER_SECOND)
    expect(warning?.attributes.get('data-state')).toBe('expanded')
    expect(body?.attributes.has('hidden')).toBe(false)
    expect(body?.attributes.get('role')).toBe('alert')
    renderTime(nightStart - 30 * TICKS_PER_SECOND)
    expect(warning?.attributes.get('data-state')).toBe('collapsed')
    expect(body?.attributes.has('hidden')).toBe(true)
    expect(body?.attributes.has('role')).toBe(false)
    renderTime(nightStart)
    expect(warning?.attributes.has('hidden')).toBe(true)
    renderTime(nightStart - 45 * TICKS_PER_SECOND, true)
    expect(warning?.attributes.has('hidden')).toBe(true)
  })

  it('hides stale armor marks when the host lowers the armor maximum', () => {
    const { root, view } = mount()
    const smallerArmorMeter = Schema.decodeUnknownSync(HudPresentationSnapshotSchema)({
      armor: { current: 4, max: 10 },
    })
    view.render(hudViewModel(damaged(19), emptyHotbar, 0, undefined, supplementalPresentation()))
    view.render(hudViewModel(damaged(19), emptyHotbar, 0, undefined, smallerArmorMeter))
    const armorIcons = root.find('data-mx-ui', 'armor-row')?.findAll('data-mx-ui', 'hud-asset-icon')
    expect(armorIcons).toHaveLength(10)
    expect(armorIcons?.slice(0, 5).every((icon) => !icon.attributes.has('hidden'))).toBe(true)
    expect(armorIcons?.slice(5).every((icon) => icon.attributes.has('hidden'))).toBe(true)
  })

  it('renders localized effect categories and durations without exposing IDs', () => {
    const { root, view } = mount()
    view.render(hudViewModel(damaged(19), emptyHotbar, 0, undefined, supplementalPresentation()))
    const effects = root.findAll('data-mx-ui', 'status-effect')
    expect(effects.map((effect) => effect.attributes.get('data-effect-category'))).toStrictEqual([
      'positive',
      'negative',
    ])
    expect(effects.map((effect) => effect.find('data-mx-ui', 'status-effect-label')?.textContent)).toStrictEqual([
      'Positive effect',
      'Negative effect',
    ])
    expect(effects.map((effect) => effect.find('data-mx-ui', 'status-effect-duration')?.textContent)).toStrictEqual([
      '13s remaining',
      '2s remaining',
    ])
    expect(effects.map((effect) => effect.find('data-hud-icon', 'effect-positive') !== undefined)).toStrictEqual([
      true,
      false,
    ])
    expect(effects[1]?.find('data-hud-icon', 'effect-negative')).toBeDefined()
    expect(effects.some((effect) => effect.textContent.includes('positive'))).toBe(false)

    const oneEffect = Schema.decodeUnknownSync(HudPresentationSnapshotSchema)({
      statusEffects: [{ category: 'positive', remainingSecs: 5 }],
    })
    view.render(hudViewModel(damaged(19), emptyHotbar, 0, undefined, oneEffect))
    expect(effects[0]?.attributes.has('hidden')).toBe(false)
    expect(effects[1]?.attributes.has('hidden')).toBe(true)
  })

  it('renders the supplied cause and coordinates when the player is dead', () => {
    const { root, view } = mount()
    view.render(hudViewModel(damaged(0), emptyHotbar, 0, undefined, supplementalPresentation()))
    const death = root.find('data-mx-ui', 'death')
    expect(root.find('data-mx-ui', 'death-cause')?.textContent).toBe('Cause: falling')
    expect(root.find('data-mx-ui', 'death-coordinates')?.textContent).toBe('Coordinates: 1.3 / 64.0 / -3.3')
    expect(death?.style.properties.get('position')).toBe('absolute')
    expect(death?.style.properties.get('display')).toBe('grid')
    expect(death?.style.properties.get('gap')).toBe('16px')
    expect(death?.children[0]?.style.properties.get('font-size')).toBe('32px')
    expect(root.find('data-mx-ui', 'respawn')?.style.properties.get('min-height')).toBe('44px')
  })

  it('keeps absent host values absent instead of drawing invented rows or details', () => {
    const { root, view } = mount()
    view.render(hudViewModel())

    expect(root.find('data-mx-ui', 'absorption-row')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'armor-row')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'oxygen-row')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'status-effects')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'time-cue')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'sunset-warning')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'death')?.attributes.has('hidden')).toBe(true)
    expect(root.find('data-mx-ui', 'death')?.style.properties.get('display')).toBe('none')
  })
})

describe('the HUD renderer honours reduced motion', () => {
  it('REGRESSION: reduced motion REMOVES the transition rather than setting it to zero', () => {
    // `animationDurationMs(400, 'reduced')` is 0, and `domain/accessibility.ts`
    // is explicit that it is zero and not 「shorter」: 「A 100 ms version of a
    // screen shake is still a screen shake, and the setting exists for people
    // who get motion sick rather than for people who are impatient」.
    //
    // `transition: width 0ms` is the 100 ms version of that argument: it still
    // installs a transition and still fires `transitionend`. So the assertion is
    // that the property is ABSENT, not that it reads `0ms`.
    const reduced = mount('reduced')
    const fill = reduced.root.find('data-mx-ui', 'experience-fill')
    expect(fill?.style.properties.has('transition')).toBe(false)

    const full = mount('full')
    expect(full.root.find('data-mx-ui', 'experience-fill')?.style.properties.get('transition')).toBe(
      `width ${String(EXPERIENCE_TRANSITION_MS)}ms linear`,
    )
  })
  it('removes it when the preference flips at runtime, and puts it back', () => {
    const { view, root } = mount('full')
    const fill = root.find('data-mx-ui', 'experience-fill')

    view.setMotion('reduced')
    expect(fill?.style.properties.has('transition')).toBe(false)

    view.setMotion('full')
    expect(fill?.style.properties.get('transition')).toBe(
      `width ${String(EXPERIENCE_TRANSITION_MS)}ms linear`,
    )
  })
})

describe('the hotbar is focusable, and mx-ui still owns no keys', () => {
  const ringOf = (slot: FakeElement | undefined): FakeElement | undefined =>
    slot?.find('data-mx-ui', 'slot-focus-ring')

  it('is ONE tab stop, not nine — a roving tabindex the browser honours natively', () => {
    // This is what makes the focus ring honest without a listener: exactly one
    // slot is in the document's tab order, so the element the browser focuses on
    // Tab is the element mx-ui has drawn the ring on. `-1` rather than no
    // attribute, so the other eight stay programmatically focusable for whoever
    // owns input.
    const { root } = mount()
    const slots = root.findAll('data-mx-ui', 'slot')

    expect(slots.map((slot) => slot.attributes.get('tabindex'))).toStrictEqual([
      '0',
      ...Array<string>(HOTBAR_SIZE - 1).fill('-1'),
    ])
    expect(root.find('data-mx-ui', 'hotbar')?.attributes.get('role')).toBe('group')
    expect(root.find('data-mx-ui', 'hotbar')?.attributes.get('aria-label')).toBe('Hotbar')
    expect(root.find('data-mx-ui', 'hotbar-radio-group')?.attributes.get('role')).toBe('radiogroup')
    expect(root.find('data-mx-ui', 'hotbar-radio-group')?.attributes.get('aria-label')).toBe('Hotbar slots')
    expect(slots.every((slot) => slot.attributes.get('role') === 'radio')).toBe(true)
    expect(slots.map((slot) => slot.attributes.get('data-focus-group'))).toStrictEqual(
      Array<string>(HOTBAR_SIZE).fill('hotbar'),
    )
    expect(slots.map((slot) => slot.attributes.get('data-focus-index'))).toStrictEqual(
      Array.from({ length: HOTBAR_SIZE }, (_value, index) => String(index)),
    )
    // And the group has a name. DN-UI-1c: 「the visible label is a sibling
    // `<span>`, so a screen reader would otherwise announce this only as "edit
    // text"」 — a focus stop with no accessible name announces nothing.
  })

  it('REGRESSION: an empty slot has an explicit indexed name', () => {
    // Catches empty hotbar slots that leave a screen reader with no item name.
    const { root, view } = mount()
    view.render(hudViewModel())

    expect(itemDisplayNameValue({ itemId: undefined }, 'en')).toStrictEqual({ key: 'inventory.empty' })

    expect(root.findAll('data-mx-ui', 'slot')[0]?.attributes.get('aria-label')).toBe(
      'Hotbar slot 1, empty',
    )
  })

  it('REGRESSION: a filled slot names its item and count', () => {
    // Catches filled hotbar slots whose accessible names omit their stack contents.
    const { root, view } = mount()
    view.render(
      hudViewModel(SPAWN_VITALS, [undefined, ownerCarriedSlotForCount(64)], 0, fakeItemDisplayNameOptions()),
    )

    expect(root.findAll('data-mx-ui', 'slot')[1]?.attributes.get('aria-label')).toBe(
      'Hotbar slot 2, en:stone, 64',
    )
    expect(root.findAll('data-mx-ui', 'slot-item')[1]?.textContent).toBe('en:stone')

    const unresolved = mount()
    unresolved.view.render(hudViewModel(SPAWN_VITALS, [ownerCarriedSlotForCount(64)]))
    expect(unresolved.root.findAll('data-mx-ui', 'slot')[0]?.attributes.get('aria-label')).toBe(
      'Hotbar slot 1, Stone, 64',
    )
    expect(unresolved.root.findAll('data-mx-ui', 'slot-item')[0]?.textContent).toBe('Stone')

    const namespaced = mount()
    namespaced.view.render(
      hudViewModel(SPAWN_VITALS, [ownerCarriedSlotForCount(64)], 0, {
        language: 'en',
        resolver: () => Result.succeed('minecraft:stone'),
      }),
    )
    expect(namespaced.root.findAll('data-mx-ui', 'slot')[0]?.attributes.get('aria-label')).toBe(
      'Hotbar slot 1, Unknown item, 64',
    )
    expect(namespaced.root.findAll('data-mx-ui', 'slot-item')[0]?.textContent).toBe('Unknown item')

    const model = hudViewModel(SPAWN_VITALS, [ownerCarriedSlotForCount(64)], 0, fakeItemDisplayNameOptions())
    const unsafeDisplayName = Schema.decodeUnknownSync(ItemDisplayNameSchema)('minecraft:stone')
    namespaced.view.render({
      ...model,
      hotbar: model.hotbar.map((slot, index) =>
        index === 0
          ? { ...slot, itemDisplayName: { language: 'en', result: Result.succeed(unsafeDisplayName) } }
          : slot,
      ),
    })
    expect(namespaced.root.findAll('data-mx-ui', 'slot')[0]?.attributes.get('aria-label')).toBe(
      'Hotbar slot 1, Unknown item, 64',
    )
    expect(namespaced.root.findAll('data-mx-ui', 'slot-item')[0]?.textContent).toBe('Unknown item')
  })

  it('REGRESSION: selected radio state follows a moving hotbar selection', () => {
    // Catches selection state exposed on the old slot after the game selects another slot.
    const { root, view } = mount()
    view.render(hudViewModel(SPAWN_VITALS, emptyHotbar, 1))
    const slots = root.findAll('data-mx-ui', 'slot')

    expect(slots[1]?.attributes.get('aria-checked')).toBe('true')
    expect(slots[0]?.attributes.get('aria-checked')).toBe('false')
    expect(slots[1]?.attributes.has('data-selected')).toBe(true)

    view.render(hudViewModel(SPAWN_VITALS, emptyHotbar, 4))

    expect(slots[1]?.attributes.get('aria-checked')).toBe('false')
    expect(slots[4]?.attributes.get('aria-checked')).toBe('true')
    expect(slots[1]?.attributes.has('data-selected')).toBe(false)
    expect(slots[4]?.attributes.has('data-selected')).toBe(true)
  })

  it('REGRESSION: a stable accessible name and selection cause no attribute writes', () => {
    // Catches stable ARIA attributes being rewritten on every HUD frame.
    const { factory, view } = mount()
    const hotbar = [...emptyHotbar]
    hotbar[0] = ownerCarriedSlotForCount(64)
    const model = hudViewModel(SPAWN_VITALS, hotbar, 0)
    view.render(model)
    const before = factory.mark()

    view.render(model)

    const writes = writeNames(factory.since(before))
    expect(writes).not.toContain('attribute:aria-label')
    expect(writes).not.toContain('attribute:aria-checked')
  })

  it('REGRESSION: radio projection tolerates a proxy slot without cached state cells', () => {
    // Catches missing WeakMap state turning a radio slot projection into a runtime error.
    const factory = fakeDocument()
    const slot = createSlotElement(factory, 0)
    writeAttribute(slot.role, 'radio')
    const proxy = new Proxy(slot, {})
    const view = slotView({ itemId: 'stone', count: 1 }, 0, 0)

    expect(() => updateSlotElement(proxy, view)).not.toThrow()
    expect(fakeElement(slot.root).attributes.has('aria-checked')).toBe(false)
    expect(() => setSlotButtonView(proxy)).not.toThrow()
    expect(fakeElement(slot.root).attributes.has('aria-checked')).toBe(false)
  })

  it('uses a plain accessible label and keeps malformed focus columns from removing navigation metadata', () => {
    const factory = fakeDocument()
    const slot = createSlotElement(factory, 0)

    setSlotFocusTarget(slot, { columns: 0, group: 'test-slots', index: 0 })
    setSlotButtonView(slot, {
      disabled: false,
      focused: false,
      label: 'Stone, 1',
      tabStop: true,
    })

    const root = fakeElement(slot.root)
    expect(root.attributes.get('aria-label')).toBe('Stone, 1')
    expect(root.attributes.get('data-focus-group')).toBe('test-slots')
    expect(root.attributes.get('data-focus-columns')).toBe('1')
    expect(root.attributes.get('tabindex')).toBe('0')
  })

  it('returns a typed failure for an explicitly null focus-column count', () => {
    const factory = fakeDocument()
    const slot = createSlotElement(factory, 0)

    const focusTarget = {
      columns: 1,
      group: 'test-slots',
      index: 0,
    }
    expect(Reflect.set(focusTarget, 'columns', null)).toBe(true)
    const result = setSlotFocusTarget(slot, focusTarget)

    expect(Result.isFailure(result)).toBe(true)
    if (Result.isFailure(result)) {
      expect(result.failure).toStrictEqual({ _tag: 'InvalidSlotFocusTarget', field: 'columns' })
    }
    expect(fakeElement(slot.root).attributes.has('data-focus-columns')).toBe(false)

    const omittedColumnsResult = setSlotFocusTarget(slot, { group: 'test-slots', index: 0 })
    expect(Result.isSuccess(omittedColumnsResult)).toBe(true)
    expect(fakeElement(slot.root).attributes.get('data-focus-columns')).toBe('1')
  })

  it('draws NO ring until somebody says where the keyboard is', () => {
    // A ring means "the keyboard is here". Drawing one at mount would make it
    // decoration, which is the 「後ろに何も無いフック」 DN-UI-1a rejects from the
    // other direction. `undefined` is a real state, not an absence of one.
    const { root, view } = mount()
    const slots = root.findAll('data-mx-ui', 'slot')

    expect(slots.every((slot) => ringOf(slot)?.attributes.get('hidden') === '')).toBe(true)

    view.setKeyboardFocus(3)
    expect(ringOf(slots[3])?.attributes.has('hidden')).toBe(false)

    view.setKeyboardFocus(undefined)
    expect(slots.every((slot) => ringOf(slot)?.attributes.get('hidden') === '')).toBe(true)
    // The tab stop goes home rather than disappearing: the hotbar stays
    // reachable, it just is not where the keyboard currently is.
    expect(slots[0]?.attributes.get('tabindex')).toBe('0')
  })

  it('returns typed failures for null render labels and keyboard focus indices', () => {
    const { view } = mount()
    const model = hudViewModel()
    const [firstSlot] = model.hotbar
    if (typeof firstSlot === 'undefined') {
      expect(firstSlot).not.toBeUndefined()
      return
    }
    Reflect.set(firstSlot, 'countLabel', null)

    const renderResult = view.render(model)
    expect(Result.isFailure(renderResult)).toBe(true)
    if (Result.isFailure(renderResult)) {
      expect(renderResult.failure).toStrictEqual({
        _tag: 'InvalidHudViewInput',
        field: 'hotbar.countLabel',
      })
    }

    const focusResult = Reflect.apply(view.setKeyboardFocus, view, [null])
    expect(Result.isFailure(focusResult)).toBe(true)
    if (Result.isFailure(focusResult)) {
      expect(focusResult.failure).toStrictEqual({ _tag: 'InvalidHudFocusInput', field: 'index' })
    }
  })

  it('returns a typed failure when a hotbar item display name is null', () => {
    const { view } = mount()
    const model = hudViewModel(
      SPAWN_VITALS,
      [ownerCarriedSlotForCount(1)],
      0,
      fakeItemDisplayNameOptions(),
    )
    const [firstSlot] = model.hotbar
    if (typeof firstSlot === 'undefined') {
      expect(firstSlot).not.toBeUndefined()
      return
    }
    expect(firstSlot.itemId).toBe('stone')
    expect(firstSlot.itemDisplayName).toBeDefined()
    expect(Reflect.set(firstSlot, 'itemDisplayName', null)).toBe(true)

    const result = view.render(model)

    expect(Result.isFailure(result)).toBe(true)
    if (Result.isFailure(result)) {
      expect(result.failure).toStrictEqual({
        _tag: 'InvalidHudViewInput',
        field: 'hotbar.itemDisplayName',
      })
    }
  })

  it('returns typed failures for wrong-typed hotbar labels and focus without mutating the HUD', () => {
    const { factory, view } = mount()
    const unavailableNameModel = projectHudViewModel(SPAWN_VITALS, [ownerCarriedSlotForCount(1)], {
      itemDisplayNameOptions: {
        language: 'en',
        resolver: () => Result.fail({ _tag: 'ItemDisplayNameUnavailable' as const }),
      },
      selectedHotbarSlot: 0,
    })
    expect(view.render(unavailableNameModel)).toStrictEqual(Result.void)
    const model = hudViewModel(
      SPAWN_VITALS,
      [ownerCarriedSlotForCount(1)],
      0,
      fakeItemDisplayNameOptions(),
    )
    const [firstSlot] = model.hotbar
    expect(firstSlot).toBeDefined()
    if (typeof firstSlot === 'undefined') {
      return
    }
    expect(Reflect.set(firstSlot, 'countLabel', 7)).toBe(true)
    const before = factory.mark()

    expect(view.render(model)).toStrictEqual(Result.fail({
      _tag: 'InvalidHudViewInput',
      field: 'hotbar.countLabel',
    }))
    expect(writeNames(factory.since(before))).toStrictEqual([])

    const itemNameModel = hudViewModel(
      SPAWN_VITALS,
      [ownerCarriedSlotForCount(1)],
      0,
      fakeItemDisplayNameOptions(),
    )
    const [itemNameSlot] = itemNameModel.hotbar
    expect(itemNameSlot).toBeDefined()
    if (typeof itemNameSlot === 'undefined') {
      return
    }
    expect(Reflect.set(itemNameSlot, 'itemDisplayName', 7)).toBe(true)
    expect(view.render(itemNameModel)).toStrictEqual(Result.fail({
      _tag: 'InvalidHudViewInput',
      field: 'hotbar.itemDisplayName',
    }))
    expect(writeNames(factory.since(before))).toStrictEqual([])

    expect(Reflect.apply(view.render, view, [7])).toStrictEqual(Result.fail({
      _tag: 'InvalidHudViewInput',
      field: 'model',
    }))
    expect(Reflect.apply(view.render, view, [{ hotbar: 7 }])).toStrictEqual(Result.fail({
      _tag: 'InvalidHudViewInput',
      field: 'hotbar',
    }))
    expect(Reflect.apply(view.render, view, [{ hotbar: [7] }])).toStrictEqual(Result.fail({
      _tag: 'InvalidHudViewInput',
      field: 'hotbar',
    }))
    expect(writeNames(factory.since(before))).toStrictEqual([])

    for (const invalidIndex of [true, '2', {}]) {
      const focusResult = Reflect.apply(view.setKeyboardFocus, view, [invalidIndex])
      expect(focusResult).toStrictEqual(Result.fail({ _tag: 'InvalidHudFocusInput', field: 'index' }))
      expect(writeNames(factory.since(before))).toStrictEqual([])
    }
  })

  it('returns a typed failure when a public icon update receives a null health condition', () => {
    const icon = createIconElement(fakeDocument(), 'shank')

    const result = Reflect.apply(updateIconElement, undefined, [icon, 'full', null])

    expect(Result.isFailure(result)).toBe(true)
    if (Result.isFailure(result)) {
      expect(result.failure).toStrictEqual({
        _tag: 'InvalidIconElementInput',
        field: 'healthCondition',
      })
    }
  })

  it('REGRESSION: the ring and the SELECTION are different questions on different slots', () => {
    // `domain/palette.ts` on `FOCUS_RING`: 「Kept distinct from `SLOT_SELECTED`.
    // "Which slot is the game using" and "which control is the keyboard on" are
    // different questions and a player who is navigating by keyboard is asking
    // both at once」. This is that sentence, expressed as two elements that can
    // be lit on two different slots at the same moment.
    const { root, view } = mount()
    view.render(hudViewModel(SPAWN_VITALS, emptyHotbar, 1))
    view.setKeyboardFocus(HOTBAR_SIZE - 2)

    const slots = root.findAll('data-mx-ui', 'slot')
    expect(slots[1]?.style.properties.get('border-color')).toBe(PALETTE_VAR.slotSelected)
    expect(ringOf(slots[1])?.attributes.get('hidden')).toBe('')
    expect(slots[HOTBAR_SIZE - 2]?.style.properties.get('border-color')).toBe(PALETTE_VAR.slotBorder)
    expect(ringOf(slots[HOTBAR_SIZE - 2])?.attributes.has('hidden')).toBe(false)
  })

  it('carries the ring on WEIGHT as well as colour, as two real widths (palette G3)', () => {
    // `CRITICAL_PAIRS` declares focus-ring / focus-ring-shadow as
    // `alsoDistinguishedBy: ['weight']`, and 「A single-colour ring has to contrast
    // with whatever it lands on and cannot, so the pair carries itself」. Three
    // pixels of gold inside five of near-black: both colours are `var()`
    // references installed at MOUNT, so focusing writes no colour at all.
    const { root, factory, view } = mount()
    const ring = ringOf(root.findAll('data-mx-ui', 'slot')[0])

    expect(ring?.style.properties.get('outline')).toBe(
      `${FOCUS_RING_WIDTH} solid ${PALETTE_VAR.focusRing}`,
    )
    expect(ring?.style.properties.get('box-shadow')).toBe(
      `0 0 0 ${FOCUS_RING_SHADOW_WIDTH} ${PALETTE_VAR.focusRingShadow}`,
    )
    expect(FOCUS_RING_WIDTH).not.toBe(FOCUS_RING_SHADOW_WIDTH)

    const before = factory.mark()
    view.setKeyboardFocus(0)
    // One attribute per slot that moved, and not a single style write.
    expect(writeNames(factory.since(before))).toStrictEqual([
      'removeAttribute:hidden',
    ])
  })

  it('clamps a told index through the SAME derivation the selection uses (DN-UI-7a)', () => {
    // Both indices arrive from across a boundary and both can be `HOTBAR_SIZE`, `-1` or
    // `NaN`. A HUD that loses its selection and a ring that vanishes are the same
    // bug twice, so there is one `hotbarSlotIndex` and not two copies of it.
    const { root, view } = mount()
    const slots = root.findAll('data-mx-ui', 'slot')

    view.setKeyboardFocus(HOTBAR_SIZE)
    expect(slots[HOTBAR_SIZE - 1]?.attributes.get('tabindex')).toBe('0')
    view.setKeyboardFocus(-1)
    expect(slots[0]?.attributes.get('tabindex')).toBe('0')
    view.setKeyboardFocus(Number.NaN)
    expect(slots[0]?.attributes.get('tabindex')).toBe('0')
    expect(ringOf(slots[0])?.attributes.has('hidden')).toBe(false)
  })

  it('re-stating the same focus mutates nothing', () => {
    const { factory, view } = mount()
    view.setKeyboardFocus(4)
    const before = factory.mark()
    view.setKeyboardFocus(4)
    expect(writeNames(factory.since(before))).toStrictEqual([])
  })

  it('returns a typed failure for an unsupported item display name result tag', () => {
    const { view } = mount()
    const model = hudViewModel(
      SPAWN_VITALS,
      [ownerCarriedSlotForCount(1)],
      0,
      fakeItemDisplayNameOptions(),
    )
    const [firstSlot] = model.hotbar
    expect(firstSlot).toBeDefined()
    if (typeof firstSlot === 'undefined') {
      return
    }
    expect(Reflect.set(firstSlot, 'itemDisplayName', { language: 'en', result: { _tag: 'Unexpected' } })).toBe(true)

    expect(view.render(model)).toStrictEqual(Result.fail({
      _tag: 'InvalidHudViewInput',
      field: 'hotbar.itemDisplayName',
    }))
  })

  it.each([
    { language: 'ja', expected: Result.void },
    { language: 'fr', expected: Result.fail({ _tag: 'InvalidHudViewInput', field: 'hotbar.itemDisplayName' }) },
  ])('accepts Japanese and rejects unsupported item display languages: $language', ({ language, expected }) => {
    const { view } = mount()
    const model = hudViewModel(
      SPAWN_VITALS,
      [ownerCarriedSlotForCount(1)],
      0,
      fakeItemDisplayNameOptions(),
    )
    const [firstSlot] = model.hotbar
    expect(firstSlot).toBeDefined()
    if (typeof firstSlot === 'undefined') {
      return
    }
    const localizedSlot = { ...firstSlot }
    expect(Reflect.set(localizedSlot, 'itemDisplayName', { language, result: Result.succeed('stone') })).toBe(true)
    const localizedModel = { ...model }
    expect(Reflect.set(localizedModel, 'hotbar', model.hotbar.map((slot) =>
      slot === firstSlot ? localizedSlot : slot,
    ))).toBe(true)

    expect(view.render(localizedModel)).toStrictEqual(expected)
  })

  it('exposes named native hotbar radios without renderer-owned listeners', () => {
    const { view, root, parent } = mount()
    view.render(hudViewModel(SPAWN_VITALS))
    view.setKeyboardFocus(2)

    expect(root.listenersInTree()).toStrictEqual([])
    expect(parent.listenersInTree()).toStrictEqual([])
    const [firstSlot] = root.findAll('data-mx-ui', 'slot')
    expect(firstSlot?.attributes.get('role')).toBe('radio')
    expect(
      typeof firstSlot === 'object' &&
        firstSlot !== null &&
        'focus' in firstSlot &&
        typeof firstSlot.focus === 'function',
    ).toBe(true)
  })
})

describe('the HUD renderer owns no keys', () => {
  it('REGRESSION: attaches no event listener anywhere in its tree', () => {
    // DN-UI-4 / plan.md §3.13: 「モーダルの Escape は stopPropagation、閉じる責務は
    // フレーム側単一ハンドラ(mc-render の入力設計と対)」. `domain/modal-stack.ts` is
    // that single handler's decision. A renderer with its own key listener makes
    // it two, and the symptom is one Escape closing two screens — the 「Escape
    // didn't work, now I'm being eaten by a zombie」 bug that module names.
    //
    // `test/fake-dom.ts` implements `addEventListener` even though
    // `application/dom-surface.ts` does not declare it, precisely so that this
    // is an observation about the renderer rather than about the fake.
    const { view, root, parent } = mount()
    view.render(hudViewModel(SPAWN_VITALS))
    view.setMotion('reduced')

    expect(root.listenersInTree()).toStrictEqual([])
    expect(parent.listenersInTree()).toStrictEqual([])
  })

  it('exposes respawn as a named native button without owning its activation', () => {
    const { root, parent } = mount()
    const respawn = root.find('data-mx-ui', 'respawn')

    expect(respawn?.tagName).toBe('button')
    expect(respawn?.attributes.get('type')).toBe('button')
    expect(respawn?.textContent).toBe('Respawn')
    expect(respawn?.attributes.has('disabled')).toBe(true)
    expect(respawn?.listeners).toStrictEqual([])
    expect(root.listenersInTree()).toStrictEqual([])
    expect(parent.listenersInTree()).toStrictEqual([])
  })

  it('projects death visibility onto one stable respawn control', () => {
    // The HUD says 「dead」 and exposes a host subscription point; it neither
    // opens a screen nor handles activation. The overlay owns visibility, so the
    // native button enters and leaves the keyboard order with its parent.
    const { view, root, factory } = mount()
    const death = root.find('data-mx-ui', 'death')
    const respawn = root.find('data-mx-ui', 'respawn')

    expect(death?.attributes.has('hidden')).toBe(true)
    expect(respawn?.attributes.has('hidden')).toBe(false)

    view.render(hudViewModel(damaged(0)))
    expect(root.attributes.get('data-dead')).toBe('')
    expect(death?.attributes.has('hidden')).toBe(false)
    expect(root.find('data-mx-ui', 'respawn')).toBe(respawn)

    const before = factory.mark()
    view.render(hudViewModel(damaged(0)))
    expect(writeNames(factory.since(before))).toStrictEqual([])

    view.render(hudViewModel(damaged(20)))
    expect(root.attributes.has('data-dead')).toBe(false)
    expect(death?.attributes.has('hidden')).toBe(true)
    expect(root.findAll('data-mx-ui', 'respawn')).toHaveLength(1)
  })
})

describe('the HUD renderer is a dumb projection', () => {
  it('REGRESSION: an empty slot draws no durability bar (DN-UI-7c, from the DOM side)', () => {
    // The bug DN-UI-7c records was hypothetical when it was written — there was
    // no DOM layer. This is that layer, written the way the note predicted
    // (「フィールドがあれば描く」), so the derivation's `empty` guard is the only
    // thing between a broken tool and a bar under an empty square.
    const { view, root } = mount()
    view.render(hudViewModel(SPAWN_VITALS, [undefined]))

    const [slot] = root.findAll('data-mx-ui', 'slot')
    expect(slot?.attributes.get('data-empty')).toBe('')
    expect(slot?.find('data-mx-ui', 'slot-durability')?.attributes.get('hidden')).toBe('')
  })

  it('does not show durability for an owner slot without durability metadata', () => {
    const stack = itemStack('stone', StackCount(1))
    if (Result.isFailure(stack)) {
      throw new Error('test item stack must be valid')
    }

    const { view, root } = mount()
    view.render(hudViewModel(SPAWN_VITALS, [stack.success]))

    const [slot] = root.findAll('data-mx-ui', 'slot')
    expect(slot?.find('data-mx-ui', 'slot-durability')?.attributes.get('hidden')).toBe('')
  })

  it('keeps shared screen slots on their local durability projection', () => {
    expect(slotView({ itemId: 'stone', count: 1, durability: 0.25 }, 0, 0).durabilityPercent).toBe(25)
    expect(slotView({ itemId: 'stone', count: 1 }, 0, 0).durabilityPercent).toBeUndefined()
  })

  it('switches the durability bar to the alert token below the threshold, and widens the border on selection', () => {
    const { view, root } = mount()
    view.render(
      hudViewModel(
        SPAWN_VITALS,
        [
          carriedSlot('iron_pickaxe', 1, { current: 80, max: 100 }),
          carriedSlot('iron_sword', 1, { current: 10, max: 100 }),
        ],
        1,
      ),
    )

    const slots = root.findAll('data-mx-ui', 'slot')
    const fillColour = (slot: FakeElement | undefined): string | undefined =>
      slot?.find('data-mx-ui', 'slot-durability-fill')?.style.properties.get('background-color')

    expect(fillColour(slots[0])).toBe(PALETTE_VAR.durabilityHigh)
    expect(fillColour(slots[1])).toBe(PALETTE_VAR.durabilityLow)

    // The `weight` channel `CRITICAL_PAIRS` declares for slot-selected /
    // slot-border. Colour AND a pixel, so a player who cannot see the first can
    // still see which slot they are holding.
    expect(slots[1]?.style.properties.get('border-color')).toBe(PALETTE_VAR.slotSelected)
    expect(slots[1]?.style.properties.get('border-width')).toBe('3px')
    expect(slots[0]?.style.properties.get('border-color')).toBe(PALETTE_VAR.slotBorder)
    expect(slots[0]?.style.properties.get('border-width')).toBe('2px')
  })

  it('REGRESSION: a shorter hotbar than the DOM leaves the surplus slot elements untouched', () => {
    // A caller may hand the renderer a shorter projection than the simulation's
    // usual hotbar, and surplus DOM slots remain stable.
    const { view, root } = mount()
    expect(() =>
      view.render({
        dead: false,
        experienceLevelLabel: '',
        experiencePercent: 0,
        hearts: [],
        hotbar: [],
        shanks: [],
      }),
    ).not.toThrow()
    expect(root.findAll('data-mx-ui', 'slot')).toHaveLength(HOTBAR_SIZE)
  })
})

describe('HUD owner projection contracts', () => {
  it('accepts fixed owner boundaries and reports typed failures just outside them', () => {
    for (const points of [0, 1, 2, 19, 20]) {
      const vitals = decodeOwnerVitalsOrThrow({
        ...SPAWN_VITALS,
        healthPoints: points,
        hungerPoints: points,
        saturation: points,
      })
      const model = projectHudViewModel(vitals, [], 0)

      expect(model.hearts).toHaveLength(Math.ceil(DEFAULT_MAX_HEALTH_POINTS / HEALTH_POINTS_PER_HEART))
      expect(pointsShownByIcons(model.hearts)).toBe(points)
      expect(model.shanks).toHaveLength(Math.ceil(DEFAULT_MAX_HUNGER_POINTS / HEALTH_POINTS_PER_HEART))
      expect(pointsShownByIcons(model.shanks)).toBe(points)
    }

    const noHunger = decodeOwnerVitalsOrThrow({
      ...SPAWN_VITALS,
      maxHungerPoints: 0,
      hungerPoints: 0,
      saturation: 0,
    })
    expect(projectHudViewModel(noHunger, [], 0).shanks).toStrictEqual([])

    const outOfRangeVitals: ReadonlyArray<unknown> = [
      { ...SPAWN_VITALS, maxHealthPoints: 0 },
      { ...SPAWN_VITALS, healthPoints: -1 },
      { ...SPAWN_VITALS, healthPoints: DEFAULT_MAX_HEALTH_POINTS + 1 },
      { ...SPAWN_VITALS, maxHungerPoints: 0, hungerPoints: 1, saturation: 0 },
      { ...SPAWN_VITALS, hungerPoints: -1, saturation: 0 },
      { ...SPAWN_VITALS, hungerPoints: DEFAULT_MAX_HUNGER_POINTS + 1 },
      { ...SPAWN_VITALS, hungerPoints: 5, saturation: 6 },
      { ...SPAWN_VITALS, exhaustion: 4 },
      { ...SPAWN_VITALS, foodTimerSecs: 4 },
    ]
    for (const input of outOfRangeVitals) {
      expectOwnerSchemaFailure(decodeOwnerVitals(input))
    }

    const missingHealth: Record<string, unknown> = { ...SPAWN_VITALS }
    delete missingHealth['healthPoints']
    expectOwnerSchemaFailure(decodeOwnerVitals(missingHealth))
    expectOwnerSchemaFailure(
      decodeOwnerVitals({ ...SPAWN_VITALS, healthPoints: null }),
    )
    expectOwnerSchemaFailure(
      decodeOwnerVitals({ ...SPAWN_VITALS, mxUiOnly: true }),
    )

    const validSlot = ownerCarriedSlotForCount(1)
    assertOwnerCarriedSlot(undefined)
    expect(isOwnerCarriedSlot(null)).toBe(false)
    expect(isOwnerCarriedSlot({ item: validSlot.item, count: validSlot.count })).toBe(false)
    expect(isOwnerCarriedSlot({ ...validSlot, count: 0 })).toBe(false)
    expect(isOwnerCarriedSlot({ ...validSlot, item: 'unknown-owner-item' })).toBe(false)
  })

  it('projects generated strict-schema vitals and owner hotbar slots', () => {
    const validSlot = ownerCarriedSlotForCount(1)
    const missingHealth: Record<string, unknown> = { ...SPAWN_VITALS }
    delete missingHealth['healthPoints']
    const fixedSchemaCases = {
      acceptedPoints: [0, 1, 2, 19, 20],
      malformedVitals: [
        { ...SPAWN_VITALS, maxHealthPoints: 0 },
        { ...SPAWN_VITALS, healthPoints: -1 },
        { ...SPAWN_VITALS, healthPoints: DEFAULT_MAX_HEALTH_POINTS + 1 },
        { ...SPAWN_VITALS, maxHungerPoints: 0, hungerPoints: 1, saturation: 0 },
        { ...SPAWN_VITALS, hungerPoints: -1, saturation: 0 },
        { ...SPAWN_VITALS, hungerPoints: DEFAULT_MAX_HUNGER_POINTS + 1 },
        { ...SPAWN_VITALS, hungerPoints: 5, saturation: 6 },
        { ...SPAWN_VITALS, exhaustion: 4 },
        { ...SPAWN_VITALS, foodTimerSecs: 4 },
        missingHealth,
        { ...SPAWN_VITALS, healthPoints: null },
        { ...SPAWN_VITALS, mxUiOnly: true },
      ],
      malformedSlots: [
        null,
        { item: validSlot.item, count: validSlot.count },
        { ...validSlot, count: 0 },
        { ...validSlot, item: 'unknown-owner-item' },
      ],
    }

    fc.assert(
      fc.property(
        validOwnerVitalsArbitrary,
        validHotbarCountsArbitrary,
        fc.integer({ min: -20, max: 20 }),
        fc.constant(fixedSchemaCases),
        (rawVitals, counts, selectedHotbarSlot, schemaCases) => {
          const vitals = decodeOwnerVitalsOrThrow(rawVitals)
          const slots = counts.map((count) =>
            count === undefined
              ? assertOwnerCarriedSlot(undefined)
              : ownerCarriedSlotForCount(count),
          )
          const model = projectHudViewModel(vitals, slots, selectedHotbarSlot)
          const selectedIndex = hotbarSlotIndex(selectedHotbarSlot)
          const expectedHotbar = slots.map((slot, index) => ({
            countLabel:
              slot === undefined || slot.count <= 1 ? undefined : String(slot.count),
            durabilityPercent: undefined,
            empty: slot === undefined,
            index,
            itemId: slot?.item,
            ...(typeof slot === 'undefined'
              ? {}
              : { itemIcon: { result: Result.fail({ _tag: 'ItemIconUnavailable' as const }) } }),
            selected: index === selectedIndex,
          }))

          expect(model.hearts).toHaveLength(
            Math.ceil(rawVitals.maxHealthPoints / HEALTH_POINTS_PER_HEART),
          )
          expect(pointsShownByIcons(model.hearts)).toBe(rawVitals.healthPoints)
          expect(model.shanks).toHaveLength(
            Math.ceil(rawVitals.maxHungerPoints / HEALTH_POINTS_PER_HEART),
          )
          expect(pointsShownByIcons(model.shanks)).toBe(rawVitals.hungerPoints)
          expect(model.hotbar).toStrictEqual(expectedHotbar)
          expect(model.dead).toBe(rawVitals.healthPoints === 0)

          for (const points of schemaCases.acceptedPoints) {
            const boundaryVitals = decodeOwnerVitalsOrThrow({
              ...SPAWN_VITALS,
              healthPoints: points,
              hungerPoints: points,
              saturation: points,
            })
            const boundaryModel = projectHudViewModel(boundaryVitals, [], 0)

            expect(pointsShownByIcons(boundaryModel.hearts)).toBe(points)
            expect(pointsShownByIcons(boundaryModel.shanks)).toBe(points)
          }

          for (const input of schemaCases.malformedVitals) {
            expectOwnerSchemaFailure(decodeOwnerVitals(input))
          }
          for (const input of schemaCases.malformedSlots) {
            expect(isOwnerCarriedSlot(input)).toBe(false)
          }
        },
      ),
      { numRuns: 100 },
    )
  })
})

describe('death screen parts the host opts into', () => {
  const dead = (presentation: Readonly<Record<string, unknown>>) =>
    hudViewModel(damaged(0), emptyHotbar, 0, undefined, Schema.decodeUnknownSync(HudPresentationSnapshotSchema)(presentation))
  const deathMount = (actions?: Parameters<typeof createHudView>[3]) => {
    const factory = fakeDocument()
    const view = createHudView(factory, factory.createElement('body'), 'full', actions)
    return { factory, root: fakeElement(view.root), view }
  }
  const dropped = {
    deathCause: 'fall',
    deathDrops: { items: 7, kinds: 3 },
    deathExpiry: { lostLevels: 2, remainingSecs: 299.2 },
    deathMarker: true,
    position: { xCoordinate: 1, yCoordinate: 64, zCoordinate: -3 },
  }
  const LINES = ['death-drops', 'death-expiry', 'death-marker-note'] as const

  it('shows nothing extra to a host that passes neither values nor actions', () => {
    const { root, view } = deathMount()
    view.render(dead({ deathCause: 'fall', position: dropped.position }))
    expect(LINES.map((name) => root.find('data-mx-ui', name)?.attributes.has('hidden'))).toStrictEqual([true, true, true])
    expect(root.find('data-mx-ui', 'death-copy-coordinates')).toBeUndefined()
    expect(root.find('data-mx-ui', 'death-save-quit')).toBeUndefined()
  })

  it('shows the dropped items and hands the shown coordinates to the copy action', () => {
    const copied: Array<string> = []
    const calls: Array<string> = []
    const { root, view } = deathMount({
      onCopyCoordinates: (coordinates) => copied.push(coordinates),
      onSaveQuit: () => calls.push('quit'),
    })
    view.render(dead(dropped))
    expect(LINES.map((name) => root.find('data-mx-ui', name)?.attributes.has('hidden'))).toStrictEqual([false, false, false])
    expect(root.find('data-mx-ui', 'death-drops')?.textContent).toContain('7')
    expect(root.find('data-mx-ui', 'death-expiry')?.textContent).toContain('5:00')
    root.find('data-mx-ui', 'death-copy-coordinates')?.dispatch('click')
    root.find('data-mx-ui', 'death-save-quit')?.dispatch('click')
    expect(copied).toHaveLength(1)
    expect(root.find('data-mx-ui', 'death-coordinates')?.textContent).toContain(copied[0])
    expect(calls).toStrictEqual(['quit'])
  })

  it.each([
    [{ deathCause: 'mob', deathMob: 'zombie' }, 'Killed by Zombie', 'ゾンビに倒されました'],
    [{ deathCause: 'projectile', deathMob: 'skeleton' }, 'Killed by Skeleton', 'スケルトンに倒されました'],
    [{ deathCause: 'mob', deathMob: 'zombified_piglin' }, 'Killed by Zombified Piglin', 'ゾンビピグリンに倒されました'],
    [{ deathCause: 'fall', deathFallBlocks: 22.6 }, 'Fell from a high place (23 blocks)', '高いところから落ちました（23ブロック）'],
    [{ deathCause: 'drowning' }, 'Drowned', 'おぼれました'],
    [{ deathCause: 'starvation' }, 'Starved', '空腹で力尽きました'],
    [{ deathCause: 'lava' }, 'Fell into lava (items may have burned)', '溶岩に落ちました（持ち物は燃えて消えた可能性があります）'],
    [{ deathCause: 'in_fire' }, 'Burned', '焼けてしまいました'],
    [{ deathCause: 'on_fire' }, 'Burned', '焼けてしまいました'],
    [{ deathCause: 'explosion', deathMob: 'creeper' }, 'Caught in an explosion', '爆発に巻き込まれました'],
    [{ deathCause: 'void', deathFallBlocks: 90 }, "Fell out of the world (items can't be recovered)", '世界の外へ落ちました（持ち物は回収できません）'],
    [{ deathCause: 'mob' }, 'Cause: creature', '原因: モブ'],
    [{ deathCause: 'mob', deathMob: 'not_a_mob' }, 'Cause: creature', '原因: モブ'],
    [{ deathCause: 'mob', deathMob: 'constructor' }, 'Cause: creature', '原因: モブ'],
    [{ deathCause: 'fall', deathMob: 'zombie' }, 'Cause: falling', '原因: 落下'],
    [{ deathCause: 'cactus', deathFallBlocks: 4, deathMob: 'zombie' }, 'Cause: cactus', '原因: サボテン'],
    [{ deathCause: 'wither' }, 'Cause: withering', '原因: 衰弱'],
  ])('says what killed the player in both languages: %j', (presentation, english, japanese) => {
    const { root, view } = deathMount()
    view.render(dead(presentation))
    const cause = root.find('data-mx-ui', 'death-cause')
    expect(cause?.textContent).toBe(english)
    applyUiLanguage({ querySelectorAll: () => [...root.walk()] }, 'ja')
    expect(cause?.textContent).toBe(japanese)
  })

  it('says nothing about items that fell into the void', () => {
    const { root, view } = deathMount()
    view.render(dead({ ...dropped, deathCause: 'void' }))
    expect(LINES.map((name) => root.find('data-mx-ui', name)?.attributes.has('hidden'))).toStrictEqual([true, true, false])
  })

  it('keeps the buttons disabled and counts down until the delay ends', () => {
    const { factory, root, view } = deathMount({ onRespawn: () => undefined, onSaveQuit: () => undefined })
    const button = (name: string) => root.find('data-mx-ui', name)
    view.render(dead({ respawnDelaySecs: 1.4 }))
    expect(button('respawn')?.attributes.has('disabled')).toBe(true)
    expect(button('death-save-quit')?.attributes.has('disabled')).toBe(true)
    expect(button('respawn')?.textContent).toContain('2')
    const before = factory.mark()
    view.render(dead({ respawnDelaySecs: 1.2 }))
    expect(writeNames(factory.since(before))).toStrictEqual([])
    view.render(dead({ respawnDelaySecs: 0 }))
    expect(button('respawn')?.attributes.has('disabled')).toBe(false)
    expect(button('death-save-quit')?.attributes.has('disabled')).toBe(false)
    expect(button('respawn')?.textContent).toBe('Respawn')
  })
})

describe('death screen actions around the values the host lacks', () => {
  it('offers no copy without a position and stops listening once disposed', () => {
    const calls: Array<string> = []
    const factory = fakeDocument()
    const view = createHudView(factory, factory.createElement('body'), 'full', {
      onCopyCoordinates: () => calls.push('copy'),
      onSaveQuit: () => calls.push('quit'),
    })
    const root = fakeElement(view.root)
    view.render(hudViewModel(damaged(0)))
    expect(root.find('data-mx-ui', 'death-copy-coordinates')?.attributes.has('hidden')).toBe(true)
    view.dispose()
    root.find('data-mx-ui', 'death-copy-coordinates')?.dispatch('click')
    root.find('data-mx-ui', 'death-save-quit')?.dispatch('click')
    expect(calls).toStrictEqual([])
  })
})
