// WRECKYARD tuning: every number the physics, the yard and the orders share.
// One place to tune the feel: heavier gravity reads as weight, more solver passes
// read as stiffer wood. Nothing here knows about the DOM or the canvas.
export const FIELD = { width: 1280, height: 720 };
export const GROUND_Y = 648;
export const GRAVITY = 1500;
export const STEP = 1 / 60;
export const SOLVER_PASSES = 12;
export const AIR_DRAG = 0.999;
export const GROUND_FRICTION = 0.86;
export const WALL_FRICTION = 0.4;

// How far a stick may stretch before it snaps. Wood gives up first; a crate's
// frame holds longer; rope never snaps, it only goes slack.
export const BREAK_PLANK = 1.32;
export const BREAK_CRATE = 1.25;

// The build budget for each order: parts the player may still place.
export const ORDERS = [
  { id: 'topple', name: 'Topple the Tower', par: 6, goal: 'Knock every star crate off the ledge.' },
  { id: 'bridge', name: 'Bridge the Gap', par: 10, goal: 'Get the cart across the chasm.' },
  { id: 'free', name: 'Free Yard', par: 999, goal: 'Build whatever you like. No score, no rules.' },
];

// Toolbar tools, in the order the bar shows them. Costs are in parts of the budget.
export const TOOLS = [
  { id: 'plank', label: 'Plank', cost: 1, hint: 'Drag to lay a beam' },
  { id: 'crate', label: 'Crate', cost: 1, hint: 'Click to drop a crate' },
  { id: 'wheel', label: 'Wheel', cost: 1, hint: 'Click to drop a wheel' },
  { id: 'rope', label: 'Rope', cost: 1, hint: 'Click two points to tie them' },
  { id: 'ball', label: 'Ball', cost: 2, hint: 'Click to drop a heavy ball' },
  { id: 'erase', label: 'Erase', cost: 0, hint: 'Click a part to remove it' },
];

export const TOOLBAR = { y: FIELD.height - 84, height: 84, button: 76, gap: 10 };
export const PALETTE = {
  skyTop: '#2b4a6b',
  skyBottom: '#8fb4d4',
  ground: '#6b4a2f',
  groundTop: '#8a653f',
  wood: '#a4713b',
  woodDark: '#7d5427',
  woodLight: '#c08d4e',
  crate: '#b98a4a',
  crateDark: '#8a6532',
  metal: '#4a5568',
  metalLight: '#7a8aa0',
  rope: '#d8c49a',
  star: '#f5c542',
  starDark: '#c79a1e',
  ink: '#1c2430',
  paper: '#f4ead6',
  accent: '#e2725b',
  good: '#7bc47f',
};
