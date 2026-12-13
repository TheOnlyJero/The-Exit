// Group shift rules, with no Minecraft calls. Positions are relative to the Station origin.
import { MODULE_STEP } from "./config.js";

const COPIES = 5;
export const MAX_SHIFTS = 2; // per direction, per trip

/** Which corridor copy (0-4) a position is in, -1 for the ticket gates, null if outside. */
export function locate({ x, z }) {
  if (z < 0) return z >= -7 && x >= -1 && x < 7 ? { copy: -1, x, z } : null;
  const copy = Math.floor(z / MODULE_STEP.z);
  if (copy >= COPIES) return null;
  const lx = x - copy * MODULE_STEP.x;
  const lz = z - copy * MODULE_STEP.z;
  const inside =
    (lx >= 0 && lx < 5 && lz < 11) ||
    (lx >= 0 && lx < 34 && lz >= 6 && lz < 11) ||
    (lx >= 29 && lx < 34 && lz >= 6);
  return inside ? { copy, x: lx, z: lz } : null;
}

// Spots that look different from the middle copies: the gates or the last door are in view.
const seesStart = (s) => s.copy < 0 || (s.copy === 0 && s.x < 5);
const seesEnd = (s) => s.copy === COPIES - 1 && s.x >= 29 && s.z >= 6;

/** True if this player can be moved `dir` copies without noticing. */
export function canShift(position, dir) {
  const from = locate(position);
  const to = locate({ x: position.x + dir * MODULE_STEP.x, z: position.z + dir * MODULE_STEP.z });
  return !!from && !!to && ![from, to].some((s) => seesStart(s) || seesEnd(s));
}

export function createShifter() {
  const last = new Map(); // player id -> copy on the previous tick
  const used = { back: 0, forward: 0 };
  const pending = { back: false, forward: false };

  function reset() {
    last.clear();
    used.back = used.forward = 0;
    pending.back = pending.forward = false;
  }

  /**
   * @param players [{ id, position }] for everyone inside the Station
   * @returns -1 to move the party back one copy, 1 to move it forward, 0 for nothing
   */
  function step(players) {
    if (players.length === 0) return 0;
    const copies = players.map((p) => locate(p.position).copy);
    players.forEach((p, i) => {
      const before = last.get(p.id);
      const now = copies[i];
      last.set(p.id, now);
      if (before === undefined) return;
      if (before <= 2 && now >= 3 && used.back < MAX_SHIFTS) pending.back = true;
      if (before >= 1 && now === 0 && used.forward < MAX_SHIFTS) pending.forward = true;
    });

    // A new trip starts once the whole party is back at one end.
    if (copies.every((c) => c === -1)) used.back = 0;
    if (copies.every((c) => c === COPIES - 1)) used.forward = 0;
    // Whoever triggered a held shift turned around: drop it.
    if (!copies.some((c) => c >= 3)) pending.back = false;
    if (!copies.some((c) => c === 0)) pending.forward = false;

    for (const { name, dir } of [{ name: "back", dir: -1 }, { name: "forward", dir: 1 }]) {
      if (!pending[name] || !players.every((p) => canShift(p.position, dir))) continue;
      pending[name] = false;
      used[name]++;
      players.forEach((p, i) => last.set(p.id, copies[i] + dir));
      return dir;
    }
    return 0;
  }

  return { step, reset, used, pending };
}
