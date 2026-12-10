# Fresh Firebase project setup (2.1.0)

This is a vanilla HTML/CSS/JavaScript website using Firebase Authentication and Realtime Database (RTDB). It remains compatible with the Spark plan. No Firestore, Storage, Cloud Functions, React or Vite setup is needed. A new Firebase project has a separate user database; old Auth accounts and recipes do not automatically transfer.

## 1. Create the Firebase project

1. Sign in at https://console.firebase.google.com/ with the new Google account. Create a project; name it Relishing Roots and note its actual generated project ID. Analytics is optional. Stay on Spark.
2. Open Authentication > Get started > Sign-in method > Email/Password. Enable Email/Password, leave passwordless email link disabled, and save. The site implements email/password login only.
3. Open Authentication > Settings > Authorized domains and add `localhost` for local development. Set a minimum password length of eight if available.
4. Open Realtime Database (not Firestore) > Create database. Select Singapore (`asia-southeast1`) if available, and **Locked mode**. Do not change the initial locked rules to public rules. Copy the exact default database URL.
5. Open Project settings > General > Your apps. Register a Web app using the `</>` icon. Choose the Config view in SDK setup and configuration. Copy the values from this new app. Register after database creation so databaseURL is included; if not, use the URL from step 4.

## 2. Configure .env

Extract this ZIP into a new folder and open it in VS Code; it contains `package.json`, `.env`, `.env.example` and `database.rules.json`. The included `.env` is blank; if missing, use `copy .env.example .env` in Windows CMD. Do not copy any old project configuration or administrator credentials.

Fill all six required settings with exact values from the new Firebase console:

```ini
FIREBASE_API_KEY=YOUR_API_KEY
FIREBASE_AUTH_DOMAIN=YOUR_PROJECT_ID.firebaseapp.com
FIREBASE_DATABASE_URL=https://YOUR_PROJECT_ID-default-rtdb.asia-southeast1.firebasedatabase.app
FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
FIREBASE_MESSAGING_SENDER_ID=YOUR_SENDER_ID
FIREBASE_APP_ID=YOUR_APP_ID
FIREBASE_APPCHECK_SITE_KEY=
FIREBASE_USE_EMULATORS=false
```

The URL above is illustrative; use the exact default RTDB URL. Keep App Check blank initially. Do not enter Firebase Admin credentials, private keys, passwords or reCAPTCHA secret keys. The browser requires the public Firebase SDK configuration, so the build generates `dist/js/firebase/config.js` from only these whitelisted values. `.env` stays outside `dist` and is ignored by Git. This is configuration management, not a way to make the web SDK API key secret. Do not edit `js/firebase/config.js` directly.

## 3. Install and bind the project

Use Node.js 22+, Java JDK 21+ and Windows CMD inside the extracted project folder:

```cmd
dir package.json
node -v
java -version
npm install
npm run configure
npx firebase logout
npx firebase login
npx firebase projects:list
npx firebase use
```

If not previously logged in, logout is unnecessary. Log in with the new Google account. Check that the project ID shown by `npm run configure`, `firebase projects:list` and `firebase use` is your new project. `configure` writes `.firebaserc` and updates the Hosting content security policy. Do not run `firebase init`: the project already has Hosting, RTDB and emulator settings. After changing projects in `.env`, run configure again; if only the App Check site key changes, rebuild.

## 4. Verify and deploy rules first

```cmd
npm run verify
```

This builds the static website from the new .env, checks public files and config, runs local tests, RTDB rules tests, and Auth/RTDB integration tests in the isolated `demo-relishing-roots` project. Emulator tests need Java, npm and the emulator download. Stop if anything fails.

After all stages pass, replace `YOUR_PROJECT_ID` in the following command with your actual new project ID. Deploy rules before opening the local site against the new database:

```cmd
npx firebase deploy --only database --project YOUR_PROJECT_ID
```

Refresh Realtime Database > Rules. The rules should now contain users, profiles, recipes, favorites, sessions, sessionRevocations and metadata, with root read/write denied. If not, verify the selected project/instance. These are not Firestore rules.

## 5. Local website and acceptance checks

```cmd
npm run dev
```

Open http://localhost:3000. Verify guests can browse bundled public recipes but cannot access the create form or submit a recipe. Register a fresh test account through the site, then sign in. Realtime Database > Data should show `users`, `profiles`, `sessions` (under the new Firebase UID). Add a public recipe with a photo and a private recipe. Check `recipes` in RTDB, save a favorite, and check `favorites`. In another browser use a different account to verify public synchronization, private recipe and image denial, and inability to edit/delete someone else's recipe. Test owner editing/deletion, logout and remote session revocation. Do not enter real personal data until security checks pass. A node is absent until a record exists. The ten bundled recipes are initially local static data; user-created recipes are live RTDB records.

## 6. App Check and deployment

In Firebase Console > App Check, register the web app with reCAPTCHA v3 if available. Register the actual hosting domains and copy only the public site key into `FIREBASE_APPCHECK_SITE_KEY` in .env. Never put the secret key in .env or browser code. Restart/rebuild. For localhost, open `http://localhost:3000/?appcheck-debug=1` and register the debug token printed by the SDK in your console; keep that token private. Monitor valid requests and enable enforcement for Realtime Database only after both local and hosted traffic work. See https://firebase.google.com/docs/app-check/web/recaptcha-provider.

When ready, stop the local server (Ctrl+C), replace YOUR_PROJECT_ID, and run:

```cmd
npm run deploy:verified -- --project=YOUR_PROJECT_ID --confirm
```

The command checks project binding, repeats verification and deploys `database,hosting`. It refuses emulator mode and mismatched project IDs. The default Hosting URL appears in the deployment output, typically `https://YOUR_PROJECT_ID.web.app`. Test the hosted website with a new browser and phone. Only `dist` is published; `.env`, source docs, tests and Admin scripts are not hosted. App Check activation and live acceptance checks are separate account-side steps.

## 7. Optional administrator tasks

No Admin SDK key is required for fresh setup. If you want the ten bundled recipes stored in RTDB too, use the optional `npm run seed -- --dry` preview. Actual seeding requires administrator credentials for the new project, stored outside this repo, and `npm run seed -- --project=YOUR_PROJECT_ID --confirm`. The `audit:counts`, `revoke:account` and `migrate:firestore` tools also target the .env project and require explicit project confirmation for writes. Migration supports Firestore to RTDB within the same project only, not cross-project migration. The new account is intentionally a fresh start. Keep old project data intact.

Firebase UID serves as user_ID. Legacy sequential counters and activity logs are not automatically created or maintained. Private data access is restricted by RTDB rules. Password hashing is Firebase-managed and session secrets use SHA-256. A stolen valid Firebase token may still act within an active session until revoked or expired; the hash is not proof of possession at the database. App Check reduces abuse but does not provide server-side rate limiting or a zero-leak guarantee. Spark quotas still apply.

## Troubleshooting

- `ENOENT package.json`: make sure you're in the extracted project folder (the one containing `package.json`).
- Missing .env value / project mismatch: use the new app's exact config, run `npm run configure`, then retry.
- Permission denied on homepage: first confirm the RTDB rules were deployed to the new project and App Check is not prematurely enforced. Never open root access.
- Authentication failures: enable Email/Password, verify the new project's SDK configuration and create a fresh account.
- Test failure: `npm run verify > verify-result.txt 2>&1` and inspect the report. Do not bypass the deployment gate.
