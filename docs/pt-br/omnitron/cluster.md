---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron multinó — eleição de líder, replicação de estado e operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas os
coordenam: **cluster** (eleição de líder, consistência do plano de controle)
e **frota** (inventário de nós, consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular esta leitura —
nada disso é executado sem `cluster.enabled: true` ou nós de frota
registrados.

Verificado em `apps/omnitron/src/cluster/` e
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
`role: slave` é executado de forma autônoma e sincroniza de volta para o master via
`OmnitronSync`. A coordenação de cluster opcional observa o detentor atual do lease no banco de dados via
`OmnitronCluster`; ela não transfere automaticamente a propriedade da aplicação.

## Quando usar o quê {#when-to-use-what}

| Configuração | Uso |
| ------------ | --- |
| Máquina única, sem necessidade de HA | Nenhum — padrão `role: master`, sem cluster |
| Múltiplas máquinas, sem conceito de líder (cada daemon independente) | Frota — registre nós e faça consultas entre eles |
| Múltiplos controladores que exigem observação compartilhada de autoridade | Coordenação opcional via lease no PostgreSQL; efeitos externos ainda exigem fencing no destinatário |
| Multirregião com nós de borda autônomos sincronizando com um master central | Frota + padrão de papéis master-slave (sem necessidade de cluster) |

## Coordenação com autoridade no PostgreSQL {#postgresql-authoritative-coordination}

Agora, `LeaderElection` usa o provedor opcional
`@omnitron-dev/titan-database/coordination`. Uma linha em
`titan_database_leases` registra a identidade do controlador, uma nova encarnação para
cada ciclo de vida do processo, uma época decimal durável e a expiração medida pelo PostgreSQL.
A migração `016_cluster_lease` cria essa tabela por meio da fachada de migrações do Omnitron.
O provedor não cria tabelas durante a inicialização.

Isso substitui a antiga implementação de eleição entre pares. `requestVote` e
`leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se anunciar
como líder, alterar um termo ou suprimir eleições. Todos os métodos RPC de cluster restantes
exigem autoridade autenticada.

A aquisição e a renovação fazem commit de forma síncrona. Os concorrentes se serializam por meio da
mesma linha do banco de dados; liberar um lease preserva a época em vez de excluí-la.
Um novo detentor recebe uma época maior. Uma concessão expirada não pode ser renovada, e um detentor
antigo não pode liberar o lease de seu sucessor. Strings decimais preservam épocas acima do
intervalo seguro de inteiros do JavaScript.

O PostgreSQL fornece [inserção com detecção de conflitos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueio de linha](https://www.postgresql.org/docs/current/explicit-locking.html) e
[o relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política de recuperação/failover
deve preservar as épocas confirmadas. Trata-se de uma coordenação apoiada em banco de dados, não de um
quórum Raft independente nem de um log replicado de comandos do Omnitron.

### Autoridade e fencing de efeitos {#authority-and-effect-fencing}

Um worker só admite a parada de uma stack gerenciada após verificar a assinatura Ed25519
do controlador e ler o lease atual no primário gravável do PostgreSQL. O
plano assinado vincula o cluster e o nó cadastrados, o projeto e a stack de origem, a revisão
do owner, as gerações da aplicação, os IDs imutáveis de contêiner e a expiração. O worker
armazena a época aceita mais alta em seu estado durável. Ele verifica a autoridade
novamente entre o encerramento da aplicação, a desativação da infraestrutura e a remoção de contêineres.
A perda de um lease pode deixar uma parada parcial. Inspecione o resultado por nó e obtenha um novo
plano do líder atual antes de continuar. O trabalho admitido antes de uma transferência pode ser
concluído. Um nó inacessível permanece não confirmado.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação do PostgreSQL.
O protocolo do destinatário oferece suporte a `stack.stop` e `stack.resume-installed`.
A recuperação vincula a última parada do nó, as gerações da aplicação, a release retida, a configuração
de inicialização e o posicionamento a uma nova operação assinada. Cada nó verifica o lease ativo
antes de abrir seu owner e antes de despachar cada inicialização. Uma inicialização já
admitida pode ser concluída durante uma transferência de liderança. Inicializações posteriores exigem
autoridade atual. Um plano de recuperação tem uma janela de admissão de cinco minutos. Novas implantações e o provisionamento de infraestrutura precisam de adaptadores de destinatário
separados. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications). O failover com estado também
precisa de uma barreira de fencing aplicada pelo serviço de dados. Consulte os [critérios de entrega](./release-readiness.md).

O controlador limita a atualidade local a partir de **antes** de sua requisição ao banco de dados, usando
tempo monotônico e uma proteção de expiração por relógio de parede para suspensão do host (além de verificar
`NodeLease.authorizeRenewal` antes de estender um lease). Uma resposta atrasada
não pode iniciar um novo ciclo de vida completo. Falha no banco de dados, renovação perdida ou confirmação
expirada tornam o controlador um seguidor. Requisições pendentes não podem reativá-lo
após o desligamento ou após uma renúncia solicitada pelo operador.

### Cadastro de controlador ou de worker {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de autoridade compartilhado.
Configure o ambiente do serviço do daemon com `OMNITRON_CLUSTER_DATABASE_URL`.
Conceda aos controladores permissões de `SELECT`, `INSERT` e `UPDATE` em `titan_database_leases`.
Workers precisam apenas de `SELECT`. Conexões remotas exigem `sslmode=verify-full`.
Use uma política de failover de banco de dados que preserve gravações de lease confirmadas.

Defina os seguintes campos no arquivo privado `$OMNITRON_HOME/config.json` da instância.
Use o mesmo ID de cluster entre os participantes e um ID de destinatário único e estável por
instalação. Fixe o `nodeId` correspondente de cada alvo em sua topologia de stack. O endereço de um
nó pode mudar independentemente da identidade que aceitou uma alocação.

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

Os dois campos de temporização são opcionais. Cada lease deve cobrir pelo menos três intervalos de
heartbeat. Os controladores também precisam de uma identidade local de frota para a eleição. O cadastro
durável de um worker rejeita uma configuração ausente ou uma identidade diferente ao reiniciar.
Frotas comuns com um único controlador podem usar o modo desativado padrão.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `getClusterState()` | viewer/operator/admin ou serviço do plano de controle | Coordenação, motivo da autoridade, época, líder observado e atualidade do lease |
| `stepDown()` | administrator | Rebaixa localmente, libera esta época e aguarda um intervalo de lease antes de competir novamente |
| `isLeader()` | viewer/operator/admin ou serviço do plano de controle | Indica se este controlador possui atualmente uma concessão confirmada e atual |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
as operações de destinatário suportadas por este backend em `fencedOperations`.
Use `omnitron --json cluster status` em automações. `participant` diferencia um
controlador, um worker cadastrado e um daemon autônomo. Workers relatam sua identidade
cadastrada. Um par legado sem o serviço de diagnóstico resulta em participação desconhecida
e um código de saída diferente de zero na CLI. A verificação prévia de recuperação verifica separadamente as capacidades
do proprietário do processo e as evidências retidas.
`term` é uma string de época decimal, ou `null` quando nenhuma autoridade foi observada.
Uma observação expirada não tem `leaderId`. O antigo campo `votedFor` foi removido.
A CLI relata a mesma autoridade e os mesmos motivos retornados para o diagnóstico de nó do Console.

Se a liberação de um lease não puder ser confirmada, a renúncia relata falha; o controlador
local permanece rebaixado e o lease no banco de dados expira normalmente. Ela nunca
afirma que outro controlador já assumiu o controle. O encerramento do processo também
invalida resultados pendentes de aquisição/renovação antes de liberar a autoridade.

### Limite de atualização {#upgrade-boundary}

Prepare a expansão aditiva de esquema e mantenha um artefato de rollback verificado
antes de substituir um backend. Processos master/slave existentes não precisam ter a coordenação
de cluster habilitada. Não misture controladores legados de eleição entre pares e controladores
baseados em lease em um plano de controle ativo: desative a eleição legada em todos os
seus participantes antes de admitir o novo modo de coordenação. Esta alteração por si só
não transfere cargas de trabalho em execução nem comprova a segurança de um failover com estado.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do cluster é bem-sucedida em um controlador.
O rastreador expõe utilitários de comparação e sincronização. A distribuição automática
de arquivos de ecossistema entre controladores não está integrada à inicialização do daemon. Provisione
declarações revisadas em cada controlador de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Distinto de clusters. Uma frota é qualquer conjunto de nós registrados;
eles não precisam de eleição de líder.

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `listNodes()` | viewer | Todos os nós de frota registrados |
| `getNode({nodeId})` | viewer | Um nó por ID |
| `getSummary()` | viewer | Saúde agregada e contagens |
| `registerNode(registration)` | operator | Adiciona um nó à frota |
| `removeNode({nodeId})` | operator | Remove |
| `setRole({nodeId, role})` | operator | Promove / rebaixa |
| `drainNode({nodeId})` | operator | Coloca uma retenção de posicionamento no endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | operator | Remove a retenção de posicionamento quando o heartbeat do nó está atual (`<= 30s`) e `drainRevision` corresponde |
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

`FleetSummary` também relata `drainingNodes` junto às contagens de nós online/offline. A drenagem coloca uma retenção de admissão nesse endpoint exato (`host` sem distinção entre maiúsculas e minúsculas + `port`), de modo que novos posicionamentos o ignorem enquanto as cargas de trabalho em execução permanecem online até serem explicitamente migradas ou paradas.

### Atividade da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo de verificação de integridade configurado. A integridade e a conectividade remotas vêm de verificações contra nós registrados e observações autenticadas da malha. Um chamador não pode atualizar a atividade de um nó arbitrário fornecendo seu ID.

O limite de detecção de status offline da frota é definido por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(padrão `90_000 ms`).

## `OmnitronNodes` — gerenciamento estendido de nós {#omnitronnodes--extended-node-management}

O serviço de frota mantém o registro ativo; `OmnitronNodes` mantém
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
  (timeouts de ping/SSH/omnitron).
- **Implantação e cadastro no Linux (admin)**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation` junto a operações de entrega,
  pré-visualização, transição e pareamento de usuários (56 métodos públicos no total).

### Barras de disponibilidade {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna
o histórico de integridade agrupado em segmentos de tempo. A aplicação web usa
isso para as barras de disponibilidade em verde/amarelo/vermelho.

| Parâmetro | Padrão (método RPC) |
| --------- | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento relata o uptime de ping / omnitron como um percentual de
`0.0–1.0`. (O worker de monitoramento de integridade do daemon mantém uma janela de
retenção mais longa — `retentionDays: 90`, `uptimeIntervalMs:
86_400_000` — mas ela rege o armazenamento das verificações, não o janelamento padrão
deste método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

O mecanismo de replicação mestre-escravo. Os escravos coletam localmente
métricas, logs, traces e eventos de alerta. O mestre busca lotes pela
conexão autenticada do Netron a cada 15 segundos, ingere-os e, em seguida, confirma
os IDs aceitos, duplicados ou explicitamente descartados. Entradas que falharem permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado do escravo: extrai dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs atomicamente e registra o resultado confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos da fila, histórico de recibos duráveis, progresso contíguo e perdas registradas |

Para o histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation`
por meio da [reconciliação do controlador](#reconcile-historical-metric-receipts).
Os métodos exclusivos de máquina `issueAlertDrill` e `inspectAlertDrill` fornecem o
lado do worker do [teste de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec para o daemon e apresenta seu token bearer apenas ao listener numérico de loopback. Uma porta TCP pública acessível por si só permite apenas uma sondagem de atividade (liveness probe). O discador de malha integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo par Netron 30 segundos antes da expiração, agrupando chamadas concorrentes e leituras de heartbeat. O túnel SSH e as operações em execução permanecem ativos. O nó verifica independentemente a identidade assinada e sua expiração em cada invocação.

A renovação de credencial tem um prazo limite de dez segundos. A falha impede o envio da operação em espera e reconecta com uma nova credencial; ela não repete uma mutação de aplicação. Uma assinatura rejeitada limpa o segredo de assinatura do nó armazenado em cache, enquanto um timeout de transporte não afirma que o segredo está errado. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem material de credencial. A CLI e o Console distinguem uma identidade expirada de uma conexão autenticada íntegra.

Atualize o mestre antes dos nós ao introduzir expiração de token por chamada: mestres mais antigos não conseguem renovar a identidade de um par admitido. Um discador personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após a expiração. Uma conexão simples não autenticada pode sondar a atividade, mas não pode replicar.

A autenticação da malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping prova alcançabilidade. Ler uma versão de release para admissão, consultar uma outbox e emitir comandos exigem, todos eles, o par autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon deixam esse endereço indisponível para controle até que o registro seja inequívoco.

As implantações de stack usam o mesmo host de daemon registrado, porta e ID de nó opcional da malha. Uma falha no registro ou no trust-store interrompe a implantação antes do envio via SSH.

Para o bootstrap SSH, compare a impressão digital (fingerprint) observada do host com uma cópia confiável independente antes de aprová-la. A automação usa o pin registrado para o host, porta SSH e usuário exatos. Sem um pin, o Xec exige uma entrada correspondente existente no arquivo `known_hosts` da conta do controlador. Uma nova máquina precisa de uma decisão explícita de confiança antes de poder receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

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
- Os escravos armazenam em buffer as categorias de dados habilitadas no SQLite WAL local com `synchronous=FULL`. O orçamento de bytes configurado pode remover as entradas não entregues mais antigas; essas perdas são registradas.
- A busca pelo mestre é retomada após a reconexão autenticada; entradas com falha permanecem no buffer.
- A nova tentativa de conexão usa backoff exponencial; os processos da aplicação continuam de forma independente.
- Lotes idempotentes — seguros para repetir.
- Resolução de conflitos: o timestamp do mestre vence para configurações; os dados
  do escravo são append-only.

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
retém os dados até o orçamento de buffer configurado. Quando o mestre retorna, os dados pendentes
são drenados nas varreduras subsequentes; o status também preserva evidências de qualquer perda.

### Lendo conexão, backlog e entrega separadamente {#reading-connection-backlog-and-delivery-separately}

O comando `omnitron node check <id>` e os detalhes do nó no Console usam a mesma interpretação
por meio do ponto de entrada compatível com navegadores `@omnitron-dev/omnitron/sync-reading`:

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

Um canal RPC conectado prova alcançabilidade, não replicação. Um status atualizado é
necessário antes que o mestre reporte progresso. Uma fila vazia está drenada; uma confirmação
recente com uma fila recente indica que está acompanhando em dia. Dados pendentes antigos indicam recuperação de atraso,
e uma fila sem confirmação recente está atrasada. As durações são medidas
no nó de origem para que a dessincronização de relógio do host não crie atraso fictício.

Novos nós reportam bytes exatos de payload UTF-8. `bufferSize` cobre payloads pendentes;
`retainedBufferSize` também inclui entradas liberadas aguardando retenção. Nenhum dos dois
corresponde ao tamanho em sistema de arquivos do SQLite, de seus índices ou do WAL. Um singleton mantido por
triggers transacionais mais buscas indexadas fornece o status sem varrer
toda a fila em cada consulta. Schemas legados usam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou remoções por limite |
| `committedThrough` | Recibos duráveis e contíguos de payload a partir de `firstTrackedId`; interrompe em uma entrada pendente, não verificada ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco de dados ou por reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas permanentemente rejeitadas liberadas após o registro da recusa |
| `unverifiedRows` | Entradas liberadas sem comprovação durável de payload |
| `evictedRows` | Entradas não entregues removidas pelos limites locais de buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | Valores posteriores de `verifiedRows`, `restoredRows`, `lastReconciledAt` e escopo da prova (`master` ou `source`) |

Uma contagem de `unverifiedRows` igual a zero cobre esta época registrada a partir de `firstTrackedId`.
Linhas mais antigas no buffer podem ter `syncOutcome = NULL` porque seu receptor é anterior à
contabilização de recibos. Essa ausência não estabelece persistência nem perda;
elas estão fora dessa fronteira de reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings, preservando a precisão inteira. A fronteira
anterior à primeira entrada rastreada indica que nenhum recibo contíguo foi atestado até o momento.
Os contadores referem-se à época de rastreamento informada. As perdas permanecem visíveis mesmo quando a
fila fica vazia; uma reinicialização ou passagem de retenção não deve apagá-las.

O mestre persiste o resultado de cada recibo na mesma transação que seus dados.
Uma resposta perdida e um lote repetido mantêm esse resultado: um descarte anterior nunca
se torna uma duplicata confirmada. Se o registro de um descarte falhar, a origem mantém
essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas são
gravadas por meio do adaptador PostgreSQL do Titan nessa mesma transação. Recibos
bem-sucedidos, portanto, comprovam que tanto o payload quanto sua entrada no razão foram confirmados. O
timestamp original da medição e o nó de origem autenticado são preservados.

Em daemons escravos atualizados, o adaptador SQLite do Titan grava o histórico de gráficos e a
outbox de replicação em uma única transação. Uma falha na gravação da outbox desfaz ambas as operações;
novas tentativas com os mesmos IDs de amostra não enfileiram duplicatas. Isso substitui a
marca d'água de polling que podia ignorar amostras atrasadas. A retenção de gráficos nunca remove
entradas de outbox não entregues.

Valores históricos de `unverifiedRows` não são promovidos automaticamente por uma atualização. Um destino
em memória mais antigo pode ter recebido valores sem persistir suas amostras originais.
Nós mais antigos podem receber novos recibos duráveis imediatamente, mas precisam de sua
própria atualização de backend para obter a outbox local atômica. Limites de buffer e contadores de perdas
conhecidas continuam sendo aplicados; consulte [diagnósticos de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas retidas e
liberadas. Adicione `--restore` quando a intenção for reparar o histórico identificado.
As páginas são limitadas por entradas e bytes, fixam a época/fronteira da origem e retornam
um cursor de conjunto de chaves (keyset). A coleta e a replicação normais continuam de forma independente.

Uma amostra corresponde apenas quando seu nome de métrica, aplicação, nó de origem, rótulos,
timestamp original e valor correspondem. Gráficos reamostrados não são amostras exatas de origem.
Reutilizar uma identidade com conteúdo diferente faz a transação falhar. O histórico ausente
é restaurado usando a mesma identidade estável de amostra e o mesmo adaptador PostgreSQL do Titan da
ingestão normal. Restaurar um ponto antigo não substitui o valor mais recente do medidor (gauge).

O diário `sync_reconciliations` do mestre registra uma nova comprovação `present` ou `restored`,
hash do payload, identidade da amostra, época de origem, resultado original no razão,
ID do recibo e horário de verificação. Amostras restauradas, comprovações e contadores de resumo
são confirmados em conjunto. A declaração original `sync_ingested` é preservada: um reparo hoje
não prova que o receptor legado confirmou os dados em sua entrega original.

Na origem, a comprovação deve corresponder ao payload imutável ainda retido e à época.
Seu diário, o decremento de `unverifiedRows` e o aumento de `committedRows`
são confirmados em uma única transação SQLite WAL/FULL. A confirmação reserva o
escritor SQLite antes de ler o snapshot da origem, para que a ingestão concorrente em tempo real
não possa invalidar uma promoção adiada de leitura para gravação. Os valores originais de `syncOutcome` e `syncedAt`
permanecem inalterados. Páginas repetidas e respostas perdidas não podem contar ou restaurar uma entrada
duas vezes. Tente novamente o mesmo cursor após uma falha; não é necessário redefinir a fila nem restaurar o banco de dados.
Outras categorias, payloads removidos, entradas rejeitadas, conteúdo conflitante
e outra época não podem ser certificados por esse caminho de recuperação de métricas.

O diário opcional possui seu próprio histórico com checksum `sync_reconciliation_migrations`,
usando o executor público de migrações do Omnitron por meio de Titan/Kysera. Ele adiciona
duas tabelas e deixa o registro principal inalterado. Um worker revisado compilado com o
mesmo código pode reconciliar um nó mais antigo junto ao seu daemon em execução, sem
alterar a propriedade da aplicação ou as unidades de serviço. Fixe e verifique o worker, use
as dependências nativas existentes do nó e teste reabrir seu banco de dados com o
runtime mais antigo primeiro. A CLI normal usa RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados já confirmados que estejam ausentes
após a retenção não são ressuscitados silenciosamente. Uma comprovação registra um commit passado, não
retenção indefinida de payload nem disponibilidade de réplica/backup. Diários de comprovação retêm
hashes e identidades independentemente da retenção de gráficos e filas, sem payloads
completos. Enquanto qualquer lacuna histórica não resolvida ou perda registrada permanecer, a
fronteira contígua é conservadora e pode permanecer em seu limite anterior. Ela
avança além dessa incerteza apenas quando todas as lacunas são resolvidas e nenhuma perda conhecida
permanece. A CLI e o Console distinguem contagens verificadas/restauradas do histórico não resolvido;
um diário de comprovação ilegível permanece como um erro explícito de diagnóstico.

### Histórico anterior aos recibos de entrega {#history-before-delivery-receipts}

Os dados anteriores a `firstTrackedId` não possuem prova durável de entrega original. O comando comum `node reconcile` permanece deliberadamente dentro da fronteira rastreada. Uma auditoria separada de histórico retido pode estabelecer o que existe agora sem reescrever as declarações originais nem recuar essa fronteira.

Use esta ordem ao recuperar histórico legado:

1. Preserve snapshots consistentes do SQLite em seus nós de origem antes que a
   retenção da fila remova mais evidências. Faça o inventário de snapshots mais antigos e
   backups do PostgreSQL; exclua bancos de dados de validação e registros sintéticos de smoke tests.
2. Verifique identidades de origem sobrepostas em relação ao seu conteúdo completo. Una
   snapshots repetidos pela sequência original do buffer ou pelo UUID do log. Registre os
   hashes dos arquivos de origem, os limites exatos de tempo, as contagens de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas delimitadas em relação ao destino. Uma métrica deve corresponder ao seu
   nome, valor, timestamp e rótulos normalizados originais. Um gauge reamostrado não é uma
   medição original. Logs antigos do SQLite retinham milissegundos em vez de sua
   sequência transmitida em microssegundos: compare na precisão retida, incluindo
   todos os campos estruturados e a quantidade de registros iguais.
4. Restaure apenas os registros elegíveis ausentes. `reconcileHistoryPage` usa o
   adaptador de transação PostgreSQL do Titan; payloads, provas de página e contadores de progresso
   são confirmados em conjunto com configurações duráveis do PostgreSQL. Mantenha o transporte
   autenticado, o runtime nativo e os orçamentos de memória/página explícitos no worker de
   manutenção revisado. O daemon nunca instala nem executa um implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve os snapshots e
   o relatório de auditoria, incluindo qualquer intervalo não resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes nos snapshots de banco de dados. Preserve
os arquivos originais em seu host, incluindo um intervalo fixo de bytes para arquivos ativos.
Importe apenas registros com um timestamp absoluto confiável e identidade de evento
inequívoca. Verifique tanto o conteúdo estruturado completo quanto o horário e a mensagem do evento
existente antes de inserir: uma divergência de metadados é um caso explícito não resolvido,
e não uma permissão para adicionar uma duplicata ou sobrescrever a linha antiga. Mantenha linhas sem data
e registros multilinhas incompletos arquivados; uma contagem de linhas físicas não é uma contagem
de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidências adicionais de identidade.
Por exemplo, dois registros de ciclo de vida adjacentes podem indicar valores diferentes de `workerId`
no mesmo milissegundo. Compare as linhas originais, seus hashes e todos os campos armazenados
antes de tratá-los como dois eventos. Um valor de metadados diferente por si só não
estabelece se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com `resolvesGap`:
`sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` e
uma `explanation` concisa. A referência deve corresponder a uma origem já verificada no
mesmo nó e categoria, com uma contagem positiva conhecida de lacunas igual à contagem
esperada da nova origem. O manifesto original e as provas de página permanecem inalterados.
Contagens desconhecidas, impressões digitais alteradas, recuperações concorrentes e registros expirados
não podem fechar uma lacuna. Apenas a transação final com todas as linhas esperadas e a
cadeia de hashes correta expõe a prova de recuperação separada. Essas são operações de manutenção
revisadas, não um novo RPC que aceita flags arbitrárias de resolução.

`sync_history_sources` armazena manifestos imutáveis e o progresso;
`sync_history_pages` armazena hashes de página ordenados e resultados de commit. Seu histórico
separado de migrações com checksum usa o executor do Omnitron/Titan/Kysera. As páginas formam uma
cadeia de hashes cujo resumo final e contagem total de linhas devem corresponder ao manifesto de origem.
Uma resposta perdida pode reproduzir a mesma página; dados alterados, uma cadeia quebrada ou uma
identidade conflitante falham a transação. Uma importação parcial permanece explicitamente
parcial. A ingestão normal, os gauges ao vivo, os contadores de origem e a propriedade das aplicações
não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico anterior aos
recibos · cobertura e lacunas** nos diagnósticos do nó no Console. Ambos leem o mesmo
DTO `history`: limites de tempo da origem, linhas verificadas/esperadas, contagens presentes/restauradas,
horário de verificação, precisão de timestamp retida e lacunas explícitas. Uma lacuna recuperada
exibe sua explicação, horário de verificação e ID de origem separado em
`resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de origem
verificado não certifica o histórico anterior. Uma quantidade desconhecida de linhas ausentes
permanece desconhecida; uma fila vazia não pode transformá-la em zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de métricas recusa
pontos além do seu horizonte de histórico. Logs ausentes fora do horizonte de logs selecionado
são contabilizados como `expiredRows` e permanecem nos arquivos de origem preservados; eles
não são reinseridos apenas para serem removidos novamente. As provas de commit descrevem uma auditoria em um
momento específico, não a retenção permanente de cada payload. Backups de banco de dados podem
comprovar independentemente UUIDs de log existentes e seu conteúdo completo sem criar uma
segunda cópia na tabela ativa.

### Pacotes nativos de nó reproduzíveis {#reproducible-native-node-bundles}

Prepare atualizações nativas do daemon ao lado da versão em execução. Um pacote que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Pacotes mais antigos sem um lock mantêm seu caminho de instalação, mas as versões de suas dependências transitivas não são congeladas. Inclua e valide um lock ao preparar uma implantação repetível na frota.

Instalação e ativação são etapas separadas. A instalação verifica o hash do arquivo, instala em um novo diretório irmão, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo de instalação completo. Isso não repara uma release em execução no local. Dependências nativas devem ser compiladas e testadas para o sistema operacional, arquitetura e runtime Node de destino; um runtime congelado no macOS não é um pacote Linux.

Um daemon que ainda detém processos de aplicação precisa de uma reinicialização controlada para uma atualização completa do nó. Primeiro, capture o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação ao framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve releases, credenciais e dados das aplicações durante o rollback; nunca restaure um banco de dados de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê as declarações de bootstrap em disco das aplicações anteriormente online com o leitor isolado do candidato, o executável Node de serviço, argumentos de pré-carregamento, diretório de trabalho e ambiente privado. Uma falha de leitura recusa a transição antes que qualquer processo seja parado ou qualquer dependência seja revinculada; a CLI e o Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado no inventário nem nos recibos de recuperação. Caminhos de bootstrap idênticos são verificados uma única vez, aplicações offline não são importadas e aplicações clássicas continuam cobertas por seus contratos de vinculação e integridade. A leitura tem um prazo total de dois minutos. Isso valida o carregador em relação às vinculações atuais das aplicações; não substitui o teste das vinculações candidatas em cópias isoladas.

Uma leitura de declaração não importa todos os módulos de worker. Antes de alternar um runtime de aplicação isolado ou fixado, verifique seu grafo físico completo de dependências npm, bem como hashes de pacotes e addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm, mesmo que o Node tenha um módulo interno com o mesmo nome; um manifesto que substitui pelo módulo interno pode passar em uma verificação de hash e ainda falhar em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto aos seus artefatos e rejeite snapshots incompletos antes de parar aplicações.

Atualize um nó de cada vez. Verifique a integridade, a autenticação RPC e o progresso de replicação de cada aplicação anteriormente em execução antes de passar para o próximo nó. Apenas um daemon em execução não satisfaz essa verificação. O [fluxo de trabalho de transferência de backend](./backend-handoff.md) só fica disponível após uma transição de proprietário residente preparada separadamente; uma atualização normal de pacote não altera silenciosamente a propriedade do processo nem a conta do sistema.

### Atualizações contínuas e substituição de banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo versionado
com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra. Nós novos
ainda aceitam confirmações antigas, registrando-as como não verificadas. Um worker que apenas envia para um receptor personalizado precisa oferecer suporte a pull autenticado antes de atualizar seu controlador. Verifique um status atualizado da malha e um novo recibo antes de avançar a implantação.

IDs pendentes existentes permanecem inalterados durante a migração do SQLite. Entradas recém-anexadas
usam uma época de buffer aleatória persistente e uma sequência na transmissão. Portanto, um novo banco de dados local
não pode colidir com os IDs do banco anterior no livro-razão do master.
Um recibo de outra época é recusado. Restaurar um snapshot de banco de dados não
equivale a criar um novo banco: restaure todo o seu estado em conjunto e
coordene a repetição com o master. Não copie tabelas nem redefina sequências manualmente.

As evidências do SQLite usam o executor público de migrações do Omnitron, apoiado por Titan e
Kysera. Alterações de esquema e histórico de migrações são confirmados em conjunto. A migração é
aditiva e não possui rollback automático destrutivo. Masters mais antigos podem confirmar
novos lotes de nós, mas seus recibos permanecem não verificados. Depois que um nó começa a emitir
IDs qualificados por época, fazer downgrade de seu binário exige um plano explícito de
compatibilidade: um produtor mais antigo voltaria a usar IDs numéricos e poderia reenviar uma entrada
pendente sob uma chave de livro-razão diferente. As verificações de compatibilidade do backend cobrem os registros
de migração tanto do master quanto do nó local. A migração `014_replication_receipts` do master
marca resultados históricos como não verificados porque descartes anteriores não podem ser inferidos
de forma confiável. O livro-razão de deduplicação possui uma janela de retenção; ele não é um arquivo
exactly-once ilimitado.

## Entregar uma atualização de sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano de host
enquanto seus serviços atuais continuam em execução. Trate a entrega e a ativação como
aprovações separadas. Use uma conta de administrador e mantenha os
IDs de caixa de entrada, resumos de manifesto e revisões originais de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem entrar em contato com o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão do catálogo local do arquivo original e prova independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID de caixa de entrada local e manifesto do destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um resumo. `install` e `inspect` exigem esse resumo e o manifesto original. Os orçamentos de volume pré-transferência e pós-descompactação reservam `runtimeReserveBytes` (1/64 da capacidade, 1–8 GiB), além de arquivo, verificador, origem, cópia e arredondamento em `/root` e `/root/.omnitron-maintenance/runtime/releases` (quando existem leituras completas de volume, as recusas por déficit anexam os déficits exatos em bytes por função). Recusas confirmadas de reserva pré-cópia registram `runtime-copy-refused` (`copy-refused.json`, auditoria `refused-before-copy`); um slot vazio com resultado desconhecido registra `passive-receiver-vacancy` (`replayAuthorized: false`). Use `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` com um inspetor independente instalado para concluir um receptor passivo não resolvido sem repetir a instalação original. A desativação de um envio de receptor passivo registra um recibo durável `upload-retired.json` para que o preparo de catálogo subsequente execute `verify-tree` apenas nos slots desativados antes de recorrer à transferência de catálogo comum. A instalação mantém a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma caixa de entrada local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Mantenha o resumo do destinatário obtido em `review`. Use-o para `operator` ou `plan` e para `inbox-status` ou `inspect` posteriores. O preparo de catálogo do kernel (`stageCatalogRuntime`) reutiliza o `runtime.tgz` retido de um receptor passivo verificado via stdin sem reenviar bytes idênticos. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a caixa de entrada do **plano**, seu manifesto, a revisão do destinatário e a revisão da seleção nativa. Verifique as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |
| Observar, selar ou revalidar uma troca direta | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` valida pré-visualizações de runtime retidas e a inicialização de rollback salva (`coldStackAdmissionProtocol: 1`, `runtimeRestartProtocol: 1`); `observe-prepare` expõe um diagnóstico delimitado `refusal-<hostReview>-<uuid>.json` em caso de falha sem repetir a preparação; `observe-external --review <sha256>` reconcilia uma instalação direta concluída de forma independente em um plano schema-5 não tentado usando o resumo de recibo aceito `runtime update status --journal` do host; `system-seal` (ou `xec update seal-deploy`) sela uma preparação direta não confirmada por meio de um operador verificado independente sem iniciar uma substituição; `system-revalidate` (ou `xec update revalidate-deploy`) renova uma seleção de inicialização selada de stack preservada uma vez por meio de um operador de renovação independente com entradas duráveis de tentativa/confirmação/verificação (`node.system-transition.revalidate.<op>`). |
| Par do gerenciador de usuário Linux | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Registro somente leitura (`user-enrollment`, `schema: 1`, `activationAuthorized: false`), posicionamento de um arquivo de operador qualificado do gerenciador de usuário (`xec host-operator --user-pair`), observação e entrega de um plano `userDeploymentPolicy` schema-1 e execução ou observação do comando aprovado do par de usuário residente (`xec update deploy <policy>` com `kind: 'user'`). |

Estes são nomes de comandos. Use o `--help` da CLI fixada para consultar as entradas obrigatórias.
Apenas o `apply` da transição pode solicitar a troca revisada. Tanto `apply`
quanto `recover` exigem o resumo de preparação original em `--review`, além
do resumo do destinatário em `--recipient-review`.

#### Comissionar um host Linux vazio como escravo residente {#commission-empty-linux-slave}

Para um novo host Linux sem serviços systemd do Omnitron instalados ainda (tanto o
gerenciador systemd do sistema quanto o de usuário relatam `omnitron-owner.service` e
`omnitron-daemon.service` ausentes), comissione o par de unidades parado em três
etapas separadas:

1. Sob a conta de serviço dedicada não root (com `OMNITRON_HOME` igual ao
   seu `~/.omnitron`), inspecione e grave apenas a política de escravo residente
   (`config.json` com `executionHost.enabled: true`, rastreada por
   `runtime/initial-slave.json`):
   `omnitron --json service initialize-system-slave --check` seguido por
   `omnitron --json service initialize-system-slave <review>`.
2. Sob a mesma conta dedicada, prepare as unidades do sistema com
   `omnitron service install --scope system --prepare` e, em seguida, publique o primeiro
   registro privado de supervisão (`supervision.json` e `execution/`, rastreado por
   `runtime/initial-supervision.json`):
   `omnitron --json service publish-initial-system-plan --check` seguido por
   `omnitron --json service publish-initial-system-plan <review>`.
3. Como administrador do host (`root`, usando um runtime verificado independente em um
   ambiente limpo com `HOME=/root` e sem `OMNITRON_HOME`, `NODE_OPTIONS` ou
   `NODE_PATH`), revise, instale ou observe o par de unidades `/etc/systemd/system`
   parado (gravando marcadores em `/var/lib/omnitron-system-pair` e saindo com
   `1` em `partial`):
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`.

Para a substituição direta a frio A→C autônoma de todas as três funções no Linux systemd
(incluindo systemd 249, usando argumentos literais de `systemd-run`), use
`xec update deploy <policy>` ou `xec update host-auto <policy>` quando o candidato C
anunciar `directPairRestartProtocol: 1` (qualificado no Node `22.23.4` ou `24.10.0`
com dois recibos consecutivos de build nativo `[A, C]`, ensaiando o rollback automático
após 3 verificações não saudáveis ao longo de pelo menos 30s). `xec update deploy` persiste
`acceptedUnits` (impressões digitais SHA-256 das unidades owner/guardian) em `operation.json`
para o próximo registro de política, oferece suporte a `releaseTrees` na política para verificar
realocações aprovadas da árvore de aplicação antes do preparo, na aceitação e no
rollback, e limpa apenas arquivos `runtime.tgz` duplicados verificados da caixa de entrada após
aceitação durável (enquanto instalações comuns de receptores sucessores com `receiverRetentionProtocol: 1`
desativam apenas os arquivos duplicados `source/` e `runtime.tgz` do envio anterior sob
concessão quando resta orçamento de RPC suficiente, nunca em `inspect`, e após
atualizações a frio confirmadas de escopo de sistema ou de usuário no Linux, o controlador deriva automaticamente
arestas consecutivas de implantação aceitas e despacha uma concessão de retenção separada
— `service system-transition retire --retention <hex>` ou
`service user-pair-retention --request <hex>` — verificando todos os quatro armazenamentos SQLite
locais, processos ativos e artefatos atuais/de rollback/de bootstrap antes de
desanexar e remover o runtime substituído e auditar
`node.runtime.retention`). Antes de transferir artefatos grandes, inspecione o uso de disco
alocado no host com `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(gera um Pipeline somente leitura que verifica a fixação SSH antes de executar o `du` GNU delimitado
com prioridade ociosa, ou a capacidade/inodes de `df` para `/` e `/home` com
`--tree capacity`). Para hosts com gerenciador de usuário Linux (`kind: 'user'`), inspecione
o host registrado em modo somente leitura com `omnitron --json fleet rollout user-enrollment <file>`,
registre o arquivo do operador verificado em
`$OMNITRON_HOME/user-pair-operators/<review>` com
`xec host-operator <commit> ... --user-pair [--native-archive <file>]` e execute
`xec update deploy <policy>` para preparo de backend em revisão única,
retenção/verificação/liberação do gateway fixada por release/destinatário
(`omnitron stack maintenance --user-hold <hex>`), transferência do par de usuário residente
(`verifyManagedBoot`) e desativação pós-aceitação de, no máximo, uma cópia
`.install-<token>` não publicada de um instalador inativo previamente desativado. Use
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
para separar downloads de arquivos dos bloqueios de leitura em relação a um `NATIVE.json` revisado
ou reutilizar um ZIP privado verificado do GitHub Actions,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]`
para selar uma preparação direta não confirmada sem repeti-la,
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]`
para renovar uma seleção de inicialização selada de stack preservada uma vez por meio de um
operador de renovação independente,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`
para aposentar uma entrada `pending: 'prepare'` obsoleta no diário local após uma
instalação direta aceita ou realocação histórica verificada (nunca uma aplicação incerta)
e `xec host-client` para gerar um inicializador `0700` que descarta privilégios root via
`runuser` para a CLI selecionada da conta de serviço.

**Se uma resposta for perdida**, mantenha a mesma caixa de entrada. Para uma instalação de receptor, use
`receiver inspect`. Para entrega passiva, compare `delivery inbox-status`
com `delivery inspect`. Para uma transição, verifique `system-transition status` /
`observe` e os recibos originais da instância e do
operador antes de considerar a recuperação. Enviar outra solicitação de aplicação
pode interromper uma troca que já está em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint inscrito,
a conta e a instância física antes de receber arquivos;
`omnitron service receiver-completion` e `omnitron service receiver-retention`
lidam com a conclusão passiva do receptor e a limpeza de envios anteriores;
`omnitron service system-preview` lê tanto prévias retidas do runtime quanto verificações
de inicialização de rollback salvas na conta de serviço; e
`omnitron service system-transition` (`prepare`, `apply`, `recover`,
`observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`,
`verify-forward`, `retire` com `--retention <hex>`) supervisiona uma transição revisada
de par systemd (com o oculto `omnitron service system-seal` selando
preparações diretas não confirmadas e o oculto `omnitron service system-revalidate`
renovando uma vez uma seleção selada de inicialização de stack preservada). Para comissionamento de host
vazio, a conta dedicada executa `initialize-system-slave` e
`publish-initial-system-plan`, e o administrador root executa
`system-pair-initial`. Para hosts com gerenciador de usuário Linux,
`omnitron service user-enrollment` (somente leitura), `omnitron service user-operator`,
`user-pair-prepare`, `user-pair-import`, `user-pair` (`execute`, `observe`),
o worker oculto `omnitron service user-pair-maintenance` e o worker oculto
`omnitron service user-pair-retention` lidam com inscrição somente leitura,
alocação de operador sob lease, vinculação de plano, bloqueios de gateway, execução de uso único e
desativação de runtime substituído. A reconciliação no lado do host pode inspecionar uma operação interrompida.
A inicialização para frente após substituição externa exige um resumo `review-forward`
separado. `omnitron service system-transition-worker` é um worker oculto
iniciado pelo mecanismo de transição. Não o invoque manualmente.

Consulte o [guia de atualização de host 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md),
o [guia de conclusão de receptor](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md),
o [guia de implantação](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) e
o [guia de capacidade de cluster](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)
para entradas de qualificação, condições de admissão, políticas de capacidade de réplicas e procedimentos de recuperação.

### Capacidade de cluster e admissão contínua {#cluster-capacity-and-rolling-admission}

Declare o campo opcional `capacity` (`StackCapacity`) em uma stack em `omnitron.config.ts` para
calcular as réplicas necessárias (`serving + reserveNodes` a partir de conexões de pico, pico de
requisições por segundo e margem de folga) e o custo mínimo opcional do host. Implantações contínuas de
cluster pausam automaticamente se restarem menos de `required - 1` outros hosts prontos
(com observações com idade `<= 30s`), priorizam o proprietário da migração seguido por
slots confirmados como vazios ou parados, e fixam a alocação de banco de dados Redis em toda a stack antes
da seleção por nó. Inspecione e prepare adições com
`omnitron topology capacity <project> <stack> [--draft]`.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos para cada região independente. Um
único plano de controle entre regiões exige que cada participante alcance o mesmo
primário gravável dentro do orçamento do seu lease. Nós administrados de forma independente podem
usar o inventário de frota e a replicação sem se inscrever em um cluster.

## Perda de conectividade e failover de banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação falha ou o
prazo local expira. Um worker que não consegue ler o primário autoritativo
recusa um novo efeito de parada. Uma réplica em espera legível não pode autorizar uma parada.
Após uma recuperação de banco de dados, compare o histórico de leases restaurado com as épocas
aceitas pelos destinatários. Uma época mais antiga ou uma encarnação conflitante na mesma
época exige reconciliação. Mantenha os proprietários de aplicação existentes e inspecione
os recibos dos nós antes de tentar novamente uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| -------- | ------- |
| Verificar estado do cluster | `omnitron cluster status` |
| Liberar liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Listar membros da frota e bloqueios | `omnitron fleet list` |
| Aplicar bloqueio de alocação (drenagem) | `omnitron fleet drain <member-id> [--apply]` |
| Retomar um membro drenado | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| Liberar um membro drenado offline (admin) | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| Conectividade por nó | `omnitron node check <id>` |
| Simulação de entrega de alertas | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas do worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Estado da frota | `omnitron fleet status` |
| Integridade da frota | `omnitron fleet health` |
| Métricas da frota | `omnitron fleet metrics` |

## Antipadrões {#anti-patterns}

- **Tratar um líder observado como autorização para um efeito posterior.** Exija
  uma época atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um único namespace de coordenação.** Todos
  os concorrentes devem usar uma única autoridade gravável cuja recuperação preserve as épocas.
- **Misturar votação legada entre pares com leases do PostgreSQL.** Faça a transição de todos os
  participantes habilitados por meio de um plano revisado antes de admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine as épocas de isolamento; libere a propriedade
  sem excluir seu histórico.
- **Esperas ilimitadas de pool/bloqueio.** Configure prazos finitos de aquisição de pool;
  operações de lease já limitam instruções SQL e esperas de bloqueio.
- **Tratar o `OmnitronSync` como RPC de baixa latência.** Ele realiza replicação
  em lote com uma cadência nominal de pull do mestre de 15 s. Para coordenação
  entre daemons em tempo real, use RPC direto para o serviço
  relevante.
- **Editar o `data/daemon-state.db` de um escravo e esperar que ele se propague.**
  Escravos ficam abaixo da configuração do mestre. Edições são sobrescritas na
  próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde
  o cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
