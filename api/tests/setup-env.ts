import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
config({ path: path.join(apiRoot, '.env') });

// Point the app at the isolated `test` schema inside the dev database.
const dbUrl = new URL(process.env.DATABASE_URL as string);
dbUrl.searchParams.set('schema', 'test');
process.env.DATABASE_URL = dbUrl.toString();

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'vitest-only-jwt-secret-not-a-real-credential';
process.env.JWT_EXPIRES_IN = '15m';
