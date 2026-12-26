// Local development only. Never overwrite existing configuration.
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
for (const app of ['backend', 'frontend']) {
  const path = app + '/.env';
  if (!existsSync(path)) {
    const text = readFileSync(path + '.example', 'utf8')
      .replace('YOUR_RANDOM_SECRET_OF_32_OR_MORE_CHARACTERS', randomBytes(48).toString('hex'))
      .replace('YOUR_MONGODB_ATLAS_CONNECTION_STRING', 'mongodb://127.0.0.1:27017/billlens');
    writeFileSync(path, text, { flag: 'wx', mode: 0o600 });
    console.log('Created ' + path);
  } else console.log('Preserved ' + path);
  if (!process.argv.includes('--env-only')) {
    const install = spawnSync('npm', ['ci'], {
      cwd: app,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (install.status !== 0)
      throw Error('Dependency install failed for ' + app + '. Check Node.js, npm and your connection.');
  }
}
console.log(
  'Start local MongoDB or set MONGODB_URI in backend/.env. Then start each app in its own terminal with npm run dev.',
);
