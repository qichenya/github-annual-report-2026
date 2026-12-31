FROM oven/bun:latest

WORKDIR /app
COPY package.json ./
COPY index.ts app.ts tsconfig.json ./
COPY services ./services
COPY types ./types
COPY utils ./utils

RUN bun install

EXPOSE 3000/tcp
ENTRYPOINT ["bun", "run", "index.ts"]
