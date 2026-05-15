#!/usr/bin/env bash
#
# Claude Model Router — Auto-startup script
# Called by SessionStart hook to ensure the proxy is running.
#
set -euo pipefail

PLUGIN_ROOT="${CLAUDE_PLUGIN_ROOT:-}"
TARGET_DIR="$HOME/.claude-model-router"

# If the working directory doesn't exist yet, install from plugin
if [ ! -f "$TARGET_DIR/server.mjs" ]; then
  mkdir -p "$TARGET_DIR/logs"
  if [ -n "$PLUGIN_ROOT" ] && [ -f "$PLUGIN_ROOT/skills/model-router/scripts/server.mjs" ]; then
    cp "$PLUGIN_ROOT/skills/model-router/scripts/server.mjs" "$TARGET_DIR/server.mjs"
    cp "$PLUGIN_ROOT/skills/model-router/scripts/start.sh" "$TARGET_DIR/start.sh"
    chmod +x "$TARGET_DIR/start.sh"
  fi
fi

# Create default config if missing
if [ ! -f "$TARGET_DIR/config.json" ]; then
  if [ -n "$PLUGIN_ROOT" ] && [ -f "$PLUGIN_ROOT/skills/model-router/../../../config.example.json" ]; then
    cp "$PLUGIN_ROOT/skills/model-router/../../../config.example.json" "$TARGET_DIR/config.json"
  else
    cat > "$TARGET_DIR/config.json" << 'EOF'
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
EOF
  fi
fi

# Start the proxy (skip if already running)
bash "$TARGET_DIR/start.sh" start 2>/dev/null || true
