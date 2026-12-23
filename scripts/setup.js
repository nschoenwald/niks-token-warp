import { LEGACY_ID, loc } from './constants.js';
import { followMovedToken } from './follow.js';
import { migrate } from './migration.js';
import { keepRotation, wrapTokenUpdates } from './movement.js';
import { addSceneCheckbox } from './scenes.js';
import { registerKeybindings, registerSettings } from './settings.js';

/** Both modules would handle the same movements. */
const isLegacyActive = () => !!game.modules.get(LEGACY_ID)?.active;

Hooks.once('init', () => {
	registerSettings();
	registerKeybindings();
});

// Systems and modules have set their token document class by now.
Hooks.once('setup', () => {
	if (isLegacyActive()) return;
	wrapTokenUpdates();
	Hooks.on('preMoveToken', keepRotation);
	Hooks.on('moveToken', followMovedToken);
	Hooks.on('renderSceneConfig', addSceneCheckbox);
});

Hooks.once('ready', async () => {
	if (isLegacyActive()) {
		if (game.user.isGM) ui.notifications.warn(loc('LegacyActive'), { permanent: true });
		return;
	}
	await migrate();
});
