---
sidebar_position: 1
id: "pt-br/omnitron/overview"
slug: "/pt-br/docs/omnitron/overview"
title: "Visão geral de operações"
description: "Use o supervisor para executar projetos, gerenciar nós, automatizar tarefas e recuperar aplicações na infraestrutura que você controla."
locale: "pt-br"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Operando com o Omnitron {#operating-with-omnitron}

O supervisor do Omnitron gerencia projetos, processos, releases e infraestrutura em máquinas que você controla. A CLI, o Console e as integrações de agentes usam o mesmo plano de controle. Uma aplicação Titan também pode ser executada diretamente no Node.js. [Responsabilidades do runtime e do supervisor](../foundations/titan-vs-omnitron.md)

No modo residente, backend, owner e guardian têm funções separadas. A
[arquitetura ilustrada](./architecture.md) acompanha um comando através deles,
explica os campos de execução do Console e mostra como os nós formam uma frota privada.
O [guia de propriedade](../foundations/privacy.md) descreve os limites dos dados.

O [registro permite leituras públicas](../getting-started/package-registry.md#access). Para uma instalação global, passe o registro explicitamente.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Se você já tem um controlador em execução, comece com [verificações de status
somente leitura](./cli.md#check-a-running-node). Em uma nova instalação, revise
a configuração antes de executar `omnitron up`. Iniciar o daemon também pode
lançar as stacks configuradas.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Quando o [console web](./console.md) estiver em execução, use `omnitron webapp open`
para abri-lo. Para acompanhar novas entradas de log, adicione `--follow` ao comando de logs.

## O que você recebe {#what-you-get}

| Camada | Responsabilidade |
| ------ | ---------------- |
| **CLI** | Um único ponto de entrada `omnitron` para aplicações, stacks, implantações, infraestrutura, diagnósticos e atualizações de backend. |
| **Daemon** | Plano de controle Netron tipado com estado local durável. O modo acoplado controla as aplicações diretamente; o modo residente as mantém em um owner independente. |
| **Orquestrador** | Pipeline de inicialização por aplicação: compilação TS / carregamento de módulo / fork de processo / conexão de DI / início do ciclo de vida / observação de arquivos em dev |
| **Árvore de processos** | Um processo de SO por `IProcessEntry` declarado por você; ≥ 1 instância por processo; reinicialização automática com backoff exponencial |
| **Serviços** | RPC de daemon protegido por papel para autenticação, implantação, inventário de frota, segredos, infraestrutura e diagnósticos. A disponibilidade depende do papel do daemon. |
| **Agent Studio** | Conecte adaptadores a uma sala de projeto, atribua tarefas e retenha notas compartilhadas. [Trabalhe em equipe](./studio.md#team-room) |
| **Fluxos** | Visualize eventos, revise uma revisão de grafo e inspecione suas entregas. [Crie um monitor de espaço em disco](./flows.md#disk-space) |
| **Webapp** | Console single-page em React + Vite — mesma superfície RPC; localizado em `apps/omnitron/webapp/` |
| **Infraestrutura** | Provisiona contêineres Postgres / Redis / compatíveis com S3 / personalizados via Docker (dev) ou hooks bare-metal (prod) |
| **MCP** | Superfície integrada de Model Context Protocol — permite que agentes (assistentes de IDE, bots de CI) leiam o estado e acionem operações |

## Quando recorrer ao Omnitron {#when-you-reach-for-omnitron}

- **Executar um projeto.** Registre um repositório, escolha suas aplicações e declare uma stack para cada ambiente. [Projetos e stacks](./projects.md)
- **Gerenciar um nó ou uma frota.** Acompanhe um comando de ciclo de vida pelo backend e pelo owner e, em seguida, inspecione o host que realmente o executou. [Arquitetura de nós](./architecture.md)
- **Delegar ou automatizar trabalho.** Dê a uma equipe de projeto uma tarefa delimitada no [Studio](./studio.md#team-room), ou conecte um evento do host a um [fluxo](./flows.md) explicitamente revisado.
- **Investigar uma falha.** [Rastreie um aviso de integridade no Console](./console.md#read-a-warning) e compare a aplicação com suas observações mais recentes. [Diagnósticos operacionais](./diagnostics.md)

## O modelo mental {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

O diagrama mostra o **modo residente**: o owner retém as aplicações enquanto o
guardian substitui o backend. No modo acoplado padrão, o backend também controla
o ciclo de vida da aplicação. Migrar do modo acoplado para o modo residente exige
uma reinicialização inicial das aplicações; transferências posteriores compatíveis
de backend podem preservar esses processos. Consulte [substituição de backend](./backend-handoff.md).

Invocações comuns da CLI são clientes RPC de curta duração. Comandos follow e watch
mantêm sua conexão ou loop de polling pelo tempo que o operador precisar.

## Estrutura do sistema de arquivos {#filesystem-layout}

Por padrão, o Omnitron armazena seus arquivos do plano de controle em `~/.omnitron/`.
`OMNITRON_HOME` seleciona outro diretório de instância. Esta é uma estrutura selecionada:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket privado de gerenciamento
- `daemon.pid` — Identidade do processo de backend
- `data/`
  - `daemon-state.db` — Registros, cofre de segredos criptografado (`state_kv`), intenção de execução e estado persistido
  - `application-logs.sqlite` — Diário de entrega de logs de aplicação
  - `backend-logs.sqlite` — Diário de entrega de logs de backend
- `runtime/`
  - `releases/` — Runtimes de backend verificados e instalados
- `execution/` — Arquivos de controle do owner residente e do guardian
- `secrets.enc` — Arquivo legado de importação única de segredos (migrado para `daemon-state.db` e desvinculado no primeiro carregamento)
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
- `projects/` — Estado de projetos e stacks, incluindo arquivos mortos de logs de aplicação
- `backups/` — Dumps de banco de dados e arquivos de recursos capturados
:::

O armazenamento de estado atual é SQLite; `state.json` é apenas uma fonte de
importação para instalações mais antigas. Os backups usam `backups/` sob o
`OMNITRON_HOME` selecionado; não há uma configuração separada de diretório de backup.
Builds de projetos, volumes de contêineres e definições de serviços nativos têm
seus próprios locais. O [guia de observabilidade](./observability.md#putting-it-together--what-the-daemon-stores)
distingue o armazenamento de consulta dos diários de entrega e dos arquivos de log.

## Endpoints padrão {#default-endpoints}

| Plano | Endpoint | Finalidade |
| ----- | -------- | ---------- |
| Gerenciamento | `unix://~/.omnitron/daemon.sock` (modo `0o600`, somente proprietário) | CLI ↔ daemon — serviço `OmnitronDaemon` + o restante dos serviços integrados |
| TCP | `tcp://127.0.0.1:9700` por padrão | RPC autenticado do daemon; configure o endereço de bind para acesso remoto |
| Console | `http://localhost:9800` por padrão | Interface de navegador; publicação e endpoints de backend seguem o gateway configurado |

O socket Unix é o **limite de confiança** — permissões de arquivo somente para o
proprietário tornam as chamadas locais da CLI autenticadas implicitamente. TCP e HTTP
exigem JWT.

## Um `omnitron.config.ts` mínimo {#a-minimal-omnitronconfigts}

O único arquivo de configuração na raiz do repositório:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

O `bootstrap.ts` de cada aplicação exporta um `defineSystem(...)` que
declara os **processos** (um processo de SO por `IProcessEntry`).

## Como uma aplicação é iniciada {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Cada `IProcessEntry` declarado em `defineSystem(...)` torna-se
exatamente um fork (ou um pool quando `instances > 1`). O processo filho
importa **apenas** o arquivo daquele módulo — sem recarregar o bootstrap completo —
para que as dependências permaneçam isoladas por processo.

## Múltiplos projetos / múltiplas stacks {#multi-project--multi-stack}

Um **projeto** possui uma ou mais **stacks**. Cada stack seleciona configuração
de aplicação, infraestrutura e posicionamento para um ambiente:

| Projeto | Stack | Aplicações |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Comandos cientes de stack (`omnitron stack status <project> <stack>`)
operam nessa stack. Ambientes podem compartilhar um nó ou apontar para nós
diferentes; eles permanecem configurações do mesmo projeto. Consulte
[projetos e stacks](./projects.md) para posicionamento e comandos de ciclo de vida.

## Observabilidade integrada {#built-in-observability}

O supervisor captura o estado e a saída dos processos. Sinais adicionais dependem da
instrumentação da aplicação e dos coletores configurados:

| Sinal | Onde |
| ----- | ---- |
| Saída da aplicação e logs estruturados | Captura durável e arquivos rotacionados por aplicação; veja [logs](./observability.md#logs) |
| Métricas por processo | agregadas pelo daemon, expostas via RPC + texto Prometheus |
| Sondas de integridade | Verificações fornecidas pela aplicação e sondas de prontidão declaradas |
| Rastreamento de falhas | Contagem de reinicializações, último erro, estado de backoff |
| Traces distribuídos | Rastreamento de aplicação e coletores configurados |

Tanto a CLI quanto o webapp leem esses dados por meio do daemon — não há um
agente de métricas separado para implantar.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

O console é uma SPA em React + Vite + MUI localizada em
`apps/omnitron/webapp/` que se comunica com o daemon por meio da integração
`@omnitron-dev/netron-react` e do cliente de navegador. Ele oferece a você:

- Visualização de projeto + stack com cartões de status por aplicação
- Streams de logs ao vivo com filtragem
- Gráficos de métricas (CPU / RSS / latência do event loop / latência de RPC)
- Sondas de integridade e histórico de reinicializações
- Inventário de infraestrutura (contêineres Docker)
- Editor de segredos (contra o armazenamento criptografado do daemon)
- Visualização de frota entre daemons remotos

O pacote publicado inclui os ativos do Console. `omnitron webapp start`
reconcilia o gateway de serviço; `omnitron webapp open` abre o endereço
configurado. `omnitron webapp build` é para um checkout do código-fonte. Para desenvolvimento, execute `pnpm dev` em `apps/omnitron/webapp/`
para um servidor de desenvolvimento Vite com HMR.

→ Referência completa do webapp: [console](./console.md).

## Compatibilidade {#compatibility}

| Componente | Requisito |
| ---------- | --------- |
| Node.js | Use um runtime compatível da [referência de compatibilidade](../reference/compatibility.md); dependências nativas são qualificadas para o Node e SO de destino |
| SO | macOS, Linux. O Windows funciona para comandos da CLI + não-supervisor; o daemon pressupõe sockets Unix |
| Docker | Obrigatório para comandos `infra` (provisionamento de Postgres / Redis / etc.) |
| Bun / Deno | Aplicações podem rodar em Bun/Deno individualmente, mas o daemon espera Node |

## Para onde ir a seguir {#where-to-go-next}

- **Aprofundamento na arquitetura:** [Arquitetura](./architecture.md) —
  cada componente, cada plano, cada fluxo de dados.
- **Referência da CLI:** [CLI](./cli.md) — cada comando, cada flag.
- **Internos do daemon:** [Daemon](./daemon.md) — PID, armazenamento de estado,
  agendador, ciclo de vida.
- **Orquestrador:** [Orquestrador](./orchestrator.md) —
  bootstrap, observador de arquivos, resolvedor de dependências.
- **Serviços RPC:** [Referência de serviços](./services-reference.md) —
  todos os serviços integrados e seus métodos.
- **Interface do Console:** [Console](./console.md).
