import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getDatabase, connectDatabaseEmulator, ref, onValue } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js';
import { initializeAppCheck, ReCaptchaV3Provider } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import { firebaseConfig, appCheckSiteKey, useEmulators } from './config.js';

if (!firebaseConfig.apiKey || !firebaseConfig.projectId || /^YOUR_/.test(firebaseConfig.apiKey)) {
  throw new Error(
    'Firebase is not configured. Fill .env and run npm run configure, then rebuild ' +
      '(or use local emulator configuration).'
  );
}

export const app = initializeApp(useEmulators ? {projectId:'demo-relishing-roots', apiKey:'demo-key', authDomain:'demo-relishing-roots.firebaseapp.com', databaseURL:'https://demo-relishing-roots.firebaseio.com'} : firebaseConfig);
export const IS_EMULATED = useEmulators;

if (appCheckSiteKey && !useEmulators) {
  if (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('appcheck-debug') === '1') {
    sessionStorage.setItem('rr.appcheck.debug', '1');
  }
  if (['localhost', '127.0.0.1'].includes(location.hostname) && sessionStorage.getItem('rr.appcheck.debug') === '1') {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}

export const auth = getAuth(app);
export const db = getDatabase(app);

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
}

export const watchConnection = callback => onValue(ref(db, '.info/connected'), snap => callback(snap.val() === true));
