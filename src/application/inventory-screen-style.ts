import type { DomElement, DomElementFactory } from './dom-surface.js'
import { inheritUiLanguage, writeLocalizedTextUsing } from './ui-localization.js'
import type { InventoryWorkScreenId } from './inventory-work-screen-view.js'
import { SCREEN_STRINGS } from '../screens/strings.js'
import { Schema } from 'effect'
import { UiMessageTextSchema } from '../domain/ui-language.js'
import { textCell } from './dom-write.js'

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
type WorkScreenId = InventoryWorkScreenId | 'S08' | 'S09' | 'S17' | 'S27' | 'S31'

export const addWorkGuides = (factory: DomElementFactory, root: DomElement): void => {
  for (const key of ['work.inventory', 'work.hotbar', 'work.legend', 'work.legendTouch'] as const) {
    const line = factory.createElement('p')
    line.setAttribute('data-mx-ui', key)
    inheritUiLanguage(root, line)
    root.appendChild(line)
    writeLocalizedTextUsing(textCell(line), (language) => text(SCREEN_STRINGS[key][language]))
  }
}

export const addWorkClose = (factory: DomElementFactory, root: DomElement, onClose: (() => void) | undefined): void => {
  const button = factory.createElement('button')
  button.setAttribute('type', 'button')
  button.setAttribute('data-mx-ui', 'work-close')
  inheritUiLanguage(root, button)
  if (typeof onClose === 'undefined') {
    button.setAttribute('disabled', '')
  } else {
    button.addEventListener('click', onClose)
  }
  root.appendChild(button)
  writeLocalizedTextUsing(textCell(button), (language) => text(SCREEN_STRINGS['work.closeKey'][language].replace('{key}', 'Esc')))
}

const extraStyle = (screen: WorkScreenId): string => {
  if (screen === 'S08') {
    return '[data-screen="S08"][data-mx-work-screen] [data-mx-ui="crafting-output"] { width: 60px; height: 60px; }'
  }
  if (screen === 'S09') {
    return '[data-screen="S09"][data-mx-work-screen] [data-mx-ui="recipe-book-title"] { display: none; } [data-screen="S09"][data-mx-work-screen] [data-region="crafting-grid"] [data-mx-ui="slot"] { width: 64px; height: 64px; } [data-screen="S09"][data-mx-work-screen] [data-mx-ui="crafting-output"] { width: 84px; height: 84px; } [data-screen="S09"][data-mx-work-screen] [data-mx-ui="crafting-outcome"] { min-width: 84px; min-height: 84px; width: max-content; } [data-screen="S09"][data-mx-work-screen] [data-region="crafting-grid"] [data-mx-ui="region-grid"] { width: max-content; gap: 4px; } @media (max-width: 600px) { [data-screen="S09"][data-mx-work-screen] { grid-template-columns: minmax(0, 1fr) !important; } }'
  }
  if (screen === 'S31') {
    return '[data-screen="S31"][data-mx-work-screen][data-screen-state^="hopper"] [data-region="chest"] [data-mx-ui="slot"] { width: 56px; height: 56px; }'
  }
  return ''
}

const configureWorkRoot = (root: DomElement): void => {
  root.setAttribute('data-mx-work-screen', '')
  root.style.setProperty('box-sizing', 'border-box')
  root.style.setProperty('max-width', 'calc(100vw - var(--mx-ui-safe-area-left, 0px) - var(--mx-ui-safe-area-right, 0px))')
  root.style.setProperty('max-height', 'calc(100dvh - var(--mx-ui-safe-area-top, 0px) - var(--mx-ui-safe-area-bottom, 0px))')
  root.style.setProperty('overflow', 'auto')
}

export const addWorkScreenStyle = (factory: DomElementFactory, root: DomElement, screen: WorkScreenId): void => {
  const extra = extraStyle(screen)
  const selector = `[data-screen="${screen}"][data-mx-work-screen]`
  configureWorkRoot(root)
  const style = factory.createElement('style')
  style.textContent = `${selector} button { min-width: 44px !important; min-height: 44px !important; } ${selector} [data-region="main"] [data-mx-ui="region-grid"], ${selector} [data-region="hotbar"] [data-mx-ui="region-grid"] { min-width: 396px; } ${selector} [data-mx-ui="creative-items"] { grid-template-columns: repeat(12, minmax(44px, 1fr)) !important; } ${selector} [data-mx-ui="creative-hotbar"] { grid-template-columns: repeat(9, minmax(44px, 1fr)) !important; overflow-x: auto; } @media (max-width: 420px) { ${selector} [data-region="main"] [data-mx-ui="region-grid"], ${selector} [data-region="hotbar"] [data-mx-ui="region-grid"], ${selector} [data-region="player-main"], ${selector} [data-region="player-hotbar"], ${selector}[data-screen="S17"] [data-region="chest"], ${selector} [data-mx-ui="creative-items"], ${selector} [data-mx-ui="creative-hotbar"] { min-width: 0; grid-template-columns: repeat(6, minmax(44px, 1fr)) !important; } ${selector} [data-mx-ui="creative-items"] { gap: 1px !important; } } ${extra}`
  style.textContent += ` @media (min-width: 421px) and (max-width: 640px) { ${selector} [data-mx-ui="creative-items"], ${selector} [data-mx-ui="creative-hotbar"] { grid-template-columns: repeat(6, minmax(44px, 1fr)) !important; } ${selector} [data-mx-ui="creative-items"] { gap: 1px !important; } }`
  root.appendChild(style)
}
