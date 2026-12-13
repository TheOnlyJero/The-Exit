// Run rules, with no Minecraft calls.
export const ROUNDS = 8;
export const MAX_STRIKES = 3;
export const CLEAN_CHANCE = 0.3;

// Round 0 is the baseline walk-through: nothing is judged.
export const newRun = () => ({ round: 0, strikes: 0, used: [], last: null });

const tierAllowed = (tier, round) => (tier === 1 ? true : tier === 2 ? round >= 4 : round >= 7);

/** Picks this round's anomaly and records it. Returns its id, or null for a clean round. */
export function rollRound(run, anomalies, random = Math.random) {
  if (random() < CLEAN_CHANCE) return null;
  const allowed = anomalies.filter((a) => tierAllowed(a.tier, run.round));
  let pool = allowed.filter((a) => !run.used.includes(a.id));
  if (pool.length === 0) {
    run.used = []; // all seen: allow repeats, but never the same one twice in a row
    pool = allowed;
  }
  if (pool.length > 1) pool = pool.filter((a) => a.id !== run.last);
  const { id } = pool[Math.floor(random() * pool.length)];
  run.used.push(id);
  run.last = id;
  return id;
}

/** `active` is the anomaly record in the Station, or undefined when it is clean. */
export function judgeReport(active, zone, category) {
  const zoneRight = active?.zone === zone;
  const categoryRight = active?.category === category;
  return { correct: zoneRight && categoryRight, zoneRight, categoryRight, clean: !active };
}

export const judgeProceed = (active) => !active;

/** Counts a call. Returns "advance", "strike", "win" or "lose". */
export function resolve(run, correct) {
  if (correct) {
    run.round++;
    return run.round > ROUNDS ? "win" : "advance";
  }
  run.strikes++;
  return run.strikes >= MAX_STRIKES ? "lose" : "strike";
}
