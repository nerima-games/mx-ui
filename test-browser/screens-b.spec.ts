import { expect, test } from '@playwright/test'
import { LANE_B_SCENARIOS } from '../apps/browser-harness/scenarios/lane-b'

const host = (screen: string) => `[data-harness-stage] [data-harness-host="${screen}"][data-harness-scenario="default"]`

for (const width of [320, 390]) {
  for (const scenario of LANE_B_SCENARIOS) {
    test(`${scenario.screen}/${scenario.id} stays inside a ${width}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`/?screen=${scenario.screen}&scenario=${scenario.id}&panel=0&w=${width}&h=844&safe=44`)
      const root = page.locator(host(scenario.screen)).locator(`[data-screen="${scenario.screen}"]`)
      await expect(root).toBeVisible()
      const geometry = await root.evaluate((element) => {
        const controls = [...element.querySelectorAll<HTMLElement>('button, [role="tab"]')]
          .filter((control) => control.getClientRects().length > 0)
          .map((control) => ({ name: control.getAttribute('data-testid') ?? control.tagName, width: control.getBoundingClientRect().width, height: control.getBoundingClientRect().height }))
        const box = element.getBoundingClientRect()
        return { scrollWidth: element.scrollWidth, clientWidth: element.clientWidth, right: box.right, controls }
      })
      expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth)
      expect(geometry.right).toBeLessThanOrEqual(width)
      for (const control of geometry.controls) {
        expect(control.width, control.name).toBeGreaterThanOrEqual(44)
        expect(control.height, control.name).toBeGreaterThanOrEqual(44)
      }
    })
  }
}

test('the first-controls checklist counts the tried actions in Japanese', async ({ page }) => {
  await page.goto('/S05/default?lang=ja')
  const screen = page.locator(host('S05'))
  await expect(screen.getByTestId('count-S05')).toHaveText('2 / 5')
  await expect(screen.getByTestId('row-S05-look')).toHaveAttribute('aria-checked', 'true')
  await expect(screen.getByTestId('row-S05-mine')).toHaveAttribute('aria-checked', 'false')
  await expect(screen).toContainText('試した操作にはチェックが付きます')
})

test('how to play switches pages and keeps the key cards on the basics page', async ({ page }) => {
  await page.goto('/S16/default?lang=ja')
  const screen = page.locator(host('S16'))
  await expect(screen.locator('kbd')).toHaveCount(13)
  await screen.getByTestId('tab-S16-survive').click()
  await expect(screen.getByTestId('tab-S16-survive')).toHaveAttribute('aria-selected', 'true')
  await expect(screen).toContainText('日没 45 秒前に警告')
  await expect(screen.getByRole('tabpanel').locator('div').first()).toBeHidden()
  await screen.getByTestId('tab-S16-survive').press('ArrowRight')
  await expect(screen.getByTestId('tab-S16-craft')).toHaveAttribute('aria-selected', 'true')
})

test('the ending does not close on Escape and offers both exits', async ({ page }) => {
  await page.goto('/S26/default?lang=ja')
  const screen = page.locator(host('S26'))
  await expect(screen.getByRole('heading', { name: '竜を倒しました' })).toBeVisible()
  await expect(screen.getByTestId('stats-S26')).toContainText('プレイ時間 9:41:07')
  await page.keyboard.press('Escape')
  await expect(screen.getByRole('dialog')).toBeVisible()
  await expect(screen.getByTestId('btn-S26-return')).toBeFocused()
  await expect(screen.getByTestId('btn-S26-credits')).toBeVisible()
})
