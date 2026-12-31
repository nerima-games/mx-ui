import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { openHarness } from './harness'

const slotModule = `/@fs${fileURLToPath(new URL('../src/application/slot-element.ts', import.meta.url))}`
const viewModule = `/@fs${fileURLToPath(new URL('../src/domain/hud-view-model.ts', import.meta.url))}`

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  for (const theme of ['light', 'dark'] as const) {
    for (const state of ['active', 'stored', 'fallback'] as const) {
      test(`enchantment tooltip ${viewport.width} ${theme} ${state}`, async ({ page }, testInfo) => {
        await page.setViewportSize(viewport)
        await page.emulateMedia({ colorScheme: theme })
        await openHarness(page, { screen: 'inventory', scenario: 'default', layout: 'single' })
        await page.evaluate(async ({ slotPath, viewPath, stateName }) => {
          const { createSlotElement, setSlotButtonView, setSlotKeyboardFocus, updateSlotElement } = await import(slotPath)
          const { slotView } = await import(viewPath)
          const inventory = document.querySelector('[data-harness-host="inventory"] [data-region="hotbar"] [data-mx-ui="slot"]')
          if (inventory === null) {
            throw new Error('Expected inventory hotbar')
          }
          const slot = createSlotElement(document, 0)
          const snapshot = {
            itemId: 'iron_sword', count: 1,
            enchantments: stateName === 'stored' ? {} : { sharpness: 5, 'minecraft:sharpness': stateName === 'fallback' ? 0 : 5 },
            storedEnchantments: stateName === 'stored' ? { 'minecraft:mending': 1 } : {},
          }
          updateSlotElement(slot, slotView(snapshot, 0, 0))
          setSlotButtonView(slot, { disabled: false, focused: false, label: 'Iron sword', tabStop: true })
          slot.root.setAttribute('data-visual-enchantment-slot', '')
          slot.root.addEventListener('focus', () => setSlotKeyboardFocus(slot, true))
          slot.root.addEventListener('blur', () => setSlotKeyboardFocus(slot, false))
          inventory.replaceWith(slot.root)
        }, { slotPath: slotModule, viewPath: viewModule, stateName: state })
        const slot = page.locator('[data-visual-enchantment-slot]')
        await slot.focus()
        const tooltip = slot.locator('[data-mx-ui="slot-tooltip"]')
        await expect(tooltip).toBeVisible()
        await expect(tooltip).toContainText(state === 'stored' ? 'mending 1' : 'sharpness 5')
        await page.screenshot({ path: testInfo.outputPath(`ui1-enchantment-${viewport.width}-${theme}-${state}.png`) })
        const bounds = await tooltip.boundingBox()
        expect(bounds).not.toBeNull()
        if (bounds === null) {
          throw new Error('Expected tooltip bounds')
        }
        expect(bounds.x).toBeGreaterThanOrEqual(0)
        expect(bounds.y).toBeGreaterThanOrEqual(0)
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width)
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height)
      })
    }
  }
}
