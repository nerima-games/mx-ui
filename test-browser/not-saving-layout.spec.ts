import { expect, test, type Page } from '@playwright/test'
import { buildHarnessUrl } from './harness'

const BADGE = '[data-mx-ui="not-saving-badge"]'
const OTHER_HUD = ['death-marker', 'notification-view', 'goal-tracker', 'sunset-warning', 'time-cue', 'experience', 'hotbar']

const boxes = (page: Page, selector: string) => page.evaluate((query) => [...document.querySelectorAll(query)]
  .map((element) => element.getBoundingClientRect())
  .filter((rect) => rect.width > 0 && rect.height > 0)
  .map(({ left, top, right, bottom }) => ({ left, top, right, bottom })), selector)

const open = async (page: Page, width: number, height: number, lang: 'ja' | 'en') => {
  await page.setViewportSize({ width, height })
  await page.goto(buildHarnessUrl({ screen: 'd2', scenario: 'not-saving-crowded', lang }))
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-harness-ready'))
}

for (const [width, height] of [[1280, 720], [932, 430], [844, 390], [667, 375]] as const) {
  for (const lang of ['ja', 'en'] as const) {
    test(`the badge covers no other HUD at ${width}x${height} in ${lang}`, async ({ page }) => {
      await open(page, width, height, lang)
      const [badge] = await boxes(page, BADGE)
      const [marker] = await boxes(page, '[data-mx-ui="death-marker"]')
      if (!badge || !marker) {
        throw new Error('the badge and the death marker must both be drawn')
      }
      const drawn = await Promise.all(OTHER_HUD.map(async (name) => ({ name, others: await boxes(page, `[data-mx-ui="${name}"]`) })))
      // The vitals container spans the screen, so only what it draws counts.
      drawn.push({ name: 'vitals', others: await boxes(page, '[data-mx-ui="vitals"] *:not(:has(*))') })
      for (const { name, others } of drawn) {
        expect(others.length, name).toBeGreaterThan(0)
        for (const other of others) {
          const overlaps = badge.left < other.right && other.left < badge.right && badge.top < other.bottom && other.top < badge.bottom
          expect(overlaps, `${name} ${JSON.stringify(other)} badge ${JSON.stringify(badge)}`).toBe(false)
        }
      }
      if (width === 1280) {
        expect(badge.top).toBe(24)
        expect(badge.right).toBe(width - 364)
      } else {
        expect(badge.top).toBeGreaterThanOrEqual(marker.bottom)
      }
    })
  }
}

test('the badge keeps its place on a narrow screen without a death marker', async ({ page }) => {
  await open(page, 667, 375, 'ja')
  await page.locator('[data-mx-ui="death-marker"]').evaluateAll((markers) => markers.forEach((marker) => marker.setAttribute('hidden', '')))
  const [badge] = await boxes(page, BADGE)
  expect(badge?.top).toBe(24)
})
