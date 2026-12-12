# Gönüllü Akademi API (Node.js 22 + Express + Socket.io)
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY migrations ./migrations
COPY scripts ./scripts
RUN apk add --no-cache postgresql16-client && mkdir -p /app/uploads /yedekler && chown -R node:node /app /yedekler
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:4000/api/saglik || exit 1
CMD ["node", "src/index.js"]
