---
"@nerima-games/mx-ui": minor
---

Add the pause (S07) and sleep (S18) screens as new views with ja/en text and harness scenarios, and add the `PAUSE_SCRIM` and `PAUSE_SCRIM_ALPHA` palette tokens. `createPauseMenuView` and `createSessionOverlays` now return `overlayTags`, so a host can pass them to the UI QA observer's `registerOverlaySource`. `/S07/default` now opens the new pause screen instead of the older pause menu scenario.
