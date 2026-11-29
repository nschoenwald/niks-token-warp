import Settings from './settings.js';
import Constants, { loc } from './constants.js';
import { registerBuiltinIntegrations } from './integrations/integrations.js';
import { migrateFromLegacy } from './migration.js';
import * as tokenwarp from './tokenwarp.js';

const settings = new Settings();
const ID = Constants.MODULE_ID;

Hooks.once('init', () => {
	settings.registerSettings();
});

Hooks.once('ready', async () => {
	// Both modules would handle the same movements and run the same triggers twice.
	if (game.modules.get(Constants.LEGACY_ID)?.active) {
		if (game.user.isGM)
			ui.notifications.warn(loc('LegacyActive'), { permanent: true });
		return;
	}

	registerBuiltinIntegrations();
	const api = Object.freeze({
		supportsHpRollData: tokenwarp.supportsHpRollData,
		registerHitPointProvider: tokenwarp.registerHitPointProvider,
		registerHpRollDataSupportCheck: tokenwarp.registerHpRollDataSupportCheck,
		registerMovementModePath: tokenwarp.registerMovementModePath,
		registerMovementModePaths: tokenwarp.registerMovementModePaths,
		registerMovementModeProvider: tokenwarp.registerMovementModeProvider,
	});
	const module = game.modules.get(ID);
	if (module) module.api = api;

	Hooks.on('preMoveToken', tokenwarp._preMoveToken);
	Hooks.on('preCreateToken', tokenwarp._executePreCreation);
	Hooks.on('createToken', tokenwarp._executePostCreation);
	Hooks.on('preDeleteToken', tokenwarp._executePreDeletion);
	Hooks.on('deleteToken', tokenwarp._executePostDeletion);
	Hooks.on('preUpdateActor', tokenwarp._executePreUpdateActor);
	Hooks.on('updateActor', tokenwarp._executePostUpdateActor);
	Hooks.on('preUpdateToken', tokenwarp._executePreUpdateToken);
	Hooks.on('updateToken', tokenwarp._executePostUpdateToken);
	Hooks.on('moveToken', tokenwarp._registerMovementHooks);
	Hooks.on(`${ID}.movementStart`, tokenwarp._executeTokenMovementStart);
	Hooks.on(`${ID}.movementStop`, tokenwarp._executeTokenMovementStop);
	Hooks.on(`${ID}.preActorHpZero`, tokenwarp._executePreActorHpZero);
	Hooks.on(`${ID}.actorHpZero`, tokenwarp._executePostActorHpZero);
	Hooks.on(
		'getHeaderControlsActorSheetV2',
		tokenwarp._addActorSheetHeaderButton,
	);

	await migrateFromLegacy();
	Hooks.callAll(`${ID}.ready`, api);
});
