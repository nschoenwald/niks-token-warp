import Settings from './settings.js';
import Constants, { loc } from './constants.js';
import { migrateFromLegacy } from './migration.js';
import * as tokenwarp from './tokenwarp.js';

const settings = new Settings();

Hooks.once('init', () => {
	settings.registerSettings();
});

Hooks.once('ready', async () => {
	// Both modules would handle the same movements.
	if (game.modules.get(Constants.LEGACY_ID)?.active) {
		if (game.user.isGM)
			ui.notifications.warn(loc('LegacyActive'), { permanent: true });
		return;
	}

	Hooks.on('preMoveToken', tokenwarp._preMoveToken);
	Hooks.on('moveToken', tokenwarp._followMovedToken);

	await migrateFromLegacy();
});
