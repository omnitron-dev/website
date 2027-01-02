---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron multinó — eleição de líder, replicação de estado e operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas
coordenam o conjunto: **cluster** (eleição de líder e consistência do
plano de controle) e **frota** (inventário de nós e consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular esta seção — nada
disso é executado sem `cluster.enabled: true` ou nós de frota
cadastrados.

Verificado em `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para uma introdução visual sobre a terminologia de proprietário, guardião,
topologia de nós e Console, comece pelo [guia de arquitetura](./architecture.md).

## Dois papéis, duas camadas {#two-roles-two-layers}

| Camada | Conceito | ID do serviço |
| ------ | -------- | ------------- |
| Cluster | Líder / seguidor entre um pequeno conjunto de daemons | `OmnitronCluster` |
| Frota | Inventário de nós e operações de frota entre nós | `OmnitronFleet`, `OmnitronNodes` |
| Sincronização de estado | Replicação em lote entre daemons | `OmnitronSync` |

Um daemon com `role: master` é o plano de controle. Um daemon com
`role: slave` é executado de forma autônoma e sincroniza de volta com o master via
`OmnitronSync`. A coordenação opcional de cluster observa o detentor atual do lease no banco de dados via
`OmnitronCluster`; ela não transfere automaticamente a propriedade das aplicações.

## Quando usar cada opção {#when-to-use-what}

| Cenário | O que usar |
| ------- | ---------- |
| Máquina única, sem necessidade de alta disponibilidade (HA) | Nenhum — padrão `role: master`, sem cluster |
| Várias máquinas, sem conceito de líder (cada daemon independente) | Frota — registre os nós e faça consultas entre eles |
| Vários nós de controle que exigem observação de autoridade compartilhada | Coordenação opcional por lease no PostgreSQL; efeitos externos ainda exigem isolamento (fencing) no destinatário |
| Multirregião com nós de borda autônomos sincronizando com um master central | Frota + padrão de papéis master-slave (sem necessidade de cluster) |

## Coordenação com autoridade no PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` agora usa o provedor opcional
`@omnitron-dev/titan-database/coordination`. Uma linha em
`titan_database_leases` registra a identidade do nó de controle, uma nova encarnação para
cada ciclo de vida de processo, uma época decimal durável e a expiração medida pelo PostgreSQL.
A migração `016_cluster_lease` cria essa tabela por meio da fachada de migração do Omnitron.
O provedor não cria tabelas durante a inicialização.

Isso substitui a antiga implementação de eleição entre pares. `requestVote` e
`leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se anunciar
como líder, alterar um mandato ou suprimir eleições. Todos os métodos RPC restantes do cluster
exigem autoridade autenticada.

A aquisição e a renovação são confirmadas de forma síncrona. Os concorrentes são serializados pela
mesma linha do banco de dados; liberar um lease preserva a época em vez de excluí-la.
Um novo proprietário recebe uma época maior. Uma concessão expirada não pode ser renovada e um
proprietário antigo não pode liberar o lease de seu sucessor. Strings decimais preservam épocas acima
do intervalo seguro de inteiros do JavaScript.

O PostgreSQL fornece [inserção com tratamento de conflitos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueio de linhas](https://www.postgresql.org/docs/current/explicit-locking.html) e
[relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política de recuperação e failover
deve preservar as épocas confirmadas. Trata-se de coordenação apoiada em banco de dados, não de um
quórum Raft independente nem de um log de comandos replicado do Omnitron.

### Autoridade e isolamento de efeitos (fencing) {#authority-and-effect-fencing}

Um nó de trabalho admite uma parada de stack gerenciada apenas após verificar a assinatura
Ed25519 do nó de controle e ler o lease atual no PostgreSQL primário gravável. O
plano assinado vincula o cluster e o nó cadastrados, o projeto e a stack de origem, a revisão
do proprietário, as gerações das aplicações, os IDs imutáveis de contêineres e a expiração. O nó de trabalho
armazena a época mais alta aceita em seu estado durável. Ele verifica a autoridade
novamente entre o encerramento da aplicação, a desativação da infraestrutura e a remoção dos contêineres.
A perda de um lease pode deixar uma parada parcial. Inspecione o resultado por nó e obtenha um novo
plano com o líder atual antes de continuar. Trabalhos admitidos antes de uma transferência podem
ser concluídos. Um nó inacessível permanece não confirmado.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação PostgreSQL.
O protocolo do destinatário oferece suporte a `stack.stop` e `stack.resume-installed`.
A recuperação vincula a última parada do nó, as gerações das aplicações, a release retida, a configuração
de inicialização e o posicionamento a uma nova operação assinada. Cada nó verifica o lease
ativo antes de abrir seu proprietário e antes de despachar cada inicialização. Uma inicialização já
admitida pode ser concluída durante uma transferência de liderança. Inicializações posteriores exigem
autoridade vigente. Um plano de recuperação tem uma janela de admissão de cinco minutos. Novas implantações e provisionamento de infraestrutura exigem adaptadores de destinatário
separados. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications). O failover com estado também
exige um bloqueio (fencing) aplicado pelo serviço de dados. Consulte os [critérios de entrega](./release-readiness.md).

O nó de controle limita o tempo de validade local a partir de **antes** da sua requisição ao banco de dados, usando
tempo monotônico e uma proteção de expiração baseada no relógio do sistema para suspensão do host (além de verificar
`NodeLease.authorizeRenewal` antes de estender um lease). Uma resposta atrasada
não pode iniciar um novo tempo de vida completo. Falhas no banco de dados, perda de renovação ou confirmação
expirada tornam o nó de controle um seguidor. Requisições pendentes não podem reativá-lo
após o encerramento ou após uma renúncia de liderança solicitada pelo operador.

### Cadastrar um nó de controle ou um nó de trabalho {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de autoridade compartilhado.
Configure o ambiente do serviço do daemon com `OMNITRON_CLUSTER_DATABASE_URL`.
Conceda aos nós de controle as permissões `SELECT`, `INSERT` e `UPDATE` em `titan_database_leases`.
Os nós de trabalho exigem apenas `SELECT`. Conexões remotas exigem `sslmode=verify-full`.
Use uma política de failover de banco de dados que preserve as gravações de lease confirmadas.

Defina os campos a seguir no arquivo privado `$OMNITRON_HOME/config.json` da instância.
Use o mesmo ID de cluster em todos os participantes e um ID de destinatário único e estável por
instalação. Fixe o `nodeId` correspondente de cada destino na topologia da sua stack. O endereço
de um nó pode mudar independentemente da identidade que aceitou uma alocação.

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

Os dois campos de tempo são opcionais. Cada lease deve cobrir pelo menos três intervalos de
heartbeat. Os nós de controle também precisam de uma identidade local de frota para a eleição. O cadastro
durável de um nó de trabalho rejeita configurações ausentes ou identidades diferentes na reinicialização.
Frotas comuns com um único nó de controle podem usar o modo padrão desativado.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autorização | Efeito |
| ------ | ----------- | ------ |
| `getClusterState()` | viewer/operator/admin ou serviço do plano de controle | Coordenação, motivo da autoridade, época, líder observado e validade do lease |
| `stepDown()` | administrador | Rebaixar localmente, liberar esta época e aguardar um intervalo de lease antes de disputar novamente |
| `isLeader()` | viewer/operator/admin ou serviço do plano de controle | Indica se este nó de controle possui atualmente uma concessão válida e confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
as operações de destinatário suportadas por este backend em `fencedOperations`.
Use `omnitron --json cluster status` em automações. `participant` diferencia um
nó de controle, um nó de trabalho cadastrado e um daemon autônomo. Os nós de trabalho informam sua
identidade cadastrada. Um par legado sem o serviço de diagnóstico resulta em participação desconhecida
e código de saída diferente de zero na CLI. A verificação prévia de recuperação verifica separadamente os
recursos do proprietário de processo e as evidências retidas.
`term` é uma string de época decimal, ou `null` quando nenhuma autoridade foi observada.
Uma observação expirada não possui `leaderId`. O antigo campo `votedFor` foi removido.
A CLI informa a mesma autoridade e os mesmos motivos retornados para o diagnóstico de nós do Console.

Se não for possível confirmar a liberação de um lease, a renúncia de liderança informa falha; o nó de controle
local permanece rebaixado e o lease do banco de dados expira normalmente. Ele nunca
afirma que outro nó de controle já assumiu a liderança. O encerramento do processo também
invalida resultados pendentes de aquisição ou renovação antes de liberar a autoridade.

### Fronteira de atualização {#upgrade-boundary}

Prepare a expansão aditiva do esquema e mantenha um artefato de rollback verificado
antes de substituir um backend. Processos master/slave existentes não precisam ter a coordenação
de cluster ativada. Não misture nós de controle de eleição entre pares legada e nós de controle
baseados em lease em um plano de controle ativo: desative a eleição legada em todos os
seus participantes antes de admitir o novo modo de coordenação. Essa mudança por si só
não transfere cargas de trabalho em execução nem comprova que um failover com estado seja seguro.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do cluster é concluída com sucesso em um nó de controle.
O rastreador expõe auxiliares de comparação e sincronização. A distribuição automática
de arquivos de ecossistema entre nós de controle não está conectada à inicialização do daemon. Provisione
as declarações revisadas em cada nó de controle de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Distinto de clusters. Uma frota é qualquer conjunto de nós registrados;
eles não precisam de eleição de líder.

| Método | Autorização | Efeito |
| ------ | ----------- | ------ |
| `listNodes()` | viewer | Todos os nós registrados na frota |
| `getNode({nodeId})` | viewer | Um nó específico por ID |
| `getSummary()` | viewer | Saúde agregada e contagens |
| `registerNode(registration)` | operator | Adicionar um nó à frota |
| `removeNode({nodeId})` | operator | Remover |
| `setRole({nodeId, role})` | operator | Promover / rebaixar |
| `drainNode({nodeId})` | operator | Aplicar retenção de posicionamento no endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | operator | Remover a retenção de posicionamento quando o heartbeat do nó estiver recente (`<= 30s`) e `drainRevision` corresponder |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Remover a retenção de posicionamento em um nó offline e marcá-lo como offline |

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

`FleetSummary` também informa `drainingNodes` junto com as contagens de nós online e offline. A drenagem aplica uma retenção de admissão nesse endpoint exato (`host` sem diferenciar maiúsculas de minúsculas + `port`), de modo que novos posicionamentos o ignorem enquanto as cargas de trabalho em execução permanecem online até serem explicitamente migradas ou encerradas.

### Monitoramento de atividade da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo configurado de verificação de integridade. A integridade e a conectividade remotas vêm de verificações nos nós registrados e de observações autenticadas da malha (mesh). Um chamador não pode atualizar a atividade (liveness) de um nó arbitrário apenas fornecendo seu ID.

O limite de detecção de nós offline da frota é definido por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` por padrão).

## `OmnitronNodes` — gerenciamento estendido de nós {#omnitronnodes--extended-node-management}

O serviço de frota mantém o registro ativo; `OmnitronNodes` mantém
o **inventário cadastrado** (nós declarados, credenciais SSH e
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
  (timeouts de ping/SSH/omnitron).

### Barras de disponibilidade {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna o
histórico de integridade agrupado em segmentos de tempo (buckets). A aplicação web usa
isso para exibir as barras de disponibilidade verde/amarela/vermelha.

| Parâmetro | Padrão (método RPC) |
| --------- | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por bucket) |

Cada bucket informa o uptime de ping / omnitron como um percentual de `0.0–1.0`.
(O worker de monitoramento de integridade do daemon mantém uma janela de retenção
maior — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — mas esses valores regem o armazenamento de verificações, e não o
janelamento padrão deste método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

O mecanismo de replicação mestre-escravo. Os escravos coletam localmente métricas, logs, traces e eventos de alerta. O mestre busca lotes pela conexão autenticada do Netron a cada 15 segundos, faz a ingestão e, em seguida, confirma os IDs aceitos, duplicados ou explicitamente descartados. Entradas que falham permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado do escravo: busca dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs de forma atômica e registra o resultado confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos da fila, histórico durável de recibos, progresso contíguo e perdas registradas |

Para histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation` por meio da [reconciliação do controlador](#reconcile-historical-metric-receipts). Os métodos exclusivos para máquina `issueAlertDrill` e `inspectAlertDrill` fornecem o lado do worker da [simulação de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec para o daemon e apresenta seu token bearer apenas ao listener de loopback numérico. Uma porta TCP pública acessível permite apenas uma sonda de liveness. O discador de malha integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo peer do Netron 30 segundos antes da expiração, consolidando chamadas concorrentes e leituras de heartbeat. O túnel SSH e as operações em execução permanecem ativos. O nó verifica de forma independente a identidade assinada e sua expiração a cada invocação.

A renovação de credenciais tem prazo de dez segundos. Em caso de falha, o envio da operação em espera é impedido e uma reconexão é feita com uma nova credencial; nenhuma mutação da aplicação é reexecutada. Uma assinatura rejeitada limpa o segredo de assinatura do nó em cache, enquanto um timeout de transporte não afirma que o segredo está incorreto. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem incluir material de credencial. A CLI e o Console distinguem uma identidade expirada de uma conexão autenticada saudável.

Atualize o mestre antes dos nós ao introduzir a expiração de token por chamada: mestres mais antigos não conseguem renovar a identidade de um peer admitido. Um discador personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após a expiração. Uma conexão simples não autenticada pode fazer sonda de liveness, mas não pode replicar.

A autenticação da malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping prova acessibilidade. Ler uma versão de release para admissão, consultar uma outbox e emitir comandos exigem todos o peer autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon deixam esse endereço indisponível para controle até que o registro seja inequívoco.

Implantações de stack usam o mesmo host de daemon registrado, a mesma porta e o ID de nó opcional da malha. Uma falha no registro ou no trust store interrompe a implantação antes do envio via SSH.

Para o bootstrap SSH, compare o fingerprint observado do host com uma cópia confiável obtida de forma independente antes de aprová-lo. A automação usa o pin registrado para o host, porta SSH e usuário exatos. Sem um pin, o Xec exige uma entrada correspondente já existente no `known_hosts` da conta do controlador. Uma nova máquina precisa de uma decisão explícita de confiança antes de poder receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuração de sincronização — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Projetada para replicação **eventualmente consistente**:
- Os escravos armazenam em buffer as categorias de dados habilitadas no SQLite WAL local com `synchronous=FULL`. O orçamento de bytes configurado pode despejar as entradas não entregues mais antigas; essas perdas são registradas.
- A busca pelo mestre é retomada após reconexão autenticada; entradas com falha permanecem em buffer.
- Novas tentativas de conexão usam backoff exponencial; os processos da aplicação continuam de forma independente.
- Lotes idempotentes — seguros para tentar novamente.
- Resolução de conflitos: o timestamp do mestre vence para configuração; os dados do escravo são apenas de acréscimo (append-only).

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

Se o mestre estiver offline, as aplicações nos escravos continuam de forma independente. A replicação retém dados até o orçamento de buffer configurado. Quando o mestre retorna, os dados pendentes são drenados nas varreduras subsequentes; o status também preserva evidências de qualquer perda.

### Lendo conexão, backlog e entrega separadamente {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e os detalhes do nó no Console usam a mesma interpretação por meio do ponto de entrada compatível com navegador `@omnitron-dev/omnitron/sync-reading`:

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

Um canal RPC conectado prova acessibilidade, não replicação. Um status atualizado é necessário antes que o mestre informe progresso. Uma fila vazia está drenada; uma confirmação recente com uma fila nova indica que está acompanhando o ritmo. Dados pendentes antigos indicam que está alcançando o ritmo, e uma fila sem confirmação recente está atrasada. As durações são medidas no nó de origem para que diferenças de relógio entre hosts não inventem atraso.

Nós novos informam bytes exatos de payload UTF-8. `bufferSize` abrange payloads pendentes; `retainedBufferSize` também inclui entradas liberadas aguardando retenção. Nenhum dos dois corresponde ao tamanho do SQLite, de seus índices ou do WAL no sistema de arquivos. Um singleton mantido por gatilhos transacionais somado a buscas indexadas fornece o status sem varrer toda a fila a cada consulta. Esquemas legados usam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou despejos |
| `committedThrough` | Recibos duráveis contíguos de payload a partir de `firstTrackedId`; para em uma entrada pendente, não verificada ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco de dados ou por reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas rejeitadas permanentemente e liberadas após o registro da recusa |
| `unverifiedRows` | Entradas liberadas sem prova durável de payload |
| `evictedRows` | Entradas não entregues removidas pelos limites do buffer local |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | Posteriormente `verifiedRows`, `restoredRows`, `lastReconciledAt` e escopo da prova (`master` ou `source`) |

Uma contagem zero de `unverifiedRows` cobre esta época registrada a partir de `firstTrackedId`. Linhas mais antigas no buffer podem ter `syncOutcome = NULL` porque seu receptor é anterior à contabilização de recibos. Essa ausência não comprova persistência nem perda; elas estão fora dessa fronteira de reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings, preservando a precisão de inteiros. A fronteira antes da primeira entrada rastreada significa que nenhum recibo contíguo foi comprovado ainda. Esses contadores aplicam-se à época de rastreamento informada. As perdas permanecem visíveis mesmo quando a fila fica vazia; uma reinicialização ou execução de retenção não deve apagá-las.

O mestre persiste o resultado de cada recibo na mesma transação que seus dados. Uma resposta perdida e um lote repetido mantêm esse resultado: um descarte anterior nunca se torna uma duplicata confirmada. Se o registro de um descarte falhar, a origem mantém essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas são gravadas por meio do adaptador PostgreSQL do Titan nessa mesma transação. Recibos bem-sucedidos comprovam, portanto, que tanto o payload quanto sua entrada no ledger foram confirmados. O timestamp original da medição e o nó de origem autenticado são preservados.

Em daemons escravos atualizados, o adaptador SQLite do Titan grava o histórico de gráficos e a outbox de replicação em uma única transação. Uma falha na gravação da outbox desfaz ambas as operações; novas tentativas com os mesmos IDs de amostra não enfileiram duplicatas. Isso substitui a marca d'água de polling que podia pular amostras atrasadas. A retenção de gráficos nunca remove entradas não entregues da outbox.

Entradas históricas de `unverifiedRows` não são promovidas automaticamente por uma atualização. Um destino antigo em memória pode ter recebido valores sem persistir suas amostras originais. Nós mais antigos podem receber novos recibos duráveis imediatamente, mas precisam da própria atualização de backend para ganhar a outbox local atômica. Os limites de buffer e os contadores de perdas conhecidas continuam a se aplicar; veja os [diagnósticos de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas retidas e liberadas. Adicione `--restore` quando a intenção for reparar o histórico identificado. As páginas são limitadas por entradas e bytes, fixam a época/fronteira de origem e retornam um cursor por keyset. A coleta e a replicação normais continuam de forma independente.

Uma amostra corresponde apenas quando o nome da métrica, a aplicação, o nó de origem, os rótulos, o timestamp original e o valor coincidem. Gráficos reamostrados não são amostras exatas de origem. Reutilizar uma identidade com conteúdo diferente faz a transação falhar. O histórico ausente é restaurado usando a mesma identidade estável de amostra e o mesmo adaptador PostgreSQL do Titan usados na ingestão normal. Restaurar um ponto antigo não substitui o valor mais recente do gauge.

O diário `sync_reconciliations` do mestre registra uma nova prova `present` ou `restored`, hash do payload, identidade da amostra, época de origem, resultado original do ledger, ID do recibo e horário de verificação. As amostras restauradas, provas e contadores resumidos são confirmados juntos. A afirmação original `sync_ingested` é preservada: um reparo hoje não prova que o receptor legado confirmou os dados em sua entrega original.

Na origem, a prova deve corresponder ao payload imutável ainda retido e à época. Seu diário, o decremento de `unverifiedRows` e o aumento de `committedRows` são confirmados em uma única transação SQLite WAL/FULL. A confirmação reserva o escritor SQLite antes de ler o snapshot da origem, de modo que a ingestão simultânea em tempo real não invalide uma elevação adiada de leitura para gravação. Os valores originais de `syncOutcome` e `syncedAt` permanecem inalterados. Páginas repetidas e respostas perdidas não podem contabilizar nem restaurar uma entrada duas vezes. Tente novamente o mesmo cursor após uma falha; não é necessário redefinir a fila nem restaurar o banco de dados. Outras categorias, payloads podados, entradas rejeitadas, conteúdo conflitante e outra época não podem ser certificados por este caminho de recuperação de métricas.

O diário opcional possui seu próprio histórico `sync_reconciliation_migrations` com soma de verificação (checksum), usando o executor público de migrações do Omnitron por meio do Titan/Kysera. Ele adiciona duas tabelas e deixa o registro principal inalterado. Um worker revisado e compilado com o mesmo código pode reconciliar um nó mais antigo em paralelo ao daemon em execução, sem alterar a propriedade da aplicação nem as unidades de serviço. Fixe e verifique o worker, use as dependências nativas existentes do nó e teste primeiro reabrir o banco de dados com o runtime mais antigo. A CLI normal usa RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados já confirmados e ausentes após a retenção não são ressuscitados silenciosamente. Uma prova registra um commit passado, não retenção indefinida de payload nem disponibilidade de réplica ou backup. Os diários de prova retêm hashes e identidades de forma independente da retenção de gráficos e filas, sem payloads completos. Enquanto restar qualquer lacuna histórica não resolvida ou perda registrada, a fronteira contígua é conservadora e pode permanecer em seu limite anterior. Ela só avança além dessa incerteza quando todas as lacunas são resolvidas e nenhuma perda conhecida permanece. A CLI e o Console distinguem contagens verificadas/restauradas de histórico não resolvido; um diário de prova ilegível continua sendo um erro explícito de diagnóstico.

### Histórico antes dos recibos de entrega {#history-before-delivery-receipts}

Os dados anteriores a `firstTrackedId` não possuem prova original durável de entrega. O comando comum `node reconcile` permanece deliberadamente dentro da fronteira rastreada. Uma auditoria separada de histórico retido pode estabelecer o que existe agora sem reescrever as afirmações originais nem mover essa fronteira para trás.

Siga esta ordem ao recuperar histórico legado:

1. Preserve snapshots consistentes do SQLite nos seus nós de origem antes que a retenção da fila remova mais evidências. Inventarie snapshots mais antigos e backups do PostgreSQL; exclua bancos de dados de validação e registros sintéticos de smoke test.
2. Verifique identidades de origem sobrepostas em relação ao seu conteúdo completo. Faça a união de snapshots repetidos pela sequência original do buffer ou pelo UUID do log. Registre os hashes dos arquivos de origem, os limites exatos de tempo, as contagens de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas delimitadas em relação ao destino. Uma métrica deve corresponder ao seu nome original, valor, timestamp e rótulos normalizados. Um gauge reamostrado não é uma medição original. Logs antigos do SQLite retiveram milissegundos em vez da sequência transmitida em microssegundos: compare na precisão retida, incluindo todos os campos estruturados e o número de registros iguais.
4. Restaure apenas registros elegíveis ausentes. `reconcileHistoryPage` usa o adaptador de transação PostgreSQL do Titan; payloads, provas de página e contadores de progresso são confirmados juntos com configurações duráveis do PostgreSQL. Mantenha o transporte autenticado, o runtime nativo e os orçamentos de memória e página explícitos no worker de manutenção revisado. O daemon nunca instala ou executa um implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve os snapshots e o relatório de auditoria, incluindo qualquer intervalo não resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes dos snapshots do banco de dados. Preserve os arquivos originais no seu host, incluindo um intervalo fixo de bytes para arquivos ativos. Importe apenas registros com um timestamp absoluto confiável e identidade de evento inequívoca. Verifique tanto o conteúdo estruturado completo quanto o horário e a mensagem do evento existente antes de inserir: uma divergência de metadados é um caso explícito não resolvido, não uma permissão para adicionar uma duplicata ou sobrescrever a linha antiga. Mantenha linhas sem data e registros multilinha incompletos arquivados; uma contagem de linhas físicas não é uma contagem de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidência adicional de identidade. Por exemplo, dois registros adjacentes de ciclo de vida podem citar valores diferentes de `workerId` no mesmo milissegundo. Compare as linhas originais, seus hashes e todos os campos armazenados antes de tratá-los como dois eventos. Um valor de metadados diferente, por si só, não determina se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` e uma `explanation` concisa. A referência deve corresponder a uma origem já verificada no mesmo nó e na mesma categoria, com uma contagem de lacuna positiva conhecida igual à contagem esperada da nova origem. O manifesto original e as provas de página permanecem inalterados. Contagens desconhecidas, impressões digitais alteradas, recuperações concorrentes e registros expirados não podem fechar uma lacuna. Apenas a transação final com todas as linhas esperadas e a cadeia de hashes correta expõe a prova de recuperação separada. Essas são operações de manutenção revisadas, não uma nova RPC que aceita sinalizadores arbitrários de resolução.

`sync_history_sources` armazena manifestos imutáveis e o progresso; `sync_history_pages` armazena hashes de página ordenados e resultados de commit. Seu histórico separado de migrações com checksum usa o executor do Omnitron/Titan/Kysera. As páginas formam uma cadeia de hashes cujo digest final e contagem total de linhas devem corresponder ao manifesto de origem. Uma resposta perdida pode reexecutar a mesma página; dados alterados, uma cadeia quebrada ou uma identidade conflitante fazem a transação falhar. Uma importação parcial permanece explicitamente parcial. A ingestão normal, os gauges ao vivo, os contadores de origem e a propriedade das aplicações não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico antes dos recibos · cobertura e lacunas** no diagnóstico do nó no Console. Ambos leem o mesmo DTO `history`: limites de tempo de origem, linhas verificadas/esperadas, contagens presentes/restauradas, horário de verificação, precisão de timestamp retida e lacunas explícitas. Uma lacuna recuperada exibe sua explicação, horário de verificação e ID de origem separado em `resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de origem verificado não certifica o histórico anterior. Um número desconhecido de linhas ausentes permanece desconhecido; uma fila vazia não pode transformá-lo em zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de métricas recusa pontos além do seu horizonte de histórico. Logs ausentes fora do horizonte de logs selecionado são contabilizados como `expiredRows` e permanecem nos arquivos de origem preservados; eles não são reinseridos apenas para serem podados novamente. As provas de commit descrevem uma auditoria em um determinado momento, não a retenção permanente de cada payload. Backups de banco de dados podem comprovar de forma independente os UUIDs de log existentes e seu conteúdo completo sem criar uma segunda cópia na tabela ativa.

### Bundles nativos reproduzíveis de nós {#reproducible-native-node-bundles}

Prepare atualizações nativas do daemon ao lado da versão em execução. Um bundle que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Bundles mais antigos sem lock mantêm seu caminho de instalação, mas as versões de suas dependências transitivas não ficam congeladas. Inclua e valide um lock ao preparar uma implantação repetível na frota.

Instalação e ativação são etapas separadas. A instalação verifica o hash do arquivo compactado, instala em um diretório irmão limpo, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo completo de instalação. Isso não repara uma release em execução no próprio local. Dependências nativas devem ser compiladas e testadas para o sistema operacional, a arquitetura e o runtime Node de destino; um runtime congelado do macOS não é um bundle do Linux.

Um daemon que ainda detém processos de aplicações precisa de uma reinicialização controlada para uma atualização completa do nó. Capture primeiro o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação ao framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve releases de aplicações, credenciais e dados durante o rollback; nunca restaure um banco de dados de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê em disco as declarações de bootstrap das aplicações previamente online usando o leitor isolado da versão candidata, o executável Node em uso, os argumentos de preload, o diretório de trabalho e o ambiente privado. Uma falha na leitura recusa a transição antes que qualquer processo seja parado ou qualquer dependência seja revinculada; a CLI e o Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado no inventário nem nos recibos de recuperação. Caminhos de bootstrap idênticos são verificados uma única vez, aplicações offline não são importadas e aplicações clássicas continuam cobertas por seus contratos de vinculação e integridade. A leitura tem um prazo total de dois minutos. Isso valida o carregador em relação às vinculações atuais das aplicações; não substitui o teste das vinculações candidatas em cópias isoladas.

Uma leitura de declaração não importa todos os módulos do worker. Antes de alternar um runtime de aplicação isolado ou fixado, verifique seu grafo físico completo de dependências npm, bem como os hashes de pacotes e addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm, mesmo que o Node tenha um módulo embutido (builtin) com o mesmo nome; um manifesto que o substitui pelo módulo embutido pode passar em uma verificação de hash enquanto falha em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto aos seus artefatos e rejeite snapshots incompletos antes de parar as aplicações.

Atualize um nó por vez. Verifique a integridade, a autenticação RPC e o progresso da replicação de cada aplicação anteriormente em execução antes de avançar para o próximo nó. Apenas um daemon em execução não satisfaz essa verificação. O [fluxo de transferência de backend](./backend-handoff.md) fica disponível somente após uma transição separada e previamente preparada do proprietário residente; uma atualização normal de bundle não altera silenciosamente a propriedade do processo nem a conta do sistema.

### Atualizações contínuas e substituição do banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo versionado com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra. Nós novos ainda aceitam confirmações antigas, registrando-as como não verificadas. Um worker que apenas envia dados (push) para um receptor personalizado precisa oferecer suporte a pull autenticado antes de atualizar seu controlador. Verifique se há um status atualizado da malha e um novo recibo antes de avançar a implantação.

Os IDs pendentes existentes permanecem inalterados durante a migração do SQLite. Entradas recém-adicionadas usam uma época de buffer aleatória persistente e uma sequência na transmissão. Portanto, um novo banco de dados local não pode colidir com os IDs do banco de dados anterior no ledger do master. Um recibo de outra época é recusado. Restaurar um snapshot de banco de dados não equivale a criar um novo banco de dados: restaure todo o seu estado em conjunto e coordene o replay com o master. Não copie tabelas nem redefina sequências manualmente.

As evidências do SQLite usam o executor público de migrações do Omnitron, sustentado por Titan e Kysera. As alterações de esquema e o histórico de migrações são confirmados juntos. A migração é aditiva e não tem rollback automático destrutivo. Masters mais antigos podem confirmar lotes de nós novos, mas seus recibos permanecem não verificados. Depois que um nó começa a emitir IDs qualificados por época, fazer o downgrade do seu binário exige um plano explícito de compatibilidade: um produtor mais antigo voltaria a usar IDs numéricos e poderia reenviar uma entrada pendente sob uma chave diferente no ledger. As verificações de compatibilidade do backend cobrem tanto o registro de migrações do master quanto o do nó local. A migração do master `014_replication_receipts` marca os resultados históricos como não verificados porque descartes anteriores não podem ser inferidos de forma confiável. O ledger de deduplicação tem uma janela de retenção; ele não é um arquivo ilimitado de entrega exatamente uma vez (exactly-once).

## Entregar uma atualização de sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano de host
enquanto seus serviços atuais continuam em execução. Trate a entrega e a ativação como
aprovações separadas. Use uma conta de administrador e mantenha os IDs originais
da caixa de entrada, os digests de manifesto e as revisões de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem contatar o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão local de catálogo do arquivo original e prova independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID local da caixa de entrada e manifesto para o destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um digest. `install` e `inspect` exigem esse digest e o manifesto original. A instalação deixa a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma caixa de entrada local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Mantenha o digest do destinatário obtido em `review`. Use-o para `operator` ou `plan` e para chamadas posteriores a `inbox-status` ou `inspect`. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a caixa de entrada do **plano**, seu manifesto, a revisão do destinatário e a revisão da seleção nativa. Confira as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |
| Observar uma troca direta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | Inspecione prévias retidas de runtime, retome a observação após perda de SSH ou do controlador, ou reconcilie uma instalação direta concluída de forma independente em um plano schema-5 não tentado (`observe-external --review <sha256>` usando o digest do recibo aceito de `runtime update status --journal` do host) sem parar cargas de trabalho nem reexecutar `apply`. |
| Par do gerenciador de usuário Linux | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Posicione um arquivo qualificado de operador do gerenciador de usuário (`xec host-operator --user-pair`), observe e entregue um plano schema-1 de `userDeploymentPolicy`, e execute ou observe o comando aprovado de par de usuário residente (`xec update deploy <policy>` com `kind: 'user'`). |

Estes são nomes de comandos. Use `--help` da CLI fixada para ver as entradas obrigatórias.
Somente o `apply` da transição pode solicitar a troca revisada. Tanto `apply`
quanto `recover` exigem o digest original de preparação em `--review`, além
do digest do destinatário em `--recipient-review`.

Para substituição direta a frio e não supervisionada A→C das três funções no Linux systemd
(incluindo systemd 249, usando argumentos literais de `systemd-run`), use
`xec update deploy <policy>` ou `xec update host-auto <policy>` quando o candidato C
anunciar `directPairRestartProtocol: 1` (qualificado no Node `22.23.4` ou `24.10.0`
com dois recibos consecutivos de build nativo `[A, C]`, ensaiando rollback automático
após 3 verificações não saudáveis ao longo de pelo menos 30s). Para hosts com gerenciador de usuário Linux
(`kind: 'user'`), `xec host-operator <commit> ... --user-pair` registra o
arquivo verificado de operador do gerenciador de usuário em `$OMNITRON_HOME/user-pair-operators/<review>`,
e `xec update deploy <policy>` conduz o staging de backend com revisão única,
a retenção/verificação/liberação do gateway (`omnitron stack maintenance --user-hold <hex>`)
e a transferência para o par de usuário residente (em que `verifyManagedBoot` recomprova recibos
instalados, executáveis, infraestrutura e árvores de release entre reinicializações
residentes). Use `xec update fetch <commit> ... --baseline-catalog <file>` para
separar downloads de arquivos de bloqueios de leitura em relação a um `NATIVE.json` revisado,
`xec update supersede-deploy <node-id> <request-id> --accepted <file>` para aposentar
uma entrada obsoleta `pending: 'prepare'` no diário local após uma instalação direta aceita
(nunca um apply incerto), e `xec host-client` para gerar um iniciador `0700`
que descarta privilégios de root via `runuser` para a CLI selecionada da conta de serviço.

**Se uma resposta for perdida**, mantenha a mesma caixa de entrada. Para a instalação de um receptor, use
`receiver inspect`. Para entrega passiva, compare `delivery inbox-status`
com `delivery inspect`. Para uma transição, verifique `system-transition status` /
`observe` e os recibos originais de instância e de
operador antes de considerar uma recuperação. Enviar outra solicitação de apply
pode interromper uma troca que já está em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint
inscrito, a conta e a instância física antes de receber arquivos.
`omnitron service system-preview` lê ambas as prévias retidas de runtime sob a
conta de serviço, e `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) supervisiona uma transição revisada de par systemd. Para hosts Linux com
gerenciador de usuário, `omnitron service user-operator`, `user-pair-prepare`,
`user-pair-import`, `user-pair` (`execute`, `observe`) e o worker oculto
`omnitron service user-pair-maintenance` cuidam do posicionamento arrendado do operador, da vinculação de plano,
das retenções de gateway e da execução de uso único. A reconciliação no lado do host pode inspecionar uma operação interrompida.
A inicialização para a frente após substituição externa exige um digest separado de `review-forward`.
`omnitron service system-transition-worker` é um worker oculto
iniciado pelo mecanismo de transição. Não o invoque manualmente.

Consulte o [guia de atualização de hosts 0.4.47](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md),
o [guia de implantação](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) e o
[guia de capacidade de cluster](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md)
para entradas de qualificação, condições de admissão, políticas de capacidade de réplicas e procedimentos de recuperação.

### Capacidade do cluster e admissão gradual {#cluster-capacity-and-rolling-admission}

Declare o campo opcional `capacity` (`StackCapacity`) em uma stack no `omnitron.config.ts` para
calcular as réplicas necessárias (`serving + reserveNodes` a partir do pico de conexões, pico
de requisições por segundo e margem de folga) e o custo mínimo opcional do host. Implantações graduais
no cluster pausam automaticamente se restarem menos de `required - 1` outros hosts prontos
(com observações de idade `<= 30s`), priorizam o proprietário da migração seguido por
slots confirmados como vazios ou parados e fixam a alocação de banco de dados Redis em toda a stack antes
da seleção por nó. Inspecione e prepare adições com
`omnitron topology capacity <project> <stack> [--draft]`.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos para cada região independente. Um
único plano de controle entre regiões exige que cada participante alcance o mesmo
primário gravável dentro do orçamento de lease. Nós administrados de forma independente podem
usar o inventário e a replicação de frota sem se inscrever em um cluster.

## Perda de conectividade e failover de banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação falha ou o
prazo local expira. Um worker que não consegue ler o primário autoritativo
recusa um novo efeito de parada. Uma réplica de leitura em standby não pode autorizar uma parada.
Após uma recuperação de banco de dados, compare o histórico de leases restaurado com as épocas
aceitas pelos destinatários. Uma época mais antiga ou uma encarnação conflitante na mesma
época exige reconciliação. Mantenha os proprietários de aplicação existentes e inspecione
os recibos do nó antes de tentar novamente uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| ---- | ------- |
| Verificar o estado do cluster | `omnitron cluster status` |
| Liberar a liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Listar membros da frota e retenções | `omnitron fleet list` |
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

- **Tratar um líder observado como autorização para um efeito posterior.** Exija
  uma época atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um único namespace de coordenação.** Todos
  os candidatos devem usar uma única autoridade gravável cuja recuperação preserve as épocas.
- **Misturar votação legada entre pares com leases do PostgreSQL.** Faça a transição de todos os
  participantes habilitados por meio de um plano revisado antes de admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine as épocas de isolamento (fencing); libere a propriedade
  sem excluir seu histórico.
- **Esperas ilimitadas de pool ou bloqueio.** Configure prazos finitos de aquisição no pool;
  operações de lease já limitam instruções SQL e esperas de bloqueio.
- **Tratar `OmnitronSync` como RPC de baixa latência.** Trata-se de replicação em lote
  com cadência nominal de pull do mestre de 15 s. Para coordenação em tempo real
  entre daemons, use RPC direto para o serviço
  relevante.
- **Editar `data/daemon-state.db` de um escravo esperando que a alteração se propague.**
  Escravos ficam a jusante da configuração do mestre. Edições são sobrescritas na
  próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde o
  cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
