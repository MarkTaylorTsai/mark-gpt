# MarkGPT

A small ChatGPT-style chat app. The React front end talks to a tiny Express server (`server.js`), and the server forwards the conversation to the OpenAI Chat Completions API. The API key stays on the server and never reaches the browser.

## Features

- Multi-turn chats: the whole conversation is sent with each message, so follow-up questions have context
- Chat history in the sidebar, saved in the browser (localStorage), with delete
- Loading indicator and readable error messages (server down, missing key, OpenAI errors)
- Keyboard friendly: press Enter to send; labelled buttons and focus outlines
- Responsive layout: the sidebar stacks above the chat on small screens
- Configurable model, reply length, port and allowed origins through environment variables

## Requirements

- Node.js 18 or newer (the server uses the built-in `fetch`)
- An OpenAI API key

## Getting started

```bash
npm install
cp .env.example .env      # then put your key in OPENAI_API_KEY
```

Run the server and the front end in two terminals:

```bash
npm run start:backend     # Express server on http://localhost:8000 (auto-restarts with nodemon)
npm start                 # React dev server on http://localhost:3000
```

`npm run server` starts the server without nodemon.

## Configuration

All settings live in `.env` (see `.env.example`). `.env` is git-ignored; never commit it.

| Variable | Used by | Default | Purpose |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | server | (required) | Your OpenAI key. `API_KEY` is still read as a fallback. |
| `OPENAI_MODEL` | server | `gpt-4o-mini` | Chat model to call |
| `OPENAI_MAX_TOKENS` | server | `1000` | Maximum length of each reply |
| `PORT` | server | `8000` | Server port |
| `CORS_ORIGIN` | server | any origin | Comma-separated origins allowed to call the server |
| `REACT_APP_API_URL` | front end (build time) | `http://localhost:8000` | Where the front end sends chat requests |

## API

`POST /completions`

```json
{ "messages": [{ "role": "user", "content": "Hello" }] }
```

The older `{ "message": "Hello" }` shape is still accepted. A successful reply looks like `{ "message": { "role": "assistant", "content": "..." } }`; failures return `{ "error": "..." }` with a 4xx/5xx status.

`GET /health` returns whether a key is configured and which model is used.

## Deploying

`npm run deploy` publishes the front end to GitHub Pages (`homepage` in `package.json`). GitHub Pages only hosts static files, so the server has to run somewhere else (for example Render, Railway or Fly.io). Build the front end with `REACT_APP_API_URL` pointing at that server, and set `CORS_ORIGIN` on the server to the Pages URL.

## Project structure

```
server.js           Express proxy to the OpenAI Chat Completions API
src/App.js          Chat UI: sidebar, message feed, input form
src/index.css       Styles
src/index.js        React entry point
public/             HTML shell, manifest, icons
.env.example        Environment variables to copy into .env
```
