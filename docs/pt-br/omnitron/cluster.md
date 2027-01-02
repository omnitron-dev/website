---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron multinó — eleição de líder, replicação de estado e operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas
coordenam esses nós: **cluster** (eleição de líder e consistência do
plano de controle) e **frota** (inventário de nós e consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular — nada
disso é executado sem `cluster.enabled: true` ou nós de frota
registrados.

Verificado em relação a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para uma introdução visual ao owner, ao guardian, à topologia de nós e à
terminologia do Console, comece pelo [guia de arquitetura](./architecture.md).

## Dois papéis, duas camadas {#two-roles-two-layers}

| Camada | Conceito | ID do serviço |
| ------ | -------- | ------------- |
| Cluster | Líder / seguidor entre um pequeno conjunto de daemons | `OmnitronCluster` |
| Frota | Inventário de nós, operações de frota entre nós | `OmnitronFleet`, `OmnitronNodes` |
| Sincronização de estado | Replicação em lote de daemon para daemon | `OmnitronSync` |

Um daemon com `role: master` é o plano de controle. Um daemon com
`role: slave` é executado de forma autônoma e sincroniza de volta com o
master via `OmnitronSync`. A coordenação opcional de cluster observa o
detentor atual da concessão (lease) no banco de dados via `OmnitronCluster`;
ela não transfere automaticamente a titularidade das aplicações.

## Quando usar cada um {#when-to-use-what}

| Configuração | O que usar |
| ------------ | ---------- |
| Máquina única, sem necessidade de alta disponibilidade (HA) | Nenhum — padrão `role: master`, sem cluster |
| Várias máquinas, sem conceito de líder (cada daemon independente) | Frota — registre os nós e consulte entre eles |
| Vários controladores exigindo uma observação compartilhada de autoridade | Coordenação opcional de lease no PostgreSQL; efeitos externos ainda exigem fencing no destinatário |
| Multirregião com bordas autônomas sincronizando com um master central | Frota + padrão de papéis master-slave (sem necessidade de cluster) |

## Coordenação autoritativa no PostgreSQL {#postgresql-authoritative-coordination}

O `LeaderElection` agora usa o provedor opcional
`@omnitron-dev/titan-database/coordination`. Uma linha em
`titan_database_leases` registra a identidade do controlador, uma nova
encarnação para cada ciclo de vida do processo, uma época decimal durável e a
expiração medida pelo PostgreSQL. A migração `016_cluster_lease` cria essa
tabela por meio da fachada de migração do Omnitron. O provedor não cria tabelas
durante a inicialização.

Isso substitui a antiga implementação de eleição entre pares. `requestVote` e
`leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se
anunciar como líder, alterar um mandato ou suprimir eleições. Todos os métodos
RPC de cluster restantes exigem autoridade autenticada.

A aquisição e a renovação fazem commit de forma síncrona. Os concorrentes são
serializados pela mesma linha do banco de dados; liberar uma lease preserva a
época em vez de excluí-la. Um novo detentor recebe uma época maior. Uma
concessão expirada não pode ser renovada, e um detentor antigo não pode liberar
a lease do seu sucessor. Strings decimais preservam épocas acima do intervalo
de inteiros seguros do JavaScript.

O PostgreSQL fornece [inserção com detecção de conflitos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueio de linhas](https://www.postgresql.org/docs/current/explicit-locking.html) e
[o relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política
de recuperação/failover deve preservar as épocas confirmadas. Trata-se de uma
coordenação apoiada em banco de dados, não de um quórum Raft independente nem
de um log replicado de comandos do Omnitron.

### Autoridade e contenção de efeitos (fencing) {#authority-and-effect-fencing}

Um worker admite a parada de uma stack gerenciada somente após verificar a
assinatura Ed25519 do controlador e ler a lease atual no primário gravável do
PostgreSQL. O plano assinado vincula o cluster e o nó registrados, o projeto e a
stack de origem, a revisão do owner, as gerações das aplicações, os IDs
imutáveis de contêiner e a expiração. O worker armazena a maior época aceita em
seu estado durável. Ele verifica a autoridade novamente entre o encerramento
das aplicações, a desativação da infraestrutura e a remoção dos contêineres. Uma
lease perdida pode deixar uma parada parcial. Inspecione o resultado por nó e
obtenha um novo plano junto ao líder atual antes de continuar. O trabalho
admitido antes de uma transferência pode ser concluído. Um nó inacessível
permanece sem confirmação.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação do
PostgreSQL. O protocolo do destinatário oferece suporte a `stack.stop` e
`stack.resume-installed`. A recuperação vincula a última parada do nó, as
gerações das aplicações, a release retida, a configuração de inicialização e o
posicionamento a uma nova operação assinada. Cada nó verifica a lease ativa
antes de abrir seu owner e antes de despachar cada inicialização. Uma
inicialização já admitida pode terminar durante uma transferência de liderança.
Inicializações posteriores exigem autoridade vigente. Um plano de recuperação
tem uma janela de admissão de cinco minutos. Novas implantações e o
provisionamento de infraestrutura precisam de adaptadores de destinatário
separados. Veja [Retomar aplicações instaladas](./projects.md#resume-installed-applications).
O failover com estado precisa adicionalmente de um bloqueio de contenção
(fence) aplicado pelo serviço de dados. Veja os
[critérios de entrega](./release-readiness.md).

O controlador limita a validade local a partir de **antes** da sua requisição ao
banco de dados, usando tempo monotônico e uma verificação de expiração pelo
relógio de parede para suspensão do host (e consultando
`NodeLease.authorizeRenewal` antes de estender uma lease). Uma resposta atrasada
não pode iniciar um novo ciclo de vida completo. Falha no banco de dados, perda
de renovação ou confirmação expirada torna o controlador um seguidor. Requisições
pendentes não podem reativá-lo após o desligamento ou uma renúncia solicitada
pelo operador.

### Registrar um controlador ou worker {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de
autoridade compartilhado. Configure o ambiente do serviço do daemon com
`OMNITRON_CLUSTER_DATABASE_URL`. Conceda aos controladores `SELECT`, `INSERT` e
`UPDATE` em `titan_database_leases`. Os workers exigem apenas `SELECT`.
Conexões remotas exigem `sslmode=verify-full`. Use uma política de failover de
banco de dados que preserve as gravações de lease confirmadas.

Defina os campos a seguir no arquivo privado `$OMNITRON_HOME/config.json` da
instância. Use o mesmo ID de cluster entre os participantes e um ID de
destinatário único e estável por instalação. Fixe o `nodeId` correspondente de
cada destino em sua topologia de stack. O endereço de um nó pode mudar de forma
independente da identidade que aceitou uma alocação.

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

Os dois campos de temporização são opcionais. Cada lease deve cobrir pelo menos
três intervalos de heartbeat. Os controladores também precisam de uma identidade
local de frota para a eleição. O registro durável de um worker rejeita uma
configuração ausente ou uma identidade diferente na reinicialização. Frotas
comuns com um único controlador podem usar o modo desabilitado padrão.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticação | Efeito |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin ou serviço do plano de controle | Coordenação, motivo da autoridade, época, líder observado e validade da lease |
| `stepDown()` | administrador | Rebaixa localmente, libera esta época e aguarda um intervalo de lease antes de disputar novamente |
| `isLeader()` | viewer/operator/admin ou serviço do plano de controle | Indica se este controlador possui atualmente uma concessão recente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
as operações de destinatário suportadas por este backend em `fencedOperations`.
Use `omnitron --json cluster status` em automações. `participant` distingue
entre um controlador, um worker registrado e um daemon standalone. Os workers
informam sua identidade registrada. Um par legado sem o serviço de diagnóstico
resulta em participação desconhecida e código de saída diferente de zero na
CLI. A verificação prévia de recuperação avalia separadamente as capacidades do
owner do processo e as evidências retidas.
`term` é uma string decimal de época, ou `null` quando nenhuma autoridade foi
observada. Uma observação expirada não possui `leaderId`. O antigo campo
`votedFor` foi removido. A CLI reporta a mesma autoridade e os mesmos motivos
retornados ao diagnóstico de nós do Console.

Se a liberação de uma lease não puder ser confirmada, a renúncia informa
falha; o controlador local permanece rebaixado e a lease no banco de dados
expira normalmente. Ele nunca afirma que outro controlador já assumiu. O
desligamento do processo também invalida resultados pendentes de aquisição ou
renovação antes de liberar a autoridade.

### Limite de atualização {#upgrade-boundary}

Prepare a expansão aditiva do esquema e mantenha um artefato de rollback
verificado antes de substituir um backend. Os processos master/slave existentes
não precisam ter a coordenação de cluster habilitada. Não misture controladores
com eleição entre pares legada e controladores baseados em lease em um plano de
controle habilitado: desabilite a eleição legada em todos os seus participantes
antes de admitir o novo modo de coordenação. Essa mudança por si só não
transfere cargas de trabalho em execução nem comprova que um failover com
estado seja seguro.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do
cluster é concluída com êxito em um controlador. O rastreador expõe auxiliares
de comparação e sincronização. A distribuição automática de arquivos de
ecossistema entre controladores não está integrada à inicialização do daemon.
Provisione declarações revisadas em cada controlador de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Diferente de clusters. Uma frota é qualquer conjunto de nós registrados;
eles não precisam de eleição de líder.

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `listNodes()` | viewer | Todos os nós de frota registrados |
| `getNode({nodeId})` | viewer | Um nó por ID |
| `getSummary()` | viewer | Saúde agregada e contagens |
| `registerNode(registration)` | operator | Adiciona um nó à frota |
| `removeNode({nodeId})` | operator | Remove o nó |
| `setRole({nodeId, role})` | operator | Promove / rebaixa o nó |
| `drainNode({nodeId})` | operator | Aplica uma retenção de posicionamento no endpoint (`{ success, drainRevision }`); os processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | operator | Remove a retenção de posicionamento quando o heartbeat do nó estiver recente (`<= 30s`) e `drainRevision` corresponder |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Remove a retenção de posicionamento em um nó offline e o marca como offline |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` também reporta `drainingNodes` junto às contagens de nós
online/offline. A drenagem aplica uma retenção de admissão nesse endpoint exato
(`host` sem diferenciar maiúsculas de minúsculas + `port`), de modo que novos
posicionamentos o ignorem enquanto as cargas de trabalho em execução
permanecem online até serem explicitamente migradas ou paradas.

### Disponibilidade da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo de
verificação de integridade configurado. A saúde remota e a conectividade vêm de
verificações nos nós registrados e de observações autenticadas da malha (mesh).
Um chamador não pode atualizar a disponibilidade de um nó arbitrário apenas
informando seu ID.

O limite de detecção de offline da frota é definido por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(padrão `90_000 ms`).

## `OmnitronNodes` — gerenciamento estendido de nós {#omnitronnodes--extended-node-management}

O serviço de frota mantém o registro ativo; o `OmnitronNodes` mantém o
**inventário registrado** (nós declarados, credenciais SSH e histórico de
integridade). Eles se sobrepõem, mas atendem a propósitos diferentes.

Principais categorias de métodos:

- **Inventário**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Conectividade**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Histórico**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuração de verificações**: `getCheckConfig`, `setCheckConfig`
  (timeouts de ping/SSH/omnitron).
- **Implantação e registro no Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation`, além de operações de
  entrega, pré-visualização, transição e pares de usuários (56 métodos públicos
  no total).

### Barras de disponibilidade {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna o histórico de
integridade agrupado em intervalos de tempo. A aplicação web usa esse resultado
para exibir as barras de disponibilidade em verde, amarelo e vermelho.

| Parâmetro | Padrão (método RPC) |
| --------- | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por intervalo) |

Cada intervalo reporta a disponibilidade de ping / omnitron como um percentual
de `0.0–1.0`. (O worker do monitor de integridade do daemon mantém uma janela de
retenção maior — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — mas
esses parâmetros controlam o armazenamento das verificações, não o janelamento
padrão deste método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

O mecanismo de replicação master-slave. Os slaves coletam localmente métricas, logs, traces e eventos de alerta. O master busca lotes pela conexão autenticada do Netron a cada 15 segundos, faz a ingestão e, em seguida, confirma os IDs aceitos, duplicados ou explicitamente descartados. Entradas que falham permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado do slave: extrai dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs atomicamente e registra seu resultado como confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos da fila, histórico durável de recibos, progresso contíguo e perdas registradas |

Para o histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation` por meio da [reconciliação do controlador](#reconcile-historical-metric-receipts). Os métodos exclusivos para máquina `issueAlertDrill` e `inspectAlertDrill` fornecem o lado do worker no [exercício de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec até o daemon e apresenta seu bearer token apenas ao listener de loopback numérico. Uma porta TCP pública acessível, por si só, permite somente uma verificação de disponibilidade (liveness probe). O discador de malha integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo peer do Netron 30 segundos antes da expiração, consolidando chamadas concorrentes e leituras de heartbeat. O túnel SSH e as operações em execução permanecem ativos. O nó verifica de forma independente a identidade assinada e sua expiração em cada invocação.

A renovação de credencial tem um prazo limite de dez segundos. Em caso de falha, o envio da operação em espera é impedido e uma reconexão é feita com uma credencial nova; mutações da aplicação não são reexecutadas. Uma assinatura rejeitada limpa o segredo de assinatura do nó armazenado em cache, enquanto um timeout de transporte não indica que o segredo está incorreto. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem incluir dados da credencial. A CLI e o Console distinguem uma identidade expirada de uma conexão autenticada saudável.

Atualize o master antes dos nós ao introduzir expiração de token por chamada: masters mais antigos não conseguem renovar a identidade de um peer admitido. Um discador personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após a expiração. Uma conexão simples não autenticada pode verificar disponibilidade, mas não pode replicar.

A autenticação da malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping comprova acessibilidade. Ler a versão de uma release para admissão, consultar uma caixa de saída (outbox) e emitir comandos exigem, todos, o peer autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon tornam esse endereço indisponível para controle até que o registro seja inequívoco.

Implantações de stack usam o mesmo host, a mesma porta e o mesmo ID de nó opcional registrados para o daemon na malha. Uma falha no registro ou no trust store interrompe a implantação antes do envio via SSH.

Para o bootstrap via SSH, compare a impressão digital (fingerprint) observada do host com uma cópia confiável independente antes de aprová-la. A automação usa o pin registrado para o host, a porta SSH e o usuário exatos. Sem um pin, o Xec exige uma entrada correspondente já existente no `known_hosts` da conta do controlador. Uma máquina nova precisa de uma decisão explícita de confiança antes de receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuração de sincronização — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Projetado para replicação **eventualmente consistente**:
- Os slaves armazenam em buffer as categorias de dados habilitadas no SQLite WAL local com `synchronous=FULL`. O limite de bytes configurado pode descartar (evict) as entradas não entregues mais antigas; essas perdas são registradas.
- A coleta pelo master é retomada após reconexão autenticada; entradas com falha permanecem em buffer.
- Novas tentativas de conexão usam backoff exponencial; os processos da aplicação continuam de forma independente.
- Lotes idempotentes — seguros para novas tentativas.
- Resolução de conflitos: o timestamp do master prevalece para configuração; os dados dos slaves são apenas de acréscimo (append-only).

### Fluxo de sincronização {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

Se o master estiver offline, as aplicações dos slaves continuam de forma independente. A replicação retém os dados até o limite de buffer configurado. Quando o master retorna, os dados pendentes são escoados nas varreduras subsequentes; o status também preserva evidências de qualquer perda.

### Lendo conexão, backlog e entrega separadamente {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e os detalhes do nó no Console usam a mesma interpretação por meio do ponto de entrada seguro para navegadores `@omnitron-dev/omnitron/sync-reading`:

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

Um canal RPC conectado comprova acessibilidade, não replicação. Um status atualizado é necessário antes que o master reporte progresso. Uma fila vazia está escoada; uma confirmação recente com uma fila recente indica que está acompanhando em dia. Dados pendentes antigos indicam recuperação de atraso, e uma fila sem confirmação recente indica atraso. As durações são medidas no nó de origem para que desvios de relógio entre hosts não criem atraso fictício.

Nós novos reportam o número exato de bytes de payload em UTF-8. `bufferSize` abrange payloads pendentes; `retainedBufferSize` também inclui entradas liberadas que aguardam retenção. Nenhum dos dois representa o tamanho do SQLite, de seus índices ou do WAL no sistema de arquivos. Um singleton mantido por triggers transacionais, somado a buscas indexadas, fornece o status sem varrer toda a fila a cada consulta. Esquemas legados usam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou remoções por limite (evictions) |
| `committedThrough` | Recibos duráveis e contíguos de payload a partir de `firstTrackedId`; para em uma entrada pendente, não verificada ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco de dados ou por reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas rejeitadas permanentemente e liberadas após o registro da recusa |
| `unverifiedRows` | Entradas liberadas sem comprovação durável de payload |
| `evictedRows` | Entradas não entregues removidas pelos limites locais do buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | Valores posteriores de `verifiedRows`, `restoredRows`, `lastReconciledAt` e escopo da comprovação (`master` ou `source`) |

Uma contagem zero de `unverifiedRows` cobre esta época registrada a partir de `firstTrackedId`. Linhas mais antigas em buffer podem ter `syncOutcome = NULL` porque o receptor delas é anterior à contabilização de recibos. Essa ausência não comprova persistência nem perda; elas ficam fora dessa fronteira de reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings, preservando a precisão de inteiros. Uma fronteira anterior à primeira entrada rastreada indica que nenhum recebimento em sequência ininterrupta foi validado até o momento. Cada contador refere-se à época de rastreamento indicada. As perdas continuam visíveis mesmo quando a fila fica vazia; uma reinicialização ou execução de retenção não deve apagá-las.

O master persiste o resultado de cada recibo na mesma transação que seus dados. Uma resposta perdida e um lote repetido preservam esse resultado: um descarte anterior nunca vira uma duplicata confirmada. Se o registro de um descarte falhar, a origem mantém essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas são gravadas por meio do adaptador PostgreSQL do Titan nessa mesma transação. Recibos bem-sucedidos comprovam, portanto, que tanto o payload quanto sua entrada no registro (ledger) passaram por commit. O timestamp original da medição e o nó de origem autenticado são preservados.

Em daemons slave atualizados, o adaptador SQLite do Titan grava o histórico de gráficos e a caixa de saída (outbox) de replicação em uma única transação. Uma falha na gravação da outbox reverte ambas as operações; novas tentativas com os mesmos IDs de amostra não enfileiram duplicatas. Isso substitui a marca d'água de polling que podia ignorar amostras atrasadas. A retenção de gráficos nunca remove entradas não entregues da outbox.

Entradas históricas em `unverifiedRows` não são promovidas automaticamente por uma atualização. Um destino mais antigo em memória pode ter recebido valores sem persistir suas amostras originais. Nós mais antigos podem receber novos recibos duráveis imediatamente, mas precisam da própria atualização de backend para obter a outbox local atômica. Os limites de buffer e os contadores de perdas conhecidas continuam se aplicando; consulte [diagnósticos de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas liberadas e retidas. Adicione `--restore` quando a intenção for reparar o histórico identificado. As páginas são limitadas por quantidade de entradas e por bytes, fixam a época e a fronteira de origem e retornam um cursor por keyset. A coleta e a replicação normais continuam de forma independente.

Uma amostra só corresponde quando o nome da métrica, a aplicação, o nó de origem, os rótulos, o timestamp original e o valor coincidem. Gráficos reamostrados não são amostras exatas da origem. Reutilizar uma identidade com conteúdo diferente faz a transação falhar. O histórico ausente é restaurado usando a mesma identidade estável de amostra e o adaptador PostgreSQL do Titan da ingestão normal. Restaurar um ponto antigo não substitui o valor mais recente de um gauge.

O diário (journal) `sync_reconciliations` do master registra uma nova comprovação `present` ou `restored`, o hash do payload, a identidade da amostra, a época de origem, o resultado original no ledger, o ID do recibo e o horário de verificação. As amostras restauradas, as comprovações e os contadores resumidos passam por commit em conjunto. A declaração original `sync_ingested` é preservada: um reparo hoje não comprova que o receptor legado tenha gravado os dados na entrega original.

Na origem, a comprovação deve corresponder ao payload imutável ainda retido e à época. Seu diário, o decremento de `unverifiedRows` e o incremento de `committedRows` passam por commit em uma única transação SQLite WAL/FULL. A confirmação reserva o escritor do SQLite antes de ler o snapshot da origem, de modo que a ingestão simultânea em tempo real não invalide uma promoção adiada de leitura para escrita. Os valores originais de `syncOutcome` e `syncedAt` permanecem inalterados. Páginas repetidas e respostas perdidas não podem contabilizar nem restaurar uma entrada duas vezes. Em caso de falha, tente novamente com o mesmo cursor; não é necessário redefinir a fila nem restaurar o banco de dados. Outras categorias, payloads podados, entradas rejeitadas, conteúdo conflitante e outra época não podem ser certificados por esse caminho de recuperação de métricas.

O diário opcional tem seu próprio histórico com checksum em `sync_reconciliation_migrations`, usando o executor público de migrações do Omnitron por meio do Titan/Kysera. Ele adiciona duas tabelas e deixa o registro principal inalterado. Um worker revisado e compilado com o mesmo código pode reconciliar um nó mais antigo em paralelo ao seu daemon em execução, sem alterar a propriedade das aplicações nem as unidades de serviço. Fixe a versão e verifique o worker, use as dependências nativas existentes do nó e teste primeiro a reabertura do banco de dados com o runtime mais antigo. A CLI normal usa RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados que já passaram por commit e foram removidos pela retenção não são ressuscitados silenciosamente. Uma comprovação registra um commit passado, não retenção indefinida de payloads nem disponibilidade de réplicas/backups. Os diários de comprovação retêm hashes e identidades de forma independente da retenção de gráficos e filas, sem armazenar payloads completos. Enquanto houver qualquer lacuna histórica não resolvida ou perda registrada, a fronteira contígua permanece conservadora e pode ficar no seu limite anterior. Ela só avança além dessa incerteza quando todas as lacunas forem resolvidas e nenhuma perda conhecida restar. A CLI e o Console distinguem as contagens verificadas/restauradas do histórico não resolvido; um diário de comprovação ilegível permanece como um erro diagnóstico explícito.

### Histórico antes dos recibos de entrega {#history-before-delivery-receipts}

Os dados anteriores a `firstTrackedId` não possuem prova original durável de entrega. O comando comum `node reconcile` permanece deliberadamente dentro da fronteira rastreada. Uma auditoria separada de histórico retido pode estabelecer o que existe agora sem reescrever as afirmações originais nem recuar essa fronteira.

Use esta ordem ao recuperar o histórico legado:

1. Preserve snapshots consistentes do SQLite em seus nós de origem antes que a retenção da fila remova mais evidências. Inventarie snapshots mais antigos e backups do PostgreSQL; exclua bancos de dados de validação e registros sintéticos de smoke test.
2. Verifique as identidades sobrepostas de origem em relação ao seu conteúdo completo. Una snapshots repetidos pela sequência original do buffer ou pelo UUID do log. Registre os hashes dos arquivos de origem, os limites de tempo exatos, as contagens de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas limitadas em relação ao destino. Uma métrica deve corresponder ao seu nome, valor, timestamp e rótulos normalizados originais. Um gauge reamostrado não é uma medição original. Logs antigos do SQLite retinham milissegundos em vez da sequência transmitida em microssegundos: compare na precisão retida, incluindo todos os campos estruturados e o número de registros iguais.
4. Restaure apenas os registros elegíveis ausentes. `reconcileHistoryPage` usa o adaptador de transação PostgreSQL do Titan; payloads, provas de página e contadores de progresso são confirmados juntos com configurações duráveis do PostgreSQL. Mantenha o transporte autenticado, o runtime nativo e os orçamentos de memória/página explícitos no worker de manutenção revisado. O daemon nunca instala nem executa um implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve os snapshots e o relatório de auditoria, incluindo qualquer intervalo não resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes dos snapshots de banco de dados. Preserve os arquivos originais em seu host, incluindo um intervalo fixo de bytes para arquivos ativos. Importe apenas registros com um timestamp absoluto confiável e uma identidade de evento inequívoca. Verifique tanto o conteúdo estruturado completo quanto o horário e a mensagem do evento existente antes de inserir: uma divergência de metadados é um caso explicitamente não resolvido, não permissão para adicionar uma duplicata ou sobrescrever a linha antiga. Mantenha linhas sem data e registros multilinhas incompletos arquivados; uma contagem de linhas físicas não é uma contagem de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidências adicionais de identidade. Por exemplo, dois registros adjacentes de ciclo de vida podem indicar valores diferentes de `workerId` no mesmo milissegundo. Compare as linhas originais, seus hashes e todos os campos armazenados antes de tratá-los como dois eventos. Um valor de metadados diferente por si só não determina se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` e uma `explanation` concisa. A referência deve corresponder a uma origem já verificada no mesmo nó e categoria, com uma contagem positiva e conhecida de lacunas igual à contagem esperada da nova origem. O manifesto original e as provas de página permanecem inalterados. Contagens desconhecidas, fingerprints alterados, recuperações concorrentes e registros expirados não podem fechar uma lacuna. Apenas a transação final com todas as linhas esperadas e a cadeia de hashes correta expõe a prova separada de recuperação. Essas são operações de manutenção revisadas, não uma nova RPC que aceita flags arbitrárias de resolução.

`sync_history_sources` armazena manifestos imutáveis e progresso; `sync_history_pages` armazena hashes de página ordenados e resultados de commit. Seu histórico separado de migrações com checksum usa o runner de Omnitron/Titan/Kysera. As páginas formam uma cadeia de hashes cujo digest final e contagem total de linhas devem corresponder ao manifesto de origem. Uma resposta perdida pode repetir a mesma página; dados alterados, uma cadeia quebrada ou uma identidade conflitante fazem a transação falhar. Uma importação parcial permanece explicitamente parcial. A ingestão normal, os gauges ao vivo, os contadores de origem e a propriedade das aplicações não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico antes dos recibos · cobertura e lacunas** no diagnóstico do nó no Console. Ambos leem o mesmo DTO `history`: limites de tempo de origem, linhas verificadas/esperadas, contagens presentes/restauradas, horário de verificação, precisão de timestamp retida e lacunas explícitas. Uma lacuna recuperada exibe sua explicação, horário de verificação e ID de origem separado em `resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de origem verificado não certifica histórico anterior. Um número desconhecido de linhas ausentes permanece desconhecido; uma fila vazia não pode transformá-lo em zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de métricas recusa pontos além do seu horizonte de histórico. Logs ausentes fora do horizonte de logs selecionado são contabilizados como `expiredRows` e permanecem nos arquivos de origem preservados; eles não são reinseridos apenas para serem expurgados novamente. Provas de commit descrevem uma auditoria em um momento específico, não a retenção permanente de todo payload. Backups de banco de dados podem comprovar de forma independente os UUIDs de log existentes e seu conteúdo completo sem criar uma segunda cópia na tabela ativa.

### Bundles nativos reproduzíveis de nós {#reproducible-native-node-bundles}

Prepare as atualizações do daemon nativo ao lado da versão em execução. Um bundle que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Bundles mais antigos sem lock mantêm seu caminho de instalação, mas suas versões de dependências transitivas não são congeladas. Inclua e valide um lock ao preparar uma implantação repetível na frota.

Instalação e ativação são etapas separadas. A instalação verifica o hash do arquivo compactado, instala em um diretório irmão novo, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo completo de instalação. Isso não repara uma release em execução no local. Dependências nativas devem ser compiladas e testadas em relação ao sistema operacional, à arquitetura e ao runtime Node do destino; um runtime congelado do macOS não é um bundle Linux.

Um daemon que ainda possui processos de aplicação precisa de uma reinicialização controlada para uma atualização completa do nó. Primeiro, capture o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação de framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve as releases, credenciais e dados da aplicação durante o rollback; nunca restaure um banco de dados de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê as declarações de bootstrap em disco das aplicações anteriormente online usando o leitor isolado do candidato, o executável Node que atende o serviço, os argumentos de preload, o diretório de trabalho e o ambiente privado. Uma falha de leitura recusa a transição antes que qualquer processo seja parado ou qualquer dependência seja revinculada; a CLI e o Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado no inventário nem nos recibos de recuperação. Caminhos de bootstrap idênticos são verificados uma única vez, aplicações offline não são importadas e aplicações clássicas continuam cobertas por seus contratos de vinculação e saúde. A leitura tem um prazo total de dois minutos. Isso valida o carregador em relação às vinculações atuais das aplicações; não substitui o teste das vinculações candidatas em cópias isoladas.

Uma leitura de declaração não importa todos os módulos de worker. Antes de trocar o runtime de uma aplicação isolada ou fixada, verifique seu grafo físico completo de dependências npm, bem como os hashes dos pacotes e os addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm, mesmo que o Node tenha um módulo embutido com o mesmo nome; um manifesto que substitui o pacote pelo módulo embutido pode passar em uma verificação de hash e ainda falhar em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto com seus artefatos e rejeite snapshots incompletos antes de parar as aplicações.

Atualize um nó por vez. Verifique a saúde, a autenticação RPC e o progresso de replicação de todas as aplicações anteriormente em execução antes de passar para o próximo nó. Apenas um daemon em execução não satisfaz essa verificação. O [fluxo de handoff do backend](./backend-handoff.md) só fica disponível após uma transição de proprietário residente preparada separadamente; uma atualização normal de bundle não altera silenciosamente a propriedade dos processos nem a conta do sistema.

### Atualizações graduais e substituição de banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo versionado com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra. Novos nós ainda aceitam confirmações antigas, registrando-as como não verificadas. Um worker que apenas envia dados para um receptor personalizado precisa oferecer suporte a pull autenticado antes de atualizar seu controlador. Verifique um status atualizado da malha e um novo recibo antes de avançar a implantação.

Os IDs pendentes existentes permanecem inalterados durante a migração do SQLite. Entradas recém-adicionadas usam uma época de buffer aleatória e persistente e uma sequência na transmissão. Portanto, um novo banco de dados local não pode colidir com os IDs do banco de dados anterior no ledger do master. Um recibo de outra época é recusado. Restaurar um snapshot de banco de dados não equivale a criar um novo banco de dados: restaure todo o seu estado em conjunto e coordene o replay com o master. Não copie tabelas nem redefina sequências manualmente.

As evidências do SQLite usam o runner público de migrações do Omnitron, sustentado por Titan e Kysera. Alterações de esquema e histórico de migrações são confirmados juntos. A migração é aditiva e não possui rollback automático destrutivo. Masters mais antigos podem confirmar lotes de novos nós, mas seus recibos permanecem não verificados. Depois que um nó começa a emitir IDs qualificados por época, fazer downgrade do seu binário exige um plano explícito de compatibilidade: um produtor mais antigo voltaria para IDs numéricos e poderia reenviar uma entrada pendente sob uma chave diferente do ledger. As verificações de compatibilidade do backend cobrem tanto o registro de migrações do master quanto o do nó local. A migração do master `014_replication_receipts` marca os resultados históricos como não verificados porque descartes anteriores não podem ser inferidos de forma confiável. O ledger de deduplicação tem uma janela de retenção; não é um arquivo ilimitado com semântica exactly-once.

## Entregar uma atualização de sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano de
host enquanto seus serviços atuais continuam em execução. Trate a entrega e a
ativação como aprovações separadas. Use uma conta de administrador e mantenha
os IDs de caixa de entrada originais, os digests de manifesto e as revisões
de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem contatar o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão de catálogo local do arquivo original e prova independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID de caixa de entrada local e manifesto para o destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um digest. `install` e `inspect` exigem esse digest e o manifesto original. Os orçamentos de volume pré-transferência e pós-descompactação reservam `runtimeReserveBytes` (1/64 da capacidade, 1–8 GiB) mais arquivo, verificador, código-fonte, cópia e arredondamento em `/root` e `/root/.omnitron-maintenance/runtime/releases`. Recusas de reserva pré-cópia confirmadas registram `runtime-copy-refused` (`copy-refused.json`, auditoria `refused-before-copy`); um slot vazio com resultado desconhecido registra `passive-receiver-vacancy` (`replayAuthorized: false`). Use `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` com um inspetor instalado independente para concluir um receptor passivo não resolvido sem repetir a instalação original. A instalação mantém a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma caixa de entrada local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Mantenha o digest do destinatário retornado por `review`. Use-o para `operator` ou `plan` e para chamadas posteriores de `inbox-status` ou `inspect`. A preparação de catálogo do kernel (`stageCatalogRuntime`) reutiliza o `runtime.tgz` retido de um receptor passivo verificado via stdin sem reenviar bytes idênticos. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a caixa de entrada do **plano**, seu manifesto, a revisão do destinatário e a revisão da seleção nativa. Verifique as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |
| Observar ou selar uma troca direta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` valida prévias de runtime retidas e a inicialização de reversão salva (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` expõe um único diagnóstico limitado `refusal-<hostReview>-<uuid>.json` em caso de falha sem repetir o prepare; `observe-external --review <sha256>` reconcilia uma instalação direta concluída de forma independente em um plano schema-5 não tentado usando o digest do recibo aceito `runtime update status --journal` do host; `system-seal` (ou `xec update seal-deploy`) sela uma preparação direta não confirmada por meio de um operador independente verificado sem iniciar uma substituição. |
| Par do gerenciador de usuário Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Registro somente leitura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), posicionamento de um arquivo de operador do gerenciador de usuário qualificado (`xec host-operator --user-pair`), observação e entrega de um plano `userDeploymentPolicy` schema-1 e execução ou observação do comando residente user-pair aprovado (`xec update deploy <policy>` com `kind: 'user'`). |

Estes são nomes de comandos. Use o `--help` da CLI fixada para consultar as
entradas obrigatórias. Apenas o `apply` da transição pode solicitar a troca
revisada. Tanto `apply` quanto `recover` exigem o digest de preparação
original em `--review`, além do digest do destinatário em `--recipient-review`.

Para a substituição direta a frio e não assistida A→C das três funções no
Linux systemd (incluindo systemd 249, usando argumentos literais de
`systemd-run`), use `xec update deploy <policy>` ou
`xec update host-auto <policy>` quando o candidato C anunciar
`directPairRestartProtocol: 1` (qualificado no Node `22.23.4` ou `24.10.0` com
dois recibos consecutivos de build nativo `[A, C]`, ensaiando reversão
automática após 3 verificações não saudáveis ao longo de pelo menos 30s).
`xec update deploy` persiste `acceptedUnits` (impressões digitais SHA-256 das
unidades owner/guardian) em `operation.json` para o próximo registro de
política, oferece suporte a `releaseTrees` na política para verificar
realocações aprovadas de árvores de aplicação antes da preparação, na
aceitação e na reversão, e remove apenas arquivos duplicados verificados de
`runtime.tgz` da caixa de entrada após aceitação durável (enquanto instalações
comuns de receptor sucessor com `receiverRetentionProtocol: 1` aposentam
apenas `source/` e `runtime.tgz` duplicados do envio anterior sob lease
quando resta orçamento de RPC suficiente, nunca durante `inspect`). Antes de
transferir artefatos grandes, inspecione o uso alocado de disco no host com
`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(gera um Pipeline somente leitura que verifica o pin SSH antes de executar o
GNU `du` limitado com prioridade ociosa). Para hosts Linux com gerenciador de
usuário (`kind: 'user'`), inspecione o host registrado em modo somente leitura
com `omnitron --json fleet rollout user-enrollment <file>`, registre o arquivo
verificado do operador em `$OMNITRON_HOME/user-pair-operators/<review>` com
`xec host-operator <commit> ... --user-pair` e execute
`xec update deploy <policy>` para preparação de backend em revisão única,
retenção/verificação/liberação do gateway fixado por release e destinatário
(`omnitron stack maintenance --user-hold <hex>`), transferência para o par
residente de usuário (`verifyManagedBoot`) e descarte pós-aceitação de, no
máximo, uma cópia `.install-<token>` não publicada de um instalador morto
previamente aposentado. Use
`xec update fetch <commit> ... --baseline-catalog <file>` para separar
downloads de arquivos dos bloqueios de leitura em relação a um `NATIVE.json`
revisado,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
para selar uma preparação direta não confirmada sem repeti-la,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
para aposentar uma entrada `pending: 'prepare'` obsoleta no diário local após
uma instalação direta aceita ou realocação histórica verificada (nunca um
apply incerto) e `xec host-client` para gerar um inicializador `0700` que
descarta privilégios de root via `runuser` para a CLI selecionada da conta de
serviço.

**Se uma resposta for perdida**, mantenha a mesma caixa de entrada. Para uma
instalação de receptor, use `receiver inspect`. Para entrega passiva, compare
`delivery inbox-status` com `delivery inspect`. Para uma transição, verifique
`system-transition status` / `observe` e os recibos originais da instância e
do operador antes de considerar a recuperação. Enviar outra solicitação de
apply pode interromper uma troca que já está em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint
registrado, a conta e a instância física antes de receber arquivos;
`omnitron service receiver-completion` e
`omnitron service receiver-retention` cuidam da conclusão do receptor passivo
e da limpeza de envios anteriores; `omnitron service system-preview` lê tanto
as prévias de runtime retidas quanto as verificações salvas de inicialização
de reversão sob a conta de serviço; e `omnitron service system-transition`
(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`,
`review-forward`, `resume-forward`, `verify-forward`) supervisiona uma
transição revisada do par systemd (com o comando oculto
`omnitron service system-seal` selando preparações diretas não confirmadas).
Para hosts Linux com gerenciador de usuário,
`omnitron service user-enrollment` (somente leitura),
`omnitron service user-operator`, `user-pair-prepare`, `user-pair-import`,
`user-pair` (`execute`, `observe`) e o worker oculto
`omnitron service user-pair-maintenance` cuidam do registro somente leitura,
do posicionamento de operador sob lease, da vinculação de plano, das
retenções de gateway e da execução de uso único. A reconciliação no lado do
host pode inspecionar uma operação interrompida. A inicialização progressiva
após substituição externa exige um digest `review-forward` separado.
`omnitron service system-transition-worker` é um worker oculto iniciado pelo
mecanismo de transição. Não o invoque manualmente.

Consulte o [guia de atualização de hosts 0.4.48](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md),
o [guia de conclusão do receptor](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md),
o [guia de implantação](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md) e
o [guia de capacidade do cluster](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)
para entradas de qualificação, condições de admissão, políticas de
capacidade de réplicas e procedimentos de recuperação.

### Capacidade do cluster e admissão gradual {#cluster-capacity-and-rolling-admission}

Declare `capacity` (`StackCapacity`) opcionalmente em uma stack em
`omnitron.config.ts` para calcular as réplicas necessárias
(`serving + reserveNodes` a partir do pico de conexões, do pico de
requisições por segundo e da margem de folga) e o custo mínimo opcional de
host. Implantações graduais no cluster pausam automaticamente se restarem
menos de `required - 1` outros hosts prontos (com observações de idade
`<= 30s`), priorizam o proprietário da migração seguido por slots confirmados
vazios ou parados e fixam a alocação de bancos de dados Redis em toda a stack
antes da seleção por nó. Inspecione e prepare adições com
`omnitron topology capacity <project> <stack> [--draft]`.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos para cada
região independente. Um único plano de controle entre regiões exige que cada
participante alcance o mesmo primário gravável dentro do orçamento de seu
lease. Nós administrados de forma independente podem usar o inventário e a
replicação da frota sem se registrar em um cluster.

## Perda de conectividade e failover do banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação
falha ou o prazo local expira. Um worker que não consegue ler o primário
autoritativo recusa um novo efeito de parada. Uma réplica em espera legível
não pode autorizar uma parada. Após uma recuperação de banco de dados,
compare o histórico de leases restaurado com as épocas aceitas pelos
destinatários. Uma época mais antiga ou uma encarnação conflitante na mesma
época exige reconciliação. Mantenha os proprietários atuais das aplicações e
inspecione os recibos dos nós antes de tentar novamente uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| ---- | ------- |
| Verificar o estado do cluster | `omnitron cluster status` |
| Liberar a liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Listar membros e retenções da frota | `omnitron fleet list` |
| Aplicar uma retenção de posicionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Retomar um membro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar um membro drenado offline (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividade por nó | `omnitron node check <id>` |
| Simulação de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas do worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status da frota | `omnitron fleet status` |
| Saúde da frota | `omnitron fleet health` |
| Métricas da frota | `omnitron fleet metrics` |

## Antipadrões {#anti-patterns}

- **Tratar um líder observado como autorização para um efeito posterior.** Exija uma época atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um único namespace de coordenação.** Todos os concorrentes devem usar uma única autoridade gravável cuja recuperação preserve as épocas.
- **Misturar votação legada entre pares com leases do PostgreSQL.** Faça a transição de todos os participantes habilitados por meio de um plano revisado antes de admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine as épocas de fencing; libere a propriedade sem excluir seu histórico.
- **Esperas ilimitadas de pool/bloqueio.** Configure prazos finitos de aquisição no pool; as operações de lease já limitam instruções SQL e esperas de bloqueio.
- **Tratar `OmnitronSync` como RPC de baixa latência.** Trata-se de replicação em lote com uma cadência nominal de pull do master de 15 s. Para coordenação em tempo real entre daemons, use RPC direto para o serviço correspondente.
- **Editar o `data/daemon-state.db` de um slave e esperar que a alteração se propague.** Os slaves recebem a configuração a partir do master. As edições são sobrescritas na próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde o cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`, `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
