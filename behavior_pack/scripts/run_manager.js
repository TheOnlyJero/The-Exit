import { system, world } from "@minecraft/server";
import { activeAnomaly, applyAnomaly, findAnomaly, revertAnomaly } from "./anomalies.js";
import { MODULE_STEP } from "./config.js";
import { resetShift } from "./corridor_shift.js";
import { ANOMALIES } from "./registry.js";
import { ensureLogbook } from "./report_form.js";
import { MAX_STRIKES, ROUNDS, judgeProceed, judgeReport, newRun, resolve, rollRound } from "./run_logic.js";
import { getStation, sendToStart } from "./station.js";

const RUN_KEY = "anomaly:run";
// The last door, relative to the Station origin: its wall is at z 85, the doorway centre at x 147.
const DOOR = { x: 31 + 4 * MODULE_STEP.x, z: 5 * MODULE_STEP.z };

let resolvedAt = 0; // tick of the last call, so late reports and double triggers are ignored

const say = (text) => world.sendMessage(`[Anomaly] ${text}`);
const save = (run) => world.setDynamicProperty(RUN_KEY, JSON.stringify(run));

/** The saved run, or undefined before the first setup. */
export function getRun() {
  const data = world.getDynamicProperty(RUN_KEY);
  return typeof data === "string" ? JSON.parse(data) : undefined;
}

function toStart() {
  const { origin, dimension } = getStation();
  sendToStart(origin, dimension);
  resetShift();
  world.getAllPlayers().forEach(ensureLogbook);
}

/** A fresh run at the baseline walk-through. */
export function startRun() {
  if (!getStation()) return false;
  revertAnomaly();
  save(newRun());
  resolvedAt = system.currentTick;
  toStart();
  say("Learn the Station. Walk to the last door to begin.");
  return true;
}

function nextRound(run) {
  revertAnomaly();
  const id = rollRound(run, ANOMALIES);
  if (id) applyAnomaly(id);
  save(run);
  toStart();
  say(`Round ${run.round} of ${ROUNDS}. Strikes: ${run.strikes} of ${MAX_STRIKES}.`);
}

function finish(title) {
  for (const player of world.getAllPlayers()) player.onScreenDisplay.setTitle(title);
  startRun();
}

function call(run, correct, detail) {
  resolvedAt = system.currentTick;
  const outcome = resolve(run, correct);
  say(`${correct ? "Correct." : "Wrong."} ${detail}`);
  if (outcome === "win") finish("You made it out");
  else if (outcome === "lose") finish("Collapse");
  else nextRound(run);
}

function reportDetail(result) {
  if (result.correct) return "Logged.";
  if (result.clean) return "Nothing had changed.";
  if (result.zoneRight) return "Right place, wrong kind of change.";
  if (result.categoryRight) return "Right kind of change, wrong place.";
  return "Neither the place nor the change matched.";
}

/** Called by the Logbook. `openedAt` is the tick the form was opened. */
export function report(player, [zone, zoneName], [category, categoryName], openedAt) {
  const run = getRun();
  if (!run || !getStation()) return say("There is no run. Use /scriptevent anomaly:setup.");
  if (openedAt <= resolvedAt) return player.sendMessage("[Anomaly] A teammate reported first.");
  if (run.round === 0) return player.sendMessage("[Anomaly] This is the walk-through. Nothing to report yet.");
  say(`${player.name} logged: ${zoneName} / ${categoryName}`);
  const result = judgeReport(findAnomaly(activeAnomaly()), zone, category);
  call(run, result.correct, reportDetail(result));
}

// Reaching the last door claims the Station is clean.
function watchDoor() {
  const station = getStation();
  const run = station && getRun();
  if (!run || system.currentTick - resolvedAt < 40) return;
  const { origin, dimension } = station;
  const atDoor = world.getAllPlayers().some((p) => {
    const x = p.location.x - origin.x;
    const z = p.location.z - origin.z;
    const onFloor = p.location.y >= origin.y && p.location.y < origin.y + 7;
    return p.dimension.id === dimension.id && onFloor && Math.abs(x - DOOR.x - 0.5) < 1.5 && z > DOOR.z - 0.8 && z < DOOR.z + 1;
  });
  if (!atDoor) return;
  if (run.round === 0) {
    resolvedAt = system.currentTick;
    run.round = 1;
    return nextRound(run);
  }
  const correct = judgeProceed(findAnomaly(activeAnomaly()));
  call(run, correct, correct ? "The Station was clean." : "Something had changed.");
}

/** For testing: shows what the run is doing, including the answer. */
export function runStatus() {
  const run = getRun();
  if (!run) return "No run yet.";
  return `Round ${run.round}, strikes ${run.strikes}, anomaly: ${activeAnomaly() ?? "none (clean)"}.`;
}

export const startRunManager = () => system.runInterval(watchDoor, 4);
