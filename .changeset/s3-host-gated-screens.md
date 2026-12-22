---
'@nerima-games/mx-ui': minor
---

Screens now show only what the host provides.

- Settings: the optional `rows` field limits the visible rows, the key list and the gamepad block.
- How to play: an action without a key has no card.
- Multiplayer join: `protocol` is optional and is left out when absent. The recent-server heading is hidden while the list is empty.
- Player list: `max` and per-participant `latency` are optional. A response time is shown only for rows that have one.
- Debug overlay: the F3+G and F3+B hints need `createDebugOverlayView(..., { chunkBorders: true, hitboxes: true })`.
- Title: the arrow keys move between the buttons, and the first usable button takes focus on the first render.
- Death screen: optional dropped-item, expiry, marker and respawn-delay values, and optional `onSaveQuit` and `onCopyCoordinates` actions.
- Storage containers: buttons and their descriptions appear only for the actions the host handles.
- Chest storage machine: the rules text needs `showRules: true`.
- Anvil: `condition` is optional.
- Trade: offer buttons carry `data-trade-offer-id`.
- Brewing: the slots are labelled, and `CollectBottle` names the bottle it came from.
- Inventory: the crafting output and grid have a stable size.
- Recipe book: item names follow the interface language.
