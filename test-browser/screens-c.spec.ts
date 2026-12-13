import { expect, type Page, test } from '@playwright/test'
import { openHarness } from './harness'
import { fileURLToPath } from 'node:url'

for (const [screen, scenario] of [['S10', 'default'], ['S17', 'chest'], ['S31', 'hopper'], ['S31', 'dispenser']] as const) {
  test(`${screen}/${scenario} has one close button`, async ({ page }) => {
    await openHarness(page, { screen, scenario })
    const root = page.locator(`[data-harness-host="${screen}"][data-harness-scenario="${scenario}"] [data-screen="${screen}"]`)
    await expect(root.locator('[data-mx-ui="work-close"], [data-mx-ui="chest-storage-close"], [data-mx-ui="furnace-close"]')).toHaveCount(1)
  })
}

for (const [screen, title, close] of [
  ['S21', 'Enchanting Table', 'Close Esc'], ['S22', 'Anvil', 'Close Esc'],
  ['S23', 'Brewing Stand', 'Close Esc'], ['S24', 'Farmer (Apprentice · 2 / 5)', 'Close Esc'],
] as const) {
  test(`${screen} names its dialog and has one close control`, async ({ page }) => {
    await openHarness(page, { screen, scenario: 'default' })
    const root = page.locator(`[data-harness-host="${screen}"] [data-screen="${screen}"]`)
    await expect(root).toHaveAccessibleName(title)
    await expect(root.locator('[data-mx-ui="work-close"], [data-mx-ui="enchanting-close"], [data-mx-ui="anvil-close"], [data-brewing-operation="close"], [data-mx-ui="trade-close"]')).toHaveCount(1)
    await expect(root.getByRole('button', { name: close, exact: true })).toHaveCount(1)
  })
}

for (const [screen, selector, size] of [
  ['S21', '[data-enchanting-slot="item"]', 64], ['S22', '[data-anvil-slot="primary-input"]', 64],
  ['S23', '[data-mx-ui="brewing-screen-slot"]', 56], ['S24', '[data-mx-ui="trade-screen-input"]', 64],
  ['S24', '[data-mx-ui="trade-screen-output"]', 76], ['S22', '[data-anvil-slot="output"]', 76],
] as const) {
  test(`${screen} renders the specified ${String(size)}px slot`, async ({ page }) => {
    await openHarness(page, { screen, scenario: 'default' })
    const box = await page.locator(`[data-harness-host="${screen}"] ${selector}`).first().boundingBox()
    expect(box?.width).toBe(size)
    expect(box?.height).toBe(size)
  })
}

test('S24 places a 400px offer list to the left of the selected trade', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 900 })
  await openHarness(page, { screen: 'S24', scenario: 'default' })
  const root = page.locator('[data-harness-host="S24"] [data-screen="S24"]')
  const list = await root.locator('[data-mx-ui="trade-screen-offers"]').boundingBox()
  const detail = await root.locator('[data-mx-ui="trade-screen-detail"]').boundingBox()
  expect(list?.width).toBe(400)
  expect(list).not.toBeNull()
  expect(detail).not.toBeNull()
  if (list && detail) {
    expect(list.x + list.width).toBeLessThanOrEqual(detail.x)
  }
})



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
  await expect(screen.locator('[data-creative-tab="colored"]')).toHaveAttribute('aria-selected', 'true')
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

test('S08 work-screen styles do not change the existing inventory surface', async ({ page }) => {
  await openHarness(page, { screen: 'S08', scenario: 'default' })
  const widths = await page.evaluate(() => {
    const surfaces = ['S08', 'unrelated'].map((screen) => {
      const root = document.createElement('div')
      root.setAttribute('data-screen', screen)
      const button = document.createElement('button')
      root.append(button)
      document.body.append(root)
      return { button, root }
    })
    const result = surfaces.map(({ button }) => getComputedStyle(button).minWidth)
    for (const { root } of surfaces) {
      root.remove()
    }
    return result
  })
  expect(widths[0]).toBe(widths[1])
})

const navigationModule = `/@fs${fileURLToPath(new URL('../src/application/inventory-navigation.ts', import.meta.url))}`

const installNavigation = async (page: Page, screen: 'S08' | 'S31'): Promise<void> => {
  await page.evaluate(async ({ path, screenId }) => {
    const navigation = await import(path)
    const root = document.querySelector(`[data-harness-host="${screenId}"] [data-screen="${screenId}"]`)
    if (root === null) {
      throw new Error('Expected the work screen')
    }
    document.addEventListener('keydown', (event) => {
      const directions = { ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up' } as const
      if (!(event.key in directions)) {
        return
      }
      const direction = Reflect.get(directions, event.key)
      const target = navigation.focusTargetForElement(event.target)
      if (target && navigation.moveFocusTarget(root, target, direction)) {
        event.preventDefault()
      }
    })
  }, { path: navigationModule, screenId: screen })
}

for (const [width, columns] of [[320, 6], [1000, 9]] as const) {
  test(`S08 arrow navigation follows ${String(columns)} visible columns at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await openHarness(page, { screen: 'S08', scenario: 'default' })
    await installNavigation(page, 'S08')
    const slots = page.locator('[data-harness-host="S08"] [data-region="main"] [data-mx-ui="slot"]')
    await expect(slots).toHaveCount(27)
    await slots.nth(0).focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowUp')
    await expect(slots.nth(0)).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(slots.nth(1)).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(slots.nth(columns + 1)).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(slots.nth(columns)).toBeFocused()
    await page.keyboard.press('ArrowUp')
    await expect(slots.nth(0)).toBeFocused()
    await slots.nth(columns - 1).focus()
    await page.keyboard.press('ArrowRight')
    await expect(slots.nth(columns - 1)).toBeFocused()
    await slots.nth(26).focus()
    await page.keyboard.press('ArrowDown')
    await expect(slots.nth(26)).toBeFocused()
  })
}

test('S31 dispenser arrow navigation follows its three columns and stops at the edges', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await openHarness(page, { screen: 'S31', scenario: 'dispenser' })
  await installNavigation(page, 'S31')
  const slots = page.locator('[data-harness-host="S31"] [data-region="chest"] [data-mx-ui="slot"]:visible')
  await expect(slots).toHaveCount(9)
  await slots.nth(0).focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowUp')
  await expect(slots.nth(0)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(slots.nth(1)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(slots.nth(4)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(slots.nth(3)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(slots.nth(0)).toBeFocused()
  await slots.nth(2).focus()
  await page.keyboard.press('ArrowRight')
  await expect(slots.nth(2)).toBeFocused()
  await slots.nth(8).focus()
  await page.keyboard.press('ArrowDown')
  await expect(slots.nth(8)).toBeFocused()
})

for (const [screenId, state, selector, size] of [
  ['S08', 'default', '[data-mx-ui="crafting-output"]', 60],
  ['S09', 'default', '[data-region="crafting-grid"] [data-mx-ui="slot"]', 64],
  ['S09', 'default', '[data-mx-ui="crafting-output"]', 84],
  ['S31', 'hopper', '[data-region="chest"] [data-mx-ui="slot"]', 56],
] as const) {
  test(`${screenId}/${state} renders ${String(size)}px slots`, async ({ page }) => {
    await openHarness(page, { screen: screenId, scenario: state })
    const slot = page.locator(`[data-harness-host="${screenId}"] [data-screen="${screenId}"] ${selector}`).first()
    const bounds = await slot.boundingBox()
    expect(bounds).not.toBeNull()
    expect(bounds?.width).toBe(size)
    expect(bounds?.height).toBe(size)
  })
}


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

for (const width of [320, 390, 500, 640, 641]) {
  const states = [
    ['S08', 'default'], ['S09', 'default'], ['S10', 'default'], ['S17', 'chest'], ['S17', 'ender'],
    ['S21', 'default'], ['S22', 'default'], ['S23', 'default'], ['S24', 'default'],
    ['S17', 'shulker'], ['S27', 'default'], ['S31', 'hopper'], ['S31', 'hopperPowered'],
    ['S31', 'dispenser'], ['S31', 'dispenserPowered'],
  ] as const
  for (const [screenId, state] of states.filter(([id]) => width <= 390 || id === 'S27')) {
    test(`${screenId}/${state} stays inside a ${String(width)}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 568 })
      await openHarness(page, { screen: screenId, scenario: state })
      const host = page.locator(`[data-harness-host="${screenId}"][data-harness-scenario="${state}"]`)
      await host.evaluate((element) => {
        element.style.setProperty('--mx-ui-safe-area-top', '44px')
        element.style.setProperty('--mx-ui-safe-area-bottom', '44px')
      })
      const root = host.locator(`[data-screen="${screenId}"]`)
      await expect(root).toHaveAccessibleName(/\S/)
      expect(await root.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(await root.evaluate((element) => element.clientWidth))
      if (screenId === 'S27') {
        await Promise.all(['creative-items', 'creative-hotbar'].map(async (marker) => {
          const grid = root.locator(`[data-mx-ui="${marker}"]`)
          expect(await grid.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(await grid.evaluate((element) => element.clientWidth))
        }))
      }
      const bounds = await root.boundingBox()
      expect(bounds).not.toBeNull()
      if (bounds !== null) {
        expect(bounds.x).toBeGreaterThanOrEqual(0)
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
        expect(bounds.y).toBeGreaterThanOrEqual(0)
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(568)
        expect(bounds.height).toBeLessThanOrEqual(480)
      }
      const buttons = root.locator('button:visible')
      await Promise.all((await buttons.all()).map(async (button) => {
        const size = await button.boundingBox()
        expect(size).not.toBeNull()
        if (size !== null) {
          expect(size.width).toBeGreaterThanOrEqual(44)
          expect(size.height).toBeGreaterThanOrEqual(44)
        }
      }))
    })
  }
}

