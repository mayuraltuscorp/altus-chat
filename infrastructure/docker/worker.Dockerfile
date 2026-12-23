FROM node:20-slim AS base
WORKDIR /repo
RUN corepack enable

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/worker/package.json apps/worker/package.json
COPY packages ./packages
RUN pnpm install --frozen-lockfile --filter @platform/worker...

FROM deps AS build
COPY apps/worker apps/worker
RUN pnpm --filter @platform/worker build

FROM node:20-slim AS runner
WORKDIR /repo
ENV NODE_ENV=production
COPY --from=build /repo/apps/worker/dist ./dist
COPY --from=build /repo/node_modules ./node_modules
CMD ["node", "dist/index.js"]
