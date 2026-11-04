
FROM node:22.23.4-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci --include=dev

COPY prisma ./prisma/
COPY prisma.config.ts ./

RUN DATABASE_URL="postgresql://postgres:postgres@localhost:5432/portfolio_db?schema=public" npx prisma generate

COPY . .

RUN npm run build


FROM node:22.23.4-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

COPY --from=builder /app/dist ./dist

EXPOSE 5001

CMD ["npm", "run", "start"]
