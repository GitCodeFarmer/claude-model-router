[**中文文档**](README_CN.md)

# Claude Model Router

A lightweight local proxy middleware for [Claude Code](https://code.claude.com) that intercepts Anthropic-compatible API requests and rewrites the `model` field to ensure all plugins use the correct model.

**Problem solved:** When using third-party API proxies (e.g., ZhipuAI, Z.ai), plugins like claude-mem send hardcoded model names (e.g., `claude-sonnet-4-6`) that get mapped to unexpected models. This router rewrites all model names to your configured default model.

## How It Works

```
Claude Code / claude-mem / any plugin
        │ all API requests (any model name)
        ▼
  http://localhost:3456   ← ANTHROPIC_BASE_URL
        │ rewrite model → your default model
        ▼
  upstream API            (correct model name)
```

**Zero dependencies** — uses only Node.js built-in modules.

## Quick Start

### 1. Install plugin

```bash
claude plugin marketplace add GitCodeFarmer/claude-model-router
claude plugin install claude-model-router@claude-model-router
```

### 2. Run setup wizard

In Claude Code:

```
/model-router
```

The wizard will guide you through 4 steps:

| Step | Question | Example |
|---|---|---|
| 1 | Upstream API URL | `https://open.bigmodel.cn/api/anthropic` |
| 2 | Proxy port | `3456` |
| 3 | Default model name | `GLM-5.1` |
| 4 | Startup method | With Claude Code / With system boot / Both / Manual |

After setup, the wizard automatically:
- Generates `~/.claude-model-router/config.json`
- Updates `ANTHROPIC_BASE_URL` in `~/.claude/settings.json`
- Starts the proxy
- Verifies with a test request

## Configuration

Config file: `~/.claude-model-router/config.json`

```json
{
  "port": 3456,
  "upstream_url": "https://open.bigmodel.cn/api/anthropic",
  "default_model": "GLM-5.1",
  "log": true
}
```

| Field | Description |
|---|---|
| `port` | Local port for the proxy (default: 3456) |
| `upstream_url` | Real API endpoint to forward requests to |
| `default_model` | All model names are rewritten to this model. Set `null` to pass through unchanged |
| `log` | Enable request logging (default: true) |

## Management

```bash
bash ~/.claude-model-router/start.sh status    # Check status and recent logs
bash ~/.claude-model-router/start.sh restart   # Restart
bash ~/.claude-model-router/start.sh stop      # Stop
tail -f ~/.claude-model-router/logs/router.log # Real-time request log
```

## Auto-start

- **With Claude Code** — SessionStart hook auto-starts the proxy when Claude Code launches (configured by default)
- **With system boot** — Optionally install as systemd service (choose during setup wizard)

## Use Cases

- **ZhipuAI (open.bigmodel.cn)** — Ensure all requests use GLM-5.1
- **Z.ai (api.z.ai)** — Ensure all requests use the correct Z.ai model
- **Any Anthropic-compatible proxy** — Consistent model usage across all plugins
- **Testing** — Route all requests to a specific model for debugging

## Requirements

- Node.js 18+
- Claude Code CLI

## License

MIT
