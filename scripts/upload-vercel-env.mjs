// Transfers secrets over stdin only. Never prints CLI output or secret values.
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { loadProductionEnv } from './production-env.mjs';

try {
  loadProductionEnv();
  const flag = process.argv.indexOf('--project-id');
  const expected = flag >= 0 ? process.argv[flag + 1] : undefined;
  const linked = JSON.parse(readFileSync('.vercel/project.json', 'utf8'));
  if (!expected || !/^prj_[a-zA-Z0-9]+$/.test(expected) || linked.projectId !== expected) {
    throw new Error('Confirm the linked Kohomada Vercel project ID with --project-id before uploading.');
  }
  for (const key of ['MONGODB_URI', 'AUTH_SECRET']) {
    // All shell text is constant or an allowlisted key. Values never become command arguments.
    const args = ['--yes', 'vercel@69.12.0', 'env', 'add', key, '--environment', 'production', '--type', 'secret', '--yes'];
    const child = process.platform === 'win32'
      ? spawn('cmd.exe', ['/d', '/s', '/c', `npx ${args.join(' ')}`], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true })
      : spawn('npx', args, { stdio: ['pipe', 'ignore', 'ignore'] });
    child.stdin.on('error', () => {});
    child.stdin.end(process.env[key]);
    const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
    if (code !== 0) throw new Error(`Could not add ${key}. Check sign-in and project access; existing variables are never overwritten by this script.`);
    console.log(`${key}: added as a Production Secret. Value not displayed.`);
  }
  console.log('Environment setup complete. No deployment was started.');
} catch (error) {
  const message = error.message;
  console.error(message.startsWith('Confirm the linked') || message.startsWith('Could not add ') ? message : 'Environment upload blocked. Check production configuration, Vercel login, and local project link. Details suppressed.');
  process.exitCode = 1;
}
