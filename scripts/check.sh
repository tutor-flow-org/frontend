#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
npm run lint
npm run api:check
npm run typecheck
npm run test:coverage
npm run build
npm run --silent format:files -- --check 'src/**/*.{ts,tsx,js,jsx,css}' eslint.config.js vite.config.ts index.html
