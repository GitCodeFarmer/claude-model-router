[**English**](README.md)

# Claude Model Router

一个轻量级本地代理中间件，用于 [Claude Code](https://code.claude.com)，拦截 Anthropic 兼容的 API 请求并根据可配置的映射表重写 `model` 字段。

**解决的问题：** 使用第三方 API 代理（如智谱AI、Z.ai）时，插件（如 claude-mem）会发送硬编码的模型名称（如 `claude-sonnet-4-6`），被代理映射到非预期的模型。本路由器确保所有请求使用正确的模型，不受各插件内部指定的影响。

## 工作原理

```
Claude Code / claude-mem / 任意插件
        │ 所有 API 请求 (model: "claude-sonnet-4-6")
        ▼
  http://localhost:3456   ← ANTHROPIC_BASE_URL
        │ 重写 model 字段
        ▼
  https://open.bigmodel.cn/api/anthropic  (model: "GLM-5.1")
```

## 特性

- **通用** — 适用于 Claude Code、claude-mem 及所有使用 `ANTHROPIC_BASE_URL` 的插件
- **可配置** — JSON 映射表，默认回退模型，按模型路由
- **热更新** — 修改 `config.json` 无需重启代理即可生效
- **流式支持** — 完整的 SSE 透传
- **日志** — 所有模型重写带时间戳记录
- **零依赖** — 仅使用 Node.js 内置模块

## 快速开始

### 作为 Claude Code 插件安装

```bash
claude plugin install forrestchang/claude-model-router
```

在 Claude Code 中使用：

```
/model-router
```

### 手动安装

```bash
git clone https://github.com/forrestchang/claude-model-router.git
cd claude-model-router
bash skills/model-router/scripts/install.sh
```

### 配置

编辑 `~/.claude-model-router/config.json`：

```json
{
  "port": 3456,
  "upstream_url": "https://open.bigmodel.cn/api/anthropic",
  "model_mapping": {
    "claude-sonnet-4-6": "GLM-5.1",
    "claude-opus-4-7": "GLM-5.1",
    "claude-haiku-4-5-20251001": "GLM-5.1"
  },
  "default_model": "GLM-5.1",
  "log": true
}
```

| 字段 | 说明 |
|---|---|
| `port` | 代理监听端口（默认：3456） |
| `upstream_url` | 真实的上游 API 地址 |
| `model_mapping` | 精确模型名映射（`源` → `目标`） |
| `default_model` | 无匹配时的回退模型（设为 `null` 禁用） |
| `log` | 启用请求日志（默认：true） |

### 修改 ANTHROPIC_BASE_URL

在 `~/.claude/settings.json` 中将：

```json
"ANTHROPIC_BASE_URL": "https://open.bigmodel.cn/api/anthropic"
```

改为：

```json
"ANTHROPIC_BASE_URL": "http://localhost:3456/api/anthropic"
```

端口后的路径必须与上游 URL 的路径一致。

### 启动

```bash
bash ~/.claude-model-router/start.sh start
```

### 验证

```bash
curl -s http://localhost:3456/api/anthropic/v1/messages \
  -H "Authorization: YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{"model":"claude-sonnet-4-6","max_tokens":10,"messages":[{"role":"user","content":"hi"}]}' \
  --max-time 15
```

响应中应显示 `"model": "glm-5.1"`，确认重写成功。

## 管理

```bash
bash ~/.claude-model-router/start.sh status    # 查看状态和最近日志
bash ~/.claude-model-router/start.sh restart   # 重启（也会重载配置）
bash ~/.claude-model-router/start.sh stop      # 停止代理
tail -f ~/.claude-model-router/logs/router.log # 实时查看请求日志
```

## 开机自启

插件注册了 `SessionStart` hook，在 Claude Code 启动时自动启动代理。无需手动配置。

如需系统开机自启（可选）：

```bash
sudo cp skills/model-router/scripts/claude-model-router.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable claude-model-router
```

## 适用场景

- **智谱AI（open.bigmodel.cn）** — 将 Claude 模型名映射到 GLM 模型
- **Z.ai（api.z.ai）** — 将 Claude 模型名映射到 Z.ai 模型
- **任何 Anthropic 兼容代理** — 确保所有插件使用一致的模型
- **测试** — 将特定模型路由到不同后端进行 A/B 测试

## 系统要求

- Node.js 18+
- Claude Code CLI

## 许可证

MIT
