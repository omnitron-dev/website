---
sidebar_position: 12
id: "pt-br/omnitron/best-practices"
slug: "/pt-br/docs/omnitron/best-practices"
title: "Boas práticas de produção"
description: "Padrões comprovados em implantações reais multi-aplicação do Omnitron."
locale: "pt-br"
canonicalId: "omnitron/best-practices"
canonicalSha256: "fbcd22a06476c8e7"
---

# Boas práticas de produção {#production-best-practices}

Um ecossistema Omnitron multi-aplicação funcional é bem diferente
de um `defineSystem` estilo "hello-world". Esta página reúne os
padrões que surgem quando você executa várias aplicações juntas —
autenticação compartilhada, inicialização ordenada, infraestrutura
personalizada, ordenação de desligamento gracioso, integração com
gateway e a meia dúzia de decisões de qualidade de vida que fazem
a diferença entre "ele inicia" e "ele permanece no ar".

Todos os exemplos usam nomes de espaço reservado genéricos (`auth`,
`ledger`, `media`, `realtime`, `analytics`). Substitua pelos nomes
que se encaixam no seu domínio.

## O fan-out de cinco aplicações {#the-five-app-fan-out}

Um formato comum em produção: **uma aplicação é dona da identidade**;
**N aplicações especialistas delegam a autenticação de volta a ela**
por meio de um JWT compartilhado. Cada especialista possui seu próprio
plano de dados (banco de dados, fila, daemon de blockchain, armazenamento
de objetos, websockets), mas confia na aplicação central de autenticação.

```mermaid
flowchart LR
  Client[Browser / mobile]
  Gateway[OpenResty<br/>gateway]
  Auth[App: auth<br/>identity, sessions, RBAC]
  Ledger[App: ledger<br/>payments + bookkeeping]
  Media[App: media<br/>object storage + transforms]
  Realtime[App: realtime<br/>websockets + presence]
  Analytics[App: analytics<br/>market data + aggregates]
  Redis[(Redis<br/>session registry)]
  PG[(Postgres<br/>per-app schemas)]

  Client --> Gateway
  Gateway --> Auth
  Gateway --> Ledger
  Gateway --> Media
  Gateway --> Realtime
  Gateway --> Analytics

  Auth -- writes sessions --> Redis
  Ledger -- reads sessions --> Redis
  Media -- reads sessions --> Redis
  Realtime -- reads sessions --> Redis
  Analytics -- reads sessions --> Redis

  Auth --> PG
  Ledger --> PG
  Media --> PG
  Realtime --> PG
  Analytics --> PG
```

Propriedades desse formato:

- **Uma chave de assinatura**, um formato de JWT — `auth` emite; todo
  o restante verifica.
- **A revogação de sessão é instantânea** porque cada backend verifica
  o registro de sessões no Redis a cada chamada.
- **Cada especialista escala de forma independente** — apenas `media`
  precisa de mais CPU quando o tráfego de uploads aumenta.
- **A aplicação `auth` tem `critical: true`**; as demais geralmente não.

Um `omnitron.config.ts` mínimo para esse formato:

```typescript
export default defineEcosystem({
  project: 'platform',
  infrastructure: {
    services: {
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
    // postgres / redis / minio are auto-provisioned from app requirements
  },
  apps: [
    { name: 'auth',      bootstrap: './apps/auth/dist/bootstrap.js',      critical: true,
      watch: { directory: './apps/auth' } },
    { name: 'media',     bootstrap: './apps/media/dist/bootstrap.js',     dependsOn: ['auth'],
      startupTimeout: 90_000,  watch: { directory: './apps/media' } },
    { name: 'analytics', bootstrap: './apps/analytics/dist/bootstrap.js',
      watch: { directory: './apps/analytics' } },
    { name: 'ledger',    bootstrap: './apps/ledger/dist/bootstrap.js',    dependsOn: ['auth'],
      startupTimeout: 120_000, watch: { directory: './apps/ledger' } },
    { name: 'realtime',  bootstrap: './apps/realtime/dist/bootstrap.js',  dependsOn: ['auth'],
      watch: { directory: './apps/realtime' } },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
  monitoring: { healthCheck: { interval: 15_000, timeout: 5_000 },
                metrics: { interval: 5_000, retention: 3_600 } },
  logging:    { level: 'info', maxSize: '50mb', maxFiles: 10, compress: true },
});
```

## Autenticação compartilhada entre aplicações {#shared-authentication-across-apps}

Use o [preset shared-session](../titan/modules/shared-session.md) em vez de
implementar validação de token, sessão e papéis em cada bootstrap. Um
adaptador de workspace compartilhado conecta o emissor da aplicação, a
hierarquia de papéis e a autoridade canônica de sessão. A autoridade é
dona do schema de contas e lê as permissões atuais em um único snapshot
consistente do banco de dados. Os demais backends a chamam via Netron com
uma credencial de serviço restrita a `sessions.resolve`.

```ts
import { createSharedSessionAuthManager }
  from '@omnitron-dev/titan-auth/preset/shared-session';
import { withAuthRLSContext, type AuthContext }
  from '@omnitron-dev/titan/netron/auth';

app.netron.configureAuth(createSharedSessionAuthManager({
  logger, jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookupCurrentSessionAndGrants,
  roleExpander: applicationRoles.expandRoleSet,
}));

// Pass to the application's invocationWrapper option.
const invocationWrapper = (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
  const auth = metadata.get('authContext') as AuthContext | undefined;
  // Anonymous calls receive an empty frame instead of inheriting outer authority.
  return withAuthRLSContext(auth ?? { userId: '', roles: [], permissions: [] }, fn);
};
```

Configure prazos limite (deadlines) e limpeza de ciclo de vida para o
cliente da autoridade. Implante o endpoint dela antes dos consumidores e
forneça instâncias redundantes para alta disponibilidade. Uma consulta que
falha na autoridade recusa tráfego protegido com 503; permissões em cache
não devem transformar uma indisponibilidade em contorno de permissões. Os
caches de assinatura permanecem independentes das verificações de sessão
ativas.

### Vinculação de token (`cnf.fp`) {#token-binding-cnffp}

Com `cnfHmacSecret`, um access token pode ser vinculado ao ID do
refresh-token ativo. O adaptador canônico retorna esse ID a partir do
mesmo snapshot da sessão. Quando ele desaparece ou muda, a confirmação
anterior é recusada. O modo de compatibilidade de registro não pode
oferecer essa garantia para entradas legadas sem um ID de refresh-token,
e o preset nunca reescreve entradas do registro por conta própria.

## Inicialização ordenada com `dependsOn` {#ordered-startup-with-dependson}

Aplicações especialistas que precisam da aplicação `auth` aquecida antes
de iniciar:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

O orquestrador aguarda que todas as entradas em `dependsOn[]` de uma
aplicação reportem estado saudável antes de iniciá-la. O desligamento
inverte a ordem automaticamente.

## Ajustando `startupTimeout` por aplicação {#tuning-startuptimeout-per-app}

O timeout padrão de inicialização de 30 s é suficiente para a maioria das
aplicações. Aplicações que inicializam recursos pesados precisam de mais:

| Perfil da aplicação | `startupTimeout` típico |
| ------------------- | ----------------------- |
| Serviço HTTP simples | 30 000 (padrão) |
| Aquecimento de processador de imagem + conexão S3 | 90 000 |
| Verificação de conexão RPC de carteira blockchain + bootstrapping | 120 000 |
| Aquecimento de provedor de criptografia em hardware | 300 000 |

Defina por aplicação em `IEcosystemAppEntry.startupTimeout`. Se uma
aplicação atingir o timeout sem reportar que está pronta, o supervisor
contabiliza como uma falha de inicialização e aplica a política de
reinicialização.

## Processos worker dentro de uma aplicação {#worker-processes-within-an-app}

`defineSystem` permite distribuir workers como processos separados
dentro da mesma aplicação:

```typescript
export default defineSystem({
  name: 'media',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      critical: true,
      transports: { http: { port: 3002 } },
      topology: { access: ['ImageTransformWorker'] },   // ← consumes sibling
    },
    {
      name: 'image-transform',
      module: './workers/image-transform.module.js',
      critical: false,            // worker pool — don't kill the app if it dies
      startupTimeout: 30_000,
      health: { enabled: true, interval: 30_000 },
      topology: { expose: true }, // ← exposes ImageTransformWorker @Service
    },
    {
      name: 'thumbnail-generator',
      module: './workers/thumbnail.module.js',
      critical: false,
      health: { enabled: false }, // burst worker — no need for health probe
    },
  ],
});
```

O padrão:
- O processo **http** expõe a API pública; nunca bloqueia o event loop
  com trabalho limitado por CPU.
- O processo **image-transform** expõe `ImageTransformWorker` via
  `@Service`; `http` o consome via `topology.access`.
- O **thumbnail-generator** roda como um worker fire-and-forget — baixa
  criticidade, sem sobrecarga de sonda de saúde (health probe).

Resultado: trabalho limitado por CPU acontece fora do event loop de
requisições; reinicializações do pool de workers não derrubam a
superfície HTTP.

## Prioridade de desligamento {#shutdown-priority}

Quando o daemon desliga as aplicações, números menores em
`shutdown.priority` param primeiro; números maiores param depois. Use
isso para drenar na ordem de dependência:

```typescript
// apps/auth/src/bootstrap.ts
shutdown: { priority: 0, timeout: 10_000, drainConnections: true },

// apps/ledger/src/bootstrap.ts — should outlive auth on shutdown so
// in-flight transactions can complete before sessions become invalid
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },

// apps/realtime/src/bootstrap.ts — must shut first to send
// disconnect frames to clients
shutdown: { priority: -10, timeout: 5_000, drainConnections: true },
```

Heurística: uma aplicação que *depende de* outra deve desligar **primeiro**.

## Infraestrutura personalizada com variantes de `networkMode` {#custom-infrastructure-with-networkmode-variants}

Quando uma aplicação precisa de um serviço que os presets não cobrem (um
mecanismo de busca, um daemon de blockchain, um broker de fila
personalizado), declare-o no `config/default.json` da aplicação em
`omnitron.infrastructure`:

```jsonc
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "infrastructure": {
      "search": {
        "description": "Search engine for full-text indexing",
        "type": "daemon",
        "version": ">=8.10.0",
        "networkMode": "single-node",
        "ports": { "http": 9200, "transport": 9300 },
        "env": {
          "SEARCH_URL":      "http://${host}:${port:http}",
          "SEARCH_API_KEY":  "${secret:search_api_key}"
        },
        "secrets": {
          "search_api_key": { "secret": "search_api_key" }
        },
        "healthCheck": {
          "type": "command",
          "target": "curl -sf http://localhost:9200/_cluster/health",
          "interval": "30s", "timeout": "10s", "retries": 5, "startPeriod": "60s"
        },
        "startupTimeout": 120000,
        "docker": {
          "image": "elasticsearch:8.11.0",
          "environment": { "discovery.type": "single-node" },
          "resources": { "memory": "1G" },
          "variants": {
            "cluster": {
              "environment": { "cluster.name": "platform-search" },
              "resources":   { "memory": "4G", "memoryReservation": "2G" }
            }
          }
        },
        "bareMetal": {
          "systemdUnit": "elasticsearch",
          "dataDir": "/var/lib/elasticsearch",
          "user": "elasticsearch",
          "validateCommand": "elasticsearch --version"
        }
      }
    }
  }
}
```

O que isso entrega:
- Stacks de desenvolvimento / teste recebem o contêiner Docker
  automaticamente.
- Stacks de produção apontam para o serviço bare-metal através do bloco
  `bareMetal` + sobrescrita por stack.
- A aplicação recebe literalmente `SEARCH_URL=http://localhost:9200` e
  `SEARCH_API_KEY=<decrypted>` na inicialização.
- `networkMode: 'cluster'` troca a configuração Docker quando uma stack
  o declara.

## Redis: um cliente, muitos bancos de dados lógicos {#redis-one-client-many-logical-databases}

Evite executar múltiplos contêineres Redis. Uma instância com clientes
nomeados por responsabilidade:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Configure os bancos de dados por cliente na configuração da aplicação:

```jsonc
{
  "redis": {
    "clients": {
      "sessions":  { "db": 0 },
      "cache":     { "db": 1 },
      "queue":     { "db": 2 },
      "ratelimit": { "db": 3 },
      "locks":     { "db": 4 }
    }
  }
}
```

`sessions` é compartilhado intencionalmente entre todos os backends na
arquitetura fan-out — cada aplicação lê do DB 0 para validar sessões.

→ A divisão recomendada de DBs também está documentada em
[titan-redis module-map](../titan/modules/module-map.mdx#where-redis-sits).

## Ajuste de transporte HTTP por aplicação {#per-app-http-transport-tuning}

Ajustando o transporte HTTP por processo conforme o caso de uso:

```typescript
// Auth — short connections, fast turnaround
transports: { http: {
  port: 3001, host: '0.0.0.0', cors: true,
  requestTimeout: 30_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
}}

// Media — big uploads, long sessions
transports: { http: {
  port: 3002, host: '0.0.0.0', cors: true,
  requestTimeout: 300_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
  maxRequestSize: '10gb',
}}

// Realtime — HTTP for RPC + WebSocket for live
transports: {
  http:      { port: 3005, host: '0.0.0.0', cors: true,
               requestTimeout: 120_000, keepAliveTimeout: 65_000, headersTimeout: 70_000 },
  websocket: { port: 3006, host: '0.0.0.0', path: '/ws',
               keepAlive: { interval: 30_000, timeout: 10_000 } },
}
```

Headers-timeout > keep-alive-timeout > request-timeout é a ordenação
comum; definir todos eles explicitamente é mais confiável do que
depender dos padrões do Node.

## Rotas HTTP personalizadas ao lado de RPC {#custom-http-routes-alongside-rpc}

Coloque endpoints não-RPC (serviço de objetos, streaming de arquivos,
transformações de imagem, webhooks) junto com a superfície RPC:

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: { http: { port: 3002, host: '0.0.0.0' } },
  customRoutes: [
    {
      method: 'GET',
      pattern: '/render/image/*',
      handler: async (req: Request): Promise<Response | null> => {
        const url = new URL(req.url);
        if (!url.pathname.startsWith('/render/image/')) return null;
        // Resolve bucket from path; verify auth; transform; serve.
        // Use the SAME services available via Netron (objectService, transformService)
        // so policy is identical across the RPC + REST surfaces.
        // ...
      },
    },
    {
      method: 'POST',
      pattern: '/webhooks/payment-provider',
      handler: async (req) => verifyAndRoute(req),
    },
  ],
}]
```

**Armadilha de segurança**: se sua rota personalizada ignora uma
verificação que a superfície RPC impõe, você passa a ter dois níveis de
acesso. A rota acima deve chamar o mesmo gate `assertAccess('read')`
que o caminho RPC utiliza. Não pule a autenticação em rotas
personalizadas só porque a camada RPC "normalmente cuida disso".

## Configurações de runtime com hot-reload {#hot-reloadable-runtime-settings}

Para configurações que devem mudar sem reinicialização (taxa de comissão,
feature flags, regras de negócio), armazene-as no banco de dados e
carregue-as na inicialização:

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring above ...

    // Apply persisted runtime settings
    const settingsService = await app.container.resolveAsync(RUNTIME_SETTINGS_SERVICE_TOKEN);
    if (settingsService && typeof settingsService.loadAndApply === 'function') {
      await settingsService.loadAndApply();
    }
  },
}
```

Um método RPC administrativo separado chama `setAndReload(key, value)`
para atualizar em runtime; assinantes no mesmo processo são notificados
via `titan-events`.

Este padrão é para **configurações de lógica de negócio**, não strings
de conexão — estas continuam pertencendo à configuração estática.

## Carregamento antecipado (eager loading) de serviços pesados {#eager-loading-heavy-services}

Alguns serviços (clientes RPC de blockchain, provedores de criptografia,
carregadores de modelos de machine learning) levam segundos para
inicializar. A resolução preguiçosa (lazy) faz com que a primeira
requisição após a inicialização trave esperando por eles. Faça o
carregamento antecipado em `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring ...

    // Eagerly resolve to fire @PostConstruct initializers
    try {
      logger.info('eagerly resolving wallet providers');
      await app.container.resolveAsync(WALLET_PROVIDER_A_TOKEN);
      await app.container.resolveAsync(WALLET_PROVIDER_B_TOKEN);
      logger.info('wallet providers warm');
    } catch (err) {
      logger.warn({ err }, 'could not eagerly resolve wallet providers');
    }
  },
}
```

Sem isso, o supervisor reporta a aplicação como "pronta", mas a primeira
requisição do usuário ainda paga o custo de cold-start em um caminho
crítico.

## Proxy reverso com flag de modo de manutenção no Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Um gateway na frente de cada aplicação que pode ser alternado para o
modo de manutenção sem reinicialização:

```nginx
# infra/nginx/nginx.conf
worker_processes auto;

env REDIS_HOST;
env REDIS_PORT;
env REDIS_PASSWORD;

http {
  lua_package_path "/etc/nginx/lua/?.lua;;";
  lua_shared_dict maintenance_cache 1m;

  upstream auth_backend     { server ${UPSTREAM_AUTH_HOST}:${UPSTREAM_AUTH_PORT}; }
  upstream media_backend    { server ${UPSTREAM_MEDIA_HOST}:${UPSTREAM_MEDIA_PORT}; }
  upstream ledger_backend   { server ${UPSTREAM_LEDGER_HOST}:${UPSTREAM_LEDGER_PORT}; }
  upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
  upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

  server {
    listen 8080;
    access_by_lua_file /etc/nginx/lua/maintenance_check.lua;

    location /api/auth/     { proxy_pass http://auth_backend; }
    location /api/media/    { proxy_pass http://media_backend; }
    location /api/ledger/   { proxy_pass http://ledger_backend; }
    location /api/realtime/ { proxy_pass http://realtime_backend; }
    location /ws/           {
      proxy_pass http://realtime_ws;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
  }
}
```

`maintenance_check.lua` lê uma flag do Redis e serve `maintenance.html`
se estiver definida. Operadores alternam a flag com um único comando
Redis — sem reinicialização de daemon, sem alteração de DNS, sem
reconfiguração de LB.

```lua
-- infra/nginx/lua/maintenance_check.lua
local cache = ngx.shared.maintenance_cache
local cached = cache:get("flag")
if cached == nil then
  local redis = require("resty.redis")
  local r = redis:new()
  r:set_timeout(50)
  if r:connect(os.getenv("REDIS_HOST"), os.getenv("REDIS_PORT")) == 1 then
    if os.getenv("REDIS_PASSWORD") then r:auth(os.getenv("REDIS_PASSWORD")) end
    local v = r:get("platform:maintenance")
    cached = (v == "1") and "1" or "0"
    cache:set("flag", cached, 1)   -- 1s TTL; minimal Redis chatter
  else
    cached = "0"   -- fail-open
  end
end
if cached == "1" then
  ngx.status = 503
  ngx.header.content_type = "text/html"
  ngx.say(io.open("/etc/nginx/maintenance.html"):read("*all"))
  ngx.exit(503)
end
```

Configure o gateway OpenResty como um preset em
`infrastructure.services`:

```typescript
infrastructure: {
  services: {
    gateway: {
      preset: 'openresty',
      config: { configDir: './infra/nginx' },
      ports:  { http: 8080 },
    },
  },
}
```

## Serviço oculto Tor para o console do operador {#tor-hidden-service-for-operator-console}

Para superfícies sensíveis de operador (a webapp, um portal
administrativo), exponha-as por um endereço `.onion` — sem DNS, sem SNI,
sem terminação TLS pública para gerenciar:

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
}
```

Os endereços `.onion` são derivados de chaves em um volume persistente.
Imprima-os após o bootstrap com `omnitron tor`.

Esta é uma conveniência de plano de controle para equipes distribuídas
— não substitui um RBAC adequado. Defesa em profundidade.

## Propagação de contexto RLS {#rls-context-propagation}

Cada aplicação no fan-out tem o mesmo wrapper de autenticação:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

O wrapper mapeia o `authContext` do Netron em um escopo RLS do kysera
antes de cada invocação; políticas em nível de linha no banco de dados
enxergam as variáveis de sessão `app.user_id` / `app.is_system` /
`app.tenant_id` corretas.

Até mesmo a aplicação `auth` usa esse wrapper — suas próprias consultas em
`user_sessions` / `refresh_tokens` se beneficiam igualmente do RLS.

## Configuração por aplicação com sobrescrita via env {#per-app-config-with-env-override}

Um padrão de duas fontes funciona para quase toda aplicação:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

Em `config/default.json`: padrões, regras de negócio, declarações
declarativas de infraestrutura. Variáveis de ambiente sobrescrevem —
usadas para segredos, alternâncias por ambiente e qualquer valor que não
deva aparecer em arquivos commitados.

O prefixo importa: `MEDIA_` para media, `LEDGER_` para ledger, etc.
Evita colisões de variáveis de ambiente entre aplicações.

## Políticas de reinicialização — use `critical` com moderação {#restart-policies--be-sparing-with-critical}

`critical: true` significa "encerre todo o daemon se isso falhar além de
`maxRestarts`". Reserve isso para a **única** aplicação cuja ausência
torna o restante inútil:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Se você marcar tudo como crítico, qualquer bug isolado derruba todo o
daemon — incluindo as aplicações que estavam funcionando bem.

## Workers: `critical: false` + ajuste de health-check {#workers-critical-false--health-check-tuning}

Subprocessos worker (`captcha-generator`, `notification-worker`,
`deposit-worker`) têm necessidades diferentes de health-check:

| Tipo de worker | `critical` | `health.enabled` | Motivo |
| -------------- | :--------: | :--------------: | ------ |
| Rajada / fire-and-forget | `false` | `false` | Nenhuma superfície externa para sondar; a reinicialização pelo supervisor basta |
| Consumidor contínuo (worker de fila) | `false` | `true` (60 s) | Detectar travamentos silenciosos; reiniciar em caso de falha |
| Pipeline crítico (depósitos, liquidações) | `false` | `true` (30 s) | Sondas mais curtas; recuperação mais rápida |

As sondas de saúde por worker rodam dentro do processo do worker —
defina `health.enabled: false` para workers sem um sinal de saúde
confiável para economizar a sobrecarga da sonda.

## Linha de base de monitoramento e supervisão {#monitoring--supervision-baseline}

O mesmo bloco de supervisão serve para ~90% das implantações:

```typescript
supervision: {
  strategy:    'one_for_one',
  maxRestarts: 5,
  window:      60_000,
  backoff:     { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
},
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000,  retention: 3_600 },
},
logging: {
  level:    'info',
  maxSize:  '50mb',
  maxFiles: 10,
  compress: true,
},
```

Ajuste a partir daqui:
- **`maxRestarts: 5 / 60s`** funciona bem na maioria dos casos. Aumente
  para cargas de trabalho mais ruidosas, diminua para desenvolvimento
  propenso a falhas.
- **`backoff.max: 30_000`** limita o atraso de reinicialização em 30 s —
  além disso, esperas maiores param de ajudar (o problema subjacente não
  é transitório).
- **`healthCheck.interval: 15_000`** — a cada 15 s. Reduza se precisar
  de failover mais rápido; o custo é principalmente sobrecarga de RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB por aplicação
  de retenção de logs. Ajuste conforme o orçamento de disco.

## Modo dev sem surpresas {#dev-mode-without-surprises}

Para a experiência de desenvolvimento:

```typescript
dev: {
  logLevel:   'debug',
  sourceMaps: true,
},
```

no nível da aplicação — captado por `omnitron up` (que monitora
arquivos em stacks de dev por padrão; passe `--no-watch` para
desativar). Além de `watch: { directory: './apps/X' }` por aplicação no
nível do ecossistema para HMR.

Não monitore `node_modules`, `dist` ou qualquer diretório de saída de
testes — as exclusões padrão do observador de arquivos cobrem os mais
comuns, mas estenda `watch.ignore` se necessário.

## Como isso se comporta em escala {#what-this-looks-like-at-scale}

Cinco apps + um gateway + Postgres + Redis + armazenamento
compatível com S3 + um daemon de blockchain personalizado = aproximadamente 12 processos
supervisionados em um único nó. O consumo do daemon fica abaixo
de ~50 MB; cada app traz seus próprios ~50–150 MB dependendo do que
carrega. Memória do operador:

| Orçamento de memória | O que executa |
| ------------- | --------- |
| 1 GB | Daemon + 3-4 apps leves (VM de desenvolvimento) |
| 4 GB | Daemon + 5 apps + Postgres + Redis (máquina de desenvolvimento em nó único) |
| 8 GB | Tudo acima + compatível com S3 + daemons de blockchain |
| 16 GB+ | Ambiente de testes em nó único semelhante à produção |

CPU: cada app fica praticamente em zero quando ocioso; os picos acompanham a carga. O
maior consumidor de CPU costuma ser o gateway (Lua + nginx) sob
tráfego intenso.

## Quando esse formato de fan-out é inadequado {#when-this-fan-out-shape-is-wrong}

- **Tenant único, responsabilidade única.** Não divida apenas por
  dividir; um app com múltiplos processos `IProcessEntry` costuma
  ser mais limpo.
- **Nenhum domínio de identidade compartilhado.** Se o domínio de autenticação realmente
  for diferente entre os serviços, separe por completo (daemons /
  bancos de dados / instâncias do Redis separados).
- **Requisito de isolamento rigoroso.** Se "os dados do tenant A nunca
  podem ficar ao lado dos dados do tenant B" for um requisito de conformidade,
  implantações por tenant podem superar uma implantação compartilhada.
- **Você precisa de deploy a frio < 100ms.** Inicializações com múltiplos apps levam mais tempo.
  Um binário único pode levar vantagem.

## Veja também {#see-also}

- [Configuração](./configuration.md) — todos os campos usados acima
- [Infraestrutura](./infrastructure.md) — análise aprofundada de `OmnitronAppConfig` e `IServiceRequirement`
- [Cluster + Fleet](./cluster.md) — quando você precisar de mais de um nó
- [Observabilidade](./observability.md) — a linha de base de supervisão
- [Arquitetura](./architecture.md) — onde cada peça se encaixa
