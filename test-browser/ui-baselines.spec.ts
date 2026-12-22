import { expect, test, type Page } from '@playwright/test'
import { DEFAULT_SETTINGS } from '@nerima-games/mc-sim'
import { InputAction } from '@nerima-games/mc-kernel/domain/settings'
import { Result } from 'effect'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { onboardingViewModel } from '../src/domain/onboarding-view-model'
import { settingsViewModel, type SettingsViewModel } from '../src/domain/settings-view-model'
import { TEST_BINDABLE_ACTIONS, TEST_DEFAULT_BINDINGS } from '../test/fixtures/settings-input'
import { openHarness } from './harness'
import { UI_MESSAGES } from '../src/domain/ui-language'
import { SCREEN_STRINGS } from '../src/screens/strings'
import { SCENARIO_REGISTRY } from '../apps/browser-harness/scenario-registry'
import { parseHarnessUrl, serializeHarnessState } from '../apps/browser-harness/url-state'
import { parseHarnessStateJson, serializeHarnessStateJson } from '../apps/browser-harness/json-state'

const fontContains = (font: Buffer, code: number): boolean => {
  const count = font.readUInt16BE(4)
  let cmap = -1
  for (let i = 0; i < count; i += 1) {
    const entry = 12 + i * 16
    if (font.toString('ascii', entry, entry + 4) === 'cmap') { cmap = font.readUInt32BE(entry + 8) }
  }
  if (cmap < 0) { throw new Error('Missing cmap') }
  const subtables = font.readUInt16BE(cmap + 2)
  for (let i = 0; i < subtables; i += 1) {
    const offset = cmap + font.readUInt32BE(cmap + 4 + i * 8 + 4)
    if (font.readUInt16BE(offset) === 4 && code <= 0xffff) {
    const segments = font.readUInt16BE(offset + 6) / 2
    const ends = offset + 14
    const starts = ends + segments * 2 + 2
    const deltas = starts + segments * 2
    const ranges = deltas + segments * 2
    for (let j = 0; j < segments; j += 1) {
      if (code >= font.readUInt16BE(starts + j * 2) && code <= font.readUInt16BE(ends + j * 2)) {
      const range = font.readUInt16BE(ranges + j * 2)
      const glyph = range === 0 ? code : font.readUInt16BE(ranges + j * 2 + range + (code - font.readUInt16BE(starts + j * 2)) * 2)
      return glyph !== 0 && (glyph + font.readInt16BE(deltas + j * 2) + 0x10000) % 0x10000 !== 0
      }
    }
    }
  }
  return false
}

test('font stack covers specification strings and records missing glyphs', () => {
  const base = new URL('../assets/screen-fonts/', import.meta.url)
  const missing = JSON.parse(readFileSync(new URL('missing-glyphs.json', base), 'utf8')) as Record<string, string>
  const names = ['DotGothic16-subset.ttf', 'NotoSansJP-subset.ttf', 'JetBrainsMono.ttf']
  const fonts = names.map((name) => readFileSync(new URL(name, base)))
  const chars = [...new Set(Object.values(SCREEN_STRINGS).flatMap((entry) => [...entry.ja, ...entry.en]))].sort((a, b) => a.codePointAt(0)! - b.codePointAt(0)!)
  expect(chars.length).toBeGreaterThan(0)
  for (const [i, font] of fonts.entries()) {
    expect(chars.filter((char) => !fontContains(font, char.codePointAt(0)!)).join('')).toBe(missing[names[i]!])
  }
  expect(chars.filter((char) => !fonts.some((font) => fontContains(font, char.codePointAt(0)!)))).toEqual([])
})

test('screen font faces load in the browser', async ({ page }) => {
  await page.goto('/')
  await page.locator('link[href*="screen-fonts/fonts.css"]').waitFor({ state: 'attached' })
  const loaded = await page.evaluate(async () => Promise.all([
    document.fonts.load('16px DotGothic16', 'あ'),
    document.fonts.load('16px "Noto Sans JP"', 'あ'),
    document.fonts.load('16px "JetBrains Mono"', '▸'),
  ]))
  expect(loaded.map((faces) => faces.length)).toEqual([1, 1, 1])
})

test('foundation scenario renders shared components', async ({ page }) => {
  await page.goto('/?screen=foundation&scenario=components')
  const canvas = page.getByRole('main')
  await expect(canvas.getByTestId('panel-foundation')).toBeVisible()
  await expect(canvas.getByTestId('btn-foundation-play')).toBeVisible()
  await expect(canvas.getByTestId('panel-foundation')).toHaveCSS('border-top-color', 'rgb(10, 11, 14)')
  await expect(canvas.getByTestId('btn-foundation-play')).toHaveCSS('box-shadow', 'rgb(63, 138, 42) 0px -5px 0px 0px inset, rgb(155, 224, 122) 0px 2px 0px 0px inset')
  await expect(canvas.getByTestId('slot-hotbar-0')).toBeVisible()
  await expect(canvas.getByRole('switch', { name: 'Music' })).toHaveAttribute('aria-checked', 'true')
  await expect(canvas.getByRole('slider', { name: 'Volume' })).toHaveValue('50')
  await expect(canvas.getByRole('radiogroup', { name: 'Difficulty' })).toBeVisible()
  await expect(canvas.getByRole('progressbar', { name: 'Loading world' })).toHaveAttribute('aria-valuenow', '50')
  await expect(canvas.getByRole('tooltip')).toHaveText('Start playing')
  await expect(canvas.getByRole('alertdialog', { name: 'Leave world?' })).toBeVisible()
  await expect(canvas.getByTestId('toast-saved')).toHaveText('World saved')
  await expect(canvas.locator('[data-testid="panel-foundation"] > img')).toHaveJSProperty('naturalWidth', 16)
})

test('screen paths select the same scenario as query URLs', async ({ page }) => {
  await page.goto('/S07/default?lang=ja')
  await expect(page.locator('script[type="module"][src="/main.ts"]')).toBeAttached()
  await expect(page.getByRole('main').locator('[data-harness-host="S07"][data-harness-scenario="default"]')).toBeAttached()
  await page.goto('/?screen=S07&scenario=default&lang=ja')
  await expect(page.getByRole('main').locator('[data-harness-host="S07"][data-harness-scenario="default"]')).toBeAttached()
  await page.goto('/S01/default')
  await expect(page.getByRole('main').locator('[data-harness-host="main-menu"][data-harness-scenario="default"]')).toBeAttached()
})

test('screen foundation layout changes only below 960px', async ({ page }) => {
  await page.goto('/?screen=foundation&scenario=components')
  const panel = page.getByRole('main').getByTestId('panel-foundation')
  await expect(panel).toBeVisible()
  await panel.evaluate((element) => {
    const columns = document.createElement('div')
    columns.setAttribute('data-screen-columns', '')
    columns.append(document.createElement('div'), document.createElement('div'))
    element.append(columns)
  })
  const checkViewport = async (width: number, height: number): Promise<void> => {
    await page.setViewportSize({ width, height })
    const layout = await panel.evaluate((element) => {
      const columns = element.querySelector('[data-screen-columns]')
      if (columns === null) { throw new Error('missing columns') }
      const dialog = element.querySelector('[data-testid="dialog-confirm"]')
      if (dialog === null) { throw new Error('missing dialog') }
      const style = getComputedStyle(element)
      const dialogStyle = getComputedStyle(dialog)
      return {
        columns: getComputedStyle(columns).gridTemplateColumns.split(' ').length,
        margin: style.marginLeft,
        dialogMargin: dialogStyle.marginLeft,
        panelWidth: element.getBoundingClientRect().width,
        panelParentWidth: element.parentElement?.clientWidth,
        dialogWidth: dialog.getBoundingClientRect().width,
        dialogParentWidth: dialog.parentElement?.clientWidth,
      }
    })
    expect(layout.columns).toBe(width === 959 ? 1 : 2)
    expect(layout.margin).toBe(width === 959 ? '16px' : '0px')
    expect(layout.dialogMargin).toBe(width === 959 ? '16px' : '0px')
    if (width === 959) {
      expect(layout.panelWidth).toBe((layout.panelParentWidth ?? 0) - 32)
      expect(layout.dialogWidth).toBe((layout.dialogParentWidth ?? 0) - 32)
    }
  }
  await checkViewport(959, 599)
  await checkViewport(960, 599)
  await checkViewport(959, 600)
  await checkViewport(960, 600)
  await expect(panel.locator(':scope > img')).toHaveCSS('image-rendering', 'pixelated')
})

test('screen strings retain both dictionaries', () => {
  expect(Object.keys(SCREEN_STRINGS)).toHaveLength(733)
  expect(Object.values(SCREEN_STRINGS).every((entry) => entry.en.length > 0 && entry.ja.length > 0)).toBe(true)
  expect(UI_MESSAGES['hud.armor']).toEqual({ en: 'Armor', ja: '防具' })
  expect(SCREEN_STRINGS['hud.armor']).toEqual({ en: 'Armor {armor} / 20', ja: '防具 {armor} / 20' })
})

test('language survives URL and JSON state round trips', () => {
  for (const lang of ['en', 'ja'] as const) {
    const parsed = parseHarnessUrl(`?lang=${lang}`, SCENARIO_REGISTRY)
    expect(parsed.issues).toEqual([])
    expect(parsed.state.lang).toBe(lang)
    expect(parseHarnessUrl(serializeHarnessState(parsed.state), SCENARIO_REGISTRY).state.lang).toBe(lang)
    const restored = parseHarnessStateJson(serializeHarnessStateJson(parsed.state), SCENARIO_REGISTRY)
    if (!restored.ok) { throw new Error(restored.error.message) }
    expect(restored.state.lang).toBe(lang)
  }
})

const debugOverlayViewModule = `/@fs${fileURLToPath(
  new URL('../src/application/debug-overlay-view.ts', import.meta.url),
)}`
const achievementToastViewModule = `/@fs${fileURLToPath(
  new URL('../src/application/achievement-toast-view.ts', import.meta.url),
)}`
const pauseMenuViewModule = `/@fs${fileURLToPath(
  new URL('../src/application/pause-menu-view.ts', import.meta.url),
)}`
const pauseMenuViewModelModule = `/@fs${fileURLToPath(
  new URL('../src/domain/pause-menu-view-model.ts', import.meta.url),
)}`
const settingsViewModule = `/@fs${fileURLToPath(
  new URL('../src/application/settings-view.ts', import.meta.url),
)}`
const furnaceViewModule = `/@fs${fileURLToPath(
  new URL('../src/application/furnace-view.ts', import.meta.url),
)}`
const furnaceViewModelModule = `/@fs${fileURLToPath(
  new URL('../src/domain/furnace-view-model.ts', import.meta.url),
)}`
const effectModule = '/@id/effect'
const onboardingViewModule = `/@fs${fileURLToPath(
  new URL('../src/application/onboarding-view.ts', import.meta.url),
)}`

const warmViewModule = async (page: Page, modulePath: string): Promise<void> => {
  await page.goto('/')
  const response = await page.request.get(new URL(modulePath, page.url()).toString())
  expect(response.ok()).toBe(true)
}

const warmViewModules = async (page: Page, modulePaths: ReadonlyArray<string>): Promise<void> => {
  await page.goto('/')
  await Promise.all(
    modulePaths.map(async (modulePath) => {
      const response = await page.request.get(new URL(modulePath, page.url()).toString())
      expect(response.ok()).toBe(true)
    }),
  )
}

const mountBaselineFixture = async (
  page: Page,
  name: string,
  styles: Readonly<Record<string, string>>,
): Promise<void> => {
  await page.evaluate(({ fixtureName, fixtureStyles }) => {
    const stage = document.querySelector<HTMLElement>('[data-harness-stage]')
    if (stage === null) {
      throw new Error('Expected the browser harness stage')
    }

    // The fixed harness page paints above body siblings; reveal this fixture through the stage.
    stage.style.backgroundColor = 'transparent'

    const fixture = document.createElement('div')
    fixture.setAttribute('data-d-baseline', fixtureName)
    fixture.style.setProperty('box-sizing', 'border-box')
    for (const [property, value] of Object.entries(fixtureStyles)) {
      fixture.style.setProperty(property, value)
    }
    document.body.appendChild(fixture)
  }, { fixtureName: name, fixtureStyles: styles })
}

const isolateHarnessScreen = async (page: Page, name: 'main-menu' | 'inventory'): Promise<void> => {
  await page.evaluate((screenName) => {
    let foundTarget = false
    for (const host of document.querySelectorAll<HTMLElement>('[data-harness-host]')) {
      if (host.getAttribute('data-harness-host') === screenName) {
        host.removeAttribute('hidden')
        foundTarget = true
      } else {
        host.setAttribute('hidden', '')
      }
    }
    if (!foundTarget) {
      throw new Error(`Expected the ${screenName} harness fixture`)
    }
  }, name)
}

const settingsBaselineSnapshot = {
  ...DEFAULT_SETTINGS,
  difficulty: 'normal' as const,
  fovDegrees: 92,
  graphicsPreset: 'high' as const,
  graphicsQuality: 'high' as const,
  keyBindings: { ...DEFAULT_SETTINGS.keyBindings, moveForward: 'KeyW' },
  masterVolume: 0.8,
  mouseSensitivity: 1,
  reducedMotion: 'reduced' as const,
  sfxVolume: 1,
  uiScale: 1.25,
}
const settingsBaselineResult = settingsViewModel(
  settingsBaselineSnapshot,
  TEST_DEFAULT_BINDINGS,
  TEST_BINDABLE_ACTIONS,
)
if (!Result.isSuccess(settingsBaselineResult)) {
  throw new Error('Expected a valid settings baseline fixture')
}
const SETTINGS_BASELINE_MODEL: SettingsViewModel = settingsBaselineResult.success

const ONBOARDING_BASELINE_MODEL = onboardingViewModel({
  firstRun: true,
  quickControlsDismissed: false,
  quickControls: [
    { action: InputAction('openInventory'), keys: TEST_DEFAULT_BINDINGS.openInventory },
    { action: InputAction('jump'), keys: TEST_DEFAULT_BINDINGS.jump },
    { action: InputAction('openChat'), keys: TEST_DEFAULT_BINDINGS.openChat },
  ],
})

const mountDebugFixture = async (page: Page, populated: boolean): Promise<void> => {
  await warmViewModule(page, debugOverlayViewModule)
  await openHarness(page, { screen: 'crosshair' })
  const fixtureName = populated ? 'f3-public-snapshot' : 'f3-unavailable'
  await mountBaselineFixture(page, fixtureName, {
    'background-color': '#161b22',
    color: '#f0f3f6',
    'font-family': 'ui-monospace, monospace',
    'font-size': '16px',
    'line-height': '1.5',
    padding: '20px',
    position: 'fixed',
    left: '0',
    top: '0',
    width: '100vw',
    height: '100vh',
    'z-index': '10000',
  })
  await page.evaluate(
    async ({ modulePath, populatedFixture, baselineName }) => {
      const { createDebugOverlayView } = await import(modulePath)
      const host = document.querySelector<HTMLElement>(`[data-d-baseline="${baselineName}"]`)
      if (host === null) {
        throw new Error(`Expected the ${baselineName} baseline fixture`)
      }

      const view = createDebugOverlayView(document, host, { chunkBorders: true, hitboxes: true })
      view.update(
        populatedFixture
          ? {
              cameraPose: {
                position: { worldX: 12.5, worldY: 70, worldZ: -8.25 },
                yawRadians: 0.5,
                pitchRadians: -0.25,
                capturedAtSecs: 2.5,
              },
              dimension: 'overworld',
              worldTime: { ticks: 2400, dayLengthTicks: 24000 },
              frame: {
                elapsedSecs: 12.5,
                deltaSecs: 1 / 60,
                cameraPosition: { worldX: 12.5, worldY: 70, worldZ: -8.25 },
                dimension: 'overworld',
              },
              gpuTimingSupported: true,
              latestGpuTimeMs: 3.1,
              qualityPreset: 'high',
              chunk: undefined,
              biome: undefined,
              loadedChunkCount: undefined,
              faultCount: undefined,
            }
          : {
              cameraPose: undefined,
              dimension: undefined,
              worldTime: undefined,
              frame: undefined,
              gpuTimingSupported: undefined,
              latestGpuTimeMs: undefined,
              qualityPreset: undefined,
              chunk: undefined,
              biome: undefined,
              loadedChunkCount: undefined,
              faultCount: undefined,
            },
      )
      if (populatedFixture) {
        view.renderTarget({ name: 'Log', id: 'oak_log', details: ['axis: y'] })
        view.renderTelemetry({ version: 'v1', build: 'release', session: 'playing', world: 1, overlay: 'none', pointer: 'locked', input: 'keyboard', p99: 20, targetFps: 60, light: '15', difficulty: 'normal', chunks: '169/169', entities: '14', heap: '182 MB', renderer: 'WebGL2', display: '1280 × 720', save: '14:02', stages: [{ name: 'render:draw', milliseconds: 6.9, overBudget: false }, { name: 'render:chunk-mesh', milliseconds: 4.2, overBudget: true }] })
      }
      view.root.removeAttribute('hidden')
    },
    { baselineName: fixtureName, modulePath: debugOverlayViewModule, populatedFixture: populated },
  )
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}

const mountAchievementToastFixture = async (page: Page): Promise<void> => {
  await warmViewModule(page, achievementToastViewModule)
  await openHarness(page, { screen: 'crosshair' })
  await mountBaselineFixture(page, 'achievement-toast-unlocked', {
    'background-color': '#161b22',
    color: '#f0f3f6',
    'font-family': 'ui-monospace, monospace',
    'font-size': '16px',
    'line-height': '1.5',
    padding: '20px',
    width: '480px',
  })
  await page.evaluate(async (modulePath) => {
    const { createAchievementToastView } = await import(modulePath)
    const host = document.querySelector<HTMLElement>('[data-d-baseline="achievement-toast-unlocked"]')
    if (host === null) {
      throw new Error('Expected the achievement toast baseline fixture')
    }

    const view = createAchievementToastView(document, host)
    view.render({
      achievement: 'minecraft:story/mine_stone',
      icon: 'minecraft:wooden_pickaxe',
      player: 'player:baseline-test',
      tick: 7,
      title: 'Stone Age',
    })
  }, achievementToastViewModule)
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}

test.describe('D: exact debug overlay and achievement toast baselines', () => {
  test('F3 unavailable snapshot', async ({ page }) => {
    await mountDebugFixture(page, false)
    await expect(page.locator('[data-d-baseline="f3-unavailable"]')).toHaveScreenshot(
      'f3-unavailable.png',
      { maxDiffPixels: 0, threshold: 0 },
    )
  })

  test('F3 public snapshot', async ({ page }) => {
    await mountDebugFixture(page, true)
    await expect(page.locator('[data-d-baseline="f3-public-snapshot"]')).toHaveScreenshot(
      'f3-public-snapshot.png',
      { maxDiffPixels: 0, threshold: 0 },
    )
  })

  test('achievement toast unlocked', async ({ page }) => {
    await mountAchievementToastFixture(page)
    await expect(page.locator('[data-d-baseline="achievement-toast-unlocked"]')).toHaveScreenshot(
      'achievement-toast-unlocked.png',
      { maxDiffPixels: 0, threshold: 0 },
    )
  })
})

test.describe('exact screen baselines', () => {
  test('main menu', async ({ page }) => {
    await openHarness(page)
    await isolateHarnessScreen(page, 'main-menu')
    await expect(page.locator('[data-harness-host="main-menu"]')).toHaveScreenshot('main-menu.png', {
      maxDiffPixels: 0,
      threshold: 0,
    })
  })

  test('pause menu with settings open', async ({ page }) => {
    await warmViewModules(page, [pauseMenuViewModule, pauseMenuViewModelModule, settingsViewModule])
    await openHarness(page, { screen: 'crosshair' })
    await mountBaselineFixture(page, 'pause-settings', {
      'background-color': '#161b22',
      color: '#f0f3f6',
      'font-family': 'system-ui, sans-serif',
      'font-size': '16px',
      'line-height': '1.5',
      margin: '0 auto',
      padding: '24px',
      width: '840px',
    })
    await page.evaluate(
      async ({ pausePath, pauseModelPath, settingsPath, model }) => {
        const [{ createPauseMenuView }, { pauseMenuViewModel }, { createSettingsView }] = await Promise.all([
          import(pausePath) as Promise<typeof import('../src/application/pause-menu-view')>,
          import(pauseModelPath) as Promise<
            typeof import('../src/domain/pause-menu-view-model')
          >,
          import(settingsPath) as Promise<typeof import('../src/application/settings-view')>,
        ])
        const host = document.querySelector<HTMLElement>('[data-d-baseline="pause-settings"]')
        if (host === null) {
          throw new Error('Expected the pause settings baseline fixture')
        }

        const pause = createPauseMenuView(document, host)
        pause.render(pauseMenuViewModel(['pause', 'settings']))
        const settingsPanel = host.querySelector('[data-mx-ui="pause-settings-modal"]')
        if (!(settingsPanel instanceof HTMLElement)) {
          throw new Error('Expected the pause settings panel fixture')
        }
        const settings = createSettingsView(document, settingsPanel)
        settings.render(model)
      },
      {
        pauseModelPath: pauseMenuViewModelModule,
        pausePath: pauseMenuViewModule,
        settingsPath: settingsViewModule,
        model: SETTINGS_BASELINE_MODEL,
      },
    )
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    await expect(page.locator('[data-d-baseline="pause-settings"]')).toHaveScreenshot('pause-settings.png', {
      maxDiffPixels: 0,
      threshold: 0,
    })
  })

  test('inventory', async ({ page }) => {
    await openHarness(page)
    await isolateHarnessScreen(page, 'inventory')
    await expect(page.locator('[data-harness-host="inventory"]')).toHaveScreenshot('inventory.png', {
      maxDiffPixels: 0,
      threshold: 0,
    })
  })

  test('furnace station', async ({ page }) => {
    await warmViewModule(page, furnaceViewModule)
    await openHarness(page, { screen: 'crosshair' })
    await mountBaselineFixture(page, 'furnace-station', {
      'background-color': '#161b22',
      color: '#f0f3f6',
      'font-family': 'system-ui, sans-serif',
      'font-size': '16px',
      'line-height': '1.5',
      margin: '0 auto',
      padding: '24px',
      width: '640px',
    })
    await page.evaluate(
      async ({ modulePath, modelPath, effectPath }) => {
        const { createFurnaceView } = (await import(modulePath)) as typeof import('../src/application/furnace-view')
        const { furnaceViewModel } = (await import(modelPath)) as typeof import('../src/domain/furnace-view-model')
        const { Result: BrowserResult } = await import(effectPath) as typeof import('effect')
        const model = furnaceViewModel({
          burnProgress: 0.4,
          cookProgress: 0.65,
          fuel: { count: 4, itemId: 'minecraft:coal' },
          input: { count: 2, itemId: 'minecraft:iron_ore' },
          output: { count: 2, itemId: 'minecraft:iron_ingot' },
        }, {
          language: 'en',
          resolver: (itemType) => BrowserResult.succeed(itemType.replaceAll('_', ' ')),
        })
        const host = document.querySelector<HTMLElement>('[data-d-baseline="furnace-station"]')
        if (host === null) {
          throw new Error('Expected the furnace baseline fixture')
        }

        const heading = document.createElement('h1')
        heading.textContent = 'Furnace'
        host.appendChild(heading)
        const view = createFurnaceView(document, host)
        view.render(model, { focusedSlot: 'input', status: 'Smelting iron ore' })
      },
      { effectPath: effectModule, modelPath: furnaceViewModelModule, modulePath: furnaceViewModule },
    )
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    await expect(page.locator('[data-d-baseline="furnace-station"]')).toHaveScreenshot('furnace-station.png', {
      maxDiffPixels: 0,
      threshold: 0,
    })
  })

  test('onboarding', async ({ page }) => {
    await warmViewModule(page, onboardingViewModule)
    await openHarness(page, { screen: 'crosshair' })
    await mountBaselineFixture(page, 'onboarding', {
      'background-color': '#161b22',
      color: '#f0f3f6',
      'font-family': 'system-ui, sans-serif',
      'font-size': '16px',
      'line-height': '1.5',
      margin: '0 auto',
      padding: '24px',
      width: '640px',
    })
    await page.evaluate(
      async ({ modulePath, model }) => {
        const { createOnboardingView } = (await import(modulePath)) as typeof import('../src/application/onboarding-view')
        const host = document.querySelector<HTMLElement>('[data-d-baseline="onboarding"]')
        if (host === null) {
          throw new Error('Expected the onboarding baseline fixture')
        }

        const view = createOnboardingView(document, host, { onIntent: () => undefined })
        view.render(model)
      },
      { modulePath: onboardingViewModule, model: ONBOARDING_BASELINE_MODEL },
    )
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    await expect(page.locator('[data-d-baseline="onboarding"]')).toHaveScreenshot('onboarding.png', {
      maxDiffPixels: 0,
      threshold: 0,
    })
  })
})
