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

const SAFE_INSET = 44
const VIEWPORTS = [{ height: 568, width: 320 }, { height: 844, width: 390 }] as const

for (const viewport of VIEWPORTS) {
  for (const scenario of LANE_B_SCENARIOS) {
    test(`${scenario.screen}/${scenario.id} fits the safe rect and paints a solid ground at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(`/?screen=${scenario.screen}&scenario=${scenario.id}&panel=0&w=${viewport.width}&h=${viewport.height}&safe=${SAFE_INSET}`)
      const root = page.locator(host(scenario.screen)).locator(`[data-screen="${scenario.screen}"]`)
      await expect(root).toBeVisible()
      const measured = await root.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return { alpha: getComputedStyle(element).backgroundColor, bottom: box.bottom, left: box.left, right: box.right, top: box.top }
      })
      expect(measured.left).toBeGreaterThanOrEqual(SAFE_INSET)
      expect(measured.top).toBeGreaterThanOrEqual(SAFE_INSET)
      expect(measured.right).toBeLessThanOrEqual(viewport.width - SAFE_INSET)
      expect(measured.bottom).toBeLessThanOrEqual(viewport.height - SAFE_INSET)
      expect(measured.alpha).not.toBe('rgba(0, 0, 0, 0)')
      expect(measured.alpha).not.toBe('transparent')
    })
  }
}

test('the first-controls checklist keeps its rows 56px tall with a 24px box and the key at the right edge', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto('/S05/default?lang=en')
  const geometry = await page.locator(host('S05')).locator('[data-screen="S05"]').evaluate((root) => {
    const panel = root.getBoundingClientRect()
    return [...root.querySelectorAll<HTMLElement>('[role="checkbox"]')].map((row) => {
      const box = row.getBoundingClientRect()
      const mark = row.children[0]?.getBoundingClientRect()
      const keys = row.querySelector('kbd')?.getBoundingClientRect()
      const name = row.querySelector('strong')
      return { height: box.height, keysRight: keys?.right ?? 0, markWidth: mark?.width ?? 0, nameSize: getComputedStyle(name ?? row).fontSize, panelRight: panel.right }
    })
  })
  expect(geometry).toHaveLength(5)
  for (const row of geometry) {
    expect(row.height).toBeGreaterThanOrEqual(56)
    expect(row.markWidth).toBe(24)
    expect(row.nameSize).toBe('16px')
    expect(row.panelRight - row.keysRight).toBeLessThanOrEqual(24)
  }
})

test('how to play marks the selected tab and separates each key card label from its key', async ({ page }) => {
  await page.goto('/S16/default?lang=en')
  const screen = page.locator(host('S16'))
  const weights = await screen.locator('[role="tab"]').evaluateAll((tabs) => tabs.map((tab) => getComputedStyle(tab).fontWeight))
  expect(weights[0]).toBe('700')
  expect(new Set(weights.slice(1))).toEqual(new Set(['400']))
  const gaps = await screen.locator('kbd').evaluateAll((keys) => keys.map((key) => key.getBoundingClientRect().left - (key.previousElementSibling?.getBoundingClientRect().right ?? 0)))
  expect(gaps).toHaveLength(13)
  for (const gap of gaps) { expect(gap).toBeGreaterThanOrEqual(8) }
})

test('how to play keeps advancing through the tabs on repeated ArrowRight', async ({ page }) => {
  await page.goto('/S16/default?lang=en')
  const screen = page.locator(host('S16'))
  const advance = async (expected: string): Promise<void> => {
    await page.keyboard.press('ArrowRight')
    await expect(screen.getByTestId(`tab-S16-${expected}`)).toBeFocused()
    await expect(screen.getByTestId(`tab-S16-${expected}`)).toHaveAttribute('aria-selected', 'true')
  }
  await screen.getByTestId('tab-S16-basics').focus()
  await advance('survive')
  await advance('craft')
  await advance('animals')
})

for (const lang of ['en', 'ja']) {
  test(`the ending opens at the top without scrolling at 320x568 in ${lang}`, async ({ page }) => {
    await page.setViewportSize({ height: 568, width: 320 })
    await page.goto(`/?screen=S26&scenario=default&panel=0&w=320&h=568&safe=0&lang=${lang}`)
    const root = page.locator(host('S26')).locator('[data-screen="S26"]')
    await expect(page.locator(host('S26')).getByTestId('btn-S26-return')).toBeFocused()
    expect(await root.evaluate((element) => element.scrollTop)).toBe(0)
  })
}
