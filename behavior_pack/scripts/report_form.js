import { ItemLockMode, ItemStack, system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

const CLOSED = "anomaly:logbook";
const OPEN = "anomaly:logbook_open";
const COOLDOWN_TICKS = 60;
// Invisible mark: the resource pack draws forms with this title as the book page.
const BOOK_TITLE = "§a§n§rLogbook";

export const ZONES = [
  ["entrance_hall", "Entrance hall"],
  ["ticket_gates", "Ticket gates"],
  ["main_corridor", "Main corridor"],
  ["waiting_room", "Waiting room"],
  ["platform", "Platform"],
  ["exit_door", "Exit door"],
];
export const CATEGORIES = [
  ["object", "Object"],
  ["structure", "Structure"],
  ["signage", "Signage"],
  ["entity", "Entity"],
  ["atmosphere", "Atmosphere"],
  ["presence", "Presence"],
];

const reading = new Set(); // players with the form open
const readyAt = new Map(); // player id -> tick when they may report again
let onReport = (player, zone, category, openedAt) => {};

/** The run manager registers here to receive reports. */
export const setReportHandler = (handler) => (onReport = handler);

function makeBook(typeId) {
  const book = new ItemStack(typeId, 1);
  book.lockMode = ItemLockMode.inventory; // cannot be dropped or crafted away
  book.keepOnDeath = true;
  return book;
}

const inventoryOf = (player) => player.getComponent("minecraft:inventory").container;

function slotsHolding(container, typeId) {
  const slots = [];
  for (let i = 0; i < container.size; i++) {
    if (container.getItem(i)?.typeId === typeId) slots.push(i);
  }
  return slots;
}

function closeBook(player) {
  const container = inventoryOf(player);
  for (const slot of slotsHolding(container, OPEN)) container.setItem(slot, makeBook(CLOSED));
}

/** Gives the Logbook to a player who has none. */
export function ensureLogbook(player) {
  if (reading.has(player.id)) return;
  closeBook(player); // left open by a disconnect or reload
  const container = inventoryOf(player);
  if (slotsHolding(container, CLOSED).length > 0) return;
  for (let i = 0; i < container.size; i++) {
    if (container.getItem(i)) continue;
    container.setItem(i, makeBook(CLOSED));
    return;
  }
  player.sendMessage("[Anomaly] Free an inventory slot to receive the Logbook.");
}

async function ask(player, title, options) {
  const form = new ActionFormData().title(BOOK_TITLE).body(title.toUpperCase());
  // the page has exactly six ruled rows
  for (const [, label] of options) form.button(label.toUpperCase());
  const { canceled, selection } = await form.show(player);
  return canceled || selection === undefined ? undefined : options[selection];
}

async function openLogbook(player) {
  if (reading.has(player.id)) return;
  if (system.currentTick < (readyAt.get(player.id) ?? 0)) {
    player.onScreenDisplay.setActionBar("The ink is still wet...");
    return;
  }
  reading.add(player.id);
  const openedAt = system.currentTick;
  try {
    inventoryOf(player).setItem(player.selectedSlotIndex, makeBook(OPEN));
    const zone = await ask(player, "Where is it?", ZONES);
    if (!zone) return;
    const category = await ask(player, "What changed?", CATEGORIES);
    if (!category) return;
    readyAt.set(player.id, system.currentTick + COOLDOWN_TICKS);
    onReport(player, zone, category, openedAt);
  } finally {
    reading.delete(player.id);
    if (player.isValid) closeBook(player);
  }
}

export function startLogbook() {
  world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
    if (itemStack.typeId !== CLOSED) return;
    openLogbook(source).catch((error) => console.warn(`[Anomaly] Logbook: ${error}`));
  });
  world.afterEvents.playerSpawn.subscribe(({ player }) => ensureLogbook(player));
  world.afterEvents.worldLoad.subscribe(() => world.getAllPlayers().forEach(ensureLogbook));
}
