import Settings from './settings.js';
import Constants from './constants.js';

const settings = new Settings();
const name = Constants.MODULE_NAME;

/*  Functions */
export function _preUpdateToken(tdoc, changes, options, userId) {
	// Only called from preMoveToken, whose movement always has an origin and a destination.
	const isMovementPayload = !!(changes?.destination && changes?.origin);
	const destination = isMovementPayload
		? { x: changes.destination.x, y: changes.destination.y }
		: { x: changes.x, y: changes.y };
	const origin = isMovementPayload
		? { x: changes.origin.x, y: changes.origin.y }
		: { x: tdoc.x, y: tdoc.y };

	const {
		excludedScene,
		movementSwitch,
		outOfBounds,
		debug,
		teleportKey,
		blinkKey,
	} = settings;

	if (
		(destination.x === undefined && destination.y === undefined) ||
		(destination.x == origin.x && destination.y == origin.y) ||
		options.animate == false ||
		options.action === 'displace' ||
		getMovementActionFromOptions(changes, options, tdoc) === 'displace' ||
		options.tokenwarped == true
	)
		return true;
	const isGM = game.users.get(userId)?.isGM ?? game.user?.isGM;
	const token = tdoc.object;
	const teleportAction = !isGM
		? null
		: isKeyPressed(teleportKey)
			? 'displace'
			: isKeyPressed(blinkKey, 'blinkKey')
				? 'blink'
				: null;
	const shouldInstantTeleport = teleportAction === 'displace';
	if (
		teleportAction &&
		reissueTeleportMovement({
			tdoc,
			movement: changes,
			options,
			action: teleportAction,
		})
	)
		return false;

	const isMoveOutOfBounds =
		outOfBounds &&
		!!tdoc.object &&
		positionOutOfBounds({ destination, origin, tdoc });
	if (debug)
		console.warn(`${name} settings: ||`, {
			excludedScene,
			movementSwitch,
			outOfBounds,
			debug,
			origin,
			isMoveOutOfBounds,
			destination,
			teleportAction,
		});
	// Excluded scenes keep Foundry's movement as it is: no animation changes, wall checks, bounds or speed.
	// The GM's Teleport and Blink keys above still work there.
	if (excludedScene) return true;
	const currentSegmentWaypoints = getCurrentSegmentWaypoints({
		changes,
		fallbackDestination: destination,
	});

	if (
		(destination.x !== origin.x || destination.y !== origin.y) &&
		options.animate !== false &&
		options.action !== 'displace' &&
		!options.tokenwarped
	) {
		if (shouldInstantTeleport) {
			options.animate = false;
			options.action = 'displace';
			options.tokenwarped = true;
		} else if (
			movementSwitch === 'noanimations' ||
			(isGM && movementSwitch === 'wallsblock')
		) {
			if (movementSwitch === 'noanimations') {
				options.animate = false;
				options.action = 'displace';
				options.tokenwarped = true;
			} else if (isGM && movementSwitch === 'wallsblock') {
				const coreUnconstrainedMovement = !!game.settings.get(
					'core',
					'unconstrainedMovement',
				);

				// Walls Block only applies when core unconstrained movement is ON.
				if (coreUnconstrainedMovement) {
					const crossesWall = pathCrossesWall({
						token,
						origin,
						waypoints: currentSegmentWaypoints,
					});
					// Warp: move again as one Blink to the final destination. A teleport waypoint skips the regions
					// between start and destination (Region#segmentizeMovementPath), so regions behind the wall don't
					// fire; the destination region still does, and the distance is still measured.
					if (crossesWall) {
						const clamped =
							isMoveOutOfBounds === 'outwards'
								? clampDestinationToSceneRect({ tdoc, destination })
								: null;
						if (
							reissueTeleportMovement({
								tdoc,
								movement: changes,
								options,
								action: 'blink',
								destination: clamped,
							})
						)
							return false;
						options.animate = false;
					}
				}
			}
		}
		if (!shouldInstantTeleport && isMoveOutOfBounds === 'outwards') {
			const { x, y } = clampDestinationToSceneRect({ tdoc, destination });
			const keepNoAnimation =
				options.animate === false || options.action === 'displace';
			if (isMovementPayload) {
				const remainingWaypoints = getRemainingPlannedWaypoints({
					options,
					id: tdoc.id,
					destination: changes?.destination,
				});
				const firstWaypoint = foundry.utils.duplicate(
					remainingWaypoints[0] ?? changes?.destination ?? {},
				);
				firstWaypoint.x = x;
				firstWaypoint.y = y;
				firstWaypoint.forced = true;
				firstWaypoint.explicit = true;
				firstWaypoint.checkpoint = true;

				const movementData = foundry.utils.duplicate(
					options?.movement?.[tdoc.id] ?? {},
				);
				movementData.waypoints = [
					firstWaypoint,
					...remainingWaypoints.slice(1),
				];

				const updateOptions = {
					movement: { [tdoc.id]: movementData },
				};
				if (keepNoAnimation) {
					updateOptions.animate = false;
					updateOptions.action = 'displace';
				}
				tdoc.update({}, updateOptions);
				return false;
			}

			if (options.movement?.[tdoc.id]) {
				foundry.utils.mergeObject(
					options.movement[tdoc.id],
					setLastWayPoint({ options, x, y, id: tdoc.id }),
				);
			}
			if (options._movement?.[tdoc.id]?.destination) {
				const newDestination = foundry.utils.duplicate(
					options._movement[tdoc.id].destination,
				);
				newDestination.x = x;
				newDestination.y = y;
				options._movement[tdoc.id].destination = newDestination;
			}
			foundry.utils.mergeObject(changes, { x, y }, { inPlace: true });
			options.tokenwarped = true;
			if (keepNoAnimation) {
				options.animate = false;
				options.action = 'displace';
			}
		}
		if (shouldInstantTeleport || isMoveOutOfBounds === 'both') {
			options.animate = false;
			options.action = 'displace';
			options.tokenwarped = true;
		}
		return true;
	}
}

export function _preMoveToken(tokenDocument, move, options) {
	const movementUserId = getMovementUserId(move, options);
	if (isKeyPressed(settings.disableRotationKey, 'disableRotationKey')) {
		move.autoRotate = false;
	}
	return _preUpdateToken(tokenDocument, move, options, movementUserId);
}

function getCurrentSegmentWaypoints({ changes, fallbackDestination }) {
	const passedWaypoints = changes?.passed?.waypoints;
	if (Array.isArray(passedWaypoints) && passedWaypoints.length) {
		return passedWaypoints;
	}

	if (changes?.destination) return [changes.destination];
	if (
		fallbackDestination &&
		(fallbackDestination.x !== undefined || fallbackDestination.y !== undefined)
	) {
		return [fallbackDestination];
	}

	return [];
}

/**
 * Replace a movement with a single teleport waypoint (`displace` or `blink`) to its final destination.
 * @param {object} [args.destination]  x and y to use instead of the planned final destination (scene bounds).
 */
function reissueTeleportMovement({
	tdoc,
	movement,
	options,
	action,
	destination: destinationOverride,
}) {
	const destination =
		options?.movement?.[tdoc?.id]?.waypoints?.at(-1) ??
		movement?.destination;
	if (!destination || !tdoc?.id) return false;

	const waypoint = foundry.utils.duplicate(destination);
	if (destinationOverride) {
		waypoint.x = destinationOverride.x;
		waypoint.y = destinationOverride.y;
	}
	waypoint.action = action;
	waypoint.snapped = false;
	waypoint.explicit = true;
	waypoint.checkpoint = true;
	const movementData = foundry.utils.duplicate(
		options?.movement?.[tdoc.id] ?? {},
	);
	if (options?.constrainOptions) {
		movementData.constrainOptions = foundry.utils.duplicate(
			options.constrainOptions,
		);
	}
	movementData.method ??= movement.method;
	movementData.waypoints = [waypoint];

	const updateOptions = {
		movement: {
			[tdoc.id]: movementData,
		},
		animate: false,
		action: 'displace',
		tokenwarped: true,
	};
	tdoc.update({}, updateOptions);
	return true;
}

function getRemainingPlannedWaypoints({ options, id, destination }) {
	const planned = foundry.utils.duplicate(options?.movement?.[id]?.waypoints);
	if (!Array.isArray(planned) || !planned.length) return [];

	if (!destination) return planned;
	const index = planned.findIndex((waypoint) =>
		waypointMatchesDestination(waypoint, destination),
	);
	if (index === -1) return planned;
	return planned.slice(index);
}

function pathCrossesWall({ token, origin, waypoints }) {
	if (
		!token ||
		!origin ||
		!Array.isArray(waypoints) ||
		waypoints.length === 0
	) {
		return false;
	}

	let previous = origin;
	for (const waypoint of waypoints) {
		const waypointCenter = token.getCenterPoint(waypoint);
		const previousCenter = token.getCenterPoint(previous);
		if (token.checkCollision(waypointCenter, { origin: previousCenter })) {
			return true;
		}
		previous = waypoint;
	}

	return false;
}
function setLastWayPoint({ options, x, y, id }) {
	const tokenMovementArray = foundry.utils.duplicate(
		options.movement?.[id]?.waypoints || [],
	);

	if (tokenMovementArray.length > 0) {
		const lastWaypoint = tokenMovementArray[tokenMovementArray.length - 1];
		lastWaypoint.x = x;
		lastWaypoint.y = y;
		lastWaypoint.forced = true;
	}
	return { waypoints: tokenMovementArray };
}

function isKeyPressed(key, action = 'teleportKey') {
	const { MODIFIER_CODES: CODES, MODIFIER_KEYS } =
		foundry.helpers.interaction.KeyboardManager;

	/**
	 * Track which KeyboardEvent#code presses associate with each modifier.
	 * Added support for treating Meta separate from Control.
	 * @enum {string[]}
	 */
	const MODIFIER_CODES = {
		Alt: CODES.Alt,
		Control: CODES.Control.filter((k) => k.startsWith('Control')),
		Meta: CODES.Control.filter((k) => !k.startsWith('Control')),
		Shift: CODES.Shift,
	};

	function areKeysPressed(action) {
		const activeModifiers = {};
		const addModifiers = (key) => {
			const pressed = MODIFIER_CODES[key].some((code) =>
				game.keyboard.downKeys.has(code),
			);
			activeModifiers[key] = pressed;
			MODIFIER_CODES[key].forEach((n) => (activeModifiers[n] = pressed));
		};
		addModifiers(MODIFIER_KEYS.ALT);
		addModifiers(MODIFIER_KEYS.CONTROL);
		addModifiers('Meta');
		addModifiers(MODIFIER_KEYS.SHIFT);
		return game.keybindings.get(Constants.MODULE_ID, action).some((b) => {
			if (
				game.keyboard.downKeys.has(b.key) &&
				b.modifiers.every((m) => activeModifiers[m])
			)
				return true;
			if (b.modifiers.length) return false;
			return activeModifiers[b.key];
		});
	}
	return key ? areKeysPressed(action) : false; //return false if no proper key is found.
}

function positionOutOfBounds({ destination, origin, tdoc }) {
	//positions top left
	const rect = canvas.scene.dimensions.sceneRect;
	const { h: bottom, w: right } = tdoc.object;
	const destinationOOB =
		rect.x > destination.x ||
		rect.y > destination.y ||
		rect.x + rect.width < destination.x + right ||
		rect.y + rect.height < destination.y + bottom;
	const originOOB =
		rect.x > origin.x ||
		rect.y > origin.y ||
		rect.x + rect.width < origin.x + right ||
		rect.y + rect.height < origin.y + bottom;
	return destinationOOB && originOOB
		? 'both'
		: destinationOOB && !originOOB
			? 'outwards'
			: !destinationOOB && originOOB
				? 'inwards'
				: false;
}

function clampDestinationToSceneRect({ destination, tdoc }) {
	const rect = canvas.scene.dimensions.sceneRect;
	const { h: bottom, w: right } = tdoc.object;
	return {
		x: Math.clamp(destination.x, rect.x, rect.x + rect.width - right),
		y: Math.clamp(destination.y, rect.y, rect.y + rect.height - bottom),
	};
}

function normalizeMovementAction(action) {
	if (typeof action !== 'string') return null;
	const normalized = action.trim().toLowerCase();
	return normalized.length ? normalized : null;
}

function waypointMatchesDestination(waypoint, destination) {
	if (!waypoint || !destination) return false;
	if (Number(waypoint.x) !== Number(destination.x)) return false;
	if (Number(waypoint.y) !== Number(destination.y)) return false;
	if (
		destination.elevation !== undefined &&
		waypoint.elevation !== undefined &&
		Number(waypoint.elevation) !== Number(destination.elevation)
	) {
		return false;
	}
	return true;
}

function getMovementActionFromOptions(movement, options, tdoc) {
	const id = tdoc?.id;
	const destination = movement?.destination;
	const planned = options?.movement?.[id]?.waypoints;

	if (Array.isArray(planned) && planned.length) {
		if (destination) {
			const matched = planned.find((waypoint) => {
				if (!waypointMatchesDestination(waypoint, destination)) return false;
				return normalizeMovementAction(waypoint?.action) !== null;
			});
			if (matched) return normalizeMovementAction(matched.action);
		}
	}

	const passedAction = movement?.passed?.waypoints
		?.slice()
		.reverse()
		.find(
			(waypoint) => normalizeMovementAction(waypoint?.action) !== null,
		)?.action;
	if (passedAction) return normalizeMovementAction(passedAction);

	const pendingAction = movement?.pending?.waypoints?.find(
		(waypoint) => normalizeMovementAction(waypoint?.action) !== null,
	)?.action;
	if (pendingAction) return normalizeMovementAction(pendingAction);

	if (Array.isArray(planned) && planned.length) {
		const firstPlannedAction = planned.find(
			(waypoint) => normalizeMovementAction(waypoint?.action) !== null,
		)?.action;
		if (firstPlannedAction) return normalizeMovementAction(firstPlannedAction);
	}

	return null;
}

/* -------------------------------------------- */
/*  Viewport follow                             */
/* -------------------------------------------- */

/** The token the viewport follows, and the animation frame of the follow loop. One loop per client. */
let followedToken = null;
let followFrame = null;

/**
 * Keep the viewport centered on a token while it moves. While a token is followed, other tokens moving at the same
 * time (a group move) are ignored instead of each starting a loop that pans to a different place.
 */
function startViewportFollow(token) {
	if (!token || !settings.centerViewportOnMovement) return;
	if (followFrame !== null) return;
	followedToken = token;
	let last = null;
	const step = () => {
		if (!followedToken || followedToken.destroyed) {
			followFrame = null;
			followedToken = null;
			return;
		}
		const { x, y } = followedToken.center;
		if (!last || Math.abs(last.x - x) > 0.5 || Math.abs(last.y - y) > 0.5) {
			canvas.pan({ x, y });
			last = { x, y };
		}
		followFrame = requestAnimationFrame(step);
	};
	step();
}

function stopViewportFollow(token) {
	if (followedToken !== token) return;
	if (followFrame !== null) cancelAnimationFrame(followFrame);
	followFrame = null;
	// Pan once more to the final position (also covers moves without animation).
	if (token && !token.destroyed && settings.centerViewportOnMovement)
		canvas.pan(token.center);
	followedToken = null;
}

/** moveToken: follow the moved token with the view until its animation ends (own moves only). */
export async function _followMovedToken(
	tokenDocument,
	move,
	options,
	userId,
) {
	const movementUserId = getMovementUserId(move, options, userId);

	if (movementUserId && game.user.id !== movementUserId) return;
	if (!settings.centerViewportOnMovement) return;

	const token = tokenDocument?.object;
	startViewportFollow(token);

	const movementAnimationPromise =
		token?.movementAnimationPromise ?? tokenDocument?.movementAnimationPromise;
	try {
		if (movementAnimationPromise?.then) await movementAnimationPromise;
	} finally {
		stopViewportFollow(token);
	}
}

function getMovementUserId(movement, context, user) {
	return (
		(typeof user === 'string' && user) ||
		(typeof user?.id === 'string' && user.id) ||
		(typeof context?.userId === 'string' && context.userId) ||
		(typeof context?.user === 'string' && context.user) ||
		(typeof movement?.passed?.waypoints?.[0]?.userId === 'string' &&
			movement.passed.waypoints[0].userId) ||
		(typeof movement?.history?.unrecorded?.waypoints?.[0]?.userId ===
			'string' &&
			movement.history.unrecorded.waypoints[0].userId) ||
		null
	);
}
