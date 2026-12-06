# ---- Etapa 1: compilación ----
FROM node:20-alpine AS builder
WORKDIR /app

# Se copian primero los manifiestos para aprovechar la caché de capas
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Deja en node_modules solo las dependencias de producción
RUN npm prune --omit=dev

# ---- Etapa 2: ejecución ----
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

# La aplicación no se ejecuta como root
USER node

# Puerto por defecto; en Render la variable PORT define el puerto real
EXPOSE 3000
CMD ["node", "dist/main"]
