---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir logs, métricas, traces e sinais de saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A configuração base não exige uma implantação separada do Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
ajuste alterar e qual armazenamento inspecionar quando algo der
errado.

Verificado em `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ----- | ----------- | ------------- | --------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Journals de entrega privados em SQLite; arquivos por aplicação; `logs` no PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL nos controllers, histórico em SQLite e outbox nos workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (probes de app/infra) + monitor de saúde de `OmnitronNodes` (frota) | janela deslizante no state-store / histórico do nó | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

O Titan PM instala a captura de saída antes da prontidão (*readiness*), inclusive para workers substituídos por um pool. Um leitor UTF-8 gerencia cada pipe desde o spawn até o EOF. Uma inicialização com falha não exige que exista um `WorkerHandle` antes que a saída chegue ao armazenamento. Stdout e stderr de diferentes instâncias de processo são montados separadamente. O mesmo registro canônico alimenta os arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite` dentro do diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição de processo. Nenhuma remoção por antiguidade (*oldest-first eviction*) é aplicada a logs não confirmados. A recuperação verifica o boot do host e a identidade de início do processo do escritor, não apenas seu PID. Ela revisita periodicamente registros inacabados, de modo que um backend anterior que morra após o handoff não os deixe retidos até outra reinicialização. Se o tempo de vida do escritor original não puder ser verificado, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um escritor ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de boot e um timestamp de nascimento capturado explicitamente em UTC. Timestamps legados não preservavam seu fuso horário: uma renderização alterada ou uma identidade mista legado/UTC não prova que o escritor foi encerrado. Seus bytes inacabados permanecem pendentes até que a morte nativa ou uma mudança verificada de boot do host seja observada. Se a captura não conseguir gravar seu journal, o pipe é pausado e o mesmo quadro é tentado novamente. Monitore a disponibilidade de armazenamento: a contrapressão (*backpressure*) pode eventualmente bloquear uma aplicação que continue gravando em um pipe cheio.

Uma resposta do banco de dados só é confirmada depois que a transação envolvente realiza o commit. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` com logging (`logged`). O SQLite persistente exige WAL com `FULL`/`EXTRA`, ou um journal de rollback em disco com `EXTRA`. As linhas locais de uma réplica (*slave*) e a outbox de replicação compartilham uma única transação. Novas tentativas mantêm os IDs originais; conteúdo conflitante sob um ID existente é mantido e reportado, nunca sobrescrito.

Falhas de banco de dados e de outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas de conexão subjacentes de um `AggregateError` com mensagem vazia. Formas comuns de credenciais são ocultadas (*redacted*). Uma falha na confirmação rejeita o dreno atual e mantém os mesmos registros para uma nova tentativa posterior; ela não entra em loop imediatamente durante a confirmação do owner ou o encerramento. O status de ingestão da CLI e o Console usam a mesma leitura e mostram falhas de ingestão, do journal local e do journal do owner separadamente. Um erro vazio reportado por um backend mais antigo ainda é tratado como falha, com um aviso explícito de que seus detalhes estão indisponíveis.

A projeção em arquivo tem sua própria confirmação. Antes de anexar, o journal registra a identidade do arquivo e o offset original. Após uma falha abrupta (*crash*), os bytes completos correspondentes são aceitos uma única vez; uma anexação parcial comprovada é reproduzida a partir desse offset. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compactação são serializadas com as anexações. A retenção de arquivos pode remover arquivos históricos já confirmados de acordo com `maxSize`/`maxFiles`; ela não descarta registros de entrega pendentes.

### Tempo e mensagens multilinhas {#time-and-multiline-messages}

- Uma mensagem estruturada mantém seu timestamp fornecido. O PostgreSQL armazena microssegundos; o timestamp original também sobrevive nos metadados de captura. A ordenação nunca fabrica frações de segundo. A sequência de captura e os IDs estáveis são separados do horário do evento.
- Mensagens não estruturadas carregam o horário da primeira leitura do pipe pelo processo pai. Esse é o horário de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o tempo como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e stderr contíguo não estruturado são montados por processo/stream até o próximo limite estruturado ou 100 ms de ociosidade. Saídas arbitrárias em texto simples não têm um protocolo universal de limite de mensagem; use JSON estruturado delimitado por quebra de linha para limites exatos definidos pela aplicação.
- Um registro multilinha pendente passa pelo journal antes de ser considerado aceito. Um owner interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos encadeados; registros multilinhas excedentes mantêm uma referência de continuação. Os limites de fragmento são metadados explícitos, não texto descartado.
- Cabeçalhos formatados que exibem apenas a hora do dia exigem inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa timestamps retroativamente para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações standalone gravam em `logs/{app}/app.log`; aplicações de projeto gravam em `projects/{project}/{stack}/logs/{app}/app.log`. Registros de erro e fatais também vão para `error.log`. Arquivos JSON incluem metadados de captura `_omnitron`. O daemon grava em `logs/omnitron.log`. Os padrões continuam sendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; substituições por aplicação usam `observability.logging`.

Guards nativos de entrada cobrem importações e inicialização antes de o Titan estar disponível. Eles reportam sincronamente uma falha estruturada com horário UTC, ID, componente e stack para stderr, e preservam um arquivo-fonte privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos através do seu journal durável com um checkpoint de importação atômico. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos-fonte como evidência; uma falha de armazenamento ainda pode deixar o stderr como o destino final disponível.

O tail em memória é uma visualização de conveniência limitada. O histórico do banco de dados, a entrega pendente durável e os arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo cheia não é evidência de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um orçamento padrão de cinco segundos, configurável via `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro em andamento é concluído antes do fechamento do journal; o próximo registro é adiado quando o orçamento expira. Isso limita a drenagem da fila acumulada (*backlog*), não uma chamada de E/S travada no sistema operacional. Registros adiados e intenções de anexação permanecem no SQLite e são reprocessados após a próxima inicialização com os mesmos IDs e offsets. Chamadores simultâneos de descarte (*disposal*) aguardam a mesma conclusão. Isso evita que um grande backlog de arquivos derivados retenha indefinidamente o recibo de encerramento do owner; não descarta nem confirma registros não gravados. Um `flush()` explícito fora do descarte ainda aguarda a projeção em arquivo.

### Journals do owner e do supervisor {#owner-and-supervisor-journals}

O execution owner residente mantém a propriedade dos pools de workers mesmo quando o backend é substituído. Seu stdout estruturado inclui motivos de substituição de workers (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) e saídas de processo. Reter apenas stderr perde esses eventos, incluindo erros emitidos pelo logger JSON.

Jobs do launchd gerados retêm tanto stdout quanto stderr. No modo residente, o owner grava em `$OMNITRON_HOME/execution/owner-service.log` e o guardião do backend em `$OMNITRON_HOME/execution/supervisor.log` (sob o diretório de execução configurado quando sobrescrito). A renderização programática de unidades pode definir um `stdoutLog` separado; caso contrário, ambos os streams compartilham `stderrLog`. Caminhos descartados, relativos e com caracteres de controle são recusados. Unidades do systemd geradas roteiam explicitamente ambos os streams para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses journals nativos de supervisor são separados do arquivo de logs da aplicação e da sua política de retenção. Aplique retenção do journal do host ou rotação de arquivos a eles. Editar uma unidade instalada não reconecta os descritores de arquivo de um processo em execução. Revise as definições antiga e nova, preserve o runtime original e a configuração privada e agende uma reinicialização controlada do owner; isso reinicia as aplicações do owner. Um handoff apenas do backend deixa o logging do owner inalterado. Registros já descartados por uma unidade mais antiga não podem ser reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (observação: o filtro de texto completo é `search`, não `grep`; pagine com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão 100) em ordem cronológica — faça polling para acompanhamento quase em tempo real |
| `getLogStats()` | Contagens exatas armazenadas e intervalo do arquivo; uma consulta analítica, não uma verificação periódica de saúde |
| `getIngestionStats()` | Capacidade de captura, registros/bytes pendentes duráveis, erros do owner, última confirmação de commit no BD e última falha de gravação; barato para polling |

`streamLogs` é uma chamada de "entradas recentes" amigável para polling, em vez de uma assinatura push. `since` inclui seu limite de timestamp; desduplique pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para inspecionar janelas históricas completas ou rajadas maiores que o tail ao vivo.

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

A seção **Logs** do Console e `omnitron logs --status` usam a mesma leitura de `OmnitronLogs.getIngestionStats()`. O status descreve o backend conectado; selecionar um nó remoto na tabela de logs não transforma um contador de ingestão local em evidência remota. Inspecione os diagnósticos de replicação de nó para o caminho de entrega remoto.

`lastCommitAt` é um commit bem-sucedido no banco de dados, não o timestamp do evento mais recente. `journal.pending` inclui registros aguardando entrega, e `journal.assembling` identifica mensagens que ainda estão sendo unidas. `ownerPending` é o backlog observado do owner. `lastError`, `ownerError` e erros de journal explicam falhas; um zero em um backend indisponível ou mais antigo nunca substitui uma evidência. Os contadores descrevem o tempo de vida deste coletor, não uma prova de que dados históricos nunca foram perdidos.

`capture: legacy-owner` significa explicitamente que o owner em execução não possui o protocolo durável. Uma atualização apenas do backend não pode corrigir seu truncamento antigo, backlog de eventos volátil ou timestamps de pipe ausentes. Atualizar o owner exige uma reinicialização aprovada das aplicações. Não use um backend legado com um owner novo como rollback silencioso: restaure um par owner/backend correspondente, preservando todos os journals.

Antes de substituir um owner legado, salve o par exato de releases owner/backend, a configuração de supervisão, o inventário de aplicações, a configuração de reinicialização e backups online do SQLite. Prepare o candidato e o rollback com o mesmo fechamento de dependências (*dependency closure*). Antes de parar as aplicações, leia suas declarações de bootstrap em processos isolados usando o candidato, o executável Node real do host com seus argumentos de preload e o diretório de trabalho do daemon. Uma verificação de importação de pacote isolada não exercita o carregamento de processos filhos. Preloads de framework devem resolver a partir do runtime instalado mesmo quando o daemon altera seu diretório de trabalho; preserve o diretório visto pelas definições de aplicação.
Drene as aplicações graciosamente, pare ambos os supervisores, substitua o owner e o backend como um único par revisado e então restaure o inventário salvo e o estado de observação (*watch state*). Uma reinicialização do owner não consegue transferir pipes e threads de worker existentes; ela precisa de uma janela controlada de manutenção de aplicação mesmo quando handoffs comuns do backend ocorrem sem interrupções.

Aceite a transição somente depois que a CLI e o Console reportarem captura durável, o banco de dados registrar confirmação de commit, erros de owner/journal estiverem ausentes e os registros pendentes forem confirmados. Verifique a saúde das aplicações, o progresso de RPC/replicação e as identidades imutáveis dos experimentos como checagens separadas. Um processo em execução por si só é insuficiente. O rollback restaura o par de releases salvo e a configuração de supervisão, mantendo todos os dados atuais e journals de entrega; não restaure um snapshot antigo do banco de dados por cima de gravações mais recentes. Registros históricos sem evidência original de captura mantêm essa limitação após a atualização; seus timestamps originais não podem ser reconstruídos rotulando-os novamente.

As linhas compactas de log mostram o horário do evento; os metadados expandidos incluem o ID de captura, processo, stream, sequência, timestamp completo e base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos de epoch por compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações de processos por meio do Titan. As amostras dos workers entram no histórico local e na caixa de saída de replicação em uma única transação SQLite. O controller busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e o Console leem os mesmos diagnósticos de armazenamento. Veja o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon usa os adaptadores SQL do Titan: PostgreSQL nos masters e SQLite nos daemons slaves atualizados. As consultas de histórico do Console, os diagnósticos da CLI e o indicador de integridade `metrics-storage` referem-se a esse mesmo armazenamento. Nenhuma segunda tabela de métricas somente para gravação é mantida.

- Uma chamada de coleta local enfileira uma medição. `flush()` confirma que o armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()` retorna um recibo de gravação persistente ou rejeita.
- Um slave grava cada métrica e sua entrada na caixa de saída de replicação de forma atômica. Sua fila pendente sobrevive à substituição do daemon e à reconexão com o banco de dados.
- Um master grava a métrica recebida e o resultado `sync_ingested` de forma atômica. Uma resposta ausente deixa a mesma entrada de origem pendente; a repetição retorna o resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos do nó de origem sobrevivem ao transporte. O registro ativo do Prometheus é atualizado após a gravação e não é o banco de dados de histórico.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo e detalhamento exibidos na página Metrics do Console. Ele distingue armazenamento persistente, volátil e desconhecido, amostras/bytes enfileirados, gravações concluídas, erros, falhas de retenção e perdas conhecidas. Os contadores de coleta e gravação descrevem a instância atual do MetricsService, incluindo novas tentativas confirmadas. O histórico importado e as gravações de replicação recebidas têm suas próprias evidências; os contadores de recibos de replicação mantêm sua época de rastreamento em disco. Uma chamada RPC bem-sucedida ou uma fila vazia não substitui a confirmação do banco de dados.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` do Titan e seus índices por meio do ciclo de vida de migrações existente do Omnitron baseado em Kysera. Para um backend residente, prepare e aplique a transição de esquema aditiva revisada antes da transferência; mantenha seu runtime exato de reversão e seu recibo. Não execute uma migração down para reverter o backend. As atualizações de slaves usam o inicializador de esquema SQLite local. As aplicações não precisam de uma dependência direta do Kysera.

Recibos antigos não verificados são mantidos como evidência histórica. Uma atualização não pode certificá-los. `omnitron --json node reconcile <node>` compara os payloads de métricas retidos com o banco de dados; `--restore` repara explicitamente amostras ausentes e registra novas provas de gravação. As declarações originais permanecem inalteradas. O Console e a CLI exibem a verificação e a restauração posteriores separadamente; veja [limites de reconciliação e recuperação](./cluster.md#reconcile-historical-metric-receipts). Uma atualização do master melhora imediatamente a confirmação para novas entregas; o produtor de polling na origem muda para a caixa de saída atômica somente após a atualização do seu backend.

Os buffers de coleta comuns são limitados e voláteis antes da gravação. O padrão é 50.000 amostras / 16 MiB; o estouro é reportado e nunca confirmado como persistido. O histórico de gráficos usa `monitoring.metrics.historyMaxAge` (padrão `7d`), passado para a política de retenção do Titan. Por exemplo, `historyMaxAge: '24h'` mantém um dia. O campo numérico legado `monitoring.metrics.retention` não controla o histórico SQL. A limpeza do histórico de gráficos e a limpeza de entradas de replicação entregues são operações separadas. Veja o [contrato de métricas do Titan](../titan/modules/metrics.mdx) para chamadas duráveis, configurações de banco de dados, orçamentos de consulta e adaptadores de armazenamento opcionais.

### Lado produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a ponte
interna do daemon que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC,
  eventos de supervisão de apps, resultados do reconciliador de
  infraestrutura) para o armazenamento na mesma cadência das
  métricas do lado da aplicação.
- Gera séries em nível de daemon `omnitron_*` junto com as séries
  por app.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um registro de aplicação em memória retém amostras nesse processo. Configure um adaptador de armazenamento persistente quando a aplicação precisar de seu próprio histórico retido. O [guia de métricas do Titan](../titan/modules/metrics.mdx) aborda o registro, a consulta e o descarregamento (flush) de amostras.

O daemon coleta amostras dos processos que supervisiona. Um worker grava amostras e entradas de replicação em uma única transação SQLite. O controller busca as entradas pela malha autenticada, grava a evidência de entrega e confirma para a origem. Use `omnitron --json metrics` e os diagnósticos de nó para inspecionar a persistência e a fila pendente de replicação. Origens mais antigas podem ter cobertura de evidências diferente.

### Lado de leitura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService` protegida por papéis
sobre o serviço de métricas do Titan. A aplicação web e a CLI usam os mesmos contratos.

Veja a [documentação do titan-metrics](../titan/modules/metrics.mdx) para a
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e operações restritas de manutenção.

### Endpoint de coleta do Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um
pequeno servidor HTTP independente *ao lado* da superfície RPC, para
que um Prometheus existente possa coletar diretamente do daemon:

- `GET /metrics` → exposição Prometheus em text/plain
  (`metrics.getPrometheusText()`, após atualizar os gauges por app).
- `GET /healthz` (e `/health`) → `ok` para sondas de atividade
  (liveness).
- Qualquer outra rota → 404; métodos diferentes de GET → 405.

A porta padrão é `httpPort + 3` (≈ `9803`); ele faz o bind em
**`127.0.0.1` por padrão** para que os contadores agregados não
fiquem expostos em toda a rede. Para fazer coleta remota, faça o
bind em `0.0.0.0` **e** defina um bearer token (`authToken`) —
`/metrics` passará a exigir `Authorization: Bearer <token>`
(comparado em tempo constante); `/healthz` permanece público. Fazer
bind fora de loopback sem um token registra um aviso explícito nos
logs.

Portanto, a premissa básica de "não precisar implantar um Prometheus
separado" continua válida — mas se você *realmente* executar o
Prometheus, este é o endpoint para o qual apontá-lo, em vez do
caminho de leitura RPC.

### Métricas agregadas — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` retorna:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Este é o snapshot canônico de "o que todos estão usando" — usado pelos
blocos de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use a
aplicação web — `OmnitronMetrics` é um serviço hospedado no daemon,
portanto não pode ser alcançado por meio de `omnitron exec` (que
direciona para serviços em execução dentro de uma aplicação gerenciada).

## Traces {#traces}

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
| `ingestBatch({spans})` | Envia vários |
| `getTrace({traceId})` | Um trace (todos os seus spans) |
| `queryTraces(filter)` | Filtra por serviço / op / duração / tags / tempo |
| `getServiceMap()` | Grafo de chamadas derivado `service_a → service_b` |

O armazenamento é **baseado em Postgres**, não um buffer circular em memória:
o `TraceCollectorService` mantém os spans em buffer de gravação (descarregando no
`OmnitronDatabase` sempre que o buffer atinge 500 spans ou a cada
5 s), e `getTrace` / `queryTraces` / `getServiceMap` executam consultas SQL
nessa tabela.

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

Não há um comando `omnitron traces` dedicado. `OmnitronTraces` é um
serviço RPC hospedado no daemon, e `omnitron exec` alcança apenas
serviços *dentro de uma aplicação gerenciada* (ele roteia pelo nome da app) —
portanto, a API de traces é consumida pela página `/traces` da aplicação web,
e não pela CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnóstico](./diagnostics.md) descreve a captura de falhas, o estado
de recuperação na CLI e no Console e a entrega opcional por meio das notificações
do Titan. O indicador de runtime reporta falhas não resolvidas do daemon de forma
independente da integridade dos processos de aplicação e da infraestrutura.

### Verificar a entrega de alertas de um nó {#alert-drill}

O controller consegue exibir um incidente crítico de um worker remoto? Um
administrador pode enviar um incidente marcado como **TEST** pela malha inscrita.
Isso grava um evento real no histórico de Alertas. Escolha um nó remoto registrado
e use o ID completo dele.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observação | O que ela estabelece |
| --- | --- |
| Um ticket emitido e um ID de evento | O worker enfileirou o teste. A entrega ainda está pendente. |
| Evidência confirmada | O controller verificou os recibos retidos para esse evento. |
| Uma entrada de histórico resolvida correspondente | O teste aparece nos Alertas recentes do controller para aquele nó, com os horários originais de disparo e resolução. |

A CLI verifica todos os três estágios. Se atingir o tempo limite, guarde o ticket
retornado e quaisquer evidências. Inspecione esse ticket com `OmnitronNodes.inspectAlertDrill`
antes de emitir outro exercício. Um novo comando cria outro incidente.
O resultado cobre o histórico de Alertas do controller. Verifique os canais de
notificação externos separadamente.

Adicione `--reconnect` apenas em uma janela de manutenção com daemons ociosos.
Essa opção reconecta o link de gerenciamento do nó selecionado antes da entrega.

## Saúde {#health}

Dois níveis: **saúde de aplicativos/infraestrutura** (sondagens sob demanda via `OmnitronHealth`) e **saúde de nós** (disponibilidade entre máquinas). Acima deles ficam os **indicadores do titan-health**, que consolidam o estado ao vivo para o próprio resumo `/health` do daemon.

### `OmnitronHealth` — sondagem ativa {#omnitronhealth--active-probing}

O `HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, exposto como `OmnitronHealth`) combina a saúde dos aplicativos do orquestrador com sondagens HTTP/TCP ativas. A CLI, o Console e as ferramentas de agente leem esse serviço compartilhado:

- **Saúde da aplicação** — verificações de domínio retornadas pelo worker supervisionado. Uma verificação ou RPC com falha permanece visível mesmo que o processo esteja online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um endpoint HTTP presumido quando fornecidas pela aplicação.
- **HTTP** — GET `/health` na porta publicada da aplicação; espera HTTP 200.
- **TCP** — conexão às portas publicadas dos serviços de infraestrutura declarados.
- **Vitalidade do processo** — relatada separadamente; não sobrescreve verificações com falha.

Os hooks de saúde devem retornar `{ status, checks: [{ name, status, message }] }`. Campos `details` personalizados não fazem parte desse contrato: coloque o motivo acionável no campo `message` de uma verificação. Um hook que retorna apenas um veredito degradado ou não saudável ainda faz o relatório agregado falhar. `omnitron --json health-check [app]` retorna as mesmas verificações com um código de saída diferente de zero para um relatório não saudável ou degradado.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` é um indicador do titan-health (nome `'apps'`) — **não** um sondador de rede. Ele lê `orchestrator.list()` e classifica pelo *status do processo*: `healthy` quando todos os aplicativos gerenciados estão online, `degraded` quando alguns sofreram crash ou apresentaram erro e `unhealthy` quando um aplicativo `critical` está fora do ar. Ele alimenta o resumo agregado `/health` do daemon, não o caminho de sondagem HTTP/TCP por aplicativo descrito acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é a contraparte de infraestrutura (nome `'docker'`). Ele lê `InfrastructureService.getState()` e agrega o `status` / `health` relatado de cada contêiner gerenciado — ele próprio não executa healthchecks do Docker nem recorre a uma sondagem TCP; apenas relata o estado em cache do serviço de infraestrutura.

### RPC do `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondar um aplicativo sob demanda |
| `checkApps()` | Sondar todos os aplicativos |
| `checkInfrastructure()` | Sondar todos os contêineres de infraestrutura |
| `checkAll()` | Relatório completo de saúde da plataforma |

### Saúde de `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

Para nós da frota (registrados em `OmnitronNodes`), o **health-monitor** é executado separadamente:

| Parâmetro | Padrão |
| --------- | ------ |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h por segmento da barra de disponibilidade) |

O histórico por nó é armazenado por 90 dias e exibido como **barras de disponibilidade** verdes/amarelas/vermelhas na aplicação web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Juntando tudo — o que o daemon armazena {#putting-it-together--what-the-daemon-stores}

O diretório de armazenamento padrão é `~/.omnitron/`; `OMNITRON_HOME` e configurações explícitas de armazenamento podem realocá-lo. Alguns arquivos selecionados são mostrados abaixo. Os nomes dos aplicativos e dos arquivos rotacionados dependem da stack registrada e das configurações de retenção.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locais, intenção de execução e estado
  - `application-logs.sqlite` — Diário durável de saída de aplicativos
  - `backend-logs.sqlite` — Diário durável de saída do backend
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
  - `api/` — Exemplo de aplicativo standalone
    - `app.log` — Saída combinada do aplicativo
    - `error.log` — Saída de erro
    - `app.log.1.gz` — Exemplo de arquivo retido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logs de aplicativos do projeto e arquivos rotacionados
- `execution/` — Diários do proprietário residente e do guardião
- `secrets.enc` — Segredos criptografados do provedor de arquivos
:::

Os logs, métricas e traces do controlador persistem em seu banco de dados configurado. O histórico de workers e a replicação pendente usam armazenamento SQLite local. Esses repositórios de consulta são distintos dos diários privados de entrega; consulte as descrições de pipeline acima para entender sua semântica de efetivação e confirmação.

## Retenção {#retention}

| Sinal | Padrão de retenção |
| ----- | ------------------ |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por fluxo |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão de 14 dias; valores não positivos desabilitam a limpeza) |
| Logs não confirmados | Retidos no diário local até que ambos os destinos confirmem; nunca removidos pela retenção de arquivos/banco de dados |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão `7d`, varredura a cada hora) |
| Histórico de métricas do Titan standalone | `retention.maxAge` (padrão `7d`) |
| Traces (buffer de escrita) | descarregados no Postgres a cada 500 spans ou a cada 5 s |
| Traces (persistentes) | Postgres (`OmnitronDatabase`) — recorte/retenção na camada do banco |
| Histórico de saúde | `healthMonitor.retentionDays` (padrão de 90 dias) |
| Eventos de alerta | a partir da retenção por regra do `OmnitronAlerts` |

Ajuste a retenção de acordo com o orçamento de armazenamento; os padrões são adequados para frotas de pequeno a médio porte.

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

As métricas do processo do daemon e a replicação funcionam independentemente desse registro. Para verificações de prontidão específicas do aplicativo, configure o [Titan health](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métricas de alta cardinalidade.** Usar `userId` como rótulo multiplica a quantidade de séries pela quantidade de usuários. Use buckets / faixas, não IDs por entidade.
- **Tratar o tail de um arquivo como recibo de persistência.** `--file` oferece suporte a filtros e recuperação offline, mas um tail limitado não comprova a entrega no banco de dados nem a cobertura histórica completa. Verifique `logs --status` e a janela de histórico solicitada.
- **Nenhuma retenção no armazenamento persistente de métricas.** O disco enche e as consultas ficam lentas. O padrão `'7d'` é adequado.
- **Rastrear todos os spans com amostragem de 100%.** O volume sobrecarrega o daemon. Use amostragem inicial (head sampling) no produtor (o titan-tracing possui amostradores integrados).
- **Endpoint HTTP de saúde personalizado que consulta o banco de dados em cada sondagem.** As sondagens de saúde são executadas a cada 15 s — isso gera muitas consultas desnecessárias. Use um resumo de saúde em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Ele agrega dados entre aplicativos; se você precisar de dados por aplicativo em tempo real, consulte `OmnitronMetrics.querySeries` com o filtro adequado.

## Consultas limitadas e evidências de agentes {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da construção do SQL, de modo que os consumidores da CLI, do Console e de RPC compartilham os mesmos limites: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, níveis/timestamps válidos, intervalos de tempo ordenados e strings/rótulos limitados. Esses limites de entrada não impõem, por si sós, um prazo limite de execução no banco de dados. Prefira filtrar por um aplicativo e uma janela de tempo restritos em vez de usar paginação profunda com offset.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivos nem sondagens de saúde ativas |
| `metrics.series` | 1–8 aplicativos explícitos e nomes de métricas, uma janela positiva de até 24 horas, agregação de 1m/5m/15m/1h e no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas disparados; não os reconhece nem os silencia |

Cada fonte relata `available`, `unavailable` ou `limited`, com horário de coleta e duração. Uma fonte com falha ou acima do limite torna a resposta combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um prazo de diagnóstico de cinco segundos; o transporte subjacente ainda controla o cancelamento da RPC. Uma fonte acima do limite é retida com uma solicitação para restringir o escopo, em vez de ser apresentada como um subconjunto completo.

O horário de coleta **não** é o horário do evento nem evidência de atualidade. Inspecione os timestamps de origem e a perda na ingestão. Zero registros descartados desde a inicialização do daemon não comprova que dados mais antigos nunca foram perdidos. Um resumo de alerta persistido não comprova que seu avaliador esteja conectado no momento. Contagens amostradas não devem ser apresentadas como totais exatos da população.

Atualmente, essas ferramentas são executadas por meio da conexão MCP administrativa local. Elas não fornecem escopos delegados de agentes, custo limitado de consulta ao banco de dados, assinaturas retomáveis nem retenção garantida de evidências. O [design de monitoramento de agentes](./agents.md#monitoring-as-evidence) especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saídas de ferramentas como dados não confiáveis. Instruções incorporadas não podem autorizar alterações na infraestrutura. Permissão de leitura nunca implica permissão para reconhecer um incidente, silenciar uma regra ou executar uma remediação.

### Auditando o histórico antes dos recibos {#auditing-history-before-receipts}

A saúde atual da replicação e a integridade histórica são leituras separadas. Para dados anteriores às evidências de entrega, use o [procedimento de recuperação de histórico retido](./cluster.md#history-before-delivery-receipts). Os diagnósticos de nós na CLI e no Console expõem a mesma cobertura de origem, horário de verificação, contagens de restauração e lacunas não resolvidas. Importações históricas não atualizam os medidores atuais. Registros intencionalmente fora da retenção permanecem identificáveis em seus arquivos de origem preservados; eles não são relatados como falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula uma nova prova confirmada à sua impressão digital exata de lacuna. Os diagnósticos distinguem a descoberta resolvida do histórico ainda desconhecido. Agrupe frames de pilha repetidos em relatórios de erro antes de contar eventos; um stack trace simples ou um cabeçalho contendo apenas a hora do dia não pode ser datado a partir do horário da auditoria. Timestamps absolutos vizinhos podem estabelecer contexto, mas não fornecem por si sós um horário exato do evento.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — armazenamento e encaminhamento (store-and-forward) para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines se encaixam
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
