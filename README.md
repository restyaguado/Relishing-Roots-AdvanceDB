<h1 align="center"><img src="images/logo.svg" alt="Relishing Roots" width="130"><br>Relishing Roots</h1>

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white) ![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white) ![Vanilla JS](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?logo=javascript&logoColor=black) ![Firebase](https://img.shields.io/badge/Firebase-Auth_%2B_RTDB-FFCA28?logo=firebase&logoColor=black) ![Tests](https://img.shields.io/badge/tests-17_passing-16c172) ![Render](https://img.shields.io/badge/deploy-Render-46e3b7?logo=render&logoColor=white)

> A recipe box for the dishes your family actually cooks. Type what's in the fridge, find something to make, and save the story that comes with it.

![Home page](docs/screenshots/home.png)

## What it is

A community recipe finder: add the recipes you grew up with, search the collection by typing ingredients you already have, and keep your own recipes public or private. Built with plain HTML5, CSS3 and vanilla JavaScript (ES modules), with no framework or bundler, talking directly to a Firebase Realtime Database.

## Features

- Search by ingredient, filter by category, read the story behind each recipe
- Sign up / log in, add / edit / delete your own recipes, upload a photo (compressed client-side)
- Favorites that sync across devices; see and sign out your other logged-in sessions
- Responsive on phone, tablet and desktop

## Getting started

Requires Node.js 22+.

```bash
npm install
cp .env.example .env   # fill in your Firebase project's web config
npm run dev             # builds and serves http://localhost:3000
```

Full Firebase Console walkthrough (enabling auth, creating the database, registering the web app): [`SETUP.md`](SETUP.md).

## Deploy on Render

[`render.yaml`](render.yaml) is a ready-to-use Blueprint:

1. Push this repo to GitHub.
2. Render → **New → Blueprint** → point it at the repo.
3. Fill in the Firebase env vars it asks for (marked `sync: false`, so they're never stored in the file).
4. Add your `*.onrender.com` domain to Firebase **Authentication → Authorized domains**.

## Security

Access is gated by `database.rules.json`, not the UI: every user can only read/write their own data, recipe writes require matching ownership, and every field is type- and size-validated server-side. Sessions are per-device and revocable; revoking one is enforced in the rules themselves. Security headers (CSP, HSTS, frame/content-type options) ship as real HTTP headers. See [`SETUP.md`](SETUP.md) and `database.rules.json` for details.

## Testing

```bash
npm test               # 17 unit tests, no network needed
npm run test:rules      # database rules, against the Firebase emulator
npm run verify          # build + release check + all tests
```

---

*A school NoSQL web-application project: a vanilla HTML/CSS/JS front end talking directly to a Firebase Realtime Database, with full CRUD on recipes stored as JSON documents.*
