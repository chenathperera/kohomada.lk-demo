import { existsSync } from 'node:fs';
import { validateProductionMongoUri } from '../lib/mongodb-config.mjs';

export function loadProductionEnv() {
  if (!existsSync('.env.production.local')) throw new Error('Run the secure production setup first.');
  delete process.env.MONGODB_URI;
  delete process.env.AUTH_SECRET;
  for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) delete process.env[key];
  process.loadEnvFile('.env.production.local');
  const uri = validateProductionMongoUri(process.env.MONGODB_URI);
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    throw new Error('Production AUTH_SECRET must contain at least 32 random characters.');
  }
  return uri;
}
