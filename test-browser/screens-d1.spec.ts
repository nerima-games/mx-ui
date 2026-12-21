import { expect, test } from '@playwright/test'
import { D1_SCENARIOS } from '../apps/browser-harness/scenarios/overlay'
import { openHarness } from './harness'

for (const scenario of D1_SCENARIOS) {
  test(`${scenario.screen}/${scenario.id} exposes its state`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await openHarness(page, { screen: scenario.screen, scenario: scenario.id, lang: 'ja' })
    const root = page.locator(`[data-harness-host="${scenario.screen}"][data-harness-scenario="${scenario.id}"] > [data-screen="${scenario.screen}"]`)
    await expect(root).toHaveAttribute('data-screen-state', scenario.id)
    if (scenario.screen === 'S06') {
      await expect(root.locator('[data-mx-ui="goal-tracker"]')).toBeVisible()
    } else {
      await expect(root.locator('[data-mx-ui="crosshair-feedback"]')).toBeVisible()
    }
    expect(errors).toEqual([])
  })

  test(`baseline ${scenario.screen}/${scenario.id}`, async ({ page }) => {
    await openHarness(page, { screen: scenario.screen, scenario: scenario.id, lang: 'ja' })
    await expect(page).toHaveScreenshot(`${scenario.screen}-${scenario.id}.png`)
  })
}

test('D1 covers exactly the 18 assigned states', () => {
  expect(D1_SCENARIOS).toHaveLength(18)
  expect(D1_SCENARIOS.filter((scenario) => scenario.screen === 'S06')).toHaveLength(3)
  expect(D1_SCENARIOS.filter((scenario) => scenario.screen === 'S33')).toHaveLength(10)
  expect(D1_SCENARIOS.filter((scenario) => scenario.screen === 'S34')).toHaveLength(5)
})

test('dusk warning shows the expanded advice', async ({ page }) => {
  await openHarness(page, { screen: 'S06', scenario: 'dusk', lang: 'ja' })
  const warning = page.locator('[data-harness-host="S06"][data-harness-scenario="dusk"] [data-mx-ui="sunset-warning"]')
  await expect(warning).toHaveAttribute('data-state', 'expanded')
  await expect(warning).toContainText('日没まで 0:45')
  await expect(warning.getByRole('alert')).toContainText('屋根と壁')
  await expect(warning.getByRole('alert')).toHaveCSS('color', 'rgb(240, 240, 240)')
  const bounds = await page.locator('[data-harness-host="S06"][data-harness-scenario="dusk"]').evaluate((host) => {
    const hud = host.querySelector('[data-mx-ui="hud"]')?.getBoundingClientRect()
    const goal = host.querySelector('[data-mx-ui="goal-tracker"]')?.getBoundingClientRect()
    const sunset = host.querySelector('[data-mx-ui="sunset-warning"]')?.getBoundingClientRect()
    return { hudTop: hud?.top, goalBottom: goal?.bottom, sunsetBottom: sunset?.bottom }
  })
  expect(bounds.goalBottom ?? Infinity).toBeLessThan(bounds.hudTop ?? 0)
  expect(bounds.sunsetBottom ?? Infinity).toBeLessThan(bounds.hudTop ?? 0)
})

test('animal debug shortcuts stay above the hotbar', async ({ page }) => {
  await openHarness(page, { screen: 'S34', scenario: 'baby', lang: 'ja' })
  const bounds = await page.locator('[data-harness-host="S34"][data-harness-scenario="baby"]').evaluate((host) => {
    const hud = host.querySelector('[data-mx-ui="hud"]')?.getBoundingClientRect()
    const shortcuts = host.querySelector('[data-mx-ui="debug-overlay"] > div:nth-child(2)')?.getBoundingClientRect()
    return { hudTop: hud?.top, shortcutsBottom: shortcuts?.bottom }
  })
  expect(bounds.shortcutsBottom ?? Infinity).toBeLessThan(bounds.hudTop ?? 0)
})

test('combat cues annotate the selected hotbar slot and hunger row', async ({ page }) => {
  await openHarness(page, { screen: 'S33', scenario: 'bow', lang: 'ja' })
  const host = page.locator('[data-harness-host="S33"][data-harness-scenario="bow"]')
  await expect(host.locator('[data-mx-ui="hotbar-feedback"]:visible')).toHaveText('16')
  await openHarness(page, { screen: 'S33', scenario: 'shieldDisabled', lang: 'ja' })
  const shield = page.locator('[data-harness-host="S33"][data-harness-scenario="shieldDisabled"] [data-mx-ui="hotbar-feedback"]:visible')
  await expect(shield).toHaveText('4')
  await expect(shield).toHaveCSS('height', /px$/)
  await openHarness(page, { screen: 'S33', scenario: 'hungerNoSprint', lang: 'ja' })
  await expect(page.locator('[data-harness-host="S33"][data-harness-scenario="hungerNoSprint"] [data-mx-ui="shank-row"]')).toHaveCSS('outline-style', 'solid')
})
