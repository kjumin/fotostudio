# Webapp voor de fotostudio (SvelteKit, adapter-node).
FROM node:24-alpine3.24 AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi
COPY . .
RUN npm run check && npm run build && npm prune --omit=dev

FROM node:24-alpine3.24
WORKDIR /app
ENV NODE_ENV=production PORT=3000 BODY_SIZE_LIMIT=1M
COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY package.json ./
USER node
EXPOSE 3000
CMD ["node", "build"]
