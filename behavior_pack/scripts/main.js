import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

const VERSION = "0.1.0";

function statusLine() {
  const ui = typeof ActionFormData === "function" ? "UI ready" : "UI missing";
  return `[Anomaly] v${VERSION} loaded, ${ui}.`;
}

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
  if (initialSpawn) player.sendMessage(statusLine());
});

system.afterEvents.scriptEventReceive.subscribe(({ id }) => {
  if (id === "anomaly:ping") world.sendMessage(statusLine());
});
