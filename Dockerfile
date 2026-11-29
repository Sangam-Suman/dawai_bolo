FROM node:20-alpine

ENV NODE_ENV=production \
    PORT=3000 \
    TZ=Asia/Kolkata \
    DATA_DIR=/app/data

RUN apk add --no-cache tzdata

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev

COPY server ./server
COPY public ./public

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://localhost:3000/api/health || exit 1
CMD ["node", "server/index.js"]
