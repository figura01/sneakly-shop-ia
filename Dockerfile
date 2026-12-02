# syntax=docker/dockerfile:1

# ---- Dépendances ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
# Le postinstall lance `prisma generate` : il a besoin du schéma et de la config.
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

# ---- Build ----
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- Migrations ----
# Image utilitaire avec toutes les dépendances : lancée une fois avant l'app.
# Applique les migrations puis le catalogue de démonstration (seed rejouable : il ne crée que ce qui
# manque, sans jamais modifier un produit, un prix ou un stock existant, ni rien supprimer ; le catalogue
# se gère dans /admin/produits).
FROM node:22-alpine AS migrate
WORKDIR /app
# NODE_ENV=production : le seed ne crée pas le compte admin de développement (voir prisma/seed-admin.ts)
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app ./
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed"]

# ---- Exécution ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
