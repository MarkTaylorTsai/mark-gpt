# Contributing

Thanks for helping. Keep changes small and focused.

1. Use Node.js 20 or newer (`.nvmrc` pins 22) and run `npm ci`.
2. Copy `.env.example` to `.env` if you want to talk to OpenAI locally. Tests never call OpenAI.
3. Make your change on a branch and add tests next to the code (`*.test.ts(x)` in `src/`,
   `*.test.js` in `server/`).
4. Run `npm run check` (ESLint, Prettier check, TypeScript, Vitest) and `npm run build`.
   `npm run format` fixes formatting.
5. Open a pull request and fill in the template.

Never commit `.env` or a real API key.
