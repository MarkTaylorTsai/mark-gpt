# MarkGPT

[![CI](https://github.com/MarkTaylorTsai/mark-gpt/actions/workflows/ci.yml/badge.svg)](https://github.com/MarkTaylorTsai/mark-gpt/actions/workflows/ci.yml)

A small ChatGPT-style chat app. The React front end talks to a small Express server, and the
server forwards the conversation to the OpenAI Chat Completions API. The API key stays on the
server and never reaches the browser. It is a compact, readable example of building a product
on top of another company's API.

<!-- Screenshot: add one here, e.g. ![MarkGPT](docs/screenshot.png) -->

## Features

- Multi-turn chats: the whole conversation is sent with each message, so follow-up questions have context
- Chat history in the sidebar, saved in the browser (localStorage), with delete
- Loading indicator and readable error messages (server down, missing key, OpenAI errors, rate limit)
- Keyboard friendly: press Enter to send; labelled buttons and focus outlines
- Responsive layout: the sidebar stacks above the chat on small screens
- Server hardening: input validation, size limits, per-IP rate limiting, security headers (Helmet), JSON errors
- One-container deploy: the server can also serve the built front end

## Tech stack

| Part      | Tools                                                                                         |
| --------- | --------------------------------------------------------------------------------------------- |
| Front end | React 19, TypeScript (strict), Vite                                                           |
| Server    | Node.js 20+, Express 5, Helmet, express-rate-limit (ES modules, JSDoc types checked by `tsc`) |
| Tests     | Vitest, Testing Library, Supertest                                                            |
| Quality   | ESLint (flat config, typescript-eslint), Prettier, GitHub Actions, Dependabot                 |
| Deploy    | Docker (multi-stage) or GitHub Pages for the front end                                        |

## Quick start

Requirements: Node.js 20 or newer and an OpenAI API key.

```bash
npm ci
cp .env.example .env      # then put your key in OPENAI_API_KEY
```

Run the server and the front end in two terminals:

```bash
npm run server:dev        # Express server on http://localhost:8000 (restarts on changes)
npm run dev               # Vite dev server on http://localhost:3000 (proxies API calls to :8000)
```

Or build once and let the server serve everything on one port:

```bash
npm run build
npm start                 # http://localhost:8000
```

### With Docker

```bash
docker compose up --build # reads .env, serves the app on http://localhost:8000
```

## Configuration

All settings come from environment variables; locally they live in `.env` (see
[`.env.example`](.env.example)). `.env` is git-ignored; never commit it. Invalid values (for
example a non-numeric `PORT`) stop the server with a clear message.

| Variable                | Used by                | Default                     | Purpose                                                    |
| ----------------------- | ---------------------- | --------------------------- | ---------------------------------------------------------- |
| `OPENAI_API_KEY`        | server                 | (required)                  | Your OpenAI key. `API_KEY` is still read as a fallback.    |
| `OPENAI_MODEL`          | server                 | `gpt-4o-mini`               | Chat model to call                                         |
| `OPENAI_MAX_TOKENS`     | server                 | `1000`                      | Maximum length of each reply                               |
| `OPENAI_BASE_URL`       | server                 | `https://api.openai.com/v1` | For a proxy or an OpenAI-compatible API                    |
| `PORT`                  | server                 | `8000`                      | Server port                                                |
| `CORS_ORIGIN`           | server                 | any origin                  | Comma-separated origins allowed to call the server         |
| `RATE_LIMIT_PER_MINUTE` | server                 | `20`                        | Chat requests per client IP per minute (`0` = off)         |
| `TRUST_PROXY`           | server                 | off                         | Express `trust proxy`, e.g. `1` behind one reverse proxy   |
| `STATIC_DIR`            | server                 | `dist/` if it exists        | Folder with the built front end to serve                   |
| `VITE_API_URL`          | front end (build time) | same origin                 | Server URL, only needed when the front end is hosted apart |

## Scripts

| Script               | What it does                                               |
| -------------------- | ---------------------------------------------------------- |
| `npm run dev`        | Vite dev server with hot reload                            |
| `npm run server`     | Start the Express server (`npm start` does the same)       |
| `npm run server:dev` | Start the server and restart it on changes                 |
| `npm run build`      | Typecheck and build the front end into `dist/`             |
| `npm run preview`    | Preview the production build                               |
| `npm test`           | Run all tests once (`npm run test:watch` to keep watching) |
| `npm run lint`       | ESLint                                                     |
| `npm run typecheck`  | TypeScript for the front end and the server                |
| `npm run format`     | Format with Prettier (`format:check` only checks)          |
| `npm run check`      | Lint, format check, typecheck and tests                    |
| `npm run deploy`     | Build for and publish to GitHub Pages                      |

## API

`POST /completions`

```json
{ "messages": [{ "role": "user", "content": "Hello" }] }
```

The older `{ "message": "Hello" }` shape is still accepted. A successful reply looks like
`{ "message": { "role": "assistant", "content": "..." } }`; failures return
`{ "error": "..." }` with a 4xx/5xx status (400 invalid input, 413 too long, 429 rate limited,
502/503 OpenAI problems).

`GET /health` returns whether a key is configured and which model is used.

## Project structure

```
server/
  config.js         Environment variables -> validated settings
  app.js            Express app: /completions, /health, static files, errors
  index.js          Starts the server
  app.test.js       Server tests (Supertest, fake OpenAI)
src/
  App.tsx           Chat UI: sidebar, message feed, input form
  lib/chats.ts      Chat types and localStorage persistence
  lib/api.ts        Calls the server
  main.tsx          React entry point
  index.css         Styles
  *.test.ts(x)      Front-end tests (Vitest + Testing Library)
public/             Icons, manifest, robots.txt
index.html          Vite HTML entry
Dockerfile          Multi-stage image: builds the front end, runs the server
```

## Testing

`npm test` runs 20 tests with Vitest: the server (input validation, conversation forwarding,
OpenAI error mapping, missing key, rate limiting, health and 404) against a fake `fetch`, the
chat storage helpers, and the UI (sending a multi-turn chat, saved history, delete, error and
offline messages) with Testing Library in jsdom. No test calls OpenAI. CI runs lint, format
check, typecheck, tests and build on Node 20 and 22, and builds and starts the Docker image.

## Deploying

- **One server (recommended)**: run the Docker image (or `npm run build && npm start`) on any
  host that runs containers or Node, with `OPENAI_API_KEY` set. Set `TRUST_PROXY` if it sits
  behind a load balancer, so the rate limit sees real client IPs.
- **GitHub Pages + separate server**: `npm run deploy` publishes the front end to
  https://marktaylortsai.github.io/mark-gpt/. Pages only hosts static files, so run the server
  elsewhere, set `VITE_API_URL` to its URL when building (in `.env` or the shell), and set
  `CORS_ORIGIN=https://marktaylortsai.github.io` on the server.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
