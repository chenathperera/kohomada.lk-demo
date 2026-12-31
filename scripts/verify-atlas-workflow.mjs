// Exercises the built production API. Deletes only this run's exact test identities.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { loadProductionEnv } from './production-env.mjs';
import { safeDatabaseError } from '../lib/mongodb-config.mjs';

const marker = `ATLAS VERIFY ${randomUUID()}`;
const email = `atlas-verify-${randomUUID()}@example.invalid`;
const password = randomBytes(24).toString('hex');
const adminId = new mongoose.Types.ObjectId();
const origin = 'http://127.0.0.1:4100';
let server;
let connected = false;
let cookie;
let ownerCookie;
let testId;
const ownerEmail = `atlas-verify-owner-${randomUUID()}@example.invalid`;
const ownerPassword = randomBytes(24).toString('hex');
const form = {
  name: marker, category: 'Services', businessType: 'Other', brNumber: 'VERIFY-BR-1234', yearEstablished: '2020',
  hours: { days: ['mon', 'tue'], open24: false, opens: '08:30', closes: '20:00' }, payments: ['Cash'],
  description: 'TEST RECORD - temporary deployment verification', ownerName: 'Verification Owner',
  email: ownerEmail, password: ownerPassword, phone: '0770000000', district: 'Gampaha', town: 'Weliweriya',
  address: 'TEST RECORD - temporary deployment verification', website: '',
};

async function request(path, { method = 'GET', body, authenticated = false, as = cookie, requestOrigin = origin } = {}) {
  const multipart = body instanceof FormData;
  return fetch(`${origin}${path}`, {
    method, signal: AbortSignal.timeout(25000), redirect: 'manual',
    headers: { Origin: requestOrigin, ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
      ...(authenticated && as ? { Cookie: as } : {}) },
    ...(body ? { body: multipart ? body : JSON.stringify(body) } : {}),
  });
}
function register(details) {
  const body = new FormData();
  body.set('data', JSON.stringify(details));
  return request('/api/businesses', { method: 'POST', body });
}
const ownerLogin = () => request('/api/owner/login', { method: 'POST', body: { email: ownerEmail, password: ownerPassword } });
/** The owner has a password but no session until the business is approved. */
async function assertNoOwnerAccess(status) {
  const response = await ownerLogin();
  assert.equal(response.status, 200, 'Owner password must be accepted');
  assert.equal((await response.json()).status, status, `Owner must be told the business is ${status}`);
  assert.equal(response.headers.get('set-cookie'), null, `An owner of a ${status} business must not get a session`);
}
async function visible() {
  const response = await request('/api/businesses');
  assert.equal(response.status, 200, 'Public listings must load');
  const text = await response.text();
  const { businesses } = JSON.parse(text);
  assert.ok(![ownerEmail, form.ownerName, form.brNumber].some(value => text.includes(value)), 'Owner details must stay private');
  assert.ok(businesses.every(row => !('status' in row) && !('createdAt' in row)), 'Only public fields are returned');
  return businesses.some(row => row.id === testId);
}

try {
  const uri = loadProductionEnv();
  // Do not accidentally exercise another process already listening on the test port.
  await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(4100, '127.0.0.1', () => probe.close(resolve));
  });
  await mongoose.connect(uri, { dbName: 'kohomada', maxPoolSize: 2, serverSelectionTimeoutMS: 15000 });
  connected = true;
  await mongoose.connection.db.command({ ping: 1 });
  console.log(`Verification business marker: ${marker}; temporary admin ID: ${adminId}; temporary owner: ${ownerEmail}.`);
  // Do not touch the permanent admin account or its login/lockout state.
  await mongoose.connection.collection('admins').insertOne({
    _id: adminId, email, passwordHash: await bcrypt.hash(password, 12),
    failedAttempts: 0, lockUntil: null, createdAt: new Date(),
  });
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '4100', '--hostname', '127.0.0.1'], {
    cwd: process.cwd(), env: { ...process.env, NODE_ENV: 'production' }, stdio: 'ignore', windowsHide: true,
  });
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error('Verification server could not start; port 4100 must be free.');
    try { if ((await request('/admin/login')).status === 200) { ready = true; break; } } catch { /* Starting. */ }
    await delay(500);
  }
  assert.ok(ready, 'Production server must become ready');
  assert.equal((await request('/api/admin/businesses')).status, 401, 'Anonymous admin access must be denied');
  assert.equal((await request('/api/auth/login', { method: 'POST', body: { email, password }, requestOrigin: 'https://example.invalid' })).status, 403, 'Cross-origin login must be denied');
  assert.equal((await register({ ...form, status: 'approved' })).status, 400, 'Extra registration fields must be rejected');
  assert.equal((await request('/api/owner/business')).status, 401, 'Anonymous dashboard access must be denied');
  const submitted = await register(form);
  assert.equal(submitted.status, 201, 'Registration must succeed');
  const submission = await submitted.json();
  testId = submission.id;
  assert.equal(submission.status, 'pending');
  assert.equal(await visible(), false, 'Pending test record must stay private');
  assert.equal((await register(form)).status, 409, 'Duplicate submission must be blocked');
  const testFilter = { _id: new mongoose.Types.ObjectId(testId), 'formData.name': marker, 'formData.phone': '+94770000000' };
  assert.equal((await mongoose.connection.collection('businesses').findOne(testFilter))?.status, 'pending', 'Atlas must store pending registration');
  const owner = await mongoose.connection.collection('businessowners').findOne({ email: ownerEmail });
  assert.equal(String(owner?.businessId), testId, 'Atlas must link the owner account to the business');
  assert.ok(owner.passwordHash.startsWith('$2') && !JSON.stringify(owner).includes(ownerPassword), 'Owner password must be stored only as a hash');
  await assertNoOwnerAccess('pending');
  console.log('PASS: registration saved in Atlas as pending, hidden publicly, duplicate and invalid fields blocked, owner kept out.');

  const login = await request('/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(login.status, 200, 'Temporary admin must sign in');
  const setCookie = login.headers.get('set-cookie');
  assert.ok(setCookie && /httponly/i.test(setCookie) && /secure/i.test(setCookie) && /samesite=strict/i.test(setCookie), 'Production cookie security flags must be set');
  cookie = setCookie.split(';')[0];
  assert.equal((await request(`/api/admin/businesses/${testId}`, { authenticated: true })).status, 200, 'Authenticated admin must see test details');
  assert.equal((await request(`/api/admin/businesses/${testId}/status`, { method: 'PATCH', body: { status: 'approved' } })).status, 401, 'Anonymous approval must be denied');
  assert.equal((await request(`/api/admin/businesses/${testId}/status`, { method: 'PATCH', body: { status: 'approved' }, authenticated: true, requestOrigin: 'https://example.invalid' })).status, 403, 'Cross-origin approval must be denied');
  for (const status of ['approved', 'rejected']) {
    assert.equal((await request(`/api/admin/businesses/${testId}/status`, { method: 'PATCH', body: { status }, authenticated: true })).status, 200, 'Status change must succeed');
    assert.equal((await mongoose.connection.collection('businesses').findOne(testFilter))?.status, status, 'Atlas must store new status');
    assert.equal(await visible(), status === 'approved', 'Public visibility must follow approval');
    if (status === 'approved') {
      const signedIn = await ownerLogin();
      const ownerSetCookie = signedIn.headers.get('set-cookie');
      assert.ok(ownerSetCookie && /httponly/i.test(ownerSetCookie) && /secure/i.test(ownerSetCookie) && /samesite=strict/i.test(ownerSetCookie), 'Owner cookie security flags must be set');
      ownerCookie = ownerSetCookie.split(';')[0];
      const dashboard = await request('/api/owner/business', { authenticated: true, as: ownerCookie });
      assert.equal(dashboard.status, 200, 'An approved owner must reach the dashboard');
      assert.equal((await dashboard.json()).business.id, testId, 'The owner must get their own business');
      assert.equal((await request('/api/admin/businesses', { authenticated: true, as: ownerCookie })).status, 401, 'An owner must not reach admin data');
    }
  }
  assert.equal((await request('/api/owner/business', { authenticated: true, as: ownerCookie })).status, 403, 'Rejection must close the dashboard');
  await assertNoOwnerAccess('rejected');
  console.log('PASS: admin sign-in, protected approval/rejection, Atlas status updates, public visibility, and owner access.');
  const logout = await request('/api/auth/logout', { method: 'POST', authenticated: true });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie') ?? '', /max-age=0/i, 'Logout must expire the cookie');
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.equal((await request('/api/auth/login', { method: 'POST', body: { email, password: 'invalid-test-password' } })).status, 401);
  }
  assert.equal((await request('/api/auth/login', { method: 'POST', body: { email, password } })).status, 401, 'Lockout must block the correct password too');
  const locked = await mongoose.connection.collection('admins').findOne({ _id: adminId, email });
  assert.ok(locked.lockUntil > new Date(), 'Lockout must persist in Atlas');
  console.log('PASS: secure cookie flags, logout, CSRF protection, and database-backed login lockout.');
} catch (error) {
  console.error(error?.code === 'ERR_ASSERTION' ? `FAIL: ${error.message.split('\n')[0]}` : safeDatabaseError(error));
  process.exitCode = 1;
} finally {
  if (server && server.exitCode === null) {
    server.kill();
    await new Promise(resolve => { server.once('exit', resolve); setTimeout(resolve, 5000).unref(); });
  }
  if (connected) {
    try {
      const businesses = mongoose.connection.collection('businesses');
      // Exact random marker remains safe even if the HTTP response was interrupted before returning its ID.
      const filter = { 'formData.name': marker, 'formData.phone': '+94770000000',
        ...(testId ? { _id: new mongoose.Types.ObjectId(testId) } : {}) };
      await businesses.deleteOne(filter);
      const owners = mongoose.connection.collection('businessowners');
      await owners.deleteOne({ email: ownerEmail });
      assert.equal(await owners.countDocuments({ email: ownerEmail }), 0);
      await mongoose.connection.collection('admins').deleteOne({ _id: adminId, email });
      assert.equal(await businesses.countDocuments(filter), 0);
      assert.equal(await mongoose.connection.collection('admins').countDocuments({ _id: adminId, email }), 0);
      console.log('PASS: this run\'s exact test business, owner and temporary admin removed; permanent records untouched.');
    } catch {
      console.error(`CLEANUP BLOCKED: inspect only business marker "${marker}" , owner "${ownerEmail}" and temporary admin ID ${adminId}.`);
      process.exitCode = 1;
    }
  }
  await mongoose.disconnect();
}
