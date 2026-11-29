import Settings from './settings.js';
import Constants, { loc } from './constants.js';

const ID = Constants.MODULE_ID;
const LEGACY = Constants.LEGACY_ID;

/** World settings copied from Token Warp, under the same names. */
const WORLD_SETTING_KEYS = [
	Settings.EXCLUDED_SCENES,
	Settings.TOKEN_ANIMATION_SWITCH,
	Settings.DEFAULT_TOKEN_ANIMATION_SPEED,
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

/** Actor and token flags copied from Token Warp. */
const ACTOR_FLAG_KEYS = ['tokenTriggers', 'movementAnimation'];
const TOKEN_FLAG_KEYS = ['leader'];

/**
 * Copy Token Warp's data once, so a world that switches to this fork keeps its settings, triggers, animation
 * overrides and leader setup. Token Warp's own data is left untouched; values already set here win.
 * World data is copied by the active GM, client settings and keybindings by every client.
 */
export async function migrateFromLegacy() {
	await migrateClient();
	if (!game.user.isActiveGM) return;
	if (game.settings.get(ID, Settings.LEGACY_MIGRATED)) return;
	try {
		const settings = await migrateWorldSettings();
		const actors = await migrateActors();
		const tokens = await migrateTokens();
		if (settings || actors || tokens)
			ui.notifications.info(loc('Migrated', { settings, actors, tokens }));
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

/** Flags of the original module that this module doesn't have yet, as an update object, or null. */
function legacyFlagUpdate(flags, keys, prefix = 'flags') {
	const legacy = flags?.[LEGACY];
	if (!legacy) return null;
	const own = flags?.[ID] ?? {};
	const update = {};
	for (const key of keys) {
		if (legacy[key] === undefined || own[key] !== undefined) continue;
		update[`${prefix}.${ID}.${key}`] = foundry.utils.deepClone(legacy[key]);
	}
	return Object.keys(update).length ? update : null;
}

async function migrateActors() {
	const updates = [];
	for (const actor of game.actors) {
		const update = legacyFlagUpdate(actor._source.flags, ACTOR_FLAG_KEYS);
		if (update) updates.push({ _id: actor.id, ...update });
	}
	if (updates.length) await Actor.implementation.updateDocuments(updates);
	return updates.length;
}

async function migrateTokens() {
	let count = 0;
	for (const scene of game.scenes) {
		const updates = [];
		for (const token of scene.tokens) {
			const source = token._source;
			const update = {
				...legacyFlagUpdate(source.flags, TOKEN_FLAG_KEYS),
				// Unlinked tokens keep their actor's flag changes in the delta.
				...legacyFlagUpdate(source.delta?.flags, ACTOR_FLAG_KEYS, 'delta.flags'),
			};
			if (Object.keys(update).length) updates.push({ _id: token.id, ...update });
		}
		if (!updates.length) continue;
		await scene.updateEmbeddedDocuments('Token', updates, { animate: false });
		count += updates.length;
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
