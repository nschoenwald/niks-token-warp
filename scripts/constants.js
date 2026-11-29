export default class Constants {
	static MODULE_ID = 'niks-token-warp';
	static MODULE_NAME = "Nik's Token Warp";
	/** Id of the original Token Warp module this one is forked from. */
	static LEGACY_ID = 'tokenwarp';
}

/** Localize a key of this module ("NTW." prefix added). */
export function loc(key, data) {
	const fullKey = `NTW.${key}`;
	return data ? game.i18n.format(fullKey, data) : game.i18n.localize(fullKey);
}
