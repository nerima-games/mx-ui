import { expect, test } from '@playwright/test'
import { LANE_D3_SCENARIOS } from '../apps/browser-harness/scenarios/lane-d3'
import { openHarness } from './harness'

const labels = {
  map: { ja: '地図: 中央が現在地。北が上', en: 'Map: you are at the center, north is up' },
  compass: { ja: '初期地点は左', en: 'World spawn is to the left' },
  clock: { ja: '時計: 昼', en: 'Clock: Day' },
} as const

for (const scenario of LANE_D3_SCENARIOS) {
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

test('S32 covers four states', () => { expect(LANE_D3_SCENARIOS).toHaveLength(4) })
