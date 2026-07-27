import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { applyExclusions, readConfig } from "./config";

var excludedToolNames = new Set();
var blockOnCall = true;

export default function (pi) {
  pi.on("session_start", function (_event, ctx) {
    var result = readConfig(ctx.cwd);
    if (!result) {
      excludedToolNames = new Set();
      blockOnCall = true;
      return;
    }
    var config = result.config;
    var allTools = pi.getAllTools();
    var currentActive = pi.getActiveTools();
    var applied = applyExclusions(allTools, currentActive, config);
    excludedToolNames = applied.excluded;
    blockOnCall = config.blockOnCall;
    pi.setActiveTools(applied.activeNames);
    if (ctx.hasUI && applied.excluded.size > 0) {
      ctx.ui.notify(
        "[exclusions] Disabled " + applied.excluded.size + " tool(s) from " + allTools.length + " total",
        "info"
      );
    }
  });

  pi.on("tool_call", function (event, _ctx) {
    if (blockOnCall && excludedToolNames.has(event.toolName)) {
      return { block: true, reason: "Tool excluded by .pi/exclusions.json" };
    }
  });

  pi.on("session_shutdown", function () {
    excludedToolNames = new Set();
    blockOnCall = true;
  });
}
