[**English**](README.md)

# Claude Model Router

一个轻量级本地代理中间件，用于 [Claude Code](https://code.claude.com)，拦截 Anthropic 兼容的 API 请求并重写 `model` 字段，确保所有插件使用正确的模型。

**解决的问题：** 使用第三方 API 代理（如智谱AI、Z.ai）时，插件（如 claude-mem）发送硬编码的模型名称，被代理映射到非预期的模型。本路由器将所有模型名统一重写为你配置的默认模型。

## 工作原理

```
Claude Code / claude-mem / 任意插件
        │ 所有 API 请求（任意模型名）
        ▼
  http://localhost:3456   ← ANTHROPIC_BASE_URL
        │ 重写 model → 你的默认模型
        ▼
  上游 API               （正确的模型名）
```

**零依赖** — 仅使用 Node.js 内置模块。

## 快速开始

### 1. 安装插件

```bash
claude plugin marketplace add GitCodeFarmer/claude-model-router
claude plugin install claude-model-router@claude-model-router
```

### 2. 运行安装向导

在 Claude Code 中：

```
/model-router
```

向导会引导你完成 4 个步骤：

| 步骤 | 问题 | 示例 |
|---|---|---|
| 1 | 上游 API 地址 | `https://open.bigmodel.cn/api/anthropic` |
| 2 | 代理端口 | `3456` |
| 3 | 默认模型名称 | `GLM-5.1` |
| 4 | 启动方式 | 随 Claude Code / 随系统启动 / 两者都要 / 手动 |

安装完成后，向导会自动：
- 生成 `~/.claude-model-router/config.json`
- 更新 `~/.claude/settings.json` 中的 `ANTHROPIC_BASE_URL`
- 启动代理
- 发送测试请求验证

## 配置

配置文件：`~/.claude-model-router/config.json`

```json
{
  "port": 3456,
  "upstream_url": "https://open.bigmodel.cn/api/anthropic",
  "default_model": "GLM-5.1",
  "log": true
}
```

| 字段 | 说明 |
|---|---|
| `port` | 代理监听端口（默认：3456） |
| `upstream_url` | 真实的上游 API 地址 |
| `default_model` | 所有模型名重写为此模型。设为 `null` 则透传不改 |
| `log` | 启用请求日志（默认：true） |

## 管理

```bash
bash ~/.claude-model-router/start.sh status    # 查看状态和最近日志
bash ~/.claude-model-router/start.sh restart   # 重启
bash ~/.claude-model-router/start.sh stop      # 停止
tail -f ~/.claude-model-router/logs/router.log # 实时查看请求日志
```

## 自动启动

- **随 Claude Code** — SessionStart hook 在 Claude Code 启动时自动启动代理（默认已配置）
- **随系统启动** — 可选安装为 systemd 服务（在安装向导中选择）

## 适用场景

- **智谱AI（open.bigmodel.cn）** — 确保所有请求使用 GLM-5.1
- **Z.ai（api.z.ai）** — 确保所有请求使用正确的 Z.ai 模型
- **任何 Anthropic 兼容代理** — 确保所有插件使用一致的模型
- **测试** — 将所有请求路由到特定模型进行调试

## 系统要求

- Node.js 18+
- Claude Code CLI

## 许可证

MIT
