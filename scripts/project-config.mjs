import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';

export function readProjectConfig(path = '.env') {
  const env = existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : { ...process.env };
  const fields = {
    apiKey: 'FIREBASE_API_KEY', authDomain: 'FIREBASE_AUTH_DOMAIN',
    databaseURL: 'FIREBASE_DATABASE_URL', projectId: 'FIREBASE_PROJECT_ID',
    messagingSenderId: 'FIREBASE_MESSAGING_SENDER_ID', appId: 'FIREBASE_APP_ID'
  };
  const firebaseConfig = Object.fromEntries(Object.entries(fields).map(([key, name]) => {
    const value = env[name]?.trim();
    if (!value || /^YOUR_|^PASTE_/i.test(value)) throw Error(`Set ${name} in .env or the environment.`);
    return [key, value];
  }));
  const { projectId, authDomain, databaseURL, messagingSenderId, appId, apiKey } = firebaseConfig;
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) || projectId.startsWith('demo-')) throw Error('Use your real Firebase project ID.');
  if (authDomain !== `${projectId}.firebaseapp.com`) throw Error('Use the default authDomain from the same Firebase project.');
  if (!/^[A-Za-z0-9_-]+$/.test(apiKey)) throw Error('Invalid Firebase web API key.');
  if (!/^\d+$/.test(messagingSenderId) || !new RegExp(`^1:${messagingSenderId}:web:[a-fA-F0-9]+$`).test(appId)) throw Error('Check appId and messagingSenderId from the same web app.');
  const url = new URL(databaseURL);
  const hosts = [projectId, `${projectId}-default-rtdb`];
  const valid = hosts.some(name => url.hostname === `${name}.firebaseio.com` || new RegExp(`^${name}\\.[a-z0-9-]+\\.firebasedatabase\\.app$`).test(url.hostname));
  if (!valid || url.protocol !== 'https:' || url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Use the default Realtime Database URL from the same project.');
  firebaseConfig.databaseURL = url.origin;
  const appCheckSiteKey = env.FIREBASE_APPCHECK_SITE_KEY?.trim() || '';
  if (appCheckSiteKey && !/^[A-Za-z0-9_-]+$/.test(appCheckSiteKey)) throw Error('Use the public App Check site key only.');
  const emulatorValue = env.FIREBASE_USE_EMULATORS?.trim() || 'false';
  if (!['true','false'].includes(emulatorValue)) throw Error('FIREBASE_USE_EMULATORS must be true or false.');
  return { firebaseConfig, appCheckSiteKey, useEmulators: emulatorValue === 'true' };
}
export function configSource(config) {
  return `export const firebaseConfig = ${JSON.stringify(config.firebaseConfig,null,2)};\n\nexport const appCheckSiteKey = ${JSON.stringify(config.appCheckSiteKey)};\nexport const useEmulators = ${config.useEmulators};\n`;
}
export function verifyTarget(config) {
  const rc = JSON.parse(readFileSync('.firebaserc','utf8'));
  if (rc.projects?.default !== config.firebaseConfig.projectId) throw Error('Project mismatch. Run npm run configure and verify your Firebase account.');
  const settings = JSON.parse(readFileSync('firebase.json','utf8'));
  if (settings.hosting?.public !== 'dist' || settings.database?.rules !== 'database.rules.json') throw Error('Unexpected deployment paths.');
  const csp = settings.hosting.headers[0].headers.find(h=>h.key==='Content-Security-Policy')?.value || '';
  if (!csp.includes(`https://${config.firebaseConfig.authDomain}`)) throw Error('Hosting configuration mismatch. Run npm run configure.');
}
export function configureProject(config) {
  const project = config.firebaseConfig.projectId;
  const settings = JSON.parse(readFileSync('firebase.json','utf8'));
  const header = settings.hosting.headers[0].headers.find(h=>h.key==='Content-Security-Policy');
  header.value = header.value.replace(/https:\/\/[a-z0-9-]+\.firebaseapp\.com/g, `https://${config.firebaseConfig.authDomain}`);
  writeFileSync('firebase.json', JSON.stringify(settings,null,2)+'\n');
  writeFileSync('.firebaserc', JSON.stringify({projects:{default:project}},null,2)+'\n');
  console.log(`Configured project: ${project}\nDatabase: ${config.firebaseConfig.databaseURL}`);
}
