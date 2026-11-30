# Changelog

All notable changes to this project will be documented in this file.

## [14.3.1] - 2026-11-30

### Changed
- **Foundry 14.371**: Verified with Foundry 14.371. Nothing else changes.

## [14.3.0] - 2026-11-29

### Changed
- **New defaults:** Movement animation behaviour is now **Walls block**, so a token the GM moves through a wall warps there without animation, and **Keep tokens inside the scene** is on. Worlds where these were already set keep their choice.

## [14.2.0] - 2026-11-29

### Removed
- **Actor window:** the Nik's Token Warp window in the actor sheet is gone, with its macro triggers, per-actor animation speeds and Follow the Leader.
- **Token movement animation speed:** Nik's Token Warp no longer changes how fast tokens move. Foundry's default or Nik's Token Motion decides.
- The HP Zero hooks and the module API.

### Fixed
- **Nik's Token Motion:** its movement styles work again while Nik's Token Warp is active.

## [14.1.0] - 2026-11-29

### Changed
- **Keys:** Teleport, Blink, Don't rotate the token and Toggle following moving tokens no longer have default keys. Set the ones you want under Configure Controls. Keys you already changed stay as they are.
- **Walls block:** a token the GM moves through a wall now warps straight to its destination. Regions on the way, including those behind the wall, no longer trigger; the region it lands in still does, and the distance still counts.

## [14.0.0] - 2026-11-29

First release of Nik's Token Warp, a fork of Token Warp 14.365.4.1 by thatlonelybugbear.

### Added
- **Switching from Token Warp:** world settings, actor triggers, animation speeds, leader roles, the "Follow moving tokens" setting and changed keybindings are copied over once. Token Warp's own data stays as it was.
- **"Before" triggers** can now change the update and stop it with `cancel()`.
- German translation.

### Changed
- **Continuous keyboard movement** is removed. It broke Cmd/Ctrl+A, keyboard rotation with Shift, the pause for players and elevation changes while measuring or dragging.
- **Teleport** now defaults to G. Q is Foundry's "Descend" key, so holding it while dropping a token also lowered the token.
- **Excluded Scenes** now also skip the animation speed setting, and the setting says exactly what's excluded.
- Settings, keys and the actor window have clearer names and are fully translated.

### Fixed
- **Trigger macros** that were deleted or aren't macros no longer throw an error on every event. You get one warning, and only macros can be dropped on a trigger field.
- **Follow moving tokens** no longer jumps between tokens when several move at once.
- **Token chooser:** closing it takes you back to your previous view.
- **Follow the Leader:** the leader list shows token names, with the id only when two tokens share a name.
