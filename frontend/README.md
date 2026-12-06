# Relishing Roots

A recipe site for family dishes and the stories behind them. Browse and search recipes with filters, open a full recipe page with the story, ingredients and steps, save your favorites and add your own.

Built with plain HTML, CSS and JavaScript. There is no framework, no build step and no backend. Everything is saved in your browser.

## Screenshots

| Home | Recipe page |
| --- | --- |
| ![Home page](screenshots/Home.png) | ![Recipe page](screenshots/Recipe.png) |

| Favorites | Add a recipe |
| --- | --- |
| ![Favorites page](screenshots/Favorites.png) | ![Add recipe form](screenshots/AddRecipe.png) |

| Profile | Mobile view |
| --- | --- |
| ![Profile page](screenshots/Profile.png) | ![Mobile view](screenshots/MobileView.png) |

| Log in | Sign up |
| --- | --- |
| ![Log in page](screenshots/LogIn.png) | ![Sign up page](screenshots/SignUp.png) |

## Features

- A grid of recipe cards, each with a photo and a short story
- Filter by category (Breakfast, Dinner, Dessert, Seasonal) and search by title or category
- Recipe pages with a large photo, the story, ingredients and steps
- Favorites: tap the heart on a card or a recipe page, then find them all on the Favorites page
- Add a recipe with a title, category, description, story, ingredients, steps and a photo
- Profile page with live counts and an editable display name
- Sign up and log in screens (simulated, see Limitations)
- Responsive layout and fade-in-on-scroll animations
- Your recipes, favorites and login are still there after a refresh

## Getting started

Open `index.html` in your browser. That is all.

If you prefer a local server, any static server works, for example the Live Server extension in VS Code, or:

```bash
python -m http.server 8000
```

then open http://localhost:8000.

To publish it, upload the whole folder to any static host (GitHub Pages, Netlify, and so on).

## Project structure

```
index.html            Home: hero, search, filters and the recipe grid
recipe.html           A single recipe, opened as recipe.html?id=recipe-1
favorites.html        Favorited recipes
add-recipe.html       Form to add a recipe
profile.html          Profile and stats
login.html            Log in form
signup.html           Sign up form
css/
  styles.css          All styles
js/
  data.js             The starter recipes (edit these)
  store.js            Saving and loading (recipes, favorites, user) in localStorage
  ui.js               Small DOM helper, recipe card, scroll-reveal animation
  navbar.js           Draws the navbar on every page
  home.js             Search and filters
  favorites.js        Favorites page
  recipe.js           Recipe page
  add-recipe.js       Add recipe form and photo handling
  profile.js          Profile page and name editing
  login.js            Log in form
  signup.js           Sign up form
images/
  recipes/            Photos for the starter recipes
  hero.jpg            Background photo
  logo.svg, favicon.svg, default-recipe.png
fonts/                Caveat, the handwritten font
screenshots/          Images used in this README
```

Every page loads the same four shared scripts first (`data.js`, `store.js`, `ui.js`, `navbar.js`) and then its own script. The scripts are plain classic scripts, not modules, so the site also works when you open the files directly from your computer.

## How it works

`store.js` is the only file that talks to `localStorage`. It keeps four things under the `relishing-roots:` prefix: the recipes you add, your favorites, the logged-in user and the profile name. The starter recipes are never copied there, they always come from `data.js`, so editing that file changes them immediately.

Favorites are saved by recipe id, so two recipes with the same title never get mixed up.

The scroll animation lives in `ui.js`. Anything with the `reveal` class starts faded out and slightly lowered, and fades in the first time it scrolls into view. Cards that stay on screen while you filter do not animate again, and visitors who prefer reduced motion get no animation at all.

## Editing the starter recipes

Open `js/data.js`. Each recipe has an `id`, an image, a category, a title, a description, a story, and lists of ingredients and steps. Keep every `id` unique.

To use your own photo, put it in `images/recipes/` and point the recipe's `image` at it, for example `images/recipes/MyDish.jpg`. Resize photos to about 1200px wide first. Phone photos are often 4000px or more, which makes scrolling slow. A tool like Squoosh does it in a few clicks.

## Limitations

- Data lives in this browser only. It will not appear on another device or in another browser, and clearing the site data for the page erases it.
- A photo you upload in the form is shrunk to at most 900px and stored in the browser, which has about 5 MB of space. If it fills up, the form tells you the recipe could not be saved.
- Sign up and log in are simulated. Any email and password work, nothing is checked, and the name is whatever you typed or the first part of the email.
- There is no way yet to edit or delete a recipe you added, other than clearing the site data.

## Next steps

- Edit and delete for your own recipes
- A real backend and real accounts
- Filter pills for the Comfort and Holiday categories (those recipes only show under All for now)
