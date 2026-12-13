---
"@nerima-games/mx-ui": minor
---

Add inventory, crafting, furnace, storage, and creative work screens with overlay observation. Work screens provide named dialogs, localized guidance, and layouts for narrow viewports. The furnace screen reports failures from both its furnace and inventory renders. The creative screen uses the eight specification tabs and a 12-column item grid instead of nine columns. Existing inventory and creative roots now carry `data-screen` markers, `ChestStorageSlotCount` accepts 54 slots, and `UiMount` exposes `inventoryOverlayTags`.
