# Security

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately through the
repository's **Security** tab ("Report a vulnerability") or contact the maintainer directly.
Only the latest code on the default branch is supported.

## How MarkGPT handles secrets

- The OpenAI API key is read from the server's environment (`OPENAI_API_KEY`) and never sent
  to the browser. `.env` is git-ignored.
- OpenAI authentication errors are not passed through to the browser.
- `/completions` validates input, limits request size and conversation length, and is rate
  limited per client IP (`RATE_LIMIT_PER_MINUTE`). Set `CORS_ORIGIN` in production so other
  sites cannot use your server (and your OpenAI credit).
- An older version of this repository committed a `.env` file. If it ever held a real key,
  revoke that key at OpenAI.
