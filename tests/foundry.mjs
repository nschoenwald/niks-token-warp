/** The few Foundry APIs the module uses: a scene area from (1000, 1000) to (2000, 2000), 100 px spaces, 1×1 tokens. */

const FIELDS = ['x', 'y', 'elevation', 'width', 'height', 'depth', 'shape', 'level'];

export const settings = {};
export const downKeys = new Set();
export const pans = [];
export const user = { isGM: true, isSelf: true, isActiveGM: true };
/** Vertical walls as {x, top}: they block paths across x below the elevation `top`. */
export const walls = [];
export const scene = {
	excluded: false,
	getFlag: () => scene.excluded,
	dimensions: { sceneRect: { x: 1000, y: 1000, width: 1000, height: 1000 } },
};

const bindings = { teleportKey: 'KeyT', blinkKey: 'ControlLeft', disableRotationKey: 'KeyR' };
let frames = [];
/** Run the next animation frame. */
export function runFrame() {
	const current = frames;
	frames = [];
	for (const fn of current) fn();
}

export function reset() {
	Object.assign(settings, {
		defaultTokenAnimationSwitch: 'default',
		outOfBoundsCheck: true,
		centerViewportOnMovement: true,
		excludedScenes: '',
		legacyMigrated: true,
		legacyClientMigrated: true,
	});
	Object.assign(user, { isGM: true });
	scene.excluded = false;
	downKeys.clear();
	pans.length = 0;
	walls.length = 0;
	frames = [];
}

Math.clamp = (value, min, max) => Math.min(Math.max(value, min), max);

Object.assign(globalThis, {
	game: {
		user,
		modules: { get() {} },
		scenes: new Map(),
		keyboard: { downKeys },
		keybindings: { get: (id, action) => (bindings[action] ? [{ key: bindings[action], modifiers: [] }] : []) },
		settings: {
			get: (id, key) => settings[key],
			set: async (id, key, value) => { settings[key] = value; },
		},
	},
	canvas: { pan: (position) => pans.push(position) },
	foundry: {
		helpers: {
			interaction: {
				KeyboardManager: {
					MODIFIER_CODES: {
						Alt: ['AltLeft', 'AltRight'],
						Control: ['ControlLeft', 'ControlRight', 'MetaLeft', 'MetaRight'],
						Shift: ['ShiftLeft', 'ShiftRight'],
					},
				},
			},
		},
	},
	requestAnimationFrame: (fn) => frames.push(fn),
	cancelAnimationFrame: () => { frames = []; },
});

export class TokenDocument {
	static MOVEMENT_FIELDS = FIELDS;
	static received = [];

	constructor(id, x, y) {
		this.id = id;
		this._source = { x, y, elevation: 0, width: 1, height: 1, depth: 1, shape: 4, level: 'ground' };
		this.parent = scene;
		this.movementAction = 'walk';
		this.rendered = true;
		this.object = { center: { x, y }, movementAnimationPromise: null, constrainMovementPath };
	}

	getSize({ width, height }) {
		return { width: width * 100, height: height * 100 };
	}

	async _preUpdate(changed, options, by) {
		TokenDocument.received.push([changed, options, by]);
	}
}
globalThis.CONFIG = { Token: { documentClass: TokenDocument } };

/** Stops at the first wall, like Foundry: a waypoint at the wall if there is room, then nothing more. */
function constrainMovementPath(waypoints, { ignoreWalls }) {
	const path = [{ ...waypoints[0] }];
	for (let i = 1; i < waypoints.length; i++) {
		const from = waypoints[i - 1];
		const to = waypoints[i];
		const wall = ignoreWalls ? null : walls.find(({ x, top }) =>
			(from.x + 50 - x) * (to.x + 50 - x) < 0 && Math.min(from.elevation, to.elevation) < top);
		if (wall) {
			path.push({ ...to, x: wall.x - 51 });
			return [path, true];
		}
		path.push({ ...to });
	}
	return [path, false];
}
