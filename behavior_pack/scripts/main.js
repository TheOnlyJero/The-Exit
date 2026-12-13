import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { VERSION } from "./config.js";
import { resetShift, startCorridorShift, toggleShiftDebug } from "./corridor_shift.js";
import { ensureLogbook, setReportHandler, startLogbook } from "./report_form.js";
import { buildStation } from "./station.js";

function statusLine() {
  const ui = typeof ActionFormData === "function" ? "UI ready" : "UI missing";
  return `[Anomaly] v${VERSION} loaded, ${ui}.`;
}

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn) player.sendMessage(statusLine());
});

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
  if (id === "anomaly:ping") world.sendMessage(statusLine());
  if (id === "anomaly:debug") {
    world.sendMessage(`[Anomaly] Shift debug ${toggleShiftDebug() ? "on" : "off"}.`);
  }
  if (id !== "anomaly:setup") return;
  if (sourceEntity?.typeId !== "minecraft:player") {
    world.sendMessage("[Anomaly] Run setup as a player.");
    return;
  }
  try {
    buildStation(sourceEntity);
    resetShift();
    world.getAllPlayers().forEach(ensureLogbook);
    world.sendMessage("[Anomaly] Station built.");
  } catch (error) {
    world.sendMessage(`[Anomaly] Setup failed: ${error}`);
  }
});

startCorridorShift();
startLogbook();
// Until the run manager exists (step 6), reports are only echoed to chat.
setReportHandler((player, [, zone], [, category]) => {
  world.sendMessage(`[Anomaly] ${player.name} logged: ${zone} / ${category}`);
});
