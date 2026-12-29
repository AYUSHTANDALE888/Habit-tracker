FROM node:20-alpine
WORKDIR /app
ARG DATABASE_URL=file:./dev.db
COPY package*.json prisma.config.ts ./
COPY prisma ./prisma/
RUN npm install
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
