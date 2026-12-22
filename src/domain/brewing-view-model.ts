import { BREWING_TIME_SECS, type BrewingState } from '@nerima-games/mc-sim'

export type BrewingSnapshot = BrewingState

type BrewingStack = NonNullable<BrewingState['ingredient']>

export type BrewingStackView = Readonly<{
  readonly count: BrewingStack['count']
  readonly item: BrewingStack['item']
}>

export type BrewingBottleView = Readonly<{
  readonly messageId: 'brewing.bottle-1' | 'brewing.bottle-2' | 'brewing.bottle-3'
  readonly stack: BrewingStackView | undefined
}>

type BrewingProgressView =
  | Readonly<{ readonly _tag: 'Idle' }>
  | Readonly<{ readonly _tag: 'Brewing'; readonly remainingSecs: number }>

export type BrewingOperation =
  | 'insert-selected-item'
  | 'collect-bottle'
  | 'drink-potion'

const FIRST_BOTTLE = 0
const SECOND_BOTTLE = 1
const THIRD_BOTTLE = 2
export type BrewingBottleIndex = typeof FIRST_BOTTLE | typeof SECOND_BOTTLE | typeof THIRD_BOTTLE

export type BrewingIntent =
  | Readonly<{ readonly _tag: 'InsertSelectedItem' }>
  /** `bottle` is the index of the pressed bottle slot. The control that names no slot leaves it out. */
  | Readonly<{ readonly _tag: 'CollectBottle'; readonly bottle?: BrewingBottleIndex }>
  | Readonly<{ readonly _tag: 'DrinkPotion' }>
  | Readonly<{ readonly _tag: 'Close' }>

export type BrewingViewModel = Readonly<{
  readonly bottles: readonly [BrewingBottleView, BrewingBottleView, BrewingBottleView]
  readonly fuel: BrewingStackView | undefined
  readonly fuelCharges: BrewingState['fuelCharges']
  readonly ingredient: BrewingStackView | undefined
  readonly progress: BrewingProgressView
}>

const IDLE_BREW_PROGRESS_SECS = 0

const projectStack = (stack: BrewingState['ingredient']): BrewingStackView | undefined => {
  if (!stack) {
    return
  }
  return Object.freeze({ count: stack.count, item: stack.item })
}

const projectBottle = (
  messageId: BrewingBottleView['messageId'],
  stack: BrewingState['bottles'][number],
): BrewingBottleView => Object.freeze({
  messageId,
  stack: projectStack(stack),
})

const projectProgress = (seconds: BrewingState['brewProgressSecs']): BrewingProgressView => {
  if (seconds === IDLE_BREW_PROGRESS_SECS) {
    return Object.freeze({ _tag: 'Idle' })
  }
  return Object.freeze({ _tag: 'Brewing', remainingSecs: BREWING_TIME_SECS - seconds })
}

export const brewingViewModel = (snapshot: BrewingSnapshot): BrewingViewModel => {
  const [firstBottle, secondBottle, thirdBottle] = snapshot.bottles
  const bottles: BrewingViewModel['bottles'] = [
    projectBottle('brewing.bottle-1', firstBottle),
    projectBottle('brewing.bottle-2', secondBottle),
    projectBottle('brewing.bottle-3', thirdBottle),
  ]

  return Object.freeze({
    bottles: Object.freeze(bottles),
    fuel: projectStack(snapshot.fuel),
    fuelCharges: snapshot.fuelCharges,
    ingredient: projectStack(snapshot.ingredient),
    progress: projectProgress(snapshot.brewProgressSecs),
  })
}
