[**中文文档**](README_CN.md)

# Claude Model Router

A lightweight local proxy middleware for [Claude Code](https://code.claude.com) that intercepts Anthropic-compatible API requests and rewrites the `model` field based on configurable mappings.

**Problem solved:** When using third-party API proxies (e.g., ZhipuAI, Z.ai), plugins like claude-mem send hardcoded model names (e.g., `claude-sonnet-4-6`) that get mapped to unexpected models by the proxy. This router ensures all requests use the correct model, regardless of what each plugin internally specifies.

## How It Works

```
Claude Code / claude-mem / any plugin
        │ all API requests (model: "claude-sonnet-4-6")
        ▼
  http://localhost:3456   ← ANTHROPIC_BASE_URL
        │ rewrite model field
        ▼
  https://open.bigmodel.cn/api/anthropic  (model: "GLM-5.1")
```

The proxy:
1. Accepts all Anthropic-compatible API requests on a local port
2. Parses the JSON body and finds the `model` field
3. Applies the mapping table (e.g., `claude-sonnet-4-6` → `GLM-5.1`)
4. Forwards the modified request to the real upstream API
5. Streams the response back transparently (full SSE support)

**Zero dependencies** — uses only Node.js built-in modules.

## Features

- **Universal** — works for Claude Code, claude-mem, and any plugin that uses `ANTHROPIC_BASE_URL`
- **Configurable** — JSON mapping table, default fallback model, per-model routing
- **Hot reload** — edit `config.json` without restarting the proxy
- **Streaming** — full SSE pass-through for streaming responses
- **Logging** — all model rewrites logged with timestamps
- **Auto-start** — systemd service included for boot-time startup

## Quick Start

### Install as Claude Code Plugin

```bash
claude plugin install forrestchang/claude-model-router
```

Then in Claude Code, use the skill:

```
/model-router
```

### Manual Install

```bash
git clone https://github.com/forrestchang/claude-model-router.git
cd claude-model-router
bash skills/model-router/scripts/install.sh
```

### Configure

Edit `~/.claude-model-router/config.json`:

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

| Field | Description |
|---|---|
| `port` | Local port for the proxy (default: 3456) |
| `upstream_url` | Real API endpoint to forward requests to |
| `model_mapping` | Exact model name mappings (`from` → `to`) |
| `default_model` | Fallback model if no mapping matches (set `null` to disable) |
| `log` | Enable request logging (default: true) |

### Update ANTHROPIC_BASE_URL

In `~/.claude/settings.json`, change:

```json
"ANTHROPIC_BASE_URL": "https://open.bigmodel.cn/api/anthropic"
```

to:

```json
"ANTHROPIC_BASE_URL": "http://localhost:3456/api/anthropic"
```

The path after the port must match the upstream URL's path.

### Start

```bash
bash ~/.claude-model-router/start.sh start
```

### Verify

```bash
curl -s http://localhost:3456/api/anthropic/v1/messages \
  -H "Authorization: YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{"model":"claude-sonnet-4-6","max_tokens":10,"messages":[{"role":"user","content":"hi"}]}' \
  --max-time 15
```

The response should show `"model": "glm-5.1"`, confirming the rewrite.

## Management

```bash
bash ~/.claude-model-router/start.sh status    # Check status and recent logs
bash ~/.claude-model-router/start.sh restart   # Restart (also reloads config)
bash ~/.claude-model-router/start.sh stop      # Stop the proxy
tail -f ~/.claude-model-router/logs/router.log # Real-time request log
```

## Auto-start

The plugin registers a `SessionStart` hook that automatically starts the proxy when Claude Code launches. No manual setup needed — just install the plugin.

For system boot auto-start (optional):

```bash
sudo cp skills/model-router/scripts/claude-model-router.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable claude-model-router
```

## Use Cases

- **ZhipuAI (open.bigmodel.cn)** — Map Claude model names to GLM models
- **Z.ai (api.z.ai)** — Map Claude model names to Z.ai models
- **Any Anthropic-compatible proxy** — Ensure consistent model usage across all plugins
- **Testing** — Route specific models to different backends for A/B testing

## Requirements

- Node.js 18+
- Claude Code CLI

## License

MIT
