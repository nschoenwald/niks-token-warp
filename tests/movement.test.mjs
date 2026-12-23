import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { TokenDocument, downKeys, pans, reset, runFrame, scene, settings, user, walls } from './foundry.mjs';
import { adjustMovement, keepRotation, wrapTokenUpdates } from '../scripts/movement.js';
import { followMovedToken } from '../scripts/follow.js';
import { migrate } from '../scripts/migration.js';

beforeEach(reset);

const at = (x, y, rest = {}) => ({ x, y, action: 'walk', ...rest });
const drag = (paths, rest = {}) => ({
	method: 'dragging',
	constrainOptions: { ignoreWalls: true, ignoreCost: true },
	movement: Object.fromEntries(Object.entries(paths).map(([id, waypoints]) => [id, { waypoints }])),
	...rest,
});
const xy = (options, id = 'A') => options.movement[id].waypoints.map(({ x, y }) => [x, y]);

test('a move inside the scene is not touched', () => {
	const options = drag({ A: [at(1500, 1500)] });
	const { movement } = options;
	adjustMovement(new TokenDocument('A', 1200, 1500), {}, options);
	assert.equal(options.movement, movement);
	assert.equal('animate' in options, false);
});

test('scene bounds: keeps the route and the options, stops at the edge', () => {
	const waypoints = [at(1500, 1100), at(1800, 1100), at(2300, 1500)];
	const options = drag({ A: waypoints });
	adjustMovement(new TokenDocument('A', 1200, 1500), {}, options);
	assert.deepEqual(xy(options), [[1500, 1100], [1800, 1100], [1900, 1500]]);
	assert.equal(options.method, 'dragging');
	assert.equal(options.constrainOptions.ignoreWalls, true);
	assert.equal('animate' in options, false);
	assert.equal(waypoints[2].x, 2300, "the caller's waypoints stay as they are");
});

test('scene bounds: every token of a group, also without animations', () => {
	settings.defaultTokenAnimationSwitch = 'noanimations';
	const options = drag({ A: [at(2300, 1500)], B: [at(2300, 1600)] });
	adjustMovement(new TokenDocument('A', 1500, 1500), {}, options);
	adjustMovement(new TokenDocument('B', 1500, 1600), {}, options);
	assert.deepEqual([xy(options, 'A'), xy(options, 'B')], [[[1900, 1500]], [[1900, 1600]]]);
	assert.equal(options.animate, false);
	assert.equal('action' in options, false, "Foundry's own operation action");
});

test('scene bounds: plain x / y update', () => {
	const options = {};
	adjustMovement(new TokenDocument('A', 1500, 1500), { x: 900 }, options);
	assert.deepEqual(xy(options), [[1000, 1500]]);
});

test('scene bounds: an arrow key at the edge does nothing', () => {
	const options = { movement: { A: { waypoints: [at(2000, 1500)], method: 'keyboard' } } };
	const changed = { _id: 'A', x: 2000 };
	adjustMovement(new TokenDocument('A', 1900, 1500), changed, options);
	assert.deepEqual(xy(options), []);
	assert.deepEqual(changed, { _id: 'A' });
});

test('scene bounds: tokens outside move freely and animated until they come in', () => {
	const token = new TokenDocument('A', 500, 1500);
	const outside = drag({ A: [at(700, 1500)] });
	adjustMovement(token, {}, outside);
	assert.deepEqual(xy(outside), [[700, 1500]]);
	assert.equal('animate' in outside, false);
	const through = drag({ A: [at(1500, 1500), at(700, 1500)] });
	adjustMovement(token, {}, through);
	assert.deepEqual(xy(through), [[1500, 1500], [1000, 1500]]);
});

test('scene bounds: rounded positions at the edge count as inside', () => {
	const options = drag({ A: [at(2300, 1500)] });
	adjustMovement(new TokenDocument('A', 1900.6, 1500), {}, options);
	assert.deepEqual(xy(options), []);
});

test('walls block: warps to the final destination, inside the scene', () => {
	settings.defaultTokenAnimationSwitch = 'wallsblock';
	walls.push({ x: 1600, top: Infinity });
	const options = drag({ A: [at(1400, 1500), at(2300, 1500)] });
	adjustMovement(new TokenDocument('A', 1200, 1500), {}, options);
	assert.deepEqual(xy(options), [[1900, 1500]]);
	assert.equal(options.movement.A.waypoints[0].action, 'blink');
	assert.equal(options.animate, false);
});

test('walls block: only the token that crosses the wall warps', () => {
	settings.defaultTokenAnimationSwitch = 'wallsblock';
	walls.push({ x: 1600, top: Infinity });
	const options = drag({ A: [at(1800, 1500)], B: [at(1300, 1500)] });
	adjustMovement(new TokenDocument('A', 1200, 1500), {}, options);
	adjustMovement(new TokenDocument('B', 1200, 1500), {}, options);
	assert.equal(options.movement.A.waypoints[0].action, 'blink');
	assert.equal(options.movement.B.waypoints[0].action, 'walk');
	assert.equal('animate' in options, false);
});

test('walls block: flying over a wall, constrained moves and players are left alone', () => {
	settings.defaultTokenAnimationSwitch = 'wallsblock';
	walls.push({ x: 1600, top: 10 });
	const token = new TokenDocument('A', 1200, 1500);
	token._source.elevation = 20;
	const over = drag({ A: [at(1800, 1500)] });
	adjustMovement(token, {}, over);
	assert.equal(over.movement.A.waypoints[0].action, 'walk');

	token._source.elevation = 0;
	const constrained = drag({ A: [at(1800, 1500)] }, { constrainOptions: { ignoreWalls: false } });
	adjustMovement(token, {}, constrained);
	assert.equal(constrained.movement.A.waypoints[0].action, 'walk');

	user.isGM = false;
	const player = drag({ A: [at(1800, 1500)] });
	adjustMovement(token, {}, player);
	assert.equal(player.movement.A.waypoints[0].action, 'walk');
});

test('Teleport and Blink keys: one waypoint, also outside and on excluded scenes, for the GM only', () => {
	scene.excluded = true;
	for (const [key, action] of [['KeyT', 'displace'], ['ControlLeft', 'blink'], ['ControlRight', 'blink']]) {
		downKeys.clear();
		downKeys.add(key);
		const options = drag({ A: [at(1500, 1500), at(2300, 1500)] }, { constrainOptions: { ignoreWalls: false } });
		adjustMovement(new TokenDocument('A', 1200, 1500), {}, options);
		assert.deepEqual(xy(options), [[2300, 1500]]);
		assert.equal(options.movement.A.waypoints[0].action, action);
		assert.equal(options.movement.A.constrainOptions.ignoreWalls, true);
		assert.equal(options.animate, false);
	}
	user.isGM = false;
	const options = drag({ A: [at(1500, 1500)] });
	adjustMovement(new TokenDocument('A', 1200, 1500), {}, options);
	assert.equal(options.movement.A.waypoints[0].action, 'walk');
});

test('left alone: excluded scenes, undo, planning, displace, animate: false, elevation only', () => {
	settings.defaultTokenAnimationSwitch = 'noanimations';
	const token = new TokenDocument('A', 1200, 1500);
	const check = (options, changed = {}) => {
		const { movement, animate } = options;
		adjustMovement(token, changed, options);
		assert.equal(options.movement, movement);
		assert.equal(options.animate, animate);
	};
	const path = { A: [at(2300, 1500)] };
	check(drag(path, { isUndo: true }));
	check(drag(path, { planned: true }));
	check(drag(path, { animate: false }));
	check(drag({ A: [at(2300, 1500, { action: 'displace' })] }));
	check({}, { elevation: 10 });
	check({}, { name: 'x' });
	scene.excluded = true;
	check(drag(path));
});

test('the wrapper passes everything on, even if the rules fail', async (t) => {
	const error = t.mock.method(console, 'error', () => {});
	wrapTokenUpdates();
	const changed = {};
	const options = drag({ A: [at(2300, 1500)] });
	await new TokenDocument('A', 1200, 1500)._preUpdate(changed, options, user);
	assert.deepEqual(xy(options), [[1900, 1500]]);
	const broken = new TokenDocument('A', 1200, 1500);
	broken.getSize = () => { throw new Error('test'); };
	await broken._preUpdate(changed, drag({ A: [at(2300, 1500)] }), user);
	assert.equal(TokenDocument.received.length, 2);
	assert.equal(TokenDocument.received[0][2], user);
	assert.equal(error.mock.callCount(), 1);
});

test('rotation key', () => {
	const movement = { autoRotate: true };
	keepRotation(null, movement);
	assert.equal(movement.autoRotate, true);
	downKeys.add('KeyR');
	keepRotation(null, movement);
	assert.equal(movement.autoRotate, false);
});

test('following lasts until the latest of overlapping moves ends', async () => {
	const token = new TokenDocument('A', 0, 0);
	const [first, second] = [Promise.withResolvers(), Promise.withResolvers()];
	token.object.movementAnimationPromise = first.promise;
	const one = followMovedToken(token, {}, {}, user);
	token.object.movementAnimationPromise = second.promise;
	const two = followMovedToken(token, {}, {}, user);
	first.resolve();
	await one;
	token.object.center = { x: 300, y: 0 };
	runFrame();
	assert.deepEqual(pans.at(-1), { x: 300, y: 0 });
	second.resolve();
	await two;
	const count = pans.length;
	token.object.center = { x: 600, y: 0 };
	runFrame();
	assert.equal(pans.length, count);
});

test('excluded scenes move from the setting to the scenes', async () => {
	const updates = [];
	globalThis.Scene = { updateDocuments: async (data) => updates.push(...data) };
	game.scenes = new Map([['a', {}], ['b', {}]]);
	settings.excludedScenes = 'Scene.a; b;gone;a';
	await migrate();
	const flag = 'flags.niks-token-warp.excluded';
	assert.deepEqual(updates, [{ _id: 'a', [flag]: true }, { _id: 'b', [flag]: true }]);
	assert.equal(settings.excludedScenes, '');
});
