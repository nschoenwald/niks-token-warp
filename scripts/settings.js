import { MODULE_ID, loc } from './constants.js';

/** Setting keys. The first four keep the names of the original Token Warp, so they can be copied over. */
export const SETTINGS = {
	ANIMATION: 'defaultTokenAnimationSwitch',
	KEEP_INSIDE: 'outOfBoundsCheck',
	FOLLOW: 'centerViewportOnMovement',
	/** Replaced by the scene flag (scenes.js). Only read by the migration, which empties it. */
	EXCLUDED_SCENES: 'excludedScenes',
	LEGACY_MIGRATED: 'legacyMigrated',
	LEGACY_CLIENT_MIGRATED: 'legacyClientMigrated',
};

/** Values of the animation setting. */
export const ANIMATION = {
	DEFAULT: 'default',
	NONE: 'noanimations',
	WALLS_BLOCK: 'wallsblock',
};

/** Keybinding actions, also named as in the original. */
export const KEYS = {
	TELEPORT: 'teleportKey',
	BLINK: 'blinkKey',
	NO_ROTATION: 'disableRotationKey',
	TOGGLE_FOLLOW: 'centerViewportOnMovementKeybind',
};

export const getSetting = (key) => game.settings.get(MODULE_ID, key);
export const setSetting = (key, value) => game.settings.set(MODULE_ID, key, value);

export function registerSettings() {
	game.settings.register(MODULE_ID, SETTINGS.ANIMATION, {
		name: 'NTW.TokenAnimationSwitchName',
		hint: 'NTW.TokenAnimationSwitchHint',
		scope: 'world',
		config: true,
		default: ANIMATION.WALLS_BLOCK,
		type: String,
		choices: {
			[ANIMATION.DEFAULT]: 'NTW.defaultTA',
			[ANIMATION.NONE]: 'NTW.noTA',
			[ANIMATION.WALLS_BLOCK]: 'NTW.wallsBlockTA',
		},
	});

	game.settings.register(MODULE_ID, SETTINGS.KEEP_INSIDE, {
		name: 'NTW.DefaultOutOfBoundsBehaviourName',
		hint: 'NTW.DefaultOutOfBoundsBehaviourHint',
		scope: 'world',
		config: true,
		default: true,
		type: Boolean,
	});

	game.settings.register(MODULE_ID, SETTINGS.FOLLOW, {
		name: 'NTW.CenterViewportOnMovementName',
		hint: 'NTW.CenterViewportOnMovementHint',
		scope: 'client',
		config: true,
		default: false,
		type: Boolean,
		onChange: (enabled) =>
			ui.notifications.info(
				loc(enabled ? 'CenterViewportOnMovementEnabled' : 'CenterViewportOnMovementDisabled'),
			),
	});

	game.settings.register(MODULE_ID, SETTINGS.EXCLUDED_SCENES, {
		scope: 'world',
		config: false,
		default: '',
		type: String,
	});

	game.settings.register(MODULE_ID, SETTINGS.LEGACY_MIGRATED, {
		scope: 'world',
		config: false,
		default: false,
		type: Boolean,
	});

	game.settings.register(MODULE_ID, SETTINGS.LEGACY_CLIENT_MIGRATED, {
		scope: 'client',
		config: false,
		default: false,
		type: Boolean,
	});
}

/** No keybinding has a default key: GMs and players bind the ones they want under Configure Controls. */
export function registerKeybindings() {
	game.keybindings.register(MODULE_ID, KEYS.TELEPORT, {
		name: 'NTW.TeleportKeybindName',
		hint: 'NTW.TeleportKeybindHint',
		editable: [],
		restricted: true,
	});
	game.keybindings.register(MODULE_ID, KEYS.BLINK, {
		name: 'NTW.BlinkKeybindName',
		hint: 'NTW.BlinkKeybindHint',
		editable: [],
		restricted: true,
	});
	game.keybindings.register(MODULE_ID, KEYS.NO_ROTATION, {
		name: 'NTW.DisableRotationKeybindName',
		hint: 'NTW.DisableRotationKeybindHint',
		editable: [],
		restricted: false,
	});
	game.keybindings.register(MODULE_ID, KEYS.TOGGLE_FOLLOW, {
		name: 'NTW.CenterViewportOnMovementKeybindName',
		editable: [],
		onDown: () => {
			setSetting(SETTINGS.FOLLOW, !getSetting(SETTINGS.FOLLOW));
			return true;
		},
	});
}

/**
 * Is a key bound to this action held down? A modifier can be the bound key itself. The Command key (Meta) counts as
 * its own modifier here, while Foundry lists it under Control.
 */
export function isActionHeld(action) {
	const bindings = game.keybindings.get(MODULE_ID, action);
	if (!bindings?.length) return false;
	const { MODIFIER_CODES } = foundry.helpers.interaction.KeyboardManager;
	const isControl = (code) => code.startsWith('Control');
	const codes = {
		Alt: MODIFIER_CODES.Alt,
		Control: MODIFIER_CODES.Control.filter(isControl),
		Meta: MODIFIER_CODES.Control.filter((code) => !isControl(code)),
		Shift: MODIFIER_CODES.Shift,
	};
	const isDown = (code) => game.keyboard.downKeys.has(code);
	const isModifierDown = (name) => !!codes[name]?.some(isDown);
	return bindings.some(({ key, modifiers = [] }) => {
		if (!modifiers.every(isModifierDown)) return false;
		if (isDown(key)) return true;
		// A modifier bound as the key: its left and right keys are the same key.
		const name = Object.keys(codes).find((n) => n === key || codes[n].includes(key));
		return !!name && isModifierDown(name);
	});
}
