"use strict";

// Makes the bot move around like a relaxed player: uneven pauses, smooth
// head turns, short walks near where it spawned. No spam, no fixed rhythm.

const HOME_RADIUS = 6; // blocks the bot may wander from its spawn point

const rand = (min, max) => min + Math.random() * (max - min);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// True if the next two blocks in this direction are flat, solid and safe
function safeToWalk(bot, yaw) {
  for (const dist of [1, 2]) {
    const ahead = bot.entity.position.offset(
      -Math.sin(yaw) * dist,
      0,
      -Math.cos(yaw) * dist,
    );
    const floor = bot.blockAt(ahead.offset(0, -1, 0));
    const feet = bot.blockAt(ahead);
    const head = bot.blockAt(ahead.offset(0, 1, 0));
    if (!floor || !feet || !head) return false;
    if (floor.boundingBox !== "block" || floor.name === "magma_block") return false;
    for (const block of [feet, head]) {
      if (block.boundingBox === "block") return false;
      if (/lava|water|fire|powder_snow/.test(block.name)) return false;
    }
  }
  return true;
}

async function lookAround(bot) {
  const player = bot.nearestEntity(
    (e) => e.type === "player" && e.position.distanceTo(bot.entity.position) < 8,
  );
  if (player && Math.random() < 0.5) {
    await bot.lookAt(player.position.offset(0, 1.6, 0));
  } else {
    await bot.look(bot.entity.yaw + rand(-1.5, 1.5), rand(-0.4, 0.3));
  }
}

async function walk(bot, home) {
  const pos = bot.entity.position;
  // Head back when too far from home, otherwise pick any direction
  const yaw =
    pos.distanceTo(home) > HOME_RADIUS
      ? Math.atan2(-(home.x - pos.x), -(home.z - pos.z))
      : rand(-Math.PI, Math.PI);
  if (!safeToWalk(bot, yaw)) return;

  await bot.look(yaw, rand(-0.1, 0.1));
  bot.setControlState("forward", true);
  const stopAt = Date.now() + rand(400, 1500);
  while (Date.now() < stopAt && safeToWalk(bot, yaw)) await sleep(100);
  bot.setControlState("forward", false);
}

async function jump(bot) {
  bot.setControlState("jump", true);
  await sleep(rand(100, 250));
  bot.setControlState("jump", false);
}

module.exports = function humanPlayer(bot, log = console.log) {
  let running = false;

  // Many servers kick players who ignore their resource pack
  bot.on("resourcePack", () => bot.acceptResourcePack());

  bot.once("end", () => (running = false));

  bot.once("spawn", async () => {
    running = true;
    const home = bot.entity.position.clone();
    await sleep(rand(3000, 7000)); // a real player needs a moment to load in

    while (running) {
      try {
        const roll = Math.random();
        if (roll < 0.4) await lookAround(bot);
        else if (roll < 0.7) await walk(bot, home);
        else if (roll < 0.78) await jump(bot);
        else if (roll < 0.86) bot.swingArm();
        else if (roll < 0.92) bot.setQuickBarSlot(Math.floor(rand(0, 9)));
        // else: stand still
      } catch (e) {
        log(`[Human] ${e.message}`);
      }
      await sleep(rand(1500, 8000));
    }
  });
};
