// Dry-run by default. Uses only this application's recorded, server-generated public IDs.
import { existsSync } from 'node:fs';
import mongoose from 'mongoose';
import { createLogoStorage, logoStorageReady } from '../lib/logo-storage.mjs';
import { loadProductionEnv } from './production-env.mjs';

try {
  const args = process.argv.slice(2);
  if (args.some(arg => !['--production', '--apply'].includes(arg))) throw new Error('Invalid arguments.');
  const production = args.includes('--production');
  const apply = args.includes('--apply');
  let uri;
  if (production) {
    uri = loadProductionEnv();
  } else {
    if (existsSync('.env.local')) process.loadEnvFile('.env.local');
    uri = process.env.MONGODB_URI;
    // An accidental local invocation must never operate on the production database.
    if (!uri || !/^mongodb(?:\+srv)?:\/\/[^/]+\/kohomada_dev(?:\?|$)/.test(uri)) {
      throw new Error('The local database must be kohomada_dev.');
    }
  }
  if (apply && !logoStorageReady()) throw new Error('Cloudinary configuration is required.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 2, bufferCommands: false });
  const result = await createLogoStorage(mongoose.connection.db).sweep({ apply });
  console.log(`${apply ? 'APPLY' : 'DRY RUN'}: ${JSON.stringify(result)}`);
  console.log('At most 100 due records checked. New uploads have a 24-hour grace period.');
  if (result.failed) process.exitCode = 1;
} catch {
  console.error('Logo cleanup failed. Check the selected database and Cloudinary configuration; details suppressed. Use --production only for the existing kohomada Atlas database.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
