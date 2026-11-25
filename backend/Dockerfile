FROM node:24-alpine AS base
RUN apk add --no-cache openssl

FROM base AS builder

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

COPY tsconfig.json ./
COPY src ./src/
COPY scripts ./scripts/
RUN npx prisma generate
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci --omit=dev
RUN npx prisma generate

COPY --from=builder /app/dist ./dist
COPY src/rateLimiter/*.lua ./dist/src/rateLimiter/
COPY start.js ./start.js

EXPOSE 5000
CMD ["node", "start.js"]

