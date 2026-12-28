---
sidebar_position: 7
id: "pt-br/omnitron/configuration"
slug: "/pt-br/docs/omnitron/configuration"
title: "Configuração"
description: "Todos os campos de omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "pt-br"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# Configuração {#configuration}

Um repositório é um [projeto com várias stacks](./projects.md). Use a configuração
raiz para definições compartilhadas de aplicações; configurações adicionais podem
contribuir com stacks nomeadas sem criar projetos adicionais.

O Omnitron é controlado por dois arquivos:

| Arquivo | Finalidade | Importa |
| ------- | ---------- | ------- |
| `omnitron.config.ts` (raiz do repo) | **Ecosystem** — quais apps existem, stacks, infraestrutura | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (por app) | **System** — quais processos o app executa | `defineSystem({ ... })` |

O ecosystem exporta dados ou uma factory como `default`; o bootstrap exporta sua
definição de sistema. O carregador do ecosystem verifica o diretório do projeto
selecionado procurando `omnitron.config.ts`, depois `.js` e depois `.mjs`. Um arquivo
explícito pode ser selecionado com `loadEcosystemConfigFile`. O daemon lê o bootstrap
de cada app na inicialização.

Verificado em relação a `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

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

O supervisor, o monitoramento e os logs usam seus valores padrão quando suas seções de configuração são omitidas.

### Factories e leituras limpas de configuração {#factories-and-fresh-configuration-reads}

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

`runtime` é a fase padrão. O construtor comum de releases fornece `release`;
ele não precisa ler o token do exemplo. A aplicação selecionada no exemplo
ainda deve declarar um bootstrap, script ou referência exata de release. Entradas
de build e registros importados participam da [admissão de código-fonte](./releases.md).

Cada leitura avalia o arquivo real e seu grafo completo de imports nativos em um
processo novo e de curta duração. Alterar um import transitivo entra em vigor na
próxima recarga; não há cache retido de ESM ou CommonJS de uma seleção anterior.
TypeScript, `import.meta.url`, `createRequire`, o diretório de trabalho invocador
e o ambiente atual preservam seus significados normais. Caminhos relativos de app
são posteriormente ancorados ao diretório de configuração; um `cwd` absoluto explícito
é mantido.

A factory retorna objetos declarativos simples, arrays e valores primitivos finitos.
Valores `undefined` opcionais são preservados. Funções dentro do resultado, accessors,
instâncias de classe, ciclos, symbols e valores bigint são recusados em vez de serem
silenciosamente removidos ou convertidos. Coloque hooks de ciclo de vida executáveis em
`defineSystem`, não no resultado do ecosystem. Uma factory não deve iniciar serviços
nem depender da alteração de `process.env` do controlador: seu processo é encerrado
após a leitura. A configuração continua sendo código executável confiável com acesso
ao sistema de arquivos e à rede; esse isolamento controla atualização e tempo de vida,
não permissões.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` tem padrão de 60 segundos e aceita um valor positivo
de até dez minutos. Leituras de definição e de ecosystem usam o mesmo ciclo de vida
filho: o chamador aguarda o resultado e o encerramento do processo, um prazo limite
encerra o leitor, e a desconexão do pai finaliza uma leitura assíncrona pendente. A
saída é privada e limitada a 1 MiB; os dados retornados são limitados a 16 MiB. Falhas
retêm um motivo e uma causa limitados e com credenciais ocultadas. A saída da importação
não contamina o JSON da CLI.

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
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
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
| `dependsOn`     | Aguarda esses apps reportarem estado saudável antes de iniciar este       |
| `env`           | Variáveis de ambiente do app mescladas sobre o env do processo            |
| `cwd`           | Base para caminhos relativos; preenchido automaticamente com o diretório da config |
| `restartPolicy` | Substituição por app de `supervision` do ecosystem (incluindo `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | Importa um artefato de release verificado de outro projeto/stack produtor registrado |
| `startupTimeout`| Máximo em ms para o handshake de prontidão antes de ser tratado como falha |
| `watch`         | Monitoramento de arquivos em modo dev: string=diretório; config completa; ou `false` |

Uma entrada de ecosystem descreve uma aplicação. Declare contagens de réplicas nas
entradas individuais de processo em `defineSystem` com `processes[].instances`; uma
entrada clássica `script` inicia um processo. Não há substituição de `instances` em
nível de aplicação. Um multiplicador diferente de um em uma configuração existente é
rejeitado antes de alterações no ciclo de vida em vez de iniciar silenciosamente menos
processos do que o solicitado. O redimensionamento de pool em runtime usa
`omnitron scale <app> <count> --process <pool>` e não reescreve a topologia declarada.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contém de 1 a 16 verificações com nomes únicos. `intervalMs` (1–300 segundos,
padrão de 5 segundos) limita o reuso de resultados; `timeoutMs` (100 ms–10 segundos,
padrão de 3 segundos) limita cada verificação HTTP. Probes HTTP declaram `url`,
`expectedStatus` de sucesso opcional e `expect` opcional com 1–16 campos escalares JSON
exatos. Uma probe de heartbeat por aplicação clássica declara `file` relativo a `cwd`
e `maxAgeMs` (1 segundo–24 horas). Combine múltiplas verificações de domínio nesse
relatório. Aplicações bootstrap reportam trabalho concluído por meio de
`hooks.onHealthCheck`. Veja [exemplos de prontidão e heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

O observador do sistema de arquivos compara segmentos inteiros de caminho: `['test']`
exclui um diretório de teste; `['test/**']` não é um glob e não corresponde a nenhum
segmento. Os padrões incluem `node_modules`, `dist`, `.git` e diretórios de teste.
Alterações no código-fonte de bootstrap usam o grafo de imports do compilador, incluindo
bibliotecas do workspace. Veja a [receita de desenvolvimento](./recipes.md) para ambos os
modos do observador.

Watch é uma política da aplicação dentro de um proprietário compartilhado. Releases
instaladas são excluídas tanto dos observadores quanto da compilação de código-fonte,
mesmo quando outras aplicações usam o modo de desenvolvimento. Seu `releaseRoot` marca o
limite de execução instalado; recibos de lançamento e verificações de integridade ainda
autenticam seus arquivos. Não adicione `releaseRoot` a uma entrada de código-fonte para
contornar a admissão de release.

`watch: false` suprime a recompilação e o reinício automáticos para uma entrada de
código-fonte; um reinício explícito ainda compila seus fontes TypeScript atuais.
Desabilitar o watch aguarda o descarte do observador e cancela reinícios automáticos
enfileirados. Habilitá-lo reconcilia alterações feitas enquanto estava desabilitado, sem
exigir outra edição.

Se uma aplicação for explicitamente redefinida enquanto um reinício já estiver parando-a,
a solicitação de reinício anterior é cancelada, incluindo uma redefinição idêntica.
A aplicação permanece parada com sua definição atual; inspecione-a e inicie-a
explicitamente. Desabilitar o watch global sozinho permite que um reinício já admitido
termine quando a definição da aplicação estiver inalterada.

Parar e retomar uma stack instalada retém sua release verificada independentemente dessa
política de watch. Essas garantias exigem um proprietário de execução atualizado; atualizar
apenas o controlador não pode alterar o observador já carregado em um proprietário mais antigo.

### `IStackConfig` {#istackconfig}

Uma stack delimita um ambiente dentro de um projeto. A inicialização e a recuperação
automática admitem stacks habilitadas de forma independente: a disponibilidade local do
Docker não bloqueia a anexação remota nem stacks que usam infraestrutura externa. Falhas
de provisionamento permanecem vinculadas à stack afetada, que tenta novamente com seu
próprio backoff exponencial de um a quinze minutos. Stacks em execução e degradadas
permanecem sob supervisão da aplicação; a recuperação não as reinicia por completo.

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
  release?:           StackReleaseRequirements;
}
```

| Campo             | Efeito                                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — host único; `remote` — host remoto único; `cluster` — multinó             |
| `infrastructureOwnership` | `stack` (padrão) detém o provisionamento/migrações; `controller` é uma alocação de nó gerada sem propriedade; `external` usa serviços existentes explicitamente configurados |
| `managedOrigin`   | Vinculação obrigatória de projeto/stack de origem para alocações `controller`; nunca inferida a partir do nome base de um projeto |
| `watch`           | Padrão `true` para apps de código-fonte gerenciados; desabilite explicitamente quando necessário |
| `nodes`           | Para `remote`/`cluster`: lista de participantes `IStackNode`                        |
| `infrastructure`  | Substituição por stack de `infrastructure` do ecosystem                             |
| `settings`        | Prefixo de contêiner, deslocamentos de porta, env, nível de log                     |
| `apps`            | `'all'` ou lista explícita — quais apps do ecosystem executam nesta stack           |
| `portRange`       | Aloca portas automaticamente para serviços da stack dentro desta janela             |
| `serviceOverrides`| Substituição por serviço da infraestrutura declarada (apontar para host externo, etc.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote` |
| `installedHandoff`| Ponteiros locais ao destinatário de instalação de release verificada (nunca fornecidos via RPC de handoff) |

Modos sem propriedade aplicam-se apenas a alocações locais de aplicação. Eles mantêm
configurações explícitas de conexão da aplicação, rejeitam declarações de infraestrutura
em nível de stack e `serviceOverrides`, e ignoram padrões de infraestrutura do ecosystem
que possam pertencer a outras stacks. A descoberta de requisitos não autoriza um nó a
criar serviços substitutos nem a executar suas migrações. Veja [propriedade de infraestrutura](./infrastructure.md#infrastructure-ownership).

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

Cada nó remoto executa seu próprio daemon omnitron (normalmente como
**slave**). O daemon master coordena a replicação de estado por meio
do serviço `OmnitronSync`.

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

Os deslocamentos de porta permitem executar as stacks `dev` e `staging`
lado a lado no mesmo host:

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

| Estratégia      | Comportamento                                                                          |
| --------------- | -------------------------------------------------------------------------------------- |
| `one_for_one`   | Reinicia apenas o app que travou; os outros continuam                                  |
| `one_for_all`   | Reinicia todos os apps quando um trava (reinicialização atômica da stack)              |
| `rest_for_one`  | Reinicia o app que travou + todos os apps iniciados depois dele (correção em cascata)  |

Padrões: `one_for_one` / `5` reinicializações / janela de `60 000` ms /
backoff exponencial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Campo                     | Efeito                                                                  |
| ------------------------- | ----------------------------------------------------------------------- |
| `healthCheck.interval`    | Frequência de execução das sondagens (padrão 15 s)                      |
| `healthCheck.timeout`     | Prazo limite por sondagem (padrão 5 s)                                  |
| `metrics.interval`        | Cadência de amostragem (padrão 5 s)                                     |
| `metrics.historyMaxAge`   | Duração do histórico persistente (`7d` por padrão); o Titan valida a duração |
| `metrics.retention`       | Configuração numérica legada; não controla o armazenamento persistente  |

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
para investigar um incidente do fim de semana e curto o bastante para que a
tabela deixe de ser a maior coisa no disco.

A retenção exclui linhas; ela não reduz o tamanho do arquivo. O Postgres mantém
as páginas liberadas dentro da tabela e as reutiliza, portanto uma tabela que
já foi grande permanece grande em disco — o `doctor` reporta isso separadamente
como `db.bloated` e orienta você a recuperar o espaço com `VACUUM FULL` ou
`pg_repack`. Uma tabela `logs` muito maior do que sua contagem de linhas ativas
significa que a retenção está funcionando e o espaço simplesmente não está sendo
devolvido.

O daemon desativa (**off**) a retenção quando a chave está ausente na
configuração que recebe — um padrão errado escolhido dentro do coletor excluiria
um histórico que ninguém pediu para excluir. Configurações carregadas da forma
normal trazem o padrão acima; uma montada manualmente não traz.

Substituições por app ficam em `IAppDefinition.observability.logging`
(veja `defineSystem` abaixo).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Quando configurado, o Omnitron provisiona um contêiner gateway OpenResty/Lua
por stack — proxy reverso, modo de manutenção (controlado a partir do Redis),
limitação de taxa e futuro captcha PoW.

## `defineSystem(definition)` — `bootstrap.ts` por app {#definesystemdefinition--per-app-bootstrapts}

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
| `auth`           | Gerenciador de autenticação em nível de app / configuração de JWT                                                                   |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — infraestrutura declarativa (database, redis, s3, serviços personalizados)                                      |             |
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
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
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

- `expose: true` — o Omnitron descobre automaticamente os metadados `@Service`
  deste processo e registra um proxy no contexto Netron privado da aplicação.
  Pools usam despacho com balanceamento de carga; singletons acompanham seu
  processo filho atual.
- `access: [...]` — lista de nomes de serviços Netron de que este processo
  precisa. O bootstrap injeta proxies na DI sob
  `createToken('topology:{ServiceName}')`.

Os nomes de serviços são resolvidos dentro de uma única execução de aplicação.
Nomes idênticos em outro projeto ou stack são independentes; provedores
duplicados dentro de uma mesma aplicação falham na inicialização. Veja
[isolamento de serviços da aplicação](./topology.md#application-service-isolation).

`access` declara proxies irmãos injetados. Processos em uma aplicação
compartilham seu namespace privado de serviços. Isso não cria isolamento de
sistema operacional nem autorização por método entre esses irmãos.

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
contagem declarada de `instances` independentemente da carga.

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

`auth: false` desativa explicitamente; quando omitido, herda a autenticação
do app.

### `OmnitronAppConfig` — infraestrutura declarativa (`config/default.json` por app) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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

| Campo             | Tipo                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` não é lido; cada app recebe seu próprio banco de dados no contêiner PostgreSQL compartilhado da stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` não é lido; cada app compartilha o contêiner Redis da stack com um índice de BD atribuído)          |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                                      |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                            |
| `infrastructure`  | `Record<string, IServiceRequirement>` — contêineres personalizados                                                                                    |

`services` ativa recursos compartilhados que o daemon conecta para você, em vez
de infraestrutura que ele provisiona:

| Flag | O que conecta |
| ---- | ------------- |
| `discovery` | Registra o app na descoberta de serviços |
| `notifications` | Conecta o app ao banco de dados Redis de notificações |
| `pricing` | Injeta `pricingRedis` — host, porta, senha e o **próprio índice de banco de dados Redis do app de precificação** — para que este app possa ler os dados de preço na fonte em vez de solicitar via RPC |

Vale saber que `pricing` existe: ele é entre apps por design, o índice do banco
de dados é alocado pelo daemon em vez de ser escrito por você, e nada mais
concede a um app uma conexão ao Redis de outro app.

O Omnitron lê essas configurações, provisiona a infraestrutura ausente e
injeta variáveis de ambiente resolvidas (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) no app na inicialização. O app nunca fixa endereços de
infraestrutura no código.

→ Referência completa: [Infraestrutura](./infrastructure.md).

### Hooks de ciclo de vida {#lifecycle-hooks}

Os `hooks` em nível de app e de processo têm o mesmo formato:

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

Hooks em nível de processo substituem os de nível de app. Use `beforeStart`
para verificações de sanidade de esquema, `afterStart` para aquecimento de
cache e `onHealthCheck` para expor verificações personalizadas à sondagem de
saúde. Retorne `checks` nomeados com valores de `message` acionáveis: campos
arbitrários como `details` não fazem parte do contrato de saúde do processo. O
daemon preserva os nomes das verificações e as mensagens tanto para a CLI quanto
para o Console. Veja [prontidão de domínio](./diagnostics.md#domain-readiness).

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

## Configuração do daemon — `IDaemonConfig` (não é configuração de projeto) {#daemon-config--idaemonconfig-not-project-config}

A configuração própria do daemon — caminhos, portas, função, cluster, segredos,
monitoramento de saúde — **não** fica em `omnitron.config.ts`. Os padrões
vêm embutidos (consulte [Daemon / padrões de configuração](./daemon.md#daemon-configuration)).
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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### Política de backup de banco de dados {#database-backup-policy}

Mescle este campo no `config.json` existente do daemon, preservando suas demais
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
PostgreSQL local ou Docker, incluindo streams, compactação e publicação durável
de arquivos. Valores inválidos recusam a inicialização antes que o RPC de backup e os agendamentos fiquem
disponíveis. Transferências de objetos S3 e arquivos Tor não utilizam essa configuração.

Carregue uma política alterada por meio de uma reinicialização planejada ou de uma
[substituição de backend](./backend-handoff.md) revisada. Leia o
`databaseTimeoutMs` efetivo e a última execução agendada com
`omnitron backup schedules --json`. O prazo inclui o tempo gasto gravando um
arquivo em crescimento. Ao expirar, o diagnóstico informa a fase e os bytes de arquivo
processados. Para um dump gzip, essa contagem representa os bytes compactados. O PostgreSQL informa
o progresso de transferência descompactado separadamente. Confirme se o armazenamento tem espaço para
o arquivo inteiro ao aumentar o orçamento. O SQL aplicado antes que uma restauração
expire pode permanecer no banco de dados. Consulte [backup e restauração](./cli.md#backups).

#### Excluir bancos de dados locais de dumps agendados {#scheduled-database-exclusions}

A versão 0.4.13 adiciona `backups.scheduledDatabaseExclusions` ao `config.json` do
daemon. Defina-o como uma lista de alvos exatos
`project/stack/database`. Uma entrada nomeando `project/stack` cobre todos os
bancos de dados PostgreSQL dessa stack neste host. Por exemplo, um desenvolvedor pode
excluir um cache reproduzível e um ambiente temporário enquanto o agendamento por hora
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
registradas por cada execução. O backup e a restauração manuais ainda usam a origem registrada
do banco de dados. A rotação agendada mantém os arquivos pertencentes a um banco de dados excluído. Ela
também preserva arquivos mais antigos quando sua origem registrada pode corresponder a uma exclusão.
Outros bancos de dados mantêm sua rotação normal.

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

Definidos em `src/config/types.ts` — consulte esse arquivo para as estruturas
exatas de campos. A CLI e a aplicação web os consomem diretamente por meio do
`DaemonClient` tipado.

## Validação {#validation}

`defineSystem()` valida de forma síncrona no carregamento do módulo:

| Verificação                                   | Lança                                           |
| --------------------------------------------- | ----------------------------------------------- |
| `name` ausente ou não é string                | `DefineSystemError`                             |
| `processes` vazio                             | `DefineSystemError('At least one process must be defined')` |
| Processo sem `name`                           | `DefineSystemError('Every process must have a name')` |
| Processo sem `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nome de processo duplicado                    | `DefineSystemError('Duplicate process name X')` |
| Porta HTTP não é inteiro de 1–65535           | `DefineSystemError('Process X has invalid HTTP port N')` |
| Porta WebSocket não é inteiro de 1–65535      | `DefineSystemError('Process X has invalid WebSocket port N')` |

Configurações inválidas falham em `import('bootstrap.js')` — o daemon
expõe o erro e marca o app como `errored`.

## Comportamento do loader {#loader-behaviour}

`loader.ts` detecta automaticamente `omnitron.config.ts` a partir do CWD para cima
quando a CLI é executada. Ordem de resolução:

1. `--config <path>` explícito em `omnitron up`.
2. `omnitron.config.ts` no CWD.
3. `omnitron.config.ts` subindo os diretórios pais até a raiz do sistema de arquivos.

`cwd` em `IEcosystemAppEntry` é preenchido automaticamente com o diretório da
configuração que declarou o app — caminhos relativos dentro da entrada do app
são resolvidos em relação à raiz do projeto, não ao diretório de trabalho do
daemon. A substituição manual raramente é necessária.

## Estrutura recomendada {#recommended-layout}

:::filetree{title="my-monorepo/"}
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
  dentro do app.
- **Misturar `bootstrap` e `script` no mesmo app.** Escolha um:
  `bootstrap` para código novo, `script` apenas para apps clássicos
  legados.
- **Fixar números de porta entre stacks.** Use `portOffsets` para que
  dev / staging possam coexistir em um mesmo host.
- **`instances > 1` sem `topology.expose`.** Workers do pool
  ficam invisíveis para irmãos sem `expose`. Adicione-o ou
  remova o pool.
- **`critical: true` em todo lugar.** Assim qualquer falha derruba o
  daemon. Reserve `critical` para o único app cuja ausência
  realmente invalida a implantação.
- **Editar `config/default.json` manualmente para adicionar infraestrutura**
  em vez de usar `OmnitronAppConfig`. O esquema é
  validado — a abordagem declarativa é o caminho certo.

## Política de SSH interativo {#interactive-ssh-policy}

`IDaemonConfig.terminal` aceita `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` e `disconnectTimeoutMs` ao construir ou iniciar um daemon programaticamente (`DaemonStartOptions`). Ela não é lida de `omnitron.config.ts`. Consulte a [tabela de política SSH e padrões](./terminal.md#session-lifetime-and-limits).


## Exportações do workspace de arquivos {#file-workspace-exports}

`files` em `~/.omnitron/config.json` configura o acesso de administrador a arquivos por nó; não é uma configuração de ecossistema do projeto. A omissão expõe o sistema de arquivos `/` dentro das permissões de SO do daemon. Defina `enabled: false` ou `roots: []` para desabilitar as exportações. Um array `roots` explícito substitui o padrão por entradas `{ id, label, path, readOnly? }`. Consulte [Workspace de arquivos](./files.md#configure-access-per-node) para exemplos de configuração e limites.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — o que essas configurações controlam
- [Daemon](./daemon.md) — configuração própria e ciclo de vida
- [Orquestrador](./orchestrator.md) — no que `defineSystem` se transforma
  na inicialização
- [Infraestrutura](./infrastructure.md) — análise aprofundada de `OmnitronAppConfig`
- [CLI](./cli.md) — comandos que leem essa configuração
