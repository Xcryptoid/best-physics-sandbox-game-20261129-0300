// CRASHPAD — screenshot staging. One job: for each ?shot= name, build a
// scene through the game's own API, run it a fixed number of steps, and leave
// it frozen mid-action — so every screenshot is a real render of real play,
// deterministic, and shows the game at its best.

export function stageShot(world, effects, ui, name) {
  if (name === 'start') {
    // Topple order: the tower stands, the wrecker ball swings in, and a
    // beam the player laid leans against the ledge — toolbar, tower, motion.
    world.selectOrder('topple');
    world.spawn('beam', 690, 620, 800, 500);
    const ball = world.parts.find((p) => p.kind === 'ball');
    if (ball) {
      const b = ball.particles[0];
      b.ox = b.x - 5; b.oy = b.y + 2; // swing it toward the tower
    }
    world.stepN(26);
    ui.tool = 'beam';
  } else if (name === 'collapse') {
    // Topple order: three wrecking balls dropped on the tower, the outer
    // two with inward sideways velocity so the stars are knocked off the
    // tower, not just bounced straight down onto the ledge.
    world.selectOrder('topple');
    const b1 = world.spawn('ball', 780, 60, 780, 60); b1.particles[0].ox -= 3;
    const b2 = world.spawn('ball', 1000, 60, 1000, 60); b2.particles[0].ox += 3;
    world.spawn('ball', 860, 50, 860, 50);
    // 40 steps: the balls have smashed the tower, the stars are landing
    // on the ledge and the blocks are still scattering — fresh collapse.
    // The win ribbon is small and leaves the yard visible.
    world.stepN(40);
    ui.tool = 'ball';
  } else if (name === 'launch') {
    // Launch order: the flyer fired from the spring, mid-flight over the
    // wall, a rope and a stretched spring showing the new parts.
    world.selectOrder('launch');
    world.spawn('rope', 150, 110, 270, 260);
    world.spawn('spring', 520, 622, 630, 552);
    world.releaseLauncher();
    world.stepN(30);
    ui.tool = 'spring';
  } else if (name === 'result') {
    // Bridge order, won: three beams welded into a span, the cart past the
    // flag, the win banner up, six stars on the board.
    world.selectOrder('bridge');
    world.spawn('beam', 420, 640, 562, 640);
    world.spawn('beam', 556, 640, 698, 640);
    world.spawn('beam', 692, 640, 862, 640);
    world.setDrive(true);
    ui.driving = true;
    let n = 0;
    while (!world.won && n < 700) { world.step(); n++; }
    world.stepN(30);
    ui.totalStars = 6;
    ui.tool = 'beam';
  }
}
