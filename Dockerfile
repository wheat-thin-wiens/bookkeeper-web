# syntax=docker/dockerfile:1

# --- Build stage ---
FROM node:24-alpine AS builder

WORKDIR /app

# Enable Corepack so Yarn uses the pinned version in package.json / .yarnrc.yml
RUN corepack enable

# Copy dependency manifests and vendored Yarn release first for better layer caching
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn/releases ./.yarn/releases

RUN yarn install --immutable

# Copy application source
COPY . .

# Optional: override the API base path at build time (defaults to /api/v1)
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN yarn build

# --- Runtime stage ---
FROM nginx:1.27-alpine AS runtime

# Remove default nginx config and add SPA + API proxy template
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

# Copy built static assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Backend server URL for nginx reverse proxy (override at runtime)
ENV API_URL=http://bookkeeper-server:8080

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
