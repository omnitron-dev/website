---
sidebar_position: 13
id: "pt-br/omnitron/recipes"
slug: "/pt-br/docs/omnitron/recipes"
title: "Receitas"
description: "Soluções passo a passo para padrões comuns de múltiplos processos."
locale: "pt-br"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# Receitas {#recipes}

Padrões para copiar e adaptar às arquiteturas operacionais que
se repetem em produção. Cada receita mostra a topologia, a
estrutura de `defineSystem` que a materializa e as armadilhas
que vale a pena conhecer.

Nomes de exemplo genéricos em todo o documento: substitua pelo que
fizer sentido no seu domínio.

## 1. Fan-in baseado em stream (ingestão → agregação → entrega) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Quando usar:** dados em tempo real chegando de muitas fontes
externas (WebSockets de exchanges, sensores IoT, APIs de parceiros);
precisam de agregação antes de serem armazenados e servidos.

### Topologia {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Quatro `IProcessEntry`s, cada um com uma função distinta:

- **`collector`** — um processo mantém todas as conexões WS externas
  e publica os ticks brutos em um stream do Redis. Instância única
  (você não quer N pods abrindo cada um o mesmo WS da exchange).
- **`stream-aggregator`** — consome o stream, calcula VWAP /
  consolidações por símbolo e grava no Postgres + cache. Uma instância
  única com um consumer group permite escalar horizontalmente
  depois adicionando mais instâncias.
- **`ohlcv-aggregator`** — geração de candles intensiva em CPU
  (5m / 1h / 1d). Pool de N workers com balanceamento de carga P2C.
- **`http`** — API pública de leitura + gatilhos `@Cron` que despacham
  trabalho para o pool ohlcv via `topology.access`.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Os apps param na ordem inversa de `dependsOn` (`defineSystem().shutdown.priority`
atualmente não é usado por `stopAll()`), enquanto os processos dentro deste
app drenam suas conexões ativas e pools antes de encerrar.

### Por que Redis streams (e não pub/sub)? {#why-redis-streams-not-pubsub}

- **Durabilidade** — XADD persiste os dados; assinantes podem se
  desconectar e retomar a partir do último id confirmado (ack).
- **Consumer groups** — múltiplos pods agregadores podem dividir o
  trabalho com entrega pelo menos uma vez (at-least-once).
- **Replay** — depure reexecutando um agregador a partir de um id
  anterior do stream.

Pub/sub é fire-and-forget — ótimo para invalidação de cache, errado
para dados brutos que você não pode se dar ao luxo de perder.

### Armadilhas {#gotchas}

- **Processo collector único.** Se você escalar o collector para `instances: 2`,
  ambos se conectarão à mesma exchange — você vai atingir limites de
  taxa ou receber ticks duplicados.
- **Acúmulo no stream.** Se o agregador ficar para trás, XADD eventualmente
  falha ou o stream cresce sem limites. Monitore o tamanho do stream
  (`XLEN`) e defina um limite de corte `MAXLEN ~` no produtor.
- **Conflitos de ID no consumer group durante rolling restart.** Use IDs
  de consumidor estáveis para que o rebalanceamento seja limpo. O Omnitron
  injeta `OMNITRON_APP_NAME` (além de `OMNITRON_PROJECT` / `OMNITRON_STACK`
  no modo stack) em cada processo gerenciado — derive o id do consumidor
  a partir deles em vez de usar um valor aleatório por inicialização.
  (Não há `OMNITRON_INSTANCE_ID` por instância; instâncias de pool não são
  endereçáveis individualmente via env, o que é outro motivo para manter
  consumidores de stream em instância única aqui.)

## 2. Pool de workers intensivo em CPU com balanceamento P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Quando usar:** caminhos de requisição que exigem processamento pesado
de CPU (transformações de imagem, transcodificação de vídeo, geração de
provas ZK, inferência de ML, agregação de candles).

### Topologia {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

O balanceador de carga do orquestrador usa **power-of-two-choices**:
escolhe 2 workers aleatórios e despacha para o menos carregado. Barato
de calcular, balanceamento quase ótimo — supera o round-robin sob carga
assimétrica.

### Chamando o pool {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Armadilhas {#gotchas-1}

- **Workers precisam ser stateless entre chamadas.** O despacho do pool
  escolhe qualquer worker — se uma requisição armazenar estado na memória
  do worker para a próxima requisição, haverá inconsistência.
- **Inicialização pesada por worker.** N forks significam N cópias de
  qualquer módulo em processo — Sharp / Tensorflow / etc. consomem RAM
  proporcionalmente. Dimensione `instances` adequadamente.
- **`topology.access` é obrigatório.** Sem ele, `queryInterface` no
  serviço de worker não retorna nada — o processo http recorre
  silenciosamente à execução em processo e você fica se perguntando por
  que o pool permanece ocioso.

## 3. Trabalho disparado por agendador e despachado para um pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Quando usar:** trabalho periódico de CPU (geração noturna de candles,
consolidação de relatórios, pré-aquecimento de cache).

### Topologia {#topology-2}

O agendador roda no processo http (ou em qualquer processo sempre ativo);
ele despacha trabalho para um pool irmão via `topology`.

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` e `CronExpression` são importados de `@omnitron-dev/titan-scheduler`
(um pacote separado dos decoradores principais de `@omnitron-dev/titan`).
`CronExpression` é uma união tipada de agendamentos predefinidos padrão de
5 e 6 campos (como `CronExpression.EVERY_5_MINUTES` e
`CronExpression.EVERY_HOUR`).

Padrão: **processos sempre ativos mantêm o agendamento; pools executam
o trabalho.** Isso mantém o event loop http responsivo (ele apenas
despacha) e o pool isolado do tráfego de requisições.

### Armadilha — `instances > 1` no host do agendador {#gotcha--instances--1-on-the-scheduler-host}

Se o processo http rodar ele mesmo como um pool (`instances: 4`), o
`@Cron` dispara 4× por ciclo. Escolha uma das opções:

- Execute o agendador em um processo dedicado de instância única, ou
- Use `titan-scheduler.persistence` com trava distribuída para que
  apenas uma instância dispare por ciclo.

## 4. App WebSocket em tempo real junto com HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Quando usar:** qualquer app que atende tanto RPC de requisição/resposta
quanto push em tempo real (chat, notificações, dashboards).

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Um único processo serve ambos os transportes; os clientes podem usar o
que melhor se adequar ao seu padrão de sessão. O gateway roteia
`/api/realtime/` para `:3005` e `/ws/` para `:3006`.

### Trecho de configuração do gateway {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` permite que conexões de longa duração sobrevivam
à ociosidade do gateway.

### Armadilhas {#gotchas-2}

- **Autenticação no WS** ocorre apenas na **requisição de upgrade**. Fechar
  e reabrir o WS após a rotação do token é o padrão mais seguro — não
  tente reautenticar um socket ativo.
- **Sessão fixa (sticky session)** ao escalar realtime para múltiplos pods.
  Use sticky LB ou roteie por hash do user-id.
- **Não compartilhe as portas `realtime` e `http` entre pods.** O WS
  precisa cair no pod que mantém o socket do usuário.

## 5. Pipeline de depósito / liquidação em múltiplas etapas {#5-multi-step-deposit--settlement-pipeline}

**Quando usar:** fluxos de trabalho que atravessam múltiplos processos /
sistemas externos (processamento de pagamentos, etapas de cadeia de
suprimentos, pipelines de ML em múltiplos estágios).

### Topologia {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { timeout: 10_000, drainConnections: true },
```

O worker tem `critical: false` — sua ausência não marca o app como
travado/não saudável nem escala para o supervisor. Depósitos com falha
aparecem nas métricas e são tentados novamente na próxima consulta.

### Por que um processo worker separado? {#why-a-separate-worker-process}

- **Isolamento de falhas.** Uma entrada ruim na mempool derruba o worker,
  não a superfície http; reinicializações após falha recuperam
  `deposit-worker` individualmente sem reiniciar `http`.
- **Observabilidade independente.** Os logs do worker podem ser filtrados
  separadamente; métricas marcadas por worker.
- **Recarregamento contínuo do app.** `omnitron reload ledger` reinicia
  cada processo filho sequencialmente via `ProcessSupervisor` (note que
  `omnitron restart <app>` tem como alvo um app registrado de nível
  superior como `ledger`, não o nome de um subprocesso individual).

## 6. Armazenamento de objetos com transformações de imagem {#6-object-storage-with-image-transforms}

**Quando usar:** qualquer serviço que entrega mídia enviada por usuários
e aplica transformações sob demanda (redimensionamento, conversão de
formato, marca d'água).

### Topologia {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### Rota customizada junto com RPC {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Armadilhas {#gotchas-3}

- **Rotas customizadas podem contornar a autenticação RPC.** O exemplo
  acima chama explicitamente `assertAccess('read')`. Não omita isso — a
  história está cheia de rotas de "pré-visualização pública" que vazaram
  dados privados.
- **`maxRequestSize: '10gb'`** é um dos únicos lugares em que os padrões
  do Node são irrealistas. Defina-o explicitamente.
- **Faça streaming da resposta.** Não armazene imagens transformadas em
  buffer na memória; redirecione diretamente via pipe para `Response.body`.

## 7. Isolamento de dados por tenant via RLS {#7-per-tenant-data-isolation-via-rls}

**Quando usar:** SaaS multi-tenant onde uma única instância do Postgres
armazena dados de vários tenants e a aplicação impõe o isolamento.

### Padrão {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Cada backend no seu fan-out usa o **mesmo** wrapper de invocação — assim
a política é aplicada uniformemente, quer a chamada venha via http,
websocket ou serviço a serviço.

### Contornando o RLS para operações administrativas {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` chama atenção de propósito — ele aparece nos diffs de
code review. Busque por ele durante auditorias.

## 8. Modo de manutenção com hot-reload {#8-hot-reloadable-maintenance-mode}

**Quando usar:** manutenção programada, resposta a incidentes ou
degradação graciosa.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Para janelas de manutenção gerenciadas por stack, use o comando integrado
de manutenção de stack (ou publique `[{ "path": "/", "deny": 503 }]`
através do [ingress público gerenciado pelo host](./infrastructure.md#host-owned-public-ingress)
para reter um tenant sem afetar os outros):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Sem reinicialização de daemon, sem reconfiguração de LB, virada instantânea.

## 9. Console do operador via roteamento Onion {#9-onion-routed-operator-console}

**Quando usar:** superfícies sensíveis de operador (webapp administrativo,
dashboards de incidentes) que não devem ter DNS / TLS públicos.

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
},
```

`omnitron tor` imprime os endereços `.onion` depois que o contêiner tor
inicializa (normalmente 30–90 s). As chaves ficam em um volume
persistente; o mesmo endereço sobrevive a reinicializações.

Defesa em profundidade — não substitui o RBAC, mas remove completamente
a superfície de operação da varredura pública.

## 10. Malha de processos intra-app via topologia {#10-cross-app-service-mesh-via-topology}

**Quando usar:** dividir uma aplicação em processos especializados (por
exemplo, um processo gateway HTTP e um pool de workers escalado) que
chamam os serviços Netron uns dos outros sem URLs ou portas manuais.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

Nos bastidores, o Omnitron cria um namespace Netron privado e um socket
Unix (`rpc.sock`) para esta inicialização de aplicação. O processo `http`
recebe um proxy com balanceamento de carga injetado via DI sob
`createToken('topology:PriceFeed')`.

:::note{title="Limite da aplicação"}
`topology.expose` e `topology.access` resolvem apenas **dentro de uma
única inicialização de aplicação** (`ApplicationTopology` isola o
barramento de cada aplicação — veja [isolamento de serviço por aplicação](./topology.md#application-service-isolation)).
Para chamar um serviço hospedado por uma aplicação *diferente*,
conecte-se explicitamente através do seu endpoint Netron HTTP/WebSocket
configurado (`netron.connect(...)`) ou compartilhe dados através da
infraestrutura.
:::

## 11. Banco de dados por app com infraestrutura compartilhada {#11-per-app-database-with-shared-infrastructure}

**Quando usar:** apps que precisam de isolamento de dados sem
proliferação de infraestrutura.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

O Omnitron vê ambas as declarações `database: true`, provisiona um único
contêiner Postgres, cria um banco `ledger` e um banco `media` dentro
dele e injeta `DATABASE_URL` por app com o nome correto do banco.

Cada app lê seu `DATABASE_URL` do ambiente e não faz ideia de que o
outro existe. Backups podem mirar um banco de dados sem tocar no outro.

## 12. Hot-reload em desenvolvimento com dependências compartilhadas do workspace {#12-dev-hot-reload-with-shared-workspace-deps}

**Quando usar:** um monorepo cujas aplicações e bibliotecas compartilhadas são desenvolvidas juntas a partir do código-fonte.

Use pontos de entrada do código-fonte, com caminhos relativos à configuração do projeto:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

Em `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

O compilador de bootstrap e o empacotador da aplicação devem usar a mesma política de resolução de pacotes. Pontos de entrada TypeScript do workspace pertencem ao grafo de importação compilado, incluindo suas importações relativas e decorators. Pacotes compilados e módulos nativos do Node permanecem externos. O Esbuild então observa as alterações nos códigos-fonte importados do workspace e recompila a aplicação afetada; nenhum segundo observador de biblioteca é necessário para pacotes que exportam código-fonte.

Uma biblioteca compartilhada mantém a propriedade de suas dependências. Se ela importar um pacote compilado declarado apenas nessa biblioteca, o build de runtime deve preservar essa resolução e versão exatas. As aplicações não devem repetir essas dependências apenas para fazer com que uma entrada empacotada de desenvolvimento carregue. Os builds locais gerados acompanham a instalação do workspace; os arquivos de release usam seu fechamento de dependências verificado de forma independente.

Aplicações bootstrap usam esse grafo de importação. `watch.directory`, `watch.include` e `watch.ignore` configuram o observador do sistema de arquivos para aplicações baseadas em comando; adicionar diretórios ali não estende o grafo de importação de uma aplicação bootstrap. Um pacote que exporta apenas `dist` é uma dependência compilada: editar seu `src` não importado não consegue recompilar automaticamente um consumidor.

Antes de aceitar uma configuração de desenvolvimento, altere uma biblioteca compartilhada em um fixture isolado e verifique tanto uma nova leitura de definição quanto a recompilação da aplicação. Um build de release bem-sucedido, por si só, não verifica esse caminho de código-fonte. Um owner residente mais antigo ainda pode usar um compilador de definições incompatível após uma atualização do backend. Inspecione `omnitron backend status` e qualifique o caminho do código-fonte desse owner; substitua-o apenas por meio de uma transição revisada que preserve as outras cargas de trabalho.

## 13. Implantação com dois bancos de dados por stack {#13-two-database-deploy-per-stack}

**Quando usar:** executar dev + staging no mesmo host sem colisões.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Ambas as stacks executam lado a lado. `omnitron stack start <project> dev` executa a stack de dev; o mesmo vale para staging. Elas não compartilham estado.

## 14. Receptor de webhooks junto com RPC {#14-webhook-receiver-alongside-rpc}

**Quando usar:** integrar-se com serviços de terceiros que enviam eventos (provedores de pagamento, plataformas Git, notificações SaaS).

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Padrão: **confirme rápido, processe de forma assíncrona.** Remetentes de webhooks de terceiros aplicam timeouts agressivos (geralmente 5 s); responder `200 OK` em milissegundos evita que você entre na lista de retentativas deles.

## Veja também {#see-also}

- [Boas práticas](./best-practices.md) — padrões que aparecem em todas as receitas
- [Configuração](./configuration.md) — todas as opções usadas aqui
- [Infraestrutura](./infrastructure.md) — provisionamento declarativo
- [Orquestrador](./orchestrator.md) — como o orquestrador executa tudo isso
