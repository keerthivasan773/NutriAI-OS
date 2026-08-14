# ------------------------------------------------------------------------------
# Stage 1: Build & Prisma Compilation
# ------------------------------------------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency manifests
COPY package*.json ./
COPY prisma ./prisma/

# Install dependencies (including devDependencies for Nest CLI and Prisma)
RUN npm ci

# Copy application source code
COPY . .

# Generate Prisma Client and build NestJS production bundle
RUN npx prisma generate
RUN npm run build

# ------------------------------------------------------------------------------
# Stage 2: Production Runner
# ------------------------------------------------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy package manifests and install production-only dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy generated Prisma client and built application bundle from builder stage
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/dist ./dist

# Use non-root node user for container security
USER node

EXPOSE 3000

# Start NestJS production server
CMD ["node", "dist/main.js"]
