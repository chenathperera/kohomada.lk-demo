// Creates the admin account, or resets its password if the email already exists.
//   npm run create-admin                                   uses .env.local
//   npm run create-admin -- --env .env.production.local    uses another file
import { existsSync } from 'node:fs';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { validateProductionMongoUri, safeDatabaseError } from '../lib/mongodb-config.mjs';

const flag = process.argv.indexOf('--env');
const inlineEnv = process.argv.slice(2).find(arg => arg.startsWith('--env='));
const envFile = inlineEnv ? inlineEnv.slice('--env='.length) : flag > 0 ? process.argv[flag + 1] : '.env.local';

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (process.argv.length > 2 && !inlineEnv && flag < 0) stop('Unrecognized arguments. Use npm run create-admin:production for Atlas. Nothing was changed.');
if (!envFile || !existsSync(envFile)) stop(`${envFile ?? 'The env file'} does not exist. Copy .env.example first.`);
delete process.env.MONGODB_URI; // the chosen file decides which database is used
process.loadEnvFile(envFile);
const uri = process.env.MONGODB_URI;
if (!uri) stop(`MONGODB_URI is not set in ${envFile}.`);

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) stdout.write(chunk);
    done();
  },
});
const prompt = createInterface({ input: stdin, output, terminal: stdin.isTTY });
const lines = stdin.isTTY ? null : prompt[Symbol.asyncIterator]();
async function ask(question, secret = false) {
  stdout.write(question);
  hidden = secret;
  const answer = lines ? (await lines.next()).value ?? '' : await prompt.question('');
  hidden = false;
  if (secret) stdout.write('\n');
  return answer;
}

try {
  if (envFile.endsWith('.env.production.local')) validateProductionMongoUri(uri);
  await mongoose.connect(uri, {
    // Same rule as lib/mongodb.ts.
    dbName: /^mongodb(?:\+srv)?:\/\/[^/]+\/[^?]+/.test(uri) ? undefined : 'kohomada',
    serverSelectionTimeoutMS: 8000,
  });
  const { name } = mongoose.connection;
  console.log(`Connected to database "${name}".`);

  const email = (await ask('Admin email: ')).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That is not a valid email address.');

  const admins = mongoose.connection.collection('admins');
  await admins.createIndex({ email: 1 }, { unique: true });
  if (await admins.findOne({ email })) {
    const answer = await ask('This admin already exists. Reset the password? (yes/no): ');
    if (answer.trim().toLowerCase() !== 'yes') throw new Error('Nothing was changed.');
  }

  const password = await ask('Password (at least 12 characters, not shown): ', true);
  if (password.length < 12) throw new Error('Use at least 12 characters.');
  if (Buffer.byteLength(password) > 72) throw new Error('Use at most 72 bytes.'); // bcrypt ignores the rest
  if (password !== (await ask('Repeat the password: ', true))) throw new Error('The passwords do not match.');

  await admins.updateOne(
    { email },
    {
      $set: { passwordHash: await bcrypt.hash(password, 12), failedAttempts: 0, lockUntil: null },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true },
  );
  console.log('Admin account is ready.');
} catch (error) {
  const safeMessages = ['That is not a valid email address.', 'Nothing was changed.', 'Use at least 12 characters.', 'Use at most 72 bytes.', 'The passwords do not match.', 'Production must use Atlas, kohomada_user, and the explicit kohomada database.', 'A valid production Atlas URI is required.'];
  console.error(safeMessages.includes(error.message) ? error.message : safeDatabaseError(error));
  process.exitCode = 1;
} finally {
  prompt.close();
  await mongoose.disconnect();
}
