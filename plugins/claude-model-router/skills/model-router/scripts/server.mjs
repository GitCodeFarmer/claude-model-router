#!/usr/bin/env node

/**
 * Claude Model Router — lightweight local proxy.
 * Intercepts Anthropic-compatible API requests, rewrites the `model` field
 * based on a configurable mapping, then forwards to the real upstream.
 *
 * Zero dependencies — uses only Node.js built-in modules.
 */

import http from 'http';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const LOG_PATH = path.join(__dirname, 'logs', 'router.log');
const PID_PATH = path.join(__dirname, 'router.pid');

// ── Config ──────────────────────────────────────────────────────────────────

function loadConfig() {
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
}

let config = loadConfig();
const PORT = config.port || 3456;
const UPSTREAM_URL = new URL(config.upstream_url || 'https://open.bigmodel.cn/api/anthropic');
const MODEL_MAPPING = config.model_mapping || {};
const DEFAULT_MODEL = config.default_model || null;
const LOG_ENABLED = config.log !== false;
const UPSTREAM_HTTPS = UPSTREAM_URL.protocol === 'https:';

// ── Logging ─────────────────────────────────────────────────────────────────

function log(msg) {
  const ts = new Date().toISOString();
  console.log(`[${ts}] ${msg}`);
}

// ── Model rewrite ───────────────────────────────────────────────────────────

function rewriteModel(model) {
  if (MODEL_MAPPING[model]) return MODEL_MAPPING[model];
  if (DEFAULT_MODEL) return DEFAULT_MODEL;
  return model;
}

// ── Request handling ────────────────────────────────────────────────────────

function handleRequest(req, res) {
  const chunks = [];

  req.on('data', (chunk) => chunks.push(chunk));
  req.on('error', (err) => {
    log(`[error] reading request body: ${err.message}`);
    res.writeHead(500);
    res.end(JSON.stringify({ error: 'proxy read error' }));
  });

  req.on('end', () => {
    let bodyBuf = Buffer.concat(chunks);
    let bodyStr = bodyBuf.toString('utf-8');
    let originalModel = null;
    let mappedModel = null;

    // Rewrite model in JSON body for POST requests
    if (req.method === 'POST' && bodyStr.length > 0) {
      try {
        const json = JSON.parse(bodyStr);
        if (json.model) {
          originalModel = json.model;
          mappedModel = rewriteModel(originalModel);
          if (mappedModel !== originalModel) {
            json.model = mappedModel;
            bodyStr = JSON.stringify(json);
            bodyBuf = Buffer.from(bodyStr, 'utf-8');
          }
        }
      } catch {
        // Not JSON — pass through unchanged
      }
    }

    if (originalModel && mappedModel) {
      log(`[rewrite] ${req.method} ${req.url}  model: ${originalModel} → ${mappedModel}`);
    }

    // Build upstream request headers
    const fwdHeaders = { ...req.headers };
    fwdHeaders['host'] = UPSTREAM_URL.host;
    fwdHeaders['content-length'] = bodyBuf.length;

    const options = {
      hostname: UPSTREAM_URL.hostname,
      port: UPSTREAM_URL.port || (UPSTREAM_HTTPS ? 443 : 80),
      path: req.url,
      method: req.method,
      headers: fwdHeaders,
    };

    const proxyReq = (UPSTREAM_HTTPS ? https : http).request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    });

    proxyReq.on('error', (err) => {
      log(`[error] upstream: ${err.message}`);
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'upstream unreachable', message: err.message }));
      }
    });

    proxyReq.write(bodyBuf);
    proxyReq.end();
  });
}

// ── Server ──────────────────────────────────────────────────────────────────

const server = http.createServer(handleRequest);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Is another instance running?`);
    console.error(`Kill it with: kill $(cat ${PID_PATH})`);
  } else {
    console.error('Server error:', err.message);
  }
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', () => {
  // Write PID file
  fs.writeFileSync(PID_PATH, String(process.pid));

  log(`[start] Listening on http://127.0.0.1:${PORT}`);
  log(`[start] Upstream: ${UPSTREAM_URL.href}`);
  log('[start] Model mappings:');
  for (const [from, to] of Object.entries(MODEL_MAPPING)) {
    log(`  ${from} → ${to}`);
  }
  if (DEFAULT_MODEL) {
    log(`  * (default) → ${DEFAULT_MODEL}`);
  }
});

// Graceful shutdown
function shutdown(signal) {
  log(`[${signal}] Shutting down`);
  server.close(() => {
    try { fs.unlinkSync(PID_PATH); } catch {}
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Watch config for hot-reload
let configWatcher = null;
try {
  configWatcher = fs.watch(CONFIG_PATH, () => {
    try {
      const newConfig = loadConfig();
      // Update mutable references
      Object.keys(MODEL_MAPPING).forEach((k) => delete MODEL_MAPPING[k]);
      Object.assign(MODEL_MAPPING, newConfig.model_mapping || {});
      log('[reload] config.json updated — mappings reloaded');
    } catch (e) {
      log(`[warn] config reload failed: ${e.message}`);
    }
  });
} catch {
  // fs.watch not available on some systems
}
