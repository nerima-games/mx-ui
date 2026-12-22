import { expect, test } from '@playwright/test'
import { LANE_D3_SCENARIOS } from '../apps/browser-harness/scenarios/lane-d3'
import { openHarness } from './harness'

const labels = {
  map: { ja: '地図: 中央が現在地。北が上', en: 'Map: you are at the center, north is up' },
  compass: { ja: '初期地点は左', en: 'World spawn is to the left' },
  clock: { ja: '時計: 昼', en: 'Clock: Day' },
} as const

const heldScenarios = LANE_D3_SCENARIOS.filter((scenario) => scenario.screen === 'S32')

for (const scenario of heldScenarios) {
  for (const lang of ['ja', 'en'] as const) {
    test(`S32/${scenario.id} ${lang}`, async ({ page }) => {
      await openHarness(page, { screen: 'S32', scenario: scenario.id, lang })
      const host = page.locator(`[data-harness-host="S32"][data-harness-scenario="${scenario.id}"]`)
      await expect(host.locator('[data-screen="S32"]')).toHaveAttribute('data-screen-state', scenario.id)
      if (scenario.id === 'spyglass') {
        await expect(host.locator('[data-mx-ui="hud"]')).toBeHidden()
        await expect(host.getByRole('img')).toHaveCount(0)
      } else {
        const label = labels[scenario.id as keyof typeof labels][lang]
        await expect(host.getByRole('img', { name: label })).toHaveCount(1)
      }
    })
  }
  test(`baseline S32/${scenario.id}`, async ({ page }) => {
    await openHarness(page, { screen: 'S32', scenario: scenario.id, lang: 'ja' })
    await expect(page).toHaveScreenshot(`S32-${scenario.id}.png`)
  })
}

test('S32 covers four states', () => { expect(heldScenarios).toHaveLength(4) })
test('S29 covers one state', () => { expect(LANE_D3_SCENARIOS.filter((scenario) => scenario.screen === 'S29')).toHaveLength(1) })

const touchNames = {
  ja: { buttons: ['持ち物', 'ジャンプ', '一時停止', 'しゃがむ'], stick: '移動スティック', use: '使う' },
  en: { buttons: ['Inventory', 'Jump', 'Pause', 'Sneak'], stick: 'Movement stick', use: 'Use' },
} as const

test.describe('S29 touch', () => {
  test.use({ hasTouch: true, viewport: { width: 844, height: 390 } })

  for (const lang of ['ja', 'en'] as const) {
    test(`S29/default ${lang}`, async ({ page }) => {
      await openHarness(page, { screen: 'S29', scenario: 'default', lang })
      const controls = page.locator('[data-harness-scenario="default"] [data-screen="S29"]')
      await expect(controls).toHaveAttribute('data-screen-state', 'default')
      await expect(controls.getByRole('group', { name: touchNames[lang].stick })).toBeVisible()
      await expect(controls.getByRole('button', { exact: true, name: touchNames[lang].use })).toHaveCount(0)
      const boxes = await Promise.all(touchNames[lang].buttons.map((name) => controls.getByRole('button', { exact: true, name }).boundingBox()))
      for (const box of boxes) {
        expect(box).not.toBeNull()
        expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44)
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.y).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(844)
        expect(box!.y + box!.height).toBeLessThanOrEqual(390)
      }
      await expect(page).toHaveScreenshot(`S29-default-${lang}.png`)
    })

    test(`touch use pressed ${lang}`, async ({ page }) => {
      await openHarness(page, { screen: 'd3', scenario: 'touch-use-pressed', lang })
      const use = page.locator('[data-harness-scenario="touch-use-pressed"]').getByRole('button', { exact: true, name: touchNames[lang].use })
      await expect(use).toHaveAttribute('data-state', 'pressed')
      const box = await use.boundingBox()
      expect([box?.width, box?.height]).toEqual([64, 64])
    })
  }
})
