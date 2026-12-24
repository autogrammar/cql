import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { once } from 'node:events';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';

import {
  DEFAULT_HEADERS_TIMEOUT_SLACK_MS,
  DEFAULT_KEEP_ALIVE_TIMEOUT_MS,
  createOqlRuntimeServer,
  resolveKeepAliveTimeouts,
} from '../src/server.ts';

describe('oql-runtime-server keepalive timeouts', () => {
  it('defaults keepAliveTimeout above 630s nginx upstream and keeps headersTimeout strictly higher', () => {
    const timeouts = resolveKeepAliveTimeouts({});
    assert.equal(timeouts.keepAliveTimeout, DEFAULT_KEEP_ALIVE_TIMEOUT_MS);
    assert.ok(timeouts.keepAliveTimeout > 630_000);
    assert.equal(
      timeouts.headersTimeout,
      DEFAULT_KEEP_ALIVE_TIMEOUT_MS + DEFAULT_HEADERS_TIMEOUT_SLACK_MS,
    );
    assert.ok(timeouts.headersTimeout > timeouts.keepAliveTimeout);
  });

  it('honors env overrides and enforces headersTimeout > keepAliveTimeout', () => {
    const custom = resolveKeepAliveTimeouts({
      OQL_RUNTIME_KEEPALIVE_TIMEOUT_MS: '720000',
      OQL_RUNTIME_HEADERS_TIMEOUT_MS: '600000',
    });
    assert.equal(custom.keepAliveTimeout, 720_000);
    assert.equal(custom.headersTimeout, 721_000);

    const invalid = resolveKeepAliveTimeouts({
      OQL_RUNTIME_KEEPALIVE_TIMEOUT_MS: '-10',
      OQL_RUNTIME_HEADERS_TIMEOUT_MS: 'abc',
    });
    assert.equal(invalid.keepAliveTimeout, DEFAULT_KEEP_ALIVE_TIMEOUT_MS);
    assert.equal(
      invalid.headersTimeout,
      DEFAULT_KEEP_ALIVE_TIMEOUT_MS + DEFAULT_HEADERS_TIMEOUT_SLACK_MS,
    );
  });
});

describe('oql-runtime-server HTTP socket reuse', () => {
  let server: http.Server;
  let baseUrl = '';

  before(async () => {
    server = createOqlRuntimeServer({});
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('no address');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    server.close();
    await once(server, 'close');
  });

  it('applies configured timeouts and reuses one keep-alive TCP socket across requests', async () => {
    assert.equal(server.keepAliveTimeout, DEFAULT_KEEP_ALIVE_TIMEOUT_MS);
    assert.ok(server.headersTimeout > server.keepAliveTimeout);

    const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
    try {
      const remotePorts: Array<number | undefined> = [];
      const doHealth = () =>
        new Promise<number>((resolve, reject) => {
          const req = http.get(new URL('/health', baseUrl), { agent }, (res) => {
            remotePorts.push(res.socket.localPort);
            res.resume();
            res.on('end', () => resolve(res.statusCode ?? 0));
          });
          req.on('error', reject);
        });

      assert.equal(await doHealth(), 200);
      assert.equal(await doHealth(), 200);
      assert.equal(remotePorts.length, 2);
      assert.ok(remotePorts[0]);
      assert.equal(remotePorts[1], remotePorts[0]);
    } finally {
      agent.destroy();
    }
  });
});

describe('oql-runtime-server graceful shutdown', () => {
  it('exits with code 0 promptly on SIGTERM even when run as main module', async () => {
    const serverPath = path.resolve(import.meta.dirname, '..', 'src', 'server.ts');
    const child = spawn(process.execPath, [...process.execArgv, serverPath], {
      env: { ...process.env, OQL_RUNTIME_HOST: '127.0.0.1', OQL_RUNTIME_PORT: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const started = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('server did not start in time')), 5_000);
      child.stdout.on('data', (chunk) => {
        const text = String(chunk);
        if (text.includes('listening on')) {
          clearTimeout(timer);
          resolve(text);
        }
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`server exited early with code ${code}`));
      });
    });
    assert.match(started, /listening on/);

    const t0 = Date.now();
    child.kill('SIGTERM');
    const exitCode = await new Promise<number | null>((resolve) => {
      child.once('exit', (code) => resolve(code));
    });
    assert.equal(exitCode, 0);
    assert.ok(Date.now() - t0 < 2_000, `shutdown took ${Date.now() - t0}ms`);
  });
});
