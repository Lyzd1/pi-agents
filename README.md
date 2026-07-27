# Pi Agents — Pi Coding Agent 扩展/插件集合

本仓库收集了 [Pi Coding Agent](https://github.com/earendil-works/pi-coding-agent) 的各类扩展与插件。

## 目录结构

```
pi-agents/
├── README.md                       # 本文件
├── notify-complete/                # Windows 任务完成弹窗通知扩展
│   ├── @notify-complete.ts         # 扩展源码
│   └── README.md                   # 使用说明
└── pi-project-exclusions/          # 项目级工具排除控制器
    ├── index.ts                    # 扩展入口
    ├── config.ts                   # 配置读取与规则匹配
    └── README.md                   # 使用说明
```

## 扩展列表

| 扩展 | 路径 | 说明 |
|------|------|------|
| [@notify-complete](notify-complete/) | `notify-complete/` | 任务完成时弹出 Windows Toast 通知 |
| [@pi-project-exclusions](pi-project-exclusions/) | `pi-project-exclusions/` | 项目级工具排除控制器 |

## 安装方式

将对应扩展的 `.ts` 文件复制到 `~/.pi/agent/extensions/` 目录并重启 Pi agent 即可。

详情见各扩展目录下的 `README.md`。
