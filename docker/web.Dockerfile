# syntax=docker/dockerfile:1

FROM node:24-alpine AS build
WORKDIR /app

COPY web/package.json web/package-lock.json ./
RUN npm ci

COPY web/ ./
RUN npm run build

FROM nginx:1.27-alpine AS final

# app.conf lives in snippets/ (not conf.d/) because the image includes every
# conf.d/*.conf at the http level, where location directives are illegal.
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY docker/nginx/app.conf /etc/nginx/snippets/app.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
