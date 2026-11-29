# Nik's Token Warp

![Foundry v14](https://img.shields.io/badge/Foundry-v14-orange)

**Nik's Token Warp** keeps token movement from giving your map away. Tokens can skip their movement animation when
the GM drags them through a wall, or always. The GM can teleport tokens with a key, keep them inside the scene, give
actors their own animation speeds, move a group behind a leader, and run macros when tokens appear, move, change or
drop to 0 HP.

Based on [Token Warp](https://github.com/thatlonelybugbear/token-warp) by thatlonelybugbear (MIT license), with bug
fixes and a few changes. See [What's different from Token Warp](#whats-different-from-token-warp).

---

## Compatibility

- **Foundry VTT**: V14 (14.370 or newer)
- **System**: any. Per-mode animation speeds and the HP Zero triggers have built-in support for D&D 5e; other systems
  can add theirs through the [API](#api).
- **Languages**: English and German.
- **Token Warp**: don't run both. Nik's Token Warp turns itself off while Token Warp is active.

---

## Switching from Token Warp

Deactivate Token Warp and activate Nik's Token Warp. When a GM logs in, the world settings, actor triggers, animation
speeds and leader roles are copied over once. Each user's "Follow moving tokens" setting and changed keybindings are
copied when they log in. Token Warp's data stays untouched, so you can switch back.

The keys have no default anymore: set the ones you want under **Configure Controls**. Keys you changed in Token Warp
are copied, except a Teleport key on Q, which Foundry V14 uses for "Descend".

---

## Features

### Movement animation (world settings)

| Setting | What it does |
|---|---|
| **Movement animation behaviour** | **Default**: Foundry's animations. **Walls block**: when the GM moves a token across a wall with core "Unconstrained Movement" on, the token warps to its destination without animation, so it doesn't show what's behind the wall. Regions it warps through don't trigger; the region it lands in does, and the distance still counts. **No movement animations**: tokens always appear at their destination instantly. |
| **Token movement animation speed** | Grid spaces per second (Foundry's default is 6). |
| **Keep tokens inside the scene** | A move that would leave the scene area stops at its edge. |
| **Excluded Scenes** | Scene UUIDs or IDs separated by `;`. On these scenes, movement stays exactly as Foundry does it: none of the settings above apply. The GM's Teleport and Blink keys still work. |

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

### The Nik's Token Warp window (actor sheet header)

Open it from the actor sheet's header menu. For an actor with several tokens on the scene, you choose the token first:
hovering a name selects and shows that token, closing the list returns to your previous view.

**Triggers tab:** macros that run on events of this actor's tokens. Drop a macro on a field or paste its UUID. The
preset buttons (Spawn, Despawn, Movement, HP Zero, All Events) show only the fields of that group; **All triggers**
fills every visible field at once.

| Trigger | When |
|---|---|
| Before / after token creation | A token of the actor is placed. |
| Before / after token deletion | A token of the actor is deleted. |
| Before / after token update | A token of the actor changes. |
| Movement start / stop | A token of the actor starts / finishes a move (after its animation). |
| Before / after actor update | The actor changes. |
| Before / after HP drops to zero | An update sets the actor's HP to 0 or less (D&D 5e, or systems registered through the API). |

"Before" triggers can change or stop the change: the macro gets the change as `data` and a `cancel()` function. Both
only work before the macro's first `await`, because Foundry doesn't wait for macros. A macro that `return`s `false`
without awaiting anything also stops the change. This needs a macro in the world: a compendium macro runs after the
change. "After" triggers run for the user who made the change.

Macro arguments: `token` (token triggers), `actor`, `data` (or `move` for movement), `options`, `tag` (the trigger
name), `userId`, `user`, and `cancel` in "Before" triggers. The old names `context` and `changes` still work but log a
deprecation warning.

**Movement tab:**
- **Own animation speeds** lets this actor move at its own speed instead of the world setting. On D&D 5e there's one
  speed per movement type (walk, fly, swim, …), pre-filled in proportion to the actor's speeds. When several tokens
  move together, they all use the world speed.
- **Follow the Leader**: mark one token as **Leader**. When it moves together with other selected tokens, they follow
  its path in a line behind it instead of moving side by side. A **Follower** can be bound to one leader.

---

## API

`game.modules.get("niks-token-warp").api`, also passed to the hook `niks-token-warp.ready`:

- `registerHitPointProvider(systemId, actor => ({valuePath, updatePath}), {prepend})`
- `registerMovementModeProvider(systemId, actor => [{key, label, value}], {prepend})`
- `registerMovementModePath(systemId, {key, label, valuePath}, {prepend})`, `registerMovementModePaths(systemId, entries)`
- `supportsHpRollData(actor)`
- `registerHpRollDataSupportCheck(check)` (deprecated, use `registerHitPointProvider`)

Hooks: `niks-token-warp.movementStart` / `movementStop` `(token, move, options, userId, tag)`,
`niks-token-warp.preActorHpZero` / `actorHpZero` `(actor, data, options, userId, tag)`. A `preActorHpZero` listener that
returns `false` stops the actor update.

---

## What's different from Token Warp

- **Continuous keyboard movement is removed.** It took over the movement keys and broke keyboard shortcuts like Cmd/Ctrl+A
  (select all), Shift + movement key (rotate), the pause for players, and elevation changes while measuring or
  dragging.
- **Walls block** warps the token (a Blink move), so regions it passes through no longer trigger.
- **No default keys.** Teleport's Q is also Foundry V14's "Descend" key (holding it while dropping a token lowered
  the token), and B and N clashed with other modules. Set the keys you want yourself.
- **"Before" triggers** can now change and stop the change; before, the macro always ran too late.
- **Missing trigger macros** show one warning instead of an error on every event, and only macros can be dropped on a
  trigger field.
- **Follow moving tokens** follows one token instead of several fighting over the view.
- **Excluded scenes** also skip the animation speed setting; the setting text says what's excluded.
- The token chooser returns to your view when closed, the leader list shows names, and the window is fully translated
  (English and German).
- Less work per update: no file probing at startup, and the generic HP check only runs when an update touches HP.
