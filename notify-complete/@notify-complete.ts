/**
 * Pi 任务完成 + 提问提醒 Windows 弹窗通知扩展
 *
 * 当 Pi agent 完成任务后，通过 Windows 原生 Toast 通知弹窗告知用户。
 * 使用 Windows.UI.Notifications API（无需额外安装依赖）。
 *
 * 特性：
 * - 监听 agent_settled 事件（真正完成时触发，排除重试/压缩/续问）
 * - 监听 rpiv:ask-user:blocked 事件（@juicesharp/rpiv-ask-user-question 提问时提醒返回终端）
 * - 显示模型名、运行时间、会话名称等上下文信息
 * - 可随时通过 /notify-toggle 开关
 * - 支持 /notify-test 手动测试弹窗
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { homedir } from "node:os";
import { join } from "node:path";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";

// ========== 配置 ==========
const PLUGIN_NAME = "任务完成通知";
const APP_ID = "Pi Coding Agent";
const DEFAULT_ENABLED = true;

/** 配置文件的存放路径：~/.pi/agent/notify-complete.config.json */
function getConfigPath(): string {
	return join(homedir(), ".pi", "agent", "notify-complete.config.json");
}

/** 从磁盘加载配置 */
function loadConfig(): { enabled: boolean } {
	const configPath = getConfigPath();
	try {
		if (existsSync(configPath)) {
			const raw = readFileSync(configPath, "utf-8");
			const parsed = JSON.parse(raw);
			return { enabled: parsed.enabled !== false }; // 默认 true
		}
	} catch {
		// 文件损坏等，忽略并使用默认值
	}
	return { enabled: DEFAULT_ENABLED };
}

/** 保存配置到磁盘 */
function saveConfig(enabled: boolean): void {
	const configPath = getConfigPath();
	try {
		const dir = join(homedir(), ".pi", "agent");
		if (!existsSync(dir)) {
			mkdirSync(dir, { recursive: true });
		}
		writeFileSync(configPath, JSON.stringify({ enabled }, null, 2), "utf-8");
	} catch (err) {
		console.error("[notify-complete] 保存配置失败:", err);
	}
}

// ========== Windows Toast 工具函数 ==========

/**
 * 生成 PowerShell 脚本用于发送 Windows Toast 通知
 * 使用 Windows.UI.Notifications API，无需第三方模块
 */
function buildWindowsToastScript(title: string, body: string): string {
	const escapedTitle = title.replace(/'/g, "''");
	const escapedBody = body.replace(/'/g, "''");

	return `
$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$template = [Windows.UI.Notifications.ToastTemplateType]::ToastText02
$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent($template)
$textNodes = $xml.GetElementsByTagName('text')
$textNodes[0].AppendChild($xml.CreateTextNode('${escapedTitle}')) > $null
$textNodes[1].AppendChild($xml.CreateTextNode('${escapedBody}')) > $null
$toast = [Windows.UI.Notifications.ToastNotification]::new($xml)
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('${APP_ID}').Show($toast)
`.trim();
}

/** 通过 PowerShell 发送 Windows Toast（异步，不阻塞） */
function sendWindowsToast(title: string, body: string): void {
	const { execFile } = require("child_process");
	const script = buildWindowsToastScript(title, body);
	execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
		windowsHide: true,
	});
}

/** 检测是否在 Windows 环境中 */
function isWindows(): boolean {
	return process.platform === "win32";
}

/** 格式化时间间隔（毫秒 -> 可读字符串） */
function formatDuration(ms: number): string {
	if (ms < 1000) return `${ms}ms`;
	const seconds = Math.floor(ms / 1000);
	if (seconds < 60) return `${seconds}s`;
	const minutes = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return secs > 0 ? `${minutes}m ${secs}s` : `${minutes}m`;
}

// ========== 扩展主入口 ==========

export default function (pi: ExtensionAPI) {
	// 从磁盘加载持久化的开关状态
	let enabled = loadConfig().enabled;

	// 追踪上次 agent 开始时间，用于计算耗时
	let lastAgentStartTime = 0;
	let lastSessionName: string | undefined;

	// 追踪用户是否正在被 @juicesharp/rpiv-ask-user-question 提问
	let isAskingQuestion = false;

	// ---------- 事件监听 ----------

	/** agent_start: 记录开始时间 */
	pi.on("agent_start", () => {
		lastAgentStartTime = Date.now();
	});

	/** agent_settled: 模型真正完成时触发（无重试/压缩/续问） */
	pi.on("agent_settled", (_event, ctx) => {
		if (!enabled) return;
		if (!isWindows()) return;
		if (lastAgentStartTime === 0) return;

		const elapsed = Date.now() - lastAgentStartTime;
		const duration = formatDuration(elapsed);

		// 获取当前模型信息
		const modelName = ctx.model
			? `${ctx.model.provider}/${ctx.model.name ?? ctx.model.id}`
			: "unknown";

		// 获取会话名称
		const sessionName = pi.getSessionName();

		// 构建通知标题 + 正文
		const title = sessionName
			? `✓ 任务完成 — ${sessionName}`
			: "✓ Pi 任务完成";

		const questionStatus = isAskingQuestion
			? " | ⚠ 有未回答的提问"
			: "";
		const body = `模型: ${modelName} | 耗时: ${duration}${questionStatus}`;

		sendWindowsToast(title, body);
		lastAgentStartTime = 0;
	});

	/** 监听 rpiv:ask-user:blocked 事件
	 * - active=true: 用户被提问，发通知提醒返回终端
	 * - active=false: 提问结束 */
	pi.events.on("rpiv:ask-user:blocked", (data) => {
		const payload = data as { active: boolean };
		isAskingQuestion = payload.active;

		if (!enabled) return;
		if (!isWindows()) return;

		if (payload.active) {
			sendWindowsToast(
				"✋ Pi 需要你回答",
				"有问卷等待处理，请返回终端选择",
			);
		}
	});

	// ---------- 注册命令 ----------

	/** /notify-toggle: 开启/关闭通知（状态持久化到磁盘） */
	pi.registerCommand("notify-toggle", {
		description: "切换任务完成通知的开关状态（状态持久化）",
		handler: async (_args, ctx) => {
			enabled = !enabled;
			saveConfig(enabled);
			const status = enabled ? "已开启 ✅" : "已关闭 ❌";
			if (ctx.hasUI) {
				ctx.ui.notify(`Windows 任务完成通知${status}`, enabled ? "info" : "warning");
			}
		},
	});

	/** /notify-status: 查看当前通知状态 */
	pi.registerCommand("notify-status", {
		description: "查看任务完成通知的当前状态",
		handler: async (_args, ctx) => {
			const status = enabled ? "已开启 ✅" : "已关闭 ❌";
			const platform = isWindows() ? "Windows ✓" : "非 Windows（本扩展仅支持 Windows）";
			const msg = [
				`${PLUGIN_NAME}`,
				`状态: ${status}`,
				`平台: ${platform}`,
				`触发事件: agent_settled（任务完成）`,
				`触发事件: rpiv:ask-user:blocked（提问提醒）`,
			].join("\n");
			if (ctx.hasUI) {
				ctx.ui.notify(`${PLUGIN_NAME}: ${status}`, enabled ? "info" : "warning");
			}
		},
	});

	/** /notify-test: 手动测试弹窗 */
	pi.registerCommand("notify-test", {
		description: "手动发送测试通知弹窗",
		handler: async (_args, ctx) => {
			if (!isWindows()) {
				if (ctx.hasUI) {
					ctx.ui.notify("非 Windows 环境，无法发送 Toast 通知", "error");
				}
				return;
			}
			sendWindowsToast("Pi 测试通知", "如果你看到这条消息，说明弹窗功能正常工作！");
			if (ctx.hasUI) {
				ctx.ui.notify("测试通知已发送 ✅", "info");
			}
		},
	});
}
