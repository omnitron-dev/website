---
sidebar_position: 2
id: "pt-br/deployment/docker"
slug: "/pt-br/docs/deployment/docker"
title: "Implantação com Docker Compose"
description: "Implante uma stack supervisionada pelo Omnitron em um único arquivo docker-compose."
locale: "pt-br"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Implantação com Docker Compose {#docker-compose}

O caminho mais rápido de `pnpm dev` para "em execução em um servidor". Ideal para ambientes de homologação (staging), produção em host único, demonstrações e paridade com desenvolvimento.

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
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:    redis://redis:6379
      JWT_SECRET:   ${JWT_SECRET}
      HOME:         /var/lib/omnitron   # daemon state → $HOME/.omnitron
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      - '9801:9801'      # daemon Netron HTTP RPC
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['omnitron', 'up', '--foreground']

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

`omnitron up --foreground` mantém o daemon anexado ao primeiro plano do contêiner para que a política de reinicialização do Docker funcione.

> **A interface da Console (porta 9800) é servida por um contêiner separado `omnitron-nginx` que o daemon provisiona pela API do Docker**, e não pelo próprio processo do daemon. As portas próprias do daemon são: `9700` (RPC TCP de frota), `9801` (RPC HTTP do Netron), `9802` (WebSocket do Netron), `9803` (`/metrics` + `/healthz`). O Nginx faz proxy de `9800 → 9801/9802` via `host.docker.internal`. Se você executar o daemon dentro deste contêiner e quiser que ele gerencie contêineres irmãos de infraestrutura/console, monte o socket do Docker (`/var/run/docker.sock`) e acesse o daemon no host. Em vez disso, muitas implantações em contêiner único executam o daemon com `--no-infra` e colocam seu próprio nginx na frente (o serviço `nginx` abaixo).

## O Dockerfile {#the-dockerfile}

```dockerfile
# Dockerfile
FROM node:22-alpine AS builder
WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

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

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@latest --activate

# Copy built artefacts only
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages      ./packages
COPY --from=builder /app/apps          ./apps
COPY --from=builder /app/omnitron.config.ts ./

# Non-root user
RUN addgroup -S omni && adduser -S omni -G omni && \
    mkdir -p /var/lib/omnitron && chown -R omni:omni /var/lib/omnitron
USER omni

# Daemon state lives under $HOME/.omnitron — point HOME at the volume.
ENV NODE_ENV=production HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ['/sbin/tini', '--']
CMD ['pnpm', 'omnitron', 'up', '--foreground']
```

Decisões principais:

- **Multi-stage**: os artefatos de build ficam no estágio builder; a imagem de execução permanece pequena (~150 MB).
- **`tini` PID 1**: recolhe processos zumbis de workers bifurcados; encaminha sinais corretamente para o daemon.
- **Usuário não root**: prática padrão de segurança (hardening).
- **Sem `npm install` em tempo de execução**: imagem previsível.

## Arquivo `.env` {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

O `docker compose` carrega automaticamente o `.env` do diretório de trabalho. Para implantações reais, obtenha os valores de um gerenciador de segredos e injete-os como variáveis de ambiente na inicialização do contêiner.

## Volumes {#volumes}

Três volumes persistentes:

| Volume | Montagem | Finalidade |
| ------ | -------- | ---------- |
| `pg-data` | `/var/lib/postgresql/data` | Dados do Postgres |
| `redis-data` | `/data` | Snapshots do Redis |
| `omnitron-data` | `/var/lib/omnitron` | Estado do daemon (`$HOME/.omnitron`): estado em SQLite em `data/daemon-state.db`, segredos, logs |

**Faça backups regulares de `pg-data`** — esse é o único volume cuja perda é catastrófica. O restante pode ser reconstruído.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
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

## Verificações de integridade {#health-checks}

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

## Logs {#logging}

Os logs da aplicação vão para a saída padrão (pino JSON); o compose encaminha para seu driver de log:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Para produção, envie para Loki / Datadog / Cloudwatch por meio do driver de log do Docker:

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

O `docker compose up` trata esses valores como limites flexíveis (soft limits); o `docker swarm deploy` os impõe de forma rígida.

## Atualizando a stack {#updating-the-stack}

Atualização contínua sem tempo de inatividade (zero-downtime) em um único host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Para zero tempo de inatividade real, execute o daemon no contêiner com `omnitron reload` em vez de reiniciar:

```bash
docker compose exec app omnitron reload
```

Isso funciona porque o reload recicla os workers dentro do daemon em execução — sem reiniciar o contêiner.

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

## O que isso não oferece {#what-this-doesnt-give-you}

- **Multi-host** — para isso, use `docker swarm deploy` ou migre para o Kubernetes.
- **Autoescalonamento por aplicação** com base em métricas de CPU/memória — o autoescalonador do Omnitron funciona dentro do daemon, não no nível do contêiner.
- **TLS / DNS gerenciado** — coloque um nginx-proxy / Caddy / Traefik na frente, ou um balanceador de carga gerenciado.
- **Multirregião** — implante por região; coordene via DNS ou pelo modo de cluster do Omnitron.

Para esses casos, veja [Kubernetes](./kubernetes.md) ou [Cluster + Frota](./../omnitron/cluster.md).

## Veja também {#see-also}

- [Visão geral de implantação](./index.md)
- [Melhores práticas](./../omnitron/best-practices.md)
- [Configuração](./../omnitron/configuration.md) — referência de `omnitron.config.ts`
