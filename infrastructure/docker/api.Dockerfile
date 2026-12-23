FROM node:20-slim AS base
WORKDIR /repo
RUN corepack enable

FROM base AS deps
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/api/package.json apps/api/package.json
COPY packages ./packages
RUN pnpm install --frozen-lockfile --filter @platform/api...

FROM deps AS build
COPY apps/api apps/api
RUN pnpm --filter @platform/api build

FROM node:20-slim AS runner
WORKDIR /repo
ENV NODE_ENV=production
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/node_modules ./node_modules
EXPOSE 4000
CMD ["node", "dist/main.js"]
