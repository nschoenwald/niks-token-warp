import Settings from './settings.js';
import Constants, { loc } from './constants.js';

const ID = Constants.MODULE_ID;
const LEGACY = Constants.LEGACY_ID;

/** World settings copied from Token Warp, under the same names. */
const WORLD_SETTING_KEYS = [
	Settings.EXCLUDED_SCENES,
	Settings.TOKEN_ANIMATION_SWITCH,
	Settings.DEFAULT_OUT_OF_BOUNDS_BEHAVIOUR,
];

/** Client settings copied from Token Warp. Continuous keyboard movement was removed in this fork. */
const CLIENT_SETTING_KEYS = [Settings.CENTER_VIEWPORT_ON_MOVEMENT];

/** Keybindings copied from Token Warp when the user changed them there. */
const KEYBINDING_KEYS = [
	Settings.TELEPORT_KEYBIND,
	Settings.BLINK_KEYBIND,
	Settings.DISABLE_ROTATION_KEYBIND,
	Settings.CENTER_VIEWPORT_ON_MOVEMENT_KEYBIND,
];

/**
 * Copy Token Warp's settings once, so a world that switches to this fork keeps them. Token Warp's own data is left
 * untouched; values already set here win. World settings are copied by the active GM, client settings and
 * keybindings by every client. Actor and token flags aren't copied: the actor window (triggers, animation speeds,
 * leader roles) was removed in 14.2.0.
 */
export async function migrateFromLegacy() {
	await migrateClient();
	if (!game.user.isActiveGM) return;
	if (game.settings.get(ID, Settings.LEGACY_MIGRATED)) return;
	try {
		const settings = await migrateWorldSettings();
		if (settings) ui.notifications.info(loc('Migrated', { settings }));
		await game.settings.set(ID, Settings.LEGACY_MIGRATED, true);
	} catch (err) {
		console.warn(`${Constants.MODULE_NAME} | Migration from Token Warp failed.`, err);
	}
}

async function migrateWorldSettings() {
	const storage = game.settings.storage.get('world');
	const find = (key) => storage.find((s) => s.key === key);
	let count = 0;
	for (const key of WORLD_SETTING_KEYS) {
		const legacy = find(`${LEGACY}.${key}`);
		if (!legacy || find(`${ID}.${key}`)) continue;
		try {
			await game.settings.set(ID, key, legacy.value);
			count++;
		} catch (err) {
			console.warn(`${Constants.MODULE_NAME} | Could not copy the setting "${key}".`, err);
		}
	}
	return count;
}

async function migrateClient() {
	if (game.settings.get(ID, Settings.LEGACY_CLIENT_MIGRATED)) return;
	try {
		const storage = game.settings.storage.get('client');
		for (const key of CLIENT_SETTING_KEYS) {
			const legacy = storage.getItem(`${LEGACY}.${key}`);
			if (legacy === null || storage.getItem(`${ID}.${key}`) !== null) continue;
			await game.settings.set(ID, key, JSON.parse(legacy));
		}

		const stored = game.settings.get('core', 'keybindings') ?? {};
		for (const action of KEYBINDING_KEYS) {
			const legacy = stored[`${LEGACY}.${action}`];
			if (!Array.isArray(legacy) || stored[`${ID}.${action}`]) continue;
			// Q, the original Teleport default, is core's "Descend" key in V14: don't carry it over.
			const bindings = legacy.filter(
				(b) =>
					!(
						action === Settings.TELEPORT_KEYBIND &&
						b.key === 'KeyQ' &&
						!b.modifiers?.length
					),
			);
			if (!bindings.length) continue;
			await game.keybindings.set(ID, action, bindings);
		}
	} catch (err) {
		console.warn(`${Constants.MODULE_NAME} | Could not copy Token Warp's client settings.`, err);
	}
	await game.settings.set(ID, Settings.LEGACY_CLIENT_MIGRATED, true);
}
