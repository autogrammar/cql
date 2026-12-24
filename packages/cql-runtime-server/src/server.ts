import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { handleRequest, jsonResponse, readJsonBody } from './routes.ts';

// Exceed connect-scenario nginx upstream keepalive_timeout (630s) so Node does
// not reap idle pooled sockets at the 5s default and cause TCP TIME_WAIT churn.
export const DEFAULT_KEEP_ALIVE_TIMEOUT_MS = 650_000;
export const DEFAULT_HEADERS_TIMEOUT_SLACK_MS = 10_000;

function parsePositiveMs(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : fallback;
}

export function resolveKeepAliveTimeouts(
  env: NodeJS.ProcessEnv = process.env,
): { keepAliveTimeout: number; headersTimeout: number } {
  const keepAliveTimeout = parsePositiveMs(
    env.OQL_RUNTIME_KEEPALIVE_TIMEOUT_MS,
    DEFAULT_KEEP_ALIVE_TIMEOUT_MS,
  );
  const defaultHeadersTimeout = keepAliveTimeout + DEFAULT_HEADERS_TIMEOUT_SLACK_MS;
  const requestedHeadersTimeout = parsePositiveMs(
    env.OQL_RUNTIME_HEADERS_TIMEOUT_MS,
    defaultHeadersTimeout,
  );
  const headersTimeout = Math.max(requestedHeadersTimeout, keepAliveTimeout + 1_000);
  return { keepAliveTimeout, headersTimeout };
}

export function createOqlRuntimeServer(
  env: NodeJS.ProcessEnv = process.env,
): http.Server {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const method = req.method ?? 'GET';

    try {
      const body = method === 'POST' ? await readJsonBody(req) : {};
      const handled = await handleRequest(method, url.pathname, body);
      if (!handled) {
        jsonResponse(res, 404, { error: 'not found', path: url.pathname });
        return;
      }
      jsonResponse(res, handled.status, handled.body);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      jsonResponse(res, 400, { error: 'bad request', detail: message });
    }
  });

  const { keepAliveTimeout, headersTimeout } = resolveKeepAliveTimeouts(env);
  // Node.js requires headersTimeout > keepAliveTimeout to avoid premature header timeouts.
  server.keepAliveTimeout = keepAliveTimeout;
  server.headersTimeout = headersTimeout;
  return server;
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(entry) === fileURLToPath(import.meta.url);
  }
}

if (isMainModule()) {
  const host = process.env.OQL_RUNTIME_HOST ?? '0.0.0.0';
  const port = Number(process.env.OQL_RUNTIME_PORT ?? 8101);
  const server = createOqlRuntimeServer();
  server.listen(port, host, () => {
    // eslint-disable-next-line no-console
    console.log(`oql-runtime-server listening on http://${host}:${port}`);
  });

  const shutdown = (signal: NodeJS.Signals): void => {
    // eslint-disable-next-line no-console
    console.log(`oql-runtime-server received ${signal}, shutting down`);
    server.close(() => process.exit(0));
    server.closeAllConnections?.();
    setTimeout(() => process.exit(0), 2_000).unref();
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}
