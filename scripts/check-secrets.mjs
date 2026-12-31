// A targeted pre-deployment check, not a substitute for a full security review.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const files = [...new Set(git('ls-files', '-c', '-o', '--exclude-standard', '-z').split('\0').filter(Boolean))];
const protectedPaths = ['.env', '.env.local', '.env.production.local', '.env.preview.local', '.env.production', '.vercel/project.json'];
const issues = [];
for (const file of protectedPaths) {
  try { git('check-ignore', '--quiet', file); } catch { issues.push(`${file}: not ignored by Git`); }
}
const tracked = git('ls-files', '-z').split('\0').filter(Boolean);
for (const file of tracked) {
  if (/(^|\/)\.env(?:\.|$)/.test(file) && file !== '.env.example') issues.push(`${file}: sensitive env file tracked`);
}
const secrets = [];
for (const file of ['.env.local', '.env.production.local']) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^(MONGODB_URI|AUTH_SECRET|BLOB_READ_WRITE_TOKEN|CLOUDINARY_API_KEY|CLOUDINARY_API_SECRET)=(.+)$/.exec(line);
    if (!match) continue;
    const value = match[2].replace(/^["']|["']$/g, '');
    if (match[1] !== 'MONGODB_URI' && value.length >= 8) secrets.push(value);
    if (match[1] === 'MONGODB_URI') {
      try {
        const password = decodeURIComponent(new URL(value).password);
        if (password) secrets.push(value);
        if (password.length >= 8) secrets.push(password);
      } catch { /* Pending setup. */ }
    }
  }
}
function inspect(file, includePatterns) {
  if (!existsSync(file) || !statSync(file).isFile()) return;
  const data = readFileSync(file);
  if (secrets.some(secret => data.includes(Buffer.from(secret)))) issues.push(`${file}: contains a local secret value`);
  if (includePatterns) {
    const text = data.toString('utf8');
    if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text) || /(?:ghp_|github_pat_)[A-Za-z0-9_]{30,}/.test(text)) {
      issues.push(`${file}: possible hard-coded credential`);
    }
  }
}
for (const file of files) inspect(file, !file.endsWith('check-secrets.mjs'));
function inspectBundles(path) {
  if (!existsSync(path)) return;
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const file = join(path, entry.name);
    if (entry.isDirectory()) inspectBundles(file); else inspect(file, false);
  }
}
inspectBundles('.next/static');
if (issues.length) { for (const issue of issues) console.error(issue); process.exitCode = 1; }
else console.log('PASS: env files ignored and untracked; no configured secret values in Git candidate files or browser bundles.');
