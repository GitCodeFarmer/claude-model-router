#!/usr/bin/env bash
#
# Claude Model Router — Install script
# Copies server files to ~/.claude-model-router/ and creates default config.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET_DIR="$HOME/.claude-model-router"

# Create target directory
mkdir -p "$TARGET_DIR/logs"

# Copy server and management script
cp "$SCRIPT_DIR/server.mjs" "$TARGET_DIR/server.mjs"
cp "$SCRIPT_DIR/start.sh" "$TARGET_DIR/start.sh"
chmod +x "$TARGET_DIR/start.sh"

# Create default config if not exists
if [ ! -f "$TARGET_DIR/config.json" ]; then
  cat > "$TARGET_DIR/config.json" << 'DEFAULT_CONFIG'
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
DEFAULT_CONFIG
  echo "Created default config at $TARGET_DIR/config.json"
  echo "Edit it to match your upstream API and desired model mappings."
else
  echo "Config already exists at $TARGET_DIR/config.json — keeping your settings."
fi

echo ""
echo "Installation complete!"
echo ""
echo "Next steps:"
echo "  1. Edit $TARGET_DIR/config.json with your model mappings"
echo "  2. Update ANTHROPIC_BASE_URL in ~/.claude/settings.json to http://localhost:3456/api/anthropic"
echo "  3. Start the proxy: bash $TARGET_DIR/start.sh start"
