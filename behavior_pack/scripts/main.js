import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { applyAnomaly, forgetAnomaly, resumeAnomaly, revertAnomaly } from "./anomalies.js";
import { VERSION } from "./config.js";
import { startCorridorShift, toggleShiftDebug } from "./corridor_shift.js";
import { setReportHandler, startLogbook } from "./report_form.js";
import { report, runStatus, startRun, startRunManager } from "./run_manager.js";
import { buildStation } from "./station.js";

function statusLine() {
  const ui = typeof ActionFormData === "function" ? "UI ready" : "UI missing";
  return `[Anomaly] v${VERSION} loaded, ${ui}.`;
}

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn) player.sendMessage(statusLine());
});

system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity }) => {
  if (id === "anomaly:ping") world.sendMessage(statusLine());
  if (id === "anomaly:debug") {
    world.sendMessage(`[Anomaly] Shift debug ${toggleShiftDebug() ? "on" : "off"}.`);
  }
  if (id === "anomaly:apply") {
    const done = applyAnomaly(message.trim());
    world.sendMessage(done ? `[Anomaly] Applied ${message.trim()}.` : "[Anomaly] Unknown id, or no Station yet.");
  }
  if (id === "anomaly:revert") {
    revertAnomaly();
    world.sendMessage("[Anomaly] Station is clean.");
  }
  if (id === "anomaly:status") world.sendMessage(`[Anomaly] ${runStatus()}`);
  if (id === "anomaly:restart" && !startRun()) world.sendMessage("[Anomaly] Build the Station first.");
  if (id !== "anomaly:setup") return;
  if (sourceEntity?.typeId !== "minecraft:player") {
    world.sendMessage("[Anomaly] Run setup as a player.");
    return;
  }
  try {
    forgetAnomaly();
    buildStation(sourceEntity);
    world.sendMessage("[Anomaly] Station built.");
    startRun();
  } catch (error) {
    world.sendMessage(`[Anomaly] Setup failed: ${error}`);
  }
});

startCorridorShift();
startLogbook();
setReportHandler(report);
startRunManager();
world.afterEvents.worldLoad.subscribe(resumeAnomaly);
