---
sidebar_position: 7
id: "pt-br/tutorial/deploy"
slug: "/pt-br/docs/tutorial/deploy"
title: "6. Implantação"
description: "Empacote a API e o portal do tutorial, aplique as migrações do banco de dados e sirva ambos por meio de uma única origem HTTPS."
locale: "pt-br"
canonicalId: "tutorial/deploy"
canonicalSha256: "0962f370aba3d162"
---

# Etapa 6 — Implantação {#step-6-deploy}

Execute a API e o portal em um único host. O Caddy encerra o TLS e roteia as requisições sob `/api` para o Netron. O Nginx serve a aplicação React estática. O PostgreSQL mantém os dados da aplicação e o histórico de migrações em um volume nomeado.

## Faça o build da API {#build-the-api}

Mantenha o gerenciador de pacotes da [etapa 1](./01-scaffold.md#create-the-monorepo).
Defina `injectWorkspacePackages: true` em `pnpm-workspace.yaml`. Instale a
CLI de migração como uma dependência de runtime da API para que ela chegue ao
diretório de implantação.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.51
pnpm install
```

Faça o commit do lockfile atualizado. Em `.dockerignore`, exclua `.git`,
`**/node_modules`, `**/dist`, `.env` e `**/.env*`.

`apps/api/Dockerfile` empacota a aplicação com suas dependências de produção.

```dockerfile
FROM node:22-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps apps
COPY packages packages
RUN pnpm install --frozen-lockfile
RUN pnpm --filter api build && pnpm --filter api deploy --prod /out

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache tini
COPY --from=build --chown=node:node /out/ ./
USER node
ENV NODE_ENV=production
EXPOSE 3001
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
```

Crie `apps/api/omnitron.migrations.js` ao lado de `migrations/`. Defina `"files": ["dist", "migrations", "omnitron.migrations.js"]` em `apps/api/package.json` para que `pnpm deploy` inclua o servidor compilado, os arquivos SQL e a configuração do executor. Cada arquivo SQL possui um nome e um checksum estáveis. O executor registra sua conclusão no banco de dados da aplicação.

```javascript
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createPostgresMigrationDatabase, defineMigrationConfig, defineSqlMigration } from '@omnitron-dev/omnitron/migration';

const migrations = await Promise.all(['001_users', '002_auth'].map(async name =>
  defineSqlMigration(name, await readFile(new URL(`./migrations/${name}.sql`, import.meta.url), 'utf8'))));

export default defineMigrationConfig({
  name: 'platform',
  migrations,
  async connect() {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

Use um volume de aplicação novo para esta implantação. Para um banco de dados existente, reconcilie o histórico de migrações registrado antes de adotar o executor. [Adotar um banco de dados existente](../omnitron/migrations.md#adopt-an-existing-application)

## Faça o build da aplicação web {#build-the-webapp}

`apps/web/Dockerfile`:

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./
COPY apps     apps
COPY packages packages
RUN pnpm install --frozen-lockfile

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm -F web build

FROM nginx:alpine
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

`apps/web/nginx.conf`:

```nginx
server {
  listen 80 default_server;
  root /usr/share/nginx/html;
  index index.html;

  # SPA fallback
  location / {
    try_files $uri $uri/ /index.html;
  }

  # Static-asset caching
  location /assets/ {
    try_files $uri =404;
    expires 1y;
    add_header Cache-Control "public, immutable";
  }
}
```

## docker-compose.yml {#docker-composeyml}

```yaml
services:
  api:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    restart: unless-stopped
    environment:
      NODE_ENV:     production
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      API_HOST:     0.0.0.0
      JWT_SECRET:   ${JWT_SECRET}
      API_LOG_LEVEL: info
    depends_on:
      postgres: { condition: service_healthy }
      migrate:  { condition: service_completed_successfully }
    healthcheck:
      test:     ['CMD', 'wget', '-qO-', 'http://localhost:3001/health']
      interval: 30s
      timeout:  10s
      retries:  3

  migrate:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    command: ['node_modules/.bin/omnitron', 'migrate', 'up', '--config', 'omnitron.migrations.js']
    environment:
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
    depends_on:
      postgres: { condition: service_healthy }
    restart: 'no'

  web:
    build:
      context:    .
      dockerfile: apps/web/Dockerfile
      args:
        VITE_API_URL: https://${APP_DOMAIN}/api
    restart: unless-stopped

  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER:     platform
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB:       platform
    volumes:
      - pg-data:/var/lib/postgresql/data
    healthcheck:
      test:     ['CMD', 'pg_isready', '-U', 'platform']
      interval: 10s
      timeout:  5s
      retries:  5

  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    environment:
      APP_DOMAIN: ${APP_DOMAIN:?set APP_DOMAIN}
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      - api
      - web

volumes:
  pg-data:
  caddy-data:
  caddy-config:
```

## Caddyfile (TLS provisionado automaticamente) {#caddyfile-tls-auto-provisioned}

```caddyfile
{$APP_DOMAIN} {
  encode gzip
  handle_path /api/* {
    reverse_proxy api:3001
  }
  handle {
    reverse_proxy web:80
  }
}
```

## .env (ignorado pelo Git) {#env-gitignored}

Defina `APP_DOMAIN`, `DB_PASS` e `JWT_SECRET` no host de implantação. Gere cada segredo separadamente com `openssl rand -hex 32`. Um arquivo `.env` do Compose armazena valores literais. Proteja-o com a permissão `0600` e mantenha os mesmos valores ao reiniciar a stack.

## Implantação {#deploy-script}

A partir da revisão da aplicação obtida no host de destino, valide o arquivo do Compose, faça o build e inicie os serviços. O job de migração precisa ser concluído com sucesso antes que a API seja iniciada.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Para releases gerenciadas centralmente em nós registrados, o Omnitron pode compilar uma aplicação com versão fixada, transferir artefatos verificados e registrar comprovantes de inicialização. [Implantar uma release qualificada](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Aponte o domínio em `APP_DOMAIN` para este host e permita conexões de entrada nas portas 80 e 443. O Caddy obtém e renova o certificado usando seu volume de dados persistido.

## Verificação {#verify}

Substitua o hostname de exemplo pelo domínio configurado. Verifique a prontidão HTTP, faça login pelo portal, busque a lista de usuários e encerre a sessão. Use uma conta de teste dedicada para este passo a passo.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

As verificações de sessão da [etapa 3](./03-auth.md#verify) exercitam os mesmos endpoints do Netron sob o caminho público `/api`.

## Atualizações {#updates}

Revise os novos checksums de migração e teste a versão candidata em uma cópia descartável. Mantenha a revisão da aplicação atualmente implantada. Aplique a candidata com o mesmo nome de projeto do Compose, segredos e volumes nomeados e, em seguida, repita as verificações de integridade e sessão. Um único contêiner da API interrompe brevemente as requisições enquanto o Compose o substitui. Quando novas gravações forem incompatíveis com a aplicação anterior, use uma correção futura ou um build de recuperação compatível.

## Backups {#backups}

Faça um dump do PostgreSQL no formato customizado antes de alterações no esquema. Use um destino privado em um armazenamento independente do volume da aplicação. Restaure-o em um banco de dados separado e execute as verificações da aplicação nele.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Monitoramento {#monitoring}

- **Prontidão.** Monitore o endpoint público `/api/health` e a verificação de integridade do contêiner da API.
- **Logs.** Inspecione os eventos recentes de inicialização e da aplicação com `docker compose logs --tail 100 api migrate`.
- **Métricas.** O Titan Metrics registra medições da aplicação. Para expor seu formato de texto a um coletor, registre e autorize uma rota HTTP que chame `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## O que você implantou {#what-youve-shipped}

O portal chama o Netron por meio de uma única origem HTTPS. A API lê o PostgreSQL, valida a sessão e aplica os requisitos de função. As migrações do banco de dados e seu histórico sobrevivem à substituição dos contêineres da aplicação.

## Próximos passos {#where-to-go-from-here}

- [Executar processos da aplicação sob supervisão](../omnitron/overview.md)
- [Inspecionar um projeto no Console](../omnitron/console.md)
- [Operar uma frota de nós](../omnitron/cluster.md)
- [Verificar a prontidão para produção](../deployment/production-readiness.md)

## Commit {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Parabéns {#congratulations}

Você exercitou a mesma API a partir de um serviço, de um navegador e de um portal implantado. A [referência](../intro.md) traz os links para os contratos por trás de cada etapa.
