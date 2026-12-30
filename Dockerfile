ARG NODE_IMAGE=node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts --no-fund --no-audit
COPY . ./
RUN npm run build

FROM ${NODE_IMAGE}
ENV NODE_ENV=production KIT_CONTAINER=1
WORKDIR /app
RUN mkdir .data && chown node:node .data && chmod 700 .data
COPY --from=build /app/dist dist
COPY --from=build /app/package.json /app/shared.ts /app/LICENSE ./
COPY --from=build /app/lib lib
COPY --from=build /app/server server
COPY --from=build /app/scripts/snapshot.mjs scripts/
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=4s --start-period=4s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server/index.ts"]
