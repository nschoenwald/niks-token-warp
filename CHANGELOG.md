# Changelog

All notable changes to this project will be documented in this file.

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
