# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---- desarrollo (docker compose): código montado, recarga en caliente ----
FROM base AS dev
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npm run start:dev"]

# ---- compilación ----
FROM dev AS build
RUN npm run build && npm prune --omit=dev

# ---- producción ----
FROM base AS prod
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
# Fotos y banners de perfil (solo las sube el desarrollador; se pueden sustituir montando un volumen)
COPY --from=build /app/assets ./assets
COPY --from=build /app/package.json ./package.json
USER node
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
