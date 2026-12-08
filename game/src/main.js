// THE RISO CUP — boot, fixed-step main loop and screenshot mode.
// Core gameplay modules first: flow grading, team tactics, ball physics, shot director, match engine.
import './grading.js';
import './tactics.js';
import './physics.js';
import { buildShot } from './shots.js';
import { Match } from './match.js';
import { VIEW } from './config.js';
import { Renderer } from './renderer.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const seed = (Number(params.get('seed')) >>> 0) || 1;
const shot = params.get('shot');

const stage = document.getElementById('stage');
const canvas = document.getElementById('view');
const match = new Match(seed);
const renderer = new Renderer(canvas);
const audio = new Audio();
const input = new Input(canvas, (x, y) => renderer.cam.unproject(x, y));
const hud = new Hud(restart, (i) => input.setTactic(i));

function fit() {
	const s = Math.min(window.innerWidth / VIEW.W, window.innerHeight / VIEW.H);
	stage.style.setProperty('--s', String(s));
	const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
	if (dpr !== renderer.dpr) renderer.resize();
}

function restart() {
	match.reset(seed);
	hud.hideOverlays();
	renderer.reset();
}

function dispatch(events) {
	for (const ev of events) {
		audio.play(ev);
		renderer.onEvent(ev, match);
		hud.onEvent(ev, match);
	}
}

function step(inp) {
	match.update(STEP, inp);
	dispatch(match.events.splice(0));
}

fit();
window.addEventListener('resize', fit);

if (shot) {
	// Screenshot mode: stage the moment, draw it, then stop.
	document.body.classList.add('shot');
	const ctx = {
		match, seed, cam: renderer.cam,
		step(inp) {
			step(inp);
			renderer.draw(match, STEP);
			hud.update(match, STEP);
		},
		// Deliver events staged after the last step and let their particles fly for `age` s.
		flush(age) {
			dispatch(match.events.splice(0));
			renderer.draw(match, age);
		},
	};
	buildShot(shot, ctx);
	renderer.cam.snap();
	renderer.draw(match, 0);
	hud.update(match, 0);
	document.body.dataset.shot = 'ready';
	window.__shotReady = true;
} else {
	const unlock = () => audio.unlock();
	window.addEventListener('pointerdown', unlock);
	window.addEventListener('keydown', unlock);

	let last = performance.now();
	let acc = 0;
	const frame = (now) => {
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		acc += dt;
		while (acc >= STEP) {
			const inp = input.frame(STEP);
			if (inp.mute) hud.toast(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
			if (inp.restart) restart();
			step(inp);
			acc -= STEP;
		}
		audio.setExcitement(match.crowd.excite);
		renderer.draw(match, dt);
		hud.update(match, dt);
		requestAnimationFrame(frame);
	};
	requestAnimationFrame(frame);
}
