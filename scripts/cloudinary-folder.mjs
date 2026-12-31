// Gives the website's Cloudinary key access to its two image folders, and to nothing else.
// Cloudinary's own website cannot do this for a key, only its Admin API can, called with a Master Admin key.
// That key arrives from the masked dialog through stdin, stays in memory, and is never saved or printed.
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { LOCATION_FOLDER, LOGO_FOLDER } from '../lib/logo-storage.mjs';

/** The only folder role that may also delete images, which the cleanup of unused ones needs. */
export const FOLDER_ROLE = 'cld::role::folder::manager';

export async function giveFolderAccess({ cloudName, adminKey, adminSecret, appKey, target = LOGO_FOLDER, request = fetch, pause = 1000 }) {
  if (!appKey) throw new Error('Save the website\'s own Cloudinary key first.');
  if (adminKey === appKey) throw new Error('This is the website\'s own key. Enter a Master Admin key instead.');
  const token = Buffer.from(`${adminKey}:${adminSecret}`).toString('base64');
  const hide = text => [token, adminSecret, adminKey, appKey].reduce((clean, value) => clean.replaceAll(value, '[hidden]'), text);

  async function call(method, path, body) {
    let response;
    try {
      response = await request(`https://api.cloudinary.com/v1_1/${cloudName}/${path}`, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(20_000),
        headers: { authorization: `Basic ${token}`, ...(body && { 'content-type': 'application/json' }) },
        ...(body && { body: JSON.stringify(body) }),
      });
    } catch {
      throw new Error('Cloudinary could not be reached. Check the internet connection and try again.');
    }
    if (response.ok) return response.json();
    if (method === 'GET' && response.status === 404) return null;
    const reason = (await response.json().catch(() => null))?.error?.message ?? response.headers.get('x-cld-error') ?? 'no reason given';
    throw new Error(`Cloudinary refused ${method} ${path.split('?')[0]} (HTTP ${response.status}): ${hide(String(reason)).slice(0, 300)}`);
  }

  // Looks only inside "kohomada", so folders of other projects are never read.
  const find = async () => (await call('GET', `folders/${target.split('/')[0]}?max_results=500`))
    ?.folders?.find(folder => folder.path === target);
  let folder = await find();
  const created = !folder;
  if (created) {
    await call('POST', `folders/${target}`);
    for (let attempt = 0; attempt < 5 && !(folder = await find()); attempt++) await wait(pause);
  }
  if (!folder?.external_id) throw new Error(`The folder ${target} was not found after creating it. Try again in a minute.`);

  const sharing = `folder_operations/invite/${folder.external_id}`;
  const allowed = async () => ((await call('GET', sharing))?.shared_with ?? [])
    .some(({ type, id, roles }) => type === 'apiKey' && id === appKey && roles?.some(role => role.id === FOLDER_ROLE));
  const already = await allowed();
  if (!already) {
    await call('POST', sharing, { principal: { id: appKey, type: 'apiKey' }, operation: 'add', roles: [FOLDER_ROLE] });
    if (!(await allowed())) throw new Error('Cloudinary did not confirm the access. Try again in a minute.');
  }
  return { created, already };
}

async function main() {
  const dryRun = process.argv.includes('--check'); // the dialog's self-test
  const report = { state: 'failed', message: '', updatedAt: new Date().toISOString() };
  try {
    let input = '';
    for await (const chunk of process.stdin) input += chunk;
    const entered = JSON.parse(input.replace(/^\uFEFF/, ''));
    const saved = parseEnv(readFileSync('.env.local', 'utf8'));
    if (entered.CLOUDINARY_CLOUD_NAME !== saved.CLOUDINARY_CLOUD_NAME) throw new Error('The cloud name does not match .env.local.');
    if (dryRun) {
      report.message = 'Dialog check passed. Cloudinary was not contacted.';
    } else {
      const done = [];
      for (const target of [LOGO_FOLDER, LOCATION_FOLDER]) {
        const { created, already } = await giveFolderAccess({
          target,
          cloudName: entered.CLOUDINARY_CLOUD_NAME,
          adminKey: entered.CLOUDINARY_API_KEY,
          adminSecret: entered.CLOUDINARY_API_SECRET,
          appKey: saved.CLOUDINARY_API_KEY,
        });
        done.push(already ? `The website's key already had access to ${target}.`
          : `The website's key now has access to ${target}.${created ? ' The folder was created.' : ''}`);
      }
      report.message = done.join(' ');
    }
    report.state = 'completed';
    console.log(report.message);
  } catch (error) {
    report.message = error instanceof SyntaxError ? 'The dialog sent nothing usable.' : error.message;
    console.error(report.message);
    process.exitCode = 1;
  }
  if (!dryRun) writeFileSync('.backup/cloudinary-folder-access.json', JSON.stringify(report, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
