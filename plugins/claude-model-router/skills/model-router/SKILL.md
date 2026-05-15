---
name: model-router
description: Setup wizard for local model routing proxy. Guides user through configuration step by step. Use when user asks to set up model routing, change proxy config, or asks "why is the wrong model being called".
allowed-tools: Bash, Read, Edit, Write
---

# Model Router — Setup Wizard

A local proxy that intercepts Anthropic-compatible API requests and rewrites the `model` field so all tools and plugins use the correct model.

## When to Use

- First-time setup after installing the plugin
- User wants to change proxy configuration
- User asks about model mapping or routing
- User wants to check proxy status

## Step-by-Step Setup

**ALWAYS follow these steps in order. Ask the user ONE question at a time before proceeding.**

### Step 0: Check existing setup

Check if the proxy is already configured:

```bash
cat ~/.claude-model-router/config.json 2>/dev/null
```

If the file exists, show the current config and ask: "Model Router is already configured. Do you want to reconfigure or just check status?"

If reconfiguring, continue from Step 1. If checking status, run:

```bash
bash ~/.claude-model-router/start.sh status
```

### Step 1: Upstream API URL

Ask the user:

> **Step 1/4: What is your upstream API URL?**
>
> This is the real API endpoint the proxy will forward requests to.
>
> Common options:
> - ZhipuAI: `https://open.bigmodel.cn/api/anthropic`
> - Z.ai: `https://api.z.ai/api/anthropic`
> - Anthropic direct: `https://api.anthropic.com`
>
> Or enter a custom URL.

Wait for the user's answer, save as `UPSTREAM_URL`.

### Step 2: Proxy port

Ask the user:

> **Step 2/4: Which local port should the proxy listen on?**
>
> Default: `3456`
>
> Press Enter to use the default, or enter a custom port.

Wait for the user's answer. Default to `3456` if empty. Save as `PORT`.

### Step 3: Default model

Ask the user:

> **Step 3/4: What is the default model to use when no mapping matches?**
>
> All unmapped model names in API requests will be rewritten to this model.
>
> Common options:
> - `GLM-5.1`
> - `GLM-4.7`
> - `claude-sonnet-4-6`
>
> Or enter a custom model name. Enter `null` to disable (unmapped models pass through unchanged).

Wait for the user's answer. Save as `DEFAULT_MODEL`.

### Step 4: Startup method

Ask the user:

> **Step 4/4: How should the proxy start?**
>
> 1. **With Claude Code session** (recommended) — auto-starts when Claude Code launches via SessionStart hook
> 2. **With system boot** — runs as a systemd service, always on
> 3. **Both** — hook for Claude Code + systemd for system boot
> 4. **Manual only** — start/stop by yourself

Wait for the user's choice. Save as `STARTUP_METHOD`.

### Step 5: Generate configuration

Generate `~/.claude-model-router/config.json` based on user answers:

```bash
mkdir -p ~/.claude-model-router/logs
```

Write the config file:

```json
{
  "port": PORT,
  "upstream_url": "UPSTREAM_URL",
  "default_model": DEFAULT_MODEL,
  "log": true
}
```

### Step 6: Copy scripts

Find the plugin's installed path and copy scripts:

```bash
PLUGIN_SCRIPTS=$(find ~/.claude/plugins/cache -path "*/claude-model-router/*/skills/model-router/scripts/start.sh" 2>/dev/null | head -1)
if [ -n "$PLUGIN_SCRIPTS" ]; then
  PLUGIN_DIR=$(dirname "$PLUGIN_SCRIPTS")
  cp "$PLUGIN_DIR/server.mjs" ~/.claude-model-router/server.mjs
  cp "$PLUGIN_DIR/start.sh" ~/.claude-model-router/start.sh
  chmod +x ~/.claude-model-router/start.sh
fi
```

### Step 7: Update ANTHROPIC_BASE_URL

Extract the path from the upstream URL and construct the proxy URL. For example:
- Upstream: `https://open.bigmodel.cn/api/anthropic` → Proxy: `http://localhost:PORT/api/anthropic`
- Upstream: `https://api.anthropic.com` → Proxy: `http://localhost:PORT`

Update `~/.claude/settings.json` — change `ANTHROPIC_BASE_URL` to the proxy URL.

Show the user what changed:
> Updated ANTHROPIC_BASE_URL in settings.json:
> `OLD_URL` → `http://localhost:PORT/...`

### Step 8: Start the proxy

```bash
bash ~/.claude-model-router/start.sh start
```

### Step 9: Handle startup method

Based on `STARTUP_METHOD`:

**If "With Claude Code session" or "Both":**
The SessionStart hook is already registered via `hooks/hooks.json`. Tell the user it's configured.

**If "With system boot" or "Both":**

```bash
sudo tee /etc/systemd/system/claude-model-router.service << EOF
[Unit]
Description=Claude Model Router
After=network.target

[Service]
Type=simple
ExecStart=$(which node) $HOME/.claude-model-router/server.mjs
Restart=on-failure
RestartSec=5
StandardOutput=append:$HOME/.claude-model-router/logs/router.log
StandardError=append:$HOME/.claude-model-router/logs/router.log

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable claude-model-router
```

**If "Manual only":** No additional setup needed.

### Step 10: Verify

Test the proxy with a real API request:

```bash
AUTH_TOKEN=$(python3 -c "import json; print(json.load(open('$HOME/.claude/settings.json'))['env']['ANTHROPIC_AUTH_TOKEN'])")
curl -s http://localhost:PORT/v1/messages \
  -H "Authorization: $AUTH_TOKEN" \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{"model":"test-model","max_tokens":10,"messages":[{"role":"user","content":"hi"}]}' \
  --max-time 15
```

If the response contains `"model": "DEFAULT_MODEL"`, the proxy is working correctly.

Show the user the setup summary:

> **Setup complete!**
>
> - Proxy: `http://localhost:PORT`
> - Upstream: `UPSTREAM_URL`
> - Default model: `DEFAULT_MODEL`
> - Startup: `STARTUP_METHOD`
>
> Management: `bash ~/.claude-model-router/start.sh {start|stop|restart|status}`

## Status Check (Quick)

When user just wants to check status without reconfiguring:

```bash
bash ~/.claude-model-router/start.sh status
```

## How It Works

```
Claude Code / claude-mem / any plugin
        │ all API requests
        ▼
  http://localhost:PORT   ← ANTHROPIC_BASE_URL
        │ rewrite model field to default_model
        ▼
  UPSTREAM_URL            (with correct model name)
```

## Hot Reload

The proxy watches `config.json`. Edit `~/.claude-model-router/config.json` to change settings — no restart needed.
