---
name: model-router
description: Configure and manage a local model routing proxy that intercepts LLM API requests and rewrites model parameters. Use when user asks about model mapping, model routing, proxy setup, or wants to ensure all plugins use the correct model.
allowed-tools: Bash, Read, Edit, Write
---

# Model Router

A local proxy middleware that intercepts all Anthropic-compatible API requests and rewrites the `model` field based on a configurable mapping table. This ensures all tools and plugins (claude-mem, etc.) use the correct model, regardless of what model name they internally specify.

## When to Use

- User wants to set up model routing for the first time
- User asks "why is the wrong model being called"
- User wants to change model mappings
- User wants to check proxy status or logs

## Setup (First Time)

### 1. Install the proxy

Run the install script to set up the working directory and default configuration:

```bash
bash "${PLUGIN_DIR}/skills/model-router/scripts/install.sh"
```

Where `${PLUGIN_DIR}` is the plugin's installed path. To find it:

```bash
echo ~/.claude/plugins/cache/forrestchang/claude-model-router/*/skills/model-router/scripts/install.sh
```

### 2. Configure model mapping

Edit `~/.claude-model-router/config.json` to set your upstream API and model mappings:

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

**Fields:**
- `port` — Local port for the proxy (default: 3456)
- `upstream_url` — The real API endpoint to forward requests to
- `model_mapping` — Exact model name mappings (`from` → `to`)
- `default_model` — Fallback model if no mapping matches (set to `null` to disable)
- `log` — Enable request logging (default: true)

### 3. Update ANTHROPIC_BASE_URL

Change `ANTHROPIC_BASE_URL` in `~/.claude/settings.json` to point to the proxy:

```
Old: https://open.bigmodel.cn/api/anthropic
New: http://localhost:3456/api/anthropic
```

The path after the port should match the upstream URL's path exactly.

### 4. Start the proxy

```bash
bash ~/.claude-model-router/start.sh start
```

### 5. Verify

Test that the proxy rewrites models correctly:

```bash
curl -s http://localhost:3456/api/anthropic/v1/messages \
  -H "Authorization: $(grep ANTHROPIC_AUTH_TOKEN ~/.claude/settings.json | cut -d'\"' -f4)" \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{"model":"claude-sonnet-4-6","max_tokens":10,"messages":[{"role":"user","content":"hi"}]}' \
  --max-time 15
```

The response should show `"model": "glm-5.1"` (or whatever you mapped to), confirming the rewrite worked.

## Management Commands

```bash
# Check status and recent logs
bash ~/.claude-model-router/start.sh status

# Restart the proxy (picks up config changes, though hot-reload is also supported)
bash ~/.claude-model-router/start.sh restart

# Stop the proxy
bash ~/.claude-model-router/start.sh stop

# View real-time request logs
tail -f ~/.claude-model-router/logs/router.log
```

## Auto-start

The plugin registers a `SessionStart` hook (`hooks/hooks.json`) that automatically starts the proxy when Claude Code launches. No manual configuration needed — just install the plugin and it works.

How it works:
1. When Claude Code starts, the `SessionStart` hook fires `startup.sh` in the background
2. `startup.sh` ensures `~/.claude-model-router/` has the latest scripts and config
3. Starts the proxy (skips if already running)

For system boot auto-start (optional, in addition to the hook):

```bash
sudo cp skills/model-router/scripts/claude-model-router.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable claude-model-router
```

## How It Works

```
Claude Code / claude-mem / any plugin
        │ all API requests (model: "claude-sonnet-4-6")
        ▼
  http://localhost:3456  ← ANTHROPIC_BASE_URL points here
        │ rewrite model field
        ▼
  https://open.bigmodel.cn/api/anthropic  (model: "GLM-5.1")
```

The proxy reads each request body, finds the `model` field, applies the mapping table, and forwards the modified request to the real upstream API. Responses (including SSE streams) are piped through transparently.

## Hot Reload

The proxy watches `config.json` for changes. After editing the mapping table, the proxy picks up changes within seconds — no restart needed.
