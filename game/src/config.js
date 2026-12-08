// Floodlight Pitch: Night Cup — static tuning data for the 7-a-side Spotlight Edition.
// World units are metres. x runs along the pitch (SOL attacks +x), y runs across it
// (0 = far touchline, PITCH.W = near touchline), z is height above the grass.

export const VIEW = { W: 1280, H: 800 };
export const FONT = '"Bahnschrift", "Arial Narrow", "Roboto Condensed", "Segoe UI", Arial, sans-serif';

export const PITCH = { L: 64, W: 40, goalW: 6.2, goalH: 2.3, goalD: 1.9, boxD: 10, boxW: 22, areaD: 3.6, areaW: 11, spot: 8, circleR: 6, postR: 0.075 };
export const GOAL_Y0 = PITCH.W / 2 - PITCH.goalW / 2;
export const GOAL_Y1 = PITCH.W / 2 + PITCH.goalW / 2;

// Broadcast camera behind the near touchline; zScale exaggerates heights for 2.5D players.
export const CAMERA = { focal: 2074, height: 106.7, nearDist: 108, horizon: -1334, cx: 640, lookX: 32, zScale: 1.6 };
export const SHOTS = { wide: 1, goalZoom: 1.45, pressZoom: 1.35 };

// Night Cup: Spotlight systems. Sweet spot = golden window of the shot charge ring.
export const FLOW = { sweet: [0.72, 0.88], sweetSpeed: 1.18, chain: 3, clutchMinute: 85, fireTime: 9 };

export const PHYS = { gravity: 9.81, ballR: 0.22, airDrag: 0.011, rollDecel: 1.6, rollDamp: 0.55, bounce: 0.56, bounceFriction: 0.86, magnus: 0.045, spinDecay: 0.6, postBounce: 0.72, netCatch: 0.18 };
export const PLAYER = { speed: 6.4, sprint: 8.7, accel: 26, control: 0.9, dribbleGap: 0.62, staminaSprint: 0.07, staminaPress: 0.04, staminaRegen: 0.03, kickLock: 0.32, lunge: 0.38 };
export const KEEPER = { reaction: 0.17, dive: 5.4, reach: 0.9, diveReach: 1.3, catchSpeed: 19 };
export const MATCH = { realSeconds: 150, minutes: 90, goalCelebration: 4.2, slowMo: 0.3, slowMoTime: 1.3, restartDelay: 0.9, autoRestart: 2.6, halfTimePause: 2.8 };

// Roster order is fixed: GK, LCB, RCB, LM, RM, ST, CF (index 5 takes kick-offs).
export const TEAMS = [
	{
		id: 'SOL', name: 'SOLARIS FC', short: 'SOLARIS',
		primary: '#FF4D2E', secondary: '#FFD166', shorts: '#2A0F0A', socks: '#FFD166', boots: '#F2F4F8',
		keeper: '#2EE59D', keeperTrim: '#0C3B2A',
		roster: [
			{ num: 1, name: 'Brann Okoro', role: 'GK' }, { num: 5, name: 'Teo Valdis', role: 'LCB' }, { num: 3, name: 'Idris Calder', role: 'RCB' },
			{ num: 8, name: 'Mika Sunder', role: 'LM' }, { num: 10, name: 'Lior Castane', role: 'RM' }, { num: 9, name: 'Ezra Blaze', role: 'ST' },
			{ num: 11, name: 'Nico Ardent', role: 'CF' },
		],
	},
	{
		id: 'GLA', name: 'GLACIER XI', short: 'GLACIER',
		primary: '#00D4FF', secondary: '#0B2545', shorts: '#E8F7FF', socks: '#0B2545', boots: '#7FE8FF',
		keeper: '#B78CFF', keeperTrim: '#2B1653',
		roster: [
			{ num: 1, name: 'Halvard Rime', role: 'GK' }, { num: 4, name: 'Sven Ostrand', role: 'LCB' }, { num: 2, name: 'Pell Isberg', role: 'RCB' },
			{ num: 6, name: 'Niko Frost', role: 'LM' }, { num: 11, name: 'Aksel Vinter', role: 'RM' }, { num: 7, name: 'Joren Kald', role: 'ST' },
			{ num: 9, name: 'Tarn Hagle', role: 'CF' },
		],
	},
];

export const ROLE_LABEL = { GK: 'Goalkeeper', LCB: 'Centre Back', RCB: 'Centre Back', LM: 'Left Mid', RM: 'Right Mid', ST: 'Striker', CF: '2nd Striker' };
// Line of each role: 0 keeper, 1 defence, 2 midfield, 3 attack.
export const ROLE_LINE = { GK: 0, LCB: 1, RCB: 1, LM: 2, RM: 2, ST: 3, CF: 3 };

// Formation anchors [fx from own goal line, fy across]: `def` without the ball, `att` with it.
// Every pair of anchors stays 9 m+ apart so fourteen players never stack.
export const TACTICS = [
	{
		key: 'balanced', label: 'BALANCED', shape: '2-2-2', press: 1, pressRange: 15, runRate: 0.5, passBias: 0,
		def: { LCB: [0.17, 0.33], RCB: [0.17, 0.67], LM: [0.35, 0.2], RM: [0.35, 0.8], CF: [0.48, 0.6], ST: [0.55, 0.38] },
		att: { LCB: [0.36, 0.32], RCB: [0.36, 0.68], LM: [0.6, 0.16], RM: [0.6, 0.84], CF: [0.7, 0.6], ST: [0.82, 0.4] },
	},
	{
		key: 'press', label: 'HIGH PRESS', shape: '2-3-1', press: 2, pressRange: 30, runRate: 0.65, passBias: 0.1,
		def: { LCB: [0.32, 0.33], RCB: [0.32, 0.67], LM: [0.52, 0.18], RM: [0.52, 0.82], CF: [0.56, 0.5], ST: [0.74, 0.5] },
		att: { LCB: [0.45, 0.33], RCB: [0.45, 0.67], LM: [0.68, 0.16], RM: [0.68, 0.84], CF: [0.7, 0.5], ST: [0.86, 0.46] },
	},
	{
		key: 'counter', label: 'COUNTER', shape: '3-1-2', press: 1, pressRange: 9, runRate: 0.9, passBias: 0.35,
		def: { LM: [0.16, 0.2], LCB: [0.13, 0.45], RCB: [0.15, 0.72], RM: [0.28, 0.56], CF: [0.48, 0.66], ST: [0.52, 0.36] },
		att: { LM: [0.56, 0.14], LCB: [0.28, 0.4], RCB: [0.3, 0.7], RM: [0.52, 0.6], CF: [0.78, 0.64], ST: [0.88, 0.38] },
	},
];

export const BOARDS = ['NIGHT CUP', 'SOLARIS ARENA', 'PITCH LAB', 'GLACIER XI', 'NIGHT CUP', 'PITCH LAB'];
