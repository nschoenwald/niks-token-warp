import Constants, { loc } from './constants.js';

export default class Settings {
	// KEYS FOR WORLD CONFIG SETTINGS
	static TOKEN_ANIMATION_SWITCH = 'defaultTokenAnimationSwitch';
	static EXCLUDED_SCENES = 'excludedScenes';
	static DEFAULT_TOKEN_ANIMATION_SPEED = 'defaultTokenAnimationSpeed';
	static DEFAULT_OUT_OF_BOUNDS_BEHAVIOUR = 'outOfBoundsCheck';
	static TELEPORT_KEYBIND = 'teleportKey';
	static BLINK_KEYBIND = 'blinkKey';
	static DISABLE_ROTATION_KEYBIND = 'disableRotationKey';
	static CENTER_VIEWPORT_ON_MOVEMENT = 'centerViewportOnMovement';
	static CENTER_VIEWPORT_ON_MOVEMENT_KEYBIND = 'centerViewportOnMovementKeybind';
	static DEBUG = 'debug';
	static LEGACY_MIGRATED = 'legacyMigrated';
	static LEGACY_CLIENT_MIGRATED = 'legacyClientMigrated';

	/** Default Teleport key. Core V14 binds Q to "Descend", which the original module used. */
	static DEFAULT_TELEPORT_KEY = 'KeyG';

	registerSettings() {
		this._registerWorldSettings();
		this._registerKeybindings();
	}

	_registerWorldSettings() {
		const id = Constants.MODULE_ID;
		game.settings.register(id, Settings.EXCLUDED_SCENES, {
			name: 'NTW.ExcludedScenesName',
			hint: 'NTW.ExcludedScenesHint',
			scope: 'world',
			config: true,
			type: String,
			default: '',
		});

		game.settings.register(id, Settings.TOKEN_ANIMATION_SWITCH, {
			name: 'NTW.TokenAnimationSwitchName',
			hint: 'NTW.TokenAnimationSwitchHint',
			scope: 'world',
			config: true,
			default: 'default',
			type: String,
			choices: {
				default: 'NTW.defaultTA',
				noanimations: 'NTW.noTA',
				wallsblock: 'NTW.wallsBlockTA',
			},
		});

		game.settings.register(id, Settings.DEFAULT_TOKEN_ANIMATION_SPEED, {
			name: 'NTW.DefaultTokenAnimationSpeedName',
			hint: 'NTW.DefaultTokenAnimationSpeedHint',
			scope: 'world',
			config: true,
			default: 6,
			type: Number,
			range: { max: 30, min: 1, step: 1 },
		});

		game.settings.register(id, Settings.DEFAULT_OUT_OF_BOUNDS_BEHAVIOUR, {
			name: 'NTW.DefaultOutOfBoundsBehaviourName',
			hint: 'NTW.DefaultOutOfBoundsBehaviourHint',
			scope: 'world',
			config: true,
			default: false,
			type: Boolean,
		});

		game.settings.register(id, Settings.DEBUG, {
			name: 'NTW.Debug',
			scope: 'world',
			config: false,
			default: false,
			type: Boolean,
		});

		game.settings.register(id, Settings.LEGACY_MIGRATED, {
			scope: 'world',
			config: false,
			default: false,
			type: Boolean,
		});

		game.settings.register(id, Settings.LEGACY_CLIENT_MIGRATED, {
			scope: 'client',
			config: false,
			default: false,
			type: Boolean,
		});

		game.settings.register(id, Settings.CENTER_VIEWPORT_ON_MOVEMENT, {
			name: 'NTW.CenterViewportOnMovementName',
			hint: 'NTW.CenterViewportOnMovementHint',
			scope: 'client',
			config: true,
			default: false,
			type: Boolean,
			onChange: (enabled) =>
				ui.notifications.info(
					loc(
						enabled
							? 'CenterViewportOnMovementEnabled'
							: 'CenterViewportOnMovementDisabled',
					),
				),
		});
	}

	_registerKeybindings() {
		const id = Constants.MODULE_ID;
		game.keybindings.register(id, Settings.TELEPORT_KEYBIND, {
			name: 'NTW.TeleportKeybindName',
			hint: 'NTW.TeleportKeybindHint',
			editable: [{ key: Settings.DEFAULT_TELEPORT_KEY }],
			restricted: true,
		});
		game.keybindings.register(id, Settings.BLINK_KEYBIND, {
			name: 'NTW.BlinkKeybindName',
			hint: 'NTW.BlinkKeybindHint',
			editable: [{ key: 'KeyB' }],
			restricted: true,
		});
		game.keybindings.register(id, Settings.DISABLE_ROTATION_KEYBIND, {
			name: 'NTW.DisableRotationKeybindName',
			hint: 'NTW.DisableRotationKeybindHint',
			editable: [{ key: 'KeyN' }],
			restricted: false,
		});
		game.keybindings.register(id, Settings.CENTER_VIEWPORT_ON_MOVEMENT_KEYBIND, {
			name: 'NTW.CenterViewportOnMovementKeybindName',
			editable: [{ key: 'KeyP', modifiers: ['Shift'] }],
			onDown: () => {
				game.settings.set(
					id,
					Settings.CENTER_VIEWPORT_ON_MOVEMENT,
					!this.centerViewportOnMovement,
				);
				return true;
			},
		});
	}

	get teleportKey() {
		return game.keybindings.get(Constants.MODULE_ID, Settings.TELEPORT_KEYBIND)[0]
			?.key;
	}

	get blinkKey() {
		return game.keybindings.get(Constants.MODULE_ID, Settings.BLINK_KEYBIND)[0]
			?.key;
	}

	get disableRotationKey() {
		return game.keybindings.get(
			Constants.MODULE_ID,
			Settings.DISABLE_ROTATION_KEYBIND,
		)[0]?.key;
	}

	get centerViewportOnMovement() {
		return game.settings.get(
			Constants.MODULE_ID,
			Settings.CENTER_VIEWPORT_ON_MOVEMENT,
		);
	}

	get movementSwitch() {
		return game.settings.get(
			Constants.MODULE_ID,
			Settings.TOKEN_ANIMATION_SWITCH,
		);
	}

	get excludedScene() {
		const sceneString = game.settings.get(
			Constants.MODULE_ID,
			Settings.EXCLUDED_SCENES,
		);
		const uuid = game.canvas?.scene?.uuid;
		if (!uuid || !sceneString?.trim().length) return false;
		return sceneString
			.split(';')
			.map((s) => s.trim())
			.filter(Boolean)
			.some((s) => (s.startsWith('Scene.') ? s : `Scene.${s}`) === uuid);
	}

	get movementSpeed() {
		return game.settings.get(
			Constants.MODULE_ID,
			Settings.DEFAULT_TOKEN_ANIMATION_SPEED,
		);
	}

	get outOfBounds() {
		return game.settings.get(
			Constants.MODULE_ID,
			Settings.DEFAULT_OUT_OF_BOUNDS_BEHAVIOUR,
		);
	}

	get debug() {
		return game.settings.get(Constants.MODULE_ID, Settings.DEBUG);
	}
}
