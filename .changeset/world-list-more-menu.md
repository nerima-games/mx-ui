---
'@nerima-games/mx-ui': minor
---

Keep each world row to its play button and one "…" button.

- The "…" button opens rename, duplicate, export and delete, in that order. Escape closes them.
- A row now holds two direct buttons and a `role="group"` element with the other four. A host that styles or presses row buttons by position must follow.
- The storage line shows sizes as KB, MB, GB or TB instead of plain byte counts.
