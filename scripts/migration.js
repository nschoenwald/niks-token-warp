import { LEGACY_ID as LEGACY, MODULE_ID as ID, MODULE_NAME, loc } from './constants.js';
import { EXCLUDED_FLAG } from './scenes.js';
import { KEYS, SETTINGS, getSetting, setSetting } from './settings.js';

/** World settings copied from Token Warp, under the same names. */
const WORLD_SETTING_KEYS = [
	SETTINGS.EXCLUDED_SCENES,
	SETTINGS.ANIMATION,
	SETTINGS.KEEP_INSIDE,
];

/** Client settings copied from Token Warp. Continuous keyboard movement was removed in this fork. */
const CLIENT_SETTING_KEYS = [SETTINGS.FOLLOW];

/** Keybindings copied from Token Warp when the user changed them there. */
const KEYBINDING_KEYS = Object.values(KEYS);

export async function migrate() {
	await migrateFromLegacy();
	if (game.user.isActiveGM) await migrateExcludedScenes();
}

/**
 * Copy Token Warp's settings once, so a world that switches to this fork keeps them. Token Warp's own data is left
 * untouched; values already set here win. World settings are copied by the active GM, client settings and
 * keybindings by every client. Actor and token flags aren't copied: the actor window (triggers, animation speeds,
 * leader roles) was removed in 14.2.0.
 */
async function migrateFromLegacy() {
	await migrateClient();
	if (!game.user.isActiveGM) return;
	if (getSetting(SETTINGS.LEGACY_MIGRATED)) return;
	try {
		const settings = await migrateWorldSettings();
		if (settings) ui.notifications.info(loc('Migrated', { settings }));
		await setSetting(SETTINGS.LEGACY_MIGRATED, true);
	} catch (err) {
		console.warn(`${MODULE_NAME} | Migration from Token Warp failed.`, err);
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
			await setSetting(key, legacy.value);
			count++;
		} catch (err) {
			console.warn(`${MODULE_NAME} | Could not copy the setting "${key}".`, err);
		}
	}
	return count;
}

async function migrateClient() {
	if (getSetting(SETTINGS.LEGACY_CLIENT_MIGRATED)) return;
	try {
		const storage = game.settings.storage.get('client');
		for (const key of CLIENT_SETTING_KEYS) {
			const legacy = storage.getItem(`${LEGACY}.${key}`);
			if (legacy === null || storage.getItem(`${ID}.${key}`) !== null) continue;
			await setSetting(key, JSON.parse(legacy));
		}

		const stored = game.settings.get('core', 'keybindings') ?? {};
		for (const action of KEYBINDING_KEYS) {
			const legacy = stored[`${LEGACY}.${action}`];
			if (!Array.isArray(legacy) || stored[`${ID}.${action}`]) continue;
			// Q, the original Teleport default, is core's "Descend" key in V14: don't carry it over.
			const bindings = legacy.filter(
				(b) =>
					!(
						action === KEYS.TELEPORT &&
						b.key === 'KeyQ' &&
						!b.modifiers?.length
					),
			);
			if (!bindings.length) continue;
			await game.keybindings.set(ID, action, bindings);
		}
	} catch (err) {
		console.warn(`${MODULE_NAME} | Could not copy Token Warp's client settings.`, err);
	}
	await setSetting(SETTINGS.LEGACY_CLIENT_MIGRATED, true);
}

/**
 * Excluded scenes were a setting with scene ids or UUIDs separated by semicolons until 14.3.1. Set the scene flag on
 * them and empty the setting. If it fails, the setting stays and the next login tries again.
 */
async function migrateExcludedScenes() {
	const ids = getSetting(SETTINGS.EXCLUDED_SCENES)
		.split(';')
		.map((entry) => entry.trim().replace(/^Scene\./, ''))
		.filter(Boolean);
	if (!ids.length) return;
	try {
		const updates = [...new Set(ids)]
			.filter((id) => game.scenes.has(id))
			.map((id) => ({ _id: id, [`flags.${ID}.${EXCLUDED_FLAG}`]: true }));
		if (updates.length) await Scene.updateDocuments(updates);
		await setSetting(SETTINGS.EXCLUDED_SCENES, '');
	} catch (err) {
		console.warn(`${MODULE_NAME} | Could not mark the excluded scenes.`, err);
	}
}
