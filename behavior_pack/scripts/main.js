import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { VERSION } from "./config.js";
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
  if (id !== "anomaly:setup") return;
  if (sourceEntity?.typeId !== "minecraft:player") {
    world.sendMessage("[Anomaly] Run setup as a player.");
    return;
  }
  try {
    buildStation(sourceEntity);
    world.sendMessage("[Anomaly] Station built.");
  } catch (error) {
    world.sendMessage(`[Anomaly] Setup failed: ${error}`);
  }
});
