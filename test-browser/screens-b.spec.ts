import { expect, test, type Page } from '@playwright/test'
import { LANE_B_SCENARIOS } from '../apps/browser-harness/scenarios/lane-b'

const host = (screen: string, scenario = 'default') => `[data-harness-stage] [data-harness-host="${screen}"][data-harness-scenario="${scenario}"]`
const intents = async (page: Page): Promise<ReadonlyArray<string | undefined>> => {
  const raw = (await page.getByTestId('diagnostics-intents').textContent()) ?? ''
  return [...raw.matchAll(/"action":\s*"(?<action>[A-Za-z]+)"/gu)].map((match) => match.groups?.['action'])
}

for (const width of [320, 390]) {
  for (const scenario of LANE_B_SCENARIOS) {
    test(`${scenario.screen}/${scenario.id} stays inside a ${width}px viewport`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`/?screen=${scenario.screen}&scenario=${scenario.id}&panel=0&w=${width}&h=844&safe=44`)
      const root = page.locator(host(scenario.screen, scenario.id)).locator(`[data-screen="${scenario.screen}"]`)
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
/** Where the painted ground lives when it is not the root itself. */
const GROUNDS: Readonly<Record<string, string>> = {
  'S18/blocked': '[data-testid="toast-S18"]',
  'S18/sleeping': '[data-testid="veil-S18"]',
  'S18/waiting': '[data-testid="veil-S18"]',
  'S19/disconnected': '[role="alertdialog"]',
  'S19/playerList': 'section',
  'S19/typing': '[data-testid="input-S19-chat"]',
  'S19/unstable': '[data-testid="unstable-S19"]',
}
const VIEWPORTS = [{ height: 568, width: 320 }, { height: 844, width: 390 }] as const

for (const viewport of VIEWPORTS) {
  for (const scenario of LANE_B_SCENARIOS) {
    test(`${scenario.screen}/${scenario.id} fits the safe rect and paints a solid ground at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(`/?screen=${scenario.screen}&scenario=${scenario.id}&panel=0&w=${viewport.width}&h=${viewport.height}&safe=${SAFE_INSET}`)
      const root = page.locator(host(scenario.screen, scenario.id)).locator(`[data-screen="${scenario.screen}"]`)
      await expect(root).toBeVisible()
      const ground = root.locator(GROUNDS[`${scenario.screen}/${scenario.id}`] ?? ':scope')
      const measured = await root.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return { bottom: box.bottom, left: box.left, right: box.right, top: box.top }
      })
      const alpha = await ground.evaluate((element) => getComputedStyle(element).backgroundColor)
      expect(measured.left).toBeGreaterThanOrEqual(SAFE_INSET)
      expect(measured.top).toBeGreaterThanOrEqual(SAFE_INSET)
      expect(measured.right).toBeLessThanOrEqual(viewport.width - SAFE_INSET)
      expect(measured.bottom).toBeLessThanOrEqual(viewport.height - SAFE_INSET)
      expect(alpha).not.toBe('rgba(0, 0, 0, 0)')
      expect(alpha).not.toBe('transparent')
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

test('the first-controls checklist sits 32px from the left and 104px from the top of the content box', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto('/?screen=S05&scenario=default&panel=0&w=1280&h=720&safe=0')
  const offsets = await page.locator(host('S05')).evaluate((element) => {
    const box = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    const panel = element.querySelector('[data-screen="S05"]')?.getBoundingClientRect()
    return { left: (panel?.left ?? 0) - box.left - Number.parseFloat(style.paddingLeft), top: (panel?.top ?? 0) - box.top - Number.parseFloat(style.paddingTop), width: panel?.width ?? 0 }
  })
  expect(offsets.left).toBe(32)
  expect(offsets.top).toBe(104)
  expect(offsets.width).toBeLessThanOrEqual(388)
})

test('the first-controls checklist outlines the unfinished rows only after three minutes', async ({ page }) => {
  await page.goto('/?screen=S05&scenario=overdue&lang=en')
  const screen = page.locator(host('S05', 'overdue'))
  const outlines = await screen.locator('[role="checkbox"]').evaluateAll((rows) => rows.map((row) => {
    const style = getComputedStyle(row)
    return `${row.getAttribute('aria-checked')}:${style.outlineStyle}:${style.outlineStyle === 'solid' ? style.outlineColor : ''}`
  }))
  const warn = 'false:solid:rgb(242, 169, 59)'
  expect(outlines).toEqual(['true:none:', 'true:none:', warn, warn, warn])
  await page.goto('/?screen=S05&scenario=complete&lang=en')
  await expect(page.locator(host('S05', 'complete')).locator('[role="checkbox"][aria-checked="true"]')).toHaveCount(5)
})

test('the paused screen resumes from any empty spot and from the heading, but not from other buttons', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto('/?screen=S07&scenario=multiplayer&panel=1&lang=en')
  const screen = page.locator(host('S07', 'multiplayer'))
  await expect(screen.getByTestId('btn-S07-resume')).toBeFocused()
  const box = await screen.locator('[data-screen="S07"]').boundingBox()
  await page.mouse.click((box?.x ?? 0) + 6, (box?.y ?? 0) + (box?.height ?? 0) / 2)
  const heading = await screen.getByRole('heading').boundingBox()
  await page.mouse.click((heading?.x ?? 0) + (heading?.width ?? 0) / 2, (heading?.y ?? 0) + (heading?.height ?? 0) / 2)
  await screen.getByTestId('btn-S07-settings').click()
  await screen.getByTestId('btn-S07-copyAddress').click()
  await screen.getByTestId('btn-S07-quit').click()
  expect(await intents(page)).toEqual(['resume', 'resume', 'settings', 'copyAddress', 'quit'])
})

test('the paused screen shows the multiplayer parts only in multiplayer and the refusal in orange', async ({ page }) => {
  await page.goto('/?screen=S07&scenario=default&panel=0&lang=ja')
  const single = page.locator(host('S07'))
  await expect(single.getByRole('heading')).toHaveText('一時停止中')
  await expect(single.getByTestId('btn-S07-copyAddress')).toBeHidden()
  await expect(single.getByTestId('relock-S07')).toBeHidden()
  await page.goto('/?screen=S07&scenario=multiplayer&panel=0&lang=ja')
  const together = page.locator(host('S07', 'multiplayer'))
  await expect(together.getByRole('heading')).toHaveText('メニュー')
  await expect(together.getByTestId('btn-S07-copyAddress')).toBeVisible()
  await expect(together).toContainText('マルチプレイ中は時間が止まりません')
  await page.goto('/?screen=S07&scenario=relockFailed&panel=0&lang=ja')
  const refused = page.locator(host('S07', 'relockFailed'))
  await expect(refused.getByRole('alert')).toContainText('カーソルを固定できませんでした')
  expect(await refused.getByRole('alert').evaluate((element) => getComputedStyle(element).color)).toBe('rgb(242, 169, 59)')
})

test('the paused screen opens at the top without scrolling at 320x568', async ({ page }) => {
  await page.setViewportSize({ height: 568, width: 320 })
  await page.goto('/?screen=S07&scenario=multiplayer&panel=0&w=320&h=568&safe=0&lang=en')
  const root = page.locator(host('S07', 'multiplayer')).locator('[data-screen="S07"]')
  await expect(page.locator(host('S07', 'multiplayer')).getByTestId('btn-S07-resume')).toBeFocused()
  expect(await root.evaluate((element) => element.scrollTop)).toBe(0)
})

test('the sleep screen darkens with the sleep time and keeps the wake button in reach', async ({ page }) => {
  const darkness = async (seconds: number): Promise<number> => {
    await page.goto(`/?screen=S18&scenario=sleeping&panel=0&time=${seconds}&lang=en`)
    const veil = page.locator(host('S18', 'sleeping')).getByTestId('veil-S18')
    return Number.parseFloat(await veil.evaluate((element) => getComputedStyle(element).opacity)) * 0.9
  }
  expect(await darkness(0)).toBeCloseTo(0.4, 1)
  expect(await darkness(5)).toBeCloseTo(0.9, 1)
  const screen = page.locator(host('S18', 'sleeping'))
  await expect(screen.getByTestId('btn-S18-wake')).toBeFocused()
  await expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
})

test('a bed that cannot be used raises an alert at the top centre and opens no dialog', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto('/?screen=S18&scenario=blocked&panel=0&w=1280&h=720&safe=0&lang=ja')
  const screen = page.locator(host('S18', 'blocked'))
  const alert = screen.getByRole('alert')
  await expect(alert).toContainText('近くに敵がいるため眠れません')
  expect(await alert.evaluate((element) => getComputedStyle(element).color)).toBe('rgb(242, 239, 230)')
  await expect(screen.getByRole('dialog')).toBeHidden()
  const box = await alert.boundingBox()
  expect((box?.x ?? 0) + (box?.width ?? 0) / 2).toBeCloseTo(640, -1)
  expect(box?.y ?? 0).toBeLessThan(120)
  await expect(screen.getByTestId('btn-S18-wake')).not.toBeFocused()
})

test('the waiting screen counts the sleepers and offers the wake button', async ({ page }) => {
  await page.goto('/?screen=S18&scenario=waiting&panel=0&lang=ja')
  const screen = page.locator(host('S18', 'waiting'))
  await expect(screen.getByTestId('count-S18')).toHaveText('1 / 3 人が眠っています')
  await expect(screen.getByTestId('awake-S18')).toContainText('Sam, Riley さんが起きています')
  const count = await screen.getByTestId('count-S18').boundingBox()
  const awake = await screen.getByTestId('awake-S18').boundingBox()
  expect(count!.y).toBeLessThan(awake!.y)
  await expect(screen.getByRole('progressbar')).toBeHidden()
  await expect(screen.getByTestId('btn-S18-wake')).toBeFocused()
})

test('pause actions and footer follow the screen layout', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto('/?screen=S07&scenario=multiplayer&panel=0&w=1280&h=720&safe=0&lang=en')
  const screen = page.locator(host('S07', 'multiplayer'))
  const resume = await screen.getByTestId('btn-S07-resume').boundingBox()
  const settings = await screen.getByTestId('btn-S07-settings').boundingBox()
  expect(resume!.y).toBeLessThan(settings!.y)
  expect(resume!.width).toBe(400)
})

test('pause footer sits near the bottom', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto('/?screen=S07&scenario=multiplayer&panel=0&w=1280&h=720&safe=0&lang=en')
  const screen = page.locator(host('S07', 'multiplayer'))
  const root = await screen.locator('[data-screen="S07"]').boundingBox()
  const legend = await screen.getByText('Esc', { exact: false }).last().boundingBox()
  expect(root!.y + root!.height - (legend!.y + legend!.height)).toBeLessThanOrEqual(32)
})

test('the pause surface covers the viewport after scrolling', async ({ page }) => {
  await page.setViewportSize({ height: 568, width: 320 })
  await page.goto('/?screen=S07&scenario=multiplayer&panel=1&w=320&h=568&safe=0&lang=en')
  await page.locator('[data-harness-page]').evaluate((element) => { element.setAttribute('data-panel-hidden', 'true') })
  await page.locator('[data-debug-panel]').evaluate((element) => { (element as HTMLElement).hidden = true })
  const root = page.locator(host('S07', 'multiplayer')).locator('[data-screen="S07"]')
  await page.mouse.move(4, 400)
  await page.mouse.wheel(0, 1000)
  await expect.poll(() => root.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.elementFromPoint(4, 564)?.getAttribute('data-testid'))).toBe('surface-S07')
  await page.mouse.click(4, 564)
  await expect.poll(() => intents(page)).toEqual(['resume'])
})

test('the ending after a single day uses the singular sentence', async ({ page }) => {
  await page.goto('/?screen=S26&scenario=singleDay&panel=0&lang=en')
  await expect(page.locator(host('S26', 'singleDay'))).toContainText('That was 1 day ago.')
})

test('the settings screen opens on the selected tab without scrolling at 320x568', async ({ page }) => {
  await page.setViewportSize({ height: 568, width: 320 })
  await page.goto('/?screen=S12&scenario=pause&panel=0&w=320&h=568&safe=0&lang=en')
  const screen = page.locator(host('S12', 'pause'))
  await expect(screen.getByTestId('btn-S12-tab-video')).toBeFocused()
  expect(await screen.locator('[data-screen="S12"]').evaluate((element) => element.scrollTop)).toBe(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('the settings screen lists the Game tab only from the pause menu', async ({ page }) => {
  await page.goto('/?screen=S12&scenario=pause&panel=0&lang=en')
  await expect(page.locator(host('S12', 'pause')).getByRole('tab')).toHaveCount(6)
  await page.goto('/?screen=S12&scenario=title&panel=0&lang=en')
  await expect(page.locator(host('S12', 'title')).getByRole('tab')).toHaveCount(5)
})

test('the settings screen switches tabs by arrow key and shows only that tab', async ({ page }) => {
  await page.goto('/?screen=S12&scenario=pause&panel=0&lang=en')
  const screen = page.locator(host('S12', 'pause'))
  await expect(screen.getByLabel('Field of view')).toBeVisible()
  await screen.getByTestId('btn-S12-tab-video').press('ArrowDown')
  await expect(screen.getByTestId('btn-S12-tab-audio')).toBeFocused()
  await expect(screen.getByTestId('btn-S12-tab-audio')).toHaveAttribute('aria-selected', 'true')
  await expect(screen.getByLabel('Field of view')).toBeHidden()
  await expect(screen.getByLabel('Master')).toBeVisible()
})

test('the settings screen marks the search match and hides the other rows', async ({ page }) => {
  await page.goto('/?screen=S12&scenario=pause&panel=0&lang=en')
  const screen = page.locator(host('S12', 'pause'))
  await screen.getByTestId('search-S12').fill('field')
  const hit = screen.locator('#S12-label-fov span').nth(1)
  await expect(hit).toHaveText('Field')
  expect(await hit.evaluate((element) => getComputedStyle(element).textDecorationLine)).toBe('underline')
  await expect(screen.getByLabel('Brightness')).toBeHidden()
  await screen.getByTestId('search-S12').fill('zzzz')
  await expect(screen.getByText('No results').locator('visible=true')).toHaveCount(1)
})

test('the settings screen shows a switch as a glyph, a word, and a border', async ({ page }) => {
  await page.goto('/?screen=S12&scenario=pause&panel=0&lang=en')
  const clouds = page.locator(host('S12', 'pause')).getByTestId('toggle-S12-clouds')
  await expect(clouds).toHaveText('● On')
  const border = await clouds.evaluate((element) => ({ color: getComputedStyle(element).borderTopColor, width: getComputedStyle(element).borderTopWidth }))
  expect(border.width).toBe('2px')
  expect(border.color).not.toBe('rgb(118, 118, 118)')
})

test('the settings screen hides toggled elements completely', async ({ page }) => {
  await page.goto('/?screen=S12&scenario=pause&panel=0&lang=en')
  const hidden = await page.locator(host('S12', 'pause')).locator('[hidden]').evaluateAll((elements) => elements.map((element) => getComputedStyle(element).display))
  expect(hidden.length).toBeGreaterThan(0)
  expect(new Set(hidden)).toEqual(new Set(['none']))
})

test('the settings screen reports a slider change', async ({ page }) => {
  await page.goto('/?screen=S12&scenario=pause&panel=1&lang=en')
  const slider = page.locator(host('S12', 'pause')).getByTestId('slider-S12-fov')
  await slider.focus()
  await slider.press('ArrowRight')
  await expect(page.getByTestId('diagnostics-intents')).toContainText('"change"')
})

const S19 = (scenario: string, query = '') => `/?screen=S19&scenario=${scenario}&panel=0&w=1280&h=720&safe=0&lang=en${query}`
/** The intent log only updates while the debug panel is on; hide it so it covers nothing. */
const openWithIntents = async (page: Page, scenario: string): Promise<void> => {
  await page.goto(S19(scenario).replace('panel=0', 'panel=1'))
  await page.locator('[data-harness-page]').evaluate((element) => { element.setAttribute('data-panel-hidden', 'true') })
  await page.locator('[data-debug-panel]').evaluate((element) => { (element as HTMLElement).hidden = true })
}

test('chat opens bottom left with a 44px white-framed input and lets the game receive clicks elsewhere', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto(S19('typing'))
  const screen = page.locator(host('S19', 'typing'))
  const input = screen.getByTestId('input-S19-chat')
  await expect(input).toBeFocused()
  const box = await input.boundingBox()
  expect(box!.height).toBe(44)
  expect(box!.y + box!.height).toBeGreaterThan(720 - 40)
  const panel = await screen.locator('[role="log"]').locator('xpath=..').boundingBox()
  expect(panel!.x).toBeLessThanOrEqual(16)
  expect(panel!.width).toBeLessThanOrEqual(520)
  expect(await input.evaluate((element) => getComputedStyle(element).borderTopColor)).toBe('rgb(242, 239, 230)')
  expect(await page.evaluate(() => document.elementFromPoint(640, 200)?.closest('[data-screen="S19"]') ?? null)).toBeNull()
})

test('chat sends on Enter, ignores Enter during IME composition and reports Escape without clearing the draft', async ({ page }) => {
  await openWithIntents(page, 'typing')
  const input = page.locator(host('S19', 'typing')).getByTestId('input-S19-chat')
  await input.fill('こんにちは')
  await input.evaluate((element) => { element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, isComposing: true, key: 'Enter' })) })
  expect(await intents(page)).toEqual([])
  await page.keyboard.press('Escape')
  await expect.poll(() => intents(page)).toEqual(['close'])
  await expect(input).toHaveValue('こんにちは')
  await page.keyboard.press('Enter')
  await expect.poll(() => intents(page)).toEqual(['close', 'send'])
  await expect(input).toHaveValue('')
})

test('a failed chat line offers a retry at a 44px target', async ({ page }) => {
  await openWithIntents(page, 'typing')
  const retry = page.locator(host('S19', 'typing')).getByTestId('btn-S19-retry-3')
  await expect(retry).toBeVisible()
  await expect(retry).toHaveText('Not sent · Retry')
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await retry.click()
  await expect.poll(() => intents(page)).toEqual(['retry'])
})

test('the player list sits top centre at most 480px wide and shows no per-player response time', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto(S19('playerList'))
  const screen = page.locator(host('S19', 'playerList'))
  const panel = screen.locator('section')
  await expect(panel).toContainText('Friends server · 3 / 8 players')
  const box = await panel.boundingBox()
  expect(box!.width).toBeLessThanOrEqual(480)
  expect(Math.abs(box!.x + box!.width / 2 - 640)).toBeLessThanOrEqual(1)
  expect(box!.y).toBeLessThanOrEqual(24)
  await expect(panel).not.toContainText(/\d\s*ms/u)
  await expect(panel.getByText('Lagging').locator('visible=true')).toHaveCount(0)
})

test('the unstable banner sits top centre in the warning colour and does not block the game', async ({ page }) => {
  await page.setViewportSize({ height: 720, width: 1280 })
  await page.goto(S19('unstable'))
  const banner = page.locator(host('S19', 'unstable')).getByTestId('unstable-S19')
  await expect(banner).toHaveText('Unstable connection (620 ms). Movement may lag.')
  expect(await banner.evaluate((element) => getComputedStyle(element).borderTopColor)).toBe('rgb(242, 169, 59)')
  const box = await banner.boundingBox()
  expect(Math.abs(box!.x + box!.width / 2 - 640)).toBeLessThanOrEqual(1)
  expect(box!.y).toBeLessThanOrEqual(24)
  expect(await page.evaluate(() => document.elementFromPoint(640, 360)?.closest('[data-screen="S19"]') ?? null)).toBeNull()
})

test('the disconnect dialog holds focus, stays open on Escape and offers both exits at 320x568 without scrolling', async ({ page }) => {
  await page.setViewportSize({ height: 568, width: 320 })
  await page.goto('/?screen=S19&scenario=disconnected&panel=1&w=320&h=568&safe=44&lang=ja')
  await page.locator('[data-harness-page]').evaluate((element) => { element.setAttribute('data-panel-hidden', 'true') })
  await page.locator('[data-debug-panel]').evaluate((element) => { (element as HTMLElement).hidden = true })
  const screen = page.locator(host('S19', 'disconnected'))
  const dialog = screen.getByRole('alertdialog')
  await expect(dialog).toContainText('自動で再接続しています… 2 回目 / 5 回')
  await expect(screen.getByTestId('btn-S19-reconnect')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  const root = screen.locator('[data-screen="S19"]')
  expect(await root.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true)
  await screen.getByTestId('btn-S19-title').click()
  await expect.poll(() => intents(page)).toEqual(['quitToTitle'])
  expect(await page.evaluate(() => document.elementFromPoint(160, 284)?.closest('[role="alertdialog"]') !== null)).toBe(true)
})
