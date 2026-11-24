FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies needed for native builds if any
RUN apk add --no-cache libc6-compat

# Copy package descriptors across monorepo
COPY package.json package-lock.json turbo.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/worker/package.json ./apps/worker/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/queue/package.json ./packages/queue/package.json
COPY packages/redis/package.json ./packages/redis/package.json
COPY packages/types/package.json ./packages/types/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json
COPY packages/eslint-config/package.json ./packages/eslint-config/package.json

# Install all dependencies
RUN npm ci

# Copy full source
COPY . .

# Expose API port
EXPOSE 4000

ENV PORT=4000
ENV NODE_ENV=production

# Run API server using tsx
CMD ["npx", "tsx", "apps/api/src/index.ts"]
