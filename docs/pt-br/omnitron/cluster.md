---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron multinó — eleição de líder, replicação de estado e operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "01d2bcdb77833b3d"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas os coordenam: **cluster** (eleição de líder, consistência do plano de controle) e **frota** (inventário de nós, consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular — nada disso é executado sem `cluster.enabled: true` ou nós de frota registrados.

Verificado em relação a `apps/omnitron/src/cluster/` e `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para uma introdução visual ao proprietário, guardião, topologia de nós e terminologia do Console, comece pelo [guia de arquitetura](./architecture.md).

## Dois papéis, duas camadas {#two-roles-two-layers}

| Camada | Conceito | ID do serviço |
| ------ | -------- | ------------- |
| Cluster | Líder / seguidor entre um pequeno conjunto de daemons | `OmnitronCluster` |
| Frota | Inventário de nós, operações de frota entre nós | `OmnitronFleet`, `OmnitronNodes` |
| Sincronização de estado | Replicação em lote entre daemons | `OmnitronSync` |

Um daemon em `role: master` é o plano de controle. Um daemon em `role: slave` é executado de forma autônoma e sincroniza de volta com o master via `OmnitronSync`. A coordenação opcional de cluster observa o detentor atual do lease (concessão) no banco de dados via `OmnitronCluster`; ela não transfere automaticamente a propriedade das aplicações.

## Quando usar cada recurso {#when-to-use-what}

| Configuração | Use |
| ------------ | --- |
| Máquina única, sem necessidade de HA | Nenhum — padrão `role: master`, sem cluster |
| Várias máquinas, sem conceito de líder (cada daemon independente) | Frota — registre nós e faça consultas entre eles |
| Vários controladores que exigem observação compartilhada de autoridade | Coordenação opcional por lease no PostgreSQL; efeitos externos ainda exigem fencing no destinatário |
| Multirregião com bordas autônomas sincronizando com um master central | Padrão de frota + papel master-slave (sem necessidade de cluster) |

## Coordenação com autoridade no PostgreSQL {#postgresql-authoritative-coordination}

`LeaderElection` agora usa o provedor opcional `@omnitron-dev/titan-database/coordination`. Uma linha em `titan_database_leases` registra a identidade do controlador, uma nova encarnação para cada ciclo de vida do processo, uma época decimal durável e a expiração medida pelo PostgreSQL. A migração `016_cluster_lease` cria essa tabela por meio da fachada de migrações do Omnitron. O provedor não cria tabelas durante a inicialização.

Isso substitui a implementação anterior de eleição entre pares. `requestVote` e `leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se anunciar como líder, alterar um mandato (term) nem suprimir eleições. Todos os métodos RPC de cluster restantes exigem autoridade autenticada.

A aquisição e a renovação são confirmadas de forma síncrona. Os concorrentes são serializados pela mesma linha do banco de dados; liberar um lease preserva a época em vez de excluí-la. Um novo proprietário recebe uma época mais alta. Uma concessão expirada não pode ser renovada, e um proprietário antigo não pode liberar o lease de seu sucessor. Strings decimais preservam épocas acima do intervalo seguro de inteiros do JavaScript.

O PostgreSQL fornece [inserção sensível a conflitos](https://www.postgresql.org/docs/current/sql-insert.html), [bloqueio de linha](https://www.postgresql.org/docs/current/explicit-locking.html) e [o relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html). Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política de recuperação/failover deve preservar as épocas confirmadas. Trata-se de coordenação apoiada em banco de dados, e não de um quórum Raft independente nem de um log de comandos replicado do Omnitron.

### Autoridade e fencing de efeitos {#authority-and-effect-fencing}

Um worker admite a parada de uma stack gerenciada somente após verificar a assinatura Ed25519 do controlador e ler o lease atual no primário gravável do PostgreSQL. O plano assinado vincula o cluster e o nó cadastrados, o projeto e a stack de origem, a revisão do proprietário, as gerações das aplicações, os IDs imutáveis de contêiner e a expiração. O worker armazena a época mais alta aceita em seu estado durável. Ele verifica a autoridade novamente entre o desligamento da aplicação, o encerramento da infraestrutura e a remoção de contêineres. Um lease perdido pode deixar uma parada parcial. Inspecione o resultado por nó e obtenha um novo plano do líder atual antes de continuar. O trabalho admitido antes de uma transferência pode terminar. Um nó inacessível permanece não confirmado.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação do PostgreSQL. O protocolo do destinatário oferece suporte a `stack.stop` e `stack.resume-installed`. A recuperação vincula a última parada do nó, as gerações das aplicações, a release retida, a configuração de inicialização e o posicionamento a uma nova operação assinada. Cada nó verifica o lease ativo antes de abrir seu proprietário e antes de despachar cada inicialização. Uma inicialização já admitida pode ser concluída durante uma transferência de liderança. Inicializações posteriores exigem autoridade atual. Um plano de recuperação tem uma janela de admissão de cinco minutos. Novas implantações e provisionamento de infraestrutura precisam de adaptadores de destinatário separados. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications). O failover com estado também precisa de uma cerca (fence) imposta pelo serviço de dados. Consulte os [critérios de entrega](./release-readiness.md).

O controlador limita a validade local a partir de **antes** de sua requisição ao banco de dados, usando tempo monotônico e uma proteção de expiração pelo relógio de parede para casos de suspensão do host. Uma resposta atrasada não pode iniciar um novo ciclo de vida completo. Falha no banco de dados, perda de renovação ou expiração da confirmação tornam o controlador um seguidor. Requisições pendentes não podem reativá-lo após o desligamento ou uma renúncia solicitada pelo operador.

### Cadastrar um controlador ou worker {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de autoridade compartilhado. Configure o ambiente do serviço do daemon com `OMNITRON_CLUSTER_DATABASE_URL`. Atribua aos controladores `SELECT`, `INSERT` e `UPDATE` em `titan_database_leases`. Os workers exigem apenas `SELECT`. Conexões remotas exigem `sslmode=verify-full`. Use uma política de failover do banco de dados que preserve as gravações de lease confirmadas.

Defina os campos a seguir no arquivo privado `$OMNITRON_HOME/config.json` da instância. Use o mesmo ID de cluster entre os participantes e um ID de destinatário único e estável por instalação. Fixe o `nodeId` correspondente de cada destino na topologia da stack. O endereço de um nó pode mudar independentemente da identidade que aceitou uma alocação.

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

Os dois campos de tempo são opcionais. Cada lease deve cobrir pelo menos três intervalos de heartbeat. Os controladores também precisam de uma identidade local de frota para a eleição. O cadastro durável de um worker rejeita uma configuração ausente ou uma identidade diferente na reinicialização. Frotas comuns com um único controlador podem usar o modo padrão desabilitado.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `getClusterState()` | viewer/operator/admin ou serviço do plano de controle | Coordenação, motivo da autoridade, época, líder observado e validade do lease |
| `stepDown()` | administrador | Rebaixa localmente, libera esta época e aguarda um intervalo de lease antes de disputar novamente |
| `isLeader()` | viewer/operator/admin ou serviço do plano de controle | Indica se este controlador possui atualmente uma concessão confirmada e válida |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`, `leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e as operações de destinatário suportadas por este backend em `fencedOperations`. Use `omnitron --json cluster status` em automações. `participant` distingue um controlador, um worker cadastrado e um daemon autônomo. Workers relatam sua identidade cadastrada. Um par legado sem o serviço de diagnóstico produz participação desconhecida e um código de saída diferente de zero na CLI. A verificação prévia de recuperação checa separadamente as capacidades do proprietário do processo e as evidências retidas. `term` é uma string de época decimal, ou `null` quando nenhuma autoridade foi observada. Uma observação expirada não tem `leaderId`. O antigo campo `votedFor` foi removido. A CLI relata a mesma autoridade e os mesmos motivos retornados ao diagnóstico de nós do Console.

Se não for possível confirmar a liberação de um lease, a renúncia relata falha; o controlador local permanece rebaixado e o lease no banco de dados expira normalmente. Ele nunca afirma que outro controlador já assumiu. O desligamento do processo também invalida resultados pendentes de aquisição/renovação antes de liberar a autoridade.

### Limite de atualização {#upgrade-boundary}

Prepare a expansão aditiva do esquema e retenha um artefato de rollback verificado antes de substituir um backend. Processos master/slave existentes não precisam ter a coordenação de cluster habilitada. Não misture controladores legados de eleição entre pares e controladores baseados em lease em um plano de controle habilitado: desabilite a eleição legada em todos os seus participantes antes de admitir o novo modo de coordenação. Essa mudança por si só não transfere cargas de trabalho em execução nem comprova que um failover com estado seja seguro.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do cluster é concluída com êxito em um controlador. O rastreador expõe auxiliares de comparação e sincronização. A distribuição automática de arquivos de ecossistema entre controladores não está conectada à inicialização do daemon. Provisione as declarações revisadas em cada controlador de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Diferente de clusters. Uma frota é qualquer conjunto de nós registrados; eles não precisam de eleição de líder.

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `listNodes()` | viewer | Todos os nós de frota registrados |
| `getNode({nodeId})` | viewer | Um nó pelo ID |
| `getSummary()` | viewer | Saúde agregada e contagens |
| `registerNode(registration)` | operator | Adiciona um nó à frota |
| `removeNode({nodeId})` | operator | Exclui o nó |
| `setRole({nodeId, role})` | operator | Promove / rebaixa |
| `drainNode({nodeId})` | operator | Drena cargas de trabalho deste nó |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### Atividade (liveness) da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo configurado de verificação de saúde. A saúde e a conectividade remotas vêm de verificações contra nós registrados e observações autenticadas da malha (mesh). Um chamador não pode atualizar a atividade (liveness) de um nó arbitrário apenas informando seu ID.

O limite de detecção de nós offline da frota é definido por `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` (padrão de `90_000 ms`).

## `OmnitronNodes` — gerenciamento estendido de nós {#omnitronnodes--extended-node-management}

O serviço de frota mantém o registro ativo; `OmnitronNodes` mantém o **inventário registrado** (nós declarados, credenciais SSH e histórico de saúde). Eles se sobrepõem, mas atendem a propósitos diferentes.

Principais categorias de métodos:

- **Inventário**: `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode`.
- **Conectividade**: `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck`.
- **Histórico**: `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries`.
- **SSH**: `listSshKeys`.
- **Configuração de verificação**: `getCheckConfig`, `setCheckConfig` (tempos limite de ping/SSH/omnitron).

### Barras de uptime {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna o histórico de saúde agrupado em segmentos de tempo. A aplicação web usa isso para as barras de disponibilidade em verde/amarelo/vermelho.

| Parâmetro | Padrão (método RPC) |
| --------- | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento relata o uptime de ping / omnitron como uma porcentagem de `0.0–1.0`. (O worker de monitoramento de saúde do daemon mantém uma janela de retenção maior — `retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — mas esses valores regem o armazenamento de verificações, não o janelamento padrão deste método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

Mecanismo de replicação mestre-escravo. Os nós escravos coletam localmente
métricas, logs, traces e eventos de alerta. O mestre busca lotes pela conexão
autenticada do Netron a cada 15 segundos, faz a ingestão e confirma os IDs
aceitos, duplicados ou explicitamente descartados. As entradas com falha permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado do escravo: busca dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs atomicamente e registra seu resultado como confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos da fila, histórico durável de recibos, progresso contíguo e perdas registradas |

Para histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation`
por meio da [reconciliação do controlador](#reconcile-historical-metric-receipts).
Os métodos exclusivos para máquina `issueAlertDrill` e `inspectAlertDrill` fornecem o
lado do worker do [teste de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec até o daemon e apresenta seu token bearer apenas ao listener numérico de loopback. Uma porta TCP pública acessível, por si só, permite apenas uma verificação de atividade (liveness). O discador de malha integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo peer Netron 30 segundos antes da expiração, agrupando chamadas simultâneas e leituras de heartbeat. O túnel SSH e as operações em execução permanecem ativos. O nó verifica independentemente a identidade assinada e sua expiração a cada invocação.

A renovação de credencial tem prazo limite de dez segundos. Em caso de falha, o sistema evita despachar a operação em espera e reconecta com uma nova credencial; ele não reexecuta uma mutação de aplicação. Uma assinatura rejeitada limpa o segredo de assinatura do nó armazenado em cache, enquanto um tempo limite de transporte não afirma que o segredo está incorreto. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem material de credencial. A CLI e o Console distinguem uma identidade expirada de uma conexão autenticada saudável.

Atualize o mestre antes dos nós ao introduzir expiração de token por chamada: mestres mais antigos não conseguem renovar a identidade de um peer admitido. Um discador personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após a expiração. Uma conexão simples não autenticada pode verificar a atividade (liveness), mas não consegue replicar.

A autenticação de malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping comprova acessibilidade. Ler uma versão de release para admissão, consultar uma caixa de saída (outbox) e emitir comandos exigem o peer autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon deixam esse endereço indisponível para controle até que o registro seja inequívoco.

As implantações de stack usam o mesmo host de daemon registrado, porta e ID de nó opcional que a malha. Uma falha no registro ou no trust store interrompe a implantação antes do envio SSH.

Para o bootstrap SSH, compare a impressão digital (fingerprint) observada do host com uma cópia confiável independente antes de aprová-la. A automação usa o pin registrado para o host, a porta SSH e o usuário exatos. Sem um pin, o Xec exige uma entrada correspondente existente no `known_hosts` da conta do controlador. Uma nova máquina precisa de uma decisão explícita de confiança antes de receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

### Configuração de sincronização — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

Projetado para replicação **eventualmente consistente**:
- Os escravos armazenam em buffer as categorias de dados habilitadas no SQLite WAL local com `synchronous=FULL`. O orçamento de bytes configurado pode despejar as entradas não entregues mais antigas; essas perdas são registradas.
- A busca pelo mestre é retomada após reconexão autenticada; as entradas com falha permanecem no buffer.
- As novas tentativas de conexão usam backoff exponencial; os processos de aplicação continuam de forma independente.
- Lotes idempotentes — seguros para repetir.
- Resolução de conflitos: o timestamp do mestre vence para configuração; os dados
  do escravo são apenas de anexação (append-only).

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

Se o mestre estiver offline, as aplicações nos escravos continuam de forma independente. A replicação
retém os dados até o limite configurado para o buffer. Quando o mestre retorna, os dados
pendentes são escoados nas varreduras subsequentes; o status também preserva evidências de qualquer perda.

### Leitura separada de conexão, backlog e entrega {#reading-connection-backlog-and-delivery-separately}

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
necessário antes que o mestre relate progresso. Uma fila vazia está escoada (drained); uma
confirmação recente com uma fila nova indica que está em dia (keeping up). Dados pendentes antigos indicam recuperação (catching up),
e uma fila sem confirmação recente está atrasada (behind). As durações são medidas
no nó de origem para que a dessincronização de relógio do host não crie atrasos falsos.

Novos nós relatam bytes exatos de payload UTF-8. `bufferSize` abrange payloads pendentes;
`retainedBufferSize` também inclui entradas liberadas aguardando retenção. Nenhum dos dois
é o tamanho no sistema de arquivos do SQLite, seus índices ou WAL. Um singleton mantido por
gatilhos transacionais e buscas indexadas fornece o status sem varrer toda a
fila a cada consulta. Esquemas legados usam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou despejos |
| `committedThrough` | Recibos duráveis contíguos de payload a partir de `firstTrackedId`; para em uma entrada pendente, sem verificação ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco de dados ou por reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas rejeitadas permanentemente e liberadas após o registro da recusa |
| `unverifiedRows` | Entradas liberadas sem prova durável de payload |
| `evictedRows` | Entradas não entregues excluídas pelos limites locais do buffer |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | `verifiedRows`, `restoredRows`, `lastReconciledAt` posteriores e escopo da prova (`master` ou `source`) |

Uma contagem zero em `unverifiedRows` cobre esta época registrada a partir de `firstTrackedId`.
Linhas mais antigas no buffer podem ter `syncOutcome = NULL` porque seu receptor é anterior à
contabilidade de recibos. Essa ausência não comprova persistência nem perda;
elas estão fora dessa fronteira de reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings, preservando a precisão inteira. A fronteira
antes da primeira entrada rastreada significa que nenhum recibo contíguo foi comprovado ainda; tais contadores se aplicam à época de rastreamento indicada. As perdas permanecem visíveis mesmo quando a
fila fica vazia; uma reinicialização ou passagem de retenção não deve apagá-las.

O mestre persiste o resultado de cada recibo na mesma transação que seus dados.
Uma resposta perdida e um lote repetido preservam esse resultado: um descarte anterior nunca
se torna uma duplicata confirmada. Se o registro de um descarte falhar, a origem mantém
essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas são
gravadas por meio do adaptador PostgreSQL do Titan nessa mesma transação. Recibos
bem-sucedidos comprovam, portanto, que tanto o payload quanto sua entrada no ledger foram confirmados em commit. O
timestamp original da medição e o nó de origem autenticado são preservados.

Nos daemons escravos atualizados, o adaptador SQLite do Titan grava o histórico de gráficos e a
caixa de saída de replicação em uma única transação. Uma falha de gravação na caixa de saída desfaz ambas as alterações;
novas tentativas com os mesmos IDs de amostra não enfileiram duplicatas. Isso substitui a
marca d'água de consulta que poderia ignorar amostras atrasadas. A retenção de gráficos nunca exclui
entradas não entregues da caixa de saída.

Valores históricos de `unverifiedRows` não são promovidos automaticamente por uma atualização. Um destino
mais antigo em memória pode ter recebido valores sem persistir suas amostras
originais. Nós mais antigos podem receber novos recibos duráveis imediatamente, mas precisam de sua
própria atualização de backend para obter a caixa de saída local atômica. Os limites de buffer e os contadores de perda
conhecida continuam se aplicando; consulte os [diagnósticos de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas
retidas e liberadas. Adicione `--restore` quando a intenção for reparar o histórico identificado.
As páginas são limitadas por entradas e bytes, fixam a época e a fronteira de origem e retornam
um cursor keyset. A coleta normal e a replicação continuam de forma independente.

Uma amostra só corresponde quando o nome da métrica, a aplicação, o nó de origem, os rótulos (labels),
o timestamp original e o valor coincidem. Gráficos reamostrados não são amostras exatas de origem.
Reutilizar uma identidade com conteúdo diferente faz a transação falhar. O histórico ausente
é restaurado usando a mesma identidade estável de amostra e o adaptador PostgreSQL do Titan da
ingestão normal. Restaurar um ponto antigo não substitui o valor mais recente do gauge.

O diário (journal) `sync_reconciliations` do mestre registra uma nova prova `present` ou `restored`,
hash do payload, identidade da amostra, época de origem, resultado original do ledger,
ID do recibo e horário de verificação. Amostras restauradas, provas e contadores resumidos
fazem commit juntos. A declaração original `sync_ingested` é preservada: um reparo hoje
não comprova que o receptor legado tenha feito commit dos dados na entrega original.

Na origem, a prova deve corresponder ao payload imutável ainda retido e à época.
Seu diário, o decremento de `unverifiedRows` e o incremento de `committedRows`
fazem commit em uma única transação SQLite WAL/FULL. A confirmação reserva o
gravador SQLite antes de ler o snapshot de origem, de modo que a ingestão simultânea em tempo real
não possa invalidar uma promoção adiada de leitura para gravação. Os campos originais `syncOutcome` e `syncedAt`
permanecem inalterados. Páginas repetidas e respostas perdidas não podem contabilizar nem restaurar uma entrada
duas vezes. Tente novamente com o mesmo cursor após falha; não é necessária redefinição da fila nem restauração
do banco de dados. Outras categorias, payloads podados, entradas rejeitadas, conteúdo conflitante
e outra época não podem ser certificados por esse caminho de recuperação de métricas.

O diário opcional tem seu próprio histórico `sync_reconciliation_migrations` com checksum,
usando o executor público de migrações do Omnitron por meio do Titan/Kysera. Ele adiciona
duas tabelas e deixa o registro principal inalterado. Um worker revisado compilado com
o mesmo código pode reconciliar um nó mais antigo em paralelo ao seu daemon em execução, sem
alterar a propriedade da aplicação nem as unidades de serviço. Fixe e verifique o worker, use
as dependências nativas existentes do nó e teste primeiro reabrir seu banco de dados com o
runtime mais antigo. A CLI normal usa RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados já confirmados ausentes
após a retenção não são ressuscitados silenciosamente. Uma prova registra um commit passado, não
retenção indefinida de payloads nem disponibilidade de réplicas/backups. Os diários de prova retêm
hashes e identidades independentemente da retenção de gráficos e da fila, sem payloads
completos. Enquanto qualquer lacuna histórica sem resolução ou perda registrada permanecer, a
fronteira contígua é conservadora e pode permanecer em seu limite anterior. Ela
avança além dessa incerteza apenas quando todas as lacunas são resolvidas e nenhuma perda conhecida
resta. A CLI e o Console distinguem contagens verificadas/restauradas do histórico não resolvido;
um diário de prova ilegível permanece como um erro explícito de diagnóstico.

### Histórico antes dos recibos de entrega {#history-before-delivery-receipts}

Os dados anteriores a `firstTrackedId` não têm prova original de entrega durável. O
comando `node reconcile` comum permanece deliberadamente dentro da fronteira
rastreada. Uma auditoria separada de histórico retido consegue estabelecer o que
existe agora sem reescrever as declarações originais nem recuar essa fronteira.

Siga esta ordem ao recuperar histórico legado:

1. Preserve snapshots SQLite consistentes nos respectivos nós de origem antes que
   a retenção da fila descarte mais evidências. Inventarie snapshots mais antigos
   e backups do PostgreSQL; exclua bancos de validação e registros sintéticos de
   smoke test.
2. Verifique identidades de origem sobrepostas em relação ao seu conteúdo completo.
   Faça a união de snapshots repetidos pela sequência original do buffer ou pelo
   UUID do log. Registre os hashes dos arquivos de origem, os limites exatos de
   tempo, as contagens de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas delimitadas em relação ao destino. Uma métrica deve
   corresponder ao seu nome original, valor, timestamp e rótulos normalizados. Um
   medidor reamostrado não é uma medição original. Logs SQLite antigos retinham
   milissegundos em vez da sequência em microssegundos transmitida: compare na
   precisão retida, incluindo todos os campos estruturados e o número de registros
   iguais.
4. Restaure apenas registros elegíveis ausentes. `reconcileHistoryPage` usa o
   adaptador de transação PostgreSQL do Titan; payloads, provas de página e
   contadores de progresso são confirmados juntos com configurações duráveis do
   PostgreSQL. Mantenha explícitos o transporte autenticado, o runtime nativo e os
   orçamentos de memória/página no worker de manutenção revisado. O daemon nunca
   instala nem executa um deles implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve
   os snapshots e o relatório de auditoria, incluindo qualquer intervalo não
   resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes nos snapshots do banco
de dados. Preserve os arquivos originais no respectivo host, incluindo um
intervalo fixo de bytes para arquivos ativos. Importe apenas registros com um
timestamp absoluto confiável e identidade de evento inequívoca. Verifique tanto o
conteúdo estruturado completo quanto o horário e a mensagem do evento existente
antes de inserir: uma divergência de metadados é um caso explícito não resolvido,
não uma permissão para adicionar uma duplicata nem substituir a linha antiga.
Mantenha arquivadas as linhas sem data e os registros multilinha incompletos; uma
contagem de linhas físicas não é uma contagem de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidências adicionais
de identidade. Por exemplo, dois registros adjacentes de ciclo de vida podem
mencionar valores distintos de `workerId` no mesmo milissegundo. Compare as
linhas originais, seus hashes e todos os campos armazenados antes de tratá-los
como dois eventos. Um valor diferente de metadados, isoladamente, não estabelece
se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com
`resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`),
`evidenceDigest` e uma `explanation` concisa. A referência deve corresponder a
uma origem já verificada no mesmo nó e na mesma categoria, com uma contagem
positiva conhecida de lacunas igual à contagem esperada da nova origem. O
manifesto original e as provas de página permanecem inalterados. Contagens
desconhecidas, impressões digitais alteradas, recuperações concorrentes e
registros expirados não conseguem fechar uma lacuna. Apenas a transação final
com todas as linhas esperadas e a cadeia de hash correta expõe a prova de
recuperação separada. Essas são operações de manutenção revisadas, não uma nova
RPC que aceita sinalizadores de resolução arbitrários.

`sync_history_sources` armazena manifestos imutáveis e o progresso;
`sync_history_pages` armazena os hashes ordenados das páginas e os resultados de
confirmação. Seu histórico separado de migrações com checksum usa o executor
Omnitron/Titan/Kysera. As páginas formam uma cadeia de hash cujo digest final e
contagem total de linhas devem corresponder ao manifesto de origem. Uma resposta
perdida pode reenviar a mesma página; dados alterados, quebra de cadeia ou uma
identidade conflitante fazem a transação falhar. Uma importação parcial
permanece explicitamente parcial. A ingestão normal, os medidores em tempo real,
os contadores de origem e a propriedade das aplicações não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico
antes dos recibos · cobertura e lacunas** no diagnóstico do nó no Console. Ambos
leem o mesmo DTO `history`: limites de tempo de origem, linhas
verificadas/esperadas, contagens presentes/restauradas, horário de verificação,
precisão de timestamp retida e lacunas explícitas. Uma lacuna recuperada exibe
sua explicação, seu horário de verificação e o ID de origem separado em
`resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de origem
verificado não certifica o histórico anterior. Um número desconhecido de linhas
ausentes permanece desconhecido; uma fila vazia não consegue transformá-lo em
zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de
métricas recusa pontos além do seu horizonte de histórico. Logs ausentes fora do
horizonte de logs selecionado são contabilizados como `expiredRows` e permanecem
nos arquivos de origem preservados; eles não são reinseridos apenas para serem
podados novamente. As provas de confirmação descrevem uma auditoria em um momento
específico, não a retenção permanente de todos os payloads. Backups do banco de
dados conseguem comprovar de forma independente os UUIDs de log existentes e seu
conteúdo completo sem criar uma segunda cópia na tabela ativa.

### Bundles nativos reproduzíveis de nó {#reproducible-native-node-bundles}

Prepare as atualizações nativas do daemon ao lado da versão em execução. Um bundle que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Bundles mais antigos sem lock mantêm seu caminho de instalação, mas suas versões de dependências transitivas não ficam congeladas. Inclua e verifique um lock ao preparar uma implantação repetível na frota.

Instalação e ativação são etapas separadas. A instalação verifica o hash do arquivo compactado, instala em um novo diretório irmão, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo de instalação completo. Isso não repara uma versão em execução no próprio local. Dependências nativas devem ser compiladas e testadas para o sistema operacional, a arquitetura e o runtime Node de destino; um runtime congelado do macOS não é um bundle Linux.

Um daemon que ainda possui processos de aplicação precisa de uma reinicialização controlada para uma atualização completa de nó. Primeiro, capture o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação ao framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve as versões, credenciais e dados das aplicações durante a reversão; nunca restaure um banco de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê as declarações de bootstrap em disco das aplicações anteriormente online usando o leitor isolado do candidato, o executável Node em operação, os argumentos de pré-carregamento, o diretório de trabalho e o ambiente privado. Uma leitura com falha recusa a transição antes que qualquer processo seja interrompido ou qualquer dependência seja revinculada; a CLI e o Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado em recibos de inventário nem de recuperação. Caminhos de bootstrap idênticos são verificados uma única vez, aplicações offline não são importadas e aplicações clássicas continuam cobertas por seus contratos de vinculação e integridade. A leitura tem um prazo total de dois minutos. Isso verifica o carregador em relação às vinculações atuais das aplicações; não substitui o teste das vinculações candidatas em cópias isoladas.

Uma leitura de declaração não importa todos os módulos de worker. Antes de alternar um runtime de aplicação isolado ou com versão fixada, verifique seu grafo físico completo de dependências npm, além dos hashes dos pacotes e dos addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm mesmo que o Node tenha um módulo embutido com o mesmo nome; um manifesto que substitui o módulo embutido pode passar em uma verificação de hash e falhar em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto aos seus artefatos e rejeite snapshots incompletos antes de interromper as aplicações.

Atualize um nó por vez. Verifique a integridade, a autenticação RPC e o progresso de replicação de todas as aplicações que estavam em execução antes de avançar para o próximo nó. Apenas um daemon em execução não satisfaz essa verificação. O [fluxo de trabalho de transferência de backend](./backend-handoff.md) só fica disponível após uma transição de proprietário residente preparada separadamente; uma atualização comum de bundle não altera silenciosamente a propriedade dos processos nem a conta do sistema.

### Atualizações graduais e substituição de banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo
versionado com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra.
Novos nós continuam aceitando confirmações antigas, registrando-as como não
verificadas. Um worker que apenas envia por push para um receptor personalizado
precisa oferecer suporte a pull autenticado antes de atualizar seu controlador.
Confira um status recente da malha e um novo recibo antes de avançar a implantação.

Os IDs pendentes existentes permanecem inalterados durante a migração SQLite.
Entradas recém-anexadas usam uma época de buffer aleatória persistente e uma
sequência na transmissão. Portanto, um novo banco de dados local não pode colidir
com os IDs do banco anterior no ledger do master. Um recibo de outra época é
recusado. Restaurar um snapshot de banco de dados não equivale a criar um novo
banco: restaure todo o seu estado em conjunto e coordene o reenvio com o master.
Não copie tabelas nem redefina sequências manualmente.

As evidências em SQLite usam o executor público de migrações do Omnitron,
sustentado por Titan e Kysera. Alterações de esquema e histórico de migrações são
confirmados juntos. A migração é aditiva e não possui reversão automática
destrutiva. Masters mais antigos podem confirmar novos lotes de nós, mas seus
recibos permanecem não verificados. Depois que um nó começa a emitir IDs
qualificados por época, fazer downgrade do seu binário exige um plano explícito de
compatibilidade: um produtor mais antigo voltaria a usar IDs numéricos e poderia
reenviar uma entrada pendente sob uma chave diferente no ledger. As verificações
de compatibilidade do backend cobrem tanto o registro de migrações do master
quanto o do nó local. A migração do master `014_replication_receipts` marca os
resultados históricos como não verificados porque descartes anteriores não podem
ser inferidos de forma confiável. O ledger de deduplicação possui uma janela de
retenção; ele não é um arquivo ilimitado com garantia de exatamente uma vez.

## Entregar uma atualização de sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano de
host enquanto seus serviços atuais continuam em execução. Trate a entrega e
a ativação como aprovações separadas. Use uma conta de administrador e mantenha
os IDs originais de caixa de entrada, os digests de manifesto e as revisões
de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem contatar o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão local do catálogo do arquivo original e comprovação independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID da caixa de entrada local e manifesto do destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um digest. `install` e `inspect` exigem esse digest e o manifesto original. A instalação deixa a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma caixa de entrada local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Mantenha o digest do destinatário obtido em `review`. Use-o para `operator` ou `plan` e para consultas posteriores com `inbox-status` ou `inspect`. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a caixa de entrada do **plano**, seu manifesto, a revisão do destinatário e a revisão da seleção nativa. Confira as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |

Estes são os nomes dos comandos. Use `--help` na CLI fixada para consultar as
entradas obrigatórias. Apenas o `apply` da transição pode solicitar a troca
revisada. Tanto `apply` quanto `recover` exigem o digest de preparação original
em `--review`, além do digest do destinatário em `--recipient-review`.

**Se uma resposta for perdida**, mantenha a mesma caixa de entrada. Para uma
instalação do receptor, use `receiver inspect`. Para entrega passiva, compare
`delivery inbox-status` com `delivery inspect`. Para uma transição, verifique
a instância original e os recibos do operador antes de considerar uma
recuperação. Enviar outra solicitação de apply pode interromper uma troca
que já esteja em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint,
a conta e a instância física cadastrados antes de receber arquivos.
`omnitron service system-transition` supervisiona uma transição revisada de
par systemd. A reconciliação no lado do host pode inspecionar uma operação
interrompida. Um avanço na inicialização após substituição externa exige um
digest `review-forward` separado. `omnitron service system-transition-worker`
é um worker oculto iniciado pelo mecanismo de transição. Não o invoque
manualmente.

Consulte o [guia de atualização de host 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)
para obter as entradas de qualificação, as condições de admissão e os procedimentos
de recuperação.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos por região
independente. Um único plano de controle entre regiões exige que cada
participante alcance o mesmo primário gravável dentro do seu orçamento de
lease. Nós administrados de forma independente podem usar inventário de frota
e replicação sem ingressar em um cluster.

## Perda de conectividade e failover de banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação
falha ou o prazo local expira. Um worker que não consegue ler o primário
autoritativo recusa um novo efeito de parada. Um standby legível não pode
autorizar uma parada. Após uma recuperação do banco de dados, compare o
histórico de leases restaurado com as épocas aceitas pelos destinatários. Uma
época mais antiga ou uma encarnação conflitante na mesma época exige
reconciliação. Mantenha os proprietários de aplicação existentes e inspecione
os recibos do nó antes de tentar novamente uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| -------- | ------- |
| Verificar o estado do cluster | `omnitron cluster status` |
| Liberar a liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Drenar um nó | `omnitron --json` e depois `OmnitronFleet.drainNode` (ainda sem atalho na CLI) |
| Conectividade por nó | `omnitron node check <id>` |
| Status da frota | `omnitron fleet status` |
| Saúde da frota | `omnitron fleet health` |
| Métricas da frota | `omnitron fleet metrics` |

## Antipadrões {#anti-patterns}

- **Tratar um líder observado como autorização para um efeito posterior.** Exija
  uma época atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um mesmo namespace de coordenação.**
  Todos os competidores devem usar uma única autoridade gravável cuja
  recuperação preserve as épocas.
- **Misturar votação legada entre pares com leases PostgreSQL.** Faça a
  transição de todos os participantes habilitados por meio de um plano revisado
  antes de admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine as épocas de fencing;
  libere a propriedade sem excluir seu histórico.
- **Esperas ilimitadas de pool/lock.** Configure prazos finitos de aquisição
  de pool; as operações de lease já limitam instruções SQL e esperas por lock.
- **Tratar `OmnitronSync` como RPC de baixa latência.** Trata-se de replicação
  em lote com cadência nominal de pull do master de 15 s. Para coordenação em
  tempo real entre daemons, use RPC direto para o serviço relevante.
- **Editar o `data/daemon-state.db` de um nó slave e esperar que ele se propague.**
  Nós slave ficam downstream da configuração do master. As edições são
  sobrescritas na próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde o
  cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
