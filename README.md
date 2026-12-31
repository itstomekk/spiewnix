# 🎸 Śpiewnik

![Songbook with a demo song](.github/readme/app.png)

Song collections with chords in the browser: **https://itstomekk.github.io/spiewnik/**

- Search, transpose, auto-scroll, font size, favourites, night mode.
- Songs load from a Cloudflare D1 database through a small read-only Worker (`https://spiewnik-api.kolotom.workers.dev`).
- Open your own collection from a JSON file (it stays in your browser) or download one.

File format: `{"songs":[{"title":"...","body":"chords and lyrics","fav":false}]}`

Layout: `docs/` the app (GitHub Pages), `worker/` API and database schema. Song texts are not stored in this repo and belong to their authors.
