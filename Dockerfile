# ==========================================
# Stage 1: Build the Angular Frontend
# ==========================================
FROM node:22-alpine AS frontend-builder

WORKDIR /app/frontend

ENV NG_CLI_ANALYTICS=false

COPY frontend/package.json ./
RUN npm install --legacy-peer-deps

COPY frontend/ ./
RUN npm run build -- --configuration production

# ==========================================
# Stage 2: Build the unified JAR (Frontend + Backend)
# ==========================================
FROM gradle:8.10-jdk17-alpine AS builder

WORKDIR /app

# Copy the built Angular assets into frontend/dist/rel8-frontend/browser
COPY --from=frontend-builder /app/frontend/dist/rel8-frontend/browser ./frontend/dist/rel8-frontend/browser

# Copy extension source for Gradle's zipExtension task
COPY extension ./extension

# Copy the backend source and build scripts
COPY backend ./backend

# Build the Spring Boot executable fat JAR
WORKDIR /app/backend
RUN gradle bootJar --no-daemon -x test

# ==========================================
# Stage 3: Minimal Runtime Environment
# ==========================================
FROM eclipse-temurin:17-jre-alpine

WORKDIR /app

# Create directory for persistent local data
RUN mkdir -p /app/data

# Copy the generated JAR from the builder stage
COPY --from=builder /app/backend/build/libs/duffle-backend-0.0.1-SNAPSHOT.jar /app/app.jar

# Expose internal HTTP port for Caddy reverse proxy
EXPOSE 8080

# Default environment configurations
ENV SERVER_PORT=8080 \
    SSL_ENABLED=false

# Run the unified application
ENTRYPOINT ["java", "-Dapp.open-browser=false", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
