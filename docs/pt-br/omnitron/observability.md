---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir logs, métricas, traces e sinais de saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A configuração base não exige uma implantação separada de Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
ajuste alterar e qual armazenamento inspecionar quando algo der
errado.

Verificado com base em `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ------ | ----- | ------- | -------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Diários privados de entrega em SQLite; arquivos por aplicação; `logs` em PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL nos controllers; histórico e outbox em SQLite nos workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (sondas de app/infra) + monitor de saúde de `OmnitronNodes` (frota) | janela deslizante no state-store / histórico de nós | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

O Titan PM instala a captura de saída antes da prontidão, inclusive para workers substituídos por um pool. Um leitor UTF-8 gerencia cada pipe desde a criação do processo até o EOF. Uma inicialização com falha não exige a existência de um `WorkerHandle` antes que a saída chegue ao armazenamento. Stdout e stderr de diferentes instâncias de processo são montados separadamente. O mesmo registro canônico alimenta os arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite` dentro do diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição de processos. Nenhuma remoção do mais antigo primeiro (oldest-first) é aplicada a logs não confirmados. A recuperação verifica a inicialização do host e a identidade de início do processo escritor, não apenas seu PID. Ela revisita periodicamente registros inacabados, de modo que um backend anterior que morre após a transferência não os deixe retidos até outra reinicialização. Se o tempo de vida do escritor original não puder ser verificado, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um escritor ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de boot e um timestamp de criação capturado explicitamente em UTC. Timestamps legados não preservavam seu fuso horário: uma renderização alterada ou uma identidade mista legado/UTC não prova que o escritor encerrou. Seus bytes inacabados permanecem pendentes até que a morte nativa do processo ou uma mudança verificada na inicialização do host seja observada. Se a captura não conseguir gravar em seu diário, o pipe é pausado e o mesmo quadro é tentado novamente. Monitore a disponibilidade de armazenamento: a contrapressão (backpressure) pode acabar bloqueando uma aplicação que continue escrevendo em um pipe cheio.

Uma resposta do banco de dados só é confirmada depois que a transação que a envolve é efetivada. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` registrada em log (logged). O SQLite persistente exige WAL com `FULL`/`EXTRA`, ou um diário de rollback em disco com `EXTRA`. As linhas locais de um slave e o outbox de replicação compartilham uma única transação. As novas tentativas mantêm os IDs originais; conteúdos conflitantes sob um ID existente são mantidos e reportados, nunca sobrescritos.

Falhas no banco de dados e no outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas de conexão subjacentes de um `AggregateError` com mensagem vazia. Formatos comuns de credenciais são ocultados. Uma confirmação malsucedida rejeita a drenagem atual e retém os mesmos registros para uma nova tentativa posterior; ela não entra em loop imediato durante a confirmação do proprietário ou o encerramento. O status de ingestão da CLI e o Console usam a mesma leitura e exibem separadamente falhas de ingestão, de diário local e de diário do proprietário. Um erro vazio reportado por um backend mais antigo ainda é uma falha, com um aviso explícito de que seus detalhes estão indisponíveis.

A projeção em arquivo tem sua própria confirmação. Antes de acrescentar dados ao final, o diário registra a identidade do arquivo e o deslocamento (offset) original. Após uma queda, bytes completos correspondentes são aceitos uma única vez; uma gravação parcial comprovada é reproduzida a partir desse offset. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compactação são serializadas com as adições ao arquivo. A retenção de arquivos pode remover arquivos históricos já confirmados de acordo com `maxSize`/`maxFiles`; ela não descarta registros de entrega pendentes.

### Tempo e mensagens multilinha {#time-and-multiline-messages}

- Uma mensagem estruturada mantém o timestamp fornecido. O PostgreSQL armazena microssegundos; o timestamp original também é preservado nos metadados de captura. A ordenação nunca fabrica frações de segundo. A sequência de captura e os IDs estáveis são separados do horário do evento.
- Mensagens não estruturadas carregam o horário da primeira leitura do pipe pelo processo pai. Esse é o horário de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o horário como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e stderr contíguo não estruturado são montados por processo/stream até o próximo limite estruturado ou 100 ms de inatividade. Saídas arbitrárias em texto simples não possuem um protocolo universal de delimitação de mensagens; use JSON estruturado delimitado por quebra de linha para obter limites exatos definidos pela aplicação.
- Um registro multilinha pendente é gravado no diário antes de ser considerado aceito. Um proprietário interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos encadeados; registros multilinha acima do limite mantêm uma referência de continuação. Os limites de fragmento são metadados explícitos, não texto descartado.
- Cabeçalhos formatados que exibem apenas a hora do dia exigem inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa timestamps retroativamente para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações standalone gravam em `logs/{app}/app.log`; aplicações de projeto gravam em `projects/{project}/{stack}/logs/{app}/app.log`. Registros de erro e fatais também vão para `error.log`. Arquivos JSON incluem metadados de captura `_omnitron`. O daemon grava em `logs/omnitron.log`. Os padrões permanecem `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; substituições por aplicação usam `observability.logging`.

Guardas nativos de entrada cobrem importações e inicialização antes de o Titan estar disponível. Eles reportam sincronamente uma falha estruturada com horário em UTC, ID, componente e stack para stderr, e preservam um arquivo de origem privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos por meio de seu diário durável com um checkpoint de importação atômico. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos de origem como evidência; uma falha de armazenamento ainda pode deixar o stderr como o último destino disponível.

O acompanhamento em memória (in-memory tail) é uma visualização de conveniência limitada. O histórico no banco de dados, a entrega pendente durável e os arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo cheia não é evidência de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um orçamento padrão de cinco segundos,
configurável por meio de `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro em
andamento é concluído antes que o diário seja fechado; o próximo registro é adiado quando o
orçamento expira. Isso limita a drenagem de pendências acumuladas, não uma chamada de E/S travada no
sistema operacional. Registros adiados e intenções de acréscimo permanecem no SQLite e são reproduzidos após a
próxima inicialização com os mesmos IDs e offsets. Chamadores simultâneos de descarte aguardam a
mesma conclusão. Isso evita que um grande acúmulo de arquivos derivados retenha indefinidamente
o recibo de encerramento do proprietário; isso não descarta nem confirma registros não
gravados. Um `flush()` explícito fora do descarte ainda aguarda a projeção em arquivo.

### Diários do proprietário e do supervisor {#owner-and-supervisor-journals}

O proprietário de execução residente detém os pools de workers mesmo quando o backend é substituído. Seu stdout estruturado inclui os motivos de substituição de workers (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) e saídas de processo. Reter apenas o stderr faz com que esses eventos se percam, incluindo erros emitidos pelo logger JSON.

Os jobs launchd gerados retêm tanto stdout quanto stderr. No modo residente, o proprietário escreve em `$OMNITRON_HOME/execution/owner-service.log` e o guardião do backend em `$OMNITRON_HOME/execution/supervisor.log` (sob o diretório de execução configurado, quando sobrescrito). A renderização programática de units pode definir um `stdoutLog` separado; caso contrário, ambos os fluxos compartilham o `stderrLog`. Caminhos descartados, relativos e com caracteres de controle são recusados. As units systemd geradas roteiam explicitamente ambos os fluxos para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses diários nativos do supervisor são separados do arquivo morto de logs da aplicação e de sua política de retenção. Aplique a eles a retenção do journal do host ou a rotação de arquivos. Editar uma unit instalada não reconecta os descritores de arquivo de um processo em execução. Revise as definições antiga e nova, preserve o runtime original e a configuração privada, e agende uma reinicialização controlada do proprietário; isso reinicia as aplicações do proprietário. Uma transferência apenas do backend deixa o registro de logs do proprietário inalterado. Registros já descartados por uma unit mais antiga não podem ser reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (observação: o filtro de texto completo é `search`, não `grep`; pagine com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão 100) em ordem cronológica — faça polling para acompanhar quase em tempo real |
| `getLogStats()` | Contagens armazenadas exatas e intervalo do arquivo morto; uma consulta analítica, não uma verificação de saúde via polling |
| `getIngestionStats()` | Capacidade de captura, registros/bytes pendentes duráveis, erros do proprietário, última confirmação de gravação no BD e última falha de escrita; leve para polling |

`streamLogs` é uma chamada de "entradas recentes" adequada para polling, em vez de uma assinatura push. `since` inclui seu limite de timestamp; faça a deduplicação pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para inspecionar janelas históricas completas ou picos maiores que o tail em tempo real.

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

A seção **Logs** do Console e `omnitron logs --status` usam a mesma leitura de `OmnitronLogs.getIngestionStats()`. Arquivos locais de stdout/stderr de inicialização também podem ser lidos por meio de `OmnitronLogs.readLocalLaunchLogs(...)`. O status descreve o backend conectado; selecionar um nó remoto na tabela de logs não transforma um contador de ingestão local em evidência remota. Inspecione os diagnósticos de replicação do nó para verificar o caminho de entrega remota.

`lastCommitAt` representa uma gravação bem-sucedida no banco de dados, não o timestamp do evento mais recente. `journal.pending` inclui registros aguardando entrega, e `journal.assembling` identifica mensagens que ainda estão sendo montadas. `ownerPending` é o backlog observado do proprietário. `lastError`, `ownerError` e erros de diário explicam falhas; um zero em um backend indisponível ou mais antigo nunca substitui uma evidência. Os contadores descrevem o tempo de vida deste coletor, não uma prova de que dados históricos nunca foram perdidos.

`capture: legacy-owner` significa explicitamente que o proprietário em execução não possui o protocolo durável. Uma atualização apenas do backend não consegue corrigir o truncamento antigo, o backlog volátil de eventos ou os timestamps de pipe ausentes. Atualizar o proprietário requer uma reinicialização aprovada da aplicação. Não use um backend legado com um novo proprietário como um rollback silencioso: restaure um par proprietário/backend compatível, preservando todos os diários.

Antes de substituir um proprietário legado, salve o par exato de releases do proprietário/backend, a configuração de supervisão, o inventário de aplicações, a configuração de reinicialização e backups online do SQLite. Prepare a versão candidata e a de rollback com o mesmo fechamento de dependências. Antes de parar as aplicações, leia suas declarações de bootstrap em processos isolados usando a versão candidata, o executável Node real do host, os argumentos de preload e o diretório de trabalho do daemon. Apenas uma verificação de importação de pacote não exercita o carregamento de processos filhos. Preloads de framework devem ser resolvidos a partir do runtime instalado mesmo quando o daemon altera seu diretório de trabalho; preserve o diretório visto pelas definições das aplicações.
Drene as aplicações de forma graciosa, pare ambos os supervisores, substitua o proprietário e o backend como um único par revisado e, em seguida, restaure o inventário salvo e o estado de monitoramento (watch). Uma reinicialização do proprietário não consegue transferir pipes e threads de worker existentes; ela exige uma janela de manutenção controlada das aplicações, mesmo quando transferências comuns do backend ocorrem sem interrupções.

Aceite a transição somente após a CLI e o Console informarem captura durável, o banco de dados apresentar uma gravação confirmada, não houver erros de proprietário/diário e os registros pendentes forem confirmados. Verifique a saúde das aplicações, o progresso de RPC/replicação e as identidades imutáveis dos experimentos como checagens separadas. Apenas um processo em execução não é suficiente. O rollback restaura o par de releases salvo e a configuração de supervisão, mantendo todos os dados atuais e os diários de entrega; não restaure um snapshot antigo do banco de dados sobre escritas mais recentes. Registros históricos sem evidência original de captura mantêm essa limitação após a atualização; seus timestamps originais não podem ser reconstruídos apenas com a troca de rótulos.

As linhas compactas de log mostram o horário do evento; os metadados expandidos incluem o ID de captura, processo, fluxo, sequência, timestamp completo e base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos epoch para compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações de processos por meio do Titan. As amostras dos workers entram no histórico local e na outbox de replicação em uma única transação SQLite. O controlador busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e o Console leem os mesmos diagnósticos de armazenamento. Consulte o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon usa os adaptadores SQL do Titan: PostgreSQL nos masters e
SQLite nos daemons slaves atualizados. As consultas de histórico do Console, os diagnósticos da CLI e o
indicador de integridade `metrics-storage` referem-se a esse mesmo armazenamento. Nenhuma segunda tabela
de métricas somente gravação é mantida.

- Uma chamada de coleta local enfileira uma medição. `flush()` confirma que o
  armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()` retorna um
  recibo de efetivação persistente ou rejeita a operação.
- Um slave efetiva cada métrica e sua entrada na outbox de replicação atomicamente. Sua
  fila pendente sobrevive à substituição do daemon e à reconexão com o banco de dados.
- Um master efetiva a métrica recebida e o resultado `sync_ingested` atomicamente.
  Uma resposta ausente mantém a mesma entrada de origem pendente; a repetição (replay) retorna o
  resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos do nó de origem sobrevivem ao transporte. O registro
  Prometheus ativo é atualizado após a efetivação e não é o banco de dados de histórico.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo/detalhe exibido na
página Metrics do Console. Tanto a CLI quanto o Console interpretam `MetricsStorageStatus`
por meio de `metricsStorageReading(status, now?)` de
`@omnitron-dev/omnitron/metrics-storage-reading`, retornando `{ severity, summary, detail }`.
Ela distingue armazenamento persistente, volátil e desconhecido,
amostras/bytes enfileirados, gravações concluídas, erros, falhas de retenção (incluindo
passagens adiadas de vacuum/WAL/orçamento de tempo do PostgreSQL) e
perdas conhecidas. Os contadores de coleta/gravação descrevem a instância atual de MetricsService, incluindo
novas tentativas confirmadas. O histórico importado e as efetivações de replicação recebidas têm sua própria
evidência; os contadores de recibos de replicação
mantêm sua época de rastreamento em disco. Uma chamada RPC bem-sucedida ou
uma fila vazia não substituem a confirmação do banco de dados.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` do Titan e seus
índices por meio do ciclo de vida de migração existente do Omnitron baseado em Kysera. Para um
backend residente, prepare/aplique a transição de esquema aditiva revisada antes da
transferência (handoff); mantenha exatamente o runtime e o recibo de rollback correspondentes. Não execute uma migração down
para reverter o backend. As atualizações de slaves usam o inicializador local de esquema SQLite.
As aplicações não precisam de uma dependência direta do Kysera.

Recibos antigos não verificados são mantidos como evidência histórica. Uma atualização não pode
certificá-los. `omnitron --json node reconcile <node>` compara os payloads de métricas
mantidos com o banco de dados; `--restore` repara explicitamente as amostras ausentes e
registra novas provas de efetivação. As declarações originais permanecem inalteradas. O Console e a CLI mostram
a verificação/restauração posterior separadamente; consulte [limites de reconciliação e recuperação](./cluster.md#reconcile-historical-metric-receipts).
Uma atualização de master melhora imediatamente a confirmação para novas entregas; o produtor
de polling de origem muda para a outbox atômica somente depois que seu backend é atualizado.

Os buffers comuns de coleta são limitados e voláteis antes da efetivação. O padrão
é de 50.000 amostras / 16 MiB; o estouro (overflow) é relatado e nunca confirmado como persistido.
O histórico dos gráficos usa `monitoring.metrics.historyMaxAge` (padrão `7d`), passado para
a política de retenção do Titan. Por exemplo, `historyMaxAge: '24h'` mantém um dia. O
campo numérico legado `monitoring.metrics.retention` não controla o histórico SQL.
A remoção de histórico de gráficos e a remoção de entradas de replicação entregues
são operações separadas. Consulte o [contrato de métricas do Titan](../titan/modules/metrics.mdx)
para chamadas duráveis, configurações de banco de dados, orçamentos de consulta e adaptadores de armazenamento opcionais.

### Lado produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a
ponte interna do daemon que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC, eventos de
  supervisão de aplicações, resultados do reconciliador de infraestrutura) para o armazenamento na mesma
  cadência que as métricas do lado da aplicação.
- Gera séries `omnitron_*` no nível do daemon junto com séries
  por aplicação.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um registro de aplicação em memória retém amostras nesse processo. Configure um adaptador de armazenamento persistente quando a aplicação precisar de seu próprio histórico mantido. O [guia de métricas do Titan](../titan/modules/metrics.mdx) aborda registro, consulta e flush de amostras.

O daemon faz amostragem dos processos que supervisiona. Um worker grava amostras e entradas de replicação em uma única transação SQLite. O controlador busca entradas pela malha autenticada, efetiva a evidência de entrega e envia a confirmação à origem. Use `omnitron --json metrics` e diagnósticos de nó para inspecionar a persistência e o backlog de replicação. Fontes mais antigas podem ter uma cobertura de evidências diferente.

### Lado de leitura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService` protegida por papéis
sobre o serviço de métricas do Titan. O aplicativo web e a CLI usam os mesmos contratos.

Consulte a [documentação do titan-metrics](../titan/modules/metrics.mdx) para a
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e operações restritas de manutenção.

### Endpoint de coleta Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um pequeno
servidor HTTP autônomo *ao lado* da superfície RPC, para que um
Prometheus existente possa coletar diretamente do daemon:

- `GET /metrics` → exposição Prometheus em text/plain
  (`metrics.getPrometheusText()`, após atualizar os gauges por aplicação).
- `GET /healthz` (e `/health`) → `ok` para sondas de liveness.
- Qualquer outra rota → 404; métodos diferentes de GET → 405.

A porta padrão é `httpPort + 3` (≈ `9803`); ele escuta em
**`127.0.0.1` por padrão** para que os contadores agregados não fiquem
expostos pela rede. Para coletar remotamente, faça bind em `0.0.0.0` **e**
defina um token bearer (`authToken`) — `/metrics` passa a exigir
`Authorization: Bearer <token>` (comparado em tempo constante);
`/healthz` permanece público. Fazer bind fora de loopback sem um token
registra um aviso bem visível.

Portanto, a premissa base de "nenhum Prometheus separado para implantar" continua valendo —
mas se você *realmente* executar o Prometheus, este é o endpoint para o qual apontá-lo,
em vez do caminho de leitura RPC.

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

Este é o snapshot canônico de "o que todo mundo está usando" — usado pelos
blocos de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use o
aplicativo web — `OmnitronMetrics` é um serviço hospedado no daemon, portanto
não é acessível por meio de `omnitron exec` (que direciona chamadas a serviços
em execução dentro de uma aplicação gerenciada).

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
| `getServiceMap()` | Grafo de chamadas `service_a → service_b` derivado |

O armazenamento é **baseado em Postgres**, não um buffer circular em memória:
`TraceCollectorService` armazena spans em buffer de gravação (fazendo flush para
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
serviço RPC hospedado no daemon, e `omnitron exec` só alcança
serviços *dentro de uma aplicação gerenciada* (ele roteia pelo nome da aplicação) — portanto, a
API de traces é consumida pela página `/traces` do aplicativo web, e não
pela CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnósticos](./diagnostics.md) descreve a captura de falhas, o estado de
recuperação na CLI e no Console e a entrega opcional por meio de notificações do Titan.
O indicador de runtime relata falhas não resolvidas do daemon independentemente da
integridade do processo da aplicação e da infraestrutura.

### Gramática e validação de regras de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

A avaliação do daemon, os formulários de regras do Console e `omnitron doctor` compartilham um único
módulo sem dependências, `@omnitron-dev/omnitron/alerts`, para que regras que o
avaliador não consegue analisar sejam rejeitadas antes da criação em vez de permanecerem
silenciosamente verdes.

As cinco formas de expressão aceitas (`ALERT_EXPRESSION_FORMS`, resumidas em
`ALERT_EXPRESSION_HELP`) são:

| Forma da expressão | Tipo da regra (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Verificação do status do processo da aplicação |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Limite de CPU ou memória (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (ou `==`) | `'health'` | Verificação de integridade do contêiner de infraestrutura |
| `host.disk.free <op> <bytes>` | `'metric'` | Bytes disponíveis no sistema de arquivos do host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradação de armazenamento Linux RAID / NVMe |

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
atualização parcial (`OmnitronAlerts.updateRule`) para que os campos omitidos permaneçam ausentes.
`@omnitron-dev/omnitron/alerts` também exporta `ALERT_QUERY_LIMIT`, o limite
compartilhado usado por consultas de listas de alertas no daemon e no Console. Atualizações e
exclusões de regras aceitam um `expectedRevision` opcional (`AlertRuleTarget`) para proteger
contra edições concorrentes, enquanto `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizam recibos de leitura privados.

### Resultados de linhas de auditoria — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e a visualização Audit do Console compartilham
`@omnitron-dev/omnitron/audit-outcome` para classificar como uma ação auditada terminou
sem dependências do Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lê `details.outcome` (`'ok' | 'partial' | 'failed'`) ou recorre
a `'failed'` quando `action` termina com `.failed` (retornando `null` quando
nenhum dos dois está registrado). `outcomeReason` extrai `details.notUp` para linhas `'partial'`
e `details.error` / `details.message` para linhas `'failed'` junto com a
chave de origem, para que os chamadores não a repitam nos campos de detalhe restantes.

### Verificar a entrega de alertas a partir de um nó {#alert-drill}

O controlador pode exibir um incidente crítico de um worker remoto? Um
administrador pode enviar um incidente marcado como **TEST** pela malha registrada.
Isso grava um evento real no histórico de Alerts. Escolha um nó remoto
registrado e use seu ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observação | O que ela estabelece |
| --- | --- |
| Um ticket emitido e um ID de evento | O worker enfileirou o teste. A entrega ainda está pendente. |
| Evidência confirmada | O controlador verificou os recibos retidos para esse evento. |
| Uma entrada correspondente de histórico resolvida | O teste aparece nos Alerts recentes do controlador para esse nó, com os horários originais de disparo e resolução. |

A CLI verifica todos os três estágios. Se atingir o tempo limite, guarde o ticket
retornado e qualquer evidência. Inspecione esse ticket com `OmnitronNodes.inspectAlertDrill`
antes de emitir outro teste. Um novo comando cria outro incidente.
O resultado abrange o histórico de Alerts do controlador. Verifique os canais externos
de notificação separadamente.

Adicione `--reconnect` apenas em uma janela de manutenção com daemons ociosos. Essa opção
reconecta o link de gerenciamento do nó selecionado antes da entrega.

## Saúde {#health}

Dois níveis: **saúde de app/infra** (sondagens sob demanda via `OmnitronHealth`) e **saúde do nó** (disponibilidade entre máquinas). Acima deles ficam os **indicadores titan-health**, que consolidam o estado em tempo real para o resumo `/health` do próprio daemon.

### `OmnitronHealth` — sondagem ativa {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, exposto como `OmnitronHealth`) combina a saúde da aplicação no orquestrador com sondagens HTTP/TCP ativas. CLI, Console e ferramentas de agente leem esse serviço compartilhado:

- **Saúde da aplicação** — verificações de domínio retornadas pelo worker supervisionado. Uma verificação com falha ou uma RPC com falha permanece visível mesmo se o processo estiver online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um endpoint HTTP presumido quando fornecidas pela aplicação.
- **HTTP** — GET `/health` na porta publicada da aplicação; espera HTTP 200.
- **TCP** — conecta-se às portas publicadas dos serviços de infraestrutura declarados.
- **Vivacidade do processo** — reportada separadamente; ela não sobrescreve verificações com falha.

Os hooks de saúde devem retornar `{ status, checks: [{ name, status, message }] }`. Campos `details` personalizados não fazem parte desse contrato: coloque o motivo acionável na propriedade `message` da verificação. Um hook que retorne apenas um veredito degradado ou não saudável ainda faz o relatório agregado falhar. `omnitron --json health-check [app]` retorna as mesmas verificações com um código de saída diferente de zero para um relatório não saudável ou degradado.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` é um indicador titan-health (nome `'apps'`) — **não** um sondador de rede. Ele lê `orchestrator.list()` e classifica pelo *status do processo*: `healthy` quando todos os apps gerenciados estão online, `degraded` quando alguns estão travados/com erro, `unhealthy` quando um app `critical` está fora do ar. Ele alimenta o resumo agregado `/health` do daemon, não o caminho de sondagem HTTP/TCP por app descrito acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é a contraparte de infraestrutura (nome `'docker'`). Ele lê `InfrastructureService.getState()` e agrega o `status` / `health` reportado de cada contêiner gerenciado — ele não executa healthchecks do Docker por conta própria nem recorre a uma sondagem TCP; ele reporta o estado em cache do serviço de infraestrutura.

### RPC de `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda um app sob demanda |
| `checkApps()` | Sonda todos os apps |
| `checkInfrastructure()` | Sonda todos os contêineres de infraestrutura |
| `checkAll()` | Relatório completo de saúde da plataforma |

### Saúde de `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

Para os nós da frota (registrados em `OmnitronNodes`), o **health-monitor** é executado separadamente:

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
| `uptimeIntervalMs` | `86_400_000` (24h por segmento da barra de uptime) |

O histórico por nó é armazenado por 90 dias e exibido como as **barras de uptime** verdes/amarelas/vermelhas no aplicativo web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Juntando tudo — o que o daemon armazena {#putting-it-together--what-the-daemon-stores}

O diretório de armazenamento padrão é `~/.omnitron/`; `OMNITRON_HOME` e configurações explícitas de armazenamento podem realocá-lo. Alguns arquivos selecionados são mostrados abaixo. Os nomes das aplicações e os nomes dos arquivos rotacionados dependem da stack registrada e das configurações de retenção.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locais, cofre de segredos criptografados (`state_kv`), intenção e estado de execução
  - `application-logs.sqlite` — Diário durável de saída de aplicações
  - `backend-logs.sqlite` — Diário durável de saída do backend
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
  - `api/` — Exemplo de aplicação standalone
    - `app.log` — Saída combinada da aplicação
    - `error.log` — Saída de erros
    - `app.log.1.gz` — Exemplo de arquivo retido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logs de aplicações do projeto e arquivos rotacionados
- `execution/` — Diários do proprietário residente e do guardião
- `secrets.enc` — Arquivo legado de importação única (migrado para `daemon-state.db` e desvinculado no primeiro carregamento)
:::

Logs, métricas e traces do controlador persistem no seu banco de dados configurado. O histórico do worker e a replicação pendente usam armazenamento SQLite local. Esses repositórios de consulta são distintos dos diários privados de entrega; consulte as descrições dos pipelines acima para entender sua semântica de gravação definitiva e reconhecimento.

## Retenção {#retention}

| Sinal | Padrão de retenção |
| ----- | ------------------ |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por fluxo |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão de 14 dias; valores não positivos desativam a poda) |
| Logs não reconhecidos | Retidos no diário local até que ambos os destinos confirmem; nunca removidos pela retenção de arquivos/banco |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão `7d`, varredura de hora em hora) |
| Histórico de métricas do Titan standalone | `retention.maxAge` (padrão `7d`) |
| Traces (buffer de escrita) | descarregado para o Postgres a cada 500 spans ou a cada 5 s |
| Traces (persistentes) | Postgres (`OmnitronDatabase`) — recorte/retenção na camada de banco de dados |
| Histórico de saúde | `healthMonitor.retentionDays` (padrão de 90 dias) |
| Eventos de alerta | retenção por regra de `OmnitronAlerts` |

Ajuste a retenção para corresponder ao orçamento de armazenamento; os padrões são razoáveis para frotas de pequeno a médio porte.

## Conectando a telemetria dos seus apps {#wiring-telemetry-from-your-apps}

O stdout e o stderr de uma aplicação supervisionada já chegam à captura de logs do proprietário. Para adicionar métricas específicas da aplicação, registre o módulo de métricas e escolha o armazenamento com base na retenção necessária. Este exemplo usa um registro local do processo.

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

As métricas do processo do daemon e a replicação funcionam de forma independente desse registro. Para verificações de prontidão específicas do app, configure [Titan health](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métrica de alta cardinalidade.** Usar `userId` como rótulo multiplica a contagem de séries pela quantidade de usuários. Use faixas / níveis, não IDs por entidade.
- **Tratar o tail de um arquivo como recibo de persistência.** `--file` oferece suporte a filtros e recuperação offline, mas um tail limitado não comprova a entrega no banco de dados nem a cobertura histórica completa. Verifique `logs --status` e a janela de histórico solicitada.
- **Nenhuma retenção no armazenamento persistente de métricas.** O disco enche; as consultas ficam lentas. O padrão `'7d'` é sensato.
- **Rastrear todos os spans com 100% de amostragem.** O volume derruba o daemon. Use amostragem na origem (head sampling) no produtor (titan-tracing possui amostradores integrados).
- **Endpoint HTTP de saúde personalizado que consulta o banco de dados em toda sondagem.** As sondagens de saúde ocorrem a cada 15 s — são muitas consultas desnecessárias. Use um resumo de saúde em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Ela agrega entre todos os apps; se você precisa de dados por app em tempo real, consulte `OmnitronMetrics.querySeries` com o filtro adequado.

## Consultas limitadas e evidências de agente {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da construção do SQL, portanto os consumidores de CLI, Console e RPC compartilham os mesmos limites: `limit` de 1–1000, `tail` recente de 1–10000, `offset` de 0–100000, níveis/timestamps válidos, intervalos de tempo ordenados e strings/rótulos limitados. Esses limites de entrada, por si só, não impõem um prazo máximo de execução no banco de dados. Prefira uma aplicação específica e uma janela de tempo estreita em vez de paginação profunda com offset.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivos ou sondagens ativas de saúde |
| `metrics.series` | 1–8 aplicações explícitas e nomes de métricas, uma janela positiva de até 24 horas, agregação de 1m/5m/15m/1h e no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas disparando; não os reconhece nem os silencia |

Cada fonte reporta `available`, `unavailable` ou `limited`, com tempo e duração da coleta. Uma fonte com falha ou acima do limite torna a resposta combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um prazo de diagnóstico de cinco segundos; o transporte subjacente ainda controla o cancelamento da RPC. Uma fonte acima do tamanho é retida com uma solicitação para restringir o escopo, em vez de ser apresentada como um subconjunto completo.

O tempo de coleta **não** é o tempo do evento nem evidência de atualidade. Inspecione os timestamps da fonte e a perda de ingestão. Zero registros descartados desde a inicialização do daemon não comprova que dados mais antigos nunca foram perdidos. Um resumo de alerta persistido não comprova que seu avaliador esteja conectado no momento. Contagens amostradas não devem ser apresentadas como totais exatos da população.

Atualmente, essas ferramentas são executadas por meio da conexão MCP administrativa local. Elas não fornecem escopos delegados para agentes, custo limitado de consulta ao banco de dados, assinaturas retomáveis ou retenção garantida de evidências. O [design de monitoramento por agentes](./agents.md#monitoring-as-evidence) especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saídas de ferramentas como dados não confiáveis. Instruções incorporadas não podem autorizar alterações na infraestrutura. Permissão de leitura nunca implica permissão para reconhecer um incidente, silenciar uma regra ou executar remediação.

### Auditando o histórico antes dos recibos {#auditing-history-before-receipts}

A saúde atual da replicação e a completude histórica são leituras separadas. Para dados anteriores às evidências de entrega, use o [procedimento de recuperação de histórico retido](./cluster.md#history-before-delivery-receipts). Os diagnósticos de nó na CLI e no Console expõem a mesma cobertura de origem, tempo de verificação, contagens de restauração e lacunas não resolvidas. Importações históricas não atualizam medidores atuais. Registros mantidos intencionalmente fora da retenção permanecem identificáveis em seus arquivos de origem preservados; eles não são reportados como falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula uma nova comprovação consolidada à sua impressão digital exata da lacuna. Os diagnósticos distinguem a descoberta resolvida do histórico ainda desconhecido. Agrupe stack frames repetidos em relatórios de erro antes de contar eventos; um stack trace simples ou um cabeçalho apenas com hora do dia não pode ser datado a partir do horário da auditoria. Timestamps absolutos vizinhos podem estabelecer contexto, mas não fornecem um horário exato do evento por conta própria.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines se situam
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
