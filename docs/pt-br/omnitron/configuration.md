---
sidebar_position: 7
id: "pt-br/omnitron/configuration"
slug: "/pt-br/docs/omnitron/configuration"
title: "Configuração"
description: "Todos os campos de omnitron.config.ts, defineEcosystem() e defineSystem()."
locale: "pt-br"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Configuração {#configuration}

Um repositório é um [projeto com várias stacks](./projects.md). Use a configuração raiz para definições de aplicações compartilhadas; configurações adicionais podem contribuir com stacks nomeadas sem criar projetos adicionais.

O Omnitron é orientado por dois arquivos:

| Arquivo | Finalidade | Importações |
| ------- | ---------- | ----------- |
| `omnitron.config.ts` (raiz do repositório) | **Ecossistema** — quais apps existem, stacks, infraestrutura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (por app) | **Sistema** — quais processos o app executa | `defineSystem({ ... })` |

O ecossistema exporta dados ou uma factory como `default`; o bootstrap exporta sua definição de sistema. O carregador do ecossistema verifica o diretório do projeto selecionado em busca de `omnitron.config.ts`, depois `.js` e, por fim, `.mjs`. Um arquivo explícito pode ser selecionado com `loadEcosystemConfigFile`. O daemon lê o bootstrap de cada app na inicialização.

Verificado em relação a `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

O supervisor, o monitoramento e o logging usam seus padrões quando suas seções de configuração são omitidas.

### Factories e leituras novas de configuração {#factories-and-fresh-configuration-reads}

Uma factory assíncrona pode separar entradas de build de segredos de runtime:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` é a fase padrão. O construtor de release comum fornece `release`; ele não precisa ler o token do exemplo. A aplicação selecionada do exemplo ainda deve declarar um bootstrap, script ou referência exata de release. As entradas de build e os registros importados participam da [admissão de código-fonte](./releases.md).

Cada leitura avalia o arquivo real e todo o seu grafo de importação nativo em um processo novo e de curta duração. A alteração de uma importação transitiva entra em vigor no próximo recarregamento; não há cache ESM ou CommonJS retido de uma seleção anterior. TypeScript, `import.meta.url`, `createRequire`, o diretório de trabalho invocador e o ambiente atual preservam seus significados normais. Caminhos relativos de apps são subsequentemente ancorados ao diretório de configuração; um `cwd` absoluto explícito é mantido.

A factory retorna objetos declarativos simples, arrays e valores primitivos finitos. Valores `undefined` opcionais são preservados. Funções dentro do resultado, acessores, instâncias de classe, ciclos, symbols e valores bigint são recusados em vez de serem silenciosamente removidos ou convertidos. Coloque hooks executáveis de ciclo de vida em `defineSystem`, não no resultado do ecossistema. Uma factory não deve iniciar serviços nem depender da alteração de `process.env` do controlador: seu processo é encerrado após a leitura. A configuração continua sendo código executável confiável com acesso ao sistema de arquivos e à rede; esse isolamento controla a atualidade e o tempo de vida, não as permissões.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` tem como padrão 60 segundos e aceita um valor positivo de até dez minutos. Leituras de definição e de ecossistema usam o mesmo ciclo de vida filho: o chamador aguarda o resultado e o encerramento do processo, um prazo limite encerra o leitor e a desconexão do processo pai finaliza uma leitura assíncrona pendente. A saída é privada e limitada a 1 MiB; os dados retornados são limitados a 16 MiB. Falhas retêm um motivo e uma causa limitados com credenciais ocultadas. A saída de importação não contamina o JSON da CLI.

### Campos de nível superior — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Campo          | Tipo                                                       | Obrigatório | Padrão                               |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | porta `8080`, imagem `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓      | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 MB / 10 / true / 14 dias   |

`StackName` é `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Cada entrada em `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Campo           | Finalidade                                                                |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID único do app — usado por todos os comandos da CLI                      |
| `bootstrap`     | Caminho do bootstrap fonte ou compilado, relativo a `cwd` ou absoluto     |
| `script`        | Caminho para um `main.ts` clássico (apps legados de processo único)       |
| `enabled`       | `false` ignora durante `startAll`                                         |
| `critical`      | Falhar além de `maxRestarts` derruba o **daemon**                         |
| `dependsOn`     | Aguarda até que esses apps reportem estado saudável antes de iniciar este |
| `env`           | Variáveis de ambiente no nível do app mescladas sobre o ambiente do processo |
| `cwd`           | Base para caminhos relativos; definida automaticamente para o diretório da configuração |
| `restartPolicy` | Substituição por app de `supervision` do ecossistema                      |
| `startupTimeout`| Máximo de ms para o handshake de prontidão antes de ser tratado como falha |
| `watch`         | Monitoramento de arquivos em modo dev: string=diretório; configuração completa; ou `false` |

Uma entrada de ecossistema descreve uma aplicação. Declare a contagem de réplicas nas entradas individuais de processo de `defineSystem` com `processes[].instances`; uma entrada `script` clássica inicia um processo. Não há substituição de `instances` no nível da aplicação. Um multiplicador diferente de um em uma configuração existente é rejeitado antes de alterações no ciclo de vida, em vez de iniciar silenciosamente menos processos do que o solicitado. O redimensionamento de pool em tempo de execução usa `omnitron scale <app> <count> --process <pool>` e não reescreve a topologia declarada.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contém de 1 a 16 verificações com nomes únicos. `intervalMs` (1–300 segundos, padrão de 5 segundos) limita a reutilização de resultados; `timeoutMs` (100 ms–10 segundos, padrão de 3 segundos) limita cada verificação HTTP. Probes HTTP declaram `url`, `expectedStatus` de sucesso opcional e `expect` opcional com 1 a 16 campos escalares JSON exatos. Uma probe de heartbeat por aplicação clássica declara `file` relativo a `cwd` e `maxAgeMs` (1 segundo–24 horas). Combine várias verificações de domínio nesse relatório. Aplicações bootstrap reportam trabalho concluído por meio de `hooks.onHealthCheck`. Veja os [exemplos de prontidão e heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

O observador do sistema de arquivos compara segmentos de caminho inteiros: `['test']` exclui um diretório de teste; `['test/**']` não é um glob e não corresponde a nenhum segmento. Os padrões incluem `node_modules`, `dist`, `.git` e diretórios de teste. Alterações no código-fonte de bootstrap usam o grafo de importação do compilador, incluindo bibliotecas do workspace. Veja a [receita de desenvolvimento](./recipes.md) para ambos os modos de observação.

O watch é uma política de aplicação dentro de um owner compartilhado. Releases instaladas são excluídas tanto dos observadores quanto da compilação de código-fonte, mesmo quando outras aplicações usam o modo de desenvolvimento. Seu `releaseRoot` marca o limite de execução instalado; recibos de inicialização e verificações de integridade ainda autenticam seus arquivos. Não adicione `releaseRoot` a uma entrada de código-fonte para contornar a admissão de release.

`watch: false` suprime a recompilação e a reinicialização automáticas para uma entrada de código-fonte; uma reinicialização explícita ainda compila seus arquivos-fonte TypeScript atuais. Desativar o watch aguarda o descarte do observador e cancela reinicializações automáticas na fila. Ativá-lo reconcilia alterações feitas enquanto estava desativado, sem exigir outra edição.

Se uma aplicação for explicitamente redefinida enquanto uma reinicialização já estiver parando-a, a solicitação de reinicialização anterior será cancelada, incluindo uma redefinição idêntica. A aplicação permanece parada com sua definição atual; inspecione-a e inicie-a explicitamente. Desativar apenas o watch global permite que uma reinicialização já admitida seja concluída quando a definição da aplicação não tiver sido alterada.

Parar e retomar uma stack instalada retém sua release verificada independentemente dessa política de watch. Essas garantias exigem um execution owner atualizado; atualizar apenas o controlador não pode alterar o observador já carregado em um owner mais antigo.

### `IStackConfig` {#istackconfig}

Uma stack delimita um ambiente dentro de um projeto. A inicialização e a recuperação automática admitem stacks habilitadas de forma independente: a disponibilidade do Docker local não bloqueia a anexação remota nem stacks que usam infraestrutura externa. Falhas de provisionamento permanecem associadas à stack afetada, que tenta novamente com seu próprio backoff exponencial de um a quinze minutos. Stacks em execução e degradadas permanecem sob supervisão da aplicação; a recuperação não as reinicia por completo.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Campo             | Efeito                                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — host único; `remote` — host remoto único; `cluster` — múltiplos nós       |
| `infrastructureOwnership` | `stack` (padrão) detém o provisionamento/migrações; `controller` é uma alocação de nó gerada sem posse; `external` usa serviços existentes configurados explicitamente |
| `managedOrigin`   | Vínculo obrigatório de projeto/stack de origem para alocações `controller`; nunca inferido a partir do nome base de um projeto |
| `watch`           | Padrão `true` para apps de código-fonte gerenciados; desative explicitamente quando necessário |
| `nodes`           | Para `remote`/`cluster`: lista de participantes `IStackNode`                        |
| `infrastructure`  | Substituição por stack de `infrastructure` do ecossistema                           |
| `settings`        | Prefixo de contêiner, deslocamentos de porta, env, nível de log                     |
| `apps`            | `'all'` ou lista explícita — quais apps do ecossistema executam nesta stack         |
| `portRange`       | Aloca portas automaticamente para serviços da stack dentro desta faixa              |
| `serviceOverrides`| Substituição por serviço da infraestrutura declarada (apontar para host externo etc.) |

Modos sem posse aplicam-se apenas a alocações de aplicações locais. Eles mantêm configurações explícitas de conexão da aplicação, rejeitam declarações de infraestrutura no nível da stack e `serviceOverrides`, e ignoram padrões de infraestrutura do ecossistema que possam pertencer a outras stacks. A descoberta de requisitos não autoriza um nó a criar serviços substitutos nem a executar suas migrações. Veja [posse de infraestrutura](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Cada nó remoto executa seu próprio daemon do Omnitron (normalmente como
**slave**). O daemon master coordena a replicação de estado por meio do
serviço `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Os offsets de porta permitem executar as stacks `dev` e `staging` lado a lado
no mesmo host:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — política de reinício {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Estratégia      | Comportamento                                                                          |
| --------------- | -------------------------------------------------------------------------------------- |
| `one_for_one`   | Reinicia apenas a aplicação que falhou; as demais continuam em execução                |
| `one_for_all`   | Reinicia todas as aplicações quando uma falha (reinício atômico da stack)              |
| `rest_for_one`  | Reinicia a aplicação que falhou + todas as iniciadas depois dela (correção em cascata) |

Padrões: `one_for_one` / `5` reinícios / janela de `60 000` ms /
backoff exponencial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Campo                     | Efeito                                                                       |
| ------------------------- | ---------------------------------------------------------------------------- |
| `healthCheck.interval`    | Frequência de execução das sondas (*probes*) (padrão: 15 s)                  |
| `healthCheck.timeout`     | Prazo limite por sonda (padrão: 5 s)                                         |
| `metrics.interval`        | Cadência de amostragem (padrão: 5 s)                                         |
| `metrics.historyMaxAge`   | Duração do histórico persistente (`7d` por padrão); o Titan valida a duração |
| `metrics.retention`       | Configuração numérica legada; não controla o armazenamento persistente       |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` e `maxFiles` limitam os **arquivos** rotacionados em disco.
`databaseRetentionDays` limita a **tabela** — um armazenamento diferente com um
modo de falha diferente e que, até sua existência, não tinha limite algum: o
host de desenvolvimento chegou a 13 GB de `logs`. Duas semanas é tempo suficiente para
investigar um incidente do fim de semana e curto o bastante para que a tabela deixe
de ser o maior item no disco.

A retenção exclui linhas; ela não reduz o arquivo. O Postgres mantém as páginas
liberadas dentro da tabela e as reutiliza, portanto uma tabela que já foi grande
permanece grande em disco — o `doctor` relata isso separadamente como `db.bloated` e orienta
você a recuperar esse espaço com `VACUUM FULL` ou `pg_repack`. Uma tabela `logs` muito maior
do que sua contagem de linhas ativas significa que a retenção está funcionando e que o espaço simplesmente não está sendo devolvido.

O daemon **desativa** a retenção quando a chave está ausente na configuração que
ele recebe — um padrão errado escolhido dentro do coletor excluiria histórico
que ninguém pediu para excluir. Configurações carregadas da forma normal trazem o padrão
acima; uma montada manualmente não.

Substituições por aplicação ficam em `IAppDefinition.observability.logging`
(veja `defineSystem` abaixo).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Quando configurado, o Omnitron provisiona um contêiner de gateway OpenResty/Lua
por stack — proxy reverso, modo de manutenção (controlado pelo
Redis), limitação de taxa (*rate limiting*) e futuro captcha PoW.

## `defineSystem(definition)` — `bootstrap.ts` por aplicação {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Campos de nível superior — `IAppDefinition` {#top-level-fields--iappdefinition}

| Campo            | Tipo                                                                                                                                | Obrigatório |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                            |      ✓      |
| `version`        | `string`                                                                                                                            |      ✓      |
| `processes`      | `IProcessEntry[]` — deve conter ≥ 1                                                                                                 |      ✓      |
| `requires`       | `IAppRequirements` *(obsoleto; use `omnitronConfig.infrastructure` em `config/default.json`)*                                       |             |
| `auth`           | Gerenciador de autenticação no nível da aplicação / configuração de JWT                                                             |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — infraestrutura declarativa (banco de dados, redis, s3, serviços personalizados)                                |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — o coração de `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Cada entrada se torna exatamente um fork (ou um pool de N forks quando
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### Topologia — malha de serviços entre processos {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — o Omnitron descobre automaticamente metadados `@Service`
  deste processo e registra um proxy no contexto Netron privado da
  aplicação. Pools usam despacho com balanceamento de carga; singletons acompanham seu
  processo filho atual.
- `access: [...]` — lista de nomes de serviços Netron de que este processo
  precisa. O bootstrap injeta proxies na DI sob
  `createToken('topology:{ServiceName}')`.

Os nomes de serviço são resolvidos dentro de uma inicialização da aplicação. Nomes idênticos em outro
projeto ou stack são independentes; provedores duplicados dentro de uma mesma aplicação falham
na inicialização. Veja [isolamento de serviços da aplicação](./topology.md#application-service-isolation).

`access` declara proxies irmãos injetados. Os processos de uma aplicação compartilham
seu namespace privado de serviços. Isso não cria isolamento de sistema operacional nem autorização
por método entre esses irmãos.

#### Transportes {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Defina `transports.http.port` ou `.websocket.port` para expor o Netron
nesses protocolos a partir deste processo específico.

#### Escalonamento (modo pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

A estratégia `auto` usa o autoscaler `titan-pm` — o orquestrador
adiciona / remove workers com base nos alvos. `fixed` mantém a
contagem de `instances` declarada independentemente da carga.

#### Autenticação por processo {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` desabilita explicitamente; se omitido, herda a autenticação
da aplicação.

### `OmnitronAppConfig` — infraestrutura declarativa (`config/default.json` por aplicação) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Fica em `config/default.json` sob a chave `omnitron` (não em
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Campo             | Tipo                                                               |
| ----------------- | ------------------------------------------------------------------ |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`          |
| `redis`           | `boolean \| { prefix?, dedicated? }`                               |
| `s3`              | `boolean \| { bucket?, quota? }`                                   |
| `services`        | `{ discovery?, notifications?, quotes? }`                          |
| `infrastructure`  | `Record<string, IServiceRequirement>` — contêineres personalizados |

`services` ativa capacidades compartilhadas que o daemon conecta para você em vez
de infraestrutura que ele provisiona:

| Sinalizador | O que conecta |
| ----------- | ------------- |
| `discovery` | Registra a aplicação na descoberta de serviços |
| `notifications` | Conecta a aplicação ao banco Redis de notificações |
| `quotes` | Injeta `quotesRedis` — host, porta, senha e o **próprio índice de banco Redis da aplicação quotes** — para que esta aplicação possa ler dados de preços na origem em vez de consultar quotes via RPC |

`quotes` é o que vale a pena saber que existe: ele é entre aplicações por design, o
índice do banco de dados é alocado pelo daemon em vez de ser escrito por você, e
nada mais dá a uma aplicação uma conexão ao Redis de outra aplicação.

O Omnitron lê essas configurações, provisiona a infraestrutura ausente e
injeta variáveis de ambiente resolvidas (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) na aplicação na inicialização. A aplicação nunca codifica
endereços de infraestrutura diretamente no código.

→ Referência completa: [Infraestrutura](./infrastructure.md).

### Hooks de ciclo de vida {#lifecycle-hooks}

Os `hooks` no nível da aplicação e do processo têm o mesmo formato:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Os hooks no nível do processo sobrescrevem os do nível da aplicação. Use `beforeStart` para
verificações de sanidade de esquema, `afterStart` para aquecimento de cache e
`onHealthCheck` para expor verificações personalizadas à sonda de saúde. Retorne `checks`
nomeados com valores de `message` acionáveis: campos arbitrários como `details`
não fazem parte do contrato de saúde do processo. O daemon preserva os nomes e
mensagens das verificações tanto para a CLI quanto para o Console. Veja [prontidão de domínio](./diagnostics.md#domain-readiness).

### Rotas personalizadas {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

As rotas personalizadas ficam ao lado dos serviços expostos pelo Netron no
mesmo transporte HTTP.

## Configuração do daemon — `IDaemonConfig` (não é project-config) {#daemon-config--idaemonconfig-not-project-config}

A própria configuração do daemon — caminhos, portas, papel, cluster, segredos,
monitor de integridade — **não** fica em `omnitron.config.ts`. Os padrões
são integrados ao código (consulte [Daemon / padrões de configuração](./daemon.md#daemon-configuration)).
Persista a política de instância suportada em `~/.omnitron/config.json` (ou no
`OMNITRON_HOME` selecionado). Flags de CLI e variáveis de ambiente sobrescrevem apenas as configurações
que expõem explicitamente. Essas são configurações de inicialização, não mutações em tempo real.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Política de backup de banco de dados {#database-backup-policy}

Mescle este campo no `config.json` existente do daemon, preservando suas outras
configurações e permissões privadas de arquivo:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

O valor é um inteiro positivo em milissegundos, no máximo `86400000` (24 horas).
A omissão seleciona 30 minutos. O mesmo orçamento cobre cada dump e restauração
local ou em Docker do PostgreSQL, incluindo streams, compressão e publicação durável
de arquivo. Valores inválidos recusam a inicialização antes que o RPC de backup e os agendamentos fiquem
disponíveis. Transferências de objetos S3 e arquivos Tor não utilizam essa configuração.

Carregue uma política alterada por meio de uma reinicialização planejada ou de uma
[substituição de backend](./backend-handoff.md) revisada. Leia o
`databaseTimeoutMs` efetivo e a última execução agendada com
`omnitron backup schedules --json`. O prazo inclui o tempo gasto gravando um
arquivo em crescimento. Ao expirar, o diagnóstico relata a fase e os bytes do arquivo
processados. Para um dump gzip, essa contagem é em bytes comprimidos. O PostgreSQL relata
o progresso de transferência não comprimida separadamente. Confirme que o armazenamento tem espaço para
o arquivo inteiro ao aumentar o orçamento. SQL aplicado antes de uma restauração
expirar pode permanecer no banco de dados. Consulte [backup e restauração](./cli.md#backups).

#### Excluir bancos de dados locais dos dumps agendados {#scheduled-database-exclusions}

O código-fonte da versão 0.4.13 adiciona `backups.scheduledDatabaseExclusions` ao
`config.json` do daemon. Defina-o como uma lista de alvos exatos no formato
`project/stack/database`. Uma entrada que nomeia `project/stack` cobre todos os
bancos de dados PostgreSQL nessa stack neste host. Por exemplo, uma pessoa desenvolvedora pode
excluir um cache reproduzível e um ambiente temporário enquanto o agendamento horário
existente continua protegendo os demais bancos de dados.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Uma lista omitida ou vazia inclui todos os bancos de dados elegíveis. O daemon aplica
a política na inicialização às execuções agendadas `all`, `full` e de banco de dados único.
Backups do plano de controle, do estado do daemon e de outros recursos mantêm seu escopo normal.
Após uma reinicialização revisada ou substituição de backend, `omnitron backup schedules --json`
mostra as exclusões carregadas, os bancos de dados alcançáveis que elas cobrem e as exclusões
registradas por cada execução. O backup manual e a restauração continuam usando a origem do banco de dados
registrada. A rotação agendada mantém arquivos pertencentes a um banco de dados excluído. Ela
também preserva arquivos mais antigos quando sua origem registrada puder corresponder a uma exclusão.
Os outros bancos de dados mantêm sua rotação normal.

## DTOs de runtime (retornados por RPC) {#runtime-dtos-returned-by-rpc}

Essas estruturas aparecem na saída JSON de `omnitron status` e nos
dados da aplicação web.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Definidos em `src/config/types.ts` — consulte esse arquivo para as estruturas exatas
dos campos. A CLI e a aplicação web os consomem diretamente por meio do
`DaemonClient` tipado.

## Validação {#validation}

`defineSystem()` valida de forma síncrona no carregamento do módulo:

| Verificação                                   | Lança                                           |
| --------------------------------------------- | ----------------------------------------------- |
| `name` ausente ou não string                  | `DefineSystemError`                             |
| `processes` vazio                             | `DefineSystemError('At least one process must be defined')` |
| Processo sem `name`                           | `DefineSystemError('Every process must have a name')` |
| Processo sem `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nome de processo duplicado                    | `DefineSystemError('Duplicate process name X')` |
| Porta HTTP não é inteiro de 1–65535           | `DefineSystemError('Process X has invalid HTTP port N')` |
| Porta WebSocket não é inteiro de 1–65535      | `DefineSystemError('Process X has invalid WebSocket port N')` |

Configurações inválidas falham em `import('bootstrap.js')` — o daemon
expõe o erro e marca a aplicação como `errored`.

## Comportamento do carregador {#loader-behaviour}

`loader.ts` detecta automaticamente `omnitron.config.ts` a partir do CWD para cima
quando a CLI é executada. Ordem de resolução:

1. `--config <path>` explícito em `omnitron up`.
2. `omnitron.config.ts` no CWD.
3. `omnitron.config.ts` subindo pelos diretórios pai até a raiz do sistema de arquivos.

`cwd` em `IEcosystemAppEntry` é definido automaticamente para o diretório da
configuração que declarou a aplicação — caminhos relativos dentro da entrada da aplicação
são resolvidos em relação à raiz do projeto, não ao diretório de trabalho
do daemon. A substituição manual raramente é necessária.

## Estrutura recomendada {#recommended-layout}

:::filetree{title="meu-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — artefato compilado
  - `ingest/`
- `infra/`
  - `nginx/` — configurações de gateway (referenciadas por ecosystem.gateway)
- `package.json`
:::

## Antipadrões {#anti-patterns}

- **Colocar segredos em `omnitron.config.ts`.** O arquivo é
  commitado. Use `omnitron secret set` e leia via `process.env`
  dentro da aplicação.
- **Misturar `bootstrap` e `script` na mesma aplicação.** Escolha um:
  `bootstrap` para código novo, `script` apenas para aplicações clássicas
  legadas.
- **Fixar números de porta entre stacks.** Use `portOffsets` para que
  dev / staging possam coexistir em um único host.
- **`instances > 1` sem `topology.expose`.** Workers do pool
  ficam invisíveis para os irmãos sem `expose`. Adicione-o ou
  remova o pool.
- **`critical: true` em tudo.** Nesse caso, qualquer falha derruba o
  daemon. Reserve `critical` para a única aplicação cuja ausência
  realmente invalida a implantação.
- **Editar manualmente `config/default.json` para adicionar infraestrutura**
  em vez de usar `OmnitronAppConfig`. O esquema é
  validado — o caminho declarativo é o correto.

## Política de SSH interativo {#interactive-ssh-policy}

`daemon.terminal` aceita `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` e `disconnectTimeoutMs`. Consulte a [tabela de política de SSH e o exemplo](./terminal.md#session-lifetime-and-limits). Essa é uma política de inicialização aplicada pelo daemon, independente das configurações do navegador.


## Exportações de workspace de arquivos {#file-workspace-exports}

`files` em `~/.omnitron/config.json` configura o acesso a arquivos de administrador por nó; não é uma configuração de ecossistema de projeto. A omissão expõe o sistema de arquivos `/` dentro das permissões de SO do daemon. Defina `enabled: false` ou `roots: []` para desabilitar exportações. Um array `roots` explícito substitui o padrão por entradas `{ id, label, path, readOnly? }`. Consulte [Workspace de arquivos](./files.md#configure-access-per-node) para exemplos de configuração e limites.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que essas configurações orientam
- [Daemon](./daemon.md) — configuração própria e ciclo de vida
- [Orquestrador](./orchestrator.md) — no que `defineSystem` se transforma
  na inicialização
- [Infraestrutura](./infrastructure.md) — análise aprofundada de `OmnitronAppConfig`
- [CLI](./cli.md) — comandos que leem essa configuração
