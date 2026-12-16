import assert from 'node:assert/strict';
import test from 'node:test';
import { cmdToSteps } from '../src/oql-cmd-steps.ts';

function steps(cmd: string, args: Record<string, unknown>) {
  return cmdToSteps({ cmd, args, line: 1, raw: cmd });
}

test('RANGE yields the same ordered limits as MIN then MAX', () => {
  const common = { sensor: 'temp', unit: '°C' };
  const range = steps('RANGE', { ...common, min: 0, max: 7.5 });
  assert.deepEqual(range, [
    { type: 'min', parameter: 'temp', value: '0', unit: '°C' },
    { type: 'max', parameter: 'temp', value: '7.5', unit: '°C' },
  ]);
  assert.deepEqual(range, [
    ...steps('min', { ...common, value: 0 }),
    ...steps('MAX', { ...common, value: 7.5 }),
  ]);
});

test('missing limits use empty strings and units are passed through', () => {
  assert.deepEqual(steps('range', { sensor: null, min: false, max: null }), [
    { type: 'min', parameter: '', value: 'false', unit: undefined },
    { type: 'max', parameter: '', value: '', unit: undefined },
  ]);
  assert.deepEqual(steps('MIN', { sensor: 0, unit: 0 }), [
    { type: 'min', parameter: '0', value: '', unit: 0 },
  ]);
});
