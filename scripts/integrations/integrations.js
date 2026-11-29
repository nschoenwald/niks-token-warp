import {
	registerMovementModePaths,
	registerMovementModeProvider,
} from './speedProviders.js';
import { registerHitPointProvider } from './hitPointProviders.js';
import * as dnd5eSpeeds from './speeds/dnd5e.js';
import * as dnd5eHitPoints from './hit-points/dnd5e.js';

/**
 * Built-in system integrations, imported statically. The original module probed for files with HEAD requests, which
 * logged a 404 on every other system and loaded files by URL.
 */
const SPEED_INTEGRATIONS = [dnd5eSpeeds];
const HIT_POINT_INTEGRATIONS = [dnd5eHitPoints];

export function registerBuiltinIntegrations() {
	const systemId = String(game?.system?.id ?? '').trim();
	if (!systemId) return;

	for (const speeds of SPEED_INTEGRATIONS) {
		if (speeds.systemId !== systemId) continue;
		if (typeof speeds.getMovementModes === 'function') {
			registerMovementModeProvider(systemId, speeds.getMovementModes);
		}
		if (speeds.movementModePaths) {
			registerMovementModePaths(systemId, speeds.movementModePaths);
		}
	}

	for (const hitPoints of HIT_POINT_INTEGRATIONS) {
		if (hitPoints.systemId !== systemId) continue;
		if (typeof hitPoints.getHitPointData === 'function') {
			registerHitPointProvider(systemId, hitPoints.getHitPointData);
		}
	}
}
