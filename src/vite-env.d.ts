/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the MarkGPT server. Empty = same origin (dev proxy or the server serving the build). */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
