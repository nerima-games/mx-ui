import { expect, test } from '@playwright/test'
import { openHarness } from './harness'



for (const [screenId, surface] of [
  ['S08', 'inventory'],
  ['S10', 'furnace'],
  ['S21', 'enchanting-table'],
  ['S22', 'anvil'],
  ['S23', 'brewing'],
  ['S24', 'trade'],
  ['S27', 'creative-inventory-screen'],
] as const) {
  test(`${screenId} exposes its default screen`, async ({ page }) => {
    await openHarness(page, { screen: screenId, scenario: 'default' })
    const host = page.locator(`[data-harness-host="${screenId}"]`)
    const screen = host.locator(`[data-screen="${screenId}"]`)
    await expect(host.locator(`[data-mx-ui="${surface}"]`)).toBeVisible()
    await expect(screen).toHaveAttribute('data-screen', screenId)
    await expect(screen).toHaveAttribute('data-screen-state', 'default')
  })
}



for (const screenId of ['S10', 'S21', 'S22', 'S23', 'S24'] as const) {
  test(`${screenId} includes player inventory and hotbar`, async ({ page }) => {
    await openHarness(page, { screen: screenId, scenario: 'default' })
    const screen = page.locator(`[data-harness-host="${screenId}"] [data-screen="${screenId}"]`)
    await expect(screen.locator('[data-region="main"] [data-mx-ui="slot"]')).toHaveCount(27)
    await expect(screen.locator('[data-region="hotbar"] [data-mx-ui="slot"]')).toHaveCount(9)
  })
}

test('S10 shows fuel items and seconds instead of the old fuel percentage', async ({ page }) => {
  await openHarness(page, { screen: 'S10', scenario: 'default' })
  const screen = page.locator('[data-harness-host="S10"] [data-screen="S10"]')
  await expect(screen.locator('[data-mx-ui="furnace-fuel-meter"]')).toHaveAttribute('role', 'meter')
  await expect(screen.locator('[data-mx-ui="furnace-fuel-items"]')).toContainText('2.8')
  await expect(screen.locator('[data-mx-ui="furnace-time-remaining"]')).toContainText('4')
  await expect(screen.locator('[data-mx-ui="furnace-burn-progress"]')).toBeHidden()
})

test('S27 uses eight tabs and filters colored items', async ({ page }) => {
  await openHarness(page, { screen: 'S27', scenario: 'default' })
  const screen = page.locator('[data-harness-host="S27"] [data-mx-ui="creative-inventory-screen"]')
  const tabs = screen.locator('[data-mx-ui="creative-screen-tab"]')
  await expect(tabs).toHaveCount(8)
  await screen.locator('[data-creative-tab="colored"]').click()
  await expect(screen.locator('[data-creative-tab="colored"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(screen.locator('[data-item-id="red_dye"]')).toBeVisible()
  await expect(screen.locator('[data-item-id="stone"]')).toBeHidden()
  await screen.getByRole('button', { name: 'All', exact: true }).click()
  await expect(screen.locator('[data-creative-tab="all"]')).toHaveAttribute('aria-selected', 'true')
  await expect(screen.locator('[data-item-id="stone"]')).toBeVisible()
})

test('S09 shows the recipe book and a three by three crafting grid', async ({ page }) => {
  await openHarness(page, { screen: 'S09', scenario: 'default' })
  const screen = page.locator('[data-harness-scenario="default"] [data-mx-ui="crafting-table"]')
  await expect(screen.locator('[data-mx-ui="recipe-book"]')).toBeVisible()
  await expect(screen.locator('[data-region="crafting-grid"] [data-mx-ui="slot"]')).toHaveCount(9)
  await expect(screen.locator('[data-region="hotbar"] [data-mx-ui="slot"]')).toHaveCount(9)
})


for (const state of ['chest', 'ender', 'shulker'] as const) {
  test(`S17 ${state} displays the storage type and capacity`, async ({ page }) => {
    await openHarness(page, { screen: 'S17', scenario: state })
    const screen = page.locator(`[data-harness-scenario="${state}"] [data-mx-ui="storage-container"]`)
    await expect(screen).toHaveAttribute('data-screen-state', state)
    await expect(screen.locator('[data-region="chest"] [data-mx-ui="slot"]:visible')).toHaveCount(27)
    await expect(screen.locator('[data-mx-ui="storage-description"]')).not.toBeEmpty()
  })
}

test('large chest exposes all 54 slots', async ({ page }) => {
  await openHarness(page, { screen: 'chest-storage', scenario: 'large-chest' })
  const grid = page.locator('[data-harness-scenario="large-chest"] [data-region="chest"]')
  const slots = grid.locator('[data-mx-ui="slot"]')
  await expect(slots).toHaveCount(54)
  await expect(slots.nth(53)).toBeVisible()
  await expect(slots.nth(53)).toHaveAttribute('data-interaction-slot', '53')
})

for (const [state, count] of [
  ['hopper', 5],
  ['hopperPowered', 5],
  ['dispenser', 9],
  ['dispenserPowered', 9],
] as const) {
  test(`S31 ${state} shows its storage and signal state`, async ({ page }) => {
    await openHarness(page, { screen: 'S31', scenario: state })
    const screen = page.locator(`[data-harness-scenario="${state}"] [data-mx-ui="storage-machine"]`)
    await expect(screen).toHaveAttribute('data-screen-state', state)
    await expect(screen.locator('[data-region="chest"] [data-mx-ui="slot"]:visible')).toHaveCount(count)
    await expect(screen.locator('[data-mx-ui="machine-status"]')).not.toBeEmpty()
  })
}

