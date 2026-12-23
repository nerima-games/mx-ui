import { expect, test } from '@playwright/test'
import { LANE_D2_SCENARIOS } from '../apps/browser-harness/scenarios/lane-d2'
import { buildHarnessUrl } from './harness'

for (const scenario of LANE_D2_SCENARIOS) {
  test(`renders ${scenario.id}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(buildHarnessUrl({ screen: 'd2', scenario: scenario.id, lang: 'ja' }))
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-harness-ready'))
    const host = page.locator(`[data-harness-host="d2"][data-harness-scenario="${scenario.id}"]`)
    await expect(host).toBeVisible()
    await expect(host.locator(`[data-screen="${scenario.surface}"]`)).toBeVisible()
    if (scenario.id.startsWith('debug-')) {
      await expect(host.locator('[data-screen="S20"]')).toHaveAttribute('data-allow-internal-ids', 'true')
    }
    expect(errors).toEqual([])
  })
}

test('shows the Japanese save failure alert within ten seconds', async ({ page }) => {
  const started = Date.now()
  await page.goto(buildHarnessUrl({ screen: 'd2', scenario: 'save-failed', lang: 'ja' }))
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('自動保存に失敗しました', { timeout: 10000 })
  expect(Date.now() - started).toBeLessThanOrEqual(10000)
  await expect(alert.getByRole('button', { name: 'もう一度保存' })).toBeVisible()
})

test('gallery mounts all fourteen states', async ({ page }) => {
  expect(LANE_D2_SCENARIOS).toHaveLength(14)
  await page.goto(buildHarnessUrl({ screen: 'd2', layout: 'gallery', lang: 'ja' }))
  await expect(page.locator('html')).toHaveAttribute('data-harness-ready', '14')
  await expect(page.locator('[data-harness-host="d2"]')).toHaveCount(14)
})

test('omits export and last save history when unavailable', async ({ page }) => {
  await page.goto(buildHarnessUrl({ screen: 'd2', scenario: 'save-failed-no-history', lang: 'ja' }))
  const alert = page.getByRole('alert')
  await expect(alert).toHaveAttribute('data-screen-state', 'failed')
  await expect(alert.getByRole('button')).toHaveCount(1)
  await expect(alert.getByRole('button', { name: 'もう一度保存' })).toBeVisible()
  await expect(alert).not.toContainText('最後に保存できたのは')
  await expect(alert).toContainText('次の自動再試行まで')
})

test('three notifications fit inside a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(buildHarnessUrl({ screen: 'd2', scenario: 'notifications-default', lang: 'ja' }))
  const toasts = page.locator('[data-mx-ui="notification-view"] [role="status"]:visible')
  await expect(toasts).toHaveCount(3)
  const boundsList = await Promise.all((await toasts.all()).map(async (toast) => toast.boundingBox()))
  for (const bounds of boundsList) {
    expect(bounds).not.toBeNull()
    if (bounds) {
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(320)
      expect(bounds.y).toBeGreaterThanOrEqual(0)
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(568)
    }
  }
})
