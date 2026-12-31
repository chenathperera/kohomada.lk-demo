// Transfers secrets over stdin only. Never prints CLI output or secret values.
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { loadProductionEnv } from './production-env.mjs';

async function vercel(args, input) {
  // Only constant command text, allowlisted variable names and validated project IDs are used.
  // Secret values travel over stdin, and the CLI receives no application credentials in its env.
  const cliEnv = { ...process.env, VERCEL_TELEMETRY_DISABLED: '1' };
  for (const key of ['MONGODB_URI', 'AUTH_SECRET', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) delete cliEnv[key];
  const command = ['--yes', 'vercel@69.12.0', ...args];
  const child = process.platform === 'win32'
    ? spawn('cmd.exe', ['/d', '/s', '/c', `npx ${command.join(' ')}`], { env: cliEnv, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    : spawn('npx', command, { env: cliEnv, stdio: ['pipe', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', data => { output += data; });
  // Never display or persist raw CLI output: even listing can include Config values.
  child.stderr.resume();
  child.stdin.on('error', () => {});
  child.stdin.end(input ?? '');
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
  if (code !== 0) throw new Error('Vercel environment operation failed. Check login, project access and variable scope; CLI details suppressed.');
  return output;
}

function metadata(raw) {
  const result = JSON.parse(raw);
  const entries = Array.isArray(result) ? result : result.envs ?? result.environmentVariables ?? result.variables;
  if (!Array.isArray(entries)) throw new Error('Unexpected Vercel metadata response.');
  return entries.map(entry => ({
    id: entry.id, key: entry.key, type: entry.type, target: [...(entry.target ?? [])].sort(),
    gitBranch: entry.gitBranch ?? null, updatedAt: entry.updatedAt ?? null,
  })).sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

try {
  loadProductionEnv();
  const flag = process.argv.indexOf('--project-id');
  const expected = flag >= 0 ? process.argv[flag + 1] : undefined;
  const linked = JSON.parse(readFileSync('.vercel/project.json', 'utf8'));
  if (!expected || !/^prj_[a-zA-Z0-9]+$/.test(expected) || linked.projectId !== expected) {
    throw new Error('Confirm the linked Kohomada Vercel project ID with --project-id before uploading.');
  }
  const checkOnly = process.argv.includes('--check-cloudinary');
  const cloudinaryOnly = process.argv.includes('--cloudinary-only') || checkOnly;
  if (cloudinaryOnly && expected !== 'prj_QTMGoyL1cQcEAiYAEtLYyzG2dj49') throw new Error('Wrong Cloudinary target project.');
  const keys = cloudinaryOnly
    ? ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']
    : ['MONGODB_URI', 'AUTH_SECRET'];
  const target = ['--project', expected, '--scope', 'drop-me'];
  const list = async () => metadata(await vercel(['env', 'ls', ...target, '--json']));
  const before = await list();
  if (!checkOnly) {
    if (keys.some(key => !process.env[key]?.trim())) throw new Error('Required production variables are missing.');
    for (const key of keys) {
      const existing = before.filter(entry => entry.key === key && entry.target.includes('production'));
      if (existing.some(entry => entry.target.length !== 1 || entry.gitBranch)) throw new Error('Production variable shares another scope; refusing to change it.');
      if (existing.length && !cloudinaryOnly) throw new Error(`Could not add ${key}. Existing MongoDB/authentication values are never overwritten.`);
      const args = ['env', 'add', key, ...target, '--environment', 'production', '--type', 'secret', '--yes', '--json'];
      if (existing.length) args.push('--force', '--confirm-name', key);
      await vercel(args, process.env[key]);
      console.log(`${key}: saved as a Production Secret. Value not displayed.`);
    }
  }
  const after = checkOnly ? before : await list();
  const unrelated = entries => entries.filter(entry => !keys.includes(entry.key));
  if (JSON.stringify(unrelated(before)) !== JSON.stringify(unrelated(after))) throw new Error('Unrelated Vercel metadata changed during setup; review required.');
  const configured = keys.map(key => ({ key, entries: after.filter(entry => entry.key === key).map(({ target, type }) => ({ target, type })) }));
  console.log(JSON.stringify({ projectId: expected, variables: configured, unrelatedVariablesUnchanged: true }));
  if (!checkOnly && configured.some(({ entries }) => !entries.some(entry => entry.target.length === 1 && entry.target[0] === 'production' && ['secret', 'sensitive'].includes(entry.type)))) {
    throw new Error('Production Secret metadata verification failed.');
  }
  console.log(`${checkOnly ? 'Metadata check' : 'Environment setup'} complete. No deployment was started.`);
} catch (error) {
  const message = error.message;
  console.error(/^(Confirm the linked|Could not add |Vercel environment operation failed|Production variable shares|Unrelated Vercel metadata|Production Secret metadata|Required production|Wrong Cloudinary)/.test(message)
    ? message : 'Environment upload blocked. Check production configuration, Vercel login, and local project link. Details suppressed.');
  process.exitCode = 1;
}
