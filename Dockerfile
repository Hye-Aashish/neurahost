FROM node:22-alpine
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Values that start with NEXT_PUBLIC_ are written into the pages at build time.
ARG NEXT_PUBLIC_APP_URL=""
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
RUN npm run build && npm prune --omit=dev && chown -R node:node /app

ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["npm", "start"]
