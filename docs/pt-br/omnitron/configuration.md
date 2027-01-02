---
sidebar_position: 7
id: "pt-br/omnitron/configuration"
slug: "/pt-br/docs/omnitron/configuration"
title: "Configuração"
description: "Cada campo de omnitron.config.ts, defineEcosystem() e defineSystem()."
locale: "pt-br"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# Configuração {#configuration}

Um repositório é um [projeto com várias stacks](./projects.md). Use a configuração raiz para definições de aplicativos compartilhadas; configurações adicionais podem contribuir com stacks nomeadas sem criar projetos adicionais.

O Omnitron é orientado por dois arquivos:

| Arquivo | Finalidade | Importações |
| ------- | ---------- | ----------- |
| `omnitron.config.ts` (raiz do repositório) | **Ecosystem** — quais aplicativos existem, stacks, infraestrutura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (por aplicativo) | **System** — quais processos o aplicativo executa | `defineSystem({ ... })` |

O ecossistema exporta dados ou uma fábrica como `default`; o bootstrap exporta sua definição de sistema. O carregador do ecossistema verifica o diretório do projeto selecionado em busca de `omnitron.config.ts`, depois `.js` e depois `.mjs`. Um arquivo explícito pode ser selecionado com `loadEcosystemConfigFile`. O daemon lê o bootstrap de cada aplicativo na inicialização.

Verificado com base em `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

O supervisor, o monitoramento e o registro de logs usam seus valores padrão quando suas seções de configuração são omitidas.

### Fábricas e leituras atualizadas de configuração {#factories-and-fresh-configuration-reads}

Uma fábrica assíncrona pode separar entradas de build de segredos de tempo de execução:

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

`runtime` é a fase padrão. O construtor de release comum fornece `release`; ele não precisa ler o token do exemplo. O aplicativo selecionado no exemplo ainda deve declarar um bootstrap, script ou referência exata de release. As entradas de build e os registros importados participam da [admissão de código-fonte](./releases.md).

Cada leitura avalia o arquivo real e todo o seu grafo de importações nativo em um processo novo e de curta duração. A alteração de uma importação transitiva entra em vigor na próxima recarga; não há cache ESM ou CommonJS retido de uma seleção anterior. TypeScript, `import.meta.url`, `createRequire`, o diretório de trabalho invocador e o ambiente atual preservam seus significados normais. Os caminhos relativos de aplicativos são posteriormente ancorados ao diretório de configuração; um `cwd` absoluto explícito é mantido.

A fábrica retorna objetos declarativos simples, arrays e valores primitivos finitos. Valores `undefined` opcionais são preservados. Funções dentro do resultado, acessores, instâncias de classe, ciclos, símbolos e valores bigint são recusados em vez de serem removidos ou convertidos silenciosamente. Coloque hooks de ciclo de vida executáveis em `defineSystem`, não no resultado do ecossistema. Uma fábrica não deve iniciar serviços nem depender da alteração de `process.env` do controlador: seu processo é encerrado após a leitura. A configuração continua sendo código executável confiável com acesso ao sistema de arquivos e à rede; esse isolamento controla a atualização e o tempo de vida, não as permissões.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` tem o padrão de 60 segundos e aceita um valor positivo de até dez minutos. As leituras de definição e de ecossistema usam o mesmo ciclo de vida filho: o chamador aguarda o resultado e o encerramento do processo, um prazo limite encerra o leitor à força e a desconexão do processo pai finaliza uma leitura assíncrona pendente. A saída é privada e limitada a 1 MiB; os dados retornados são limitados a 16 MiB. As falhas retêm um motivo e uma causa limitados em tamanho e com credenciais ocultadas. A saída da importação não contamina o JSON da CLI.

### Campos de nível superior — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Campo | Tipo | Obrigatório | Padrão |
| ----- | ---- | :---------: | ------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | porta `8080`, imagem `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | | one_for_one / 5 / 60 000 ms / expo (opcional em `defineEcosystem`, preenchido em `IEcosystemConfig` resolvido) |
| `monitoring` | `{ healthCheck, metrics }` | | 15 s / 5 s (opcional em `defineEcosystem`, preenchido em `IEcosystemConfig` resolvido) |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | | info / 50 MB / 10 / true / 14 dias (opcional em `defineEcosystem`, preenchido em `IEcosystemConfig` resolvido) |

`StackName` é `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Cada entrada em `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Campo | Finalidade |
| ----- | ---------- |
| `name` | ID exclusivo do aplicativo — usado por todos os comandos da CLI |
| `bootstrap` | Caminho de bootstrap de código-fonte ou compilado, relativo a `cwd` ou absoluto |
| `script` | Caminho para um `main.ts` clássico (aplicativos legados de processo único) |
| `enabled` | `false` ignora durante `startAll` |
| `critical` | Falhar além de `maxRestarts` derruba o **daemon** |
| `dependsOn` | Aguarda até que esses aplicativos reportem integridade antes de iniciar este |
| `env` | Variáveis de ambiente no nível do aplicativo mescladas sobre o ambiente do processo |
| `cwd` | Base para caminhos relativos; definida automaticamente para o diretório da configuração |
| `restartPolicy` | Substituição por aplicativo de `supervision` do ecossistema (incluindo `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom` | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) importando um artefato de release verificado do produtor |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Ponto de entrada compilado, ponto de entrada de verificação somente de requisição e raiz de limite instalada para aplicativos baseados em release |
| `startupTimeout` | Máximo em ms para o handshake de prontidão antes de ser tratado como falha (padrões: `60_000` ms para filhos de bootstrap, `30_000` ms para aplicativos `script` clássicos) |
| `watch` | Monitoramento de arquivos em modo de desenvolvimento: string=diretório; configuração completa; ou `false` |
| `staticCheckoutFiles` | Ativos estáticos de navegador rastreados exatos relativos a cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) em aplicativos clássicos `watch: false` elegíveis para `omnitron sdk reattest` somente de checkout |

Uma entrada do ecossistema descreve um aplicativo. Declare as contagens de réplicas nas entradas individuais de processo de `defineSystem` com `processes[].instances`; uma entrada `script` clássica inicia um processo. Não há substituição de `instances` em nível de aplicativo. Um multiplicador diferente de um em uma configuração existente é rejeitado antes das alterações de ciclo de vida, em vez de iniciar silenciosamente menos processos do que o solicitado. O redimensionamento de pool em tempo de execução usa `omnitron scale <app> <count> --process <pool>` e não reescreve a topologia declarada.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contém de 1 a 16 verificações com nomes exclusivos. `intervalMs` (1–300 segundos, padrão de 5 segundos) limita a reutilização de resultados; `timeoutMs` (100 ms–10 segundos, padrão de 3 segundos) limita cada verificação HTTP. Sondas HTTP declaram `url`, `expectedStatus` de sucesso opcional e `expect` opcional com 1 a 16 campos escalares JSON exatos. Uma sonda de heartbeat por aplicativo clássico declara `file` relativo a `cwd` e `maxAgeMs` (1 segundo–24 horas). Combine várias verificações de domínio nesse relatório. Aplicativos de bootstrap reportam o trabalho concluído por meio de `hooks.onHealthCheck`. Consulte os [exemplos de prontidão e heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

O observador de sistema de arquivos compara segmentos inteiros de caminho: `['test']` exclui um diretório de teste; `['test/**']` não é um glob e não corresponde a nenhum segmento. Os padrões incluem `node_modules`, `dist`, `.git` e diretórios de teste. Alterações no código-fonte de bootstrap usam o grafo de importação do compilador, incluindo bibliotecas do workspace. Consulte a [receita de desenvolvimento](./recipes.md) para ambos os modos do observador.

O observador (`watch`) é uma política de aplicação dentro de um proprietário compartilhado. Releases instaladas são excluídas tanto dos observadores quanto da compilação de código-fonte, mesmo quando outras aplicações usam o modo de desenvolvimento. Seu `releaseRoot` marca o limite de execução instalado; recibos de inicialização e verificações de integridade continuam autenticando seus arquivos. Não adicione `releaseRoot` a uma entrada de código-fonte para contornar a admissão de release.

`watch: false` suprime a recompilação e a reinicialização automáticas para uma entrada de código-fonte; uma reinicialização explícita ainda compila seus arquivos-fonte TypeScript atuais. Desativar o observador aguarda o descarte do observador e cancela reinicializações automáticas na fila. Ativá-lo reconcilia as alterações feitas enquanto estava desativado, sem exigir outra edição.

Se uma aplicação for explicitamente redefinida enquanto uma reinicialização já a estiver parando, a solicitação de reinicialização anterior é cancelada, inclusive em caso de uma redefinição idêntica. A aplicação permanece parada com sua definição atual; inspecione-a e inicie-a explicitamente. Apenas desativar o observador global permite que uma reinicialização já admitida seja concluída quando a definição da aplicação não tiver sido alterada.

Parar e retomar uma stack instalada mantém sua release verificada independentemente dessa política de observação. Essas garantias exigem um proprietário de execução atualizado; atualizar apenas o controlador não altera o observador já carregado em um proprietário mais antigo.

### `IStackConfig` {#istackconfig}

Uma stack delimita um ambiente dentro de um projeto. A inicialização e a recuperação automática admitem stacks habilitadas de forma independente: a disponibilidade local do Docker não bloqueia a anexação remota nem stacks que usam infraestrutura externa. Falhas de provisionamento permanecem associadas à stack afetada, que tenta novamente com seu próprio backoff exponencial de um a quinze minutos. Stacks em execução e degradadas permanecem sob supervisão da aplicação; a recuperação não as reinicia por completo.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Campo             | Efeito                                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — host único; `remote` — host remoto único; `cluster` — múltiplos nós       |
| `infrastructureOwnership` | `stack` (padrão) detém a propriedade de provisionamento/migrações; `controller` é uma alocação de nó gerada sem propriedade; `external` usa serviços existentes configurados explicitamente |
| `managedOrigin`   | Vínculo obrigatório de projeto/stack de origem para alocações `controller`; nunca é inferido a partir do nome base de um projeto |
| `watch`           | Padrão `true` para apps gerenciados a partir do código-fonte; desative explicitamente quando necessário |
| `nodes`           | Para `remote`/`cluster`: lista de participantes `IStackNode`                          |
| `infrastructure`  | Sobrescrita por stack da `infrastructure` do ecossistema                           |
| `settings`        | Prefixo de contêiner, deslocamentos de porta, variáveis de ambiente, nível de log    |
| `apps`            | `'all'` ou lista explícita — quais apps do ecossistema executam nesta stack        |
| `portRange`       | Aloca portas automaticamente para serviços da stack dentro desta janela             |
| `serviceOverrides`| Sobrescrita por serviço da infraestrutura declarada (apontar para host externo, etc.) |
| `capacity`        | `StackCapacity` opcional (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opcional `monthlyCostPerHost`) usada por `omnitron topology capacity` e pela admissão de pausa em implantações contínuas |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Ponteiros locais do destinatário para instalação de release verificada (nunca fornecidos via RPC de handoff) |

Modos sem propriedade aplicam-se apenas a alocações locais de aplicações. Eles mantêm as configurações explícitas de conexão da aplicação, rejeitam declarações de infraestrutura no nível da stack e `serviceOverrides` e ignoram os padrões de infraestrutura do ecossistema que possam pertencer a outras stacks. A descoberta de requisitos não autoriza um nó a criar serviços substitutos nem a executar suas migrações. Consulte [propriedade de infraestrutura](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Cada nó remoto executa seu próprio daemon do Omnitron (normalmente como **slave**). O daemon master coordena a replicação de estado por meio do serviço `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Os deslocamentos de porta permitem que você execute stacks de `dev` e `staging` lado a lado no mesmo host:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — política de reinicialização {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Estratégia      | Comportamento                                                      |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Reinicia apenas o app que falhou; os demais continuam              |
| `one_for_all`   | Reinicia todos os apps quando um falha (reinicialização atômica da stack) |
| `rest_for_one`  | Reinicia o app que falhou + todos os apps iniciados após ele (correção em cascata) |

Padrões: `one_for_one` / `5` reinicializações / janela de `60 000` ms /
backoff exponencial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Campo                     | Efeito                                          |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Frequência com que as sondagens são executadas (padrão 15 s) |
| `healthCheck.timeout`     | Tempo limite por sondagem (padrão 5 s)          |
| `metrics.interval`        | Cadência de amostragem (padrão 5 s)             |
| `metrics.historyMaxAge`   | Duração do histórico persistente (`7d` por padrão); o Titan valida a duração. Em masters gerenciados com `storageRoots` virtuais, `ControllerMetricsStorage` protege as reservas do host e adapta a cadência de arquivamento ([observabilidade](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Configuração numérica legada; não controla o armazenamento persistente |
| `alertSink`               | Destino de entrega Netron opcional `{ app, service, method, host? }` para alertas do daemon |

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
modo de falha diferente e, até existir, a tabela não tinha limite algum: o
host de desenvolvimento chegou a 13 GB de `logs`. Duas semanas é tempo suficiente
para investigar um incidente do fim de semana e curto o bastante para que a tabela
deixe de ser o maior item no disco.

A retenção exclui linhas; ela não reduz o tamanho do arquivo. O Postgres mantém as
páginas liberadas dentro da tabela e as reutiliza, de modo que uma tabela que já foi
grande permanece grande em disco — o `doctor` relata isso separadamente como
`db.bloated` e orienta você a recuperar o espaço com `VACUUM FULL` ou `pg_repack`.
Uma tabela `logs` muito maior do que sua contagem de linhas ativas significa que a
retenção está funcionando e que o espaço simplesmente não está sendo devolvido.

O daemon **desativa** a retenção quando a chave está ausente na configuração que ele
recebe — um padrão incorreto escolhido dentro do coletor excluiria histórico que
ninguém pediu para excluir. Configurações carregadas da forma normal trazem o padrão
acima; uma montada manualmente, não.

As sobrescritas por app ficam em `IAppDefinition.observability.logging`
(consulte `defineSystem` abaixo).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Quando configurado, o Omnitron provisiona um contêiner de gateway OpenResty/Lua
por stack — proxy reverso, modo de manutenção (controlado pelo Redis),
limitação de taxa e futuro captcha PoW.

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
| `auth`           | Configuração de gerenciador de autenticação / JWT no nível da aplicação                                                             |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — infraestrutura declarativa (banco de dados, redis, s3, serviços personalizados)                                |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — o núcleo de `defineSystem` {#iprocessentry--the-heart-of-definesystem}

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
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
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

- `expose: true` — o Omnitron descobre automaticamente os metadados de `@Service`
  deste processo e registra um proxy no contexto Netron privado da
  aplicação. Pools usam despacho com balanceamento de carga; singletons seguem seu
  processo filho atual.
- `access: [...]` — lista de nomes de serviços Netron dos quais este processo
  precisa. O bootstrap injeta proxies na DI sob
  `createToken('topology:{ServiceName}')`.

Os nomes de serviço são resolvidos dentro de uma execução da aplicação. Nomes idênticos em outro
projeto ou stack são independentes; provedores duplicados dentro de uma mesma aplicação falham
na inicialização. Consulte [isolamento de serviços da aplicação](./topology.md#application-service-isolation).

`access` declara proxies irmãos injetados. Processos em uma mesma aplicação compartilham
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
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

A estratégia `auto` usa o autoscaler `titan-pm` — o orquestrador
adiciona ou remove workers com base nos alvos (com padrão
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` e `cooldownPeriod: 30_000` quando omitidos). `fixed` mantém
a contagem declarada de `instances` independentemente da carga.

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

| Campo             | Tipo                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` não é lido; cada aplicação recebe seu próprio banco de dados no contêiner PostgreSQL compartilhado da stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` não é lido; cada aplicação compartilha o contêiner Redis da stack com um índice de banco de dados atribuído) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — contêineres personalizados |

`services` ativa recursos compartilhados que o daemon conecta para você, em vez
de infraestrutura que ele provisiona:

| Flag | O que conecta |
| ---- | ------------- |
| `discovery` | Registra a aplicação na descoberta de serviços |
| `notifications` | Conecta a aplicação ao banco de dados Redis de notificações |
| `pricing` | Injeta `pricingRedis` — host, porta, senha e o **próprio índice de banco de dados Redis da aplicação de precificação** — para que esta aplicação possa ler dados de preço na fonte em vez de consultar via RPC |

Vale saber que `pricing` existe: ele é entre aplicações por design, o
índice do banco de dados é alocado pelo daemon em vez de ser definido por você, e
nada mais concede a uma aplicação uma conexão com o Redis de outra aplicação.

O Omnitron lê essas configurações, provisiona a infraestrutura ausente e
injeta as variáveis de ambiente resolvidas (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) na aplicação na inicialização. A aplicação nunca codifica
endereços de infraestrutura diretamente no código.

→ Referência completa: [Infraestrutura](./infrastructure.md).

### Hooks de ciclo de vida {#lifecycle-hooks}

Os `hooks` no nível da aplicação e no nível do processo têm a mesma estrutura:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Os hooks no nível do processo substituem os do nível da aplicação. Para entradas de módulo de classe (incluindo
exportações nomeadas), `afterCreate(app, RootModule)` recebe o
`ModuleConstructor` exato carregado e passado para `Application.create`, de modo que bindings locais do worker e
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
compartilhem a identidade de classe sem incompatibilidades de bundle duplo (ausente em fallbacks de fábrica ou
namespace; hooks `afterCreate(app)` existentes com argumento único permanecem
compatíveis). Use `beforeStart` para
verificações de sanidade de esquema, `prepare` (com `activation: 'after-ready'` em processos de instância
única, no lugar de `afterStart`) para condicionar a ativação à prontidão verificada do worker e da
sonda (quando qualquer processo declara `activation`, o padrão de `shutdown.timeout`
passa a ser `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` para aquecimento de cache e
`onHealthCheck` para expor verificações personalizadas à sonda de saúde. Retorne `checks`
nomeados com valores `message` acionáveis: campos arbitrários como `details`
não fazem parte do contrato de saúde do processo. O daemon preserva os nomes das verificações
e as mensagens tanto para a CLI quanto para a Console. Consulte [prontidão de domínio](./diagnostics.md#domain-readiness).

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

Rotas personalizadas ficam ao lado dos serviços expostos pelo Netron no
mesmo transporte HTTP.

## Configuração do daemon — `IDaemonConfig` (não `project-config`) {#daemon-config--idaemonconfig-not-project-config}

A configuração própria do daemon — caminhos, portas, função, cluster, segredos,
monitor de saúde — **não** fica em `omnitron.config.ts`. Os padrões
são embutidos no código (consulte [Daemon / padrões de configuração](./daemon.md#daemon-configuration)).
Persista a política de instância suportada em `~/.omnitron/config.json` (ou no
`OMNITRON_HOME` selecionado). Flags de CLI e variáveis de ambiente sobrescrevem apenas as configurações
que expõem explicitamente. Essas são configurações de inicialização, não mutações em tempo real.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Três configurações adicionais no nível da instância são armazenadas em `SavedDaemonConfig`
(`~/.omnitron/config.json`), e não diretamente em `IDaemonConfig`: `webapp?: boolean`
(se o servidor da Console deve ser iniciado automaticamente), `releaseStore?: ReleaseStoreConfig`
(armazenamento de artefatos compatível com S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
e `storageRoots?: StorageRootPolicy` (identidades de sistema de arquivos locais da instância salvas por
`omnitron storage roots`, inicialmente semeáveis via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` e `OMNITRON_STORAGE_SCRATCH_ROOT`, nunca mescladas
nas configurações do daemon visíveis por RPC e que também ativam
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) em
masters gerenciados quando configuradas em modo virtual).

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
A omissão seleciona 30 minutos. O mesmo orçamento cobre cada dump e restauração de
PostgreSQL local ou em Docker, incluindo fluxos, compressão e publicação durável de
arquivos. Valores inválidos recusam a inicialização antes que o RPC de backup e os agendamentos fiquem
disponíveis. Transferências de objetos S3 e arquivos Tor não utilizam essa configuração.

Carregue uma política alterada por meio de uma reinicialização planejada ou de uma
[substituição de backend](./backend-handoff.md) revisada. Leia o
`databaseTimeoutMs` efetivo e a última execução agendada com
`omnitron backup schedules --json`. O prazo inclui o tempo gasto gravando um
arquivo em crescimento. Ao expirar, o diagnóstico informa a fase e os bytes do arquivo
processados. Para um dump gzip, essa contagem corresponde aos bytes comprimidos. O PostgreSQL informa o
progresso da transferência não comprimida separadamente. Confirme que o armazenamento tem espaço para
todo o arquivo antes de aumentar o orçamento. SQL aplicado antes de uma restauração
expirar pode permanecer no banco de dados. Consulte [backup e restauração](./cli.md#backups).

#### Excluir bancos de dados locais de dumps agendados {#scheduled-database-exclusions}

A fonte 0.4.13 adiciona `backups.scheduledDatabaseExclusions` ao
`config.json` do daemon. Defina-a como uma lista de alvos exatos
`project/stack/database`. Uma entrada nomeando `project/stack` covers todos os
bancos de dados PostgreSQL nessa stack neste host. Por exemplo, um desenvolvedor pode
excluir um cache reproduzível e um ambiente de rascunho enquanto o agendamento horário
existente continua protegendo os demais bancos de dados.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Uma lista omitida ou vazia inclui todo banco de dados elegível. O daemon aplica
a política na inicialização às execuções agendadas `all`, `full` e de banco de dados único.
Backups de plano de controle, estado do daemon e outros recursos mantêm seu escopo normal.
Após uma reinicialização revisada ou substituição de backend, `omnitron backup schedules --json`
exibe as exclusões carregadas, os bancos de dados alcançáveis que elas cobrem e as exclusões
registradas por cada execução. O backup e a restauração manuais ainda usam a origem registrada do banco
de dados. A rotação agendada mantém arquivos pertencentes a um banco de dados excluído. Ela
também preserva arquivos mais antigos quando sua origem registrada puder corresponder a uma exclusão.
Outros bancos de dados mantêm sua rotação normal.

## DTOs de tempo de execução (retornados por RPC) {#runtime-dtos-returned-by-rpc}

Essas estruturas aparecem na saída JSON de `omnitron status` e nos
dados da webapp.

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
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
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
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Definidos em `src/config/types.ts` — consulte lá as estruturas exatas de
campos (`AggregatedHealthDto.apps[name]` também inclui o campo opcional `observedAt`). A CLI e a webapp os consomem diretamente por meio do
`DaemonClient` tipado.

## Validação {#validation}

`defineSystem()` valida de forma síncrona no carregamento do módulo usando `validateProcessTopology`
(também exportada de `@omnitron-dev/omnitron` e `@omnitron-dev/omnitron/config`):

| Verificação                                   | Lança                                           |
| --------------------------------------------- | ----------------------------------------------- |
| `name` ausente ou não string                  | `DefineSystemError`                             |
| `processes` vazio                             | `DefineSystemError('At least one process must be defined')` |
| Descritores de processo que não são objetos simples ou não são enumeráveis | `DefineSystemError` (`validateProcessTopology`) |
| Processo sem `name`                           | `DefineSystemError('Every process must have a name')` |
| Processo sem `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nome de processo duplicado                    | `DefineSystemError('Duplicate process name X')` |
| Porta HTTP não é inteiro entre 1 e 65535      | `DefineSystemError('Process X has invalid HTTP port N')` |
| Porta WebSocket não é inteiro entre 1 e 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Porta HTTP/WS fixa com `instances > 1` ou endereços de bind sobrepostos (`0.0.0.0`, `[::]`, IPv6 canonizado) | `DefineSystemError` (`validateProcessTopology`) |
| Limites de escalonamento automático inválidos (devem satisfazer `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` com `instances > 1`, sem `hooks.prepare` ou combinado com `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` em um processo sem porta HTTP/WS ou com política não serializável | `DefineSystemError` (`validateRateLimits`) |

Configurações inválidas falham em `import('bootstrap.js')` — o daemon
expõe o erro e marca a aplicação como `errored`.

## Comportamento do loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` em `loader.ts` verifica `omnitron.config.ts`,
`omnitron.config.js` e `omnitron.config.mjs` **diretamente dentro de `cwd`** — ele
não percorre diretórios pai. Ao executar `omnitron up`, a resolução verifica:

1. `--config <path>` explícito.
2. `--project <name>` explícito no registro de projetos.
3. Projeto registrado correspondente a `cwd` (`omnitron.config.ts` diretamente em `cwd`).
4. Primeiro projeto registrado e, em seguida, `loadEcosystemConfig(cwd)`.

Stacks definidas pelo usuário e salvas em `omnitron.stacks.json` no diretório do projeto são
mescladas abaixo das declarações de `omnitron.config.ts` (`config.stacks` tem
precedência em colisões de nomes). `@omnitron-dev/omnitron/config` também exporta
`createOmnitronConfigSchema(z)` (validador Zod para o bloco `omnitron` em
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` e `DAEMON_SERVICE_ID`.

`cwd` em `IEcosystemAppEntry` é preenchido automaticamente com o diretório da
configuração que declarou a aplicação — caminhos relativos dentro da entrada da
aplicação são resolvidos em relação à raiz do projeto, e não ao diretório de
trabalho do daemon. Raramente é necessário sobrescrevê-lo manualmente.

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
- **Misturar `bootstrap` e `script` na mesma aplicação.** Escolha apenas um:
  `bootstrap` para código novo e `script` apenas para aplicações clássicas
  legadas.
- **Fixar números de porta diretamente no código entre stacks.** Use `portOffsets` para que
  dev e staging possam coexistir no mesmo host.
- **`instances > 1` sem `topology.expose`.** Os workers do pool
  ficam invisíveis para processos irmãos sem `expose`. Adicione a opção ou
  remova o pool.
- **`critical: true` em todo lugar.** Assim, qualquer loop de reinicialização esgotado marca a
  aplicação como `crashed` e escala para seu supervisor (encerrando os filhos irmãos sob
  `one_for_all` / `rest_for_one`, sem derrubar o daemon nem aplicações não
  relacionadas). Reserve `critical` para processos ou aplicações cuja ausência realmente
  invalida a stack.
- **Editar manualmente `config/default.json` para adicionar infraestrutura**
  em vez de usar `OmnitronAppConfig`. O schema é
  validado — a abordagem declarativa é o caminho certo.

## Política de SSH interativo {#interactive-ssh-policy}

`IDaemonConfig.terminal` aceita `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` e `disconnectTimeoutMs` ao construir ou iniciar um daemon programaticamente (`DaemonStartOptions`). Ele não é lido de `omnitron.config.ts`. Consulte a [tabela de política de SSH e valores padrão](./terminal.md#session-lifetime-and-limits).


## Exportações do workspace de arquivos {#file-workspace-exports}

`files` em `~/.omnitron/config.json` configura o acesso a arquivos de administrador por nó; não é uma configuração do ecossistema do projeto. A omissão expõe o sistema de arquivos `/` dentro das permissões do sistema operacional do daemon. Defina `enabled: false` ou `roots: []` para desabilitar as exportações. Um array `roots` explícito substitui o padrão por entradas `{ id, label, path, readOnly?, protectedPaths? }` (até 128 caminhos protegidos relativos à raiz por raiz). Consulte [Workspace de arquivos](./files.md#configure-access-per-node) para exemplos de configuração e limites.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que essas configurações controlam
- [Daemon](./daemon.md) — configuração própria e ciclo de vida
- [Orquestrador](./orchestrator.md) — no que `defineSystem` se torna
  na inicialização
- [Infraestrutura](./infrastructure.md) — análise aprofundada de `OmnitronAppConfig`
- [CLI](./cli.md) — comandos que leem esta configuração
