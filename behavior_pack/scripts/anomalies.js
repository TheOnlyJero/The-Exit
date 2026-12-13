import { system, world } from "@minecraft/server";
import { MODULE_STEP } from "./config.js";
import { ANOMALIES, SLOTS } from "./registry.js";
import { getStation } from "./station.js";

const ACTIVE_KEY = "anomaly:active";
let flickerRun;

export const findAnomaly = (id) => ANOMALIES.find((a) => a.id === id);

/** The id of the anomaly in the Station right now, or undefined. */
export function activeAnomaly() {
  const id = world.getDynamicProperty(ACTIVE_KEY);
  return typeof id === "string" ? id : undefined;
}

function positions(anomaly, origin) {
  const slot = SLOTS[`${anomaly.zone}_${anomaly.slot}`];
  const copies = slot.everyCopy ? [0, 1, 2, 3, 4] : [0];
  return copies.map((i) => ({
    x: origin.x + slot.x + i * MODULE_STEP.x,
    y: origin.y + slot.y,
    z: origin.z + slot.z + i * MODULE_STEP.z,
  }));
}

function place(anomaly, part, onlyLoaded = false) {
  const { origin, dimension } = getStation();
  for (const at of positions(anomaly, origin)) {
    if (onlyLoaded && !dimension.getBlock(at)) continue;
    world.structureManager.place(anomaly[part].structure, dimension, at);
  }
}

function stopFlicker() {
  if (flickerRun !== undefined) system.clearRun(flickerRun);
  flickerRun = undefined;
}

// `flicker` lists tick counts: dark, lit, dark, lit, repeating. Every copy changes together.
function startFlicker(anomaly) {
  let step = 0;
  let left = anomaly.flicker[0];
  flickerRun = system.runInterval(() => {
    if (--left > 0) return;
    step = (step + 1) % anomaly.flicker.length;
    left = anomaly.flicker[step];
    place(anomaly, step % 2 === 0 ? "apply" : "revert", true);
  }, 1);
}

/** Puts every slot back to clean. */
export function revertAnomaly() {
  stopFlicker();
  const anomaly = findAnomaly(activeAnomaly());
  if (anomaly && getStation()) place(anomaly, "revert");
  world.setDynamicProperty(ACTIVE_KEY, undefined);
}

export function applyAnomaly(id) {
  const anomaly = findAnomaly(id);
  if (!anomaly || !getStation()) return false;
  revertAnomaly();
  place(anomaly, "apply");
  world.setDynamicProperty(ACTIVE_KEY, id);
  if (anomaly.flicker) startFlicker(anomaly);
  return true;
}

/** Restarts the flicker after a reload. */
export function resumeAnomaly() {
  const anomaly = findAnomaly(activeAnomaly());
  if (anomaly?.flicker && getStation()) startFlicker(anomaly);
}

/** A new Station starts clean. */
export function forgetAnomaly() {
  stopFlicker();
  world.setDynamicProperty(ACTIVE_KEY, undefined);
}
