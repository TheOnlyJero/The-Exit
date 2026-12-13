export const VERSION = "0.7.0";

// How far each corridor copy sits from the one before. The group shift moves by this.
export const MODULE_STEP = { x: 29, z: 17 };

// Offsets are relative to the start of the first corridor copy. +Z is forward.
export const PIECES = [
  { id: "station:gates", x: -2, z: -8 },
  ...[0, 1, 2, 3, 4].map((i) => ({
    id: "station:corridor_module",
    x: -2 + i * MODULE_STEP.x,
    z: i * MODULE_STEP.z,
  })),
  { id: "station:end_cap", x: 27 + 4 * MODULE_STEP.x, z: 5 * MODULE_STEP.z },
];

// Feet position of the first player at the start, and where the player stands during setup.
export const START = { x: 3, y: 1, z: -7 };
