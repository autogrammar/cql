import assert from 'node:assert/strict';
import { test } from 'node:test';

import { handleRequest } from '../src/routes.ts';

const hardware_map = {
  actions: { inspect: { profiles: [
    { environment: 'lab', usageMode: 'demo', command: 'preview' },
    { environment: 'lab', usageMode: 'test', command: 'check' },
  ] } },
  objectActionMap: {},
  funcImplementations: { inspect: { steps: [] } },
};

test('resolve-func keeps empty strings and prefers snake case over camel case', async () => {
  const result = await handleRequest('POST', '/api/oql/resolve-func', {
    hardware_map, func_name: 'inspect', funcName: 'missing', environment: '',
    usage_mode: '', usageMode: 'test',
  });
  assert.equal(result?.status, 200);
  assert.equal((result?.body as Record<string, unknown>).environment, '');
  assert.equal((result?.body as Record<string, unknown>).usage_mode, '');
});

test('resolve-func accepts camel case and defaults missing options to null', async () => {
  const result = await handleRequest('POST', '/api/oql/resolve-func', {
    hardware_map, funcName: 'inspect', usage_mode: null, usageMode: 'demo',
  });
  assert.equal(result?.status, 200);
  assert.equal((result?.body as Record<string, unknown>).environment, null);
  assert.equal((result?.body as Record<string, unknown>).usage_mode, 'demo');
  const missing = await handleRequest('POST', '/api/oql/resolve-func', { hardware_map });
  assert.equal(missing?.status, 400);
});

test('resolve-task selects by usage mode and rejects the wrong environment', async () => {
  const task = { function: 'inspect' };
  const options = { hardware_map, task, usage_mode: 'test', usageMode: 'demo' };
  const resolve = (environment: string) =>
    handleRequest('POST', '/api/oql/resolve-task', { ...options, environment });
  const result = await resolve('lab');
  assert.equal(result?.status, 200);
  assert.equal((result?.body as { mapping: { command: string } }).mapping.command, 'check');
  assert.equal((await resolve('other'))?.status, 400);
});
