# ── DinosWiki — Dockerfile ───────────────────────────────────────
# Usa Node 22 con node:sqlite built-in (sin dependencias nativas).
FROM node:22-alpine AS deps

WORKDIR /app/backend
COPY backend/package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# ── Runner ────────────────────────────────────────────────────────
FROM node:22-alpine AS runner

WORKDIR /app

# Se conserva la estructura backend/ + frontend/ para que las rutas
# relativas de index.js (../../frontend) resuelvan igual que en local.
COPY --from=deps /app/backend/node_modules ./backend/node_modules
COPY backend/package.json ./backend/
COPY backend/src ./backend/src
COPY frontend ./frontend

RUN mkdir -p /app/data && chown -R node:node /app/data

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "--experimental-sqlite", "backend/src/index.js"]
