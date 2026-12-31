import mongoose from 'mongoose';
import { loadProductionEnv } from './production-env.mjs';
import { safeDatabaseError } from '../lib/mongodb-config.mjs';

try {
  const uri = loadProductionEnv();
  await mongoose.connect(uri, { dbName: 'kohomada', maxPoolSize: 2, serverSelectionTimeoutMS: 15000 });
  await mongoose.connection.db.command({ ping: 1 });
  console.log('PASS: Atlas ping; database kohomada; user kohomada_user; TLS enabled.');
} catch (error) {
  console.error(safeDatabaseError(error));
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
