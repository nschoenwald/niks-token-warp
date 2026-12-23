import { MODULE_ID, MODULE_NAME } from './constants.js';
import { ANIMATION, KEYS, SETTINGS, getSetting, isActionHeld } from './settings.js';
import { isExcluded } from './scenes.js';

/**
 * Movement rules: GM Teleport and Blink keys, scene bounds, no animation, walls block.
 *
 * They change the waypoints of an update before Foundry works with them (TokenDocument#_preUpdate). Foundry then
 * measures, constrains, splits and records the changed move as if it had been made that way: one update for a whole
 * group, one undo step, and the caller of `token.move()` gets the real result. A `preMoveToken` hook could only cancel
 * the move and send another one, because the movement is already frozen there.
 */

/** Tolerance in pixels when checking positions: Foundry rounds them, hexagonal token sizes are fractional. */
const TOLERANCE = 1;

/**
 * Update operations whose animation this module turned off. All tokens of an update share one options object, so
 * `animate: false` alone doesn't tell whether the caller asked for it or the token before this one.
 */
const animationDisabled = new WeakSet();

/** Wrap TokenDocument#_preUpdate, through libWrapper when it is active. */
export function wrapTokenUpdates() {
	const wrapper = function (wrapped, changed, options, user) {
		try {
			adjustMovement(this, changed, options);
		} catch (err) {
			// The move itself must still go through.
			console.error(`${MODULE_NAME} | Could not check a token movement.`, err);
		}
		return wrapped(changed, options, user);
	};

	if (game.modules.get('lib-wrapper')?.active && globalThis.libWrapper) {
		globalThis.libWrapper.register(
			MODULE_ID,
			'CONFIG.Token.documentClass.prototype._preUpdate',
			wrapper,
			'WRAPPER',
		);
		return;
	}
	const { prototype } = CONFIG.Token.documentClass;
	const original = prototype._preUpdate;
	prototype._preUpdate = function (...args) {
		return wrapper.call(this, original.bind(this), ...args);
	};
}

/** preMoveToken: keep the token's rotation while the key is held. */
export function keepRotation(tokenDocument, movement) {
	if (isActionHeld(KEYS.NO_ROTATION)) movement.autoRotate = false;
}

/**
 * Apply the movement rules to one token of an update. Runs on the client that moves the token.
 * @param {TokenDocument} token
 * @param {object} changed    The token's changes
 * @param {object} options    The update options, shared by all tokens of the update
 */
export function adjustMovement(token, changed, options) {
	// Undo and paste restore a position. Planning only stores a path; its move comes with its own update later.
	const movement = options.movement?.[token.id];
	if (options.noHook || options.isUndo || options.isPaste || (movement?.planned ?? options.planned)) return;
	if (options.animate === false && !animationDisabled.has(options)) return;

	const origin = pickPosition(token, token._source);
	const waypoints = getWaypoints(token, changed, movement, origin);
	if (!waypoints.some((w) => w.x !== origin.x || w.y !== origin.y)) return;
	if (waypoints.at(-1).action === 'displace') return;

	// The rest of a move that Foundry split into legs, e.g. at a region
	const isContinuation = !!options._movementArguments;

	// Teleport and Blink keys: a deliberate GM move, so scene bounds and excluded scenes don't matter.
	const keyAction = game.user.isGM && !isContinuation ? getHeldAction() : null;
	if (keyAction) {
		const rewritten = { waypoints: [warpTo(waypoints.at(-1), keyAction)] };
		// The dragged path was already checked for walls; a straight Blink to its end would be checked again.
		if ((movement?.method ?? options.method) === 'dragging') {
			const constrainOptions = movement?.constrainOptions ?? options.constrainOptions;
			rewritten.constrainOptions = { ...constrainOptions, ignoreWalls: true };
		}
		setMovement(token, options, rewritten);
		disableAnimation(options);
		return;
	}

	if (isExcluded(token.parent)) return;

	let path = waypoints;
	if (getSetting(SETTINGS.KEEP_INSIDE)) {
		path = keepInsideScene(token, origin, waypoints);
		if (!path.length) {
			// The token is already at the edge. A continued move needs a waypoint, or Foundry keeps waiting for it.
			if (isContinuation) path = [{ ...waypoints.at(-1), ...origin }];
			else {
				for (const field of token.constructor.MOVEMENT_FIELDS) delete changed[field];
				setMovement(token, options, { waypoints: [] });
				return;
			}
		}
	}

	const animation = getSetting(SETTINGS.ANIMATION);
	if (animation === ANIMATION.NONE) disableAnimation(options);
	else if (animation === ANIMATION.WALLS_BLOCK && game.user.isGM) {
		const constrainOptions = movement?.constrainOptions ?? options.constrainOptions;
		const destination = constrainOptions?.ignoreWalls ? getDestinationBehindWall(token, origin, path) : null;
		if (destination) {
			// Blink, not displace: the region it lands in fires and the distance counts, regions in between are skipped.
			path = [warpTo(destination, 'blink')];
			// A Blink is instant by itself; without other tokens in the update, skip the turn on the spot before it too.
			const moving = Object.keys(options.movement ?? {});
			if (moving.length === 1 && moving[0] === token.id) disableAnimation(options);
		}
	}

	if (path !== waypoints) setMovement(token, options, { waypoints: path });
}

/** The action of the Teleport or Blink key, if one is held. */
function getHeldAction() {
	if (isActionHeld(KEYS.TELEPORT)) return 'displace';
	if (isActionHeld(KEYS.BLINK)) return 'blink';
	return null;
}

function disableAnimation(options) {
	options.animate = false;
	animationDisabled.add(options);
}

/** Change a token's movement instructions without touching the objects the caller passed in. */
function setMovement(token, options, changes) {
	options.movement = {
		...options.movement,
		[token.id]: { ...options.movement?.[token.id], ...changes },
	};
}

/** The position fields (x, y, elevation, size, shape, level) of an object; missing ones come from `fallback`. */
function pickPosition(token, source, fallback = {}) {
	const position = {};
	for (const field of token.constructor.MOVEMENT_FIELDS) position[field] = source[field] ?? fallback[field];
	return position;
}

/** The waypoints of a move with all positions filled in; a plain x / y update is a single waypoint. */
function getWaypoints(token, changed, movement, origin) {
	let waypoints = movement?.waypoints;
	if (!waypoints?.length) {
		if (!token.constructor.MOVEMENT_FIELDS.some((field) => field in changed)) return [];
		waypoints = [{ ...pickPosition(token, changed, origin), checkpoint: true }];
	}
	let previous = { ...origin, action: token.movementAction };
	return waypoints.map((waypoint) => {
		previous = {
			...waypoint,
			...pickPosition(token, waypoint, previous),
			action: waypoint.action ?? previous.action,
		};
		return previous;
	});
}

function warpTo(waypoint, action) {
	return { ...waypoint, action, explicit: true, checkpoint: true };
}

/**
 * Move waypoints outside the scene area to its edge. Tokens that start outside move freely until they come in.
 * @returns {object[]}    The same array if nothing had to change; empty if the token can't move at all
 */
function keepInsideScene(token, origin, waypoints) {
	const { x: left, y: top, width: sceneWidth, height: sceneHeight } = token.parent.dimensions.sceneRect;
	const getLimits = (position) => {
		const { width, height } = token.getSize(position);
		return { right: left + sceneWidth - width, bottom: top + sceneHeight - height };
	};
	const isInside = (position) => {
		const { right, bottom } = getLimits(position);
		return (
			position.x >= left - TOLERANCE &&
			position.y >= top - TOLERANCE &&
			position.x <= right + TOLERANCE &&
			position.y <= bottom + TOLERANCE
		);
	};

	const path = [];
	let previous = origin;
	let enforce = isInside(origin);
	let changed = false;
	for (const waypoint of waypoints) {
		let next = waypoint;
		if (isInside(waypoint)) enforce = true;
		else if (enforce) {
			changed = true;
			const { right, bottom } = getLimits(waypoint);
			next = {
				...waypoint,
				x: Math.round(Math.clamp(waypoint.x, left, Math.max(left, right))),
				y: Math.round(Math.clamp(waypoint.y, top, Math.max(top, bottom))),
				snapped: false,
			};
			if (isSamePosition(token, next, previous)) continue;
		}
		path.push(next);
		previous = next;
	}
	return changed ? path : waypoints;
}

/** Same position, up to rounding? */
function isSamePosition(token, a, b) {
	if (Math.abs(a.x - b.x) > TOLERANCE || Math.abs(a.y - b.y) > TOLERANCE) return false;
	return token.constructor.MOVEMENT_FIELDS.every((field) => field === 'x' || field === 'y' || a[field] === b[field]);
}

/**
 * Where does the path end if it goes through a wall or a floor? Foundry's own path check decides, so elevation, levels
 * and wall heights count. It also shortens paths at the canvas edge, hence the comparison with a run that ignores walls.
 * @returns {object|null}    The last waypoint, or null if no wall is in the way (or the token isn't on the canvas)
 */
function getDestinationBehindWall(token, origin, waypoints) {
	if (!token.rendered) return null;
	const options = { preview: false, ignoreCost: true };
	const start = { ...origin, action: waypoints[0].action };
	const [free] = token.object.constrainMovementPath([start, ...waypoints], { ...options, ignoreWalls: true });
	if (free.length < 2) return null;
	const [walled] = token.object.constrainMovementPath(free, { ...options, ignoreWalls: false });
	// A destination exactly on a wall is moved by a pixel; that isn't a crossing.
	if (walled.length === free.length && isSamePosition(token, walled.at(-1), free.at(-1))) return null;
	return waypoints[free.length - 2];
}
