# Nik's Token Warp

![Foundry v14](https://img.shields.io/badge/Foundry-v14-orange)
[![Latest Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-token-warp/latest/module.zip?label=latest%20downloads)](https://github.com/nschoenwald/niks-token-warp/releases/latest)
[![Total Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-token-warp/module.zip?label=total%20downloads)](https://github.com/nschoenwald/niks-token-warp/releases)

**Nik's Token Warp** keeps token movement from giving your map away. When the GM drags a token through a wall, it
warps to its destination without animation, so players don't see what's behind the wall. The GM can also turn movement
animations off entirely, teleport tokens with a key, and keep tokens inside the scene.

Based on [Token Warp](https://github.com/thatlonelybugbear/token-warp) by thatlonelybugbear (MIT license), trimmed to
its movement features and with bug fixes. See [What's different from Token Warp](#whats-different-from-token-warp).

---

## Compatibility

- **Foundry VTT**: V14 (14.371 or newer)
- **System**: any.
- **Languages**: English and German.
- **Token Warp**: don't run both. Nik's Token Warp turns itself off while Token Warp is active.
- **Animation speed**: this module doesn't change it. Use Foundry's default or
  [Nik's Token Motion](https://github.com/nschoenwald/niks-token-motion).

---

## Installation

This module isn't in Foundry's package browser. To install it, open **Add-on Modules** on Foundry's setup screen, click **Install Module**, paste this URL into **Manifest URL** and click **Install**:

```
https://github.com/nschoenwald/niks-token-warp/releases/latest/download/module.json
```

---

## Switching from Token Warp

Deactivate Token Warp and activate Nik's Token Warp. When a GM logs in, the world settings (movement animation
behaviour, scene bounds, excluded scenes) are copied over once. Each user's "Follow moving tokens" setting and changed
keybindings are copied when they log in, except a Teleport key on Q, which Foundry V14 uses for "Descend". Token Warp's
data stays untouched, so you can switch back.

Token Warp's actor window (triggers, animation speeds, leader roles) isn't part of this module, and its data isn't
copied.

---

## Features

### Movement animation (world settings)

| Setting | Default | What it does |
|---|---|---|
| **Movement animation behaviour** | Walls block | **Default**: Foundry's animations. **Walls block**: when the GM moves a token through a wall or floor, for example with core "Unconstrained Movement" on, the token warps to its destination without animation, so it doesn't show what's behind it. Elevation, levels and wall heights count: flying over a low wall stays animated. Regions it warps through don't trigger; the region it lands in does, and the distance still counts. **No movement animations**: tokens always appear at their destination instantly. |
| **Keep tokens inside the scene** | On | A move that would leave the scene area stops at its edge. Tokens that are already outside can move freely until they come in, and the Teleport and Blink keys can still place tokens outside. |

### Leave a scene alone

Tick **Leave token movement alone** in a scene's settings (**Misc** tab), and movement on that scene stays exactly as
Foundry does it: none of the settings above apply. The GM's Teleport and Blink keys still work.

### Keys

None of them has a key by default: assign the ones you want under **Configure Controls**.

| Key | Who | What it does |
|---|---|---|
| **Teleport** | GM | Hold while dropping a dragged token: it appears at the destination instantly and ignores the regions it passes and lands in. |
| **Blink** | GM | Like Teleport, but the distance is measured and the region it lands in is triggered. |
| **Don't rotate the token** | Everyone | Hold while moving a token to keep its rotation. |
| **Toggle following moving tokens** | Everyone | Turns **Follow moving tokens** on or off. |

### Follow moving tokens (client setting)

The view stays centered on a token you move while it moves. When you move several tokens at once, it follows the first one.

---

## What's different from Token Warp

- **Only the movement features.** The actor window with macro triggers, per-actor animation speeds and Follow the
  Leader, the world animation speed setting, the HP Zero hooks and the API are removed.
- **Continuous keyboard movement is removed.** It took over the movement keys and broke keyboard shortcuts like Cmd/Ctrl+A
  (select all), Shift + movement key (rotate), the pause for players, and elevation changes while measuring or
  dragging.
- **Walls block** warps the token (a Blink move), so regions it passes through no longer trigger.
- **No default keys.** Teleport's Q is also Foundry V14's "Descend" key (holding it while dropping a token lowered
  the token), and B and N clashed with other modules. Set the keys you want yourself.
- **Follow moving tokens** follows one token instead of several fighting over the view.
- **Excluded scenes** are a checkbox in the scene settings instead of a list of ids.
- **Keep tokens inside the scene** keeps the route of the move and works for every token of a group.
- Fully translated (English and German).
