---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron em múltiplos nós — eleição de líder, replicação de estado, operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas os coordenam: **cluster** (eleição de líder, consistência do plano de controle) e **frota** (inventário de nós, consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular esta seção — nada disso é executado sem `cluster.enabled: true` ou nós de frota registrados.

Verificado com base em `apps/omnitron/src/cluster/` e `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para uma introdução visual sobre owner, guardian, topologia de nós e terminologia do Console, comece pelo [guia de arquitetura](./architecture.md).

## Dois papéis, duas camadas {#two-roles-two-layers}

| Camada | Conceito | ID do serviço |
| ------ | -------- | ------------- |
| Cluster | Líder / seguidor entre um pequeno conjunto de daemons | `OmnitronCluster` |
| Frota | Inventário de nós, operações de frota entre nós | `OmnitronFleet`, `OmnitronNodes` |
| Sincronização de estado | Replicação em lote de daemon para daemon | `OmnitronSync` |

Um daemon com `role: master` é o plano de controle. Um daemon com `role: slave` é executado de forma autônoma e sincroniza de volta com o master via `OmnitronSync`. A coordenação opcional de cluster observa o detentor atual da concessão (lease) no banco de dados via `OmnitronCluster`; ela não transfere automaticamente a propriedade das aplicações.

## Quando usar o quê {#when-to-use-what}

| Configuração | Uso |
| ------------ | --- |
| Máquina única, sem necessidade de HA | Nenhum — padrão `role: master`, sem cluster |
| Múltiplas máquinas, sem conceito de líder (cada daemon independente) | Frota — registre nós e faça consultas entre eles |
| Múltiplos controladores que exigem observação compartilhada de autoridade | Coordenação opcional via concessão do PostgreSQL; efeitos externos ainda exigem isolamento (fencing) no destinatário |
| Múltiplas regiões com bordas autônomas sincronizando para um master central | Frota + padrão de papéis master-slave (sem necessidade de cluster) |

## Coordenação com autoridade no PostgreSQL {#postgresql-authoritative-coordination}

O `LeaderElection` agora usa o provedor opcional `@omnitron-dev/titan-database/coordination`. Uma linha em `titan_database_leases` registra a identidade do controlador, uma nova encarnação para cada ciclo de vida do processo, uma época decimal durável e a expiração medida pelo PostgreSQL. A migração `016_cluster_lease` cria essa tabela por meio da fachada de migração do Omnitron. O provedor não cria tabelas durante a inicialização.

Isso substitui a antiga implementação de eleição entre pares. `requestVote` e `leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se anunciar como líder, alterar um termo nem suprimir eleições. Todos os métodos RPC de cluster restantes exigem autoridade autenticada.

A aquisição e a renovação fazem commit de forma síncrona. Os concorrentes são serializados pela mesma linha do banco de dados; liberar uma concessão preserva a época em vez de excluí-la. Um novo detentor recebe uma época maior. Uma concessão expirada não pode ser renovada, e um detentor antigo não pode liberar a concessão de seu sucessor. Strings decimais preservam épocas acima do intervalo seguro de inteiros do JavaScript.

O PostgreSQL fornece [inserção com detecção de conflitos](https://www.postgresql.org/docs/current/sql-insert.html), [bloqueio de linhas](https://www.postgresql.org/docs/current/explicit-locking.html) e [o relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html). Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política de recuperação e failover deve preservar as épocas confirmadas. Trata-se de coordenação apoiada por banco de dados, e não de um quórum Raft independente ou de um log de comandos replicado do Omnitron.

### Autoridade e isolamento de efeitos {#authority-and-effect-fencing}

Um worker admite a parada de uma stack gerenciada apenas após verificar a assinatura Ed25519 do controlador e ler a concessão atual no PostgreSQL primário gravável. O plano assinado vincula o cluster e o nó cadastrados, o projeto e a stack de origem, a revisão do owner, as gerações da aplicação, os IDs imutáveis de contêiner e a expiração. O worker armazena a maior época aceita em seu estado durável. Ele verifica a autoridade novamente entre o encerramento da aplicação, a desativação da infraestrutura e a remoção do contêiner. Uma concessão perdida pode deixar uma parada parcial. Inspecione o resultado por nó e obtenha um novo plano com o líder atual antes de continuar. O trabalho admitido antes de uma transferência pode ser concluído. Um nó inacessível permanece não confirmado.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação do PostgreSQL. O protocolo do destinatário oferece suporte a `stack.stop` e `stack.resume-installed`. A recuperação vincula a última parada do nó, as gerações da aplicação, a release retida, a configuração de inicialização e o posicionamento a uma nova operação assinada. Cada nó verifica a concessão ativa antes de abrir seu owner e antes de despachar cada inicialização. Uma inicialização já admitida pode ser concluída durante uma transferência de liderança. Inicializações posteriores exigem autoridade atual. Um plano de recuperação tem uma janela de admissão de cinco minutos. Novas implantações e provisionamento de infraestrutura precisam de adaptadores de destinatário separados. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications). O failover com estado adicionalmente precisa de um isolamento imposto pelo serviço de dados. Consulte os [critérios de entrega](./release-readiness.md).

O controlador limita a validade local a partir de **antes** de sua requisição ao banco de dados, usando tempo monotônico e uma proteção de expiração pelo relógio de parede para suspensão do host. Uma resposta atrasada não pode iniciar um novo ciclo de vida completo. Falha no banco de dados, renovação perdida ou confirmação expirada tornam o controlador um seguidor. Requisições pendentes não podem reativá-lo após o encerramento ou uma renúncia solicitada pelo operador.

### Cadastrar um controlador ou um worker {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de autoridade compartilhado. Configure o ambiente do serviço do daemon com `OMNITRON_CLUSTER_DATABASE_URL`. Conceda aos controladores `SELECT`, `INSERT` e `UPDATE` em `titan_database_leases`. Workers exigem apenas `SELECT`. Conexões remotas exigem `sslmode=verify-full`. Use uma política de failover de banco de dados que preserve gravações de concessão reconhecidas.

Defina os campos a seguir no arquivo privado `$OMNITRON_HOME/config.json` da instância. Use o mesmo ID de cluster entre os participantes e um ID de destinatário único e estável por instalação. Fixe o `nodeId` correspondente de cada destino em sua topologia de stack. O endereço de um nó pode mudar independentemente da identidade que aceitou uma alocação.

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

Os dois campos de temporização são opcionais. Cada concessão deve cobrir pelo menos três intervalos de heartbeat. Controladores também precisam de uma identidade local de frota para a eleição. O cadastro durável de um worker rejeita uma configuração ausente ou uma identidade diferente ao reiniciar. Frotas comuns de controlador único podem usar o modo desabilitado padrão.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `getClusterState()` | viewer/operator/admin ou serviço do plano de controle | Coordenação, motivo da autoridade, época, líder observado e validade da concessão |
| `stepDown()` | administrador | Rebaixar localmente, liberar esta época e aguardar um intervalo de concessão antes de competir novamente |
| `isLeader()` | viewer/operator/admin ou serviço do plano de controle | Se este controlador atualmente possui uma concessão recente confirmada |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e as operações de destinatário suportadas por este backend em `fencedOperations`. Use `omnitron --json cluster status` em automações. `participant` distingue um controlador, um worker cadastrado e um daemon autônomo. Workers informam sua identidade cadastrada. Um par legado sem o serviço de diagnóstico resulta em participação desconhecida e um código de saída diferente de zero na CLI. A verificação prévia de recuperação checa separadamente as capacidades do owner do processo e as evidências retidas. `term` é uma string de época decimal, ou `null` quando nenhuma autoridade foi observada. Uma observação expirada não tem `leaderId`. O antigo campo `votedFor` foi removido. A CLI reporta a mesma autoridade e os mesmos motivos retornados ao diagnóstico de nós do Console.

Se a liberação de uma concessão não puder ser confirmada, a renúncia (`step-down`) reporta falha; o controlador local permanece rebaixado e a concessão no banco de dados expira normalmente. Ela nunca afirma que outro controlador já assumiu o controle. O encerramento do processo também invalida resultados pendentes de aquisição ou renovação antes de liberar a autoridade.

### Limite de atualização {#upgrade-boundary}

Prepare a expansão aditiva do esquema e mantenha um artefato de rollback verificado antes de substituir um backend. Processos master/slave existentes não precisam da coordenação de cluster habilitada. Não misture controladores legados de eleição entre pares com controladores de concessão em um plano de controle habilitado: desabilite a eleição legada em todos os participantes antes de admitir o novo modo de coordenação. Essa mudança por si só não transfere cargas de trabalho em execução nem garante que um failover com estado seja seguro.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do cluster é bem-sucedida em um controlador. O rastreador expõe auxiliares de comparação e sincronização. A distribuição automática de arquivos de ecossistema entre controladores não é conectada à inicialização do daemon. Provisione declarações revisadas em cada controlador de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Distinto de clusters. Uma frota é qualquer conjunto de nós registrados; eles não precisam de eleição de líder.

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `listNodes()` | viewer | Todos os nós de frota registrados |
| `getNode({nodeId})` | viewer | Um nó por ID |
| `getSummary()` | viewer | Saúde agregada, contagens |
| `registerNode(registration)` | operator | Adicionar um nó à frota |
| `removeNode({nodeId})` | operator | Remover |
| `setRole({nodeId, role})` | operator | Promover / rebaixar |
| `drainNode({nodeId})` | operator | Aplicar um bloqueio de posicionamento de endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | operator | Remover o bloqueio de posicionamento quando o heartbeat do nó estiver recente (`<= 30s`) e `drainRevision` corresponder |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | Remover o bloqueio de posicionamento em um nó offline e marcá-lo como offline |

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

`FleetSummary` também reporta `drainingNodes` junto às contagens de nós online/offline. A drenagem (draining) aplica uma retenção de admissão exatamente nesse endpoint (`host` sem distinção entre maiúsculas e minúsculas + `port`), de modo que novos posicionamentos o ignorem enquanto as cargas de trabalho em execução permanecem online até serem migradas ou interrompidas explicitamente.

### Disponibilidade da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo configurado de verificação de integridade. A integridade e a conectividade remotas vêm de verificações contra nós registrados e observações autenticadas da malha (mesh). Um chamador não pode atualizar a disponibilidade de um nó arbitrário apenas informando seu ID.

O limite de detecção offline da frota é controlado por `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (padrão `90_000 ms`).

## `OmnitronNodes` — gerenciamento estendido de nós {#omnitronnodes--extended-node-management}

O serviço de frota mantém o registro ativo; o `OmnitronNodes` mantém o **inventário registrado** (nós declarados, credenciais SSH, histórico de integridade). Eles se sobrepõem, mas atendem a propósitos diferentes.

Principais categorias de métodos:

- **Inventário**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Conectividade**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Histórico**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuração de verificação**: `getCheckConfig`, `setCheckConfig` (timeouts de ping/SSH/omnitron).

### Barras de disponibilidade {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna o histórico de integridade agrupado em segmentos de tempo. A aplicação web usa isso para as barras de disponibilidade verde/amarela/vermelha.

| Parâm. | Padrão (método RPC) |
| ------ | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por intervalo) |

Cada intervalo reporta o tempo de atividade de ping / omnitron como um percentual de `0.0–1.0`. (O worker de monitoramento de integridade do daemon mantém uma janela de retenção maior — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — mas essas configurações regem o armazenamento de verificações, não o janelamento padrão deste método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

Mecanismo de replicação master-slave. Os slaves coletam localmente métricas,
logs, traces e eventos de alerta. O master busca lotes pela conexão autenticada
do Netron a cada 15 segundos, faz a ingestão e, em seguida, confirma os IDs
aceitos, duplicados ou explicitamente descartados. As entradas com falha permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado do slave: extrai dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs atomicamente e registra seu resultado como confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos na fila, histórico durável de recibos, progresso contíguo e perdas registradas |

Para o histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation`
por meio da [reconciliação do controlador](#reconcile-historical-metric-receipts).
Os métodos exclusivos para comunicação entre máquinas `issueAlertDrill` e `inspectAlertDrill` fornecem o
lado do worker no [exercício de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec para o daemon e apresenta seu token bearer apenas ao listener de loopback numérico. Uma porta TCP pública acessível, por si só, permite somente uma verificação de atividade (liveness probe). O discador de malha (mesh dialer) integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo peer do Netron 30 segundos antes da expiração, coalescendo chamadas concorrentes e leituras de heartbeat. O túnel SSH e as operações em execução permanecem ativos. O nó verifica de forma independente a identidade assinada e sua expiração em cada invocação.

A renovação de credencial tem um prazo limite de dez segundos. Em caso de falha, o envio da operação em espera é impedido e uma nova conexão é estabelecida com uma credencial recente, sem reexecutar uma mutação de aplicação. Uma assinatura rejeitada limpa o segredo de assinatura do nó em cache, enquanto um timeout de transporte não indica que o segredo esteja incorreto. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem incluir material de credencial. A CLI e o Console diferenciam uma identidade expirada de uma conexão autenticada saudável.

Atualize o master antes dos nós ao introduzir a expiração de token por chamada: masters mais antigos não conseguem renovar a identidade de um peer admitido. Um discador personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após expirarem. Uma conexão simples não autenticada pode testar a atividade, mas não pode replicar.

A autenticação da malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping comprova apenas alcançabilidade. Ler uma versão de release para admissão, consultar uma caixa de saída (outbox) e emitir comandos exigem todos um peer autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon tornam esse endereço indisponível para controle até que o registro seja inequívoco.

Implantações de stack usam os mesmos host de daemon registrado, porta e ID de nó opcional da malha. Uma falha no registro ou no trust store interrompe a implantação antes do envio via SSH.

Para o bootstrap via SSH, compare a impressão digital (fingerprint) observada do host com uma cópia confiável independente antes de aprová-la. A automação utiliza o pin registrado para o host, a porta SSH e o usuário exatos. Sem um pin, o Xec exige uma entrada correspondente existente no arquivo `known_hosts` da conta do controlador. Uma nova máquina precisa de uma decisão explícita de confiança antes de poder receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuração de sincronização — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

Projetado para replicação com **consistência eventual**:
- Os slaves armazenam em buffer as categorias de dados habilitadas no SQLite WAL local com `synchronous=FULL`. O limite de bytes configurado pode remover as entradas não entregues mais antigas; essas perdas são registradas.
- A busca pelo master é retomada após reconexão autenticada; entradas com falha permanecem no buffer.
- A nova tentativa de conexão usa backoff exponencial; os processos de aplicação continuam de forma independente.
- Lotes idempotentes — seguros para repetição.
- Resolução de conflitos: o timestamp do master prevalece para configuração; os dados do
  slave são somente acréscimo (append-only).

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

Se o master estiver offline, as aplicações do slave continuam operando de forma independente. A replicação
retém os dados até o limite de buffer configurado. Quando o master retorna, os dados
pendentes são drenados nas varreduras subsequentes; o status também preserva evidências de qualquer perda.

### Leitura separada de conexão, fila pendente e entrega {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e os detalhes do nó no Console utilizam a mesma interpretação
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

Um canal RPC conectado comprova alcançabilidade, não replicação. Um status atualizado é
necessário antes que o master relate progresso. Uma fila vazia está drenada; uma confirmação
recente com uma fila jovem indica que está em dia. Dados pendentes antigos indicam que está recuperando o atraso,
e uma fila sem confirmação recente está atrasada. As durações são medidas
no nó de origem para que a dessincronização de relógio entre hosts não crie atrasos fictícios.

Novos nós relatam os bytes exatos de payload UTF-8. `bufferSize` abrange os payloads pendentes;
`retainedBufferSize` também inclui entradas liberadas aguardando retenção. Nenhum deles
representa o tamanho em sistema de arquivos do SQLite, de seus índices ou do WAL. Um singleton mantido por
triggers transacionais aliado a buscas indexadas fornece o status sem varrer
toda a fila a cada consulta. Esquemas legados utilizam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou remoções por limite |
| `committedThrough` | Recibos duráveis contíguos de payload a partir de `firstTrackedId`; interrompe em uma entrada pendente, não verificada ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco de dados ou por reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas rejeitadas permanentemente e liberadas após registrar a recusa |
| `unverifiedRows` | Entradas liberadas sem comprovação durável de payload |
| `evictedRows` | Entradas não entregues removidas pelos limites do buffer local |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | Contagens posteriores de `verifiedRows`, `restoredRows`, `lastReconciledAt` e escopo da prova (`master` ou `source`) |

Uma contagem zero em `unverifiedRows` cobre esta época registrada a partir de `firstTrackedId`.
Linhas mais antigas no buffer podem ter `syncOutcome = NULL` porque seu receptor é anterior
à contabilização de recibos. Essa ausência não comprova persistência nem perda;
elas estão fora dessa fronteira de reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings, preservando a precisão de inteiros. A fronteira
anterior à primeira entrada rastreada indica que ainda não há comprovação de nenhum recibo contíguo.
As contagens referem-se à época de rastreamento informada. As perdas permanecem visíveis mesmo quando a
fila fica vazia; uma reinicialização ou passagem de retenção não deve apagá-las.

O master persiste o resultado de cada recibo na mesma transação que seus dados.
Uma resposta perdida e um lote repetido preservam esse resultado: um descarte anterior nunca
se torna uma duplicata confirmada. Se o registro de um descarte falhar, a origem mantém
essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas são
gravadas por meio do adaptador PostgreSQL do Titan nessa mesma transação. Recibos
bem-sucedidos comprovam, portanto, que tanto o payload quanto seu lançamento no registro (ledger) foram confirmados. O
timestamp original da medição e o nó de origem autenticado são preservados.

Em daemons slave atualizados, o adaptador SQLite do Titan grava o histórico de gráficos e a
caixa de saída (outbox) de replicação em uma única transação. Uma falha na gravação da outbox desfaz ambas as operações;
novas tentativas com os mesmos IDs de amostra não enfileiram duplicatas. Isso substitui a
marca d'água de polling que podia pular amostras atrasadas. A retenção de gráficos nunca remove
entradas não entregues da outbox.

Registros históricos em `unverifiedRows` não são promovidos automaticamente por uma atualização. Um
destino antigo em memória pode ter recebido valores sem persistir suas amostras
originais. Nós mais antigos podem receber novos recibos duráveis imediatamente, mas precisam de sua
própria atualização de backend para obter a outbox local atômica. Limites de buffer e contadores de perdas
conhecidas continuam sendo aplicados; consulte o [diagnóstico de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas retidas e já
liberadas. Adicione `--restore` quando a intenção for reparar o histórico identificado.
As páginas são limitadas por quantidade de entradas e bytes, fixam a época/fronteira de origem e retornam
um cursor por keyset. A coleta normal e a replicação continuam de forma independente.

Uma amostra só corresponde quando seu nome de métrica, aplicação, nó de origem, rótulos,
timestamp original e valor coincidem. Gráficos reamostrados não são amostras exatas da origem.
Reutilizar uma identidade com conteúdo diferente faz a transação falhar. O histórico ausente
é restaurado usando a mesma identidade estável de amostra e o mesmo adaptador PostgreSQL do Titan que a
ingestão normal. Restaurar um ponto antigo não substitui o valor mais recente de um gauge.

O diário `sync_reconciliations` do master registra uma nova comprovação `present` ou `restored`,
o hash do payload, a identidade da amostra, a época de origem, o resultado original no ledger,
o ID do recibo e o horário da verificação. Amostras restauradas, comprovações e contadores de resumo
são confirmados em conjunto. A declaração original `sync_ingested` é preservada: um reparo hoje
não comprova que o receptor legado confirmou os dados em sua entrega original.

Na origem, a comprovação deve corresponder ao payload imutável ainda retido e à época.
Seu diário, o decremento de `unverifiedRows` e o incremento de `committedRows`
são confirmados em uma única transação SQLite WAL/FULL. A confirmação reserva o
escritor do SQLite antes de ler o snapshot da origem, de modo que a ingestão ao vivo concorrente
não possa invalidar uma promoção adiada de leitura para gravação. Os valores originais de `syncOutcome` e `syncedAt`
permanecem inalterados. Páginas repetidas e respostas perdidas não podem contabilizar nem restaurar uma entrada
duas vezes. Repita o mesmo cursor após uma falha; não é necessário redefinir a fila nem restaurar o banco de dados.
Outras categorias, payloads removidos pela limpeza, entradas rejeitadas, conteúdo conflitante
e outra época não podem ser certificados por esse fluxo de recuperação de métricas.

O diário opcional possui seu próprio histórico `sync_reconciliation_migrations` com checksum,
utilizando o executor público de migrações do Omnitron por meio do Titan/Kysera. Ele adiciona
duas tabelas e mantém o registro principal inalterado. Um worker revisado compilado com
o mesmo código pode reconciliar um nó mais antigo em paralelo ao seu daemon em execução, sem
alterar a propriedade da aplicação nem as unidades de serviço. Fixe a versão e verifique o worker, use
as dependências nativas existentes do nó e teste primeiro a reabertura de seu banco de dados com o
runtime mais antigo. A CLI normal utiliza RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados já confirmados que estejam ausentes
após a retenção não são ressuscitados silenciosamente. Uma comprovação registra um commit passado, não a
retenção indefinida do payload nem a disponibilidade de réplicas ou backups. Os diários de comprovação retêm
hashes e identidades de forma independente da retenção de gráficos e filas, sem armazenar
payloads completos. Enquanto restar qualquer lacuna histórica não resolvida ou perda registrada, a
fronteira contígua é conservadora e pode permanecer em seu limite anterior. Ela
só avança além dessa incerteza quando todas as lacunas forem resolvidas e não restar nenhuma perda conhecida.
A CLI e o Console distinguem as contagens verificadas/restauradas do histórico
não resolvido; um diário de comprovação ilegível permanece como um erro explícito de diagnóstico.

### Histórico anterior aos recibos de entrega {#history-before-delivery-receipts}

Dados anteriores a `firstTrackedId` não possuem uma comprovação original de entrega durável. O comando padrão `node reconcile` permanece deliberadamente dentro da fronteira rastreada. Uma auditoria separada do histórico retido pode estabelecer o que existe agora sem reescrever as declarações originais nem recuar essa fronteira.

Siga esta ordem ao recuperar o histórico legado:

1. Preserve snapshots SQLite consistentes nos nós de origem antes que a retenção da fila remova mais evidências. Faça o inventário de snapshots mais antigos e backups do PostgreSQL; exclua bancos de dados de validação e registros sintéticos de smoke-test.
2. Verifique identidades de origem sobrepostas em relação ao seu conteúdo completo. Una snapshots repetidos pela sequência original de buffer ou pelo UUID de log. Registre os hashes dos arquivos de origem, os limites exatos de tempo, as contagens de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas delimitadas em relação ao destino. Uma métrica deve corresponder ao seu nome original, valor, timestamp e rótulos normalizados. Um gauge reamostrado não é uma medição original. Logs SQLite antigos retinham milissegundos em vez da sequência em microssegundos transmitida: compare na precisão retida, incluindo todos os campos estruturados e o número de registros iguais.
4. Restaure apenas registros elegíveis ausentes. `reconcileHistoryPage` usa o adaptador de transação PostgreSQL do Titan; payloads, provas de página e contadores de progresso são confirmados juntos com configurações duráveis do PostgreSQL. Mantenha o transporte autenticado, o runtime nativo e os orçamentos de memória/página explícitos no worker de manutenção revisado. O daemon nunca instala nem executa um implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve os snapshots e o relatório de auditoria, incluindo qualquer intervalo não resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes nos snapshots do banco de dados. Preserve os arquivos originais em seu host, incluindo um intervalo fixo de bytes para arquivos ativos. Importe apenas registros com um timestamp absoluto confiável e identidade de evento inequívoca. Verifique tanto o conteúdo estruturado completo quanto o horário e a mensagem do evento existente antes de inserir: uma divergência de metadados é um caso explícito não resolvido, não permissão para adicionar uma duplicata ou sobrescrever a linha antiga. Mantenha arquivadas linhas sem data e registros multilinhas incompletos; uma contagem de linhas físicas não é uma contagem de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidências adicionais de identidade. Por exemplo, dois registros de ciclo de vida adjacentes podem citar valores diferentes de `workerId` no mesmo milissegundo. Compare as linhas originais, seus hashes e todos os campos armazenados antes de tratá-los como dois eventos. Um valor de metadado diferente por si só não estabelece se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` e uma `explanation` concisa. A referência deve corresponder a uma origem já verificada no mesmo nó e categoria, com uma contagem de lacunas positiva conhecida igual à contagem esperada da nova origem. O manifesto original e as provas de página permanecem inalterados. Contagens desconhecidas, impressões digitais alteradas, recuperações concorrentes e registros expirados não podem fechar uma lacuna. Somente a transação final com todas as linhas esperadas e a cadeia de hashes correta expõe a prova de recuperação separada. Essas são operações de manutenção revisadas, não uma nova RPC que aceita flags arbitrárias de resolução.

`sync_history_sources` armazena manifestos imutáveis e progresso; `sync_history_pages` armazena hashes de página ordenados e resultados de commit. Seu histórico separado de migração com checksum usa o executor do Omnitron/Titan/Kysera. As páginas formam uma cadeia de hashes cujo digest final e contagem total de linhas devem corresponder ao manifesto de origem. Uma resposta perdida pode reproduzir a mesma página; dados alterados, uma cadeia quebrada ou uma identidade conflitante falham a transação. Uma importação parcial permanece explicitamente parcial. A ingestão normal, os gauges em tempo real, os contadores de origem e a propriedade das aplicações não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico anterior aos recibos · cobertura e lacunas** no diagnóstico do nó no Console. Ambos leem o mesmo DTO `history`: limites de tempo da origem, linhas verificadas/esperadas, contagens presentes/restauradas, horário da verificação, precisão de timestamp retida e lacunas explícitas. Uma lacuna recuperada exibe sua explicação, horário da verificação e ID de origem separado em `resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de origem verificado não certifica o histórico anterior. Um número desconhecido de linhas ausentes permanece desconhecido; uma fila vazia não pode transformá-lo em zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de métricas recusa pontos além de seu horizonte de histórico. Logs ausentes fora do horizonte de logs selecionado são contabilizados como `expiredRows` e permanecem nos arquivos de origem preservados; eles não são reinseridos apenas para serem podados novamente. Provas de commit descrevem uma auditoria em um momento específico, não a retenção permanente de cada payload. Backups do banco de dados podem comprovar de forma independente os UUIDs de log existentes e seu conteúdo completo sem criar uma segunda cópia na tabela ativa.

### Pacotes nativos reproduzíveis de nó {#reproducible-native-node-bundles}

Prepare as atualizações nativas do daemon ao lado da versão em execução. Um pacote que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Pacotes mais antigos sem lock mantêm seu caminho de instalação, mas as versões de suas dependências transitivas não são congeladas. Inclua e valide um lock ao preparar uma implantação repetível na frota.

Instalação e ativação são etapas separadas. A instalação verifica o hash do arquivo compactado, instala em um diretório irmão novo, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo completo de instalação. Isso não repara uma release em execução no local. Dependências nativas devem ser compiladas e testadas para o sistema operacional, arquitetura e runtime Node de destino; um runtime congelado para macOS não é um pacote para Linux.

Um daemon que ainda detém processos de aplicação precisa de uma reinicialização controlada para uma atualização completa do nó. Capture primeiro o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação de framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve releases, credenciais e dados da aplicação durante o rollback; nunca restaure um banco de dados de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê as declarações de bootstrap em disco das aplicações anteriormente online com o leitor isolado do candidato, o executável Node em serviço, os argumentos de preload, o diretório de trabalho e o ambiente privado. Uma leitura malsucedida recusa a transição antes que qualquer processo seja parado ou qualquer dependência seja revinculada; a CLI e o Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado nos recibos de inventário ou de recuperação. Caminhos de bootstrap idênticos são verificados uma única vez, aplicações offline não são importadas e aplicações clássicas continuam cobertas por seus contratos de vinculação e integridade. A leitura tem um prazo total de dois minutos. Isso valida o carregador em relação às vinculações atuais das aplicações; não substitui o teste das vinculações candidatas em cópias isoladas.

Uma leitura de declaração não importa todos os módulos do worker. Antes de alternar um runtime de aplicação isolado ou fixado, verifique seu grafo físico completo de dependências npm, bem como os hashes dos pacotes e os addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm, mesmo que o Node tenha um módulo embutido com o mesmo nome; um manifesto que substitui o módulo embutido pode passar em uma verificação de hash e falhar em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto aos seus artefatos e rejeite snapshots incompletos antes de parar aplicações.

Atualize um nó por vez. Verifique a integridade, a autenticação RPC e o progresso de replicação de cada aplicação que estava em execução anteriormente antes de passar para o próximo nó. Apenas um daemon em execução não satisfaz essa verificação. O [fluxo de trabalho de transferência de backend](./backend-handoff.md) fica disponível somente após uma transição de proprietário residente preparada separadamente; uma atualização normal de pacote não altera silenciosamente a propriedade do processo nem a conta do sistema.

### Atualizações contínuas e substituição de banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo versionado com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra. Novos nós ainda aceitam confirmações antigas, registrando-as como não verificadas. Um worker que apenas envia para um receptor personalizado precisa oferecer suporte a pull autenticado antes de atualizar seu controlador. Verifique um status de mesh recente e um novo recibo antes de avançar a implantação.

Os IDs pendentes existentes permanecem inalterados durante a migração do SQLite. Entradas recém-anexadas usam uma época de buffer aleatória persistente e uma sequência na transmissão. Portanto, um novo banco de dados local não pode colidir com os IDs do banco anterior no livro-razão do master. Um recibo de outra época é recusado. Restaurar um snapshot de banco de dados não equivale a criar um novo banco: restaure todo o estado em conjunto e coordene a reprodução com o master. Não copie tabelas nem redefina sequências manualmente.

As evidências do SQLite usam o executor público de migrações do Omnitron, apoiado pelo Titan e pelo Kysera. Alterações de esquema e histórico de migrações são confirmados juntos. A migração é aditiva e não possui rollback automático destrutivo. Masters mais antigos podem confirmar novos lotes de nós, mas seus recibos permanecem não verificados. Depois que um nó começa a emitir IDs qualificados por época, fazer o downgrade de seu binário requer um plano explícito de compatibilidade: um produtor mais antigo voltaria a usar IDs numéricos e poderia reenviar uma entrada pendente sob uma chave de livro-razão diferente. As verificações de compatibilidade do backend cobrem os registros de migração tanto do master quanto do nó local. A migração do master `014_replication_receipts` marca resultados históricos como não verificados porque descartes anteriores não podem ser inferidos de forma confiável. O livro-razão de deduplicação possui uma janela de retenção; ele não é um arquivo ilimitado de entrega exatamente uma vez.

## Entregar uma atualização de sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano
de host enquanto seus serviços atuais continuam em execução. Trate a entrega
e a ativação como aprovações separadas. Use uma conta de administrador e
mantenha os IDs de caixa de entrada originais, os digests de manifesto e as
revisões de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem contatar o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão do catálogo local do arquivo original e comprovação independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID da caixa de entrada local e manifesto para o destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um digest. `install` e `inspect` exigem esse digest e o manifesto original. A instalação mantém a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma caixa de entrada local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Guarde o digest do destinatário obtido em `review`. Use-o para `operator` ou `plan` e, posteriormente, para `inbox-status` ou `inspect`. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a caixa de entrada do **plano**, seu manifesto, a revisão do destinatário e a revisão da seleção nativa. Verifique as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |
| Observar uma troca direta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | Inspecione as pré-visualizações de runtime retidas ou retome a observação após perda de SSH/controlador sem interromper cargas de trabalho nem reexecutar `apply`. |

Estes são os nomes dos comandos. Use o `--help` da CLI fixada para consultar as
entradas obrigatórias. Somente o `apply` da transição pode solicitar a troca
revisada. Tanto `apply` quanto `recover` exigem o digest de preparação original
em `--review`, além do digest do destinatário em `--recipient-review`.

Para substituição direta a frio A→C não assistida de todas as três funções no
systemd do Linux (incluindo systemd 249, usando argumentos literais do
`systemd-run`), use `xec update deploy <policy>` ou `xec update host-auto <policy>`
quando o candidato C anunciar `directPairRestartProtocol: 1` (qualificado no Node
`22.23.4` ou `24.10.0` com dois recibos consecutivos de build nativo `[A, C]`,
ensaiando reversão automática após 3 verificações não saudáveis ao longo de pelo
menos 30s). Use `xec host-client` para gerar um lançador `0700` que descarta
privilégios de root via `runuser` para a CLI selecionada da conta de serviço.

**Se uma resposta for perdida**, mantenha a mesma caixa de entrada. Para a
instalação de um receptor, use `receiver inspect`. Para entrega passiva, compare
`delivery inbox-status` com `delivery inspect`. Para uma transição, verifique
`system-transition status` / `observe` e os recibos originais da instância e do
operador antes de considerar a recuperação. Enviar outra solicitação de
aplicação pode interromper uma troca que já está em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint
inscrito, a conta e a instância física antes de receber arquivos.
`omnitron service system-preview` lê ambas as pré-visualizações de runtime
retidas na conta de serviço, e `omnitron service system-transition` (`prepare`,
`apply`, `recover`, `observe-prepare`, `observe`) supervisiona uma transição
revisada de par systemd. A reconciliação do lado do host pode inspecionar uma
operação interrompida. A inicialização progressiva após uma substituição
externa exige um digest `review-forward` separado.
`omnitron service system-transition-worker` é um worker oculto iniciado pelo
mecanismo de transição. Não o invoque manualmente.

Consulte o [guia de atualização de host 0.4.46](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md),
o [guia de implantação](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) e o
[guia de capacidade de cluster](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)
para consultar entradas de qualificação, condições de admissão, políticas de
capacidade de réplicas e procedimentos de recuperação.

### Capacidade de cluster e admissão contínua {#cluster-capacity-and-rolling-admission}

Declare `capacity` opcional (`StackCapacity`) em uma stack no
`omnitron.config.ts` para calcular as réplicas necessárias
(`serving + reserveNodes` a partir do pico de conexões, pico de requisições por
segundo e margem de folga) e o custo mínimo opcional do host. Implantações
contínuas em cluster são pausadas automaticamente se restarem menos de
`required - 1` outros hosts prontos (com observações de até `<= 30s`),
priorizam o proprietário da migração seguido por slots confirmados como vazios
ou parados e fixam a alocação de banco de dados Redis em toda a stack antes da
seleção por nó. Inspecione e prepare adições com
`omnitron topology capacity <project> <stack> [--draft]`.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos por região
independente. Um único plano de controle entre regiões exige que cada
participante alcance o mesmo primário gravável dentro do seu orçamento de lease.
Nós administrados de forma independente podem usar o inventário e a replicação
de frota sem se inscrever em um cluster.

## Perda de conectividade e failover de banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação
falha ou o prazo local expira. Um worker que não consegue ler o primário
autoritativo recusa um novo efeito de parada. Uma réplica de standby legível não
pode autorizar uma parada. Após uma recuperação de banco de dados, compare o
histórico de leases restaurado com as épocas aceitas pelos destinatários. Uma
época mais antiga ou uma encarnação conflitante na mesma época exige
reconciliação. Mantenha os proprietários de aplicação existentes e inspecione os
recibos dos nós antes de tentar novamente uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| -------- | ------- |
| Verificar o estado do cluster | `omnitron cluster status` |
| Liberar a liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Listar membros da frota e bloqueios | `omnitron fleet list` |
| Aplicar um bloqueio de posicionamento (drenagem) | `omnitron fleet drain <member-id> [--apply]` |
| Retomar um membro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar um membro drenado offline (administrador) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividade por nó | `omnitron node check <id>` |
| Simulação de entrega de alerta | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas do worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status da frota | `omnitron fleet status` |
| Integridade da frota | `omnitron fleet health` |
| Métricas da frota | `omnitron fleet metrics` |

## Antipadrões {#anti-patterns}

- **Tratar um líder observado como autorização para um efeito posterior.**
  Exija uma época atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um mesmo namespace de coordenação.**
  Todos os concorrentes devem usar uma única autoridade gravável cuja
  recuperação preserve as épocas.
- **Misturar votação legada entre pares com leases do PostgreSQL.** Faça a
  transição de todos os participantes habilitados por meio de um plano revisado
  antes de admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine as épocas de isolamento;
  libere a propriedade sem excluir seu histórico.
- **Esperas ilimitadas de pool ou bloqueio.** Configure prazos finitos de
  aquisição no pool; as operações de lease já limitam instruções SQL e esperas
  por bloqueio.
- **Tratar o `OmnitronSync` como RPC de baixa latência.** Trata-se de
  replicação em lote com cadência nominal de pull do master de 15 s. Para
  coordenação em tempo real entre daemons, use RPC direto para o serviço
  relevante.
- **Editar o `data/daemon-state.db` de um slave esperando que isso se propague.**
  Os slaves ficam a jusante da configuração do master. As edições são
  sobrescritas na próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde o
  cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
