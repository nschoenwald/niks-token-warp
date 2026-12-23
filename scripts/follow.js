import { SETTINGS, getSetting } from './settings.js';

/** The token the view follows, its latest move and the animation frame of the loop. One loop per client. */
let followed = null;
let latestMove = null;
let frame = null;

/**
 * moveToken: keep the view centered on a token this user moves until its last move has ended. While a token is
 * followed, other tokens moving at the same time (a group move) are ignored instead of pulling the view elsewhere.
 */
export async function followMovedToken(tokenDocument, movement, options, user) {
	if (!user?.isSelf || !getSetting(SETTINGS.FOLLOW)) return;
	const token = tokenDocument.object;
	if (!token || (followed && followed !== token)) return;

	followed = token;
	latestMove = movement;
	if (frame === null) follow();
	try {
		await token.movementAnimationPromise;
	} finally {
		// Moves can overlap (holding an arrow key, legs of a split path): only the latest one ends the following.
		if (followed === token && latestMove === movement) stop();
	}
}

function follow() {
	let last = null;
	const step = () => {
		if (!followed || followed.destroyed || !getSetting(SETTINGS.FOLLOW)) return reset();
		const { x, y } = followed.center;
		if (!last || Math.abs(last.x - x) > 0.5 || Math.abs(last.y - y) > 0.5) {
			canvas.pan({ x, y });
			last = { x, y };
		}
		frame = requestAnimationFrame(step);
	};
	step();
}

function stop() {
	// Pan once more to the final position (also covers moves without animation).
	if (!followed.destroyed && getSetting(SETTINGS.FOLLOW)) canvas.pan(followed.center);
	if (frame !== null) cancelAnimationFrame(frame);
	reset();
}

function reset() {
	followed = null;
	latestMove = null;
	frame = null;
}
