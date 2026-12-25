---
'@nerima-games/mx-ui': minor
---

Say what killed the player in a full sentence on the death screen.

- `HudPresentationSnapshot` gains optional `deathMob` (entity type ID) and `deathFallBlocks`.
- Drowning, starvation, lava, fire, explosion and void deaths use their sentence without any host change.
- A mob or fall death without its detail keeps the short label.
