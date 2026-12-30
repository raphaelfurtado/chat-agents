# Built from the root of the repository: docker build -f apps/app/Dockerfile .
FROM oven/bun:1.4.4 AS build
WORKDIR /repo
COPY package.json bun.lock ./
COPY apps/api/package.json apps/api/
COPY apps/app/package.json apps/app/
COPY packages/typescript-config/package.json packages/typescript-config/
COPY packages/ui/package.json packages/ui/
RUN bun install --frozen-lockfile --ignore-scripts --filter app
COPY packages packages
COPY apps/app apps/app
RUN cd apps/app && bun run build

# `vite preview` serves the build and proxies /api, so the browser sees a single origin.
FROM node:24.11.1-bookworm-slim
WORKDIR /repo/apps/app
COPY --from=build --chown=node:node /repo /repo
USER node
EXPOSE 5173
CMD ["node_modules/.bin/vite", "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
