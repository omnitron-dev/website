---
sidebar_position: 2
id: "pt-br/deployment/docker"
slug: "/pt-br/docs/deployment/docker"
title: "Implantação com Docker Compose"
description: "Implante uma stack supervisionada pelo Omnitron em um único arquivo docker-compose."
locale: "pt-br"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Implantação com Docker Compose {#docker-compose}

O caminho mais rápido do `pnpm dev` até "rodando em um servidor".
Adequado para ambientes de staging, produção em host único,
ambientes de demonstração e paridade com o ambiente de desenvolvimento.

## O arquivo compose mínimo {#the-minimal-compose-file}

```yaml
# docker-compose.yml
version: '3.9'

services:
  app:
    image: my-platform:latest
    restart: unless-stopped
    environment:
      NODE_ENV: production
      DATABASE_URL:          postgres://platform:${DB_PASS}@postgres:5432/platform
      OMNITRON_DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:             redis://redis:6379
      JWT_SECRET:            ${JWT_SECRET}
      OMNITRON_HOME:         /var/lib/omnitron   # persistent controller state directory
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      # Daemon RPC (9801) binds 127.0.0.1 by default; only publish '9801:9801'
      # after rotating the seeded admin password and setting "host": "0.0.0.0"
      # in /var/lib/omnitron/config.json.
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['pnpm', 'omnitron', 'up', '--foreground', '--master', '--no-infra']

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

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis-data:/data
    healthcheck:
      test:     ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout:  5s
      retries:  5

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./infra/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./infra/nginx/certs:/etc/nginx/certs:ro
    depends_on:
      - app

volumes:
  pg-data:
  redis-data:
  omnitron-data:
```

`omnitron up --foreground` mantém o daemon anexado ao primeiro
plano do contêiner para que a política de reinicialização do Docker funcione.

> **A Console UI (porta 9800) é servida por um contêiner separado
> `omnitron-nginx` que o daemon provisiona via API do Docker**,
> e não pelo processo do daemon em si. As portas próprias do daemon
> são: `9700` (RPC TCP de fleet), `9801` (RPC HTTP do Netron),
> `9802` (WebSocket do Netron), `9803` (`/metrics` + `/healthz`).
> O Nginx faz proxy de `9800 → 9801/9802` via `host.docker.internal`. Se
> você executar o daemon dentro deste contêiner e quiser que ele gerencie
> contêineres irmãos de infraestrutura/console, monte o socket do Docker
> (`/var/run/docker.sock`) e acesse o daemon no host. Muitas
> implantações em contêiner único executam o daemon com
> `--no-infra` e colocam seu próprio nginx na frente (o serviço `nginx`
> abaixo).

## O Dockerfile {#the-dockerfile}

```dockerfile
# Dockerfile
# `@omnitron-dev/omnitron` requires Node.js >=22.14.0 (on 22.x) or >=23.6.0.
FROM node:22-alpine AS builder
WORKDIR /app

# Install the pinned workspace pnpm version (or rely on package.json "packageManager")
RUN corepack enable && corepack prepare pnpm@12.31.0 --activate

# Copy manifests for cache efficiency
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages packages
COPY apps     apps
COPY omnitron.config.ts ./

# Install + build
RUN pnpm install --frozen-lockfile
RUN pnpm build

# ---- Runtime stage ----
FROM node:22-alpine
WORKDIR /app

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@12.31.0 --activate

# Copy built artefacts and workspace manifests (required by `pnpm omnitron`)
COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages      ./packages
COPY --from=builder /app/apps          ./apps
COPY --from=builder /app/omnitron.config.ts ./

# Non-root user
RUN addgroup -S omni && adduser -S omni -G omni && \
    mkdir -p /var/lib/omnitron && chown -R omni:omni /var/lib/omnitron
USER omni

# Point OMNITRON_HOME at the persistent volume (never repurpose login HOME).
ENV NODE_ENV=production OMNITRON_HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "omnitron", "up", "--foreground", "--master", "--no-infra"]
```

Decisões principais:

- **Multi-stage**: os artefatos de build ficam no estágio
  builder; a imagem de execução permanece pequena (~150 MB).
- **`tini` como PID 1**: coleta processos zumbis de workers bifurcados;
  encaminha sinais corretamente para o daemon.
- **Usuário não-root**: endurecimento de segurança padrão (hardening).
- **Sem `npm install` em tempo de execução**: imagem previsível.

## Arquivo `.env` {#env-file}

Gere segredos aleatórios no seu shell e escreva os valores literais no `.env`
(o Docker Compose **não** executa substituições de shell `$(...)` dentro de arquivos
`.env` — colocar `$(openssl ...)` no `.env` definiria a string literal do comando
como sua senha):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` carrega automaticamente o `.env` do diretório de trabalho.
Para implantações reais, obtenha os valores de um gerenciador de segredos e
injete-os como variáveis de ambiente na inicialização do contêiner.

## Volumes {#volumes}

Três volumes persistentes:

| Volume | Ponto de montagem | Finalidade |
| ------ | ----------------- | ---------- |
| `pg-data` | `/var/lib/postgresql/data` | Dados do Postgres |
| `redis-data` | `/data` | Snapshots do Redis |
| `omnitron-data` | `/var/lib/omnitron` | Estado do daemon (`OMNITRON_HOME`): estado SQLite em `data/daemon-state.db`, segredos, logs |

**Faça backup de `pg-data` regularmente** — esse é o único volume cuja
perda é catastrófica. O restante pode ser reconstruído.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Build e envio {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Verificações de saúde {#health-checks}

O `healthcheck` do compose para o contêiner da aplicação:

```yaml
services:
  app:
    healthcheck:
      test:         ['CMD', 'pnpm', 'omnitron', 'ping']
      interval:     30s
      timeout:      10s
      retries:      3
      start_period: 30s     # grace for cold start
```

`omnitron ping` retorna 0 quando o daemon está acessível.

## Registro de logs {#logging}

Os logs da aplicação vão para stdout (JSON do pino); o compose encaminha para
seu driver de logging:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Para produção, envie para Loki / Datadog / Cloudwatch através do
driver de logging do docker:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Limites de recursos {#resource-limits}

```yaml
services:
  app:
    deploy:
      resources:
        limits:
          cpus:   '2.0'
          memory: 2G
        reservations:
          cpus:   '0.5'
          memory: 512M
```

`docker compose up` respeita esses valores como limites flexíveis (soft limits);
`docker swarm deploy` os impõe de forma estrita.

## Atualizando a stack {#updating-the-stack}

Atualização contínua sem tempo de inatividade (zero-downtime) em um único host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Para substituição de workers sem tempo de inatividade e sem reiniciar o contêiner,
direcione o comando a uma aplicação específica em modo bootstrap com `omnitron reload <app>`:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Passar um `<app>` específico invoca `reloadApp`, que realiza uma recarga
contínua de workers para aplicações em modo bootstrap (com drenagem sem tempo
de inatividade entre pools de múltiplas instâncias) e recorre a uma reinicialização
padrão no modo clássico. Omitir `<app>` (ou passar `all`) invoca `restartAll()`,
reiniciando todas as aplicações em vez de realizar uma recarga contínua.

## Compose para desenvolvimento {#compose-for-dev}

Um arquivo `docker-compose.dev.yml` separado:

```yaml
version: '3.9'

services:
  postgres:
    extends:
      file: docker-compose.yml
      service: postgres
    ports:
      - '5432:5432'      # expose to host for psql

  redis:
    extends:
      file: docker-compose.yml
      service: redis
    ports:
      - '6379:6379'

# No 'app' service — run the app locally via `pnpm dev`
```

Inicialização:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## O que esta abordagem não oferece {#what-this-doesnt-give-you}

- **Multi-host** — para isso, use `docker swarm deploy` ou migre para
  Kubernetes.
- **Autoescalonamento por aplicação** com base em métricas de CPU/memória —
  o autoescalador do Omnitron funciona dentro do daemon, não no nível do
  contêiner.
- **TLS / DNS gerenciados** — coloque nginx-proxy / Caddy / Traefik
  na frente, ou um balanceador de carga gerenciado.
- **Multirregião** — implante por região; coordene via DNS ou pelo
  modo de cluster do Omnitron.

Para esses cenários, consulte [Kubernetes](./kubernetes.md) ou
[Cluster e Fleet](./../omnitron/cluster.md).

## Veja também {#see-also}

- [Visão geral de implantação](./index.md)
- [Boas práticas](./../omnitron/best-practices.md)
- [Configuração](./../omnitron/configuration.md) — referência do `omnitron.config.ts`
