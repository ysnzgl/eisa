# Eski panelden bağımsız imaj. Container portu 8080; yayın portu çalıştırırken verilir:
#   docker build -t eisa-panel-v2 web_panels_v2
#   docker run -p 5175:8080 -e API_ORIGIN=https://api.eisa.com.tr -e ESKI_PANEL_URL=https://<eski panel> eisa-panel-v2
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS runtime
RUN apk add --no-cache curl && rm -f /etc/nginx/conf.d/default.conf
# /api aynı adresten geçer; çerezler yeni panelin adresine yazılır, eski panelin oturumuna karışmaz.
ENV API_ORIGIN=https://api.eisa.com.tr API_HOST=api.eisa.com.tr ESKI_PANEL_URL= NGINX_ENVSUBST_FILTER="^API_"
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
COPY docker-entrypoint.sh /docker-entrypoint.d/40-runtime-config.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-runtime-config.sh /etc/nginx/templates/default.conf.template \
    && chmod +x /docker-entrypoint.d/40-runtime-config.sh \
    && touch /var/run/nginx.pid \
    && chown -R nginx:nginx /usr/share/nginx/html /etc/nginx/conf.d /var/cache/nginx /var/log/nginx /var/run/nginx.pid
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD curl -fsS http://127.0.0.1:8080/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
