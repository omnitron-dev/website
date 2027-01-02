---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e sinais de saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir logs, métricas, traces e sinais de saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A configuração base não exige uma implantação separada de Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
ajuste alterar e qual armazenamento inspecionar quando algo der
errado.

Verificado em relação a `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ----- | ----------- | ------------- | --------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Diários privados de entrega em SQLite; arquivos por aplicação; tabela `logs` no PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL nos controllers, histórico SQLite e outbox nos workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (sondas de app/infra) + monitor de saúde de `OmnitronNodes` (frota) | janela deslizante no state-store / histórico do nó | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logs {#logs}

### Captura, persistência e replay {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

O Titan PM instala a captura de saída antes da prontidão, inclusive para workers substituídos por um pool. Um único leitor UTF-8 processa cada pipe desde o spawn até o EOF. Uma inicialização que falha não exige a existência de um `WorkerHandle` para que a saída chegue ao armazenamento. Stdout e stderr de instâncias de processo diferentes são montados separadamente. O mesmo registro canônico alimenta os arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite` sob o diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição de processos. Nenhuma remoção do mais antigo primeiro (oldest-first) é aplicada a logs não confirmados. A recuperação verifica a inicialização (boot) do host e a identidade de início do processo gravador, não apenas seu PID. Ela revisita periodicamente registros inacabados, para que um backend anterior que seja encerrado após a transferência (handoff) não os deixe retidos até outra reinicialização. Se não for possível verificar o tempo de vida do gravador original, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um gravador ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de boot e um timestamp de criação capturado explicitamente em UTC. Timestamps legados não retinham seu fuso horário: uma alteração na renderização ou uma identidade mista legado/UTC não prova que o gravador foi encerrado. Seus bytes inacabados permanecem pendentes até que o encerramento nativo ou uma mudança verificada de boot do host seja observada. Se a captura não conseguir gravar seu diário, o pipe é pausado e o mesmo quadro (frame) é tentado novamente. Monitore a disponibilidade de armazenamento: o backpressure pode eventualmente bloquear uma aplicação que continue gravando em um pipe cheio.

Uma resposta do banco é reconhecida somente após a efetivação da transação envolvente. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` registrada (logged). O SQLite persistente exige WAL com `FULL`/`EXTRA`, ou um rollback journal em disco com `EXTRA`. As linhas locais e o outbox de replicação de um slave compartilham uma única transação. Novas tentativas preservam os IDs originais; conteúdo conflitante sob um ID existente é retido e relatado, nunca sobrescrito.

Falhas de banco de dados e de outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas subjacentes de conexão de um `AggregateError` com mensagem vazia. Formatos comuns de credenciais são mascarados. Uma falha de confirmação rejeita o dreno atual e mantém os mesmos registros para uma nova tentativa posterior; ela não entra em loop imediatamente durante o reconhecimento do proprietário ou o encerramento. O status de ingestão da CLI e o Console usam a mesma leitura e exibem separadamente as falhas de ingestão, do diário local e do diário do proprietário. Um erro vazio relatado por um backend mais antigo ainda é tratado como falha, com um aviso explícito de que seus detalhes estão indisponíveis.

A projeção em arquivo tem seu próprio reconhecimento. Antes de acrescentar dados ao final (append), o diário registra a identidade do arquivo e o deslocamento (offset) original. Após uma falha, bytes completos correspondentes são aceitos uma única vez; uma gravação parcial comprovada é reaplicada a partir desse deslocamento. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compressão são serializadas com as adições ao final. A retenção de arquivos pode remover arquivos históricos já reconhecidos de acordo com `maxSize`/`maxFiles`; ela não descarta registros de entrega pendentes.

### Tempo e mensagens multilinha {#time-and-multiline-messages}

- Uma mensagem estruturada mantém o timestamp fornecido. O PostgreSQL armazena microssegundos; o timestamp original também é preservado nos metadados de captura. A ordenação nunca fabrica frações de segundo. A sequência de captura e os IDs estáveis são separados do horário do evento.
- Mensagens não estruturadas carregam o instante da primeira leitura do pipe feita pelo processo pai. Esse é o tempo de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o tempo como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e saídas stderr contíguas não estruturadas são agrupadas por processo/stream até o próximo limite estruturado ou 100 ms de inatividade. Saídas arbitrárias em texto simples não possuem um protocolo universal de delimitação de mensagens; use JSON estruturado delimitado por nova linha para limites exatos definidos pela aplicação.
- Um registro multilinha pendente é gravado no diário antes de ser considerado aceito. Um proprietário interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos encadeados; registros multilinha acima do limite mantêm uma referência de continuação. Os limites de fragmento são metadados explícitos, não texto descartado.
- Cabeçalhos formatados que exibem apenas a hora do dia exigem uma inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa timestamps retroativamente para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações standalone gravam em `logs/{app}/app.log`; aplicações de projeto gravam em `projects/{project}/{stack}/logs/{app}/app.log`. Registros de erro e fatais também vão para `error.log`. Arquivos JSON incluem metadados de captura `_omnitron`. O daemon grava em `logs/omnitron.log`. Os padrões permanecem `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; substituições por aplicação usam `observability.logging`.

Proteções nativas de entrada cobrem importações e inicialização antes de o Titan estar disponível. Elas relatam de forma síncrona uma falha estruturada com horário UTC, ID, componente e stack em stderr, e preservam um arquivo de origem privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos por meio de seu diário durável com um checkpoint atômico de importação. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos de origem como evidência; uma falha de armazenamento ainda pode deixar stderr como o destino final disponível.

A cauda (tail) em memória é uma visualização de conveniência limitada. O histórico do banco de dados, a entrega pendente durável e os arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo cheia não é evidência de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um limite padrão de cinco segundos,
configurável por meio de `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro em
andamento é concluído antes do fechamento do diário; o próximo registro é adiado quando o
limite expira. Isso limita o esvaziamento da fila pendente, não uma chamada de E/S travada
do sistema operacional. Registros adiados e intenções de append permanecem no SQLite e são
reaplicados após a próxima inicialização com os mesmos IDs e deslocamentos. Chamadores
concorrentes de descarte aguardam a mesma conclusão. Isso evita que uma grande fila de arquivos
derivados retenha indefinidamente o recibo de encerramento do proprietário; isso não descarta
nem reconhece registros não gravados. Uma chamada explícita a `flush()` fora do encerramento ainda aguarda a projeção em arquivo.

### Journals do owner e do supervisor {#owner-and-supervisor-journals}

O execution owner residente controla os pools de workers mesmo quando o backend é substituído.
Seu stdout estruturado inclui os motivos de substituição de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e os encerramentos de processo. Reter
apenas o stderr perde esses eventos, incluindo erros emitidos pelo logger JSON.

Os jobs do launchd gerados retêm tanto stdout quanto stderr. No modo residente, o
owner grava em `$OMNITRON_HOME/execution/owner-service.log` e o guardian do backend
em `$OMNITRON_HOME/execution/supervisor.log` (no diretório de execução configurado,
quando sobrescrito). A renderização programática de units pode definir um
`stdoutLog` separado; caso contrário, ambos os fluxos compartilham `stderrLog`. Caminhos
descartados, relativos ou com caracteres de controle são recusados. As units do systemd
geradas encaminham explicitamente ambos os fluxos para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses journals nativos do supervisor são separados do arquivo de logs da aplicação
e de sua política de retenção. Aplique a eles a retenção de journal do host ou a rotação
de arquivos. Editar uma unit instalada não reconecta os descritores de arquivo de um
processo em execução. Revise as definições antiga e nova, preserve o runtime original
e a configuração privada, e agende uma reinicialização controlada do owner; isso reinicia
as aplicações do owner. Uma transição apenas do backend mantém o registro de logs do owner
inalterado. Registros já descartados por uma unit mais antiga não podem ser reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (nota: o filtro de texto completo é `search`, não `grep`; faça paginação com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão 100) em ordem cronológica — consulte periodicamente para acompanhamento quase em tempo real |
| `getLogStats()` | Contagens exatas armazenadas e intervalo do arquivo; uma consulta analítica, não uma verificação periódica de integridade |
| `getIngestionStats()` | Capacidade de captura, registros/bytes pendentes duráveis, erros do owner, última confirmação de commit no banco e última falha de gravação; barata para consulta periódica |

`streamLogs` é uma chamada de "entradas recentes" adequada para polling, em vez de
uma assinatura push. `since` inclui o limite do próprio timestamp; remova duplicatas
pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para
inspecionar janelas históricas completas ou picos maiores que o tail ao vivo.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Interpretando diagnósticos {#interpreting-diagnostics}

A seção **Logs** do Console e `omnitron logs --status` usam a mesma leitura de `OmnitronLogs.getIngestionStats()`. Para verificação remota de inicialização, a RPC `OmnitronLogs.readLocalLaunchLogs(...)`, exclusiva para `service_role`, pagina as linhas de `logs` locais ao destinatário no banco (`nodeId IS NULL`), delimitadas aos handles confirmados da aplicação e a uma janela de tempo de inicialização (ela não lê arquivos locais brutos de stdout/stderr). O status descreve o backend conectado; selecionar um nó remoto na tabela de logs não transforma um contador local de ingestão em evidência remota. Inspecione os diagnósticos de replicação do nó para analisar o caminho de entrega remota.

`lastCommitAt` indica um commit bem-sucedido no banco de dados, não o timestamp do evento mais recente. `journal.pending` inclui registros aguardando entrega e `journal.assembling` identifica mensagens que ainda estão sendo remontadas. `ownerPending` é a fila pendente observada no owner. `lastError`, `ownerError` e os erros do journal explicam a falha; um zero vindo de um backend indisponível ou mais antigo nunca substitui evidência. Os contadores descrevem o ciclo de vida deste coletor, não uma prova de que dados históricos nunca foram perdidos.

`capture: legacy-owner` significa explicitamente que o owner em execução não possui o protocolo durável. Uma atualização apenas do backend não consegue corrigir o truncamento antigo, a fila volátil de eventos nem os timestamps de pipe ausentes. Atualizar o owner exige uma reinicialização aprovada da aplicação. Não use um backend legado com um owner novo como rollback silencioso: restaure um par owner/backend compatível, preservando todos os journals.

Antes de substituir um owner legado, salve o par exato de releases do owner e do backend,
a configuração de supervisão, o inventário de aplicações, a configuração de reinicialização
e backups online do SQLite. Prepare o candidato e o rollback com o mesmo fechamento de
dependências. Antes de parar as aplicações, leia suas declarações de bootstrap em
processos isolados usando o candidato, o executável Node real do host e seus argumentos
de preload, e o diretório de trabalho do daemon. Apenas uma verificação de importação
de pacotes não exercita o carregamento em processos filhos. Os preloads do framework
precisam ser resolvidos a partir do runtime instalado mesmo quando o daemon muda seu
diretório de trabalho; preserve o diretório visto pelas definições de aplicação.
Drene as aplicações de forma graciosa, pare ambos os supervisores, substitua o owner e o
backend como um único par revisado e, em seguida, restaure o inventário salvo e o estado
de monitoramento (watch). Uma reinicialização do owner não consegue transferir pipes e worker
threads existentes; ela exige uma janela controlada de manutenção da aplicação mesmo quando
transições comuns do backend ocorrem sem interrupção.

Aceite a transição somente depois que a CLI e o Console informarem captura durável,
o banco registrar confirmação de gravação (commit), não houver erros no owner nem no
journal e os registros pendentes forem confirmados. Verifique a integridade da aplicação,
o progresso de RPC/replicação e as identidades imutáveis de experimentos em verificações
separadas. Apenas um processo em execução não é suficiente. O rollback restaura o par
de releases e a configuração de supervisão salvos, mantendo todos os dados atuais e
os journals de entrega; não restaure um snapshot antigo do banco sobre gravações mais
recentes. Registros históricos sem evidência original de captura mantêm essa limitação
após a atualização; seus timestamps originais não podem ser reconstruídos apenas
rotulando-os novamente.


As linhas compactas de log exibem o horário do evento; os metadados expandidos incluem o ID de captura, o processo, o fluxo, a sequência, o timestamp completo e a base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos epoch por compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações de processos por meio do Titan. As amostras dos workers entram no histórico local e na caixa de saída de replicação em uma única transação SQLite. O controlador busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e o Console leem os mesmos diagnósticos de armazenamento. Consulte o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon usa os adaptadores SQL do Titan: PostgreSQL em masters e
SQLite em daemons slave atualizados. As consultas de histórico do Console, os diagnósticos da CLI e o
indicador de integridade `metrics-storage` referem-se a esse mesmo armazenamento. Nenhuma segunda tabela
de métricas apenas de gravação é mantida.

- Uma chamada de coleta local enfileira uma medição. `flush()` confirma que o
  armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()` retorna um
  recibo persistente de gravação efetivada ou rejeita a operação.
- Um slave grava atomicamente cada métrica e sua entrada na caixa de saída de replicação. Sua
  fila pendente sobrevive à substituição do daemon e à reconexão do banco de dados.
- Um master grava atomicamente a métrica recebida e o resultado `sync_ingested`.
  Uma resposta ausente mantém a mesma entrada de origem pendente; o reenvio retorna o
  resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos de nó de origem sobrevivem ao transporte. Cada
  ciclo de sondagem executa um único coletor de processos (impedindo coletores concorrentes duplicados),
  e o registro Prometheus ativo expõe exatamente as amostras efetivadas pela
  replicação, em vez de valores temporários não confirmados; ele não é o banco de dados de histórico.
  Quando a retenção do PostgreSQL é adiada por gravações lentas, a limpeza atrasada sonda intervalos
  de inatividade locais de gravação/fila entre efetivações de réplica antes de tentar novamente.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo/detalhe exibidos na
página Metrics do Console. Tanto a CLI quanto o Console interpretam `MetricsStorageStatus`
por meio de `metricsStorageReading(status, now?)` de
`@omnitron-dev/omnitron/metrics-storage-reading`, retornando `{ severity, summary, detail }`.
Ela distingue armazenamento persistente, volátil e desconhecido,
amostras/bytes na fila, gravações concluídas, erros, falhas de retenção (incluindo
passagens adiadas de vacuum/WAL/orçamento de tempo do PostgreSQL), amostragem intencional de
arquivamento (`sampledOut` acrescenta `"<N> periodic readings kept live only by archive policy"` a `detail` sem emitir um aviso em `issues`) e
perdas conhecidas (`droppedSamples`). Os contadores de coleta/gravação descrevem a instância atual do MetricsService, incluindo
novas tentativas confirmadas. O histórico importado e as efetivações de replicação recebidas têm suas próprias
evidências; os contadores de recibos de replicação
mantêm sua época de rastreamento em disco. Uma chamada RPC bem-sucedida ou
uma fila vazia não substitui a confirmação do banco de dados.

#### Proteção de reserva em host virtual e cadência adaptativa de arquivamento {#virtual-host-reserve-protection}

Em um daemon master gerenciado com `storageRoots` virtuais configurados (consulte
[Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations)),
o contêiner de DI conecta `ControllerMetricsStorage` em vez do
`PostgresMetricsStorage` simples:

- **Proteção de reserva do host antes da gravação**: antes de abrir uma transação de gravação de métricas ou
  de recibo no PostgreSQL, o controlador verifica novamente as raízes de armazenamento `vm` e `backing`
  (exigindo digest de política inalterado e observações recentes `< 30_000 ms`),
  subtrai as reservas de armazenamento em lote pendentes (`reservedHostBytes`) e
  exige uma folga restante acima de **`1/16` da reserva de cada volume** em ambos os
  volumes. Se qualquer um dos volumes ficar abaixo desse limite ou se sua leitura estiver ausente
  ou expirada, a gravação é adiada sem abrir uma transação no PostgreSQL;
  os descarregamentos automáticos por limite recuam para o `flushInterval` agendado enquanto
  as varreduras de retenção (`cleanup`) continuam em execução. O estouro do buffer incrementa
  `droppedSamples`.
- **Cadência adaptativa de arquivamento com histerese**: inicia de forma conservadora no
  modo de pressão (cadência de arquivamento de `60_000 ms` para gauges repetidos de daemon, aplicação, estado e
  coleta do Prometheus), alterna para frequência total (`0 ms` para
  gauges de daemon/aplicação/estado, `5_000 ms` para gauges de coleta do Prometheus) assim que
  a folga mínima entre `vm` e `backing` atingir **`3×` a reserva** e
  retorna ao modo de pressão abaixo de **`2×` a reserva**.
- **Sinais sempre arquivados e atualização em tempo real**: mudanças de estado (`app_status`,
  `app_restarts`, `app_instances`, contadores de requisições/erros), reinicializações de uptime,
  amostras com IDs do chamador, `recordTyped` e `recordDurable` sempre ignoram a
  amostragem. Observações periódicas omitidas incrementam `sampledOut` (nunca
  `droppedSamples`), enquanto continuam atualizando o cache ativo em memória (limitado a
  `10_000` entradas e limpo em `evictApp`) para que `getLatest()` e `getSnapshot()`
  permaneçam atualizados mesmo com o buffer de gravação cheio.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` do Titan e seus
índices por meio do ciclo de vida de migrações baseado em Kysera já existente no Omnitron. Para um
backend residente, prepare/aplique a transição de esquema aditiva revisada antes da
transferência; mantenha seu runtime de reversão e recibo exatos. Não execute uma migração de reversão (down migration)
para reverter o backend. Atualizações de slave usam o inicializador local de esquema SQLite.
As aplicações não precisam de uma dependência direta do Kysera.

Recibos antigos não verificados são mantidos como evidência histórica. Uma atualização não pode
certificá-los. `omnitron --json node reconcile <node>` compara os payloads de métricas
mantidos com o banco de dados; `--restore` repara explicitamente as amostras ausentes e
registra novas comprovações de efetivação. As alegações originais permanecem inalteradas. O Console e a CLI exibem
verificações/restaurações posteriores separadamente; consulte [limites de reconciliação e recuperação](./cluster.md#reconcile-historical-metric-receipts).
Uma atualização de master melhora imediatamente a confirmação para novas entregas; o produtor de
sondagem de origem só passa para a caixa de saída atômica após a atualização de seu backend.

Os buffers comuns de coleta são limitados e voláteis antes da efetivação. O padrão
é de 50.000 amostras / 16 MiB; o estouro é reportado e nunca reconhecido como persistido.
O histórico de gráficos usa `monitoring.metrics.historyMaxAge` (padrão `7d`), passado para a
política de retenção do Titan. Por exemplo, `historyMaxAge: '24h'` mantém um dia. O
campo numérico legado `monitoring.metrics.retention` não controla o histórico SQL.
A limpeza do histórico de gráficos e a limpeza de entradas de replicação
entregues são operações separadas. Consulte o [contrato de métricas do Titan](../titan/modules/metrics.mdx)
para chamadas duráveis, configurações de banco de dados, orçamentos de consulta e adaptadores de armazenamento opcionais.

### Lado produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a
ponte interna do daemon que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC, eventos de
  supervisão de aplicações, resultados do reconciliador de infraestrutura) para o armazenamento na mesma
  cadência das métricas de aplicação.
- Gera séries `omnitron_*` no nível do daemon junto às séries por
  aplicação, publicando os gauges de coleta Prometheus por aplicação em uma única chamada
  `recordBatch()` com timestamp dentro de `refreshAppGauges()`, para que os gauges ativos permaneçam atualizados
  enquanto as gravações de arquivamento permanecem limitadas pela política de armazenamento.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um registro de aplicação em memória retém as amostras nesse processo. Configure um adaptador de armazenamento persistente quando a aplicação precisar de seu próprio histórico retido. O [guia de métricas do Titan](../titan/modules/metrics.mdx) aborda gravação, consulta e descarregamento de amostras.

O daemon coleta amostras dos processos que supervisiona. Um worker grava as amostras e as entradas de replicação em uma única transação SQLite. O controlador busca as entradas pela malha autenticada, grava as evidências de entrega e confirma o recebimento à origem. Use `omnitron --json metrics` e os diagnósticos de nó para inspecionar a persistência e a fila pendente de replicação. Origens mais antigas podem ter cobertura de evidências diferente.

### Lado de leitura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService`, protegida por funções (roles),
sobre o serviço de métricas do Titan. A aplicação web e a CLI usam os mesmos contratos.

Consulte a [documentação de titan-metrics](../titan/modules/metrics.mdx) para a
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e operações restritas de manutenção.

### Endpoint de coleta Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um pequeno
servidor HTTP autônomo *ao lado* da superfície RPC, para que um
Prometheus existente possa coletar diretamente do daemon:

- `GET /metrics` → exposição Prometheus em text/plain
  (`metrics.getPrometheusText()`, após atualizar os gauges por aplicação em um único
  lote). Com `ControllerMetricsStorage`, coletas concorrentes em `/metrics` mantêm
  a exposição ativa atualizada enquanto limitam a persistência de arquivamento dos gauges
  `omnitron_app_*` a no máximo uma vez a cada `5 s` com folga ampla ou `60 s` sob pressão
  em disco (registrando imediatamente transições de status, alterações na contagem de reinicializações e zeramentos de uptime). Essas séries do exportador também são excluídas de
  `acceptsSnapshotMetric`, para que a coleta em `/metrics` não possa fabricar nem atualizar o
  estado ativo do processo em `getLatest()` / `getSnapshot()`.
- `GET /healthz` (e `/health`) → `ok` para sondas de liveness.
- Qualquer outro caminho → 404; métodos diferentes de GET → 405.

O daemon do Omnitron vincula o `MetricsServer` a **`127.0.0.1`** em `httpPort + 3`
(≈ `9803`) sem expor os campos `host` ou `authToken` no `config.json` do daemon
— para coletar de um daemon remotamente, use um proxy reverso ou túnel SSH para
`127.0.0.1:<httpPort + 3>`. Ao instanciar `MetricsServer` programaticamente
(`MetricsServerOptions`), você pode definir `host` (por exemplo, `0.0.0.0`) junto com um
token bearer (`authToken`, comparado em tempo constante em `/metrics`, enquanto
`/healthz` permanece público; configurar um endereço que não seja loopback sem token registra um aviso enfático).

Portanto, a premissa básica de "sem necessidade de implantar um Prometheus separado" continua válida —
mas se você *de fato* executar o Prometheus, este é o endpoint para o qual deve apontá-lo,
em vez do caminho de leitura RPC.

### Métricas agregadas — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` retorna:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Esse é o snapshot canônico de "o que cada um está usando" — usado pelos
cartões de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mede os tamanhos das relações (`metrics_samples`, `logs`,
`sync_ingested`) e os tamanhos individuais e contagens de varredura dos índices de `metrics_samples` antes de
calcular `databaseBytes` para todo o banco de dados, para que um timeout em todo o banco de dados nunca descarte
as medições por tabela ou por índice.

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use a
aplicação web — `OmnitronMetrics` é um serviço hospedado no daemon, portanto
não está acessível por meio de `omnitron exec` (que direciona comandos para serviços
em execução dentro de uma aplicação gerenciada).

## Rastreamentos (traces) {#traces}

### Fluxo {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Envia um span |
| `ingestBatch({spans})` | Envia vários spans |
| `getTrace({traceId})` | Um trace (todos os seus spans) |
| `queryTraces(filter)` | Filtra por serviço / operação / duração / tags / tempo |
| `getServiceMap()` | Grafo de chamadas derivado `service_a → service_b` |

O armazenamento é **baseado em Postgres**, não um buffer circular em memória:
o `TraceCollectorService` armazena spans em buffer de gravação (descarregando para
`OmnitronDatabase` sempre que o buffer atinge 500 spans ou a cada
5 s), e `getTrace` / `queryTraces` / `getServiceMap` executam consultas
SQL nessa tabela.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Não há um comando dedicado `omnitron traces`. `OmnitronTraces` é um
serviço RPC hospedado no daemon, e `omnitron exec` só alcança
serviços *dentro de uma aplicação gerenciada* (ele roteia pelo nome da aplicação) — portanto, a
API de traces é consumida pela página `/traces` da aplicação web, e não
pela CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnóstico](./diagnostics.md) descreve a captura de falhas, o estado
de recuperação na CLI e no Console, e a entrega opcional por meio de notificações
do Titan. O indicador de tempo de execução relata falhas não resolvidas do daemon
de forma independente da integridade dos processos de aplicação e da infraestrutura.

### Gramática e validação de regras de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

A avaliação no daemon, os formulários de regras no Console e o `omnitron doctor`
compartilham um único módulo sem dependências, `@omnitron-dev/omnitron/alerts`,
para que regras que o avaliador não consegue analisar sejam rejeitadas antes da
criação, em vez de permanecerem silenciosamente verdes.

As cinco formas de expressão aceitas (`ALERT_EXPRESSION_FORMS`, resumidas em
`ALERT_EXPRESSION_HELP`) são:

| Forma da expressão | Tipo de regra (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Verificação do status do processo da aplicação |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Limite de CPU ou memória (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (ou `==`) | `'health'` | Verificação de integridade do contêiner de infraestrutura |
| `host.disk.free <op> <bytes>` | `'metric'` | Bytes disponíveis no sistema de arquivos do host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradação do armazenamento RAID / NVMe no Linux |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Passe `partial = true` para `readAlertRuleFields(input, true)` ao validar uma
atualização parcial (`OmnitronAlerts.updateRule`) para que os campos omitidos
permaneçam ausentes. `@omnitron-dev/omnitron/alerts` também exporta
`ALERT_QUERY_LIMIT`, o limite compartilhado usado pelas consultas de listagem de
alertas no daemon e no Console. Atualizações e exclusões de regras aceitam um
`expectedRevision` opcional (`AlertRuleTarget`) para proteção contra edições
concorrentes, enquanto `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizam recibos de leitura
privados.

### Resultados de linhas de auditoria — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

O comando `omnitron audit` e a visualização de Auditoria no Console compartilham
`@omnitron-dev/omnitron/audit-outcome` para classificar como uma ação auditada
terminou sem dependências do Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lê `details.outcome` (`'ok' | 'partial' | 'failed'`) ou recorre a
`'failed'` quando `action` termina com `.failed` (retornando `null` quando
nenhum dos dois está registrado). `outcomeReason` extrai `details.notUp` para
linhas `'partial'` e `details.error` / `details.message` para linhas `'failed'`,
junto com a chave de origem, para que os chamadores não a repitam nos campos de
detalhe restantes.

### Verificar a entrega de alertas de um nó {#alert-drill}

O controlador consegue exibir um incidente crítico proveniente de um worker
remoto? Um administrador pode enviar um incidente marcado como **TEST** pela malha
registrada. Isso grava um evento real no histórico de Alertas. Escolha um nó
remoto registrado e use seu ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observação | O que ela comprova |
| --- | --- |
| Um ticket e um ID de evento emitidos | O worker enfileirou o teste. A entrega ainda está pendente. |
| Evidência confirmada | O controlador verificou os recibos retidos para esse evento. |
| Uma entrada correspondente resolvida no histórico | O teste aparece nos Alertas recentes do controlador para esse nó, com os horários originais de disparo e resolução. |

A CLI verifica todos os três estágios. Se ocorrer tempo limite esgotado, guarde
o ticket retornado e qualquer evidência. Inspecione esse ticket com
`OmnitronNodes.inspectAlertDrill` antes de iniciar outro exercício de teste. Um
novo comando cria outro incidente. O resultado cobre o histórico de Alertas do
controlador. Verifique os canais de notificação externos separadamente.

Adicione `--reconnect` apenas em uma janela de manutenção com daemons ociosos.
Essa opção reconecta o link de gerenciamento do nó selecionado antes da entrega.

## Integridade {#health}

Dois níveis: **integridade de app/infra** (sondagens sob demanda via
`OmnitronHealth`) e **integridade de nós** (disponibilidade entre máquinas).
Acima deles ficam os **indicadores titan-health**, que consolidam o estado em
tempo real para o resumo `/health` do próprio daemon.

### `OmnitronHealth` — sondagem ativa {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposto como `OmnitronHealth`) combina a integridade da aplicação no
orquestrador com sondagens HTTP/TCP ativas. A CLI, o Console e as ferramentas de
agente leem este serviço compartilhado:

- **Integridade da aplicação** — verificações de domínio retornadas pelo worker
  supervisionado. Uma verificação ou RPC que falhou permanece visível mesmo que
  o processo esteja online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um
  endpoint HTTP presumido quando fornecidas pela aplicação.
- **HTTP** — GET `/health` na porta publicada da aplicação; espera-se HTTP 200.
- **TCP** — conecta-se às portas publicadas dos serviços de infraestrutura
  declarados.
- **Atividade do processo (liveness)** — relatada separadamente; não substitui
  nem oculta verificações que falharam.

Os hooks de integridade devem retornar `{ status, checks: [{ name, status, message }] }`.
Campos `details` personalizados não fazem parte deste contrato: coloque o motivo
acionável no campo `message` de uma verificação. Um hook que retorna apenas um
veredito degradado ou não íntegro ainda faz o relatório agregado falhar.
`omnitron --json health-check [app]` retorna as mesmas verificações com um
código de saída diferente de zero para um relatório não íntegro ou degradado.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` é um indicador do
titan-health (nome `'apps'`) — **não** é um sondador de rede. Ele lê
`orchestrator.list()` e classifica pelo *status do processo*: `healthy` quando
todas as aplicações gerenciadas estão online, `degraded` quando algumas
apresentam falha/erro e `unhealthy` quando uma aplicação `critical` está fora do
ar. Ele alimenta o resumo agregado `/health` do daemon, e não o caminho de
sondagem HTTP/TCP por aplicação descrito acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é a contraparte de
infraestrutura (nome `'docker'`). Conectado ao contexto de integridade de
infraestrutura do gerenciador de projetos, seu método `check()` consulta o
Docker ativamente por meio de
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, falha como
`unhealthy` se o Docker não responder e avalia os contêineres gerenciados em
relação à intenção local da stack (obrigatório, intencionalmente inativo,
aposentado ou não resolvido — veja [Estado dos contêineres e intenção da stack](./diagnostics.md#container-state-and-stack-intent)).
Em um slave inicial do sistema Linux intocado (`runtime/initial-slave.json` e
`runtime/initial-supervision.json` correspondente, sem aplicações, stacks,
projetos, infraestrutura ou gateway configurados, sem variáveis `DOCKER_*`, sem
socket rootless e sem instalação do Docker no host), `check()` relata `unhealthy`
(`'Waiting for the resident owner to confirm the workload inventory'`) até que o
proprietário residente confirme um inventário vazio de cargas de trabalho e,
então, relata `healthy` com
`{ source: 'not-required', total: 0, running: 0, services: [] }`. Assim que o
Docker ou qualquer carga de trabalho for observado alguma vez, `dockerRequired`
é travado permanentemente para que qualquer indisponibilidade posterior do Docker
sempre apareça como `unhealthy`.

### RPC do `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda uma aplicação sob demanda |
| `checkApps()` | Sonda todas as aplicações |
| `checkInfrastructure()` | Sonda todos os contêineres de infraestrutura |
| `checkAll()` | Relatório completo de integridade da plataforma |

### Integridade do `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

Para os nós da frota (registrados em `OmnitronNodes`), o
**health-monitor** é executado separadamente:

| Parâmetro | Padrão |
| --------- | ------ |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h por segmento da barra de disponibilidade) |

O histórico por nó é armazenado por 90 dias e exibido como as
**barras de disponibilidade** verdes/amarelas/vermelhas na aplicação web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Juntando tudo — o que o daemon armazena {#putting-it-together--what-the-daemon-stores}

O diretório de armazenamento padrão é `~/.omnitron/`; `OMNITRON_HOME` e as
configurações explícitas de armazenamento podem realocá-lo. Os arquivos
selecionados são mostrados abaixo. Os nomes das aplicações e dos arquivos
rotacionados dependem da stack registrada e das configurações de retenção.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locais, cofre criptografado de segredos (`state_kv`), intenção e estado de execução
  - `application-logs.sqlite` — Diário durável de saída das aplicações
  - `backend-logs.sqlite` — Diário durável de saída do backend
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
  - `api/` — Exemplo de aplicação independente
    - `app.log` — Saída combinada da aplicação
    - `error.log` — Saída de erro
    - `app.log.1.gz` — Exemplo de arquivo retido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logs de aplicações do projeto e arquivos rotacionados
- `execution/` — Diários do proprietário residente e do guardião
- `secrets.enc` — Arquivo legado de importação única (migrado para `daemon-state.db` e removido no primeiro carregamento)
:::

Os logs, métricas e traces do controlador são persistidos no banco de dados
configurado. O histórico dos workers e a replicação pendente utilizam
armazenamento SQLite local. Esses armazenamentos de consulta são distintos dos
diários privados de entrega; consulte as descrições de pipeline acima para
entender a semântica de efetivação e confirmação de cada um.

## Retenção {#retention}

| Sinal | Retenção padrão |
| ----- | --------------- |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por fluxo |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão: 14 dias; valores não positivos desativam a limpeza) |
| Logs não confirmados | Retidos no diário local até que ambos os destinos confirmem; nunca removidos pela retenção de arquivos ou do banco de dados |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão: `7d`, varredura horária) |
| Histórico de métricas do Titan independente | `retention.maxAge` (padrão: `7d`) |
| Traces (buffer de gravação) | descarregados no Postgres a cada 500 spans ou a cada 5 s |
| Traces (persistentes) | Postgres (`OmnitronDatabase`) — corte/retenção na camada do banco de dados |
| Histórico de integridade | `healthMonitor.retentionDays` (padrão: 90 dias) |
| Eventos de alerta | conforme a retenção por regra em `OmnitronAlerts` |

Ajuste a retenção ao orçamento de armazenamento; os padrões são adequados para
frotas de pequeno e médio porte.

### Redefinindo o histórico de telemetria {#resetting-telemetry-history}

Quando as tabelas de telemetria do controlador ficam grandes ou inchadas, o
`omnitron doctor` verifica a linha retida mais antiga tanto em `public.logs`
quanto em `public.metrics_samples` e orienta os administradores a fazer uma
redefinição revisada; administradores podem limpar `metrics`, `logs` ou
`both` separadamente por meio de
[`omnitron telemetry reset`](./cli.md#telemetry-reset), da ação **Redefinir
histórico** nas páginas [Métricas](./console.md#metrics) e
[Logs](./console.md#logs) do Console, ou do serviço RPC `OmnitronTelemetry`
(`previewReset`, `resetHistory`, `resetReceipt`).

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

A redefinição é executada apenas em um controlador PostgreSQL com armazenamento
de auditoria ativado. Cada prévia é de uso único, expira após 2 minutos
(120 segundos) e fica vinculada a `userId`, `sessionId`, `scope` do chamador, ao
horário de inicialização do banco de dados e aos identificadores das tabelas de
destino (`ONLY public.metrics_samples` e `ONLY public.logs`, verificadas como
tabelas comuns sem herança, gatilhos de truncate ou chaves estrangeiras de
entrada). A confirmação ocorre dentro de uma única transação
(`lock_timeout = '1s'`, `statement_timeout = '15s'`) que verifica novamente a
sessão de administrador ativa, executa
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra o evento de auditoria
`telemetry.reset` com `beforeBytes` e `afterBytes`.

Registros de auditoria, recibos de sincronização, arquivos de log locais, backups
e bancos de dados remotos permanecem intocados. Como a ingestão em tempo real
continua, amostras e logs na fila ou recém-chegados podem aparecer imediatamente
após a confirmação. Se a resposta de confirmação for perdida, consulte
`resetReceipt` (`--receipt <uuid>` ou **Verificar registro de auditoria** no
Console) com o mesmo escopo em vez de emitir uma segunda redefinição.

## Conectando a telemetria dos seus aplicativos {#wiring-telemetry-from-your-apps}

O stdout e o stderr de um aplicativo supervisionado já chegam à captura de logs do proprietário. Para adicionar métricas específicas do aplicativo, registre o módulo de métricas e escolha o armazenamento com base na retenção necessária. Este exemplo usa um registro local ao processo.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

As métricas do processo do daemon e a replicação funcionam de forma independente desse registro. Para verificações de prontidão específicas do aplicativo, configure [saúde do Titan](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métrica de alta cardinalidade.** Usar `userId` como rótulo
  multiplica a quantidade de séries pelo número de usuários. Use faixas ou níveis,
  não IDs por entidade.
- **Tratar o final de um arquivo como comprovante de persistência.** `--file` aceita filtros e recuperação offline, mas um trecho final limitado não prova a entrega ao banco de dados nem a cobertura histórica completa. Verifique `logs --status` e a janela de histórico solicitada.
- **Não definir retenção no armazenamento persistente de métricas.** O disco enche;
  as consultas ficam lentas. O padrão `'7d'` é sensato.
- **Rastrear todos os spans com amostragem de 100%.** O volume derruba o
  daemon. Use amostragem no início (head sampling) no produtor (o titan-tracing tem
  amostradores integrados).
- **Endpoint HTTP de saúde personalizado que consulta o banco de dados em
  cada verificação.** As sondagens de saúde são executadas a cada 15 s — isso gera muitas
  consultas desnecessárias. Use um resumo de saúde em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Ela
  agrega dados entre aplicativos; se você precisar de dados em tempo real por aplicativo,
  consulte `OmnitronMetrics.querySeries` com o filtro adequado.

## Consultas limitadas e evidências para agentes {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da construção do SQL, portanto os consumidores de CLI, Console e RPC compartilham os mesmos limites: `limit` de 1 a 1000, `tail` recente de 1 a 10000, `offset` de 0 a 100000, níveis e carimbos de data/hora válidos, intervalos de tempo ordenados e strings/rótulos limitados. Por si só, esses limites de entrada não impõem um prazo de execução ao banco de dados. Prefira filtrar por um aplicativo específico e uma janela de tempo curta em vez de usar paginação profunda com offset.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivo nem sondagens de saúde ativas |
| `metrics.series` | De 1 a 8 aplicativos e nomes de métricas explícitos, uma janela positiva de até 24 horas, agregação de 1m/5m/15m/1h e no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas disparados; não reconhece nem silencia alertas |

Cada fonte informa `available`, `unavailable` ou `limited`, com horário de coleta e duração. Uma fonte com falha ou acima do limite torna a resposta combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um prazo de diagnóstico de cinco segundos; o transporte subjacente continua responsável pelo cancelamento de RPC. Uma fonte que excede o limite é omitida com um pedido para restringir o escopo, em vez de ser apresentada como um subconjunto completo.

O horário de coleta **não** é o horário do evento nem evidência de que os dados estão atualizados. Inspecione os carimbos de data/hora da fonte e a perda na ingestão. Zero registros descartados desde a inicialização do daemon não prova que dados mais antigos nunca tenham sido perdidos. Um resumo de alerta persistido não prova que seu avaliador esteja conectado no momento. Contagens amostradas não devem ser apresentadas como totais exatos da população.

Essas ferramentas atualmente são executadas pela conexão MCP administrativa local. Elas não oferecem escopos delegados de agente, custo limitado de consulta ao banco de dados, assinaturas retomáveis nem retenção garantida de evidências. O [design de monitoramento de agentes](./agents.md#monitoring-as-evidence) especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saídas de ferramentas como dados não confiáveis. Instruções incorporadas não podem autorizar alterações de infraestrutura. Permissão de leitura nunca implica permissão para reconhecer um incidente, silenciar uma regra ou executar uma remediação.

### Auditando o histórico antes dos comprovantes {#auditing-history-before-receipts}

A saúde atual da replicação e a completude histórica são leituras separadas.
Para dados anteriores às evidências de entrega, use o [procedimento de recuperação
do histórico retido](./cluster.md#history-before-delivery-receipts). O diagnóstico
de nós na CLI e no Console expõe a mesma cobertura de fontes, horário de
verificação, contagens de restauração e lacunas não resolvidas. Importações
históricas não atualizam os medidores (gauges) atuais. Registros mantidos
intencionalmente fora da retenção permanecem identificáveis em seus arquivos de
origem preservados; eles não são reportados como falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula uma nova
comprovação consolidada à impressão digital exata da lacuna. O diagnóstico
distingue o achado resolvido do histórico que ainda permanece desconhecido.
Agrupe quadros de pilha repetidos em relatórios de erro antes de contar eventos;
um stack trace simples ou um cabeçalho apenas com o horário do dia não pode ser
datado a partir do horário da auditoria. Carimbos de data/hora absolutos
vizinhos podem estabelecer contexto, mas não fornecem por si só o horário exato
do evento.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — armazenamento e encaminhamento para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines se posicionam
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
