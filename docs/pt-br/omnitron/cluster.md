---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron em múltiplos nós — eleição de líder, replicação de estado e operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas
coordenam esses nós: **cluster** (eleição de líder e consistência do
plano de controle) e **frota** (inventário de nós e consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular — nada
disso é executado sem `cluster.enabled: true` ou nós de frota
registrados.

Verificado em `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para uma introdução visual à topologia de proprietário, guardian e nós e à
terminologia do Console, comece pelo [guia de arquitetura](./architecture.md).

## Dois papéis, duas camadas {#two-roles-two-layers}

| Camada | Conceito | ID do serviço |
| ----- | ------- | ---------- |
| Cluster | Líder / seguidor entre um pequeno conjunto de daemons | `OmnitronCluster` |
| Frota | Inventário de nós, operações de frota entre nós | `OmnitronFleet`, `OmnitronNodes` |
| Sincronização de estado | Replicação em lote de daemon para daemon | `OmnitronSync` |

Um daemon em `role: master` atua como plano de controle. Um daemon em
`role: slave` é executado de forma autônoma e sincroniza de volta com o master via
`OmnitronSync`. A coordenação de cluster opcional observa o titular atual do lease no banco de dados via
`OmnitronCluster`; ela não transfere automaticamente a propriedade da aplicação.

## Quando usar cada opção {#when-to-use-what}

| Cenário | Use |
| ----- | --- |
| Máquina única, sem necessidade de alta disponibilidade (HA) | Nenhum — padrão `role: master`, sem cluster |
| Várias máquinas, sem conceito de líder (cada daemon independente) | Frota — registre nós e faça consultas entre eles |
| Vários controladores que exigem uma observação compartilhada de autoridade | Coordenação opcional por lease no PostgreSQL; efeitos externos ainda exigem fencing no destinatário |
| Múltiplas regiões com bordas autônomas sincronizando para um master central | Frota + padrão de papéis master-slave (sem necessidade de cluster) |

## Coordenação com autoridade no PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` agora usa o provedor opcional
`@omnitron-dev/titan-database/coordination`. Uma linha em
`titan_database_leases` registra a identidade do controlador, uma nova encarnação para
cada ciclo de vida do processo, uma época decimal durável e a expiração medida pelo PostgreSQL.
A migração `016_cluster_lease` cria essa tabela por meio da fachada de migrações do Omnitron.
O provedor não cria tabelas durante a inicialização.

Isso substitui a implementação anterior de eleição entre pares. `requestVote` e
`leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se anunciar
como líder, alterar um mandato ou suprimir eleições. Todos os métodos RPC restantes do cluster
exigem autoridade autenticada.

A aquisição e a renovação fazem commit de forma síncrona. Os concorrentes são serializados pela
mesma linha do banco de dados; liberar um lease preserva a época em vez de excluí-la.
Um novo proprietário recebe uma época maior. Uma concessão expirada não pode ser renovada, e um proprietário
antigo não pode liberar o lease de seu sucessor. Strings decimais preservam épocas acima
do intervalo de inteiros seguros do JavaScript.

O PostgreSQL fornece [inserção com detecção de conflitos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueio de linha](https://www.postgresql.org/docs/current/explicit-locking.html) e
[o relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política de recuperação/failover
deve preservar as épocas confirmadas. Trata-se de coordenação apoiada por banco de dados, não de um
quórum Raft independente nem de um log de comandos replicado do Omnitron.

### Autoridade e fencing de efeitos {#authority-and-effect-fencing}

Um worker admite a parada de uma stack gerenciada somente após verificar a assinatura Ed25519
do controlador e ler o lease atual no PostgreSQL primário gravável. O
plano assinado vincula o cluster e o nó registrados, o projeto e a stack de origem, a revisão
do proprietário, as gerações da aplicação, os IDs imutáveis dos contêineres e a expiração. O worker
lembra a maior época aceita em seu estado durável. Ele verifica a autoridade
novamente entre o desligamento da aplicação, o encerramento da infraestrutura e a remoção de contêineres.
A perda do lease pode deixar uma parada parcial. Inspecione o resultado por nó e obtenha um novo
plano do líder atual antes de continuar. O trabalho admitido antes de uma transferência pode
concluir. Um nó inacessível permanece não confirmado.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação do PostgreSQL.
O protocolo do destinatário oferece suporte a `stack.stop` e `stack.resume-installed`.
A recuperação vincula a última parada do nó, as gerações da aplicação, a release mantida, a configuração
de inicialização e a alocação a uma nova operação assinada. Cada nó verifica o lease
ativo antes de abrir seu proprietário e antes de despachar cada inicialização. Uma inicialização já
admitida pode concluir durante uma transferência de liderança. Inicializações posteriores exigem autoridade
atual. Um plano de recuperação tem uma janela de admissão de cinco minutos. Novas implantações e o provisionamento de infraestrutura exigem adaptadores de destinatário
separados. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications). O failover com estado também
precisa de uma barreira de fencing imposta pelo serviço de dados. Consulte os [portões de entrega](./release-readiness.md).

O controlador limita o frescor local desde **antes** da requisição ao banco de dados, usando
tempo monotônico e uma proteção de expiração baseada em relógio de parede para suspensão do host. Uma resposta atrasada
não pode iniciar um novo ciclo de vida completo. Falha de banco de dados, perda de renovação ou confirmação
expirada transforma o controlador em seguidor. Requisições pendentes não podem reativá-lo
após desligamento ou renúncia solicitada pelo operador.

### Registrar um controlador ou worker {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de autoridade compartilhado.
Configure o ambiente do serviço do daemon com `OMNITRON_CLUSTER_DATABASE_URL`.
Conceda aos controladores `SELECT`, `INSERT` e `UPDATE` em `titan_database_leases`.
Os workers exigem apenas `SELECT`. Conexões remotas exigem `sslmode=verify-full`.
Use uma política de failover do banco de dados que preserve gravações de lease confirmadas.

Defina os campos a seguir no `$OMNITRON_HOME/config.json` privado da instância.
Use o mesmo ID de cluster entre os participantes e um ID de destinatário exclusivo e estável por
instalação. Fixe o `nodeId` correspondente de cada destino na topologia da sua stack. O
endereço de um nó pode mudar independentemente da identidade que aceitou uma alocação.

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
de heartbeat. Os controladores também precisam de uma identidade local de frota para eleição. O registro
durável de um worker rejeita configuração ausente ou uma identidade diferente na reinicialização.
Frotas comuns com um único controlador podem usar o modo desativado padrão.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticação | Efeito |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin ou serviço do plano de controle | Coordenação, motivo da autoridade, época, líder observado e frescor do lease |
| `stepDown()` | administrador | Rebaixar localmente, liberar esta época e aguardar um intervalo de lease antes de disputar novamente |
| `isLeader()` | viewer/operator/admin ou serviço do plano de controle | Se este controlador possui atualmente uma concessão recente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
as operações de destinatário compatíveis com este backend em `fencedOperations`.
Use `omnitron --json cluster status` em automações. `participant` distingue um
controlador, um worker registrado e um daemon independente. Workers informam sua identidade
registrada. Um par legado sem o serviço de diagnóstico produz participação desconhecida
e um código de saída da CLI diferente de zero. A verificação prévia de recuperação verifica as capacidades
do proprietário do processo e as evidências retidas separadamente.
`term` é uma string decimal de época, ou `null` quando nenhuma autoridade foi observada.
Uma observação expirada não possui `leaderId`. O campo anterior `votedFor` foi removido.
A CLI reporta a mesma autoridade e os mesmos motivos retornados ao diagnóstico de nós do Console.

Se a liberação de um lease não puder ser confirmada, a renúncia relata falha; o controlador
local permanece rebaixado e o lease do banco de dados expira normalmente. Ele nunca
afirma que outro controlador já assumiu. O desligamento do processo também
invalida resultados pendentes de aquisição/renovação antes de liberar a autoridade.

### Limite de atualização {#upgrade-boundary}

Prepare a expansão aditiva do esquema e mantenha um artefato de rollback verificado
antes de substituir um backend. Processos master/slave existentes não precisam da coordenação
de cluster ativada. Não misture controladores legados de eleição entre pares com controladores
de lease em um plano de controle ativo: desative a eleição legada em todos os
seus participantes antes de admitir o novo modo de coordenação. Esta alteração sozinha
não transfere cargas de trabalho em execução nem comprova que um failover com estado seja seguro.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do cluster é bem-sucedida em um controlador.
O rastreador expõe auxiliares de comparação e sincronização. A distribuição automática
de arquivos de ecossistema entre controladores não está conectada à inicialização do daemon. Provisione
as declarações revisadas em cada controlador de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Distinto de clusters. Uma frota é qualquer conjunto de nós registrados;
eles não precisam de eleição de líder.

| Método | Autenticação | Efeito |
| ------ | ---- | ------ |
| `listNodes()` | viewer | Todos os nós de frota registrados |
| `getNode({nodeId})` | viewer | Um nó por ID |
| `getSummary()` | viewer | Saúde agregada e contagens |
| `registerNode(registration)` | operator | Adicionar um nó à frota |
| `removeNode({nodeId})` | operator | Remover |
| `setRole({nodeId, role})` | operator | Promover / rebaixar |
| `drainNode({nodeId})` | operator | Aplicar um bloqueio de alocação no endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | operator | Remover o bloqueio de alocação quando o heartbeat do nó estiver recente (`<= 30s`) e `drainRevision` corresponder |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Remover o bloqueio de alocação em um nó offline e marcá-lo como offline |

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

`FleetSummary` também reporta `drainingNodes` junto às contagens de nós online/offline. A drenagem aplica um bloqueio de admissão naquele endpoint exato (`host` sem diferenciar maiúsculas de minúsculas + `port`) para que novas alocações o ignorem enquanto as cargas de trabalho em execução permanecem online até serem migradas ou interrompidas explicitamente.

### Disponibilidade da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo configurado de verificação de saúde. A saúde e a conectividade remotas vêm de verificações contra nós registrados e observações autenticadas da malha. Um chamador não pode atualizar a disponibilidade de um nó arbitrário fornecendo seu ID.

O limite de detecção offline da frota é controlado por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(`90_000 ms` por padrão).

## `OmnitronNodes` — gerenciamento estendido de nós {#omnitronnodes--extended-node-management}

O serviço de frota mantém o registro ativo; `OmnitronNodes` mantém
o **inventário registrado** (nós declarados, credenciais SSH e
histórico de saúde). Eles se sobrepõem, mas atendem a propósitos diferentes.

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

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna
o histórico de saúde agrupado em segmentos de tempo. O aplicativo web usa
isso para as barras de disponibilidade verde/amarela/vermelha.

| Parâmetro | Padrão (método RPC) |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento reporta o uptime de ping / omnitron como uma porcentagem
de `0.0–1.0`. (O worker do monitor de saúde do daemon mantém uma janela de
retenção mais longa — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — mas esses valores regem o armazenamento de verificações, não a
janela padrão deste método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

O mecanismo de replicação mestre-escravo. Os nós escravos coletam localmente
métricas, logs, rastreamentos e eventos de alerta. O nó mestre busca lotes pela
conexão Netron autenticada a cada 15 segundos, faz a ingestão deles e confirma os
IDs aceitos, duplicados ou explicitamente descartados. Entradas com falha
permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado do escravo: busca dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs atomicamente e registra o resultado como confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos da fila, histórico durável de recibos, progresso contíguo e perdas registradas |

Para histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation`
por meio da [reconciliação pelo controlador](#reconcile-historical-metric-receipts).
Os métodos exclusivos de máquina `issueAlertDrill` e `inspectAlertDrill` fornecem
o lado do worker da [simulação de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec até o daemon e apresenta seu token bearer apenas ao listener de loopback numérico. Uma porta TCP pública acessível permite apenas uma sonda de disponibilidade. O discador de malha integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo peer Netron 30 segundos antes da expiração, consolidando chamadas concorrentes e leituras de heartbeat. O túnel SSH e as operações em execução permanecem ativos. O nó verifica de forma independente a identidade assinada e sua expiração em cada invocação.

A renovação de credenciais tem prazo de dez segundos. Em caso de falha, o envio da operação em espera é bloqueado e ocorre reconexão com uma nova credencial, sem reexecutar nenhuma mutação da aplicação. Uma assinatura rejeitada limpa o segredo de assinatura em cache do nó, enquanto um timeout de transporte não indica que o segredo está incorreto. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem material de credencial. A CLI e o Console diferenciam uma identidade expirada de uma conexão autenticada saudável.

Atualize o mestre antes dos nós ao introduzir expiração de token por chamada: mestres antigos não conseguem renovar a identidade de um peer admitido. Um discador personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após a expiração. Uma conexão simples não autenticada pode sondar disponibilidade, mas não pode replicar.

A autenticação da malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping comprova acessibilidade. Ler a versão de uma release para admissão, consultar uma caixa de saída e emitir comandos exigem o peer autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon deixam esse endereço indisponível para controle até que o registro seja inequívoco.

As implantações de stack usam o mesmo host de daemon registrado, porta e ID de nó opcional da malha. Uma falha no registro ou no repositório de confiança interrompe a implantação antes do envio via SSH.

Para o bootstrap SSH, compare a impressão digital observada do host com uma cópia confiável independente antes de aprová-la. A automação usa o pin registrado para o host, a porta SSH e o usuário exatos. Sem um pin, o Xec exige uma entrada correspondente existente no `known_hosts` da conta do controlador. Uma nova máquina precisa de uma decisão explícita de confiança antes de receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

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
- Os escravos armazenam em buffer as categorias de dados habilitadas no SQLite WAL local com `synchronous=FULL`. O orçamento de bytes configurado pode descartar as entradas não entregues mais antigas; essas perdas são registradas.
- A busca pelo mestre é retomada após reconexão autenticada; entradas com falha permanecem no buffer.
- A nova tentativa de conexão usa backoff exponencial; os processos de aplicação continuam de forma independente.
- Lotes idempotentes — seguros para novas tentativas.
- Resolução de conflitos: o timestamp do mestre prevalece para configuração; os
  dados do escravo são apenas de anexação.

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

Se o mestre estiver offline, as aplicações nos escravos continuam de forma independente.
A replicação retém dados até o limite de buffer configurado. Quando o mestre retorna,
os dados pendentes são drenados nas varreduras seguintes; o status também preserva
evidências de qualquer perda.

### Leitura separada de conexão, fila pendente e entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e os detalhes do nó no Console usam a mesma interpretação
por meio do ponto de entrada compatível com navegador `@omnitron-dev/omnitron/sync-reading`:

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

Um canal RPC conectado comprova acessibilidade, não replicação. Um status recente é
obrigatório antes que o mestre informe progresso. Uma fila vazia está drenada; uma
confirmação recente com uma fila nova indica que está acompanhando o ritmo. Dados
pendentes antigos indicam recuperação em andamento, e uma fila sem confirmação recente
está atrasada. As durações são medidas no nó de origem para que a diferença de relógio
entre hosts não gere atraso artificial.

Novos nós informam os bytes exatos de payload em UTF-8. `bufferSize` abrange payloads
pendentes; `retainedBufferSize` também inclui entradas liberadas aguardando retenção.
Nenhum dos dois representa o tamanho em disco do SQLite, de seus índices ou do WAL.
Um singleton mantido por gatilhos transacionais somado a buscas indexadas fornece o
status sem varrer toda a fila a cada consulta. Esquemas legados usam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou remoções por limite |
| `committedThrough` | Recibos duráveis contíguos de payload a partir de `firstTrackedId`; para em uma entrada pendente, não verificada ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco ou por reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas rejeitadas permanentemente e liberadas após o registro da recusa |
| `unverifiedRows` | Entradas liberadas sem prova durável de payload |
| `evictedRows` | Entradas não entregues removidas pelos limites locais de buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` posteriores e escopo da prova (`master` ou `source`) |

Uma contagem `unverifiedRows` igual a zero cobre esta época registrada a partir de
`firstTrackedId`. Linhas mais antigas no buffer podem ter `syncOutcome = NULL`
porque seu receptor é anterior à contabilização de recibos. Essa ausência não
determina persistência nem perda; essas linhas estão fora desta fronteira de
reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings que preservam a precisão de inteiros. Uma
fronteira anterior ao primeiro registro rastreado indica ausência de recibos
contíguos demonstrados até o momento. Os totais correspondem à época de
rastreamento declarada. As perdas continuam visíveis mesmo quando a fila fica
vazia; reinicializações e etapas de retenção não devem apagá-las.

O mestre persiste o resultado de cada recibo na mesma transação dos seus dados.
Uma resposta perdida e um lote repetido preservam esse resultado: um descarte anterior
nunca se torna uma duplicata confirmada. Se o registro de um descarte falhar, a origem
mantém essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas
são gravadas pelo adaptador PostgreSQL do Titan nessa mesma transação. Recibos
bem-sucedidos comprovam, portanto, que tanto o payload quanto seu registro no razão
foram confirmados. O timestamp original de medição e o nó de origem autenticado são
preservados.

Em daemons escravos atualizados, o adaptador SQLite do Titan grava o histórico de
gráficos e a caixa de saída de replicação em uma única transação. Uma falha na
gravação da caixa de saída reverte ambas as operações; novas tentativas com os mesmos
IDs de amostra não enfileiram duplicatas. Isso substitui a marca d'água de consulta
que podia ignorar amostras atrasadas. A retenção de gráficos nunca remove entradas
não entregues da caixa de saída.

Entradas históricas de `unverifiedRows` não são promovidas automaticamente por uma
atualização. Um destino mais antigo em memória pode ter recebido valores sem persistir
suas amostras originais. Nós mais antigos podem receber novos recibos duráveis
imediatamente, mas precisam da própria atualização de backend para obter a caixa de
saída local atômica. Limites de buffer e contadores de perdas conhecidas continuam
valendo; consulte os [diagnósticos de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliação de recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas
retidas e liberadas. Adicione `--restore` quando a intenção for reparar o histórico
identificado. As páginas são limitadas por quantidade de entradas e bytes, fixam a
época/fronteira de origem e retornam um cursor por keyset. A coleta e a replicação
normais continuam de forma independente.

Uma amostra corresponde somente quando nome da métrica, aplicação, nó de origem,
rótulos, timestamp original e valor coincidem. Gráficos reamostrados não são
amostras exatas de origem. Reutilizar uma identidade com conteúdo diferente faz a
transação falhar. O histórico ausente é restaurado usando a mesma identidade de
amostra estável e o mesmo adaptador PostgreSQL do Titan usado na ingestão normal.
Restaurar um ponto antigo não substitui o valor mais recente do gauge.

O diário `sync_reconciliations` do mestre registra uma nova prova `present` ou
`restored`, hash do payload, identidade da amostra, época de origem, resultado
original no razão, ID do recibo e horário de verificação. Amostras restauradas,
provas e contadores de resumo são confirmados juntos. A declaração original
`sync_ingested` é preservada: um reparo hoje não comprova que o receptor legado
confirmou os dados na entrega original.

Na origem, a prova deve corresponder ao payload imutável ainda retido e à época.
Seu diário, a redução de `unverifiedRows` e o aumento de `committedRows` são
confirmados em uma única transação SQLite WAL/FULL. A confirmação reserva o escritor
do SQLite antes de ler o snapshot da origem, de modo que a ingestão ativa concorrente
não possa invalidar uma promoção adiada de leitura para escrita. Os valores originais
de `syncOutcome` e `syncedAt` permanecem inalterados. Páginas repetidas e respostas
perdidas não podem contabilizar nem restaurar uma entrada duas vezes. Tente novamente
o mesmo cursor após uma falha; não é necessário redefinir a fila nem restaurar o
banco de dados. Outras categorias, payloads removidos pela retenção, entradas
rejeitadas, conteúdo conflitante e outra época não podem ser certificados por esse
caminho de recuperação de métricas.

O diário opcional possui seu próprio histórico com checksum em
`sync_reconciliation_migrations`, usando o executor público de migrações do Omnitron
por meio de Titan/Kysera. Ele adiciona duas tabelas e deixa o registro principal
inalterado. Um worker revisado compilado com o mesmo código pode reconciliar um nó
mais antigo em paralelo ao daemon em execução, sem alterar a propriedade da aplicação
nem as unidades de serviço. Fixe e verifique o worker, use as dependências nativas
existentes do nó e teste reabrir o banco de dados com o runtime antigo antes. A CLI
normal usa RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados já confirmados que
sumiram após a retenção não são ressuscitados silenciosamente. Uma prova registra um
commit passado, não a retenção indefinida de payloads nem a disponibilidade de
réplicas/backups. Os diários de prova retêm hashes e identidades de forma independente
da retenção de gráficos e da fila, sem os payloads completos. Enquanto restar qualquer
lacuna histórica não resolvida ou perda registrada, a fronteira contígua é
conservadora e pode permanecer no seu limite anterior. Ela só avança além dessa
incerteza quando todas as lacunas forem resolvidas e nenhuma perda conhecida restar.
A CLI e o Console diferenciam contagens verificadas/restauradas do histórico não
resolvido; um diário de prova ilegível continua sendo um erro explícito de
diagnóstico.

### Histórico antes dos recibos de entrega {#history-before-delivery-receipts}

Os dados anteriores a `firstTrackedId` não possuem prova original de entrega durável. O comando padrão `node reconcile` permanece deliberadamente dentro da fronteira rastreada. Uma auditoria separada do histórico retido pode estabelecer o que existe agora sem reescrever as declarações originais nem recuar essa fronteira.

Use esta ordem ao recuperar histórico legado:

1. Preserve snapshots consistentes do SQLite em seus nós de origem antes que a retenção da fila remova mais evidências. Inventarie snapshots mais antigos e backups do PostgreSQL; exclua bancos de dados de validação e registros sintéticos de smoke test.
2. Verifique as identidades sobrepostas das fontes em relação ao seu conteúdo completo. Una snapshots repetidos pela sequência original do buffer ou pelo UUID do log. Registre os hashes dos arquivos de origem, os limites exatos de tempo, as contagens de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas delimitadas em comparação com o destino. Uma métrica deve corresponder ao seu nome, valor, timestamp e rótulos normalizados originais. Um gauge reamostrado não é uma medição original. Logs antigos do SQLite retinham milissegundos em vez da sequência transmitida em microssegundos: compare na precisão retida, incluindo todos os campos estruturados e o número de registros iguais.
4. Restaure apenas os registros elegíveis ausentes. `reconcileHistoryPage` usa o adaptador de transação PostgreSQL do Titan; payloads, provas de página e contadores de progresso são confirmados em conjunto com configurações duráveis do PostgreSQL. Mantenha o transporte autenticado, o runtime nativo e os orçamentos de memória/página explícitos no worker de manutenção revisado. O daemon nunca instala nem executa um implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve os snapshots e o relatório de auditoria, incluindo qualquer intervalo não resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes nos snapshots do banco de dados. Preserve os arquivos originais em seu host, incluindo um intervalo fixo de bytes para arquivos ativos. Importe apenas registros com um timestamp absoluto confiável e uma identidade de evento inequívoca. Verifique tanto o conteúdo estruturado completo quanto o horário e a mensagem do evento existente antes de inserir: uma divergência de metadados é um caso explícito não resolvido, não permissão para adicionar uma duplicata ou sobrescrever a linha antiga. Mantenha linhas sem data e registros multilinhas incompletos arquivados; uma contagem de linhas físicas não é uma contagem de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidências adicionais de identidade. Por exemplo, dois registros adjacentes de ciclo de vida podem citar valores diferentes de `workerId` no mesmo milissegundo. Compare as linhas originais, seus hashes e todos os campos armazenados antes de tratá-los como dois eventos. Um valor de metadados diferente, por si só, não determina se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` e uma `explanation` concisa. A referência deve corresponder a uma fonte já verificada no mesmo nó e na mesma categoria, com uma contagem positiva conhecida de lacunas igual à contagem esperada da nova fonte. O manifesto original e as provas de página permanecem inalterados. Contagens desconhecidas, impressões digitais alteradas, recuperações concorrentes e registros expirados não podem fechar uma lacuna. Apenas a transação final contendo todas as linhas esperadas e a cadeia de hashes correta expõe a prova separada de recuperação. Essas são operações de manutenção revisadas, não uma nova RPC que aceita sinalizadores arbitrários de resolução.

`sync_history_sources` armazena manifestos imutáveis e o progresso; `sync_history_pages` armazena hashes de página ordenados e resultados de commit. Seu histórico separado de migrações com checksum usa o executor Omnitron/Titan/Kysera. As páginas formam uma cadeia de hashes cujo digest final e contagem total de linhas devem corresponder ao manifesto de origem. Uma resposta perdida pode reproduzir a mesma página; dados alterados, uma cadeia quebrada ou uma identidade conflitante fazem a transação falhar. Uma importação parcial permanece explicitamente parcial. A ingestão normal, os gauges ativos, os contadores de origem e a propriedade das aplicações não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico antes dos recibos · cobertura e lacunas** no diagnóstico do nó no Console. Ambos leem o mesmo DTO `history`: limites de tempo da fonte, linhas verificadas/esperadas, contagens presentes/restauradas, horário de verificação, precisão de timestamp retida e lacunas explícitas. Uma lacuna recuperada exibe sua explicação, o horário de verificação e o ID da fonte separada em `resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de fonte verificado não certifica o histórico anterior. Um número desconhecido de linhas ausentes permanece desconhecido; uma fila vazia não pode transformá-lo em zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de métricas recusa pontos além do seu horizonte de histórico. Logs ausentes fora do horizonte de logs selecionado são contabilizados como `expiredRows` e permanecem nos arquivos de origem preservados; eles não são reinseridos apenas para serem expurgados novamente. Provas de commit descrevem uma auditoria em um momento específico, não a retenção permanente de cada payload. Backups de banco de dados podem comprovar de forma independente UUIDs de log existentes e seu conteúdo completo sem criar uma segunda cópia na tabela ativa.

### Pacotes nativos reproduzíveis de nós {#reproducible-native-node-bundles}

Prepare atualizações nativas do daemon ao lado da versão em execução. Um pacote que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Pacotes mais antigos sem um lock mantêm seu caminho de instalação, mas as versões de suas dependências transitivas não ficam congeladas. Inclua e valide um lock ao preparar uma implantação repetível na frota.

Instalação e ativação são etapas separadas. A instalação verifica o hash do arquivo compactado, instala em um diretório irmão novo, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo completo de instalação. Isso não repara uma release em execução no local. Dependências nativas devem ser compiladas e testadas para o sistema operacional, a arquitetura e o runtime Node de destino; um runtime congelado do macOS não é um pacote Linux.

Um daemon que ainda possui processos de aplicação precisa de uma reinicialização controlada para uma atualização completa do nó. Capture primeiro o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação ao framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve releases, credenciais e dados das aplicações durante a reversão; nunca restaure um banco de dados de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê as declarações de bootstrap em disco das aplicações anteriormente online com o leitor isolado do candidato, o executável Node em uso, os argumentos de pré-carregamento, o diretório de trabalho e o ambiente privado. Uma leitura com falha recusa a transição antes que qualquer processo seja parado ou qualquer dependência seja revinculada; a CLI e o Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado no inventário nem nos recibos de recuperação. Caminhos de bootstrap idênticos são verificados uma única vez, aplicações offline não são importadas e aplicações clássicas permanecem cobertas por seus contratos de vinculação e integridade. A leitura tem um prazo total de dois minutos. Isso valida o carregador em relação às vinculações atuais das aplicações; não substitui o teste das vinculações candidatas em cópias isoladas.

Uma leitura de declaração não importa todos os módulos do worker. Antes de trocar um runtime de aplicação isolado ou fixado, verifique seu grafo físico completo de dependências npm, bem como os hashes de pacote e os addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm, mesmo que o Node tenha um módulo interno com o mesmo nome; um manifesto que substitui o pacote pelo módulo interno pode passar na verificação de hash e falhar em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto aos seus artefatos e rejeite snapshots incompletos antes de parar as aplicações.

Atualize um nó por vez. Verifique a integridade, a autenticação RPC e o progresso de replicação de cada aplicação anteriormente em execução antes de avançar para o próximo nó. Um daemon em execução, por si só, não satisfaz essa verificação. O [fluxo de transferência do backend](./backend-handoff.md) fica disponível somente após uma transição de proprietário residente preparada separadamente; uma atualização normal de pacote não altera silenciosamente a propriedade do processo nem a conta do sistema.

### Atualizações graduais e substituição de banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo versionado com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra. Novos nós ainda aceitam confirmações antigas, registrando-as como não verificadas. Um worker que apenas envia dados por push para um receptor personalizado precisa suportar pull autenticado antes de atualizar seu controlador. Verifique um status recente da malha (mesh) e um novo recibo antes de avançar a atualização gradual.

IDs pendentes existentes permanecem inalterados durante a migração do SQLite. Novas entradas anexadas usam uma época de buffer aleatória persistente e uma sequência na transmissão. Portanto, um novo banco de dados local não pode colidir com os IDs do banco de dados anterior no ledger do master. Um recibo de outra época é recusado. Restaurar um snapshot de banco de dados não equivale a criar um novo banco de dados: restaure todo o seu estado em conjunto e coordene o replay com o master. Não copie tabelas nem redefina sequências manualmente.

As evidências do SQLite usam o executor público de migrações do Omnitron, apoiado por Titan e Kysera. As alterações de esquema e o histórico de migrações são confirmados juntos. A migração é aditiva e não possui reversão automática destrutiva. Masters mais antigos podem confirmar novos lotes de nós, mas seus recibos permanecem não verificados. Depois que um nó começa a emitir IDs qualificados por época, fazer downgrade do seu binário exige um plano explícito de compatibilidade: um produtor mais antigo voltaria a usar IDs numéricos e poderia reenviar uma entrada pendente sob uma chave de ledger diferente. As verificações de compatibilidade do backend cobrem os registros de migração tanto do master quanto dos nós locais. A migração `014_replication_receipts` do master marca resultados históricos como não verificados porque descartes anteriores não podem ser inferidos de forma confiável. O ledger de deduplicação tem uma janela de retenção; ele não é um arquivo ilimitado de entrega exatamente uma vez.

## Entregar uma atualização do sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano de host
enquanto seus serviços atuais continuam em execução. Trate a entrega e a ativação
como aprovações separadas. Use uma conta de administrador e mantenha os IDs de
caixa de entrada originais, os digests de manifesto e as revisões de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem contatar o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão local de catálogo do arquivo original e prova independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID de caixa de entrada local e manifesto para o destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um digest. `install` e `inspect` exigem esse digest e o manifesto original. A instalação mantém a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma caixa de entrada local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Guarde o digest do destinatário obtido em `review`. Use-o para `operator` ou `plan` e para `inbox-status` ou `inspect` posteriores. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a caixa de entrada do **plano**, seu manifesto, a revisão do destinatário e a revisão de seleção nativa. Verifique as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |
| Observar uma troca direta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Inspecione as prévias de runtime retidas ou retome a observação após perda de SSH/controlador sem interromper cargas de trabalho nem reexecutar `apply`. |

Estes são nomes de comandos. Use `--help` da CLI fixada para consultar as entradas
obrigatórias. Apenas o `apply` da transição pode solicitar a troca revisada. Tanto
`apply` quanto `recover` exigem o digest de preparação original em `--review`,
além do digest do destinatário em `--recipient-review`.

Para substituição direta a frio A→C não assistida das três funções no Linux systemd
(incluindo systemd 249, usando argumentos literais de `systemd-run`), use
`xec update deploy <policy>` ou `xec update host-auto <policy>` quando o candidato C
anunciar `directPairRestartProtocol: 1` (qualificado no Node `22.23.4` ou `24.10.0`
com dois recibos consecutivos de build nativo `[A, C]`, ensaiando rollback automático
após 3 verificações não saudáveis ao longo de pelo menos 30s). Use `xec host-client`
para gerar um launcher `0700` que descarta privilégios de root via `runuser` para a
CLI selecionada da conta de serviço.

**Se uma resposta for perdida**, mantenha a mesma caixa de entrada. Para uma
instalação de receptor, use `receiver inspect`. Para entrega passiva, compare
`delivery inbox-status` com `delivery inspect`. Para uma transição, verifique
`system-transition status` / `observe` e os recibos originais da instância e do
operador antes de considerar a recuperação. Enviar outra solicitação de aplicação
pode interromper uma troca que já está em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint registrado,
a conta e a instância física antes de receber arquivos.
`omnitron service system-preview` lê ambas as prévias de runtime retidas sob a
conta de serviço, e `omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`) supervisiona uma transição revisada de par systemd. A reconciliação
no lado do host pode inspecionar uma operação interrompida.
A inicialização em avanço (forward boot) após substituição externa exige um digest
separado de `review-forward`. `omnitron service system-transition-worker` é um worker
oculto iniciado pelo mecanismo de transição. Não o invoque manualmente.

Consulte o [guia de atualização de host da 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
o [guia de implantação](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) e o
[guia de capacidade do cluster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
para entradas de qualificação, condições de admissão, políticas de capacidade de réplicas e procedimentos de recuperação.

### Capacidade do cluster e admissão gradual {#cluster-capacity-and-rolling-admission}

Declare o campo opcional `capacity` (`StackCapacity`) em uma stack em `omnitron.config.ts`
para calcular as réplicas necessárias (`serving + reserveNodes` a partir do pico de conexões,
pico de requisições por segundo e margem de folga) e o custo mínimo opcional do host.
Implantações graduais de cluster pausam automaticamente se restarem menos de `required - 1`
outros hosts prontos (com observações de idade `<= 30s`), priorizam o proprietário da
migração seguido por slots confirmados como vazios ou parados, e fixam a alocação de bancos
de dados Redis em toda a stack antes da seleção por nó. Inspecione e prepare adições com
`omnitron topology capacity <project> <stack> [--draft]`.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos para cada região
independente. Um único plano de controle entre regiões exige que cada participante
alcance o mesmo primário gravável dentro do orçamento do seu lease. Nós administrados
de forma independente podem usar o inventário e a replicação de frota sem ingressar
em um cluster.

## Perda de conectividade e failover de banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação
falha ou o prazo local expira. Um worker que não consegue ler o primário
autoritativo recusa um novo efeito de parada. Uma réplica em espera legível não
pode autorizar uma parada.
Após uma recuperação de banco de dados, compare o histórico de leases restaurado
com os epochs aceitos pelos destinatários. Um epoch mais antigo ou uma encarnação
conflitante no mesmo epoch exige reconciliação. Mantenha os proprietários de
aplicação existentes e inspecione os recibos dos nós antes de tentar novamente
uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| ---- | ------- |
| Verificar estado do cluster | `omnitron cluster status` |
| Liberar a liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Listar membros da frota e retenções | `omnitron fleet list` |
| Aplicar uma retenção de posicionamento (drain) | `omnitron fleet drain <member-id> [--apply]` |
| Retomar um membro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar um membro drenado offline (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividade por nó | `omnitron node check <id>` |
| Simulação de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas de worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status da frota | `omnitron fleet status` |
| Saúde da frota | `omnitron fleet health` |
| Métricas da frota | `omnitron fleet metrics` |

## Antipadrões {#anti-patterns}

- **Tratar um líder observado como autorização para um efeito posterior.** Exija
  um epoch atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um único namespace de coordenação.**
  Todos os concorrentes devem usar uma única autoridade gravável cuja recuperação
  preserve os epochs.
- **Misturar votação legada entre pares com leases do PostgreSQL.** Faça a transição
  de todos os participantes habilitados por meio de um plano revisado antes de
  admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine os epochs de isolamento
  (fencing); libere a propriedade sem excluir seu histórico.
- **Esperas ilimitadas de pool/lock.** Configure prazos finitos de aquisição no
  pool; as operações de lease já limitam instruções SQL e esperas por lock.
- **Tratar `OmnitronSync` como RPC de baixa latência.** É uma replicação em lote
  com cadência nominal de 15 s de busca pelo mestre. Para coordenação em tempo real
  entre daemons, use RPC direto ao serviço relevante.
- **Editar o `data/daemon-state.db` de um nó secundário e esperar que isso se propague.**
  Os nós secundários são downstream da configuração do mestre. As edições são
  sobrescritas na próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde o
  cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
