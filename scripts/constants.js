export const MODULE_ID = 'niks-token-warp';
export const MODULE_NAME = "Nik's Token Warp";
/** Id of the original Token Warp module this one is forked from. */
export const LEGACY_ID = 'tokenwarp';

/** Localize a key of this module ("NTW." prefix added). */
export function loc(key, data) {
	const fullKey = `NTW.${key}`;
	return data ? game.i18n.format(fullKey, data) : game.i18n.localize(fullKey);
}
