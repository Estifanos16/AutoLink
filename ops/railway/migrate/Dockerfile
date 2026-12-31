FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund prisma@6.19.0

COPY prisma ./prisma

# MODE=status (default): report applied/pending migrations, always exit 0.
# MODE=deploy: run prisma migrate deploy and propagate its exit code.
CMD ["sh", "-c", "if [ \"$MODE\" = \"deploy\" ]; then npx prisma migrate deploy; else npx prisma migrate status; exit 0; fi"]
