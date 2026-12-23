import { MODULE_ID, MODULE_NAME, loc } from './constants.js';

/** Scene flag: this module leaves movement on the scene alone (except for the Teleport and Blink keys). */
export const EXCLUDED_FLAG = 'excluded';

export const isExcluded = (scene) => !!scene?.getFlag(MODULE_ID, EXCLUDED_FLAG);

/** renderSceneConfig: add the checkbox to the Misc tab. */
export function addSceneCheckbox(app, element) {
	const tab = element.querySelector('.tab[data-group="sheet"][data-tab="misc"]');
	const name = `flags.${MODULE_ID}.${EXCLUDED_FLAG}`;
	if (!tab || tab.querySelector(`[name="${name}"]`)) return;

	const field = new foundry.data.fields.BooleanField();
	const group = field.toFormGroup(
		{ label: loc('ExcludeSceneName'), hint: loc('ExcludeSceneHint'), rootId: app.id },
		{ name, value: isExcluded(app.document) },
	);
	const fieldset = document.createElement('fieldset');
	const legend = document.createElement('legend');
	legend.textContent = MODULE_NAME;
	fieldset.append(legend, group);
	tab.append(fieldset);
}
