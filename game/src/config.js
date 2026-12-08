// THE RISO CUP — static tuning data for the 6-a-side Risograph Edition.
// World units are metres. x runs along the pitch (AKANE attacks +x), y runs across it
// (0 = far touchline, PITCH.W = near touchline), z is height above the grass.

export const VIEW = { W: 1280, H: 800 };
export const FONT = 'Impact, Haettenschweiler, "Arial Narrow Bold", "Liberation Sans Narrow", "DejaVu Sans Condensed", sans-serif';
export const MONO = '"Courier New", Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';

// Risograph drums: paper, black ink and four spot colours. MIS = colour-drum misregistration (px).
export const INK = '#14181F', PAPER = '#F4EFE2', RED = '#E63928', INDIGO = '#1A2B6D', YEL = '#F4C430';
// v5.1 kit inks: hot vermilion vs lemon yellow with cobalt trim, split hard against the teal turf.
export const KRED = '#FF3B28', KYEL = '#FFE033', COBALT = '#1F49C7', WHITE = '#FFFFFF';
export const TEAL = '#3A937C', TEAL2 = '#328570', TEAL_D = '#0F5F52';
export const MIS = { x: 2.4, y: 1.6 };

export const PITCH = { L: 56, W: 36, goalW: 6, goalH: 2.3, goalD: 1.9, boxD: 9, boxW: 20, areaD: 3.4, areaW: 10, spot: 7, circleR: 5.2, postR: 0.075 };
export const GOAL_Y0 = PITCH.W / 2 - PITCH.goalW / 2;
export const GOAL_Y1 = PITCH.W / 2 + PITCH.goalW / 2;

// Poster camera behind the near touchline; xs widens the frame so the pitch spans the full stage.
export const CAMERA = { focal: 2074, height: 106.7, nearDist: 108, horizon: -1334, cx: 640, lookX: 28, zScale: 1.6, xs: 1.07 };
export const SHOTS = { wide: 1, goalZoom: 1.45, pressZoom: 1.35 };

// Sweet spot = golden window of the shot charge ring, which fills in chargeTime seconds.
export const FLOW = { chargeTime: 0.6, sweet: [0.7, 0.9], sweetSpeed: 1.18, chain: 3, clutchMinute: 85, fireTime: 9 };

export const PHYS = { gravity: 9.81, ballR: 0.22, airDrag: 0.011, rollDecel: 1.6, rollDamp: 0.55, bounce: 0.56, bounceFriction: 0.86, magnus: 0.045, spinDecay: 0.6, postBounce: 0.72, netCatch: 0.18 };
export const PLAYER = { speed: 6.4, sprint: 8.7, accel: 26, control: 0.9, dribbleGap: 0.62, staminaSprint: 0.07, staminaPress: 0.04, staminaRegen: 0.03, kickLock: 0.32, lunge: 0.38 };
// skill[team]: AKANE's keeper a touch sharper, AIRO's a touch slower, so the shot duel stays fair.
export const KEEPER = { reaction: 0.17, dive: 5.4, reach: 0.9, diveReach: 1.3, catchSpeed: 19, skill: [1.08, 0.9] };
export const MATCH = { realSeconds: 150, minutes: 90, goalCelebration: 4.2, slowMo: 0.3, slowMoTime: 1.3, restartDelay: 0.9, autoRestart: 2.6, halfTimePause: 2.8 };

// Roster order is fixed: GK, LCB, RCB, LM, RM, ST (index 5 takes kick-offs).
export const TEAMS = [
	{
		id: 'AKN', name: 'AKANE SC', short: 'AKANE',
		primary: KRED, secondary: WHITE, shorts: WHITE, socks: KRED, num: WHITE, keeper: '#3FD8F0', keeperShorts: INK,
		roster: [
			{ num: 1, name: 'Ren Kurosawa', role: 'GK' }, { num: 4, name: 'Daichi Mori', role: 'LCB' }, { num: 3, name: 'Sota Hayama', role: 'RCB' },
			{ num: 8, name: 'Yuki Asano', role: 'LM' }, { num: 10, name: 'Kaito Hinata', role: 'RM' }, { num: 9, name: 'Haru Tsubaki', role: 'ST' },
		],
	},
	{
		id: 'AIR', name: 'AIRO FC', short: 'AIRO',
		primary: KYEL, secondary: COBALT, shorts: WHITE, socks: COBALT, num: COBALT, keeper: '#C77DDB', keeperShorts: INDIGO,
		roster: [
			{ num: 1, name: 'Shin Ogawa', role: 'GK' }, { num: 5, name: 'Kenta Iwai', role: 'LCB' }, { num: 2, name: 'Ryo Saeki', role: 'RCB' },
			{ num: 6, name: 'Taku Fujimoto', role: 'LM' }, { num: 11, name: 'Jun Kanda', role: 'RM' }, { num: 7, name: 'Masa Odagiri', role: 'ST' },
		],
	},
];

export const ROLE_LABEL = { GK: 'Goalkeeper', LCB: 'Left Back', RCB: 'Right Back', LM: 'Left Mid', RM: 'Right Mid', ST: 'Striker' };
// Line of each role: 0 keeper, 1 defence, 2 midfield, 3 attack.
export const ROLE_LINE = { GK: 0, LCB: 1, RCB: 1, LM: 2, RM: 2, ST: 3 };

// Formation anchors [fx from own goal line, fy across]: `def` without the ball, `att` with it.
export const TACTICS = [
	{
		key: 'balanced', label: 'BALANCED', shape: '2-2-1', press: 1, pressRange: 13, runRate: 0.5, passBias: 0,
		def: { LCB: [0.18, 0.3], RCB: [0.18, 0.7], LM: [0.38, 0.22], RM: [0.38, 0.78], ST: [0.55, 0.5] },
		att: { LCB: [0.36, 0.28], RCB: [0.36, 0.72], LM: [0.62, 0.18], RM: [0.62, 0.82], ST: [0.82, 0.46] },
	},
	{
		key: 'press', label: 'HI-PRESS', shape: '2-2-1', press: 2, pressRange: 26, runRate: 0.65, passBias: 0.1,
		def: { LCB: [0.34, 0.3], RCB: [0.34, 0.7], LM: [0.55, 0.2], RM: [0.55, 0.8], ST: [0.74, 0.5] },
		att: { LCB: [0.46, 0.28], RCB: [0.46, 0.72], LM: [0.7, 0.16], RM: [0.7, 0.84], ST: [0.86, 0.46] },
	},
	{
		key: 'counter', label: 'COUNTER', shape: '3-1-1', press: 1, pressRange: 8, runRate: 0.9, passBias: 0.35,
		def: { LCB: [0.15, 0.34], RCB: [0.15, 0.66], LM: [0.22, 0.16], RM: [0.32, 0.6], ST: [0.52, 0.4] },
		att: { LCB: [0.3, 0.34], RCB: [0.3, 0.68], LM: [0.6, 0.14], RM: [0.56, 0.62], ST: [0.88, 0.4] },
	},
	{
		key: 'low', label: 'LOW BLOCK', shape: '4-1', press: 1, pressRange: 7, runRate: 0.4, passBias: -0.1,
		def: { LCB: [0.1, 0.36], RCB: [0.1, 0.64], LM: [0.2, 0.18], RM: [0.2, 0.82], ST: [0.38, 0.5] },
		att: { LCB: [0.28, 0.32], RCB: [0.28, 0.68], LM: [0.5, 0.18], RM: [0.5, 0.82], ST: [0.74, 0.5] },
	},
];

export const BOARDS = ['AKANE', 'RISO', 'AIRO', 'PRINT'];
