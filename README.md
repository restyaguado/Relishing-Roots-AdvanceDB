# Relishing Roots

A recipe management website for family dishes and stories. Browse and search recipes, read their stories, ingredients and instructions, save favorites, and share your own recipes.

Built with vanilla HTML, CSS and JavaScript, with Firebase Authentication and Firebase Realtime Database (RTDB). This repository contains the AdvanceDB 2.1.0 Fresh Edition.

## Screenshots

| Home | Recipe page |
| --- | --- |
| ![Home page](./frontend/screenshots/Home.png) | ![Recipe page](./frontend/screenshots/Recipe.png) |

| Favorites | Add a recipe |
| --- | --- |
| ![Favorites page](./frontend/screenshots/Favorites.png) | ![Add recipe form](./frontend/screenshots/AddRecipe.png) |

| Profile | Mobile view |
| --- | --- |
| ![Profile page](./frontend/screenshots/Profile.png) | ![Mobile view](./frontend/screenshots/MobileView.png) |

| Log in | Sign up |
| --- | --- |
| ![Log in page](./frontend/screenshots/LogIn.png) | ![Sign up page](./frontend/screenshots/SignUp.png) |

These screenshots illustrate the website layout; they are retained from the original design and are not evidence of live Firebase verification.

## Features

- Browse recipe cards and search by title or category.
- Filter by Breakfast, Dinner, Dessert, Seasonal, Comfort and Holiday.
- View recipe photos, stories, ingredients and instructions.
- Register and sign in with Firebase Authentication.
- Create, edit and delete recipes with an authenticated, active session. Users may modify only their own recipes.
- Choose public or private recipe visibility and upload compressed recipe photos.
- Save favorites by recipe ID and view profile statistics.
- Synchronize database records with real-time listeners.
- Manage device sessions with SHA-256 session hashing, expiration and revocation checks.
- Use a responsive layout with scroll animations.

## Technologies

| Technology | Purpose |
| --- | --- |
| HTML5 | Website structure |
| CSS3 | Layout, styling and responsiveness |
| Vanilla JavaScript (ES modules) | Application logic |
| Firebase Authentication | Accounts and managed password hashing |
| Firebase Realtime Database | Persistent data and live synchronization |
| Firebase Hosting | Static website deployment |
| Node.js and Firebase CLI | Configuration, local server, testing and deployment |

No React, Vite, Firestore, Cloud Storage or Cloud Functions setup is required for normal operation.

## Getting started

Use Node.js 22 or newer, npm, and Java JDK 21 or newer for emulator tests. See the [complete setup guide](./frontend/SETUP.md) for Firebase Console instructions.

1. Create or access a Firebase project, enable Email/Password authentication, authorize `localhost`, create a Realtime Database in locked mode, and register a web app. The Spark plan is supported within its quotas.
2. Open a terminal in the repository root:

   ```powershell
   cd frontend
   Copy-Item .env.example .env
   ```

   Skip the copy command if you already have a configured `.env` file.

3. Fill `.env` with your Firebase web SDK configuration:

   ```ini
   FIREBASE_API_KEY=
   FIREBASE_AUTH_DOMAIN=
   FIREBASE_DATABASE_URL=
   FIREBASE_PROJECT_ID=
   FIREBASE_MESSAGING_SENDER_ID=
   FIREBASE_APP_ID=
   FIREBASE_APPCHECK_SITE_KEY=
   FIREBASE_USE_EMULATORS=false
   ```

   Use the actual database URL from the Firebase Console. Keep the App Check key blank until it is configured.

4. Install dependencies and configure the project:

   ```powershell
   npm install
   npm run configure
   npx firebase login
   npx firebase projects:list
   npx firebase use
   ```

   Confirm the CLI account has access to the project and the active project matches `.env`.

5. Verify the application before deploying:

   ```powershell
   npm run verify
   ```

   This includes the build, local tests, RTDB security-rule tests and Auth/RTDB integration test. Resolve any failures before deployment.

6. Deploy the database rules and start the local website:

   ```powershell
   npm run deploy:rules -- --project YOUR_PROJECT_ID
   npm run dev
   ```

   Replace `YOUR_PROJECT_ID` with the actual project ID. Open <http://localhost:3000>.

## Commands

Run these commands from `frontend/`.

| Command | Purpose |
| --- | --- |
| `npm run configure` | Bind the Firebase project from `.env` |
| `npm run dev` | Build and serve the local website |
| `npm run build` | Generate the static production website in `dist/` |
| `npm test` | Run local unit tests |
| `npm run test:rules` | Test RTDB security rules in the emulator |
| `npm run test:integration` | Test Auth and RTDB integration in emulators |
| `npm run verify` | Run the complete verification sequence |
| `npm run deploy:rules` | Deploy Realtime Database rules to the selected project |
| `npm run deploy:verified -- --project=YOUR_PROJECT_ID --confirm` | Verify and deploy the database rules and Hosting |

## Project structure

```text
Relishing-Roots-AdvanceDB/
├── README.md
└── frontend/
    ├── index.html             Home page
    ├── recipe.html            Recipe details
    ├── add-recipe.html        Create and edit recipes
    ├── favorites.html         Saved recipes
    ├── profile.html           Account and session management
    ├── login.html             Log in
    ├── signup.html            Registration
    ├── css/
    │   └── styles.css
    ├── js/
    │   ├── main.js
    │   ├── store.js           Shared application state
    │   ├── data.js            Bundled starter recipes
    │   ├── firebase/          Authentication, RTDB and hashing modules
    │   └── ...                Page-specific JavaScript
    ├── images/
    │   └── recipes/
    ├── fonts/
    ├── screenshots/          README images
    ├── scripts/              Build, configuration and deployment
    ├── tests/                Unit and emulator tests
    ├── docs/
    │   └── SCHEMA.md
    ├── .env.example          Configuration template
    ├── .gitignore
    ├── database.rules.json
    ├── firebase.json
    ├── package.json
    └── SETUP.md
```

The local `.env` and generated `dist/` folder are excluded from Git by the supplied `.gitignore`.

## How the data flows

Firebase Authentication identifies the user. The JavaScript Firebase modules connect to RTDB and use `onValue()` listeners for live updates. The shared store provides data to each page. Security rules enforce access independently of the website interface.

Guests can browse public recipes but cannot submit new recipes, modify recipes or manage another user's records. Signed-in users can manage their own recipes, favorites and sessions, subject to the database rules.

## Database schema

| Node | Purpose |
| --- | --- |
| `users/{uid}` | Private account information and user_ID |
| `profiles/{uid}` | Display name and timestamps |
| `recipes/{recipeId}` | Recipe data, owner, visibility and compressed image |
| `favorites/{uid}/{recipeId}` | Saved recipes |
| `sessions/{uid}/auth_{auth_time}` | Hashed session records and expiry |
| `sessionRevocations/{uid}` | Administrator-controlled revocation cutoff |
| `metadata` | Administrator-only metadata and optional count snapshots |

The Firebase Auth UID serves as `user_ID`. Passwords are managed by Firebase Authentication and are not stored in RTDB. See the [database schema](./frontend/docs/SCHEMA.md) and [security rules](./frontend/database.rules.json).

## Editing starter recipes

Open `frontend/js/data.js` to edit the ten bundled starter recipes. Each entry contains its title, category, description, story, ingredients, steps and image path. Place new starter recipe photos in `frontend/images/recipes/` and reference them as `images/recipes/YourFile.jpg`.

Starter recipes are bundled with the website. User-created recipes are stored in RTDB. Optional administrative seeding is described in the setup guide.

## Deployment

After all verification tests and local acceptance checks pass, run the following from `frontend/`:

```powershell
npm run deploy:verified -- --project=YOUR_PROJECT_ID --confirm
```

Use your actual Firebase project ID. The command verifies and builds the website before deploying the database rules and Firebase Hosting. Only `dist/` is published. See the [setup guide](./frontend/SETUP.md) for App Check configuration and hosted-site checks.

## Security and limitations

- Keep `.env`, service-account credentials, private keys and debug tokens out of GitHub. Share `.env.example` instead. The public Firebase SDK configuration must still be available to browsers.
- Firebase rules enforce ownership and session authorization; App Check must be configured in the Firebase Console to provide additional abuse protection.
- A stolen valid Firebase token may remain usable during an active session until it expires or is revoked. The session hash is not independent proof of possession.
- The free Spark plan has usage quotas. Uploaded images are compressed and stored in recipe records, increasing database bandwidth usage.
- Legacy sequential counters and activity logs are not automatically maintained. A fresh Firebase project does not automatically inherit old accounts or recipes.
- Emulator tests and live acceptance checks must pass for the configured Firebase project before production use. No zero-leak guarantee is claimed.
