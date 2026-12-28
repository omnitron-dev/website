---
sidebar_position: 4
id: "pt-br/deployment/paas"
slug: "/pt-br/docs/deployment/paas"
title: "Plataformas PaaS (Fly.io / Railway / Render)"
description: "Deploys opinativos em PaaS para chegar rápido à produção."
locale: "pt-br"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS {#paas}

Para quando você prefere velocidade de entrega em vez de controle operacional.
Três opções populares são abordadas abaixo. Todas seguem o mesmo formato:

1. Envie seu Dockerfile.
2. Configure variáveis de ambiente / segredos.
3. Provisione Postgres + Redis gerenciados do mesmo provedor.
4. Pronto.

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, bound to loopback by default.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

A Fly injeta automaticamente as variáveis de ambiente `DATABASE_URL` e `REDIS_URL` a partir
dos recursos anexados. O volume persistente preserva
`~/.omnitron/` entre deploys.

Para múltiplas regiões:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

A máquina de cada região enxerga o Postgres/Redis local (a Fly
os replica). Para o modo cluster do Omnitron, defina `cluster.peers`
com os nomes DNS internos da Fly.

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

A Railway sonda a porta publicada, então `healthcheckPath` precisa apontar
para uma rota no transporte HTTP da aplicação — ou seja, **`/health`** (JSON
`{"status":"online"}`), e não `/healthz`. A rota `/healthz` só
existe na porta separada de métricas do daemon (`9803`).

Fluxo de trabalho:

1. Envie o repositório para o GitHub.
2. Execute `railway up` ou conecte pelo painel.
3. Adicione Postgres + Redis pelos templates da Railway (um clique cada).
4. Defina `JWT_SECRET` pelo painel.
5. A Railway detecta automaticamente o Dockerfile e faz o deploy.

Variáveis de ambiente (injetadas automaticamente):

- `DATABASE_URL` — do Postgres vinculado
- `REDIS_URL` — do Redis vinculado
- `PORT` — atribuída pela Railway. O Omnitron não lê `PORT`; cada
  processo declara uma porta explícita em `transports.http.port`
  (por exemplo, `3001`). Fixe a porta publicada para esse valor ou injete a
  porta na configuração do processo a partir de uma variável de ambiente definida por você.

Para volumes persistentes (estado do Omnitron), adicione um Volume no
painel, monte-o em `/var/lib/omnitron` e defina `OMNITRON_HOME` para o
mesmo caminho para que o daemon grave seu estado diretamente nesse volume.

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

A Render cuida do resto. `generateValue: true` gera um segredo
JWT no primeiro deploy.

## Padrões comuns entre PaaS {#common-patterns-across-paas}

### Comando de inicialização {#boot-command}

Sempre:

```bash
pnpm omnitron up --foreground
```

`--foreground` mantém o Node anexado para que o supervisor da PaaS veja um
processo em execução; o daemon assume o tratamento de sinais.

### Caminho de health check {#health-check-path}

Para uma verificação na **porta publicada da aplicação**, use `/health` —
o transporte HTTP do Titan retorna `200` `{"status":"online"}`
nela. O `/healthz` no estilo Prometheus (`200 ok` em texto simples) fica
apenas na **porta de métricas do daemon** (`9803`); aponte para ela com uma
verificação compatível com porta (como `[checks]` da Fly) se a sua PaaS permitir.
Nem `/readyz` nem uma rota de readiness HTTP existem prontos de
fábrica — veja a [nota sobre k8s](./kubernetes.md#per-app-deployment) para
adicionar uma via `customRoutes`.

### Volume persistente {#persistent-volume}

Monte um volume em, por exemplo, `/var/lib/omnitron` e defina `OMNITRON_HOME` para o
mesmo caminho para que o estado do daemon (PID, estado em SQLite,
armazenamento de segredos) persista sem reaproveitar o `HOME` de login. Sem ele, cada
deploy inicia um daemon zerado — aceitável para cargas stateless, mas perde o histórico de uptime e os
segredos ao reiniciar.

### Segredos {#secrets}

Sempre via gerenciador de segredos da PaaS. Nunca em `omnitron.config.ts`
nem em `config/default.json`.

### Migrações de banco de dados {#database-migrations}

A maioria das PaaS suporta um comando de "pre-deploy" ou "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Use o comando independente `omnitron migrate up --config <file>` para comandos de release
em contêineres sem um daemon. Ele executa uma vez por deploy, antes que a nova imagem receba
tráfego.

### Escalabilidade {#scaling}

| PaaS | Como |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Controle deslizante no painel (réplicas) |
| Render | Baseado no plano; autoescalonamento nos planos pagos |

O escalonamento em PaaS é **horizontal** (mais pods). O escalonamento em nível de Omnitron
(pools de workers dentro de um pod) é configurado **por processo**
em `defineSystem` — defina `instances` em um processo e forneça um bloco
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Não existe um bloco `scaling` no nível da aplicação.

### Logs {#logs}

Cada PaaS agrega o stdout do contêiner. Para produção:

- **Fly** — `fly logs` para acompanhamento ao vivo; envie para Datadog/Logtail.
- **Railway** — Acompanhamento ao vivo no painel; webhook para agregador de
  logs externo.
- **Render** — Acompanhamento ao vivo no painel; fluxos de logs para S3/SIEM.

Defina `logging.level` como `'info'` em produção; use `'debug'` apenas
para investigações com tempo limitado.

## Múltiplas aplicações em um único serviço PaaS {#multi-app-on-one-paas-service}

Um único daemon do Omnitron pode supervisionar múltiplas aplicações Titan em
um único contêiner. Configure em `omnitron.config.ts`:

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

Em seguida, exponha as portas de cada uma via configuração multi-porta da PaaS (Fly) ou
múltiplos serviços (Railway).

O deploy em contêiner único é mais barato, mas perde isolamento —
todas as aplicações compartilham os recursos do contêiner.

## Limitações de PaaS {#paas-limitations}

- **Efemeridade do sistema de arquivos** — sem volumes explícitos,
  `~/.omnitron/` é redefinido a cada deploy. Volumes são obrigatórios
  para produção.
- **Hospedagem de PostgreSQL** — o Postgres gerenciado de cada PaaS atende
  bem a centenas de req/s. Para dados na escala de TB, migre para AWS RDS
  / GCP Cloud SQL.
- **Limites de computação** — os níveis de cobrança das PaaS limitam CPU / RAM. Cargas
  pesadas acabam superando esses limites.
- **Modo cluster** — os padrões de cluster + frota do Omnitron pressupõem
  daemons de longa duração com endereços conhecidos. As PaaS frequentemente
  reagendam contêineres em hosts diferentes. Em vez disso, use um daemon de nó
  único por região com Postgres / Redis gerenciados.

Para ter mais controle, veja [Kubernetes](./kubernetes.md) ou
[Docker Compose em uma VM](./docker.md).

## Ordem de grandeza de custos {#cost-rough-order}

Valores aproximados por mês para uma configuração pequena de produção:

| PaaS | Computação + DB + Redis | Total |
| ---- | ---------------------- | ----- |
| Fly | CPU compartilhada, 2 GB + DB pequeno + Redis pequeno | $30–60 |
| Railway | plano inicial + DB + Redis | $20–50 |
| Render | plano padrão + DB + Redis | $50–100 |

Os números variam bastante conforme o tráfego. PaaS se destaca na faixa de $0–$300/mês;
acima disso, o Kubernetes se equipara em custo.

## Veja também {#see-also}

- [Docker Compose](./docker.md) — alternativa em host único
- [Kubernetes](./kubernetes.md) — quando a PaaS não for mais suficiente
- [Bare-metal](./bare-metal.md) — opção em servidor próprio
- [Configuração](./../omnitron/configuration.md)
