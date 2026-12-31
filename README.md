# 🎸 ŚpiewniX

![ŚpiewniX with a demo song](.github/readme/app.png)

Songbooks with chords in the browser: **https://itstomekk.github.io/spiewnix/**

- Every songbook has its own address, for example https://itstomekk.github.io/spiewnix/tomek
- Search, transpose, auto-scroll, font size, favourites, night mode.
- Anyone can create a public songbook and add songs. The edit key is shown once and kept in the browser.
- Songs live in a Cloudflare D1 database behind a small Worker (`https://spiewnik-api.kolotom.workers.dev`).
- Open a JSON file locally or download a songbook: `{"songs":[{"title":"...","body":"chords and lyrics","fav":false}]}`

Layout: `docs/index.html` the app (`404.html` and `tomek/index.html` are copies for the pretty addresses), `worker/` API and schema.
Song texts are not stored in this repo and belong to their authors.

## Chord format

Chords sit on their own line above the lyrics, in English names (`B`, `Bb`, `F#m`). `worker/normalize.js` converts Polish names, chords at line ends and chords written under lines on import. Tests: `node --test test/`.
