import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOLDER_ROLE, giveFolderAccess } from '../scripts/cloudinary-folder.mjs';

const keys = { cloudName: 'unit-cloud', adminKey: '111111111111111', adminSecret: 'admin-secret-value', appKey: '222222222222222', pause: 0 };

/** Answers like Cloudinary's Admin API, as documented, and remembers every request. */
function cloud({ folders = [], roles = [], refuse, lose } = {}) {
  const calls = [], shared = roles.map(id => ({ id }));
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  const request = async (url, { method, headers, body }) => {
    const path = new URL(url).pathname.replace('/v1_1/unit-cloud/', '');
    calls.push({ method, path, body: body && JSON.parse(body) });
    assert.equal(headers.authorization, `Basic ${btoa(`${keys.adminKey}:${keys.adminSecret}`)}`);
    if (refuse) return reply({ error: { message: refuse } }, 401);
    if (path === 'folders/kohomada' && method === 'GET') {
      return folders.length ? reply({ folders }) : reply({ error: { message: "Can't find folder" } }, 404);
    }
    const created = /^folders\/(kohomada\/(businesses|locations))$/.exec(path);
    if (created && method === 'POST') {
      folders.push({ name: created[2], path: created[1], external_id: 'folder-id' });
      return reply({ success: true });
    }
    if (path === 'folder_operations/invite/folder-id') {
      if (method === 'GET') return reply({ shared_with: [{ type: 'user', id: 'someone', roles: [{ id: FOLDER_ROLE }] }, { type: 'apiKey', id: keys.appKey, roles: shared }] });
      if (!lose) shared.push(...JSON.parse(body).roles.map(id => ({ id })));
      return reply({ success: true });
    }
    throw new Error(`Unexpected request: ${method} ${path}`);
  };
  return { calls, request };
}
const folder = () => [{ name: 'other', path: 'kohomada/other', external_id: 'other-id' }, { name: 'businesses', path: 'kohomada/businesses', external_id: 'folder-id' }];

test('a missing folder is created and only that folder is shared, with only the website key', async () => {
  const { calls, request } = cloud();
  assert.deepEqual(await giveFolderAccess({ ...keys, request }), { created: true, already: false });
  const changes = calls.filter(call => call.method !== 'GET');
  assert.deepEqual(changes, [
    { method: 'POST', path: 'folders/kohomada/businesses', body: undefined },
    { method: 'POST', path: 'folder_operations/invite/folder-id', body: { principal: { id: keys.appKey, type: 'apiKey' }, operation: 'add', roles: ['cld::role::folder::manager'] } },
  ]);
});

test('the folder for location photos is handled the same way', async () => {
  const { calls, request } = cloud({ folders: folder().slice(0, 1) });
  assert.deepEqual(await giveFolderAccess({ ...keys, request, target: 'kohomada/locations' }), { created: true, already: false });
  assert.deepEqual(calls.filter(call => call.method !== 'GET').map(call => call.path), ['folders/kohomada/locations', 'folder_operations/invite/folder-id']);
});

test('an existing folder is not created again', async () => {
  const { calls, request } = cloud({ folders: folder() });
  assert.deepEqual(await giveFolderAccess({ ...keys, request }), { created: false, already: false });
  assert.equal(calls.filter(call => call.method !== 'GET').length, 1);
});

test('nothing is changed when the key already has access', async () => {
  const { calls, request } = cloud({ folders: folder(), roles: [FOLDER_ROLE] });
  assert.deepEqual(await giveFolderAccess({ ...keys, request }), { created: false, already: true });
  assert.ok(calls.every(call => call.method === 'GET'));
});

test('a lower role is not mistaken for enough access', async () => {
  const { calls, request } = cloud({ folders: folder(), roles: ['cld::role::folder::contributor'] });
  assert.equal((await giveFolderAccess({ ...keys, request })).already, false);
  assert.equal(calls.filter(call => call.method === 'POST').length, 1);
});

test('access that Cloudinary does not confirm is reported as a failure', async () => {
  await assert.rejects(giveFolderAccess({ ...keys, request: cloud({ folders: folder(), lose: true }).request }), /did not confirm/);
});

test('a refusal says why, without any key or secret', async () => {
  const token = btoa(`${keys.adminKey}:${keys.adminSecret}`);
  const { calls, request } = cloud({ refuse: `Unknown key ${keys.adminKey} ${keys.adminSecret} ${token} ${keys.appKey}` });
  await assert.rejects(giveFolderAccess({ ...keys, request }), error => {
    assert.match(error.message, /HTTP 401.*Unknown key/);
    for (const value of [keys.adminKey, keys.adminSecret, token, keys.appKey]) assert.ok(!error.message.includes(value));
    return true;
  });
  assert.equal(calls.length, 1);
});

test('the website key cannot be used as the admin key, and network errors stay private', async () => {
  const { calls, request } = cloud();
  await assert.rejects(giveFolderAccess({ ...keys, adminKey: keys.appKey, request }), /Master Admin key/);
  await assert.rejects(giveFolderAccess({ ...keys, appKey: '', request }), /own Cloudinary key first/);
  assert.equal(calls.length, 0);
  await assert.rejects(giveFolderAccess({ ...keys, request: async () => { throw new Error(keys.adminSecret); } }), /could not be reached/);
});
