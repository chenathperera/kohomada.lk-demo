import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv } from 'node:util';
import { updateCloudinaryEnv } from '../lib/cloudinary-env.mjs';

const values = { CLOUDINARY_CLOUD_NAME: 'unit-cloud', CLOUDINARY_API_KEY: '12345678901', CLOUDINARY_API_SECRET: 'unit_secret_value' };

test('credential setup preserves every unrelated variable and comment', () => {
  const original = '# private settings\r\nMONGODB_URI="mongodb://localhost/kohomada_dev"\r\nAUTH_SECRET=unchanged-value\r\nOTHER="a value with # punctuation"\r\n';
  const result = updateCloudinaryEnv(original, values);
  assert.ok(result.startsWith(original));
  const parsed = parseEnv(result);
  for (const [key, value] of Object.entries(parseEnv(original))) assert.equal(parsed[key], value);
  for (const [key, value] of Object.entries(values)) assert.equal(parsed[key], value);
});

test('credential setup replaces Cloudinary entries without altering MongoDB or auth', () => {
  const original = 'MONGODB_URI=keep-mongo\nCLOUDINARY_API_KEY=old\nAUTH_SECRET=keep-auth\nexport CLOUDINARY_API_SECRET=old\nCLOUDINARY_CLOUD_NAME=old\n';
  const result = updateCloudinaryEnv(original, values);
  assert.equal(parseEnv(result).MONGODB_URI, 'keep-mongo');
  assert.equal(parseEnv(result).AUTH_SECRET, 'keep-auth');
  for (const key of Object.keys(values)) assert.equal(result.match(new RegExp(`^${key}=`, 'gm')).length, 1);
});

test('credential setup rejects line injection, quotes and missing values', () => {
  for (const key of Object.keys(values)) {
    assert.throws(() => updateCloudinaryEnv('AUTH_SECRET=keep', { ...values, [key]: '' }));
    assert.throws(() => updateCloudinaryEnv('AUTH_SECRET=keep', { ...values, [key]: 'value\nAUTH_SECRET=changed' }));
  }
});
