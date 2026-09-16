# ===================================================
# Stage 1: Build production assets
# ===================================================
FROM node:22-alpine AS builder

WORKDIR /app

# Install dependencies (utilizing Docker layer cache)
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

# Copy source code and build config
COPY index.html tsconfig*.json vite.config.ts ./
COPY public/ ./public/
COPY src/ ./src/

# Compile TypeScript and bundle with Vite
RUN npm run build

# ===================================================
# Stage 2: Serve with unprivileged hardened Nginx
# ===================================================
FROM nginxinc/nginx-unprivileged:alpine AS runner

# Hardened unprivileged Nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Copy compiled static assets from builder stage
COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html

# Run as non-root user (UID 101)
USER nginx

# Container listens on unprivileged port 8080
EXPOSE 8080

# Lightweight health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
