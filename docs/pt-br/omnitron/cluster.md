---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron multinó — eleição de líder, replicação de estado e operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas
coordenam esses nós: **cluster** (eleição de líder, consistência do
plano de controle) e **frota** (inventário de nós, consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular — nada
disso é executado sem `cluster.enabled: true` ou nós de frota
registrados.

Verificado em relação a `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para uma introdução visual à terminologia de owner, guardian, topologia de nós e Console,
comece pelo [guia de arquitetura](./architecture.md).

## Dois papéis, duas camadas {#two-roles-two-layers}

| Camada | Conceito | ID do serviço |
| ------ | -------- | ------------- |
| Cluster | Líder / seguidor entre um pequeno conjunto de daemons | `OmnitronCluster` |
| Frota | Inventário de nós, operações de frota entre nós | `OmnitronFleet`, `OmnitronNodes` |
| Sincronização de estado | Replicação em lote de daemon para daemon | `OmnitronSync` |

Um daemon em `role: master` é o plano de controle. Um daemon em
`role: slave` é executado de forma autônoma e sincroniza de volta com o master via
`OmnitronSync`. A coordenação opcional de cluster observa o detentor atual do lease no banco de dados via
`OmnitronCluster`; ela não transfere automaticamente a propriedade da aplicação.

## Quando usar o quê {#when-to-use-what}

| Configuração | Usar |
| ------------ | ---- |
| Máquina única, sem necessidade de HA | Nenhum — padrão `role: master`, sem cluster |
| Múltiplas máquinas, sem conceito de líder (cada daemon independente) | Frota — registrar nós, consultar entre eles |
| Múltiplos controladores exigindo uma observação compartilhada de autoridade | Coordenação opcional por lease no PostgreSQL; efeitos externos ainda exigem fencing no destinatário |
| Multirregião com edges autônomos sincronizando com um master central | Frota + padrão de papéis master-slave (não requer cluster) |

## Coordenação autoritativa via PostgreSQL {#postgresql-authoritative-coordination}

A `LeaderElection` agora usa o provedor opcional
`@omnitron-dev/titan-database/coordination`. Uma linha em
`titan_database_leases` registra a identidade do controlador, uma nova encarnação para
cada ciclo de vida do processo, uma época decimal durável e a expiração medida pelo PostgreSQL.
A migração `016_cluster_lease` cria essa tabela por meio da fachada de migração do Omnitron.
O provedor não cria tabelas durante a inicialização.

Isso substitui a implementação anterior de eleição entre pares. `requestVote` e
`leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se anunciar
como líder, alterar um termo nem suprimir eleições. Todos os métodos RPC de cluster restantes
exigem autoridade autenticada.

A aquisição e a renovação são confirmadas de forma síncrona. Os concorrentes são serializados por meio da
mesma linha do banco de dados; liberar um lease preserva a época em vez de excluí-la.
Um novo detentor recebe uma época maior. Uma concessão expirada não pode ser renovada, e um detentor antigo
não pode liberar o lease de seu sucessor. Strings decimais preservam épocas acima do
intervalo seguro de inteiros do JavaScript.

O PostgreSQL fornece [inserção com detecção de conflitos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueio de linhas](https://www.postgresql.org/docs/current/explicit-locking.html) e
[o relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política de recuperação/failover
deve preservar as épocas confirmadas. Trata-se de coordenação respaldada por banco de dados, não de um
quórum Raft independente nem de um log de comandos replicado do Omnitron.

### Autoridade e fencing de efeitos {#authority-and-effect-fencing}

Um worker só admite a parada de uma stack gerenciada após verificar a assinatura Ed25519
do controlador e ler o lease atual no primário gravável do PostgreSQL. O plano
assinado vincula o cluster e o nó cadastrados, o projeto e a stack de origem, a revisão do owner,
as gerações da aplicação, os IDs imutáveis dos contêineres e a expiração. O worker
armazena a época mais alta aceita em seu estado durável. Ele verifica a autoridade
novamente entre o desligamento da aplicação, a desativação da infraestrutura e a remoção de contêineres.
Um lease perdido pode deixar uma parada parcial. Inspecione o resultado por nó e obtenha um novo
plano do líder atual antes de continuar. Trabalhos admitidos antes de uma transferência podem
ser concluídos. Um nó inacessível permanece não confirmado.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação PostgreSQL.
O protocolo de destinatário oferece suporte a `stack.stop` e `stack.resume-installed`.
A recuperação vincula a última parada do nó, as gerações da aplicação, a release retida, a configuração
de inicialização e o posicionamento a uma nova operação assinada. Cada nó verifica o lease
ativo antes de abrir seu owner e antes de despachar cada inicialização. Uma inicialização já
admitida pode ser concluída durante uma transferência de liderança. Inicializações posteriores exigem autoridade
atual. Um plano de recuperação tem uma janela de admissão de cinco minutos. Novas implantações e provisionamento de infraestrutura exigem adaptadores de destinatário
separados. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications). O failover com estado exige adicionalmente
uma barreira de fencing aplicada pelo serviço de dados. Consulte os [portões de entrega](./release-readiness.md).

O controlador limita a atualidade local a partir de **antes** de sua requisição ao banco de dados, usando
tempo monotônico e uma proteção de expiração pelo relógio de parede para suspensão do host (além de verificar
`NodeLease.authorizeRenewal` antes de estender um lease). Uma resposta atrasada
não pode iniciar um novo tempo de vida completo. Falha no banco de dados, renovação perdida ou confirmação
expirada tornam o controlador um seguidor. Requisições pendentes não podem reativá-lo
após o desligamento ou uma renúncia solicitada por operador.

### Cadastrar um controlador ou um worker {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de autoridade compartilhado.
Configure o ambiente do serviço do daemon com `OMNITRON_CLUSTER_DATABASE_URL`.
Conceda aos controladores `SELECT`, `INSERT` e `UPDATE` em `titan_database_leases`.
Os workers exigem apenas `SELECT`. Conexões remotas exigem `sslmode=verify-full`.
Use uma política de failover de banco de dados que preserve gravações de lease confirmadas.

Defina os seguintes campos no arquivo privado `$OMNITRON_HOME/config.json` da instância.
Use o mesmo ID de cluster entre os participantes e um ID de destinatário único e estável por
instalação. Fixe o `nodeId` correspondente de cada destino em sua topologia de stack. O endereço de um nó
pode mudar independentemente da identidade que aceitou uma alocação.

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

Os dois campos de temporização são opcionais. Cada lease deve cobrir pelo menos três intervalos
de heartbeat. Os controladores também precisam de uma identidade local de frota para a eleição. O cadastro
durável de um worker rejeita uma configuração ausente ou uma identidade diferente ao reiniciar.
Frotas comuns de controlador único podem usar o modo desabilitado padrão.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `getClusterState()` | viewer/operator/admin ou serviço de plano de controle | Coordenação, motivo de autoridade, época, líder observado e atualidade do lease |
| `stepDown()` | administrador | Rebaixar localmente, liberar esta época e aguardar um intervalo de lease antes de competir novamente |
| `isLeader()` | viewer/operator/admin ou serviço de plano de controle | Se este controlador possui atualmente uma concessão recente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
as operações de destinatário compatíveis com este backend em `fencedOperations`.
Use `omnitron --json cluster status` em automações. `participant` distingue entre um
controlador, um worker cadastrado e um daemon autônomo. Workers informam sua identidade
cadastrada. Um par legado sem o serviço de diagnóstico produz participação desconhecida
e um código de saída diferente de zero na CLI. A verificação prévia de recuperação checa separadamente as capacidades
do owner do processo e as evidências retidas.
`term` é uma string de época decimal ou `null` quando nenhuma autoridade foi observada.
Uma observação expirada não tem `leaderId`. O antigo campo `votedFor` foi removido.
A CLI relata a mesma autoridade e os mesmos motivos retornados ao diagnóstico de nós do Console.

Se a liberação de um lease não puder ser confirmada, a renúncia relata falha; o controlador
local permanece rebaixado e o lease no banco de dados expira normalmente. Ele nunca
afirma que outro controlador já assumiu o controle. O desligamento do processo também
invalida resultados pendentes de aquisição/renovação antes de liberar a autoridade.

### Limite de atualização {#upgrade-boundary}

Prepare a expansão aditiva de esquema e mantenha um artefato de rollback verificado
antes de substituir um backend. Processos master/slave existentes não precisam de coordenação de cluster
habilitada. Não misture controladores legados de eleição entre pares com controladores baseados em lease
em um plano de controle habilitado: desabilite a eleição legada em todos os
seus participantes antes de admitir o novo modo de coordenação. Essa mudança por si só
não transfere cargas de trabalho em execução nem garante que um failover com estado seja seguro.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do cluster é bem-sucedida em um controlador.
O rastreador expõe auxiliares de comparação e sincronização. A distribuição automática
de arquivos de ecossistema entre controladores não é conectada à inicialização do daemon. Provisione
as declarações revisadas em cada controlador de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Distinto de clusters. Uma frota é qualquer conjunto de nós registrados;
eles não precisam de eleição de líder.

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `listNodes()` | viewer | Todos os nós registrados na frota |
| `getNode({nodeId})` | viewer | Um nó pelo ID |
| `getSummary()` | viewer | Saúde agregada e contagens |
| `registerNode(registration)` | operator | Adicionar um nó à frota |
| `removeNode({nodeId})` | operator | Remover |
| `setRole({nodeId, role})` | operator | Promover / rebaixar |
| `drainNode({nodeId})` | operator | Aplicar uma retenção de posicionamento ao endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | operator | Remover a retenção de posicionamento quando o heartbeat do nó estiver recente (`<= 30s`) e `drainRevision` corresponder |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Remover a retenção de posicionamento de um nó offline e marcá-lo como offline |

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

`FleetSummary` também relata `drainingNodes` junto às contagens de nós online/offline. A drenagem aplica uma retenção de admissão exatamente naquele endpoint (`host` sem distinção entre maiúsculas e minúsculas + `port`), de modo que novos posicionamentos o ignorem enquanto as cargas de trabalho em execução permanecem online até serem migradas ou paradas explicitamente.

### Vivacidade da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo configurado de verificação de integridade. A integridade e a conectividade remotas vêm de verificações contra nós registrados e observações autenticadas da malha. Um chamador não pode atualizar a vivacidade de um nó arbitrário fornecendo seu ID.

O limite de detecção de offline da frota é definido por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(padrão de `90_000 ms`).

## `OmnitronNodes` — gerenciamento estendido de nós {#omnitronnodes--extended-node-management}

O serviço de frota mantém o registro ativo; o `OmnitronNodes` mantém
o **inventário registrado** (nós declarados, credenciais SSH,
histórico de integridade). Eles se sobrepõem, mas atendem a propósitos diferentes.

Principais categorias de métodos:

- **Inventário**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`.
- **Conectividade**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`.
- **Histórico**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuração de verificação**: `getCheckConfig`, `setCheckConfig`
  (tempos limite de ping/SSH/omnitron).
- **Implantação e cadastro no Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` além de operações de entrega,
  pré-visualização, transição e pares de usuários (56 métodos públicos no total).

### Barras de disponibilidade {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna
o histórico de integridade agrupado em segmentos de tempo. A aplicação web usa
isso para as barras de disponibilidade verde/amarela/vermelha.

| Parâmetro | Padrão (método RPC) |
| --------- | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento relata a disponibilidade de ping / omnitron como um percentual de `0.0–1.0`.
(O worker do monitor de integridade do daemon mantém uma janela de retenção mais longa —
`retentionDays: 90`, `uptimeIntervalMs: 86_400_000` —, mas esses valores governam o armazenamento das verificações,
e não o janelamento padrão deste método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

O mecanismo de replicação mestre-escravo. Os escravos coletam localmente
métricas, logs, traces e eventos de alerta. O mestre busca lotes pela
conexão Netron autenticada a cada 15 segundos, faz a ingestão e, em seguida, confirma
os IDs aceitos, duplicados ou explicitamente descartados. Entradas com falha permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado escravo: extrai dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs atomicamente e registra seu resultado como confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos na fila, histórico de recibos duráveis, progresso contíguo e perdas registradas |

Para histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation`
por meio da [reconciliação do controlador](#reconcile-historical-metric-receipts).
Os métodos exclusivos de máquina `issueAlertDrill` e `inspectAlertDrill` fornecem o
lado do worker do [teste de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec para o daemon e apresenta seu token bearer apenas ao listener numérico de loopback. Uma porta TCP pública alcançável permite apenas uma sonda de atividade. O discador de malha integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo par Netron 30 segundos antes da expiração, coalescendo chamadas concorrentes e leituras de heartbeat. O túnel SSH e as operações em execução permanecem ativos. O nó verifica de forma independente a identidade assinada e sua expiração em cada invocação.

A renovação de credencial tem um prazo limite de dez segundos. A falha impede o envio da operação em espera e reconecta com uma nova credencial; ela não reproduz uma mutação de aplicação. Uma assinatura rejeitada limpa o segredo de assinatura do nó em cache, enquanto um timeout de transporte não afirma que o segredo está incorreto. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem material de credencial. A CLI e o Console distinguem uma identidade expirada de uma conexão autenticada saudável.

Atualize o mestre antes dos nós ao introduzir a expiração de token por chamada: mestres mais antigos não conseguem renovar a identidade de um par admitido. Um discador personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após a expiração. Uma conexão simples não autenticada pode sondar a atividade, mas não pode replicar.

A autenticação da malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping prova alcançabilidade. Ler uma versão de release para admissão, consultar uma outbox e emitir comandos exigem todos o par autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon deixam esse endereço indisponível para controle até que o registro seja inequívoco.

Implantações de stack usam o mesmo host de daemon registrado, porta e ID de nó opcional que a malha. Uma falha no registro ou no armazenamento de confiança interrompe a implantação antes do envio via SSH.

Para o bootstrap via SSH, compare a impressão digital do host observada com uma cópia confiável independente antes de aprová-la. A automação usa o pin registrado para o host, porta SSH e usuário exatos. Sem um pin, o Xec exige uma entrada correspondente existente no `known_hosts` da conta do controlador. Uma nova máquina precisa de uma decisão explícita de confiança antes de poder receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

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
- Os escravos armazenam em buffer as categorias de dados habilitadas em SQLite WAL local com `synchronous=FULL`. O orçamento de bytes configurado pode despejar as entradas não entregues mais antigas; essas perdas são registradas.
- A busca do mestre é retomada após reconexão autenticada; entradas com falha permanecem em buffer.
- As tentativas de reconexão usam backoff exponencial; os processos de aplicação continuam de forma independente.
- Lotes idempotentes — seguros para repetir.
- Resolução de conflitos: o timestamp do mestre vence para configuração; os dados do
  escravo são somente acréscimo (append-only).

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

Se o mestre estiver offline, as aplicações escravas continuam de forma independente. A replicação
retém os dados até o orçamento de buffer configurado. Quando o mestre retorna, os dados
pendentes são drenados nas varreduras subsequentes; o status também preserva evidências de qualquer perda.

### Leitura separada de conexão, backlog e entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e os detalhes do nó no Console usam a mesma interpretação
por meio do ponto de entrada seguro para navegador `@omnitron-dev/omnitron/sync-reading`:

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

Um canal RPC conectado prova alcançabilidade, não replicação. Um status recente é
exigido antes de o mestre relatar progresso. Uma fila vazia está drenada; uma
confirmação recente com uma fila jovem está acompanhando o ritmo. Dados pendentes antigos estão alcançando o atraso,
e uma fila sem confirmação recente está atrasada. As durações são medidas
no nó de origem para que a dessincronização do relógio do host não invente atraso.

Nós novos relatam bytes exatos de payload UTF-8. `bufferSize` cobre payloads pendentes;
`retainedBufferSize` também inclui entradas liberadas aguardando retenção. Nenhum dos dois
é o tamanho no sistema de arquivos do SQLite, seus índices ou WAL. Um singleton mantido por
gatilhos transacionais mais buscas indexadas fornece o status sem varrer
toda a fila em cada consulta. Schemas legados usam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou despejos |
| `committedThrough` | Recibos duráveis contíguos de payload a partir de `firstTrackedId`; para em uma entrada pendente, não verificada ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco de dados ou reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas permanentemente rejeitadas e liberadas após o registro da recusa |
| `unverifiedRows` | Entradas liberadas sem prova durável de payload |
| `evictedRows` | Entradas não entregues removidas pelos limites locais de buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` posteriores e escopo da prova (`master` ou `source`) |

Uma contagem zero em `unverifiedRows` cobre esta época registrada a partir de `firstTrackedId`.
Linhas em buffer mais antigas podem ter `syncOutcome = NULL` porque seu receptor antecede a
contabilização de recibos. Essa ausência não estabelece persistência nem perda;
elas estão fora dessa fronteira de reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings, preservando a precisão inteira. A fronteira
anterior à primeira entrada rastreada indica que nenhum recibo contíguo foi confirmado
até o momento. As contagens valem para a época de rastreamento declarada. Perdas permanecem visíveis mesmo quando a
fila fica vazia; uma reinicialização ou passagem de retenção não deve apagá-las.

O mestre persiste o resultado de cada recibo na mesma transação que seus dados.
Uma resposta perdida e um lote repetido mantêm esse resultado: um descarte anterior nunca
se torna uma duplicata confirmada. Se o registro de um descarte falhar, a origem mantém
essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas são
gravadas pelo adaptador PostgreSQL do Titan nessa mesma transação. Recibos
bem-sucedidos provam, portanto, que tanto o payload quanto seu lançamento no ledger foram confirmados. O
timestamp original de medição e o nó de origem autenticado são preservados.

Em daemons escravos atualizados, o adaptador SQLite do Titan grava o histórico de gráficos e a
outbox de replicação em uma única transação. Uma falha na gravação da outbox reverte ambos;
novas tentativas com os mesmos IDs de amostra não enfileiram duplicatas. Isso substitui a
marca d'água de polling que podia pular amostras atrasadas. A retenção de gráficos nunca remove
entradas não entregues da outbox.

Linhas `unverifiedRows` históricas não são promovidas automaticamente por uma atualização. Um destino
em memória mais antigo pode ter recebido valores sem persistir suas amostras
originais. Nós mais antigos podem receber novos recibos duráveis imediatamente, mas precisam de sua
própria atualização de backend para obter a outbox local atômica. Limites de buffer e contadores de perda
conhecida continuam valendo; consulte [diagnósticos de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas retidas e liberadas.
Adicione `--restore` quando a intenção for reparar o histórico identificado.
As páginas são limitadas por entradas e bytes, fixam a época/fronteira da origem e retornam
um cursor keyset. A coleta normal e a replicação continuam de forma independente.

Uma amostra corresponde apenas quando seu nome de métrica, aplicação, nó de origem, rótulos,
timestamp original e valor correspondem. Gráficos reamostrados não são amostras exatas de origem.
Reutilizar uma identidade com conteúdo diferente falha a transação. O histórico ausente
é restaurado usando a mesma identidade estável de amostra e o adaptador PostgreSQL do Titan da
ingestão normal. Restaurar um ponto antigo não substitui o valor mais recente do gauge.

O diário `sync_reconciliations` do mestre registra uma nova prova `present` ou `restored`,
hash do payload, identidade da amostra, época de origem, resultado original no ledger,
ID do recibo e horário de verificação. Amostras restauradas, provas e contadores de resumo
são confirmados juntos. A declaração original `sync_ingested` é preservada: um reparo hoje
não prova que o receptor legado confirmou os dados em sua entrega original.

Na origem, a prova deve corresponder ao payload imutável ainda retido e à época.
Seu diário, o decremento de `unverifiedRows` e o incremento de `committedRows`
são confirmados em uma única transação SQLite WAL/FULL. A confirmação reserva o
gravador SQLite antes de ler o snapshot de origem, de modo que a ingestão ao vivo concorrente
não possa invalidar uma promoção adiada de leitura para gravação. `syncOutcome` e `syncedAt` originais
permanecem inalterados. Páginas repetidas e respostas perdidas não podem contar nem restaurar uma entrada
duas vezes. Tente novamente o mesmo cursor após uma falha; não é necessário redefinir a fila nem restaurar o banco de dados.
Outras categorias, payloads podados, entradas rejeitadas, conteúdo conflitante
e outra época não podem ser certificados por este caminho de recuperação de métricas.

O diário opcional possui seu próprio histórico com checksum `sync_reconciliation_migrations`,
usando o executor público de migrações do Omnitron por meio do Titan/Kysera. Ele adiciona
duas tabelas e deixa o registro principal inalterado. Um worker revisado compilado com o
mesmo código pode reconciliar um nó mais antigo em paralelo ao daemon em execução, sem
alterar a propriedade da aplicação nem as unidades de serviço. Fixe e verifique o worker, use
as dependências nativas existentes do nó e teste reabrir seu banco de dados com o
runtime mais antigo primeiro. A CLI normal usa RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados já confirmados ausentes
após a retenção não são ressuscitados silenciosamente. Uma prova registra um commit passado, não
retenção indefinida de payload nem disponibilidade de réplica/backup. Diários de prova retêm
hashes e identidades independentemente da retenção de gráficos e fila, sem payloads
completos. Enquanto permanecer qualquer lacuna histórica não resolvida ou perda registrada, a
fronteira contígua é conservadora e pode permanecer em seu limite anterior. Ela
avança além dessa incerteza somente quando todas as lacunas são resolvidas e nenhuma perda conhecida
permanece. A CLI e o Console distinguem contagens verificadas/restauradas de histórico não resolvido;
um diário de prova ilegível permanece como um erro de diagnóstico explícito.

### Histórico anterior aos recibos de entrega {#history-before-delivery-receipts}

Os dados anteriores a `firstTrackedId` não possuem prova durável original de entrega. O comando
comum `node reconcile` permanece deliberadamente dentro da fronteira rastreada. Uma
auditoria separada do histórico retido pode estabelecer o que existe agora sem reescrever
as declarações originais nem recuar essa fronteira.

Siga esta ordem ao recuperar histórico legado:

1. Preserve snapshots SQLite consistentes nos nós de origem antes que a retenção
   da fila remova mais evidências. Inventarie snapshots mais antigos e backups do
   PostgreSQL; exclua bancos de dados de validação e registros sintéticos de smoke tests.
2. Verifique identidades de origem sobrepostas comparando com seu conteúdo completo. Faça a união
   de snapshots repetidos pela sequência original de buffer ou UUID de log. Registre os hashes
   dos arquivos de origem, os limites exatos de tempo, a contagem de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas delimitadas comparando com o destino. Uma métrica deve corresponder ao seu
   nome, valor, timestamp e rótulos normalizados originais. Um gauge reamostrado não é uma
   medição original. Logs antigos do SQLite retinham milissegundos em vez da sequência
   transmitida em microssegundos: compare na precisão retida, incluindo
   todos os campos estruturados e o número de registros iguais.
4. Restaure apenas registros elegíveis ausentes. `reconcileHistoryPage` usa o
   adaptador de transação PostgreSQL do Titan; payloads, provas de página e contadores de progresso
   são confirmados juntos com configurações duráveis do PostgreSQL. Mantenha o transporte
   autenticado, o runtime nativo e os limites de memória/página explícitos no
   worker de manutenção revisado. O daemon nunca instala ou executa um implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve os snapshots e
   o relatório de auditoria, incluindo qualquer intervalo não resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes nos snapshots de banco de dados. Preserve
os arquivos originais em seu host, incluindo um intervalo fixo de bytes para arquivos ativos.
Importe apenas registros com timestamp absoluto confiável e identidade de evento
inequívoca. Verifique tanto o conteúdo estruturado completo quanto o horário e a
mensagem do evento existente antes de inserir: uma divergência de metadados é um caso explícito não resolvido,
não permissão para adicionar uma duplicata ou sobrescrever a linha antiga. Mantenha linhas sem data
e registros multilinha incompletos arquivados; uma contagem de linhas físicas não é uma contagem
de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidências adicionais de identidade.
Por exemplo, dois registros de ciclo de vida adjacentes podem citar valores de `workerId` diferentes
no mesmo milissegundo. Compare as linhas originais, seus hashes e todos os campos
armazenados antes de tratá-los como dois eventos. Um valor de metadados diferente por si só
não estabelece se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com `resolvesGap`:
`sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` e
uma `explanation` concisa. A referência deve corresponder a uma origem já verificada no
mesmo nó e categoria, com uma contagem de lacuna positiva conhecida igual à contagem esperada
da nova origem. O manifesto original e as provas de página permanecem inalterados.
Contagens desconhecidas, impressões digitais alteradas, recuperações concorrentes e registros expirados
não podem fechar uma lacuna. Apenas a transação final com todas as linhas esperadas e a
cadeia de hashes correta expõe a prova de recuperação separada. Essas são operações de
manutenção revisadas, não uma nova RPC que aceita sinalizadores arbitrários de resolução.

`sync_history_sources` armazena manifestos imutáveis e progresso;
`sync_history_pages` armazena hashes de páginas ordenadas e resultados de commit. Seu histórico
separado de migrações com checksum usa o executor do Omnitron/Titan/Kysera. As páginas formam uma
cadeia de hashes cujo digest final e contagem total de linhas devem corresponder ao manifesto de origem.
Uma resposta perdida pode reproduzir a mesma página; dados alterados, uma cadeia quebrada ou uma
identidade conflitante fazem a transação falhar. Uma importação parcial permanece explicitamente
parcial. A ingestão normal, gauges ao vivo, contadores de origem e propriedade de aplicações
não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico anterior aos
recibos · cobertura e lacunas** no diagnóstico do nó no Console. Ambos leem o mesmo
DTO `history`: limites de tempo da origem, linhas verificadas/esperadas, contagens presentes/restauradas,
horário da verificação, precisão de timestamp retida e lacunas explícitas. Uma lacuna
recuperada exibe sua explicação, horário da verificação e ID de origem separado em
`resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de origem
verificado não certifica o histórico anterior. Um número desconhecido de linhas ausentes
permanece desconhecido; uma fila vazia não pode transformá-lo em zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de métricas recusa
pontos além do seu horizonte de histórico. Logs ausentes fora do horizonte de logs selecionado
são contabilizados como `expiredRows` e permanecem nos arquivos de origem preservados; eles
não são reinseridos apenas para serem removidos novamente. Provas de commit descrevem uma auditoria em um
momento específico, não a retenção permanente de todo payload. Backups de banco de dados podem
provar de forma independente UUIDs de log existentes e seu conteúdo completo sem criar uma
segunda cópia na tabela ativa.

### Pacotes de nó nativos reproduzíveis {#reproducible-native-node-bundles}

Prepare atualizações do daemon nativo ao lado da versão em execução. Um pacote que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Pacotes mais antigos sem lock mantêm seu caminho de instalação, mas as versões de suas dependências transitivas não são congeladas. Inclua e valide um lock ao preparar uma implantação repetível na frota.

Instalação e ativação são separadas. A instalação verifica o hash do arquivo compactado, instala em um diretório irmão limpo, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo completo de instalação. Isso não repara uma release em execução no local. Dependências nativas devem ser compiladas e testadas para o sistema operacional, a arquitetura e o runtime Node do destino; um runtime congelado do macOS não é um pacote do Linux.

Um daemon que ainda é proprietário de processos de aplicação precisa de uma reinicialização controlada para uma atualização completa do nó. Capture primeiro o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação ao framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve releases, credenciais e dados das aplicações durante o rollback; nunca restaure um banco de dados de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê as declarações de bootstrap em disco das aplicações anteriormente online com o leitor isolado do candidato, o executável Node em uso, os argumentos de preload, o diretório de trabalho e o ambiente privado. Uma falha na leitura recusa a transição antes que qualquer processo seja parado ou dependência seja revinculada; a CLI e o Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado em recibos de inventário ou recuperação. Caminhos de bootstrap idênticos são verificados uma vez, aplicações offline não são importadas e aplicações clássicas continuam cobertas por seus contratos de vinculação e integridade. A leitura tem um prazo total de dois minutos. Isso valida o carregador em relação às vinculações atuais das aplicações; isso não substitui o teste das vinculações candidatas em cópias isoladas.

Uma leitura de declaração não importa todos os módulos de worker. Antes de trocar um runtime de aplicação isolado ou fixado, verifique seu grafo físico completo de dependências npm, bem como os hashes dos pacotes e addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm mesmo que o Node tenha um módulo integrado com o mesmo nome; um manifesto que substitui pelo módulo integrado pode passar em uma verificação de hash enquanto falha em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto aos seus artefatos e rejeite snapshots incompletos antes de parar aplicações.

Atualize um nó por vez. Verifique a integridade, a autenticação RPC e o progresso de replicação de cada aplicação anteriormente em execução antes de passar para o próximo nó. Apenas um daemon em execução não satisfaz essa verificação. O [fluxo de trabalho de transferência do backend](./backend-handoff.md) fica disponível somente após uma transição de proprietário residente preparada separadamente; uma atualização normal de pacote não altera silenciosamente a propriedade do processo nem a conta do sistema.

### Atualizações contínuas e substituição de banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo versionado
com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra. Novos nós
ainda aceitam confirmações antigas, registrando-as como não verificadas. Um worker que apenas envia para um receptor personalizado precisa oferecer suporte a pull autenticado antes de atualizar seu controlador. Verifique se há um status atualizado do mesh e um novo recibo antes de avançar com a implantação.

Os IDs pendentes existentes permanecem inalterados durante a migração do SQLite. Entradas
recém-anexadas usam uma época de buffer aleatória persistente e sequência na transmissão. Portanto, um novo
banco de dados local não pode colidir com os IDs do banco de dados anterior no livro-razão do master.
Um recibo de outra época é recusado. Restaurar um snapshot de banco de dados não equivale
a criar um novo banco de dados: restaure todo o seu estado em conjunto e
coordene a reprodução com o master. Não copie tabelas nem redefina sequências manualmente.

As evidências do SQLite usam o executor público de migrações do Omnitron, apoiado por Titan e
Kysera. Alterações de esquema e histórico de migrações são confirmados juntos. A migração é
aditiva e não possui rollback automático destrutivo. Masters mais antigos podem confirmar
novos lotes de nós, mas seus recibos permanecem não verificados. Depois que um nó começa a emitir
IDs qualificados por época, fazer downgrade do seu binário exige um plano explícito de
compatibilidade: um produtor mais antigo voltaria a usar IDs numéricos e poderia reenviar uma entrada
pendente sob uma chave de livro-razão diferente. Verificações de compatibilidade de backend cobrem os
registros de migração tanto do master quanto do nó local. A migração `014_replication_receipts` do master
marca resultados históricos como não verificados porque descartes anteriores não podem ser inferidos
de forma confiável. O livro-razão de deduplicação tem uma janela de retenção; ele não é um arquivo
ilimitado de entrega exatamente uma vez.

## Entregar uma atualização de sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano de host
enquanto seus serviços atuais continuam em execução. Trate a entrega e a ativação
como aprovações separadas. Use uma conta de administrador e mantenha os IDs de
caixa de entrada, os digests de manifesto e as revisões originais de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem contatar o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão de catálogo local do arquivo original e prova independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID de caixa de entrada local e manifesto para o destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um digest. `install` e `inspect` exigem esse digest e o manifesto original. Os orçamentos de volume pré-transferência e pós-descompactação reservam `runtimeReserveBytes` (1/64 da capacidade, 1–8 GiB) mais arquivo, verificador, origem, cópia e arredondamento em `/root` e `/root/.omnitron-maintenance/runtime/releases` (quando existem leituras completas de volume, as recusas por déficit anexam os déficits exatos em bytes por função). Recusas confirmadas de reserva pré-cópia registram `runtime-copy-refused` (`copy-refused.json`, auditoria `refused-before-copy`); um slot vazio com resultado desconhecido registra `passive-receiver-vacancy` (`replayAuthorized: false`). Use `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` com um inspetor independente instalado para concluir um receptor passivo não resolvido sem reproduzir novamente a instalação original. A aposentadoria de um upload de receptor passivo registra um recibo durável `upload-retired.json` para que o preparo de catálogo subsequente execute `verify-tree` apenas nos slots aposentados antes de recorrer à transferência de catálogo comum. A instalação mantém a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma caixa de entrada local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Guarde o digest do destinatário obtido em `review`. Use-o para `operator` ou `plan` e, posteriormente, para `inbox-status` ou `inspect`. O preparo de catálogo do kernel (`stageCatalogRuntime`) reutiliza o `runtime.tgz` retido de um receptor passivo verificado via stdin sem reenviar bytes idênticos. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a caixa de entrada **plan**, seu manifesto, a revisão do destinatário e a revisão de seleção nativa. Verifique as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |
| Observar, selar ou revalidar uma troca direta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` valida pré-visualizações de runtime retidas e a inicialização de rollback salva (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` expõe um diagnóstico limitado `refusal-<hostReview>-<uuid>.json` em caso de falha sem repetir a preparação; `observe-external --review <sha256>` reconcilia uma instalação direta concluída de forma independente em um plano schema-5 não tentado usando o digest de recibo `runtime update status --journal` aceito pelo host; `system-seal` (ou `xec update seal-deploy`) sela uma preparação direta não confirmada por meio de um operador independente verificado sem iniciar uma substituição; `system-revalidate` (ou `xec update revalidate-deploy`) renova uma seleção de inicialização de stack preservada e selada uma vez por meio de um operador de renovação independente com entradas duráveis de tentativa/confirmação/verificação (`node.system-transition.revalidate.<op>`). |
| Par user-manager Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Inscrição somente leitura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), posicionamento de um arquivo de operador user-manager qualificado (`xec host-operator --user-pair`), observação e entrega de um plano `userDeploymentPolicy` schema-1 e execução ou observação do comando residente user-pair aprovado (`xec update deploy <policy>` com `kind: 'user'`). |

Estes são nomes de comandos. Use o `--help` da CLI fixada para ver as entradas obrigatórias.
Apenas o `apply` da transição pode solicitar a troca revisada. Tanto `apply`
quanto `recover` exigem o digest de preparação original em `--review`, além
do digest do destinatário em `--recipient-review`.

### Comissionar um host Linux vazio como slave residente {#commission-empty-linux-slave}

Para um host systemd **Debian ou Ubuntu x86-64** limpo com um endpoint SSH `root`
registrado (chave de host fixada e ferramentas base de lease `flock`, `timeout`, `sync` —
sem necessidade de Node, npm global ou checkout do projeto), você pode publicar a distribuição
Linux x64 `v24.10.0` verificada uma vez no controlador e instalar a partir de
[Console → Nós](./console.md#nodes):

1. No controlador (executando na versão do Node de um SDK nativo verificado
   de forma independente em `$OMNITRON_HOME/runtime/releases/<readerArtifact>`,
   com o tarball fixado `@xec-sh/linux-fs` `0.13.10`), qualifique e publique
   a release exata em `$OMNITRON_HOME/initial-node-catalog/<artifact>`
   (`inventory.json` e `verify-tree` com modo `0600` em um diretório `0700`;
   retorna `activationAuthorized: false` e nunca contata um destino):

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. Abra **Console → Nós → Instalar Omnitron** no nó registrado e
   confirme. Sob uma lease de implantação Xec renovável, o controlador verifica
   SO/arquitetura/systemd/reserva de disco e ausência de units Omnitron anteriores,
   instala pacotes base ausentes via `apt-get`, cria a conta bloqueada `omnitron`
   com diretório home `0700` em `/var/lib/omnitron-node` e systemd linger,
   transfere e verifica o runtime via `bootstrapReceiver`, executa a
   sequência system-pair inicial de 3 etapas abaixo, confirma todos os três PIDs de função
   (`ownerPid`, `guardianPid`, `backendPid`) e a integridade do daemon, inscreve
   `/root/.omnitron/bin/node` e `config.json` para atualizações gerenciadas, habilita
   `omnitron-owner.service` e `omnitron-daemon.service` para reinicialização e
   limpa o preparo temporário mantendo o verificador.

Se o Docker rootless já estiver em execução para a conta de serviço
(`/run/user/<uid>/docker.sock`), a primeira preparação do sistema fixa seu
`DOCKER_HOST` verificado dentro do registro privado de supervisão; se o Docker
não estiver instalado em um slave inicial intacto sem cargas de trabalho,
[`DockerHealthIndicator`](./observability.md#dockerhealthindicator) reporta
`healthy` (`source: 'not-required'`) até que o Docker ou uma carga de trabalho seja introduzida.

Ao comissionar um host Linux vazio manualmente (com os gerenciadores systemd de
sistema e de usuário reportando `omnitron-owner.service` e
`omnitron-daemon.service` ausentes), execute as três etapas separadas diretamente:

1. Sob a conta de serviço dedicada não root (com `OMNITRON_HOME` igual a
   seu `~/.omnitron`), inspecione e grave apenas a política de slave residente
   (`config.json` com `executionHost.enabled: true`, rastreada por
   `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` seguido de
   `omnitron --json service initialize-system-slave <review>`.
2. Sob a mesma conta dedicada, prepare as units de sistema com
   `omnitron service install --scope system --prepare`, depois publique o primeiro
   registro privado de supervisão (`supervision.json` e `execution/`, rastreado por
   `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` seguido de
   `omnitron --json service publish-initial-system-plan <review>`.
3. Como administrador do host (`root`, usando um runtime independente verificado em um
   ambiente limpo com `HOME=/root` e sem `OMNITRON_HOME`, `NODE_OPTIONS` ou
   `NODE_PATH`), revise, instale ou observe o par de units parado em `/etc/systemd/system`
   (gravando marcadores em `/var/lib/omnitron-system-pair` e saindo com
   `1` em `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Para substituição direta a frio A→C autônoma de todas as três funções no systemd Linux
(incluindo systemd 249, usando argumentos literais de `systemd-run`), use
`xec update deploy <policy>` ou `xec update host-auto <policy>` quando o candidato C
anunciar `directPairRestartProtocol: 1` (qualificado no Node `22.23.4` ou `24.10.0`
com dois recibos consecutivos de build nativo `[A, C]`, ensaiando rollback automático
após 3 verificações não saudáveis durante pelo menos 30s). `xec update deploy` persiste
`acceptedUnits` (impressões digitais SHA-256 das units de owner/guardian) em `operation.json`
para a próxima inscrição de política, oferece suporte a `releaseTrees` na política para verificar
realocações aprovadas de árvores de aplicação antes do preparo, na aceitação e no
rollback, e limpa apenas arquivos `runtime.tgz` duplicados verificados na caixa de entrada após
aceitação durável (enquanto instalações comuns de receptor sucessor com `receiverRetentionProtocol: 1`
aposentam apenas os `source/` e `runtime.tgz` duplicados do upload anterior sob
lease quando resta orçamento RPC suficiente, nunca em `inspect`, e após
atualizações a frio confirmadas em escopo de sistema ou de usuário no Linux o controlador deriva
automaticamente arestas de rollout aceitas consecutivas e despacha uma lease de retenção
separada — `service system-transition retire --retention <hex>` ou
`service user-pair-retention --request <hex>` — verificando todos os quatro armazenamentos SQLite
locais, processos ativos e artefatos atuais/de rollback/de bootstrap antes de
desanexar e remover o runtime substituído e auditar
`node.runtime.retention`). Antes de transferir artefatos grandes, inspecione o uso de disco
alocado no host com `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(gera um Pipeline somente leitura que verifica o pin SSH antes de executar `du` GNU
limitado com prioridade ociosa, ou capacidade/inodes de `df` para `/` e `/home` com
`--tree capacity`). Para hosts Linux com user-manager (`kind: 'user'`), inspecione
o host inscrito em modo somente leitura com `omnitron --json fleet rollout user-enrollment <file>`,
registre o arquivo de operador verificado em
`$OMNITRON_HOME/user-pair-operators/<review>` com
`xec host-operator <commit> ... --user-pair [--native-archive <file>]`, e execute
`xec update deploy <policy>` para preparo de backend em revisão única,
retenção/verificação/liberação de gateway fixada por release/destinatário
(`omnitron stack maintenance --user-hold <hex>`), entrega residente user-pair
(`verifyManagedBoot`), e aposentadoria pós-aceitação de no máximo uma cópia
`.install-<token>` não publicada de um instalador morto previamente aposentado. Use
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
para separar downloads de arquivos de bloqueios de leitor contra um `NATIVE.json` revisado
ou reutilizar um ZIP privado verificado do GitHub Actions,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
para selar uma preparação direta não confirmada sem reproduzi-la novamente,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
para renovar uma seleção de inicialização de stack preservada e selada uma vez por meio de um
operador de renovação independente,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
para aposentar uma entrada `pending: 'prepare'` obsoleta no journal local após uma
instalação direta aceita ou realocação histórica verificada (nunca um
apply incerto), e `xec host-client` para gerar um inicializador `0700` que descarta root via
`runuser` para a CLI selecionada da conta de serviço.

**Se uma resposta for perdida**, mantenha a mesma caixa de entrada. Para uma instalação de receptor, use
`receiver inspect`. Para entrega passiva, compare `delivery inbox-status`
com `delivery inspect`. Para uma transição, verifique `system-transition status` /
`observe` e os recibos originais da instância e do
operador antes de considerar a recuperação. Enviar outra solicitação de apply
pode interromper uma troca que já está em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint
registrado, a conta e a instância física antes de receber os arquivos;
`omnitron service receiver-completion` e `omnitron service receiver-retention`
cuidam da conclusão passiva do receptor e da limpeza de envios anteriores;
`omnitron service system-preview` lê tanto as pré-visualizações retidas do
runtime quanto as verificações salvas de inicialização de rollback sob a conta
de serviço; e `omnitron service system-transition` (`prepare`, `apply`,
`recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`,
`resume-forward`, `verify-forward`, `retire` com `--retention <hex>`)
supervisiona uma transição revisada de par systemd (com o comando oculto
`omnitron service system-seal` selando preparações diretas não confirmadas e o
comando oculto `omnitron service system-revalidate` renovando uma vez uma
seleção selada de inicialização de stack preservada). Para o comissionamento de
hosts vazios, a conta dedicada executa `initialize-system-slave` e
`publish-initial-system-plan`, e o administrador root executa
`system-pair-initial`. Para hosts com gerenciador de usuário Linux,
`omnitron service user-enrollment` (somente leitura), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
o worker oculto `omnitron service user-pair-maintenance` e o worker oculto
`omnitron service user-pair-retention` cuidam da inscrição somente leitura, do
posicionamento de operador com lease, da vinculação do plano, das retenções de
gateway, da execução de uso único e da desativação de runtimes substituídos. A
reconciliação no lado do host pode inspecionar uma operação interrompida. A
inicialização progressiva após uma substituição externa requer um digest
`review-forward` separado. `omnitron service system-transition-worker` é um
worker oculto iniciado pelo mecanismo de transição. Não o invoque manualmente.

Consulte o [guia de atualização de hosts 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md),
o [guia de conclusão de receptor](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md),
o [guia de implantação](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) e o
[guia de capacidade do cluster](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)
para entradas de qualificação, condições de admissão, políticas de capacidade de
réplicas e procedimentos de recuperação.

### Capacidade do cluster e admissão contínua {#cluster-capacity-and-rolling-admission}

Declare `capacity` (`StackCapacity`) opcionalmente em uma stack no arquivo
`omnitron.config.ts` para calcular as réplicas necessárias
(`serving + reserveNodes` a partir do pico de conexões, pico de requisições por
segundo e margem de folga) e o custo mínimo opcional do host. Implantações
contínuas no cluster pausam automaticamente se restarem menos que `required - 1`
outros hosts prontos (com observações com idade `<= 30s`), priorizam o
proprietário da migração seguido por slots confirmados como vazios ou parados e
fixam a alocação do banco de dados Redis em toda a stack antes da seleção por
nó. Inspecione e prepare adições em estágio com
`omnitron topology capacity <project> <stack> [--draft]`.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos para cada
região independente. Um único plano de controle entre regiões exige que cada
participante alcance o mesmo primário gravável dentro do seu orçamento de lease.
Nós administrados de forma independente podem usar o inventário e a replicação
do fleet sem se inscrever em um cluster.

## Perda de conectividade e failover de banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação
falha ou o prazo local expira. Um worker que não consegue ler o primário
autoritativo recusa um novo efeito de parada. Uma réplica em standby legível não
pode autorizar uma parada. Após uma recuperação de banco de dados, compare o
histórico de leases restaurado com os epochs aceitos pelos destinatários. Um
epoch mais antigo ou uma encarnação conflitante no mesmo epoch exige
reconciliação. Mantenha os proprietários de aplicação existentes e inspecione os
recibos dos nós antes de tentar novamente uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| -------- | ------- |
| Verificar o estado do cluster | `omnitron cluster status` |
| Liberar a liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Listar membros e retenções do fleet | `omnitron fleet list` |
| Aplicar uma retenção de posicionamento (drenagem) | `omnitron fleet drain <member-id> [--apply]` |
| Retomar um membro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar um membro drenado offline (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividade por nó | `omnitron node check <id>` |
| Simulação de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas do worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status do fleet | `omnitron fleet status` |
| Integridade do fleet | `omnitron fleet health` |
| Métricas do fleet | `omnitron fleet metrics` |

## Antipadrões {#anti-patterns}

- **Tratar um líder observado como autorização para um efeito posterior.** Exija
  um epoch atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um mesmo namespace de coordenação.** Todos os
  concorrentes devem usar uma única autoridade gravável cuja recuperação preserve os epochs.
- **Misturar votação legada entre pares com leases do PostgreSQL.** Faça a transição de
  todos os participantes habilitados por meio de um plano revisado antes de admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine os epochs de fencing; libere a propriedade
  sem excluir seu histórico.
- **Esperas ilimitadas de pool ou bloqueio.** Configure prazos finitos de aquisição do pool;
  as operações de lease já limitam instruções SQL e esperas de bloqueio.
- **Tratar `OmnitronSync` como RPC de baixa latência.** Trata-se de replicação
  em lote com cadência nominal de pull pelo master de 15 s. Para coordenação
  entre daemons em tempo real, use RPC direto para o serviço relevante.
- **Editar `data/daemon-state.db` de um slave esperando que isso se propague.**
  Slaves são dependentes da configuração do master. Edições são sobrescritas na
  próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde o
  cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
