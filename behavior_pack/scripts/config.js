export const VERSION = "0.2.0";

// Offsets are relative to the Station origin. +Z is forward.
export const PIECES = [
  { id: "station:gates", z: 0 },
  ...[0, 1, 2, 3, 4].map((i) => ({ id: "station:corridor_module", z: 8 + i * 24 })),
  { id: "station:end_cap", z: 128 },
];

// Feet position of the first player at the start, and where the player stands during setup.
export const START = { x: 5, y: 1, z: 1 };
