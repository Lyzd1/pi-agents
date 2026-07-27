# @pi-project-exclusions — Pi Agent 工具排除控制器

根据项目级配置文件，在特定项目中**自动禁用**指定的工具或工具来源，实现项目粒度的权限管控。

![Type](https://img.shields.io/badge/type-extension-green)

---

## 功能特性

| 功能 | 说明 |
|------|------|
| 🔧 按工具名排除 | 通过工具名称列表精确禁用特定工具 |
| 📁 按来源路径排除 | 通过 glob 模式匹配工具来源路径，批量排除 |
| ✅ 仅允许白名单 | 只允许特定来源路径的工具，其余全部禁用 |
| 🌍 仅限全局工具 | 可以限定只处理 `user` 作用域的工具 |
| 🚫 调用时拦截 | 可选择在 `tool_call` 阶段动态拦截，而非仅在启动时移除 |
| 🔄 会话级生效 | 每个 session 根据项目 `.pi/exclusions.json` 独立加载配置 |

---

## 安装

### 1. 复制扩展文件

```bash
# 将 pi-project-exclusions/ 整个目录复制到 extensions 目录
cp -r pi-project-exclusions ~/.pi/agent/extensions/
```

### 2. 重启 Pi agent

重新启动 Pi Coding Agent，扩展会自动加载。

### 3. 验证

启动后如果有项目配置了排除规则，会看到类似通知：

> `[exclusions] Disabled 3 tool(s) from 24 total`

---

## 配置方式

在**项目根目录**下创建 `.pi/exclusions.json` 文件：

```json
{
  "excludeTools": ["tool_name_1", "tool_name_2"],
  "excludeSources": ["**/some-plugin/**"],
  "onlyAllow": ["**/builtin/**", "**/my-company-tools/**"],
  "onlyGlobal": true,
  "blockOnCall": true
}
```

### 配置字段说明

| 字段 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `excludeTools` | `string[]` | `[]` | 按工具名称精确排除 |
| `excludeSources` | `string[]` | `[]` | 按工具来源路径（glob 模式）排除 |
| `onlyAllow` | `string[]` | `[]` | 白名单模式，仅允许匹配来源的工具 |
| `onlyGlobal` | `boolean` | `true` | 是否只处理 `user` 作用域的全局工具 |
| `blockOnCall` | `boolean` | `true` | 是否在 `tool_call` 阶段动态拦截（否则仅启动时移除） |

> **注意**: `excludeTools`/`excludeSources` 与 `onlyAllow` 是**或**关系——只要匹配任一排除规则或被白名单排除，该工具就会被禁用。

### Glob 模式示例

| 模式 | 匹配结果 |
|------|----------|
| `**/builtin/**` | 匹配所有 `builtin` 目录下的工具 |
| `**/my-tools/*` | 匹配 `my-tools` 目录下的一级工具 |
| `**/*-dev/**` | 匹配所有以 `-dev` 结尾的目录下的工具 |

---

## 使用场景示例

### 场景 1：在某个项目中禁用特定工具

```json
{
  "excludeTools": ["web_search", "fetch_content"]
}
```

> 在该项目中，`web_search` 和 `fetch_content` 工具不可用。

### 场景 2：屏蔽某个插件来源的所有工具

```json
{
  "excludeSources": ["**/unstable-plugin/**"]
}
```

> 屏蔽 `unstable-plugin` 插件提供的所有工具。

### 场景 3：仅允许白名单工具（严格模式）

```json
{
  "onlyAllow": ["**/builtin/**"],
  "onlyGlobal": true
}
```

> 只保留内置工具，禁用所有第三方扩展工具。

### 场景 4：调用时拦截（适用于动态加载的工具）

```json
{
  "excludeTools": ["web_search"],
  "blockOnCall": true
}
```

> 工具虽然在列表中可见，但调用时会被拦截并返回 `"Tool excluded by .pi/exclusions.json"`。

---

## 工作原理

```
┌──────────────┐  session_start   ┌─────────────────────┐
│  项目目录    │ ──────────────>  │ 读取 .pi/exclusions │
│  .pi/        │                  │  .json 配置         │
│  exclusions  │                  └──────────┬──────────┘
│  .json       │                             │
└──────────────┘                             ▼
                                    ┌─────────────────────┐
                                    │ applyExclusions()   │
                                    │ 匹配排除规则        │
                                    │ → 生成禁用工具集合  │
                                    └──────────┬──────────┘
                                               │
                    ┌──────────────────────────┼──────────────────────────┐
                    ▼                          ▼                          ▼
            ┌──────────────┐          ┌──────────────┐          ┌──────────────┐
            │ session_start │          │  tool_call   │          │ 查看时       │
            │ 时从激活列表  │          │ 时动态拦截    │          │ 工具仍在     │
            │ 移除          │          │ （可选）      │          │ 列表中       │
            │               │          │              │          │              │
            │ blockOnCall   │          │ blockOnCall  │          │ 用于调试     │
            │ = false       │          │ = true       │          │ 场景         │
            └───────────────┘          └──────────────┘          └──────────────┘
```

---

## 常见问题

### Q: 配置了但不生效？
- 确认配置文件位于项目根目录的 `.pi/exclusions.json`
- JSON 格式必须合法（无注释、无尾随逗号）
- 确认 `excludeTools` 中的工具名与实际工具名完全一致（区分大小写）

### Q: 如何查看当前有哪些工具被排除了？
- 扩展启动时会在 UI 显示禁用数量
- 如果你有知道查看激活工具的命令，也可配合使用

### Q: 如何临时关闭所有排除规则？
- 删除或重命名项目中的 `.pi/exclusions.json` 文件即可
- 重启 Pi 会话后生效

### Q: `onlyGlobal: true` 是什么意思？
- `user` 作用域的工具通常来自用户安装的扩展/插件
- `project` 作用域的工具通常内置于项目中
- 设为 `true` 时，排除逻辑只对用户安装的全局工具生效，项目内置工具不受影响

---

## 许可证

MIT
