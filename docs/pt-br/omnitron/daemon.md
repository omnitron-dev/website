---
sidebar_position: 4
id: "pt-br/omnitron/daemon"
slug: "/pt-br/docs/omnitron/daemon"
title: "O daemon"
description: "O supervisor de longa duração — seu ciclo de vida, estado e superfície RPC."
locale: "pt-br"
canonicalId: "omnitron/daemon"
canonicalSha256: "6e0667d490a8d438"
---

# O daemon {#daemon}

O backend atende à CLI, ao Console e à malha. No modo acoplado padrão, o próprio
backend assume a responsabilidade pelos processos de aplicação. A execução
residente (opcional) mantém esses processos em um proprietário separado para que
o backend possa ser substituído sem reiniciá-los. Consulte
[substituição do backend](./backend-handoff.md) para ver detalhes sobre a janela
de manutenção inicial, os ambientes compatíveis, a validação de artefatos e a
recuperação.

O ciclo de vida abaixo descreve o modo acoplado. No modo residente, a
desativação do backend preserva o proprietário; um encerramento explícito ainda
interrompe as aplicações.

Verificado em `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — classe principal do daemon
- `daemon.rpc-service.ts` — serviço exposto ao Netron
- `daemon.module.ts` — conexão do módulo Titan
- `daemon-client.ts` — cliente RPC tipado (usado pela CLI)
- `daemon-entry.ts` — ponto de entrada autônomo
- `daemon-scheduler.ts` — agendador de tarefas periódicas
- `pid-manager.ts` — bloqueio por arquivo PID + varredura de atividade
- `daemon-state-store.service.ts` — armazenamento transacional de estado em SQLite
- `state-store.ts` — snapshots das aplicações e intenção de execução
- `execution-owner.ts` — proprietário independente de aplicações
- `backend-supervisor.ts` — guardião do backend
- `backend-upgrade.ts` — transição validada do backend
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

## Inicialização e diagnóstico de nós {#startup-and-node-diagnostics}

Um nó master prepara seu banco de dados do plano de controle antes que o Titan
inicialize os provedores antecipadamente. A CLI em primeiro plano, a CLI
desanexada e a supervisão nativa compartilham esse fluxo. Quando
`OMNITRON_DATABASE_URL` está configurada, o banco informado é utilizado sem
criar um contêiner PostgreSQL local. A flag `--no-infra` ignora o
provisionamento do Docker, mas ainda inicializa o esquema do master por meio do
executor de migrações compartilhado do Kysera. Um nó slave mantém seu ciclo de
vida em SQLite e não se conecta ao PostgreSQL.

Durante a transferência do backend, essa etapa apenas verifica a compatibilidade
do esquema; ela não provisiona nem migra nada. Falhas de banco de dados ou de
migração interrompem a inicialização antes de assumir o proprietário residente
ou publicar listeners, preservando a causa concreta no diagnóstico de
inicialização. Prepare as alterações de esquema antes de substituir um backend.

O comando `omnitron up` inicia um daemon desanexado e libera tanto as
referências do processo filho quanto as de IPC no event loop. A CLI encerra
após as verificações de prontidão enquanto o daemon continua em execução. A
saída stderr da inicialização é anexada ao log de inicialização informado pelo
comando, incluindo falhas que ocorram antes de a RPC ficar disponível.

A API de Nós expõe `getNodeDaemonStatus`, `getNodeDaemonHealth` e
`getNodeDaemonMetrics` para cada nó registrado. Requisições locais usam os
mesmos leitores ativos do daemon utilizados pela CLI; requisições remotas usam a
malha autenticada. `reachable: false` inclui o motivo da falha e nenhuma
resposta. Isso não é um veredito de saúde, e uma falha remota nunca recorre aos
dados do nó local.

### Encerramento durante a inicialização {#shutdown-during-startup}

O daemon registra a limpeza antes que o Titan instale seus manipuladores de
sinal. Se `SIGTERM` ou `SIGINT` chegar durante a inicialização, o processo deixa
de iniciar novas fases de inicialização e stacks habilitadas. A primeira tarefa
de encerramento do Titan aguarda a operação de inicialização atual e qualquer
criação ou reinicialização em andamento do monitor de saúde antes que a limpeza
feche seus recursos. O prazo de encerramento existente do Titan continua
valendo: uma operação que não consiga concluir é reportada como falha de
encerramento, e não como limpeza bem-sucedida.

Uma inicialização interrompida não anuncia `daemon.started` nem a prontidão de
um backend substituto. O diagnóstico de inicialização permanece como erro se uma
operação real falhou enquanto o encerramento estava pendente. As aplicações de um
proprietário residente continuam em execução quando apenas o seu backend é
encerrado; o comando explícito `omnitron down` ainda solicita o encerramento das
aplicações. O monitoramento do event loop e o manipulador de sinal de recarga
são descartados junto com o backend.

## Gerenciador de PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Responsável pelo arquivo de bloqueio do daemon `~/.omnitron/daemon.pid`.
Responsabilidades:

- **Aquisição** na inicialização: grava `process.pid` no arquivo com abertura
  exclusiva. Se o arquivo existir e o PID contido nele ainda estiver ativo,
  aborta.
- **Verificação de assinatura.** O arquivo carrega uma assinatura de início de
  processo (PID + impressão digital do horário de início). Um PID obsoleto com o
  mesmo valor numérico de um novo processo reciclado é detectado e tratado como
  morto.
- **Varredura de atividade.** Uma verificação periódica garante que o
  proprietário do bloqueio ainda está ativo; recupera o bloqueio caso o
  detentor tenha falhado sem liberá-lo.
- **Liberação** em `SIGTERM` / `SIGINT` / saída normal.

Quando `omnitron up` informa "daemon already running", é essa verificação que
foi acionada.

## Armazenamento de estado — `state-store.ts` {#state-store--state-storets}

Persiste a intenção do daemon em uma linha chave/valor **apoiada em SQLite**
(`DaemonStateStore`, chave `orchestrator:persisted-state` em `state_kv`)
situada junto às demais superfícies de estado do daemon (bloqueio por PID,
registro de projetos, registro de nós, índice de backups). As transações do
SQLite em modo WAL eliminam o risco de escrita parcial contra o qual a receita
legada de `fsync` + renomeação atômica de JSON protegia. As gravações são
serializadas por uma cadeia interna de promises para que chamadas consecutivas a
`save()` nunca se intercalem; quem chama usa uma API síncrona e a gravação real
é aguardada em segundo plano.

Cada entrada de aplicação persistida registra `name`, `pid`, `status`, `mode`
(`classic` | `bootstrap`), `startedAt`, `restarts` e `port`:

| Modo        | Quando                                                            | Estrutura                                                  |
| ----------- | ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `classic`   | A aplicação foi iniciada pelo inicializador clássico (fork único) | Um PID + status por aplicação                              |
| `bootstrap` | A aplicação foi iniciada pelo supervisor PM (por processo)        | PID + status por processo; a aplicação pai agrega os dados |

**Migração legada.** Na primeira inicialização do código apoiado em SQLite, se
existir um arquivo antigo `~/.omnitron/state.json`, ele é lido uma vez, migrado
para a linha no SQLite e removido (unlink). Depois disso, o arquivo JSON nunca
reaparece.

O estado é persistido a cada transição de status (início, parada, falha,
reinicialização). Uma falha do próprio daemon deixa a linha em um estado
consistente — na próxima inicialização, o daemon reidrata o estado e reinicia o
que estava em execução.

### Permissões de arquivo e bloqueios do SQLite {#file-permissions-and-sqlite-locks}

O estado, os certificados de recuperação e o diário de logs usam diretórios
(`0700`) e arquivos (`0600`) acessíveis apenas ao proprietário em sistemas
POSIX. As verificações de permissão em um banco SQLite aberto inspecionam os
metadados sem abrir nem fechar outro descritor. Fechar qualquer descritor para
o mesmo inode pode cancelar os bloqueios do SQLite do processo, inclusive quando
o descritor foi aberto apenas para restringir permissões
([orientações sobre bloqueios do SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Se as permissões existentes precisarem de reparo, o Omnitron executa a operação
sem seguir links simbólicos e com verificação de proprietário em um processo
Node separado de curta duração, validando o resultado em seguida. Bancos que já
são privados não precisam de subprocesso. Links simbólicos e links rígidos
(hard links) adicionais são rejeitados. A proteção equivalente no Windows
depende das ACLs do sistema operacional; os modos POSIX não estabelecem
controle de acesso no Windows.

Use a API de backup online do SQLite para bancos ativos. Não copie, substitua
nem remova os arquivos WAL/SHM de um banco ativo. Um status de recuperação
mantido em memória não é evidência suficiente para a ativação: as transições de
esquema exigem um certificado atual, legível de forma durável, que identifique o
backend e o proprietário em execução. O comando
`pnpm --filter @omnitron-dev/omnitron test:private-storage` verifica a exclusão
de escritores entre processos, leitores repetidos, visibilidade de dados
confirmados e permissões de arquivo contra o runtime compilado; o build de CI
executa esse teste antes de aceitar alterações.

## Agendador do daemon — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Um pequeno conjunto de tarefas periódicas registradas no `titan-scheduler` e
vinculadas ao ciclo de vida do daemon. A função `registerDaemonJobs()` conecta:

| Tarefa               | Cadência                                        | Observações                                                     |
| -------------------- | ----------------------------------------------- | --------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (padrão 5 s)      | Consulta o estado das aplicações e registra via `titan-metrics` |
| `log-rotation`       | 60 s                                            | `LogManager.checkRotation`                                      |
| `session-cleanup`    | 5 min                                           | Somente no master (requer o serviço de autenticação / PG)       |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (padrão 15 s) | Somente no master (requer PG)                                   |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (padrão 15 s) | Somente no master (requer PG)                                   |

As tarefas exclusivas do master são ignoradas em uma configuração autônoma de
nó único em que os serviços de autenticação, alerta e frota não estão
conectados.

## Configuração do daemon {#daemon-configuration}

A configuração própria do daemon (não a do projeto / ecossistema) fica no objeto
`DEFAULT_DAEMON_CONFIG` — a maioria dos operadores nunca precisa alterá-la.
Valores:

| Campo                            | Padrão                                    |
| -------------------------------- | ----------------------------------------- |
| `socketPath`                     | `~/.omnitron/daemon.sock`                 |
| `port` (TCP)                     | `9700`                                    |
| `host` (TCP)                     | `127.0.0.1`                               |
| `httpPort`                       | `9800`                                    |
| `pidFile`                        | `~/.omnitron/daemon.pid`                  |
| `stateFile`                      | `~/.omnitron/state.json`                  |
| `logDir`                         | `~/.omnitron/logs`                        |
| `role`                           | `master`                                  |
| `cluster.enabled`                | `false`                                   |
| `cluster.discovery`              | `postgres`                                |
| `cluster.leaseTtlMs`             | `15 000 ms`                               |
| `cluster.heartbeatInterval`      | `2 000 ms`                                |
| `secrets.provider`               | `file`                                    |
| `secrets.path`                   | `~/.omnitron/secrets.enc`                 |
| `healthMonitor.intervalMs`       | `60 000` (1/min)                          |
| `healthMonitor.concurrency`      | `20`                                      |
| `healthMonitor.offlineTimeoutMs` | `90 000`                                  |
| `healthMonitor.retentionDays`    | `90` (histórico de disponibilidade)       |
| `healthMonitor.uptimeIntervalMs` | `86 400 000` (24 h por segmento de barra) |

Você pode sobrescrever esses valores usando flags da CLI em `omnitron up` ou no
arquivo de configuração do daemon (uso avançado — não faz parte da configuração
de ecossistema do projeto).

### Limites de requisição do Console {#console-request-limits}

O daemon compartilha um único limitador do Netron entre HTTP e WebSocket. Configure `requestRateLimit` nas configurações do daemon. Os valores padrão são 3.000 requisições por cliente e 6.000 no total por janela de 60 segundos. Trocar de transporte ou abrir outra aba consome a mesma cota. A configuração legada `httpRateLimit` abrange ambos os listeners. Se ambas as configurações existirem, `requestRateLimit` tem precedência.

O gateway do Console sobrescreve `X-Forwarded-For` e `X-Real-IP` em HTTP e WebSocket. Com o padrão `trustProxy: false`, clientes atrás do mesmo proxy compartilham a cota do endereço de socket desse proxy. Defina `trustProxy: true` apenas quando o acesso aos listeners upstream estiver restrito a esse proxy confiável. O socket Unix administrativo local tem seu próprio limite de acesso do sistema operacional. [Orçamentos de requisição do Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Superfície RPC — serviço `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

O daemon registra `@Service({ name: 'OmnitronDaemon' })` no
barramento Netron. Verificado em
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/src/daemon/daemon.rpc-service.ts).

O daemon verifica estes papéis para cada requisição.

| Papel | Membros | Métodos |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Leitura do plano de controle | `viewer`, `operator`, `admin`, `service_role` autenticado | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| Operação do plano de controle | `operator`, `admin`, `service_role` autenticado | `getEnv` (valores mascarados), `attestApplicationOwner` |
| `operator` | `operator`, `admin` | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin` | apenas `admin` | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anônimo | qualquer um com acesso ao socket | `ping` (allowAnonymous) |

### Métodos, por intenção {#methods-by-intent}

#### Ciclo de vida de aplicações (`operator`) {#app-lifecycle-operator}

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
Ele retorna o `ProcessInfoDto` existente; leia `processes` para verificar as
`instances` observadas do pool selecionado e o valor inalterado de `declaredInstances`. O redimensionamento dura até a
reinicialização e mantém o escalonamento automático habilitado. O proprietário aplica os
limites configurados do pool e precisa anunciar `processPoolResize@1`; um proprietário mais antigo
recusa a operação antes de qualquer alteração. Essa capacidade opcional não impede uma atualização do
backend quando o proprietário permanece inalterado.

`restartAfterChange` é a operação automática de atualização de código-fonte usada pelo modo
watch do SDK. Informe o nome canônico da aplicação, a geração e a revisão de
declaração observadas em `getWatchStatus()`. O proprietário de execução precisa anunciar
`sourceRefresh@1`; ele recusa vínculos obsoletos, monitoramento desabilitado e aplicações de
release fixado antes de reiniciar. A resposta é o
`SourceRefreshReceipt` exato do proprietário: `{ process, source }`. `process` confirma uma nova
geração online; `source` traz essa mesma geração com seu `name`, `directory` e
`definitionRevision`. Uma leitura posterior de inventário não deve substituir essa
confirmação. Um build bem-sucedido por si só não comprova que uma aplicação
o carregou. As sondas de integridade da aplicação permanecem separadas do recibo de atualização.

#### Inspeção (`viewer`) {#inspection-viewer}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Evidências de artefatos instalados por aplicação |
| `getDependencyGraph({ name })`                                  | Objeto de grafo                  |
| `inspectSourceWatch({ name })` | A observação atual de código-fonte da aplicação e o último recibo do proprietário |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspeção de proprietário e ambiente {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` retorna o
carimbo de build limpo do proprietário observado. O nó verifica sua concessão (lease) ativa do
controlador. Para um proprietário legado, ele verifica o processo supervisionado e o runtime selado
antes de verificar a concessão novamente. A consulta normal de status não realiza varredura em disco.
Consulte [admissão de release de aplicação](./releases.md#build-and-inspect).

`getEnv({ name })` retorna os valores de ambiente mascarados. `revealEnv({ name })`
exige um administrador e libera os valores em texto claro somente depois que o banco de dados de auditoria
confirma a gravação. Um nó sem armazenamento de auditoria ainda pode retornar os valores mascarados.

#### Controle de monitoramento (`operator`) {#watch-control-operator}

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

#### Infraestrutura de RPC (`admin`) {#rpc-plumbing-admin}

| Método                                                          | Retorno                          |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (o que quer que o método chamado retorne) |

`exec` é por onde `omnitron exec api users findById u_42` é
roteado. Ele é **restrito a administradores** — invocar métodos arbitrários em uma
aplicação gerenciada é uma operação privilegiada.

## Fluxo de autenticação {#auth-flow}

A autenticação é intencionalmente dividida entre os transportes:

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
gravar no socket, o daemon confia na requisição. TCP e HTTP
sempre exigem JWT.

## Cliente do daemon — `daemon-client.ts` {#daemon-client--daemon-clientts}

A API de operador expõe o cliente local tipado por meio de
`@omnitron-dev/omnitron/operations`. Ele se conecta ao socket Unix do proprietário
do daemon e tem a mesma autoridade que a CLI local. Mantenha-o no host
operador, não em código de navegador.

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

Os clientes locais e os clientes TCP de frota compartilham o gerenciamento do ciclo de vida da conexão. Chamadas
concorrentes compartilham uma única tentativa de conexão; handles de serviço retidos se reconectam após
a substituição do backend. Conexão, acessibilidade e encerramento têm limites
separados. Uma resposta perdida em trânsito rejeita a chamada sem repeti-la. Consulte
[clientes RPC de longa duração](./backend-handoff.md#long-lived-rpc-clients) antes de
atualizar uma aplicação que retém um cliente entre substituições do backend.

## Reinicialização automática e backoff {#auto-restart-and-backoff}

As aplicações herdam as configurações `supervision` do ecossistema. Substitua-as para
uma aplicação específica com `apps[].restartPolicy`. Por padrão, até cinco reinicializações automáticas
podem ser iniciadas em uma janela móvel de 60 segundos. A primeira nova tentativa aguarda 1 s. Novas
tentativas posteriores na mesma janela usam backoff exponencial de até 30 s.
Defina `maxRestarts: 0` ou `enabled: false` na política de reinicialização da aplicação para
desabilitar tentativas automáticas.

Se um script clássico esgotar suas tentativas e falhar novamente, o proprietário o marca como
`crashed`, emite `app:escalated` e aguarda dez minutos antes de tentar novamente
com uma nova cota. Para processos filhos supervisionados pelo Titan, uma cota esgotada
encerra a recuperação automática desse filho. Uma falha crítica de um filho escala
para o seu supervisor.

Use `omnitron stop <app>` durante o backoff ou o período de espera (cool-down) para cancelar a
inicialização pendente. A aplicação permanece parada até que um novo início seja solicitado. Quando estiver pronto, execute
`omnitron start <app>`. Para uma stack parada, use
`omnitron stack start <project> <stack>` para restaurar suas aplicações juntas.

## Cenários de falha {#failure-scenarios}

| Cenário                                        | O que o daemon faz                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------------------- |
| Aplicação clássica encerra durante uma parada solicitada | Marca a aplicação como parada                                       |
| Aplicação clássica encerra inesperadamente     | Registra o encerramento e aplica a política de reinicialização configurada    |
| Processo filho trava (sem heartbeat)           | A sonda de integridade falha; reinicia após o período de carência             |
| O próprio daemon trava                         | systemd / launchd reinicia o processo; o estado SQLite persistido é reidratado |
| PID do arquivo de bloqueio está ativo, mas o daemon travou | `omnitron kill` remove o bloqueio à força                        |
| Dois `omnitron up` disputam em paralelo        | O segundo perde o bloqueio de PID; encerra com erro                           |
| Falha de armazenamento ao persistir o estado   | Registra log em nível de erro; o estado em memória continua; o próximo flush tenta novamente |
| Disco cheio                                    | A persistência de estado e os logs falham explicitamente                      |
| Divisão de cluster (cluster.enabled)           | Ambos os lados podem eleger um líder; um `step-down` manual resolve           |

## Manual operacional {#operating-runbook}

| Objetivo                                              | Comando                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| O daemon está ativo?                                  | `omnitron ping`                                                                            |
| O que está em execução agora?                         | `omnitron status` / `omnitron --json status`                                               |
| Forçar encerramento                                   | `omnitron down` (ordenado) ou `omnitron kill` (forçado)                                    |
| Aplicar política de inicialização alterada do daemon  | Prepare e revise uma [substituição do backend](./backend-handoff.md) ou agende uma reinicialização |
| Ver quem detém o lock                                 | `cat ~/.omnitron/daemon.pid`                                                               |
| Inspecionar estado de substituição/recuperação        | `omnitron backend status`                                                                  |

Não exclua `daemon-state.db` para reiniciar um processo. Esse banco mantém registros
de projetos e nós, a intenção de execução e o índice de backups. Excluir `secrets.enc`
destrói o cofre do provedor de arquivos. Recupere esses armazenamentos somente a partir
de um backup verificado, com um plano revisado de perda de dados e reversão. Use os
comandos normais de ciclo de vida de aplicações e stacks para alterar processos.

## Antipadrões {#anti-patterns}

- **Editar o banco de estado do daemon manualmente.** O estado persistido fica
  em um banco SQLite (`~/.omnitron/data/daemon-state.db`), não em um
  arquivo JSON editável à mão. O esquema pode evoluir; mexer diretamente nele
  expõe você ao risco de quebrar a próxima reinicialização. Prefira usar a CLI
  para conduzir alterações de estado.
- **Executar dois daemons apontando para o mesmo `~/.omnitron/`.** Eles
  disputam o lock. Vários daemons precisam de diretórios home
  diferentes.
- **Expor a porta TCP sem um segredo JWT.** Qualquer pessoa que alcance
  a porta pode, no mínimo, inspecionar e, com os papéis padrão, operar ou
  administrar. Configure a autenticação antes de abrir a porta `9700`.
- **Tratar `kill` como rotina.** O encerramento forçado ignora o desligamento
  ordenado — logs pendentes podem ser perdidos e processos filhos podem ser
  adotados pelo init. Use `down` primeiro.
- **Remover o arquivo de lock enquanto o daemon está em execução.** Causa
  um estado inconsistente no qual dois daemons podem ser iniciados em seguida.

## Atualizando um runtime a partir do código-fonte {#updating-a-source-runtime}

No modo acoplado, o daemon supervisiona diretamente os processos das aplicações.
Substituí-lo exige uma janela de manutenção controlada. Um proprietário residente
consegue manter as aplicações em execução durante uma atualização de backend.
Verifique o modo de execução informado antes de escolher o
[procedimento de transferência](./backend-handoff.md).

1. Registre o build ativo, as stacks habilitadas, os estados das aplicações e os
   IDs de processo dos nós remotos. Salve a configuração do daemon, o banco de dados
   de contas, o registro de projetos, as dependências de runtime e os builds
   necessários para reversão. Preserve os volumes de dados persistentes e os
   registros de experimentos existentes.
2. Compile e valide a revisão de destino separadamente. Use a versão exata de
   `packageManager` do repositório e teste as dependências nativas com o executável
   do Node usado pelo serviço instalado. Mantenha o gerenciador de pacotes em um
   caminho permanente disponível para esse serviço.
3. Descarregue o supervisor do sistema operacional antes de substituir um checkout
   monitorado. Aguarde o encerramento dos processos das aplicações sob sua gestão.
   Faça fast-forward em cópias de trabalho limpas e instale a partir dos lockfiles
   verificados; preserve outras branches e a configuração local.
4. Instale o adaptador e o Titan de cada aplicação de código-fonte a partir do
   respectivo lockfile congelado. Eles devem resolver para um único pacote Titan
   físico. O daemon pode usar seu próprio SDK. Verifique as capacidades do
   proprietário ativo ao atualizar uma instalação mais antiga. Implantações
   publicadas usam seus artefatos de framework fixados.
5. Compile o daemon e o Console a partir da mesma revisão e, em seguida, restaure
   a supervisão do sistema operacional. Compare cada stack habilitada e seus
   processos filhos com a linha de base salva. Um daemon que responde não significa
   que suas aplicações já terminaram de iniciar.
6. Recarregue o Console e verifique os [controles de acesso](./access.md), a
   [identidade do host SSH e sessões](./terminal.md), a saúde das aplicações e os
   registros de auditoria. Confirme que os processos dos nós remotos permanecem
   inalterados em uma atualização local.

Mantenha intactos os manifestos imutáveis de experimentos quando suas árvores de
pacotes registradas estiverem indisponíveis. Recupere o ambiente original ou crie
um experimento registrado separadamente; alterar hashes antigos invalidaria sua
reprodutibilidade.


### Transferência de execução: fronteira arquitetural {#execution-handoff-architecture-boundary}

No modo acoplado, o daemon de controle detém os supervisores do Titan PM, os canais
IPC de fork, as threads worker e o roteamento de aplicações. Workers de fork
encerram quando o processo pai desconecta; o watchdog de encerramento do processo
pai e o janitor de inicialização a frio impõem essa propriedade. Apenas desabilitar
`stopAll` ou reutilizar PIDs resultaria na perda de workers no próprio processo ou
na criação de processos não gerenciados.

No modo residente, um proprietário de execução supervisionado separadamente usa o
Titan PM para gerenciar processos de aplicações, threads, política de reinicialização,
captura de logs, métricas e o registro de processos filhos durante substituições de
backend. O Omnitron mantém a orquestração de projetos e o RBAC, comunicando-se por
meio de Netron RPC local autenticado. Um socket privado e uma identidade persistente
do host precisam ser verificados antes que um controlador possa se conectar; a mera
existência de um PID não comprova identidade.

A transferência de propriedade exige uma época de isolamento (fencing epoch)
monotônica e um único gravador ativo. Prepare o novo controlador, reconcilie sua
configuração desejada com o registro real do host e, em seguida, transfira o lease
de gravação de forma atômica. Os comandos carregam a época e a identidade da
operação; o host rejeita gravadores antigos e deduplica novas tentativas. Uma
indisponibilidade do controlador mantém o trabalho existente supervisionado, enquanto
novas mutações param até que a autorização e a propriedade possam ser verificadas.
A telemetria conta com um buffer limitado e observável e é retomada com confirmações,
em vez de sofrer perda silenciosa.

Use o [procedimento de transferência do backend](./backend-handoff.md) para
inspecionar capacidades, preparar o candidato, trocar controladores e verificar a
reversão. A migração de workers acoplados existentes exige uma reinicialização
controlada; apenas workers que já pertencem ao host de execução conseguem sobreviver
a atualizações posteriores do daemon de controle. Runtimes imutáveis de aplicações e
registros de experimentos devem permanecer separados das atualizações do controlador.

## Veja também {#see-also}

- [Arquitetura](./architecture.md) — onde o daemon se encaixa no
  cenário geral
- [Orquestrador](./orchestrator.md) — para quem o daemon repassa as aplicações
- [Referência de serviços](./services-reference.md) — todos os 19 serviços RPC
- [CLI](./cli.md) — todos os comandos que se comunicam com este daemon
