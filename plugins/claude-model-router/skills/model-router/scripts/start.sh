#!/usr/bin/env bash
#
# Claude Model Router — start / stop / status
#
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="$DIR/router.pid"
LOG_FILE="$DIR/logs/router.log"

is_running() {
  if [ -f "$PID_FILE" ]; then
    local pid
    pid=$(cat "$PID_FILE")
    if kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
    rm -f "$PID_FILE"
  fi
  return 1
}

case "${1:-start}" in
  start)
    if is_running; then
      echo "Already running (PID $(cat "$PID_FILE"))"
      exit 0
    fi
    echo "Starting Claude Model Router..."
    nohup node "$DIR/server.mjs" >> "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
    sleep 1
    if is_running; then
      echo "Started (PID $(cat "$PID_FILE"))"
    else
      echo "Failed to start. Check $LOG_FILE"
      exit 1
    fi
    ;;
  stop)
    if is_running; then
      pid=$(cat "$PID_FILE")
      echo "Stopping (PID $pid)..."
      kill "$pid"
      sleep 1
      if kill -0 "$pid" 2>/dev/null; then
        kill -9 "$pid"
      fi
      rm -f "$PID_FILE"
      echo "Stopped"
    else
      echo "Not running"
    fi
    ;;
  restart)
    "$0" stop
    "$0" start
    ;;
  status)
    if is_running; then
      echo "Running (PID $(cat "$PID_FILE"))"
      echo ""
      echo "Recent logs:"
      tail -5 "$LOG_FILE" 2>/dev/null || echo "(no logs)"
    else
      echo "Not running"
    fi
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|status}"
    exit 1
    ;;
esac
