// CRASHPAD — configuration: canvas, physics constants, palette, part and order definitions.
// One job: every tunable number lives here, so the rest of the game reads, never guesses.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 648;
export const GRAVITY = 0.55;
export const AIR_DRAG = 0.999;
export const SOLVER_ITERATIONS = 10;
export const STEP_MS = 1000 / 60;

// Palette: a dusk junkyard — warm sky, rusted steel, pine planks, hazard yellow.
export const PALETTE = {
  skyTop: '#2b3a67',
  skyMid: '#7a5a7e',
  skyLow: '#e08a4c',
  sun: '#ffd27a',
  ground: '#4a3423',
  groundTop: '#6b4a2f',
  dirt: '#7a5a38',
  steel: '#5a6b7a',
  steelDark: '#3c4a57',
  wood: '#b07a3e',
  woodDark: '#7d5527',
  woodLight: '#d99a55',
  rope: '#c9a86a',
  spring: '#e8b93c',
  rubber: '#2e2a26',
  ball: '#e4572e',
  pad: '#37b6a9',
  padEdge: '#1f7a70',
  star: '#ffd94a',
  starDark: '#c99a1e',
  flag: '#ff5a5a',
  hud: '#1d2433',
  hudEdge: '#3d4a63',
  text: '#f4ead8',
  textDim: '#b8a888',
  danger: '#ff6b4a',
};

// Part catalogue: what the toolbar offers, in order, with hotkeys.
export const PARTS = [
  { id: 'beam', name: 'Beam', key: '1', tip: 'Drag to lay a wooden beam', color: PALETTE.wood },
  { id: 'block', name: 'Block', key: '2', tip: 'Click to drop a crate', color: PALETTE.woodLight },
  { id: 'wheel', name: 'Wheel', key: '3', tip: 'Click to drop a rolling wheel', color: PALETTE.rubber },
  { id: 'ball', name: 'Ball', key: '4', tip: 'Click to drop a heavy ball', color: PALETTE.ball },
  { id: 'spring', name: 'Spring', key: '5', tip: 'Drag to stretch a spring — it pushes back', color: PALETTE.spring },
  { id: 'rope', name: 'Rope', key: '6', tip: 'Drag to hang a rope', color: PALETTE.rope },
  { id: 'pad', name: 'Bouncy pad', key: '7', tip: 'Click to place a trampoline pad', color: PALETTE.pad },
];

// Orders: name, goal text, stars at stake, and the scene builder key in world.js.
export const ORDERS = [
  { id: 'topple', name: 'Topple the Tower', goal: 'Knock BOTH star crates off the ledge', stars: 3 },
  { id: 'bridge', name: 'Bridge the Gap', goal: 'Get the cart across the gap to the flag', stars: 3 },
  { id: 'launch', name: 'Launch the Flyer', goal: 'Fling the flyer over the wall to ring the bell', stars: 3 },
  { id: 'free', name: 'Free Yard', goal: 'Build anything — no rules, no timer', stars: 0 },
];

// How many spawned parts an order allows before the yard is "full" (keeps the sim fast).
export const MAX_PARTS = 90;
