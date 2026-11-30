
FROM node:22-bookworm-slim

WORKDIR /app

# Install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application files
COPY server.js ./
COPY public/ ./public/

# Prepare database directory
RUN mkdir -p /app/db && chown -R node:node /app

# Run as non-root user
USER node

EXPOSE 3000

CMD ["node", "server.js"]
