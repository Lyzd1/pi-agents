# @notify-complete — Pi 任务完成 Windows 弹窗通知扩展

当 Pi Coding Agent 完成任务时，通过 **Windows 原生 Toast 通知** 弹窗告知用户。

![Platform](https://img.shields.io/badge/platform-Windows-blue)
![Type](https://img.shields.io/badge/type-extension-green)

---

## 功能特性

| 功能 | 说明 |
|------|------|
| ✅ 任务完成通知 | 模型真正完成响应后（`agent_settled` 事件），自动弹出 Windows Toast |
| ✅ 提问提醒 | 当 `@juicesharp/rpiv-ask-user-question` 向用户提问时，提醒返回终端 |
| ✅ 显示上下文 | 通知中包含当前使用的模型名称、运行耗时、会话名称 |
| ✅ 开关持久化 | 可通过命令随时开关，状态保存到磁盘，重启不丢失 |
| ✅ 手动测试 | 提供测试命令验证弹窗是否正常工作 |

---

## 安装

### 1. 将扩展放入加载目录

将 `@notify-complete.ts` 复制到你的 Pi agent **extensions** 目录：

```bash
# 默认路径
cp @notify-complete.ts ~/.pi/agent/extensions/
```

> 如果该目录不存在，请先创建：`mkdir -p ~/.pi/agent/extensions`

### 2. 重启 Pi agent

重新启动 Pi Coding Agent，扩展会自动加载。

### 3. 验证加载

在对话中输入以下任意一个命令，确认扩展已生效：

- `/notify-status` — 查看当前状态
- `/notify-test` — 手动测试弹窗

---

## 可用命令

| 命令 | 说明 |
|------|------|
| `/notify-toggle` | 开启/关闭通知（状态持久化到磁盘） |
| `/notify-status` | 查看当前通知状态、平台信息 |
| `/notify-test` | 发送一条测试 Toast 通知 |

---

## 使用方法

### 基本使用

安装后 **默认开启**，无需任何配置。当 Pi 完成任务时，Windows 右下角会自动弹出通知：

```
✓ 任务完成 — 我的会话名
模型: openai/gpt-4 | 耗时: 32s
```

### 关闭通知

如果觉得通知打扰，随时输入：

```
/notify-toggle
```

再次输入可重新开启。

### 手动测试

```
/notify-test
```

正常则会弹出："如果你看到这条消息，说明弹窗功能正常工作！"

---

## 提问提醒功能

当使用 `@juicesharp/rpiv-ask-user-question` 插件向用户提问时，本扩展会额外弹出一条通知：

```
✋ Pi 需要你回答
有问卷等待处理，请返回终端选择
```

提醒你及时回到终端回答问题。

---

## 工作原理

```
┌──────────────┐     agent_settled      ┌──────────────────┐
│  Pi Agent    │ ──────────────────────> │  notify-complete │
│  完成任务    │                         │  构造通知内容     │
└──────────────┘                         └────────┬─────────┘
                                                   │
                                                   ▼
                                          ┌──────────────────┐
                                          │  PowerShell 调用  │
                                          │ Windows Toast API │
                                          └────────┬─────────┘
                                                   │
                                                   ▼
                                          ┌──────────────────┐
                                          │  Windows 右下角   │
                                          │  Toast 弹窗通知   │
                                          └──────────────────┘
```

- 监听 `agent_settled` 事件（模型真正完成时触发，排除重试、压缩、续问等中间状态）
- 通过 PowerShell 调用 `Windows.UI.Notifications` API 发送 Toast
- 不依赖任何第三方 npm 包

---

## 配置

配置文件自动保存在 `~/.pi/agent/notify-complete.config.json`：

```json
{
  "enabled": true
}
```

你可以手动编辑此文件，但建议使用 `/notify-toggle` 命令管理开关状态。

---

## 常见问题

### Q: 没有收到通知？
- 确认在 **Windows** 环境下运行
- 检查 Windows 是否开启了"专注助手"（免打扰模式）
- 输入 `/notify-status` 查看是否已开启
- 输入 `/notify-test` 手动测试

### Q: 非 Windows 系统能用吗？
不能。本扩展使用 Windows 专有的 `Windows.UI.Notifications` API，仅在 Windows 上生效。在其他平台上扩展会加载但不会触发通知。

### Q: 如何卸载？
删除 `~/.pi/agent/extensions/@notify-complete.ts` 即可（或安全移除：先 `/notify-toggle` 关闭，再删除文件）。

---

## 许可证

MIT
