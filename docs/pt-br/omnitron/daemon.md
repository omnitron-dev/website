---
sidebar_position: 4
id: "pt-br/omnitron/daemon"
slug: "/pt-br/docs/omnitron/daemon"
title: "O Daemon"
description: "O supervisor de longa duração — seu ciclo de vida, estado e superfície RPC."
locale: "pt-br"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# O Daemon {#daemon}

O backend atende à CLI, ao Console e à mesh. No modo acoplado padrão, ele
também detém a posse dos processos de aplicação. A execução residente opcional
mantém esses processos em um proprietário separado para que o backend possa ser
substituído sem reiniciá-los. Consulte [substituição do backend](./backend-handoff.md)
para ver a janela de manutenção inicial, os ambientes suportados, a validação de
artefatos e a recuperação.

O ciclo de vida abaixo descreve o modo acoplado. No modo residente, a desativação
do backend preserva o proprietário; um encerramento explícito ainda interrompe as
aplicações.

Verificado em `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — classe principal do daemon
- `daemon.rpc-service.ts` — serviço voltado ao Netron
- `daemon.module.ts` — integração de módulos do Titan
- `daemon-client.ts` — cliente RPC tipado (usado pela CLI)
- `daemon-entry.ts` — ponto de entrada autônomo
- `daemon-scheduler.ts` — agendador de tarefas periódicas
- `pid-manager.ts` — bloqueio por arquivo PID + varredura de atividade
- `daemon-state-store.service.ts` — armazenamento transacional de estado em SQLite
- `state-store.ts` — snapshots de aplicações e intenção de execução
- `execution-owner.ts` — proprietário independente de aplicações
- `backend-supervisor.ts` — guardião do backend
- `backend-upgrade.ts` — transferência validada de backend
:::

## Ciclo de vida {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Inicialização e diagnósticos de nós {#startup-and-node-diagnostics}

Um master prepara seu banco de dados do plano de controle antes que o Titan
inicialize os provedores antecipadamente. A CLI em primeiro plano, a CLI
desacoplada e a supervisão nativa compartilham esse caminho. Uma
`OMNITRON_DATABASE_URL` configurada usa o banco de dados fornecido sem criar um
contêiner PostgreSQL local. `--no-infra` ignora o provisionamento via Docker,
mas ainda inicializa o esquema do master por meio do executor compartilhado de
migrações Kysera. Um slave mantém seu ciclo de vida em SQLite e não se conecta
ao PostgreSQL.

Durante a transferência de backend, essa etapa apenas verifica a compatibilidade
do esquema; ela não provisiona nem migra. Falhas de banco de dados ou de
migração interrompem a inicialização antes de reivindicar o proprietário
residente ou publicar listeners, preservando a causa concreta no diagnóstico de
inicialização. Prepare as alterações de esquema antes de substituir um backend.

`omnitron up` inicia um daemon desacoplado e libera as referências tanto do
processo filho quanto do event loop de IPC. A CLI encerra após suas verificações
de prontidão enquanto o daemon continua em execução. O stderr da inicialização
é anexado ao log de inicialização informado pelo comando, incluindo falhas
ocorridas antes que o RPC fique disponível.

A API Nodes expõe `getNodeDaemonStatus`, `getNodeDaemonHealth` e
`getNodeDaemonMetrics` para cada nó registrado. Requisições locais usam os
mesmos leitores de daemon ativo que a CLI; requisições remotas usam a mesh
autenticada. `reachable: false` inclui o motivo da falha e nenhuma resposta.
Isso não é um veredito de integridade, e uma falha remota nunca recorre aos
dados do nó local.

### Encerramento durante a inicialização {#shutdown-during-startup}

O daemon registra a limpeza antes que o Titan instale seus manipuladores de
sinais. Se `SIGTERM` ou `SIGINT` chegar durante a inicialização, ele para de
iniciar novas fases de inicialização e stacks habilitadas. A primeira tarefa de
encerramento do Titan aguarda a operação de inicialização atual e qualquer
criação ou reinicialização em andamento do monitor de integridade antes que a
limpeza feche seus recursos. O prazo de encerramento existente do Titan continua
aplicável: uma operação que não consegue terminar é reportada como uma falha de
encerramento, não como uma limpeza bem-sucedida.

Uma inicialização interrompida não anuncia `daemon.started` nem a prontidão de um
backend substituto. O diagnóstico de inicialização permanece como erro se uma
operação real falhou enquanto o encerramento estava pendente. As aplicações de
um proprietário residente continuam em execução quando apenas o backend é
encerrado; um `omnitron down` explícito ainda solicita o encerramento das
aplicações. O monitoramento do event loop e o manipulador de sinal de
recarregamento são descartados junto com o backend.

## Gerenciador de PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Detém o arquivo de bloqueio do daemon `~/.omnitron/daemon.pid`. Responsabilidades:

- **Aquisição** na inicialização: grava `process.pid` no arquivo com abertura
  exclusiva. Se o arquivo existir e o PID interno ainda estiver ativo, aborta.
- **Verificação de assinatura.** O arquivo PID registra `${process.pid}\n${process.argv[1]}\n`
  (PID mais o caminho do script de ponto de entrada, `PidManager.currentSignature()`).
  Antes de sinalizar um processo em execução (`SIGTERM`/`SIGKILL`), o
  `PidManager` verifica o tempo de vida ativo do processo no sistema operacional
  (`readProcessLifetime(pid)`) para que um PID reciclado nunca seja sinalizado
  por engano.
- **Limpeza sob demanda de bloqueios obsoletos.** `cleanupStale(socketPath)`
  verifica a atividade e a acessibilidade do socket sob demanda (como durante
  `omnitron up` e `awaitExit`) e recupera o bloqueio caso o detentor anterior
  tenha falhado sem liberá-lo.
- **Liberação** em `SIGTERM` / `SIGINT` / saída normal.

Quando `omnitron up` reporta "daemon already running", é essa verificação que
foi acionada.

## Armazenamento de estado — `state-store.ts` {#state-store--state-storets}

Persiste a intenção do daemon em uma linha chave/valor **armazenada em SQLite**
(`DaemonStateStore`, chave `state_kv` `orchestrator:persisted-state`)
colocalizada com as demais superfícies de estado do daemon (bloqueio de PID,
registro de projetos, registro de nós, índice de backups). Transações SQLite em
modo WAL eliminam o risco de escrita parcial contra o qual a antiga receita JSON
de `fsync` + renomeação atômica protegia. As escritas são serializadas por meio
de uma cadeia interna de promises para que chamadas consecutivas de `save()`
nunca se intercalem; os chamadores usam uma API síncrona e a escrita real é
aguardada em segundo plano.

Cada entrada de aplicação persistida registra `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` e `port`:

| Modo        | Quando                                                            | Estrutura                                                  |
| ----------- | ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `classic`   | A aplicação foi iniciada pelo inicializador clássico (fork único) | Um PID + status por aplicação                              |
| `bootstrap` | A aplicação foi iniciada pelo supervisor PM (por processo)        | PID + status por processo; a aplicação pai agrega os dados |

**Migração legada.** Na primeira inicialização do código com suporte a SQLite,
se existir um antigo `~/.omnitron/state.json`, ele será lido uma vez, migrado
para a linha do SQLite e removido. Depois disso, o arquivo JSON nunca mais
reaparece.

O estado é persistido em toda transição de status (início, parada, falha,
reinicialização). Uma falha do próprio daemon deixa a linha em um estado
consistente — na próxima inicialização, o daemon reidrata e reinicia tudo o que
estava em execução.

### Permissões de arquivo e bloqueios do SQLite {#file-permissions-and-sqlite-locks}

O estado, os certificados de recuperação e o diário de logs usam diretórios
(`0700`) e arquivos (`0600`) exclusivos do proprietário em sistemas POSIX. As
verificações de permissão em um banco de dados SQLite aberto inspecionam
metadados sem abrir nem fechar outro descritor. Fechar qualquer descritor para
o mesmo inode pode cancelar os bloqueios SQLite do processo, inclusive quando o
descritor foi aberto apenas para restringir permissões
([orientações de bloqueio do SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Se as permissões existentes precisarem de reparo, o Omnitron executa a operação
sem seguir symlinks e com verificação de proprietário em um processo Node
separado de curta duração e verifica o resultado. Bancos de dados que já são
privados não precisam de subprocesso. Links simbólicos e hard links adicionais
são rejeitados. A proteção equivalente no Windows depende das ACLs do sistema
operacional; os modos POSIX não estabelecem controle de acesso no Windows.

Use a API de backup online do SQLite para bancos de dados ativos. Não copie,
substitua nem remova arquivos WAL/SHM de um banco de dados ativo. Um status de
recuperação mantido em memória não é evidência suficiente para ativação:
transições de esquema exigem um certificado atual e legível de forma durável
que identifique o backend e o proprietário em execução.
`pnpm --filter @omnitron-dev/omnitron test:private-storage` verifica a exclusão
de escritores entre processos, leitores repetidos, visibilidade confirmada e
permissões de arquivo contra o runtime compilado; o build de CI o executa antes
de aceitar alterações.

## Agendador do daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Um pequeno conjunto de tarefas periódicas registradas no `titan-scheduler` e
vinculadas ao ciclo de vida do daemon. `registerDaemonJobs()` conecta:

| Tarefa               | Cadência                                        | Observações                                                                          |
| -------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| `metrics-collection` | `monitoring.metrics.interval` (padrão 5 s)      | Consulta o estado das aplicações e registra via `titan-metrics`                      |
| `log-rotation`       | 60 s                                            | `LogManager.checkRotation`                                                           |
| `session-cleanup`    | 5 min                                           | Somente master (requer o serviço de autenticação / PG)                               |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (padrão 15 s) | Master e slave (executa imediatamente na admissão e depois em `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (padrão 15 s) | Somente master (requer PG)                                                           |

As tarefas exclusivas do master são ignoradas em uma configuração autônoma de
nó único onde os serviços de autenticação / alerta / frota não estão conectados.

## Configuração do daemon {#daemon-configuration}

A configuração própria do daemon (não a configuração do projeto ou do ecossistema) fica no
objeto `DEFAULT_DAEMON_CONFIG` — a maioria dos operadores nunca precisa mexer
nela. Valores:

| Campo                                | Padrão                                          |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (cofre ativo no SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (caminho de importação legado) |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (histórico de disponibilidade)             |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h por segmento da barra)       |

Você pode sobrescrever esses valores por meio de flags da CLI em `omnitron up` ou pelo arquivo
de configuração do daemon (avançado — não faz parte da configuração do ecossistema
do projeto).

### Limites de requisição do Console {#console-request-limits}

O daemon compartilha um único limitador do Netron entre HTTP e WebSocket. Configure `requestRateLimit` nas configurações do daemon. Os padrões são 3.000 requisições por cliente e 6.000 no total por janela de 60 segundos. Trocar de transporte ou abrir outra aba consome a mesma cota. A configuração legada `httpRateLimit` abrange ambos os listeners. Se ambas as configurações existirem, `requestRateLimit` tem precedência.

O gateway do Console sobrescreve `X-Forwarded-For` e `X-Real-IP` em HTTP e WebSocket. Com o padrão `trustProxy: false`, clientes atrás do mesmo proxy compartilham a cota do endereço de socket desse proxy. Defina `trustProxy: true` somente quando o acesso aos listeners de upstream estiver restrito a esse proxy confiável. O socket Unix administrativo local tem seu próprio limite de acesso no sistema operacional. [Cotas de requisição do Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Superfície RPC — serviço `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

O daemon registra `@Service({ name: 'OmnitronDaemon' })` no
barramento do Netron. Verificado em
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts).

O daemon verifica estas funções (roles) para cada requisição.

| Função       | Membros                              | Métodos                                                                 |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Leitura do plano de controle | `viewer`, `operator`, `admin`, `service_role` autenticado | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operação do plano de controle | `operator`, `admin`, `service_role` autenticado | `getEnv` (valores censurados), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | apenas `admin`                       | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anônimo      | qualquer usuário com acesso ao socket | `ping` (allowAnonymous) |

### Métodos, por intenção {#methods-by-intent}

#### Ciclo de vida do app (`operator`) {#app-lifecycle-operator}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale` exige um processo de pool declarado explicitamente e um inteiro seguro positivo.
Ele retorna o `ProcessInfoDto` existente; leia `processes` para consultar o valor observado de
`instances` do pool selecionado e o valor inalterado de `declaredInstances`. O redimensionamento dura até a
reinicialização e mantém o escalonamento automático habilitado. O owner aplica os limites
configurados do pool e precisa anunciar `processPoolResize@1`; um owner mais antigo
recusa a operação antes de qualquer alteração. Essa capacidade opcional não impede uma atualização de backend
quando o owner permanece inalterado.

`restartAfterChange` é a operação automática de atualização de código-fonte usada pelo modo
watch do SDK. Informe o nome canônico da aplicação, a geração e a revisão de declaração
observadas em `getWatchStatus()`. O owner de execução precisa anunciar
`sourceRefresh@1`; ele recusa vínculos obsoletos, monitoramento desabilitado e aplicações com release
fixada antes de reiniciar. A resposta é o
`SourceRefreshReceipt` exato do owner: `{ process, source }`. `process` confirma uma nova geração
online; `source` traz essa mesma geração com `name`, `directory` e
`definitionRevision`. Uma leitura posterior de inventário não deve ser usada como substituta dessa
confirmação. Um build bem-sucedido por si só não comprova que uma aplicação
o carregou. As verificações de saúde da aplicação permanecem separadas do recibo de atualização.

#### Inspeção (`viewer`) {#inspection-viewer}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (entradas por app incluem `observedAt` opcional) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Evidência de artefatos instalados por aplicação |
| `getDependencyGraph({ name })`                                  | Objeto de grafo                  |
| `inspectSourceWatch({ name })` | A observação atual de código-fonte da aplicação e o último recibo do owner |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspeção de owner e ambiente {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` retorna o
selo de build limpo do owner observado. O nó verifica sua concessão (lease) ativa de
controlador. Para um owner legado, ele verifica o processo supervisionado e o runtime selado
antes de checar a concessão novamente. A consulta normal de status não realiza varredura em disco.
Consulte [admissão de release da aplicação](./releases.md#build-and-inspect).

`getEnv({ name })` retorna valores de ambiente censurados. `revealEnv({ name })`
exige um administrador e libera os valores em claro somente depois que o banco de dados de auditoria
confirma a gravação. Um nó sem armazenamento de auditoria ainda pode retornar valores censurados.

#### Controle de watch (`operator`) {#watch-control-operator}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Suspende a observação de uma aplicação e retorna seu recibo |
| `resumeSourceWatch` | Restaura o registro identificado por esse recibo |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Administração (`admin`) {#admin-admin}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anônimo) {#heartbeat-anonymous}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Infraestrutura RPC (`admin`) {#rpc-plumbing-admin}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (o que quer que o método chamado retorne) |

`exec` é o caminho pelo qual `omnitron exec api users findById u_42` passa.
Ele é **restrito a administradores** — invocar métodos arbitrários em um
app gerenciado é uma operação privilegiada.

## Fluxo de autenticação {#auth-flow}

A autenticação é dividida intencionalmente entre os transportes:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

A dispensa de autenticação no socket Unix é **deliberada**: o modo de arquivo `0o600`
significa que apenas o UID do daemon pode abri-lo. Se o sistema operacional confia em você para
escrever no socket, o daemon confia na requisição. TCP e HTTP
sempre exigem JWT.

## Cliente do daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

A API do operador expõe o cliente local tipado por meio de
`@omnitron-dev/omnitron/operations`. Ele se conecta ao socket Unix do
proprietário do daemon e tem a mesma autoridade que a CLI local. Mantenha-o no
host do operador, não no código do navegador.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Clientes locais e clientes TCP de frota compartilham o gerenciamento do tempo
de vida da conexão. Chamadas concorrentes compartilham uma única tentativa de
conexão; referências de serviço retidas se reconectam após a substituição do
backend. Conexão, acessibilidade e encerramento possuem limites separados. Uma
resposta perdida em trânsito rejeita a chamada sem reexecutá-la.
`@omnitron-dev/omnitron/operations` também exporta `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` e
`verifyLocalAssets` (`LocalAssetProof`) para automação de host, verificação de
ativos estáticos e checagens de capacidade. Consulte
[clientes RPC de longa duração](./backend-handoff.md#long-lived-rpc-clients)
antes de atualizar uma aplicação que retém um cliente entre substituições de
backend.

## Reinício automático e backoff {#auto-restart-and-backoff}

As aplicações herdam as configurações de `supervision` do ecossistema.
Sobrescreva-as para uma aplicação específica com `apps[].restartPolicy`. Por
padrão, até cinco reinícios automáticos podem começar em uma janela móvel de 60
segundos. A primeira nova tentativa aguarda 1 s. Tentativas posteriores na
mesma janela usam backoff exponencial de até 30 s.
Defina `maxRestarts: 0` ou `enabled: false` na política de reinício da aplicação
para desativar as tentativas automáticas.

Se um script clássico esgotar suas tentativas e falhar novamente, o
proprietário o marca como `crashed`, emite `app:escalated` e aguarda dez minutos
antes de tentar novamente com uma nova cota. Para processos filhos
supervisionados pelo Titan, uma cota esgotada encerra a recuperação automática
daquele filho. A falha de um filho crítico é escalonada para o seu supervisor.

Use `omnitron stop <app>` durante o backoff ou o intervalo de resfriamento para
cancelar a inicialização pendente. A aplicação permanece parada até que uma nova
inicialização seja solicitada. Quando estiver pronto, execute
`omnitron start <app>`. Para uma stack parada, use
`omnitron stack start <project> <stack>` para restaurar suas aplicações em
conjunto.

## Cenários de falha {#failure-scenarios}

| Cenário                                                      | O que o daemon faz                                                                                                                                                                     |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aplicação clássica encerra durante uma parada solicitada     | Marca a aplicação como parada                                                                                                                                                          |
| Aplicação clássica encerra inesperadamente                   | Registra a saída e aplica a política de reinício configurada                                                                                                                           |
| Processo filho trava (sem heartbeat)                         | A sonda de integridade falha; reinicia após o período de tolerância                                                                                                                    |
| O próprio daemon falha                                       | systemd / launchd reinicia; o estado SQLite persistido é reidratado                                                                                                                    |
| PID do arquivo de bloqueio está ativo, mas o daemon travou   | `omnitron kill` remove o bloqueio à força                                                                                                                                              |
| Dois `omnitron up` competem                                  | O segundo perde o bloqueio de PID e encerra com erro                                                                                                                                   |
| Falha de armazenamento ao persistir o estado                 | Registra em log no nível de erro; o estado em memória continua; o próximo flush tenta novamente                                                                                        |
| Disco cheio                                                  | A persistência de estado e os logs falham explicitamente                                                                                                                               |
| Partição de cluster (cluster.enabled)                        | O controlador particionado perde sua autoridade de concessão no PostgreSQL e é rebaixado para seguidor; os workers recusam operações sem fencing ou de época obsoleta (consulte [Failover de cluster](./cluster.md#connectivity-loss-and-database-failover)) |

## Manual de operação {#operating-runbook}

| Objetivo                                                  | Comando                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| O daemon está no ar?                                      | `omnitron ping`                                                                            |
| O que está em execução no momento?                        | `omnitron status` / `omnitron --json status`                                               |
| Forçar desligamento                                       | `omnitron down` (gracioso) ou `omnitron kill` (forçado)                                    |
| Aplicar alteração na política de inicialização do daemon  | Prepare e revise uma [substituição de backend](./backend-handoff.md) ou agende um reinício |
| Ver quem detém o bloqueio                                 | `cat ~/.omnitron/daemon.pid`                                                               |
| Inspecionar estado de substituição/recuperação            | `omnitron backend status`                                                                  |

Não exclua `daemon-state.db` para redefinir um processo: ele armazena registros
de projetos e nós, o cofre de segredos criptografado (`state_kv`), a intenção
de execução e o índice de backups (qualquer arquivo legado `secrets.enc` é
importado para `daemon-state.db` e removido no primeiro carregamento). Recupere
esses repositórios apenas a partir de um backup verificado com um plano revisado
de perda de dados e reversão. Use os comandos normais de ciclo de vida de
aplicações e stacks para alterações de processos.

## Antipadrões {#anti-patterns}

- **Editar o banco de estado do daemon manualmente.** O estado persistido vive
  em um banco SQLite (`~/.omnitron/data/daemon-state.db`), não em um arquivo JSON
  editável manualmente. O esquema pode evoluir; mexer diretamente nele coloca o
  próximo reinício em risco. Prefira usar a CLI para conduzir alterações de
  estado.
- **Executar dois daemons no mesmo `~/.omnitron/`.** Eles disputam o bloqueio.
  Múltiplos daemons precisam de diretórios home diferentes.
- **Expor a porta TCP sem um segredo JWT.** Qualquer pessoa que alcançar a porta
  poderá no mínimo inspecionar, e operar ou administrar com os papéis padrão.
  Configure a autenticação antes de abrir a porta `9700`.
- **Tratar `kill` como rotina.** A parada forçada ignora o desligamento gracioso
  — logs pendentes podem ser perdidos e processos filhos podem ser reparentados
  para o init. Use `down` primeiro.
- **Remover o arquivo de bloqueio enquanto o daemon estiver em execução.** Causa
  um estado inconsistente no qual dois daemons podem iniciar posteriormente.

## Atualizando um runtime de código-fonte {#updating-a-source-runtime}

No modo acoplado, o daemon supervisiona diretamente os processos das
aplicações. Substituí-lo exige uma janela de manutenção controlada. Um
proprietário residente pode manter as aplicações em execução durante uma
atualização do backend. Verifique o modo de execução relatado antes de escolher
o [procedimento de handoff](./backend-handoff.md).

1. Registre o build ativo, as stacks habilitadas, os estados das aplicações e os
   IDs de processo dos nós remotos. Salve a configuração do daemon, o banco de
   dados de contas, o registro de projetos, as dependências de runtime e os
   builds necessários para reversão. Preserve volumes de dados persistentes e
   registros de experimentos existentes.
2. Compile e valide a revisão de destino separadamente. Use a versão exata de
   `packageManager` do repositório e teste dependências nativas com o
   executável do Node usado pelo serviço instalado. Mantenha o gerenciador de
   pacotes em um caminho permanente disponível para esse serviço.
3. Descarregue o supervisor do sistema operacional antes de substituir um
   checkout monitorado. Aguarde a parada dos processos de aplicação pertencentes
   a ele. Avance apenas por fast-forward as cópias de trabalho limpas e instale
   a partir dos lockfiles verificados; preserve outros branches e a configuração
   local.
4. Instale o adaptador de cada aplicação de código-fonte e o Titan a partir do
   respectivo lockfile congelado. Eles devem resolver para um único pacote
   físico do Titan. O daemon pode usar seu próprio SDK. Verifique as capacidades
   do proprietário ativo ao atualizar uma instalação mais antiga. Implantações
   publicadas usam seus artefatos de framework fixados.
5. Compile o daemon e o Console a partir da mesma revisão e, em seguida,
   restaure a supervisão do sistema operacional. Verifique cada stack habilitada
   e seus processos filhos em relação à linha de base salva. Um daemon
   respondendo não significa que suas aplicações já terminaram de iniciar.
6. Recarregue o Console e verifique os [controles de acesso](./access.md), a
   [identidade de host e sessões SSH](./terminal.md), a integridade das
   aplicações e os registros de auditoria. Confirme que os processos de nós
   remotos permanecem inalterados em uma atualização local.

Mantenha os manifestos imutáveis de experimentos intactos quando suas árvores de
pacotes registradas estiverem indisponíveis. Recupere o ambiente original ou
crie um experimento registrado separadamente; alterar hashes antigos invalidaria
a reprodutibilidade.


### Handoff de execução: fronteira arquitetural {#execution-handoff-architecture-boundary}

No modo acoplado, o daemon de controle detém os supervisores do Titan PM, os
canais IPC de fork, as worker threads e o roteamento de aplicações. Workers em
fork encerram quando o processo pai desconecta; o watchdog de morte do pai e o
janitor de inicialização a frio impõem essa propriedade. Simplesmente desativar
`stopAll` ou reutilizar PIDs faria com que workers em processo fossem perdidos ou
criaria processos não gerenciados.

No modo residente, um proprietário de execução supervisionado separadamente usa
o Titan PM para gerenciar processos de aplicação, threads, política de reinício,
captura de logs, métricas e o registro de filhos entre substituições de backend.
O Omnitron mantém a orquestração de projetos e o RBAC, comunicando-se por meio de
RPC local autenticado do Netron. Um socket privado e uma identidade persistente
de host devem ser verificados antes que um controlador possa se anexar; a
existência do PID por si só não é evidência de identidade.

A transferência de propriedade exige uma época de fencing monotônica e um único
escritor ativo. Prepare o novo controlador, reconcilie sua configuração desejada
com o registro real do host e, em seguida, transfira atomicamente a concessão de
escritor. Os comandos carregam a época e a identidade da operação; o host
rejeita escritores antigos e remove duplicidades de novas tentativas. Uma
indisponibilidade do controlador deixa o trabalho existente supervisionado,
enquanto novas mutações param até que a autorização e a propriedade possam ser
verificadas. A telemetria possui um buffer limitado e observável e é retomada com
confirmações em vez de perda silenciosa.

Use o [procedimento de handoff de backend](./backend-handoff.md) para
inspecionar capacidades, preparar o candidato, alternar controladores e
verificar a reversão. A migração de workers acoplados existentes exige um
reinício controlado; apenas workers já pertencentes ao host de execução podem
sobreviver a atualizações posteriores do daemon de controle. Runtimes imutáveis
de aplicações e registros de experimentos devem permanecer separados das
atualizações do controlador.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — onde o daemon se encaixa no panorama geral
- [Orquestrador](./orchestrator.md) — para onde o daemon entrega as aplicações
- [Referência de serviços](./services-reference.md) — todos os 35 serviços RPC do daemon (36 incluindo o `Health` importado, além do `OmnitronPreservedDataOwner` local do host)
- [CLI](./cli.md) — todos os comandos que falam com este daemon
