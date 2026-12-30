"""
Phase 6: Containerization & Polish

This phase provides:
1. Dockerfiles for both backend and frontend
2. Root docker-compose.yml for orchestration
3. pytest test suite for API verification
4. README.md with documentation
"""

# backend/Dockerfile
BACKEND_DOCKERFILE = """# Backend Dockerfile - Multi-stage build for Credit-Risk API

# Stage 1: Build environment
FROM python:3.11-slim AS builder

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y build-essential && \
    rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY src/ ./src/
COPY app/ ./app/

# Stage 2: Runtime environment
FROM python:3.11-slim AS runtime

# Set working directory
WORKDIR /app

# Create non-root user for security
RUN useradd --create-home --uid 1000 appuser
USER appuser

# Copy installed packages and code from builder
COPY --from=builder /app /app
COPY --from=builder /usr/local/lib /usr/local/lib

# Expose FastAPI port
EXPOSE 8000

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

# Run the application
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
"""

# frontend/Dockerfile
FRONTEND_DOCKERFILE = """# Frontend Dockerfile - Multi-stage Nginx build

# Stage 1: Build React app with Vite
FROM node:20-alpine AS builder

# Set working directory
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Stage 2: Serve with Nginx
FROM nginx:alpine AS runtime

# Copy built assets to Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy custom Nginx config if needed
# COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
"""

# docker-compose.yml
DOCKER_COMPOSE_YML = """# docker-compose.yml for Credit-Risk Loan Default Predictor

version: "3.8"

services:
  # Backend FastAPI service
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: credit-risk-backend
    ports:
      - "8000:8000"
    environment:
      - VITE_API_URL=http://localhost:8000
    volumes:
      - ./backend:/app:ro
    restart: unless-stopped
    depends_on:
      - frontend  # Optional: if frontend needs backend running

  # Frontend React service
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    container_name: credit-risk-frontend
    ports:
      - "3000:80"
    environment:
      - VITE_API_URL=http://localhost:8000
    restart: unless-stopped
"""

# pytest test suite
PYTEST_TESTS = """"""