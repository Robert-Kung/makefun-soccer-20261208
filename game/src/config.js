// Floodlight Pitch: Night Cup — static tuning data.
// World units are metres. x runs along the pitch (SOL attacks +x), y runs across it
// (0 = far touchline, PITCH.W = near touchline), z is height above the grass.

export const VIEW = { W: 1280, H: 800 };
export const FONT = '"Bahnschrift", "Arial Narrow", "Roboto Condensed", "Segoe UI", Arial, sans-serif';

export const PITCH = {
  L: 64,
  W: 40,
  goalW: 6.2,
  goalH: 2.3,
  goalD: 1.9,
  boxD: 10,
  boxW: 22,
  areaD: 3.6,
  areaW: 11,
  spot: 8,
  circleR: 6,
  cornerR: 0.9,
  postR: 0.075,
};
export const GOAL_Y0 = PITCH.W / 2 - PITCH.goalW / 2;
export const GOAL_Y1 = PITCH.W / 2 + PITCH.goalW / 2;

// Broadcast camera behind the near touchline. zScale exaggerates heights (goals, ball flight)
// to match the stylised 2.5-head players. Shots: wide, goalZoom, pressZoom.
export const CAMERA = { focal: 2074, height: 106.7, nearDist: 108, horizon: -1334, cx: 640, lookX: 32, zScale: 1.6 };
export const SHOTS = { wide: 1, goalZoom: 1.45, pressZoom: 1.35 };

// Night Cup: Spotlight systems. Sweet spot = golden window of the shot charge ring.
export const FLOW = { sweet: [0.72, 0.88], sweetSpeed: 1.18, chain: 3, clutchMinute: 85, fireTime: 9 };

export const PHYS = {
  gravity: 9.81,
  ballR: 0.22,
  airDrag: 0.011,
  rollDecel: 1.6,
  rollDamp: 0.55,
  bounce: 0.56,
  bounceFriction: 0.86,
  magnus: 0.045,
  spinDecay: 0.6,
  postBounce: 0.72,
  netCatch: 0.18,
};

export const PLAYER = {
  speed: 6.4,
  sprint: 8.7,
  accel: 26,
  control: 0.9,
  dribbleGap: 0.62,
  staminaSprint: 0.055,
  staminaPress: 0.03,
  staminaRegen: 0.03,
  kickLock: 0.32,
  lunge: 0.38,
};

export const KEEPER = { reaction: 0.17, dive: 5.4, reach: 0.9, diveReach: 1.3, catchSpeed: 19 };

export const MATCH = {
  realSeconds: 150,
  minutes: 90,
  goalCelebration: 4.2,
  slowMo: 0.3,
  slowMoTime: 1.3,
  restartDelay: 0.9,
  autoRestart: 2.6,
  halfTimePause: 2.8,
};

export const TEAMS = [
  {
    id: 'SOL',
    name: 'SOLARIS FC',
    city: 'Ember Bay',
    primary: '#FF4D2E',
    secondary: '#FFD166',
    shorts: '#2A0F0A',
    keeper: '#2EE59D',
    keeperTrim: '#0C3B2A',
    fans: ['#FF4D2E', '#FFD166', '#E23A1F', '#FF7A45', '#FFE29A'],
    roster: [
      { num: 1, name: 'Brann Okoro', role: 'GK' },
      { num: 5, name: 'Teo Valdis', role: 'DEF' },
      { num: 8, name: 'Mika Sunder', role: 'MIDL' },
      { num: 10, name: 'Lior Castane', role: 'MIDR' },
      { num: 9, name: 'Ezra Blaze', role: 'FWD' },
    ],
  },
  {
    id: 'GLA',
    name: 'GLACIER XI',
    city: 'Nordhavn',
    primary: '#00D4FF',
    secondary: '#0B2545',
    shorts: '#E8F7FF',
    keeper: '#B78CFF',
    keeperTrim: '#2B1653',
    fans: ['#00D4FF', '#0B2545', '#7FE8FF', '#1F6FB2', '#E8F7FF'],
    roster: [
      { num: 1, name: 'Halvard Rime', role: 'GK' },
      { num: 4, name: 'Sven Ostrand', role: 'DEF' },
      { num: 6, name: 'Niko Frost', role: 'MIDL' },
      { num: 11, name: 'Aksel Vinter', role: 'MIDR' },
      { num: 7, name: 'Joren Kald', role: 'FWD' },
    ],
  },
];

export const ROLE_LABEL = { GK: 'Goalkeeper', DEF: 'Centre Back', MIDL: 'Left Mid', MIDR: 'Right Mid', FWD: 'Striker' };

// Formation anchors as fractions of the pitch from the team's own goal line (fx) and across (fy).
// `def` is the shape without the ball, `att` with it. press = players that close down the carrier.
export const TACTICS = [
  {
    key: 'balanced',
    label: 'BALANCED',
    blurb: 'Compact 1-2-1, measured build-up',
    press: 1,
    pressRange: 15,
    runRate: 0.5,
    passBias: 0.0,
    def: { DEF: [0.17, 0.5], MIDL: [0.34, 0.27], MIDR: [0.34, 0.73], FWD: [0.52, 0.5] },
    att: { DEF: [0.36, 0.5], MIDL: [0.6, 0.24], MIDR: [0.6, 0.76], FWD: [0.8, 0.5] },
  },
  {
    key: 'press',
    label: 'HIGH PRESS',
    blurb: 'Two-man pinch, high stamina cost',
    press: 2,
    pressRange: 30,
    runRate: 0.65,
    passBias: 0.1,
    def: { DEF: [0.33, 0.5], MIDL: [0.56, 0.3], MIDR: [0.56, 0.7], FWD: [0.74, 0.5] },
    att: { DEF: [0.46, 0.5], MIDL: [0.68, 0.25], MIDR: [0.68, 0.75], FWD: [0.85, 0.5] },
  },
  {
    key: 'counter',
    label: 'COUNTER',
    blurb: 'Deep block, direct through balls',
    press: 1,
    pressRange: 9,
    runRate: 0.9,
    passBias: 0.35,
    def: { DEF: [0.13, 0.5], MIDL: [0.25, 0.32], MIDR: [0.25, 0.68], FWD: [0.5, 0.5] },
    att: { DEF: [0.3, 0.5], MIDL: [0.56, 0.2], MIDR: [0.56, 0.8], FWD: [0.88, 0.5] },
  },
];

export const BOARDS = ['NIGHT CUP', 'SOLARIS ARENA', 'PITCH LAB', 'GLACIER XI', 'NIGHT CUP', 'PITCH LAB'];
