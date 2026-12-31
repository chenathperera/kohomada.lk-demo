import 'server-only';
import mongoose from 'mongoose';
import { validateProductionMongoUri } from './mongodb-config.mjs';

// Kept on globalThis so warm serverless invocations and dev reloads share one connection.
const cache = globalThis as typeof globalThis & { mongooseConnection?: Promise<typeof mongoose> };

export async function connectToDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set.');
  if (process.env.NODE_ENV === 'production') validateProductionMongoUri(uri);

  // 1 = connected. After a dropped connection the driver reconnects by itself.
  if (mongoose.connection.readyState === 1) return;

  cache.mongooseConnection ??= mongoose.connect(uri, {
    // Atlas connection strings often leave the database name out, which would mean "test".
    dbName: /^mongodb(?:\+srv)?:\/\/[^/]+\/[^?]+/.test(uri) ? undefined : 'kohomada',
    bufferCommands: false,
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 8000,
  });

  try {
    await cache.mongooseConnection;
  } catch (error) {
    cache.mongooseConnection = undefined; // let the next request try again
    throw error;
  }
}
