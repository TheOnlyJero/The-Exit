import { system, world } from "@minecraft/server";
import { MODULE_STEP } from "./config.js";
import { MAX_SHIFTS, createShifter, locate } from "./shift_logic.js";
import { getStation } from "./station.js";

const shifter = createShifter();
let debug = false;

export const resetShift = () => shifter.reset();
export const toggleShiftDebug = () => (debug = !debug);

const relative = (location, origin) => ({ x: location.x - origin.x, z: location.z - origin.z });

function isInside(entity, origin) {
  const { y } = entity.location;
  return y >= origin.y && y < origin.y + 7 && locate(relative(entity.location, origin)) !== null;
}

function move(entity, dir, dimension) {
  const { x, y, z } = entity.location;
  entity.teleport(
    { x: x + dir * MODULE_STEP.x, y, z: z + dir * MODULE_STEP.z },
    { dimension, rotation: entity.getRotation(), keepVelocity: true },
  );
}

function tick() {
  const station = getStation();
  if (!station) return;
  const { origin, dimension } = station;
  const party = world
    .getAllPlayers()
    .filter((p) => p.dimension.id === dimension.id && isInside(p, origin));
  const dir = shifter.step(party.map((p) => ({ id: p.id, position: relative(p.location, origin) })));

  if (dir !== 0) {
    // Everything moves in this one tick: players, then mobs and dropped items.
    const others = dimension
      .getEntities({ excludeTypes: ["minecraft:player"] })
      .filter((e) => isInside(e, origin));
    for (const player of party) move(player, dir, dimension);
    for (const entity of others) {
      const to = relative(entity.location, origin);
      to.x += dir * MODULE_STEP.x;
      to.z += dir * MODULE_STEP.z;
      if (locate(to)) move(entity, dir, dimension);
    }
  }

  if (!debug) return;
  if (dir !== 0) {
    const name = dir < 0 ? "back" : "forward";
    world.sendMessage(`[Anomaly] Shift ${name} (${shifter.used[name]}/${MAX_SHIFTS})`);
  }
  for (const player of party) {
    const spot = locate(relative(player.location, origin));
    if (!spot) continue;
    const where = spot.copy < 0 ? "Gates" : `Copy ${spot.copy + 1}`;
    const held = shifter.pending.back || shifter.pending.forward ? " | shift held" : "";
    player.onScreenDisplay.setActionBar(
      `${where} | back ${shifter.used.back} fwd ${shifter.used.forward}${held}`,
    );
  }
}

export const startCorridorShift = () => system.runInterval(tick, 1);
