# 1) React uygulamasını derle  2) Nginx ile sun (TLS 1.3, güvenlik başlıkları, WebSocket vekili)
FROM node:22-alpine AS derleme
WORKDIR /src
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM nginx:1.27-alpine
COPY deploy/nginx/gonullu-akademi.conf.template /etc/nginx/templates/default.conf.template
COPY --from=derleme /src/dist /usr/share/nginx/html
RUN mkdir -p /var/www/certbot
EXPOSE 80 443
