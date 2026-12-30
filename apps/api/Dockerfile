# Built from the root of the repository: docker build -f apps/api/Dockerfile .
FROM oven/bun:1.4.4 AS manifests
WORKDIR /repo
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/app/package.json apps/app/
COPY packages/typescript-config/package.json packages/typescript-config/
COPY packages/ui/package.json packages/ui/

# Install scripts only set up git hooks; bcrypt ships its binaries prebuilt.
FROM manifests AS production-dependencies
RUN bun install --frozen-lockfile --ignore-scripts --production --filter api

FROM manifests AS dependencies
RUN bun install --frozen-lockfile --ignore-scripts --filter api

FROM dependencies AS build
COPY packages/typescript-config packages/typescript-config
COPY apps/api apps/api
RUN cd apps/api && bun run build

FROM node:24.11.1-bookworm-slim AS runtime
WORKDIR /repo/apps/api
COPY --from=production-dependencies /repo/node_modules /repo/node_modules
COPY --from=production-dependencies /repo/apps/api/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
COPY apps/api/package.json ./
# A new volume inherits this owner, so the API can write without running as root.
RUN mkdir -p /data/storage && chown -R node:node /data
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]

# LangGraph development server for the LangSmith Studio.
FROM node:24.11.1-bookworm-slim AS studio
WORKDIR /repo/apps/api
COPY --from=build --chown=node:node /repo /repo
USER node
EXPOSE 2024
CMD ["node_modules/.bin/langgraphjs", "dev", "--host", "0.0.0.0", "--port", "2024", "--no-browser"]
