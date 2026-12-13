import { world } from "@minecraft/server";
import { PIECES, START } from "./config.js";

const ORIGIN_KEY = "anomaly:origin";
const DIMENSION_KEY = "anomaly:dimension";

/** Where the Station was built, or undefined before setup. Saved with the world. */
export function getStation() {
  const origin = world.getDynamicProperty(ORIGIN_KEY);
  const id = world.getDynamicProperty(DIMENSION_KEY);
  if (typeof origin !== "object" || typeof id !== "string") return undefined;
  return { origin, dimension: world.getDimension(id) };
}

/** Builds the Station around the player, so that they end up standing on the start cell. */
export function buildStation(player) {
  const { x, y, z } = player.location;
  const origin = {
    x: Math.floor(x) - START.x,
    y: Math.floor(y) - START.y,
    z: Math.floor(z) - START.z,
  };
  for (const piece of PIECES) {
    world.structureManager.place(piece.id, player.dimension, {
      x: origin.x + piece.x,
      y: origin.y,
      z: origin.z + piece.z,
    });
  }
  world.setDynamicProperty(ORIGIN_KEY, origin);
  world.setDynamicProperty(DIMENSION_KEY, player.dimension.id);
  sendToStart(origin, player.dimension);
  return origin;
}

/** Moves every player to the start, side by side, facing down the corridor. */
export function sendToStart(origin, dimension) {
  world.getAllPlayers().forEach((player, i) => {
    player.teleport(
      {
        x: origin.x + START.x + 0.5 - (i % 4),
        y: origin.y + START.y,
        z: origin.z + START.z + 0.5,
      },
      { dimension, rotation: { x: 0, y: 0 } },
    );
  });
}
