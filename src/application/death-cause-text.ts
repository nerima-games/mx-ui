import { type UiLanguage, type UiMessageKey, type UiMessageText, translateUiMessage } from '../domain/ui-language.js'
import { messageText, quantity, screenText } from './screen-text.js'
import type { EntityType } from '@nerima-games/mc-kernel'
import type { HudViewModel } from '../domain/hud-view-model.js'
import type { ScreenStringKey } from '../screens/strings.js'

type DeathPresentation = NonNullable<HudViewModel['presentation']>
type ShownDeath = Readonly<{ cause: UiMessageKey; presentation: DeathPresentation }>

const ATTACKER_NAMES_JA: Readonly<Partial<Record<EntityType, string>>> = {
  bee: 'ミツバチ',
  blaze: 'ブレイズ',
  bogged: 'ボグド',
  breeze: 'ブリーズ',
  cave_spider: '洞窟グモ',
  creeper: 'クリーパー',
  dolphin: 'イルカ',
  drowned: 'ドラウンド',
  elder_guardian: 'エルダーガーディアン',
  ender_dragon: 'エンダードラゴン',
  enderman: 'エンダーマン',
  endermite: 'エンダーマイト',
  evoker: 'エヴォーカー',
  ghast: 'ガスト',
  giant: 'ジャイアント',
  goat: 'ヤギ',
  guardian: 'ガーディアン',
  hoglin: 'ホグリン',
  husk: 'ハスク',
  iron_golem: 'アイアンゴーレム',
  llama: 'ラマ',
  magma_cube: 'マグマキューブ',
  panda: 'パンダ',
  phantom: 'ファントム',
  piglin: 'ピグリン',
  piglin_brute: 'ピグリンブルート',
  pillager: 'ピリジャー',
  polar_bear: 'シロクマ',
  pufferfish: 'フグ',
  ravager: 'ラヴェジャー',
  shulker: 'シュルカー',
  silverfish: 'シルバーフィッシュ',
  skeleton: 'スケルトン',
  slime: 'スライム',
  snow_golem: 'スノウゴーレム',
  spider: 'クモ',
  stray: 'ストレイ',
  trader_llama: '行商人のラマ',
  vex: 'ヴェックス',
  vindicator: 'ヴィンディケーター',
  warden: 'ウォーデン',
  witch: 'ウィッチ',
  wither: 'ウィザー',
  wither_skeleton: 'ウィザースケルトン',
  wolf: 'オオカミ',
  zoglin: 'ゾグリン',
  zombie: 'ゾンビ',
  zombie_villager: '村人ゾンビ',
  zombified_piglin: 'ゾンビピグリン',
}
const ATTACKER_NAMES = new Map(Object.entries(ATTACKER_NAMES_JA))

const FIXED_SENTENCE: Readonly<Partial<Record<UiMessageKey, ScreenStringKey>>> = {
  'hud.death-cause.drowning': 'death.cause.drown',
  'hud.death-cause.explosion': 'death.cause.explosion',
  'hud.death-cause.in-fire': 'death.cause.fire',
  'hud.death-cause.lava': 'death.cause.lava',
  'hud.death-cause.on-fire': 'death.cause.fire',
  'hud.death-cause.starvation': 'death.cause.starve',
  'hud.death-cause.void': 'death.cause.void',
}

const englishName = (kind: string): string => kind.replaceAll('_', ' ').replaceAll(/\b[a-z]/g, (letter) => letter.toUpperCase())

const attackerName = (kind: string, language: UiLanguage): string | undefined => {
  const japanese = ATTACKER_NAMES.get(kind)
  if (typeof japanese === 'undefined' || language === 'ja') { return japanese }
  return englishName(kind)
}

const detailedSentence = ({ cause, presentation }: ShownDeath, language: UiLanguage): UiMessageText | undefined => {
  const { deathFallBlocks, deathMob } = presentation
  if (cause === 'hud.death-cause.fall' && typeof deathFallBlocks !== 'undefined') {
    return screenText('death.cause.fall', language, { 'h': quantity(deathFallBlocks) })
  }
  if ((cause === 'hud.death-cause.mob' || cause === 'hud.death-cause.projectile') && typeof deathMob !== 'undefined') {
    const mob = attackerName(deathMob, language)
    if (typeof mob !== 'undefined') { return screenText('death.cause.mob', language, { mob: messageText(mob) }) }
  }
  return
}

/** A cause without a sentence, or without the detail its sentence needs, keeps the short label. */
export const deathCauseText = (death: ShownDeath, language: UiLanguage): UiMessageText => {
  const sentence = FIXED_SENTENCE[death.cause]
  if (typeof sentence !== 'undefined') { return screenText(sentence, language) }
  return detailedSentence(death, language) ??
    translateUiMessage(language, 'hud.death-cause', { cause: translateUiMessage(language, death.cause) })
}
