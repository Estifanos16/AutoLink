import { execSync } from 'node:child_process';
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
config({ path: path.join(apiRoot, '.env') });

const dbUrl = new URL(process.env.DATABASE_URL as string);
dbUrl.searchParams.set('schema', 'test');

export default function setup(): void {
  execSync('npx prisma migrate deploy', {
    cwd: apiRoot,
    env: { ...process.env, DATABASE_URL: dbUrl.toString() },
    stdio: 'inherit',
  });
}
