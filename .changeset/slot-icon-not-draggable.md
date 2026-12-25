---
'@nerima-games/mx-ui': patch
---

The icon image in a slot no longer starts an image drag of its own, so a drag that begins on the icon drags the slot. WebKit never delivered a drop for the image drag, which left the item where it was.
