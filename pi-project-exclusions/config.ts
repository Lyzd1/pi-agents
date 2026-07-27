import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

interface ToolSourceInfo {
  readonly path: string;
  readonly source: string;
  readonly scope: "user" | "project" | "temporary";
  readonly origin: "package" | "top-level";
  readonly baseDir?: string;
}

interface ToolInfo {
  readonly name: string;
  readonly description: string;
  readonly parameters: unknown;
  readonly promptGuidelines?: string[];
  readonly sourceInfo: ToolSourceInfo;
}

export interface ExclusionsConfig {
  excludeTools: string[];
  excludeSources: string[];
  onlyAllow: string[];
  onlyGlobal: boolean;
  blockOnCall: boolean;
}

export function readConfig(cwd: string) {
  var configPath = join(cwd, ".pi", "exclusions.json");
  if (!existsSync(configPath)) return null;
  var raw;
  try { raw = JSON.parse(readFileSync(configPath, "utf-8")); }
  catch (_e) { return null; }
  var config = normalizeConfig(raw);
  if (!config) return null;
  var hasExclude = config.excludeTools.length > 0 || config.excludeSources.length > 0;
  var hasAllow = config.onlyAllow.length > 0;
  if (!hasExclude && !hasAllow) return null;
  return { config: config, configPath: configPath };
}

export function applyExclusions(tools, currentActive, config) {
  var excluded = new Set();

  for (var i = 0; i < tools.length; i++) {
    var tool = tools[i];
    if (config.onlyGlobal && tool.sourceInfo.scope !== "user") continue;

    if (config.onlyAllow.length > 0) {
      var allowed = false;
      for (var j = 0; j < config.onlyAllow.length; j++) {
        if (matchSourcePattern(tool.sourceInfo.path, config.onlyAllow[j])) {
          allowed = true;
          break;
        }
      }
      if (!allowed) {
        excluded.add(tool.name);
        continue;
      }
    }

    if (config.excludeTools.indexOf(tool.name) >= 0) {
      excluded.add(tool.name);
      continue;
    }

    for (var k = 0; k < config.excludeSources.length; k++) {
      if (matchSourcePattern(tool.sourceInfo.path, config.excludeSources[k])) {
        excluded.add(tool.name);
        break;
      }
    }
  }

  var activeNames = [];
  for (var m = 0; m < currentActive.length; m++) {
    if (!excluded.has(currentActive[m])) {
      activeNames.push(currentActive[m]);
    }
  }
  return { excluded: excluded, activeNames: activeNames };
}

function normalizeConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  var obj = raw;
  var excludeTools = asStringArray(obj.excludeTools);
  var excludeSources = asStringArray(obj.excludeSources);
  var onlyAllow = asStringArray(obj.onlyAllow);
  if (excludeTools.length === 0 && excludeSources.length === 0 && onlyAllow.length === 0) return null;
  return {
    excludeTools: excludeTools,
    excludeSources: excludeSources,
    onlyAllow: onlyAllow,
    onlyGlobal: typeof obj.onlyGlobal === "boolean" ? obj.onlyGlobal : true,
    blockOnCall: typeof obj.blockOnCall === "boolean" ? obj.blockOnCall : true,
  };
}

function asStringArray(value) {
  if (!Array.isArray(value)) return [];
  var result = [];
  for (var i = 0; i < value.length; i++) {
    if (typeof value[i] === "string") result.push(value[i]);
  }
  return result;
}

function matchSourcePattern(path, pattern) {
  var p = path.replace(new RegExp("\\\\", "g"), "/");
  var regex = globToRegex(pattern);
  return regex.test(p);
}

function globToRegex(pattern) {
  var re = "";
  var i = 0;
  while (i < pattern.length) {
    var ch = pattern[i];
    if (ch === "*" && pattern[i + 1] === "*") {
      re += ".*";
      i += 2;
      if (pattern[i] === "/") i += 1;
    } else if (ch === "*") {
      re += "[^/]*";
      i += 1;
    } else if (ch === "?") {
      re += "[^/]";
      i += 1;
    } else if (ch === "." || ch === "^" || ch === "$" || ch === "|" || ch === "?" || ch === "*" || ch === "+" || ch === "(" || ch === ")" || ch === "[" || ch === "{" || ch === "\\") {
      re += "\\" + ch;
      i += 1;
    } else {
      re += ch;
      i += 1;
    }
  }
  return new RegExp("^" + re + "$");
}
