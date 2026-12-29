---
sidebar_position: 9
id: "pt-br/omnitron/cluster"
slug: "/pt-br/docs/omnitron/cluster"
title: "Cluster + Frota"
description: "Omnitron em múltiplos nós — eleição de líder, replicação de estado e operações de frota."
locale: "pt-br"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# Cluster + frota {#cluster-fleet}

Quando você executa o Omnitron em mais de um nó, dois subsistemas os coordenam: **cluster** (eleição de líder, consistência do plano de controle) e **frota** (inventário de nós, consultas entre nós).

Esta página aborda ambos. Operadores de nó único podem pular esta seção — nada disso é executado sem `cluster.enabled: true` ou sem nós de frota registrados.

Verificado em `apps/omnitron/src/cluster/` e
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`.

Para uma introdução visual à terminologia de owner, guardian, topologia de nós e Console, comece pelo [guia de arquitetura](./architecture.md).

## Dois papéis, duas camadas {#two-roles-two-layers}

| Camada | Conceito | ID do serviço |
| ------ | -------- | ------------- |
| Cluster | Líder / seguidor entre um pequeno conjunto de daemons | `OmnitronCluster` |
| Frota | Inventário de nós, operações de frota entre nós | `OmnitronFleet`, `OmnitronNodes` |
| Sincronização de estado | Replicação em lote de daemon para daemon | `OmnitronSync` |

Um daemon com `role: master` é o plano de controle. Um daemon com `role: slave` executa de forma autônoma e sincroniza de volta com o master via `OmnitronSync`. A coordenação opcional de cluster observa o detentor atual do lease no banco de dados via `OmnitronCluster`; ela não transfere automaticamente a propriedade da aplicação.

## Quando usar o quê {#when-to-use-what}

| Cenário | O que usar |
| ------- | ---------- |
| Máquina única, sem necessidade de HA | Nenhum dos dois — padrão `role: master`, sem cluster |
| Múltiplas máquinas, sem conceito de líder (cada daemon independente) | Frota — registre nós e faça consultas entre eles |
| Múltiplos controladores que exigem uma observação compartilhada de autoridade | Coordenação opcional por lease no PostgreSQL; efeitos externos ainda exigem fencing no destinatário |
| Multirregião com bordas autônomas sincronizando para um master central | Frota + padrão de papéis master-slave (sem necessidade de cluster) |

## Coordenação autoritativa via PostgreSQL {#postgresql-authoritative-coordination}

O `LeaderElection` agora usa o provedor opcional
`@omnitron-dev/titan-database/coordination`. Uma linha em
`titan_database_leases` registra a identidade do controlador, uma nova encarnação para
cada tempo de vida do processo, uma época decimal durável e a expiração medida pelo PostgreSQL.
A migração `016_cluster_lease` cria essa tabela por meio da fachada de migração do Omnitron.
O provedor não cria tabelas durante a inicialização.

Isso substitui a implementação anterior de eleição entre pares. `requestVote` e
`leaderHeartbeat` não são mais métodos RPC. Um chamador remoto não pode se anunciar
como líder, alterar um termo nem suprimir eleições. Todos os métodos RPC restantes do cluster
exigem autoridade autenticada.

A aquisição e a renovação fazem commit de forma síncrona. Os concorrentes são serializados por meio da
mesma linha do banco de dados; liberar um lease preserva a época em vez de excluí-la.
Um novo detentor recebe uma época maior. Uma concessão expirada não pode ser renovada, e um detentor antigo
não pode liberar o lease de seu sucessor. Strings decimais preservam épocas acima do
intervalo seguro de inteiros do JavaScript.

O PostgreSQL fornece [inserção com detecção de conflitos](https://www.postgresql.org/docs/current/sql-insert.html),
[bloqueio de linha](https://www.postgresql.org/docs/current/explicit-locking.html) e
[o relógio do banco de dados](https://www.postgresql.org/docs/current/functions-datetime.html).
Todos os concorrentes devem usar o mesmo banco de dados gravável. Sua política de recuperação/failover
deve preservar as épocas confirmadas. Trata-se de coordenação apoiada em banco de dados, e não de um
quórum Raft independente ou de um log de comandos replicado do Omnitron.

### Autoridade e fencing de efeitos {#authority-and-effect-fencing}

Um worker só admite a parada de uma stack gerenciada após verificar a assinatura Ed25519 do controlador
e ler o lease atual no primário gravável do PostgreSQL. O
plano assinado vincula o cluster e o nó cadastrados, o projeto e a stack de origem, a revisão do owner,
as gerações da aplicação, os IDs imutáveis dos contêineres e a expiração. O worker
armazena a maior época aceita em seu estado durável. Ele verifica a autoridade
novamente entre o encerramento da aplicação, a desativação da infraestrutura e a remoção dos contêineres.
A perda de um lease pode deixar uma parada parcial. Inspecione o resultado por nó e obtenha um novo
plano com o líder atual antes de continuar. O trabalho admitido antes de uma transferência pode ser
concluído. Um nó inacessível permanece não confirmado.

Use `PostgresLeaseStore.withLease` para efeitos dentro da mesma transação PostgreSQL.
O protocolo de destinatário oferece suporte a `stack.stop` e `stack.resume-installed`.
A recuperação vincula a última parada do nó, as gerações da aplicação, a release retida, a configuração de
inicialização e o posicionamento a uma nova operação assinada. Cada nó verifica o lease
ativo antes de abrir seu owner e antes de despachar cada inicialização. Uma inicialização já
admitida pode ser concluída durante uma transferência de liderança. Inicializações posteriores exigem autoridade
atual. Um plano de recuperação tem uma janela de admissão de cinco minutos. Novas implantações e provisionamento de infraestrutura precisam de adaptadores de destinatário
separados. Consulte [Retomar aplicações instaladas](./projects.md#resume-installed-applications). O failover com estado também
precisa de uma barreira de fencing imposta pelo serviço de dados. Consulte os [critérios de entrega](./release-readiness.md).

O controlador limita o frescor local a partir de **antes** de sua requisição ao banco de dados, usando
tempo monotônico e uma proteção de expiração por relógio de parede para suspensão do host. Uma resposta atrasada
não pode iniciar um novo tempo de vida completo. Falha no banco de dados, perda de renovação ou confirmação expirada
tornam o controlador um seguidor. Requisições pendentes não podem reativá-lo
após o encerramento ou após um rebaixamento solicitado pelo operador.

### Cadastrar um controlador ou um worker {#enroll-a-controller-or-worker}

Aplique a migração `016_cluster_lease` do Omnitron ao banco de dados de autoridade compartilhado.
Configure o ambiente do serviço do daemon com `OMNITRON_CLUSTER_DATABASE_URL`.
Conceda aos controladores `SELECT`, `INSERT` e `UPDATE` em `titan_database_leases`.
Workers exigem apenas `SELECT`. Conexões remotas exigem `sslmode=verify-full`.
Use uma política de failover de banco de dados que preserve gravações de lease já confirmadas.

Defina os seguintes campos no arquivo privado `$OMNITRON_HOME/config.json` da instância.
Use o mesmo ID de cluster entre os participantes e um ID de destinatário único e estável por
instalação. Fixe o `nodeId` correspondente de cada destino na topologia da sua stack. O endereço de um nó
pode mudar de forma independente da identidade que aceitou uma alocação.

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
de heartbeat. Controladores também precisam de uma identidade local de frota para a eleição. O cadastro
durável de um worker rejeita uma configuração ausente ou uma identidade diferente na reinicialização.
Frotas comuns de controlador único podem usar o modo desabilitado padrão.

## Serviço RPC `OmnitronCluster` {#omnitroncluster-rpc-service}

| Método | Autenticação | Efeito |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin ou serviço do plano de controle | Coordenação, motivo da autoridade, época, líder observado e frescor do lease |
| `stepDown()` | administrator | Rebaixa localmente, libera esta época e aguarda um intervalo de lease antes de competir novamente |
| `isLeader()` | viewer/operator/admin ou serviço do plano de controle | Indica se este controlador possui atualmente uma concessão confirmada e válida |

```bash
omnitron cluster status
omnitron cluster step-down
```

O status inclui `coordination: 'postgres-lease'`, `authority`, `reason`,
`leaseExpiresAt`, `leaseRemainingMs`, `effectFencing: 'recipient-required'` e
as operações de destinatário suportadas por este backend em `fencedOperations`.
Use `omnitron --json cluster status` em automações. `participant` distingue entre
controlador, worker cadastrado e daemon autônomo. Workers informam sua identidade
cadastrada. Um par legado sem o serviço de diagnóstico resulta em participação desconhecida
e código de saída diferente de zero na CLI. A pré-verificação de recuperação checa separadamente as
capacidades do owner do processo e as evidências retidas.
`term` é uma string decimal de época, ou `null` quando nenhuma autoridade foi observada.
Uma observação expirada não possui `leaderId`. O antigo campo `votedFor` foi removido.
A CLI relata a mesma autoridade e os mesmos motivos retornados para o diagnóstico de nós do Console.

Se a liberação de um lease não puder ser confirmada, o rebaixamento relata falha; o controlador
local permanece rebaixado e o lease no banco de dados expira normalmente. Ele nunca
afirma que outro controlador já assumiu. O encerramento do processo também
invalida resultados pendentes de aquisição/renovação antes de liberar a autoridade.

### Limite de atualização {#upgrade-boundary}

Prepare a expansão aditiva do esquema e retenha um artefato de rollback verificado
antes de substituir um backend. Processos master/slave existentes não precisam da coordenação
de cluster habilitada. Não misture controladores legados de eleição entre pares com controladores baseados em lease
em um plano de controle habilitado: desabilite a eleição legada em todos os
seus participantes antes de admitir o novo modo de coordenação. Essa mudança por si só
não transfere cargas de trabalho em execução nem comprova que um failover com estado seja seguro.

## Sincronização de configuração — `ConfigSyncService` {#config-sync--configsyncservice}

O daemon cria um rastreador de hash de configuração quando a inicialização do cluster tem sucesso em um controlador.
O rastreador expõe auxiliares de comparação e sincronização. A distribuição automática
de arquivos de ecossistema entre controladores não está conectada à inicialização do daemon. Provisione
declarações revisadas em cada controlador de forma independente.

## Serviço RPC `OmnitronFleet` — inventário de nós {#omnitronfleet-rpc-service--node-inventory}

Diferente de clusters. Uma frota é qualquer conjunto de nós registrados;
eles não precisam de eleição de líder.

| Método | Autenticação | Efeito |
| ------ | ------------ | ------ |
| `listNodes()` | viewer | Todos os nós registrados na frota |
| `getNode({nodeId})` | viewer | Um nó pelo ID |
| `getSummary()` | viewer | Saúde agregada, contagens |
| `registerNode(registration)` | operator | Adiciona um nó à frota |
| `removeNode({nodeId})` | operator | Remove |
| `setRole({nodeId, role})` | operator | Promove / rebaixa |
| `drainNode({nodeId})` | operator | Drena cargas de trabalho deste nó |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### Verificação de atividade da frota {#fleet-liveness}

O agendador master atualiza sua própria linha registrada no intervalo de verificação de integridade configurado. A integridade e a conectividade remotas vêm de verificações contra nós registrados e observações autenticadas da malha. Um chamador não pode atualizar a atividade de um nó arbitrário apenas fornecendo seu ID.

O limite de detecção de nó offline da frota é controlado por
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`
(padrão de `90_000 ms`).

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
- **Configuração de verificações**: `getCheckConfig`, `setCheckConfig`
  (timeouts de ping/SSH/omnitron).

### Barras de disponibilidade {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` retorna
a integridade histórica agrupada em segmentos de tempo. A aplicação web usa
isso para as barras de disponibilidade verde/amarela/vermelha.

| Parâmetro | Padrão (método RPC) |
| --------- | ------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000` (5 min por segmento) |

Cada segmento relata a disponibilidade de ping / omnitron como um percentual de `0.0–1.0`.
(O worker de monitoramento de integridade do daemon mantém uma janela de retenção mais longa —
`retentionDays: 90`, `uptimeIntervalMs: 86_400_000` — mas essas configurações controlam o armazenamento das verificações, não o janelamento padrão desse método.)

## Sincronização de estado — serviço `OmnitronSync` {#state-sync--omnitronsync-service}

O mecanismo de replicação master-slave. Os slaves coletam localmente métricas, logs, traces e eventos de alerta. O master busca lotes pela conexão autenticada do Netron a cada 15 segundos, faz a ingestão e então confirma os IDs aceitos, duplicados ou explicitamente descartados. As entradas com falha permanecem pendentes.

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?})` | Lado do slave: puxa dados pendentes sem aguardar a sincronização periódica |
| `ackDrained({ids, receipt?})` | Libera IDs atomicamente e registra o resultado como confirmado, descartado ou não verificado |
| `getSyncStatus()` | Bytes/idade medidos da fila, histórico de recibos duráveis, progresso contíguo e perdas registradas |

Para o histórico retido, use `readUnverifiedMetrics` e `acknowledgeReconciliation` por meio da [reconciliação do controlador](#reconcile-historical-metric-receipts). Os métodos exclusivos de máquina `issueAlertDrill` e `inspectAlertDrill` fornecem o lado do worker do [exercício de entrega de alertas](./observability.md#alert-drill).

### Credenciais de conexão {#connection-credentials}

Para nós registrados, o controlador sempre abre um túnel SSH do Xec para o daemon e apresenta seu bearer token apenas ao listener de loopback numérico. Uma porta TCP pública alcançável, por si só, permite apenas uma sonda de atividade (liveness probe). O dialer de malha integrado emite uma credencial `service_role` de cinco minutos para cada nó. Ele renova essa credencial no mesmo peer do Netron 30 segundos antes da expiração, coalescendo chamadas concorrentes e leituras de heartbeat. O túnel SSH e as operações em execução permanecem intactos. O nó verifica de forma independente a identidade assinada e sua expiração a cada invocação.

A renovação de credencial tem um prazo limite de dez segundos. Uma falha impede o envio da operação em espera e reconecta com uma nova credencial; ela não reproduz uma mutação de aplicação. Uma assinatura rejeitada limpa o segredo de assinatura do nó em cache, enquanto um timeout de transporte não afirma que o segredo está incorreto. O status da malha expõe `credentialExpiresAt`, `credentialRefreshedAt` e `lastCredentialError`, sem expor material de credencial. A CLI e a Console distinguem uma identidade expirada de uma conexão autenticada saudável.

Atualize o master antes dos nós ao introduzir a expiração de token por chamada: masters mais antigos não conseguem renovar a identidade de um peer admitido. Um dialer personalizado pode fornecer `refreshCredential` e `expiresAt`; credenciais não renováveis exigem uma nova conexão após a expiração. Uma conexão simples não autenticada pode sondar a atividade, mas não pode replicar.

A autenticação da malha exige que o daemon remoto confirme um principal `service_role` com expiração finita. Um ping prova alcançabilidade. Ler uma versão de release para admissão, consultar uma outbox e emitir comandos exigem o peer autenticado. Múltiplos IDs de nó registrados apontando para o mesmo endereço de daemon deixam esse endereço indisponível para controle até que o registro seja inequívoco.

As implantações de stack usam o mesmo host, porta e ID de nó opcional do daemon registrado na malha. Uma falha no registro ou no trust-store interrompe a implantação antes do envio via SSH.

Para o bootstrap via SSH, compare o fingerprint observado do host com uma cópia confiável obtida de forma independente antes de aprová-lo. A automação usa o pin registrado para o host, porta SSH e usuário exatos. Sem um pin, o Xec exige uma entrada correspondente existente no `known_hosts` da conta do controlador. Uma nova máquina precisa de uma decisão explícita de confiança antes de poder receber credenciais. [Inspecione e aprove uma chave de host.](./terminal.md#verify-the-host-before-connecting)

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
- Os slaves armazenam em buffer as categorias de dados habilitadas no SQLite WAL local com `synchronous=FULL`. O orçamento de bytes configurado pode despejar as entradas não entregues mais antigas; essas perdas são registradas.
- A coleta pelo master é retomada após a reconexão autenticada; as entradas com falha permanecem no buffer.
- As novas tentativas de conexão usam backoff exponencial; os processos de aplicação continuam de forma independente.
- Lotes idempotentes — seguros para novas tentativas.
- Resolução de conflitos: o timestamp do master prevalece para configuração; os dados do slave são somente acréscimo (append-only).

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

Se o master estiver offline, as aplicações nos slaves continuam de forma independente. A replicação retém os dados até o limite configurado do buffer. Quando o master retorna, os dados pendentes são drenados nas varreduras subsequentes; o status também preserva evidências de qualquer perda.

### Lendo conexão, backlog e entrega separadamente {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` e os detalhes do nó na Console usam a mesma interpretação por meio do ponto de entrada compatível com navegador `@omnitron-dev/omnitron/sync-reading`:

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

Um canal RPC conectado comprova alcançabilidade, não replicação. Um status recente é necessário antes que o master relate progresso. Uma fila vazia está drenada; uma confirmação recente com uma fila jovem está em dia. Dados pendentes antigos indicam que está recuperando o atraso, e uma fila sem uma confirmação recente está atrasada. As durações são medidas no nó de origem para que a diferença de relógio entre hosts não crie atrasos fictícios.

Novos nós relatam bytes exatos de payload UTF-8. `bufferSize` abrange os payloads pendentes; `retainedBufferSize` também inclui entradas liberadas aguardando retenção. Nenhum dos dois corresponde ao tamanho do SQLite, de seus índices ou do WAL no sistema de arquivos. Um singleton mantido por triggers transacionais somado a buscas indexadas fornece o status sem varrer toda a fila a cada consulta. Schemas legados usam um fallback medido.

O objeto opcional `evidence` sobrevive à substituição do daemon e à retenção normal:

| Campo | Significado |
| ----- | ----------- |
| `epoch`, `since`, `firstTrackedId` | Escopo do histórico registrado; nenhuma garantia é inferida para dados anteriores |
| `producedThrough` | Maior sequência local gerada neste buffer |
| `releasedThrough` | Sequência contígua que não está mais pendente; pode incluir descartes ou despejos |
| `committedThrough` | Recibos duráveis e contíguos de payload a partir de `firstTrackedId`; para em uma entrada pendente, não verificada ou perdida |
| `committedRows` | Entradas confirmadas por um commit inicial no banco de dados ou por reconciliação posterior vinculada ao payload |
| `discardedRows` | Entradas rejeitadas permanentemente e liberadas após o registro da recusa |
| `unverifiedRows` | Entradas liberadas sem prova durável de payload |
| `evictedRows` | Entradas não entregues removidas pelos limites do buffer local |
| `lastCommittedAt`, `lastLossAt` | Timestamps persistidos para commits confirmados e perdas conhecidas |
| `reconciliation` | Valores posteriores `verifiedRows`, `restoredRows`, `lastReconciledAt` e escopo da prova (`master` ou `source`) |

Uma contagem de `unverifiedRows` igual a zero cobre esta época registrada a partir de `firstTrackedId`. Linhas mais antigas no buffer podem ter `syncOutcome = NULL` porque seu receptor é anterior à contabilização de recibos. Essa ausência não estabelece persistência nem perda; elas estão fora dessa fronteira de reconciliação e não são certificadas silenciosamente.

Esses campos de sequência são strings, preservando a precisão inteira. A fronteira antes da primeira entrada rastreada indica que ainda não há confirmação de recebimento contíguo. As contagens referem-se à época de rastreamento informada. As perdas permanecem visíveis mesmo quando a fila fica vazia; uma reinicialização ou passagem de retenção não deve apagá-las.

O master persiste o resultado de cada recibo na mesma transação que seus dados. Uma resposta perdida e um lote repetido mantêm esse resultado: um descarte anterior nunca se torna uma duplicata confirmada. Se o registro de um descarte falhar, a origem mantém essa entrada pendente. A partir da migração `015_persistent_metrics`, as métricas são gravadas por meio do adaptador PostgreSQL do Titan nessa mesma transação. Recibos bem-sucedidos, portanto, comprovam que tanto o payload quanto sua entrada no ledger foram confirmados. O timestamp original da medição e o nó de origem autenticado são preservados.

Em daemons slave atualizados, o adaptador SQLite do Titan grava o histórico de gráficos e a outbox de replicação em uma única transação. Uma falha na gravação da outbox desfaz ambas as operações; novas tentativas com os mesmos IDs de amostra não enfileiram duplicatas. Isso substitui a marca d'água de polling que podia pular amostras atrasadas. A retenção de gráficos nunca remove entradas não entregues da outbox.

Os valores históricos de `unverifiedRows` não são promovidos automaticamente por uma atualização. Um destino mais antigo em memória pode ter recebido valores sem persistir suas amostras originais. Nós mais antigos podem receber novos recibos duráveis imediatamente, mas precisam de sua própria atualização de backend para obter a outbox local atômica. Os limites de buffer e os contadores de perda conhecida continuam válidos; veja [diagnósticos de persistência de métricas](./observability.md#metric-persistence-and-confirmation).

### Reconciliar recibos históricos de métricas {#reconcile-historical-metric-receipts}

Use `omnitron --json node reconcile <node>` para inspecionar entradas de métricas retidas e liberadas. Adicione `--restore` quando o objetivo for reparar o histórico identificado. As páginas são limitadas por entradas e bytes, fixam a época/fronteira da origem e retornam um cursor keyset. A coleta e a replicação normais continuam de forma independente.

Uma amostra corresponde apenas quando seu nome de métrica, aplicação, nó de origem, rótulos, timestamp original e valor coincidem. Gráficos reamostrados não são amostras exatas da origem. Reutilizar uma identidade com conteúdo diferente faz a transação falhar. O histórico ausente é restaurado usando a mesma identidade de amostra estável e o mesmo adaptador PostgreSQL do Titan usados na ingestão normal. Restaurar um ponto antigo não substitui o valor mais recente do gauge.

O diário `sync_reconciliations` do master registra uma nova prova `present` ou `restored`, o hash do payload, a identidade da amostra, a época de origem, o resultado original do ledger, o ID do recibo e o horário de verificação. As amostras restauradas, as provas e os contadores de resumo são confirmados juntos. A declaração original `sync_ingested` é preservada: um reparo hoje não comprova que o receptor legado confirmou os dados em sua entrega original.

Na origem, a prova deve corresponder ao payload imutável ainda retido e à época. Seu diário, o decremento de `unverifiedRows` e o incremento de `committedRows` são confirmados em uma única transação SQLite WAL/FULL. A confirmação reserva o escritor do SQLite antes de ler o snapshot da origem, de modo que a ingestão simultânea ao vivo não possa invalidar uma promoção adiada de leitura para gravação. Os valores originais de `syncOutcome` e `syncedAt` permanecem inalterados. Páginas repetidas e respostas perdidas não podem contar nem restaurar uma entrada duas vezes. Tente novamente com o mesmo cursor após uma falha; não é necessário redefinir a fila nem restaurar o banco de dados. Outras categorias, payloads podados, entradas rejeitadas, conteúdo conflitante e outra época não podem ser certificados por esse caminho de recuperação de métricas.

O diário opcional tem seu próprio histórico `sync_reconciliation_migrations` com checksum, usando o executor de migrações público do Omnitron por meio do Titan/Kysera. Ele adiciona duas tabelas e mantém o registro principal inalterado. Um worker revisado e compilado com o mesmo código pode reconciliar um nó mais antigo junto ao seu daemon em execução, sem alterar a propriedade da aplicação ou as unidades de serviço. Fixe e verifique o worker, use as dependências nativas existentes do nó e teste reabrir seu banco de dados com o runtime mais antigo primeiro. A CLI normal usa RPC e nunca instala um worker implicitamente.

A restauração respeita `monitoring.metrics.historyMaxAge`; dados já confirmados e ausentes após a retenção não são ressuscitados silenciosamente. Uma prova registra um commit passado, não retenção indefinida de payload nem disponibilidade de réplica ou backup. Os diários de prova retêm hashes e identidades independentemente da retenção de gráficos e filas, sem payloads completos. Enquanto permanecer qualquer lacuna histórica não resolvida ou perda registrada, a fronteira contígua é conservadora e pode permanecer em seu limite anterior. Ela avança além dessa incerteza apenas quando todas as lacunas são resolvidas e não resta nenhuma perda conhecida. A CLI e a Console distinguem contagens verificadas/restauradas de histórico não resolvido; um diário de provas ilegível permanece um erro explícito de diagnóstico.

### Histórico anterior aos recibos de entrega {#history-before-delivery-receipts}

Dados anteriores a `firstTrackedId` não possuem prova original de entrega durável. O comando comum `node reconcile` permanece deliberadamente dentro da fronteira rastreada. Uma auditoria separada do histórico retido pode estabelecer o que existe atualmente sem reescrever as declarações originais nem recuar essa fronteira.

Use esta ordem ao recuperar o histórico legado:

1. Preserve snapshots consistentes do SQLite em seus nós de origem antes que a retenção de filas remova mais evidências. Faça o inventário de snapshots mais antigos e backups do PostgreSQL; exclua bancos de dados de validação e registros sintéticos de testes de fumaça (smoke tests).
2. Verifique identidades de origem sobrepostas em relação ao seu conteúdo completo. Una snapshots repetidos pela sequência original do buffer ou pelo UUID do log. Registre hashes dos arquivos de origem, limites exatos de tempo, contagens de linhas e quaisquer intervalos de sequência ausentes.
3. Inspecione páginas delimitadas em comparação com o destino. Uma métrica deve corresponder ao seu nome, valor, timestamp e rótulos normalizados originais. Um gauge reamostrado não é uma medição original. Logs antigos do SQLite retinham milissegundos em vez de sua sequência transmitida em microssegundos: compare na precisão retida, incluindo todos os campos estruturados e o número de registros iguais.
4. Restaure apenas registros elegíveis ausentes. `reconcileHistoryPage` usa o adaptador de transação PostgreSQL do Titan; payloads, provas de página e contadores de progresso são confirmados em conjunto com configurações duráveis do PostgreSQL. Mantenha o transporte autenticado, o runtime nativo e os orçamentos de memória/página explícitos no worker de manutenção revisado. O daemon nunca instala nem executa um implicitamente.
5. Repita uma comparação de conteúdo somente leitura após a recuperação. Preserve os snapshots e o relatório de auditoria, incluindo qualquer intervalo não resolvido ou limitação de precisão.

Arquivos brutos podem fornecer eventos adicionais ausentes nos snapshots do banco de dados. Preserve os arquivos originais em seu host, incluindo um intervalo fixo de bytes para arquivos ativos. Importe apenas registros com um timestamp absoluto confiável e identidade de evento inequívoca. Verifique tanto o conteúdo estruturado completo quanto o horário e a mensagem do evento existente antes de inserir: uma incompatibilidade de metadados é um caso explícito não resolvido, não permissão para adicionar uma duplicata ou sobrescrever a linha antiga. Mantenha arquivadas as linhas sem data e os registros multilinhas incompletos; uma contagem de linhas físicas não equivale à contagem de eventos perdidos.

Uma colisão de horário/mensagem só pode ser resolvida com evidências adicionais de identidade. Por exemplo, dois registros adjacentes de ciclo de vida podem citar valores diferentes de `workerId` no mesmo milissegundo. Compare as linhas originais, seus hashes e todos os campos armazenados antes de tratá-los como dois eventos. Um valor de metadados diferente por si só não estabelece se o evento está ausente ou se o mesmo evento foi transformado.

Registre uma recuperação revisada como um novo `HistoryManifest` com `resolvesGap`: `sourceId`, `gapIndex`, `gapDigest` (de `historyGapDigest`), `evidenceDigest` e uma `explanation` concisa. A referência deve corresponder a uma origem já verificada no mesmo nó e categoria, com uma contagem positiva conhecida de lacunas igual à contagem esperada da nova origem. O manifesto original e as provas de página permanecem inalterados. Contagens desconhecidas, impressões digitais alteradas, recuperações concorrentes e registros expirados não podem fechar uma lacuna. Apenas a transação final com todas as linhas esperadas e a cadeia de hashes correta expõe a prova de recuperação separada. Essas são operações de manutenção revisadas, não um novo RPC que aceita sinalizadores arbitrários de resolução.

`sync_history_sources` armazena manifestos imutáveis e progresso; `sync_history_pages` armazena hashes de páginas ordenados e resultados de commit. Seu histórico separado de migrações com checksum usa o executor Omnitron/Titan/Kysera. As páginas formam uma cadeia de hashes cujo resumo final e contagem total de linhas devem corresponder ao manifesto de origem. Uma resposta perdida pode reproduzir a mesma página; dados alterados, uma cadeia quebrada ou uma identidade conflitante fazem a transação falhar. Uma importação parcial permanece explicitamente parcial. A ingestão normal, os gauges em tempo real, os contadores de origem e a propriedade das aplicações não são afetados.

Inspecione a cobertura com `omnitron node check <node>` ou expanda **Histórico anterior aos recibos · cobertura e lacunas** nos diagnósticos de nó do Console. Ambos leem o mesmo DTO `history`: limites de tempo de origem, linhas verificadas/esperadas, contagens presentes/restauradas, horário de verificação, precisão de timestamp retida e lacunas explícitas. Uma lacuna recuperada exibe sua explicação, horário de verificação e ID de origem separado em `resolved`; lacunas não resolvidas permanecem visíveis. Um intervalo de origem verificado não certifica o histórico anterior. Um número desconhecido de linhas ausentes permanece desconhecido; uma fila vazia não pode transformá-lo em zero.

Respeite a política de retenção configurada durante o reparo. A recuperação de métricas recusa pontos além de seu horizonte de histórico. Logs ausentes fora do horizonte de logs selecionado são contabilizados como `expiredRows` e permanecem nos arquivos de origem preservados; eles não são reinseridos apenas para serem removidos novamente. Provas de commit descrevem uma auditoria em um momento específico, não a retenção permanente de cada payload. Backups de banco de dados podem comprovar de forma independente os UUIDs de log existentes e seu conteúdo completo sem criar uma segunda cópia na tabela ativa.

### Pacotes nativos reproduzíveis de nó {#reproducible-native-node-bundles}

Prepare as atualizações nativas do daemon ao lado da versão em execução. Um pacote que inclui `package-lock.json` é instalado com `npm ci --omit=dev`; o instalador recusa qualquer alteração nesse lock antes de publicar o diretório candidato. Pacotes mais antigos sem um lock mantêm seu caminho de instalação, mas suas versões de dependências transitivas não ficam congeladas. Inclua e valide um lock ao preparar uma implantação repetível na frota.

A instalação e a ativação são separadas. A instalação verifica o hash do arquivo compactado, instala em um diretório irmão novo, executa sua CLI e registra a árvore de dependências resultante. Reutilizar essa versão verifica seu recibo de instalação completo. Isso não repara um release em execução no local. Dependências nativas devem ser compiladas e testadas para o sistema operacional, a arquitetura e o runtime Node de destino; um runtime congelado para macOS não é um pacote Linux.

Um daemon que ainda detém processos de aplicação precisa de uma reinicialização controlada para uma atualização completa do nó. Capture primeiro o inventário exato de aplicações em execução e paradas, a política de inicialização do projeto, a versão atual do framework, a unidade de serviço, o estado privado e a fila de replicação. Cada aplicação deve declarar se suas dependências são independentes ou fornecer um contrato reversível de vinculação de framework. Verifique tanto a vinculação candidata quanto a restauração da vinculação anterior em cópias isoladas antes da manutenção. Preserve os releases, as credenciais e os dados da aplicação durante o rollback; nunca restaure um banco de dados de replicação antigo sobre entradas coletadas após o backup.

Antes da ativação, o Omnitron lê as declarações de bootstrap em disco das aplicações anteriormente online com o leitor isolado do candidato, o executável Node de serviço, os argumentos de preload, o diretório de trabalho e o ambiente privado. Uma leitura malsucedida recusa a transição antes que qualquer processo seja interrompido ou que qualquer dependência seja revinculada; CLI e Console recebem a mesma falha de atualização. O ambiente permanece no nó e não é gravado no inventário nem nos recibos de recuperação. Caminhos de bootstrap idênticos são verificados uma única vez, aplicações offline não são importadas e aplicações clássicas permanecem cobertas por seus contratos de vinculação e integridade. A leitura tem um prazo total de dois minutos. Isso valida o carregador em relação às vinculações atuais da aplicação; não substitui o teste das vinculações candidatas em cópias isoladas.

A leitura de uma declaração não importa todos os módulos de worker. Antes de alternar o runtime isolado ou fixado de uma aplicação, verifique seu grafo físico completo de dependências npm, bem como os hashes dos pacotes e os addons nativos. Uma dependência declarada como `process`, `buffer` ou `events` é um pacote npm, mesmo que o Node tenha um módulo nativo (builtin) com o mesmo nome; um manifesto que substitui o módulo nativo pode passar em uma verificação de hash e falhar em uma importação como `process/`. Mantenha o verificador e o snapshot de dependências de cada registro junto com seus artefatos e rejeite snapshots incompletos antes de parar as aplicações.

Atualize um nó por vez. Verifique a integridade, a autenticação RPC e o progresso de replicação de todas as aplicações que estavam em execução antes de passar para o próximo nó. Apenas um daemon em execução não satisfaz essa verificação. O [fluxo de trabalho de transferência de backend](./backend-handoff.md) só fica disponível após uma transição de proprietário residente preparada separadamente; uma atualização normal de pacote não altera silenciosamente a propriedade do processo nem a conta do sistema.

### Atualizações contínuas e substituição de banco de dados {#rolling-upgrades-and-database-replacement}

Atualize o master e os nós de forma independente. Novos masters anexam um recibo versionado com `committedIds` e `discardedIds`; nós antigos ignoram o campo extra. Nós novos ainda aceitam confirmações antigas, registrando-as como não verificadas. Um worker que apenas envia (push) para um receptor personalizado precisa oferecer suporte a pull autenticado antes de atualizar seu controlador. Verifique se há um status de malha recente e um novo recibo antes de avançar a implantação.

Os IDs pendentes existentes permanecem inalterados durante a migração do SQLite. Entradas recém-anexadas usam uma época de buffer aleatória persistente e uma sequência na transmissão. Um novo banco de dados local não pode, portanto, colidir com os IDs do banco de dados anterior no livro-razão do master. Um recibo de outra época é recusado. Restaurar um snapshot de banco de dados não equivale a criar um novo banco de dados: restaure todo o seu estado em conjunto e coordene o replay com o master. Não copie tabelas nem redefina sequências manualmente.

As evidências do SQLite usam o executor público de migrações do Omnitron, apoiado por Titan e Kysera. As alterações de esquema e o histórico de migrações são confirmados juntos. A migração é aditiva e não possui rollback automático destrutivo. Masters mais antigos podem confirmar novos lotes de nós, mas seus recibos permanecem não verificados. Depois que um nó começa a emitir IDs qualificados por época, fazer o downgrade de seu binário exige um plano explícito de compatibilidade: um produtor mais antigo voltaria a usar IDs numéricos e poderia reenviar uma entrada pendente sob uma chave diferente do livro-razão. As verificações de compatibilidade de backend cobrem os registros de migração tanto do master quanto do nó local. A migração do master `014_replication_receipts` marca resultados históricos como não verificados porque descartes anteriores não podem ser inferidos de forma confiável. O livro-razão de desduplicação tem uma janela de retenção; ele não é um arquivo morto ilimitado de entrega exatamente uma vez (exactly-once).

## Entregar uma atualização do sistema Linux {#linux-system-delivery}

Um host Linux registrado pode receber um operador qualificado e um plano de host
enquanto seus serviços atuais continuam em execução. Trate a entrega e a ativação
como aprovações separadas. Use uma conta de administrador e mantenha os IDs de
inbox originais, os digests de manifesto e as revisões de cada host.

| Etapa | Comando | Evidência a reter |
| --- | --- | --- |
| Identificar o host | `omnitron fleet rollout delivery-recipient <node>` | Registro administrativo fixado. Isso lê o registro do controlador sem contatar o nó. |
| Admitir o arquivo do receptor | `omnitron fleet rollout import-receiver-catalog <directory>` | Revisão de catálogo local do arquivo original e prova independente de qualificação. |
| Vincular o receptor | `omnitron fleet rollout import-receiver <binding>` | ID de inbox local e manifesto para o destinatário selecionado. |
| Instalar o receptor | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` retorna um digest. `install` e `inspect` exigem esse digest e o manifesto original. A instalação deixa a seleção de runtime inalterada. |
| Importar um operador ou plano | `omnitron fleet rollout delivery-import <binding>` | Uma inbox local e um manifesto separados para cada entrega. |
| Entregar as entradas | `omnitron fleet rollout delivery <operation> <inboxId>` | Mantenha o digest do destinatário obtido em `review`. Use-o para `operator` ou `plan` e para `inbox-status` ou `inspect` posteriores. |
| Revisar a troca | `omnitron fleet rollout system-transition prepare <inboxId>` | Use a inbox do **plano**, seu manifesto, a revisão do destinatário e a revisão de seleção nativa. Verifique as stacks retornadas e as contagens de aplicações e contêineres antes de aprovar. |

Estes são nomes de comandos. Use o `--help` da CLI fixada para verificar as entradas obrigatórias.
Apenas o `apply` da transição pode solicitar a troca revisada. Tanto `apply`
quanto `recover` exigem o digest de preparação original em `--review`, além
do digest do destinatário em `--recipient-review`.

**Se uma resposta for perdida**, mantenha a mesma inbox. Para uma instalação de receptor, use
`receiver inspect`. Para entrega passiva, compare `delivery inbox-status`
com `delivery inspect`. Para uma transição, verifique os recibos originais da instância e
do operador antes de considerar a recuperação. Enviar outra solicitação de apply
pode interromper uma troca que já está em andamento.

### Onde o host assume o controle {#linux-host-operations}

No destinatário, `omnitron service system-delivery` verifica o endpoint
inscrito, a conta e a instância física antes de receber arquivos.
`omnitron service system-transition` supervisiona uma transição revisada de par
systemd. A reconciliação do lado do host pode inspecionar uma operação interrompida.
A inicialização avançada após substituição externa exige um digest `review-forward`
separado. `omnitron service system-transition-worker` é um worker oculto
iniciado pela infraestrutura de transição. Não o invoque manualmente.

Consulte o [guia de atualização de host da 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)
para obter entradas de qualificação, condições de admissão e procedimentos de recuperação.

## Padrões multirregião {#multi-region-patterns}

Use um ID de cluster e um banco de dados de autoridade distintos para cada região independente. Um
único plano de controle entre regiões exige que cada participante alcance o mesmo
primário gravável dentro do seu orçamento de lease. Nós administrados de forma independente podem
usar o inventário e a replicação de fleet sem se inscrever em um cluster.

## Perda de conectividade e failover de banco de dados {#connectivity-loss-and-database-failover}

Um controlador particionado perde sua autoridade utilizável quando a renovação falha ou o
prazo local expira. Um worker que não consegue ler o primário autoritativo
recusa um novo efeito de parada. Uma réplica em espera legível não pode autorizar uma parada.
Após uma recuperação de banco de dados, compare o histórico de leases restaurado com as épocas
aceitas pelos destinatários. Uma época anterior ou uma encarnação conflitante na mesma
época exige reconciliação. Mantenha os proprietários de aplicações existentes e inspecione
os recibos do nó antes de tentar novamente uma operação parcial.

## Operações {#operations}

| Objetivo | Comando |
| ---- | ------- |
| Verificar estado do cluster | `omnitron cluster status` |
| Liberar liderança atual (administrador) | `omnitron cluster step-down` |
| Registrar um nó | `omnitron node add --name N --host H ...` |
| Verificar todos os nós | `omnitron node check` |
| Drenar um nó | `omnitron --json` e depois `OmnitronFleet.drainNode` (ainda sem atalho de CLI) |
| Conectividade por nó | `omnitron node check <id>` |
| Simulação de entrega de alerta | `omnitron node alert-drill <node> [--reconnect]` |
| Reconciliar métricas de worker | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Status do fleet | `omnitron fleet status` |
| Integridade do fleet | `omnitron fleet health` |
| Métricas do fleet | `omnitron fleet metrics` |

## Antipadrões {#anti-patterns}

- **Tratar um líder observado como autorização para um efeito posterior.** Exija
  uma época atual na transação do banco de dados ou no destinatário remoto.
- **Bancos de dados independentes para controladores em um único namespace de coordenação.** Todos
  os contendores devem usar uma única autoridade gravável cuja recuperação preserve as épocas.
- **Misturar votação legada entre pares com leases do PostgreSQL.** Faça a transição de todos os
  participantes habilitados por meio de um plano revisado antes de admitir trabalho coordenado.
- **Excluir linhas de lease expiradas.** Isso redefine as épocas de fencing; libere a propriedade
  sem excluir seu histórico.
- **Esperas ilimitadas de pool ou bloqueio.** Configure prazos finitos de aquisição no pool;
  as operações de lease já limitam instruções SQL e esperas de bloqueio.
- **Tratar o `OmnitronSync` como RPC de baixa latência.** Trata-se de replicação
  em lote com uma cadência nominal de pull no mestre de 15 s. Para coordenação
  entre daemons em tempo real, use RPC direto para o serviço
  relevante.
- **Editar `data/daemon-state.db` de um escravo esperando que isso se propague.**
  Escravos ficam a jusante da configuração do mestre. As edições são sobrescritas na
  próxima sincronização.

## Veja também {#see-also}

- [Arquitetura](./architecture.md#cluster-subsystem) — onde o
  cluster se encaixa
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [Referência de serviços](./services-reference.md) — `OmnitronFleet`,
  `OmnitronSync`, `OmnitronNodes`, `OmnitronCluster`
- [Daemon](./daemon.md#daemon-configuration) — campos de configuração do cluster
