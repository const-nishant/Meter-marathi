# Meter Marathi

A 3-minute spoken Marathi drill for auto drivers, with corrections in Hindi.

The driver hears a passenger's line, replies aloud in Marathi, and gets a short
correction in Hindi before trying again or moving on.

**Status:** early development. The project scaffold is in place; the drill
itself is still being built.

## Stack

- **Web:** Astro static site with React
- **API:** Hono on Cloudflare Workers, with D1
- **Speech and language:** Sarvam models
- **Language and tests:** TypeScript, Vitest

## Setup

You need Node.js 22.23.4 or later.

```sh
npm ci
cp .dev.vars.example .dev.vars
```

Add your Sarvam API key to `.dev.vars`. Git ignores this file; never commit it.
The tests and the build do not need a key.

## Commands

Run these from the project root.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests and type-checks the Worker |
| `npm run build` | Builds the site into `web/dist` |
| `npm run dev -w web` | Starts the site only, with live reload |
| `npx wrangler dev` | Serves the built site and the API; run the build first |

## Folders

| Path | Contents |
| --- | --- |
| `web/` | Astro site |
| `worker/` | API |
| `lessons/` | Lesson text, one JSON file per lesson |
| `shared/` | Types used by both |
| `tests/` | Tests |

## Privacy

The app must not store audio, transcripts or names.

## License

[MIT](LICENSE)
