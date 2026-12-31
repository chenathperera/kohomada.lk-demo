// Invoked by the masked Windows dialog. Values arrive only through stdin.
import { readFileSync, writeFileSync } from 'node:fs';
import { updateCloudinaryEnv } from '../lib/cloudinary-env.mjs';

const files = ['.env.local', '.env.production.local'];
let originals;
let stage = 'reading-input';
try {
  let input = '';
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 4096) throw new Error('Input too large.');
  }
  const values = JSON.parse(input.replace(/^\uFEFF/, ''));
  if (values.CLOUDINARY_CLOUD_NAME !== 'dgyuyhmhc') throw new Error('Wrong product environment.');
  stage = 'reading-files';
  originals = files.map(file => readFileSync(file, 'utf8'));
  stage = 'preservation-check';
  const contents = originals.map(current => updateCloudinaryEnv(current, values));
  stage = 'writing-files';
  if (!process.argv.includes('--check')) {
    for (let i = 0; i < files.length; i++) writeFileSync(files[i], contents[i], { mode: 0o600 });
  }
  console.log('Saved Cloudinary settings locally; existing variables preserved.');
} catch (error) {
  writeFileSync('.backup/cloudinary-save-diagnostics.json', JSON.stringify({ stage, code: String(error?.code ?? 'validation-failed') }));
  if (originals && stage === 'writing-files' && !process.argv.includes('--check')) {
    for (let i = 0; i < files.length; i++) {
      try { writeFileSync(files[i], originals[i], { mode: 0o600 }); } catch { /* No secret diagnostics. */ }
    }
  }
  console.error('Credential save failed; details suppressed. Check file access and credential format.');
  process.exitCode = 1;
}
