// THE RISO CUP — boot, poster menu (CUP TOURNAMENT / QUICK MATCH), fixed-step loop, screenshot mode.
// Core depth first: the 8-club cup, team tactics + formations, set pieces, penalties, match engine.
import { Cup, applyClub } from './tournament.js';
import './tactics.js';
import './setpieces.js';
import './shootout.js';
import { Match } from './match.js';
import './grading.js';
import './physics.js';
import { buildShot } from './shots.js';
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
const cup = new Cup(seed);
const renderer = new Renderer(canvas);
const audio = new Audio();
const input = new Input(canvas, (x, y) => renderer.cam.unproject(x, y));
const hud = new Hud({ restart: next, tactic: (i) => input.setTactic(i), form: (i) => input.setForm(i), begin });
let mode = null, cups = 0; // mode: null = menu, 'cup' or 'quick'

function fit() {
	const s = Math.min(window.innerWidth / VIEW.W, window.innerHeight / VIEW.H);
	stage.style.setProperty('--s', String(s));
	const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
	if (dpr !== renderer.dpr) renderer.resize();
}

// (Re)start the current fixture: cup ties are knockouts against the bracket opponent.
function restart() {
	const inCup = mode === 'cup';
	applyClub(match, 1, inCup ? cup.opponent : 1);
	match.knockout = inCup;
	match.reset(seed + (inCup ? cup.round * 977 : 0));
	hud.fixture(match, inCup ? cup : null);
	hud.hideOverlays();
	renderer.reset();
}

function begin(m) {
	mode = m;
	cup.reset(seed + 31 * cups++);
	hud.menu(false);
	restart();
}

// Full-time continue: next cup round, or back to the poster menu once the cup is decided.
function next() {
	if (mode === 'cup' && match.state === 'fulltime') {
		if (!cup.alive || cup.champion >= 0) { mode = null; hud.hideOverlays(); hud.menu(true, cup); return; }
		cup.advance();
	}
	restart();
}

function dispatch(events) {
	for (const ev of events) {
		if (ev.type === 'fulltime' && mode === 'cup') cup.record(ev.summary.score, ev.summary.pens);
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
	document.body.classList.add('shot');
	mode = 'cup';
	const ctx = {
		match, seed, cup, hud, cam: renderer.cam,
		fixture(ci, round) {
			cup.round = round;
			applyClub(match, 1, ci);
			match.knockout = true;
			hud.fixture(match, cup);
		},
		step(inp) {
			step(inp);
			renderer.draw(match, STEP);
			hud.update(match, STEP);
		},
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
	applyClub(match, 1, 1);
	hud.fixture(match, null);
	hud.menu(true, cup);

	let last = performance.now();
	let acc = 0;
	const frame = (now) => {
		const dt = Math.min(0.1, (now - last) / 1000);
		last = now;
		acc += dt;
		while (acc >= STEP) {
			const inp = input.frame(STEP);
			acc -= STEP;
			if (inp.mute) hud.toast(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
			if (!mode) {
				if (inp.cup || inp.enter) begin(inp.cup ? 'cup' : 'quick');
				continue;
			}
			if (inp.restart || (inp.enter && match.state === 'fulltime')) { next(); continue; }
			step(inp);
		}
		audio.setExcitement(match.crowd.excite);
		renderer.draw(match, dt);
		hud.update(match, dt);
		requestAnimationFrame(frame);
	};
	requestAnimationFrame(frame);
}
