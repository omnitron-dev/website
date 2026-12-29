---
sidebar_position: 1
id: "pt-br/omnitron/overview"
slug: "/pt-br/docs/omnitron/overview"
title: "Visão geral de operações"
description: "Use o supervisor para executar projetos, gerenciar nós, automatizar tarefas e recuperar aplicações na infraestrutura que você controla."
locale: "pt-br"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Operando com o Omnitron {#operating-with-omnitron}

O supervisor do Omnitron gerencia projetos, processos, releases e infraestrutura em máquinas que você controla. A CLI, o Console e as integrações de agentes usam o mesmo plano de controle. Uma aplicação Titan também pode ser executada diretamente no Node.js. [Responsabilidades do runtime e do supervisor](../foundations/titan-vs-omnitron.md)

No modo residente, o backend, o owner e o guardian têm papéis separados. A
[arquitetura ilustrada](./architecture.md) acompanha um comando através deles,
explica os campos de execução do Console e mostra como os nós formam uma frota privada.
O [guia de propriedade de dados](../foundations/privacy.md) descreve os limites dos dados.

O [registro permite leituras públicas](../getting-started/package-registry.md#access). Para uma instalação global, informe o registro explicitamente.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Se você já tem um controlador em execução, comece com [verificações de status
somente leitura](./cli.md#check-a-running-node). Em uma nova instalação, revise
a configuração antes de executar `omnitron up`. Iniciar o daemon também pode
iniciar as stacks configuradas.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Quando o [console web](./console.md) estiver em execução, use `omnitron webapp open`
para abri-lo. Para acompanhar novas entradas de log, adicione `--follow` ao comando de logs.

## O que você obtém {#what-you-get}

| Camada | Responsabilidade |
| ------ | ---------------- |
| **CLI** | Um único ponto de entrada `omnitron` para aplicações, stacks, implantações, infraestrutura, diagnósticos e atualizações do backend. |
| **Daemon** | Plano de controle Netron tipado com estado local durável. O modo acoplado controla as aplicações diretamente; o modo residente as mantém em um owner independente. |
| **Orquestrador** | Pipeline de inicialização por aplicação: compilação TS / carregamento de módulo / fork de processo / conexão de DI / início do ciclo de vida / observação de arquivos em dev |
| **Árvore de processos** | Um processo do sistema operacional por `IProcessEntry` declarado; ≥ 1 instâncias por processo; reinicialização automática com backoff exponencial |
| **Serviços** | RPC do daemon protegido por papel para autenticação, implantação, inventário da frota, segredos, infraestrutura e diagnósticos. A disponibilidade depende do papel do daemon. |
| **Agent Studio** | Conecte adaptadores a uma sala de projeto, atribua tarefas e mantenha notas compartilhadas. [Trabalhe em equipe](./studio.md#team-room) |
| **Flows** | Pré-visualize eventos, revise uma revisão de grafo e inspecione suas entregas. [Crie um monitor de espaço em disco](./flows.md#disk-space) |
| **Webapp** | Console single-page em React + Vite — mesma superfície RPC; localizado em `apps/omnitron/webapp/` |
| **Infraestrutura** | Provisiona contêineres Postgres / Redis / compatíveis com S3 / personalizados via Docker (dev) ou hooks bare-metal (prod) |
| **MCP** | Superfície integrada do Model Context Protocol — permite que agentes (assistentes de IDE, bots de CI) leiam o estado e acionem operações |

## Quando usar o Omnitron {#when-you-reach-for-omnitron}

- **Executar um projeto.** Registre um repositório, escolha suas aplicações e declare uma stack para cada ambiente. [Projetos e stacks](./projects.md)
- **Gerenciar um nó ou uma frota.** Acompanhe um comando de ciclo de vida através do backend e do owner e, em seguida, inspecione o host que realmente o executou. [Arquitetura de nós](./architecture.md)
- **Delegar ou automatizar trabalho.** Atribua a uma equipe de projeto uma tarefa delimitada no [Studio](./studio.md#team-room), ou conecte um evento de host a um [fluxo](./flows.md) explicitamente revisado.
- **Investigar uma falha.** [Rastreie um aviso de saúde no Console](./console.md#read-a-warning) e compare a aplicação com suas observações mais recentes. [Diagnósticos operacionais](./diagnostics.md)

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

O diagrama mostra o **modo residente**: o owner mantém as aplicações enquanto o
guardian substitui o backend. No modo acoplado padrão, o backend também controla
o ciclo de vida das aplicações. Passar do modo acoplado para o modo residente exige
uma reinicialização inicial das aplicações; trocas compatíveis posteriores do backend podem preservar
esses processos. Consulte [substituição do backend](./backend-handoff.md).

Invocações comuns da CLI são clientes RPC de curta duração. Comandos de acompanhamento e observação
mantêm sua conexão ou loop de polling pelo tempo que o operador precisar.

## Estrutura do sistema de arquivos {#filesystem-layout}

Por padrão, o Omnitron armazena os arquivos do plano de controle em `~/.omnitron/`.
`OMNITRON_HOME` seleciona outro diretório de instância. Esta é uma visão da estrutura:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket privado de gerenciamento
- `daemon.pid` — Identidade do processo do backend
- `data/`
  - `daemon-state.db` — Registros, cofre de segredos criptografado (`state_kv`), intenção de execução e estado persistido
  - `application-logs.sqlite` — Diário de entrega de logs das aplicações
  - `backend-logs.sqlite` — Diário de entrega de logs do backend
- `runtime/`
  - `releases/` — Runtimes do backend verificados e instalados
- `execution/` — Arquivos de controle do owner residente e do guardian
- `secrets.enc` — Arquivo legado de importação única de segredos (migrado para `daemon-state.db` e removido no primeiro carregamento)
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
- `projects/` — Estado de projetos e stacks, incluindo arquivos de logs das aplicações
- `backups/` — Dumps de banco de dados e arquivos de recursos capturados
:::

O armazenamento de estado atual é o SQLite; `state.json` é apenas uma fonte de importação para
instalações antigas. Os backups usam `backups/` dentro do `OMNITRON_HOME` selecionado;
não há uma configuração separada para o diretório de backups. Builds de projetos, volumes de contêineres
e definições de serviços nativos têm seus próprios locais. O
[guia de observabilidade](./observability.md#putting-it-together--what-the-daemon-stores)
distingue o armazenamento de consultas dos diários de entrega e dos arquivos de logs.

## Endpoints padrão {#default-endpoints}

| Plano | Endpoint | Finalidade |
| ----- | -------- | ---------- |
| Gerenciamento | `unix://~/.omnitron/daemon.sock` (modo `0o600`, somente o proprietário) | CLI ↔ daemon — serviço `OmnitronDaemon` + o restante dos serviços integrados |
| TCP | `tcp://127.0.0.1:9700` por padrão | RPC autenticado do daemon; configure o endereço de bind para acesso remoto |
| Console | `http://localhost:9800` por padrão | Interface no navegador; a publicação e os endpoints do backend seguem o gateway configurado |

O socket Unix é a **fronteira de confiança** — permissões de arquivo restritas
ao proprietário tornam as chamadas locais da CLI autenticadas implicitamente. TCP e HTTP
exigem JWT.

## Um `omnitron.config.ts` mínimo {#a-minimal-omnitronconfigts}

O arquivo único de configuração na raiz do repositório:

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

O arquivo `bootstrap.ts` de cada aplicação exporta um `defineSystem(...)` que
declara os **processos** (um processo do sistema operacional por `IProcessEntry`).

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Cada `IProcessEntry` declarado em `defineSystem(...)` se torna
exatamente um fork (ou um pool quando `instances > 1`). O processo filho
importa **apenas** o arquivo daquele módulo — sem recarregar todo o bootstrap —
para que as dependências permaneçam isoladas por processo.

## Multiprojeto / multistack {#multi-project--multi-stack}

Um **projeto** possui uma ou mais **stacks**. Cada stack seleciona a configuração
das aplicações, a infraestrutura e o posicionamento para um ambiente:

| Projeto | Stack | Aplicações |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Comandos com escopo de stack (`omnitron stack status <project> <stack>`)
operam sobre aquela stack. Ambientes podem compartilhar um nó ou apontar para nós
diferentes; eles continuam sendo configurações do mesmo projeto. Consulte
[projetos e stacks](./projects.md) para comandos de posicionamento e ciclo de vida.

## Observabilidade integrada {#built-in-observability}

O supervisor captura o estado e a saída dos processos. Sinais adicionais dependem da
instrumentação da aplicação e dos coletores configurados:

| Sinal | Onde |
| ----- | ---- |
| Saída da aplicação e logs estruturados | Captura durável e arquivos rotacionados por aplicação; consulte [logs](./observability.md#logs) |
| Métricas por processo | agregadas pelo daemon, expostas via RPC + texto Prometheus |
| Sondas de saúde | Verificações fornecidas pela aplicação e sondas de prontidão declaradas |
| Rastreamento de falhas | Contagem de reinicializações, último erro, estado de backoff |
| Traces distribuídos | Rastreamento configurado na aplicação e coletores |

Tanto a CLI quanto o webapp leem essas informações através do daemon — não há um
agente de métricas separado para implantar.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

O console é uma SPA em React + Vite + MUI localizada em
`apps/omnitron/webapp/` que se comunica com o daemon por meio da
integração `@omnitron-dev/netron-react` e do cliente de navegador. Ele oferece:

- Visualização de projeto + stack com cartões de status por aplicação
- Streams de logs em tempo real com filtragem
- Gráficos de métricas (CPU / RSS / lag do event-loop / latência de RPC)
- Sondas de saúde e histórico de reinicializações
- Inventário de infraestrutura (contêineres Docker)
- Editor de segredos (integrado ao cofre criptografado do daemon)
- Visualização de frota entre daemons remotos

O pacote publicado inclui os assets do Console. `omnitron webapp start`
reconcilia o gateway de entrega; `omnitron webapp open` abre o endereço
configurado. `omnitron webapp build` é destinado a um checkout do código-fonte. Para desenvolvimento, execute `pnpm dev` em `apps/omnitron/webapp/`
para iniciar um servidor de desenvolvimento Vite com HMR.

→ Referência completa do webapp: [console](./console.md).

## Compatibilidade {#compatibility}

| Componente | Requisito |
| ---------- | --------- |
| Node.js | Use um runtime suportado da [referência de compatibilidade](../reference/compatibility.md); dependências nativas são qualificadas para o Node e o sistema operacional de destino |
| SO | macOS, Linux. O Windows funciona para a CLI + comandos que não são do supervisor; o daemon pressupõe sockets Unix |
| Docker | Obrigatório para comandos `infra` (provisionamento de Postgres / Redis / etc.) |
| Bun / Deno | Aplicações podem rodar em Bun/Deno individualmente, mas o daemon espera Node |

## Próximos passos {#where-to-go-next}

- **Aprofundamento na arquitetura:** [Arquitetura](./architecture.md) —
  cada componente, cada plano, cada fluxo de dados.
- **Referência da CLI:** [CLI](./cli.md) — cada comando, cada flag.
- **Funcionamento interno do daemon:** [Daemon](./daemon.md) — PID, armazenamento de estado,
  agendador, ciclo de vida.
- **Orquestrador:** [Orquestrador](./orchestrator.md) —
  bootstrap, observador de arquivos, resolvedor de dependências.
- **Serviços RPC:** [Referência de serviços](./services-reference.md) —
  todos os serviços integrados e seus métodos.
- **Interface do Console:** [Console](./console.md).
