import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readProjectConfig } from './project-config.mjs';

const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
if (!raw) {
  console.log('FIREBASE_SERVICE_ACCOUNT not set; skipping database rules deploy.');
  process.exit(0);
}
const { firebaseConfig } = readProjectConfig();
const install = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { stdio: 'inherit' });
if (install.status !== 0) process.exit(install.status ?? 1);
const dir = mkdtempSync(join(tmpdir(), 'rr-'));
const keyFile = join(dir, 'key.json');
try {
  JSON.parse(raw);
  writeFileSync(keyFile, raw, { mode: 0o600 });
  const result = spawnSync('npx', ['firebase', 'deploy', '--only', 'database', '--project', firebaseConfig.projectId, '--non-interactive'], {
    stdio: 'inherit',
    env: { ...process.env, GOOGLE_APPLICATION_CREDENTIALS: keyFile },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
  const seed = spawnSync('node', ['scripts/seed-admin.mjs'], { stdio: 'inherit', env: { ...process.env, GOOGLE_APPLICATION_CREDENTIALS: keyFile } });
  if (seed.status !== 0) console.warn('Admin seeding failed; the site still deploys. Run npm run seed:admin later.');
  process.exit(0);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
