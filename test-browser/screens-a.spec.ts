import { expect, test } from '@playwright/test'
import { LANE_A_SCENARIOS } from '../apps/browser-harness/scenarios/lane-a'

for (const width of [320, 390]) {
  for (const scenario of LANE_A_SCENARIOS.filter((entry) => /^S(?:01|02|03|04|13|15|25|30)$/.test(entry.screen))) {
    test(`${scenario.screen}/${scenario.id} stays inside a ${width}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`/?screen=${scenario.screen}&scenario=${scenario.id}&panel=0&w=${width}&h=844&safe=44`)
      const host = page.locator(`[data-harness-stage] [data-harness-host="${scenario.screen}"][data-harness-scenario="${scenario.id}"]`)
      const root = host.locator(`[data-screen="${scenario.screen}"]`)
      await expect(root).toBeVisible()
      if (scenario.screen === 'S02') { await root.locator('details').evaluate((element) => { element.setAttribute('open', '') }) }
      const geometry = await root.evaluate((element) => {
        const controls = [...element.querySelectorAll<HTMLElement>('button, input, select, summary, [role="button"], [role="switch"], [role="radio"]')]
          .filter((control) => control.getClientRects().length > 0)
          .map((control) => ({ name: control.getAttribute('data-testid') ?? control.tagName, width: control.getBoundingClientRect().width, height: control.getBoundingClientRect().height }))
        const box = element.getBoundingClientRect()
        return { scrollWidth: element.scrollWidth, clientWidth: element.clientWidth, top: box.top, bottom: box.bottom, controls }
      })
      expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth)
      expect(geometry.top).toBeGreaterThanOrEqual(44)
      expect(geometry.bottom).toBeLessThanOrEqual(800)
      for (const control of geometry.controls) {
        expect(control.width, control.name).toBeGreaterThanOrEqual(44)
        expect(control.height, control.name).toBeGreaterThanOrEqual(44)
      }
    })
  }
}

test('dimension travel states are available together in the gallery', async ({ page }) => {
  await page.goto('/?screen=S25&scenario=portalWait&layout=gallery')
  const gallery = page.locator('[data-harness-gallery]')
  await expect(gallery.locator('[data-screen="S25"]')).toHaveCount(4)
  await Promise.all(['portalWait', 'travelNether', 'travelEnd', 'travelOverworld'].map(async (state) => {
    await expect(gallery.locator(`[data-scenario-card="${state}"] [data-screen="S25"]`)).toBeVisible()
  }))
  await expect(gallery.locator('[data-scenario-card="travelNether"]')).toContainText('108 / 169 chunks')
  await page.goto('/S25/travelNether?lang=ja')
  const nether = page.locator('[data-harness-host="S25"][data-harness-scenario="travelNether"]')
  await expect(nether).toContainText('108 / 169 チャンク')
  await expect(nether.getByRole('progressbar')).toHaveAttribute('aria-label', /64/)
})

test('saving failure requires a separate confirmation to quit', async ({ page }) => {
  await page.goto('/S13/saveFails?lang=ja')
  const quit = page.locator('[data-harness-host="S13"][data-harness-scenario="saveFails"]')
  await expect(quit.getByRole('alert')).toContainText('ワールドを保存できませんでした')
  await quit.getByTestId('btn-S13-quit').click()
  const confirmation = quit.getByRole('alertdialog')
  await expect(confirmation).toBeVisible()
  await expect(confirmation.getByTestId('btn-S13-cancel')).toBeFocused()
  await confirmation.getByTestId('btn-S13-cancel').click()
  await expect(confirmation).toBeHidden()
})

test('multiplayer failure keeps the address and name for retry', async ({ page }) => {
  await page.goto('/S15/failed?lang=ja')
  const screen = page.locator('[data-harness-host="S15"][data-harness-scenario="failed"]')
  await expect(screen.getByRole('alert')).toContainText('接続できませんでした')
  await expect(screen.getByTestId('input-S15-address')).toHaveValue('example.invalid:25565')
  await expect(screen.getByTestId('input-S15-name')).toHaveValue('Alex')
  await expect(screen.getByTestId('input-S15-address')).toBeFocused()
})

test('title states and loading states are available in the gallery', async ({ page }) => {
  await page.goto('/?screen=S01&scenario=firstRun&layout=gallery')
  const titles = page.locator('[data-harness-gallery] [data-screen="S01"]')
  await expect(titles).toHaveCount(4)
  await expect(titles.locator('input')).toHaveCount(0)
  await page.goto('/?screen=S04&scenario=default&layout=gallery')
  const screens = page.locator('[data-harness-gallery] [data-screen="S04"]')
  await expect(screens).toHaveCount(4)
  await expect(page.locator('[data-scenario-card="ready"] [data-testid="btn-S04-start"]')).toBeVisible()
  await expect(page.locator('[data-scenario-card="default"] [data-testid="btn-S04-start"]')).toBeHidden()
})

test('startup errors expose recovery actions', async ({ page }) => {
  await page.goto('/S30/storage?lang=ja')
  const screen = page.locator('[data-harness-host="S30"][data-harness-scenario="storage"]')
  await expect(screen).toContainText('ワールドを保存できない状態です')
  await expect(screen.getByTestId('btn-S30-playWithoutSaving')).toBeVisible()
})

test('the other actions of a world open and run from the keyboard', async ({ page }) => {
  await page.goto('/S03/default?lang=ja')
  const row = page.locator('[data-harness-host="S03"][data-harness-scenario="default"] article').first()
  await expect(row.getByRole('button')).toHaveCount(2)
  await row.getByRole('button', { name: 'その他', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(row.getByRole('button', { name: 'ファイルに書き出す', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(row.getByRole('button')).toHaveCount(2)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(row.getByRole('button', { name: 'ファイルに書き出す', exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-harness-host="S03"][data-harness-scenario="default"]').getByRole('alertdialog')).toBeVisible()
})

test('canonical screen paths open the requested state', async ({ page }) => {
  await page.goto('/S02/default?lang=ja')
  await expect(page.locator('[data-harness-host="S02"][data-harness-scenario="default"]').getByTestId('input-S02-name')).toHaveValue('新しいワールド')
  await page.goto('/S03/default?lang=ja')
  await expect(page.locator('[data-harness-host="S03"][data-harness-scenario="default"]')).toContainText('ワールド一覧')
  await page.goto('/S03/showDelete?lang=ja')
  await expect(page.locator('[data-harness-host="S03"][data-harness-scenario="showDelete"]').getByRole('alertdialog')).toBeVisible()
  await page.goto('/S04/default?lang=ja')
  await expect(page.locator('[data-harness-host="S04"][data-harness-scenario="default"]')).toContainText('ワールドを準備')
  await page.goto('/S15/idle?lang=ja')
  await expect(page.locator('[data-harness-host="S15"][data-harness-scenario="idle"]')).toContainText('マルチプレイ')
})

test('creating a world exposes S04 timing within 500 ms', async ({ page }) => {
  await page.goto('/?screen=main-menu-flow&scenario=default')
  const host = page.locator('[data-harness-stage] [data-harness-host="main-menu-flow"]')
  await host.getByTestId('btn-S01-primary').click()
  const timing = await page.evaluate(async (modulePath) => {
    const { startUiQaObserver } = await import(modulePath)
    const { observer } = startUiQaObserver({
      root: document.querySelector<HTMLElement>('[data-harness-stage] [data-harness-host="main-menu-flow"]')!,
      clock: () => performance.now(),
      nextFrame: (callback: () => void) => requestAnimationFrame(callback),
    })
    const started = performance.now()
    document.querySelector<HTMLButtonElement>('[data-harness-stage] [data-testid="btn-S02-create"]')!.click()
    await new Promise<void>((resolve) => { requestAnimationFrame(() => { requestAnimationFrame(() => resolve()) }) })
    const entry = observer.read.lastScreenTimings().find((item: { screen: string }) => item.screen === 'S04')
    observer.dispose()
    return { started, entry }
  }, `/@fs/${process.cwd()}/src/application/ui-qa.ts`)
  expect(timing.entry).toBeDefined()
  expect(timing.entry.firstPaintMs - timing.started).toBeLessThan(500)
  expect(timing.entry.readyMs).not.toBeNull()
  await expect(host.locator('[data-screen="S04"]')).toBeVisible()
  await expect(host.locator('[data-screen="S04"] [role="progressbar"]')).toBeVisible()
})

test('create action stays visible with advanced options open at 720 px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/S02/default?panel=0&w=1280&h=720')
  const host = page.locator('[data-harness-stage] [data-harness-host="S02"]')
  await host.locator('summary').click()
  const box = await host.getByTestId('btn-S02-create').boundingBox()
  expect(box).not.toBeNull()
  expect(box!.y + box!.height).toBeLessThanOrEqual(720)
})
