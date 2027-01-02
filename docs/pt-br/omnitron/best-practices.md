---
sidebar_position: 12
id: "pt-br/omnitron/best-practices"
slug: "/pt-br/docs/omnitron/best-practices"
title: "Boas práticas em produção"
description: "Padrões comprovados em implantações reais do Omnitron com múltiplos aplicativos."
locale: "pt-br"
canonicalId: "omnitron/best-practices"
canonicalSha256: "e6aa213145d8a31e"
---

# Boas práticas em produção {#production-best-practices}

Um ecossistema Omnitron funcional com múltiplos aplicativos é bem
diferente de um `defineSystem` do tipo "hello-world". Esta página reúne os
padrões que surgem quando você executa vários aplicativos juntos — autenticação
compartilhada, inicialização ordenada, infraestrutura personalizada, ordenação de
desligamento gracioso, integração de gateway e a meia dúzia de
decisões de qualidade de vida que fazem a diferença entre "ele
inicializa" e "ele permanece no ar".

Todos os exemplos usam nomes genéricos de espaço reservado (`auth`, `ledger`,
`media`, `realtime`, `analytics`). Substitua pelos nomes adequados ao
seu domínio.

## O fan-out de cinco aplicativos {#the-five-app-fan-out}

Uma arquitetura comum em produção: **um aplicativo é dono da identidade**; **N
aplicativos especialistas delegam a autenticação de volta a ele** por meio de um
JWT compartilhado. Cada especialista gerencia seu próprio plano de dados (banco de dados,
fila, daemon de blockchain, object store, websockets), mas confia
na autenticação central.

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

Propriedades dessa arquitetura:

- **Uma chave de assinatura**, um formato de JWT — o `auth` emite; todos os
  outros verificam.
- **A revogação de sessão é instantânea**, pois cada backend verifica
  o registro de sessões no Redis a cada chamada.
- **Cada especialista escala de forma independente** — apenas `media` precisa de
  mais CPU quando há picos de tráfego de uploads.
- **O aplicativo de autenticação tem `critical: true`**; os demais geralmente não.

Um `omnitron.config.ts` mínimo para essa arquitetura:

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

## Autenticação compartilhada entre aplicativos {#shared-authentication-across-apps}

Use o [preset shared-session](../titan/modules/shared-session.md) em vez de
implementar validação de token, sessão e papéis em cada bootstrap. Um adaptador
compartilhado no workspace conecta o emissor, a hierarquia de papéis e a autoridade
canônica de sessão do aplicativo. A autoridade é dona do esquema de contas e lê as
permissões atuais em um único snapshot consistente do banco de dados. Outros backends
fazem chamadas para ela via Netron com uma credencial de serviço restrita a `sessions.resolve`.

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

Configure prazos limite (deadlines) e limpeza de ciclo de vida para o cliente da autoridade.
Implante seu endpoint antes dos consumidores e forneça instâncias redundantes para alta disponibilidade.
Uma falha na consulta à autoridade recusa o tráfego protegido com 503; permissões em cache
não devem transformar uma indisponibilidade em um bypass de permissão. Os caches de assinatura
permanecem independentes das verificações de sessão em tempo real.

### Vinculação de token (`cnf.fp`) {#token-binding-cnffp}

Com `cnfHmacSecret`, um token de acesso pode ser vinculado ao ID do refresh token ativo.
O adaptador canônico retorna esse ID a partir do mesmo snapshot da sessão.
Quando ele desaparece ou muda, a confirmação anterior é recusada. O modo de compatibilidade
do registro não pode oferecer essa garantia para entradas legadas sem um
ID de refresh token, e o preset nunca reescreve entradas do registro por conta própria.

## Inicialização ordenada com `dependsOn` {#ordered-startup-with-dependson}

Aplicativos especialistas que precisam que o aplicativo de autenticação esteja aquecido antes de iniciarem:

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

O orquestrador aguarda todos os itens em `dependsOn[]` de um aplicativo reportarem
saudável (healthy) antes de iniciá-lo. O desligamento inverte a ordem
automaticamente.

## Ajuste de `startupTimeout` por aplicativo {#tuning-startuptimeout-per-app}

Processos filhos em modo bootstrap têm por padrão um timeout de inicialização de 60 s (`60_000` ms)
(aplicativos `script` clássicos têm padrão de 30 s / `30_000` ms). Aplicativos
que inicializam recursos pesados precisam de mais tempo:

| Perfil do aplicativo | `startupTimeout` típico |
| -------------------- | ----------------------- |
| Serviço HTTP simples | 60 000 (padrão de bootstrap; 30 000 clássico) |
| Aquecimento do processador de imagens + conexão S3 | 90 000 |
| Verificação de conexão RPC de carteira blockchain + bootstrapping | 120 000 |
| Aquecimento de provedor criptográfico em hardware | 300 000 |

Defina por aplicativo em `IEcosystemAppEntry.startupTimeout`. Se um aplicativo
atingir o timeout sem reportar que está pronto, o supervisor contabiliza
como uma falha de inicialização e aplica a política de reinicialização.

## Processos worker dentro de um aplicativo {#worker-processes-within-an-app}

`defineSystem` permite distribuir workers como processos separados
dentro do mesmo aplicativo:

```typescript
export default defineSystem({
  name: 'media',
  version: '1.0.0',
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
- O processo **http** expõe a API pública; nunca bloqueia o event
  loop com trabalho limitado por CPU.
- O processo **image-transform** expõe `ImageTransformWorker` via
  `@Service`; o `http` o consome via `topology.access`.
- O processo **thumbnail-generator** roda como um worker fire-and-forget — baixa
  criticidade, sem sobrecarga de sondagem de saúde.

Resultado: o trabalho limitado por CPU ocorre fora do event loop de requisições;
reinicializações do pool de workers não derrubam a superfície HTTP.

## Prioridade de desligamento {#shutdown-priority}

Quando o daemon desliga os aplicativos (`stopAll()`), a ordem de desligamento é
regida exclusivamente pelo grafo reverso de `dependsOn` (`resolveShutdownOrder`) — um
aplicativo que *depende de* outro para **primeiro**. (`IAppDefinition.shutdown.priority`
é aceito e recebe valor padrão em `defineSystem()`, mas não é lido por `stopAll()`.)
Declare `dependsOn` em `omnitron.config.ts` para controlar a ordem de drenagem e mantenha
`shutdown.timeout` / `shutdown.drainConnections` em `defineSystem` para drenagem
graciosa por aplicativo:

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Heurística: um aplicativo que *depende de* outro o declara em `dependsOn` para que
inicie **depois** e pare **antes** da sua dependência.

## Infraestrutura personalizada com variantes de `networkMode` {#custom-infrastructure-with-networkmode-variants}

Quando um aplicativo precisa de um serviço que os presets não cobrem (um mecanismo de
busca, um daemon de blockchain, um broker de filas personalizado), declare-o
no `config/default.json` do aplicativo em `omnitron.infrastructure`:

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
- Stacks de desenvolvimento/teste recebem o contêiner Docker automaticamente.
- Stacks de produção apontam para o serviço bare-metal por meio do
  bloco `bareMetal` + sobrescrita por stack.
- O aplicativo recebe um `SEARCH_URL=http://localhost:9200` literal
  e `SEARCH_API_KEY=<decrypted>` na inicialização.
- `networkMode: 'cluster'` troca a configuração do Docker quando uma stack
  o declara.

## Redis: um cliente, vários bancos de dados lógicos {#redis-one-client-many-logical-databases}

Evite executar múltiplos contêineres Redis. Uma instância com
clientes nomeados por responsabilidade:

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Configure os bancos de dados por cliente na configuração do aplicativo:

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

`sessions` é intencionalmente compartilhado entre todos os backends na
arquitetura fan-out — cada aplicativo lê do DB 0 para validar
sessões.

→ A divisão recomendada de bancos de dados também está documentada no
[mapa de módulos do titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Ajuste de transporte HTTP por aplicativo {#per-app-http-transport-tuning}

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

Headers-timeout > keep-alive-timeout > request-timeout é a
ordenação comum; definir todos explicitamente é mais confiável
do que depender dos padrões do Node.

## Rotas HTTP personalizadas junto ao RPC {#custom-http-routes-alongside-rpc}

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

**Armadilha de segurança**: se a sua rota personalizada ignorar uma verificação que
a superfície RPC impõe, você passa a ter dois níveis de acesso. A rota
acima deve chamar o mesmo gate `assertAccess('read')` que o caminho
RPC usa. Não pule a autenticação em rotas personalizadas apenas porque a
camada RPC "geralmente cuida disso".

## Configurações em tempo de execução com hot-reload {#hot-reloadable-runtime-settings}

Para configurações que devem mudar sem reinicialização (taxa de comissão,
feature flags, regras de negócio), armazene-as no
banco de dados e carregue na inicialização:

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

Um método RPC administrativo separado chama `setAndReload(key, value)` para
atualizar em tempo de execução; assinantes no mesmo processo são notificados via
`titan-events`.

Esse padrão é para **configurações de regra de negócio**, não para strings de
conexão — essas ainda pertencem à configuração estática.

## Eager-loading de serviços pesados {#eager-loading-heavy-services}

Alguns serviços (clientes RPC de blockchain, provedores de criptografia,
carregadores de modelos de machine learning) levam segundos para inicializar.
A resolução preguiçosa (lazy) faz com que a primeira requisição após a inicialização fique travada
aguardando por eles. Faça o eager-loading em `afterCreate`:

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

Sem isso, o supervisor reporta o aplicativo como "pronto", mas a
primeira requisição do usuário ainda paga o custo de cold-start em um
caminho crítico.

## Proxy reverso com flag de modo de manutenção no Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Um gateway na frente de cada aplicativo que pode ser alternado para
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
    listen 80;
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

`maintenance_check.lua` lê uma flag no Redis e serve
`maintenance.html` se estiver definida. Operadores ativam ou desativam a flag com um único
comando Redis — sem reinicialização de daemon, sem alteração de DNS, sem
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

## Serviço oculto Tor para o console de operador {#tor-hidden-service-for-operator-console}

Para superfícies sensíveis de operador (a aplicação web, um portal administrativo),
exponha-as por meio de um endereço `.onion` — sem DNS, sem SNI, sem terminação
TLS pública para gerenciar:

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

Os endereços `.onion` são derivados de chaves em um volume
persistente. Exiba-os após o bootstrap com `omnitron tor`.

Essa é uma conveniência de plano de controle para equipes distribuídas — não um
substituto para um RBAC adequado. Defesa em profundidade.

## Propagação de contexto RLS {#rls-context-propagation}

Cada aplicativo no fan-out tem o mesmo wrapper de autenticação:

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

O wrapper mapeia o `authContext` do Netron para um escopo RLS do kysera
antes de cada invocação; políticas em nível de linha (row-level policies) no banco de dados
enxergam as variáveis de sessão corretas `app.user_id` / `app.is_system` / `app.tenant_id`.

Mesmo o aplicativo de autenticação usa esse wrapper — suas próprias consultas em
`user_sessions` / `refresh_tokens` se beneficiam do RLS da mesma forma.

## Configuração por aplicativo com sobrescrita por variáveis de ambiente {#per-app-config-with-env-override}

Um padrão de duas fontes funciona para quase todo aplicativo:

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

Em `config/default.json`: valores padrão, regras de negócio e declarações
declarativas de infraestrutura. Variáveis de ambiente sobrescrevem — usadas para
segredos, alternâncias por ambiente e qualquer valor que não deva
aparecer em arquivos versionados.

O prefixo importa: `MEDIA_` para media, `LEDGER_` para ledger, etc.
Evita colisões de variáveis de ambiente entre aplicativos.

## Políticas de reinicialização — use `critical` com moderação {#restart-policies--be-sparing-with-critical}

`critical: true` significa "se este falhar além de `maxRestarts`, marque o
aplicativo como `crashed`, escale seu supervisor (encerrando processos filhos irmãos sob
`one_for_all` / `rest_for_one`) e emita `app:escalated`" — isso **não**
encerra o daemon do Omnitron nem aplicativos não relacionados. Reserve-o para
o aplicativo ou processo central cuja ausência invalida sua stack:

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Se você marcar tudo como crítico, qualquer loop de reinicialização esgotado escala
o aplicativo inteiro (e derruba processos filhos irmãos no mesmo supervisor)
mesmo quando apenas um worker não essencial falhou.

## Workers: `critical: false` + ajuste de health-check {#workers-critical-false--health-check-tuning}

Subprocessos worker (`captcha-generator`, `notification-worker`,
`deposit-worker`) têm necessidades diferentes de health-check:

| Tipo de worker | `critical` | `health.enabled` | Motivo |
| -------------- | :--------: | :--------------: | ------ |
| Rajada / fire-and-forget | `false` | `false` | Sem superfície externa para sondar; a reinicialização do supervisor é suficiente |
| Consumidor contínuo (worker de fila) | `false` | `true` (60 s) | Detectar travamentos silenciosos; reiniciar em caso de falha |
| Pipeline crítico (depósitos, liquidações) | `false` | `true` (30 s) | Sondagens mais frequentes; recuperação mais rápida |

As sondagens de saúde por worker são executadas dentro do processo do worker — defina
`health.enabled: false` para workers sem um sinal de saúde
confiável a fim de economizar a sobrecarga de sondagem.

## Linha de base de monitoramento + supervisão {#monitoring--supervision-baseline}

O mesmo bloco de supervisão atende ~90% das implantações:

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
- **`maxRestarts: 5 / 60s`** é adequado para a maioria dos casos. Aumente para cargas de trabalho
  mais instáveis, diminua em desenvolvimento propenso a falhas.
- **`backoff.max: 30_000`** limita o atraso de reinicialização a 30 s —
  acima disso, esperas maiores deixam de ajudar (o problema subjacente
  não é transitório).
- **`healthCheck.interval: 15_000`** — a cada 15 s. Diminua se você
  precisar de failover mais rápido; o custo é principalmente sobrecarga de RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 MB por aplicativo
  de retenção de logs. Ajuste conforme o orçamento de disco.

## Modo dev sem surpresas {#dev-mode-without-surprises}

Para logs detalhados durante o desenvolvimento local, defina `stacks.dev.settings.logLevel`
em `omnitron.config.ts` (ou `observability: { logging: { level: 'debug' } }`
dentro do `defineSystem` de um app — não há bloco `dev: { logLevel, sourceMaps }`
em `IAppDefinition` ou `IEcosystemAppEntry`):

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

no nível do app — lido por `omnitron up` (que monitora alterações de arquivos
nas stacks de desenvolvimento por padrão; passe `--no-watch` para desativar). Além disso,
use `watch: { directory: './apps/X' }` por app no nível do ecossistema
para HMR.

Não monitore `node_modules`, `dist` ou qualquer diretório de saída de testes
— as exclusões padrão do observador de arquivos cobrem os casos mais comuns, mas
estenda `watch.ignore` se necessário.

## Como isso se comporta em escala {#what-this-looks-like-at-scale}

Cinco apps + um gateway + Postgres + Redis + armazenamento compatível com
S3 + um daemon de blockchain personalizado = aproximadamente 12 processos
supervisionados em um único nó. O consumo de memória do daemon fica abaixo de
~50 MB; cada app consome seus próprios ~50–150 MB dependendo do que
carrega. Memória para o operador:

| Orçamento de memória | O que roda |
| -------------------- | ---------- |
| 1 GB | Daemon + 3-4 apps leves (VM de dev) |
| 4 GB | Daemon + 5 apps + Postgres + Redis (máquina de dev em nó único) |
| 8 GB | Tudo acima + armazenamento compatível com S3 + daemons de blockchain |
| 16 GB+ | Ambiente de testes em nó único semelhante à produção |

CPU: cada app fica próximo de zero em ociosidade; os picos acompanham a carga. O
maior consumidor de CPU costuma ser o gateway (Lua + nginx) sob
tráfego intenso.

## Quando esse formato de fan-out não é o ideal {#when-this-fan-out-shape-is-wrong}

- **Locatário único, responsabilidade única.** Não divida apenas por
  dividir; um único app com múltiplos processos `IProcessEntry`
  geralmente é mais limpo.
- **Sem domínio de identidade compartilhado.** Se o domínio de autenticação
  for genuinamente diferente entre os serviços, separe por completo (daemons /
  bancos de dados / instâncias do Redis separados).
- **Requisito rigoroso de isolamento.** Se "os dados do locatário A nunca
  podem ficar ao lado dos dados do locatário B" for uma exigência de conformidade,
  implantações por locatário podem ser melhores do que uma implantação compartilhada.
- **Você precisa de cold deploy abaixo de 100 ms.** Inicializações com múltiplos apps levam mais tempo.
  Um binário único pode ser a melhor opção.

## Veja também {#see-also}

- [Configuração](./configuration.md) — todos os campos usados acima
- [Infraestrutura](./infrastructure.md) — análise detalhada de `OmnitronAppConfig` e `IServiceRequirement`
- [Cluster + Frota](./cluster.md) — quando um único nó não for mais suficiente
- [Observabilidade](./observability.md) — a linha de base da supervisão
- [Arquitetura](./architecture.md) — onde cada peça se encaixa
