---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir logs, métricas, traces e sinais de saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A configuração base não exige uma implantação separada do Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
ajuste fazer e qual armazenamento inspecionar quando algo der
errado.

Verificado em `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ----- | ----------- | ------------- | --------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Journals privados de entrega em SQLite; arquivos por app; `logs` no PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL nos controllers, histórico em SQLite e outbox nos workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (probes de app/infra) + monitor de saúde do `OmnitronNodes` (frota) | janela deslizante no state-store / histórico de nós | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

O Titan PM instala a captura de saída antes da prontidão, inclusive para workers substituídos por um pool. Um leitor UTF-8 trata cada pipe desde a criação do processo até o EOF. Uma inicialização que falha não exige a existência de um `WorkerHandle` antes que a saída chegue ao armazenamento. Stdout e stderr de diferentes instâncias de processo são montados separadamente. O mesmo registro canônico alimenta os arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite`, no diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição de processos. Nenhuma remoção do mais antigo primeiro é aplicada a logs não confirmados. A recuperação verifica a inicialização do host e a identidade de início do processo gravador, não apenas seu PID. Ela revisita periodicamente registros inacabados, de modo que um backend anterior que morra após o handoff não os deixe retidos até outro reinício. Se o tempo de vida do gravador original não puder ser verificado, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um gravador ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de inicialização e um timestamp de nascimento capturado explicitamente em UTC. Timestamps legados não preservavam seu fuso horário: uma renderização alterada ou uma identidade mista legado/UTC não comprova que o gravador foi encerrado. Seus bytes inacabados permanecem pendentes até que o encerramento nativo ou uma mudança verificada na inicialização do host seja observada. Se a captura não conseguir gravar seu journal, o pipe é pausado e o mesmo quadro é tentado novamente. Monitore a disponibilidade de armazenamento: a contrapressão pode eventualmente bloquear uma aplicação que continue gravando em um pipe cheio.

Uma resposta do banco de dados só é confirmada depois que a transação envolvente realiza o commit. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` com logging. O SQLite persistente exige WAL com `FULL`/`EXTRA`, ou um journal de rollback em disco com `EXTRA`. As linhas locais de uma réplica e o outbox de replicação compartilham uma única transação. As novas tentativas mantêm os IDs originais; conteúdos conflitantes sob um ID existente são retidos e relatados, nunca sobrescritos.

Falhas de banco de dados e de outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas de conexão subjacentes de um `AggregateError` com mensagem vazia. Formas comuns de credenciais são ocultadas. Uma confirmação com falha rejeita a drenagem atual e mantém os mesmos registros para uma nova tentativa posterior; ela não entra em loop imediato durante a confirmação do owner ou o desligamento. O status de ingestão na CLI e o Console usam a mesma leitura e exibem separadamente falhas de ingestão, de journal local e de journal do owner. Um erro vazio relatado por um backend mais antigo ainda é tratado como falha, com um aviso explícito de que seus detalhes não estão disponíveis.

A projeção em arquivo tem sua própria confirmação. Antes de anexar, o journal registra a identidade do arquivo e o deslocamento original. Após uma falha, bytes completos correspondentes são aceitos uma única vez; uma anexação comprovadamente parcial é reproduzida novamente a partir desse deslocamento. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compressão são serializadas com as anexações. A retenção de arquivos pode remover arquivos históricos já confirmados de acordo com `maxSize`/`maxFiles`; ela não descarta registros pendentes de entrega.

### Tempo e mensagens multilinha {#time-and-multiline-messages}

- Uma mensagem estruturada mantém o timestamp fornecido. O PostgreSQL armazena microssegundos; o timestamp original também é preservado nos metadados de captura. A ordenação nunca fabrica segundos fracionários. A sequência de captura e os IDs estáveis são separados do tempo do evento.
- Mensagens não estruturadas carregam o horário da primeira leitura do pipe pelo processo pai. Esse é o tempo de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o tempo como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e stderr não estruturado contíguo são montados por processo/stream até o próximo limite estruturado ou 100 ms de ociosidade. Saídas arbitrárias em texto puro não têm um protocolo universal de delimitação de mensagens; use JSON estruturado delimitado por quebras de linha para obter limites exatos definidos pela aplicação.
- Um registro multilinha pendente é gravado no journal antes de ser considerado aceito. Um owner interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos encadeados; registros multilinha acima do limite mantêm uma referência de continuação. Os limites dos fragmentos são metadados explícitos, não texto descartado.
- Cabeçalhos formatados que exibem apenas a hora do dia exigem inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa timestamps retroativamente para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações standalone gravam em `logs/{app}/app.log`; aplicações de projeto gravam em `projects/{project}/{stack}/logs/{app}/app.log`. Registros error e fatal também vão para `error.log`. Arquivos JSON incluem metadados de captura `_omnitron`. O daemon grava em `logs/omnitron.log`. Os padrões continuam sendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; sobrescritas por aplicação usam `observability.logging`.

As guardas nativas de entrada cobrem importações e inicialização antes de o Titan estar disponível. Elas relatam de forma síncrona uma falha estruturada com horário UTC, ID, componente e stack para o stderr, e preservam um arquivo-fonte privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos por meio de seu journal durável com um checkpoint de importação atômico. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos-fonte como evidência; uma falha de armazenamento ainda pode deixar o stderr como o último destino disponível.

O tail em memória é uma visualização de conveniência limitada. O histórico no banco de dados, a entrega pendente durável e os arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo preenchida não é prova de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um orçamento padrão de cinco segundos,
configurável por meio de `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro em
andamento é concluído antes do fechamento do journal; o próximo registro é adiado quando o
orçamento expira. Isso limita a drenagem do backlog, não uma chamada de E/S travada do sistema
operacional. Registros adiados e intenções de anexação permanecem no SQLite e são reproduzidos
após a próxima inicialização com os mesmos IDs e deslocamentos. Chamadores concorrentes de descarte
aguardam a mesma conclusão. Isso evita que um grande backlog de arquivos derivados retenha
indefinidamente o recibo de encerramento do owner; isso não descarta nem confirma registros não
gravados. Uma chamada explícita a `flush()` fora do descarte ainda aguarda a projeção em arquivo.

### Journals do owner e do supervisor {#owner-and-supervisor-journals}

O owner de execução residente mantém a posse dos pools de workers mesmo quando o backend é substituído.
Seu stdout estruturado inclui motivos de substituição de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e encerramentos de processos. Reter
apenas o stderr faz com que esses eventos se percam, incluindo erros emitidos pelo logger JSON.

Jobs gerados do launchd retêm tanto stdout quanto stderr. No modo residente, o
owner grava em `$OMNITRON_HOME/execution/owner-service.log` e o guardian do backend
grava em `$OMNITRON_HOME/execution/supervisor.log` (no diretório de execução configurado,
quando sobrescrito). A renderização programática de unidades pode definir um
`stdoutLog` separado; caso contrário, ambos os fluxos compartilham `stderrLog`. Caminhos descartados,
relativos ou com caracteres de controle são recusados. Unidades geradas do systemd
direcionam explicitamente ambos os fluxos para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses journals nativos do supervisor são separados do arquivo de logs da aplicação
e de sua política de retenção. Aplique a eles a retenção de journal do host ou a rotação de arquivos.
Editar uma unidade instalada não reconecta os descritores de arquivo de um processo em execução.
Revise as definições antiga e nova, preserve o runtime original e a configuração privada
e agende um reinício controlado do owner; isso reinicia as aplicações do owner.
Um handoff apenas do backend mantém o logging do owner inalterado. Registros
já descartados por uma unidade mais antiga não podem ser reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (observação: o filtro de texto completo é `search`, não `grep`; pagine com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão 100) em ordem cronológica — faça polling para acompanhamento quase em tempo real |
| `getLogStats()` | Contagens exatas armazenadas e intervalo do arquivo; é uma consulta analítica, não um health check de polling |
| `getIngestionStats()` | Capacidade de captura, registros/bytes pendentes duráveis, erros do owner, último commit confirmado no banco e última falha de gravação; leve para polling |

`streamLogs` é uma chamada de "entradas recentes" adequada para polling, em vez de
uma assinatura push. `since` inclui o limite do seu timestamp; desduplique pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para inspecionar janelas históricas completas ou rajadas maiores do que o tail ao vivo.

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

A seção **Logs** do Console e `omnitron logs --status` usam a mesma leitura de `OmnitronLogs.getIngestionStats()`. O status descreve o backend conectado; selecionar um nó remoto na tabela de logs não transforma um contador local de ingestão em evidência remota. Inspecione os diagnósticos de replicação do nó para verificar o caminho de entrega remota.

`lastCommitAt` representa um commit bem-sucedido no banco de dados, não o timestamp do evento mais recente. `journal.pending` inclui registros aguardando entrega, e `journal.assembling` identifica mensagens que ainda estão sendo unidas. `ownerPending` é o backlog observado do owner. `lastError`, `ownerError` e os erros do journal explicam falhas; um zero em um backend indisponível ou mais antigo nunca substitui evidências. Os contadores descrevem o ciclo de vida deste coletor, não uma prova de que dados históricos nunca tenham sido perdidos.

`capture: legacy-owner` significa explicitamente que o owner em execução não possui o protocolo durável. Uma atualização apenas do backend não consegue corrigir seu antigo truncamento, seu backlog volátil de eventos ou a ausência de timestamps do pipe. Atualizar o owner exige um reinício aprovado das aplicações. Não use um backend legado com um owner novo como rollback silencioso: restaure um par owner/backend compatível, preservando todos os journals.

Antes de substituir um owner legado, salve o par exato de releases de owner/backend,
a configuração de supervisão, o inventário de aplicações, a configuração de reinício e os
backups online do SQLite. Prepare o candidato e o rollback com o mesmo fechamento de dependências.
Antes de parar as aplicações, leia suas declarações de bootstrap em processos isolados
usando o candidato, o executável Node real do host com seus argumentos de preload e
o diretório de trabalho do daemon. Uma verificação apenas de importação de pacote não exercita
o carregamento em processos filhos. Preloads de frameworks devem resolver a partir do runtime instalado
mesmo quando o daemon muda seu diretório de trabalho; preserve o diretório visto
pelas definições das aplicações.
Drene as aplicações de forma graciosa, pare ambos os supervisores, substitua o owner e o backend
como um único par revisado e, em seguida, restaure o inventário salvo e o estado de observação. Um reinício do owner
não consegue transferir pipes e worker threads existentes; ele exige uma janela controlada
de manutenção das aplicações, mesmo quando handoffs comuns do backend são transparentes.

Aceite a transição somente depois que a CLI e o Console relatarem captura durável, o banco de dados
confirmar uma transação, não houver erros do owner nem do journal e os registros pendentes estiverem
confirmados. Verifique a saúde das aplicações, o progresso de RPC/replicação e as identidades
imutáveis dos experimentos como checagens separadas. Apenas um processo em execução é insuficiente.
O rollback restaura o par de releases salvo e a configuração de supervisão, mantendo
todos os dados atuais e os journals de entrega; não restaure um snapshot antigo do banco de dados por cima de
gravações mais recentes. Registros históricos sem evidência original de captura mantêm essa
limitação após a atualização; seus timestamps originais não podem ser reconstruídos por meio de
rotulagem posterior.


As linhas compactas de log exibem o horário do evento; os metadados expandidos incluem o ID de captura, processo, stream, sequência, timestamp completo e base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos epoch para compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações de processo por meio do Titan. As amostras do worker entram no histórico local e no outbox de replicação em uma única transação SQLite. O controller busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e o Console leem os mesmos diagnósticos de armazenamento. Veja o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon usa os adaptadores SQL do Titan: PostgreSQL nos masters e
SQLite em daemons slave atualizados. As consultas de histórico do Console, os diagnósticos da CLI e o
indicador de saúde `metrics-storage` referem-se a esse mesmo armazenamento. Nenhuma segunda tabela de
métricas somente de escrita é mantida.

- Uma chamada de coleta local enfileira uma medição. `flush()` confirma que o
  armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()` retorna um
  recibo de gravação persistente ou rejeita.
- Um slave confirma atomicamente cada métrica e sua entrada no outbox de replicação. Sua
  fila pendente sobrevive à substituição do daemon e à reconexão com o banco de dados.
- Um master confirma atomicamente a métrica recebida e o resultado `sync_ingested`.
  Uma resposta ausente deixa a mesma entrada de origem pendente; a repetição retorna o
  resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos do nó de origem sobrevivem ao transporte. O registro
  Prometheus em tempo real é atualizado após a confirmação e não é o banco de dados de histórico.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo/detalhe exibido na
página Metrics do Console. Tanto a CLI quanto o Console interpretam `MetricsStorageStatus`
por meio de `metricsStorageReading(status, now?)` de
`@omnitron-dev/omnitron/metrics-storage-reading`, retornando `{ severity, summary, detail }`.
Ele distingue armazenamento persistente, volátil e desconhecido,
amostras/bytes enfileirados, gravações concluídas, erros, falhas de retenção (incluindo
passagens adiadas de vacuum/WAL/orçamento de tempo do PostgreSQL) e
perdas conhecidas. Os contadores de coleta/gravação descrevem a instância atual do MetricsService, incluindo
novas tentativas confirmadas. O histórico importado e os commits de replicação recebidos têm suas próprias
evidências; os contadores de recibos de replicação
mantêm sua época de rastreamento em disco. Uma chamada RPC bem-sucedida ou
uma fila vazia não substitui a confirmação do banco de dados.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` e os
índices do Titan por meio do ciclo de vida de migração baseado em Kysera existente no Omnitron. Para um
backend residente, prepare/aplique a transição de esquema aditiva revisada antes
da transferência; retenha seu runtime de rollback e recibo exatos. Não execute uma down migration
para reverter o backend. As atualizações de slave usam o inicializador de esquema SQLite local.
As aplicações não precisam de uma dependência direta do Kysera.

Recibos antigos não verificados são mantidos como evidência histórica. Uma atualização não pode
certificá-los. `omnitron --json node reconcile <node>` compara payloads de métricas
retidos com o banco de dados; `--restore` repara explicitamente amostras ausentes e
registra novas provas de confirmação. As declarações originais permanecem inalteradas. O Console e a CLI mostram
a verificação/restauração posterior separadamente; veja [limites de reconciliação e recuperação](./cluster.md#reconcile-historical-metric-receipts).
Uma atualização do master melhora imediatamente a confirmação para novas entregas; o produtor de
polling de origem só muda para o outbox atômico depois que seu backend for atualizado.

Os buffers de coleta comuns são limitados e voláteis antes da gravação. O padrão
é de 50.000 amostras / 16 MiB; o estouro é reportado, nunca confirmado como persistido.
O histórico de gráficos usa `monitoring.metrics.historyMaxAge` (padrão `7d`), passado para a
política de retenção do Titan. Por exemplo, `historyMaxAge: '24h'` mantém um dia. O
campo numérico legado `monitoring.metrics.retention` não controla o histórico SQL.
A limpeza do histórico de gráficos e a limpeza das entradas de
replicação entregues são operações separadas. Veja o [contrato de métricas do Titan](../titan/modules/metrics.mdx)
para chamadas duráveis, configurações de banco de dados, orçamentos de consulta e adaptadores de armazenamento opcionais.

### Lado do produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a
ponte interna do daemon que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC, eventos de supervisão
  de aplicações, resultados do reconciliador de infraestrutura) para o armazenamento na mesma
  cadência das métricas do lado da aplicação.
- Gera séries `omnitron_*` no nível do daemon junto com séries por
  aplicação.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um registro de aplicação em memória retém amostras naquele processo. Configure um adaptador de armazenamento persistente quando a aplicação precisar de seu próprio histórico retido. O [guia de métricas do Titan](../titan/modules/metrics.mdx) aborda o registro, a consulta e o descarregamento (flush) de amostras.

O daemon coleta amostras dos processos que supervisiona. Um worker grava amostras e entradas de replicação em uma única transação SQLite. O controller busca as entradas pela malha autenticada, confirma a evidência de entrega e confirma o recebimento para a origem. Use `omnitron --json metrics` e os diagnósticos de nó para inspecionar a persistência e o backlog de replicação. Origens mais antigas podem ter uma cobertura de evidências diferente.

### Lado de leitura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService` protegida por papéis
sobre o serviço de métricas do Titan. A aplicação web e a CLI usam os mesmos contratos.

Veja a [documentação do titan-metrics](../titan/modules/metrics.mdx) para a
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e operações de manutenção restritas.

### Endpoint de coleta Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um pequeno
servidor HTTP autônomo *junto* da superfície RPC, para que um
Prometheus existente possa coletar (scrape) o daemon diretamente:

- `GET /metrics` → exposição Prometheus em text/plain
  (`metrics.getPrometheusText()`, após atualizar os gauges por aplicação).
- `GET /healthz` (e `/health`) → `ok` para sondas de atividade (liveness probes).
- Qualquer outra coisa → 404; métodos diferentes de GET → 405.

A porta padrão é `httpPort + 3` (≈ `9803`); ela se vincula a
**`127.0.0.1` por padrão** para que os contadores agregados não fiquem
expostos em toda a rede. Para coletar remotamente, vincule a `0.0.0.0` **e**
defina um token bearer (`authToken`) — `/metrics` passa então a exigir
`Authorization: Bearer <token>` (comparado em tempo constante);
`/healthz` permanece público. Vincular a um endereço que não seja de loopback sem um token
registra um aviso bem visível.

Portanto, a linha de base "sem Prometheus separado para implantar" continua valendo —
mas, se você *realmente* executar o Prometheus, este é o endpoint para o qual apontá-lo,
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

Este é o instantâneo canônico de "o que todo mundo está usando" — usado pelos
blocos de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use a
aplicação web — `OmnitronMetrics` é um serviço hospedado pelo daemon, portanto
não pode ser alcançado por meio de `omnitron exec` (que tem como alvo serviços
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
| `queryTraces(filter)` | Filtra por serviço / operação / duração / tags / tempo |
| `getServiceMap()` | Grafo de chamadas derivado `service_a → service_b` |

O armazenamento é **baseado em Postgres**, não um buffer circular em memória:
`TraceCollectorService` armazena os spans em buffer de escrita (descarregando para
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
serviço RPC hospedado pelo daemon, e `omnitron exec` só alcança
serviços *dentro de uma aplicação gerenciada* (ele roteia pelo nome da aplicação) — portanto, a
API de traces é consumida pela página `/traces` da aplicação web, e não
pela CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnósticos](./diagnostics.md) descreve a captura de falhas, o estado de
recuperação na CLI e no Console e a entrega opcional por meio de notificações do Titan.
O indicador de runtime reporta falhas não resolvidas do daemon independentemente da saúde dos processos de aplicação
e da infraestrutura.

### Gramática e validação de regras de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

A avaliação do daemon, os formulários de regras do Console e `omnitron doctor` compartilham um único
módulo sem dependências, `@omnitron-dev/omnitron/alerts`, para que regras que o
avaliador não consegue analisar sejam rejeitadas antes da criação em vez de permanecerem
silenciosamente verdes.

As cinco formas de expressão aceitas (`ALERT_EXPRESSION_FORMS`, resumidas em
`ALERT_EXPRESSION_HELP`) são:

| Forma de expressão | Tipo de regra (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Verificação do status do processo da aplicação |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Limite de CPU ou memória (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (ou `==`) | `'health'` | Verificação de saúde do contêiner de infraestrutura |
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
atualização parcial (`OmnitronAlerts.updateRule`) para que campos omitidos permaneçam ausentes.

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
chave de origem para que os chamadores não a repitam nos campos de detalhes restantes.

### Verificar entrega de alerta a partir de um nó {#alert-drill}

O controller consegue exibir um incidente crítico de um worker remoto? Um
administrador pode enviar um incidente marcado como **TEST** pela malha inscrita.
Isso grava um evento real no histórico de Alerts. Escolha um nó remoto
registrado e use seu ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observação | O que ela estabelece |
| --- | --- |
| Um ticket emitido e um ID de evento | O worker enfileirou o teste. A entrega ainda está pendente. |
| Evidência confirmada | O controller verificou os recibos retidos para aquele evento. |
| Uma entrada de histórico resolvida correspondente | O teste aparece nos Alerts recentes do controller para aquele nó, com os horários originais de disparo e resolução. |

A CLI verifica todos os três estágios. Se atingir o tempo limite, retenha o ticket retornado
e qualquer evidência. Inspecione esse ticket com `OmnitronNodes.inspectAlertDrill`
antes de emitir outro simulado. Um novo comando cria outro incidente.
O resultado abrange o histórico de Alerts do controller. Verifique os canais de
notificação externos separadamente.

Adicione `--reconnect` somente em uma janela de manutenção com daemons ociosos. Essa opção
reconecta o link de gerenciamento do nó selecionado antes da entrega.

## Saúde {#health}

Dois níveis: **saúde de app/infra** (sondas sob demanda via
`OmnitronHealth`) e **saúde do nó** (disponibilidade entre
máquinas). Acima deles ficam os **indicadores titan-health**,
que consolidam o estado em tempo real para o resumo próprio de
`/health` do daemon.

### `OmnitronHealth` — sondagem ativa {#omnitronhealth--active-probing}

O `HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposto como `OmnitronHealth`) combina a saúde da aplicação no orquestrador com
sondas HTTP/TCP ativas. CLI, Console e ferramentas de agente leem esse serviço compartilhado:

- **Saúde da aplicação** — verificações de domínio retornadas pelo worker supervisionado.
  Uma verificação com falha ou RPC com falha permanece visível mesmo se o processo estiver online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um endpoint HTTP
  presumido quando fornecidas pela aplicação.
- **HTTP** — GET `/health` na porta publicada da aplicação; espera HTTP 200.
- **TCP** — conecta-se às portas publicadas dos serviços de infraestrutura declarados.
- **Vivacidade do processo** — reportada separadamente; não substitui verificações com falha.

Os hooks de saúde devem retornar `{ status, checks: [{ name, status, message }] }`.
Campos `details` personalizados não fazem parte desse contrato: coloque o motivo
acionável na `message` de uma verificação. Um hook que retorna apenas um veredito
degradado ou não saudável ainda faz o relatório agregado falhar. `omnitron --json health-check [app]`
retorna as mesmas verificações com um código de saída diferente de zero para um relatório
não saudável ou degradado.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` é um
indicador titan-health (nome `'apps'`) — **não** um sondador
de rede. Ele lê `orchestrator.list()` e classifica pelo *status
do processo*: `healthy` quando todos os apps gerenciados estão online, `degraded`
quando alguns travaram ou deram erro, `unhealthy` quando um app `critical`
está fora do ar. Ele alimenta o resumo `/health` agregado do daemon, não
o caminho de sonda HTTP/TCP por app acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é o
equivalente de infra (nome `'docker'`). Ele lê
`InfrastructureService.getState()` e agrega o `status` / `health`
reportado de cada contêiner gerenciado — ele próprio não
executa healthchecks do Docker nem recorre a uma sonda TCP; ele reporta
o estado em cache do serviço de infra.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda um app sob demanda |
| `checkApps()` | Sonda todos os apps |
| `checkInfrastructure()` | Sonda todos os contêineres de infra |
| `checkAll()` | Relatório completo de saúde da plataforma |

### Saúde do `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

Para nós da frota (registrados no `OmnitronNodes`), o
**health-monitor** é executado separadamente:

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
| `uptimeIntervalMs` | `86_400_000` (24h por segmento da barra de uptime) |

O histórico por nó é armazenado por 90 dias e exibido como as
**barras de uptime** verde/amarela/vermelha na aplicação web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Juntando tudo — o que o daemon armazena {#putting-it-together--what-the-daemon-stores}

O diretório de armazenamento padrão é `~/.omnitron/`; `OMNITRON_HOME` e configurações
explícitas de armazenamento podem realocá-lo. Arquivos selecionados são mostrados abaixo. Os nomes
das aplicações e os nomes dos arquivos rotacionados dependem da stack registrada e das configurações
de retenção.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locais, intenção de execução e estado
  - `application-logs.sqlite` — Diário durável de saída da aplicação
  - `backend-logs.sqlite` — Diário durável de saída do backend
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
  - `api/` — Exemplo de aplicação autônoma
    - `app.log` — Saída combinada da aplicação
    - `error.log` — Saída de erro
    - `app.log.1.gz` — Exemplo de arquivo retido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logs da aplicação do projeto e arquivos rotacionados
- `execution/` — Diários do owner residente e do guardian
- `secrets.enc` — Segredos criptografados do provedor de arquivos
:::

Logs, métricas e traces do controller persistem em seu banco de dados configurado. O histórico
do worker e a replicação pendente usam armazenamento SQLite local. Esses repositórios de consulta
são distintos dos diários privados de entrega; veja as descrições de pipeline
acima para entender sua semântica de efetivação e confirmação.

## Retenção {#retention}

| Sinal | Padrão de retenção |
| ----- | ------------------ |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por fluxo |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão de 14 dias; valor não positivo desativa a limpeza) |
| Logs não confirmados | Retidos no diário local até que ambos os destinos confirmem; nunca removidos pela retenção de arquivos/banco de dados |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão `7d`, varredura horária) |
| Histórico de métricas do Titan autônomo | `retention.maxAge` (padrão `7d`) |
| Traces (buffer de escrita) | enviados ao Postgres a cada 500 spans ou a cada 5 s |
| Traces (persistentes) | Postgres (`OmnitronDatabase`) — recorte/retenção na camada do BD |
| Histórico de saúde | `healthMonitor.retentionDays` (padrão de 90 dias) |
| Eventos de alerta | retenção por regra em `OmnitronAlerts` |

Ajuste a retenção de acordo com o orçamento de armazenamento; os padrões são sensatos
para frotas pequenas e médias.

## Conectando telemetria a partir dos seus apps {#wiring-telemetry-from-your-apps}

O stdout e o stderr de uma aplicação supervisionada já chegam à captura de logs do owner. Para adicionar métricas específicas da aplicação, registre o módulo de métricas e escolha o armazenamento com base na retenção necessária. Este exemplo usa um registro local ao processo.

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

As métricas de processo do daemon e a replicação funcionam de forma independente desse registro. Para verificações de prontidão específicas do app, configure a [saúde do Titan](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métricas com alta cardinalidade.** `userId` como rótulo
  multiplica a contagem de séries pela contagem de usuários. Use faixas / níveis,
  não IDs por entidade.
- **Tratar um tail de arquivo como um recibo de persistência.** `--file` oferece suporte a filtros e recuperação offline, mas um tail limitado não comprova entrega ao banco de dados nem cobertura histórica completa. Verifique `logs --status` e a janela de histórico solicitada.
- **Nenhuma retenção no repositório persistente de métricas.** O disco enche;
  as consultas ficam lentas. O padrão `'7d'` é sensato.
- **Rastrear cada span com amostragem de 100%.** O volume derruba o
  daemon. Use amostragem na cabeça no produtor (o titan-tracing possui
  amostradores integrados).
- **Endpoint HTTP de saúde personalizado que consulta o banco de dados a
  cada sonda.** Sondas de saúde rodam a cada 15 s — isso gera muitas
  consultas inúteis. Use um resumo de saúde em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Ela
  agrega entre apps; se você precisar de dados em tempo real por app,
  consulte `OmnitronMetrics.querySeries` com o filtro adequado.

## Consultas limitadas e evidências para agentes {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da construção do SQL, portanto consumidores de CLI, Console e RPC compartilham os limites: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, níveis/timestamps válidos, intervalos de tempo ordenados e strings/rótulos limitados. Esses limites de entrada por si só não impõem um prazo de execução no banco de dados. Prefira uma aplicação e janela de tempo estreitas em vez de paginação com offset profundo.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivos arquivados nem sondas de saúde ativas |
| `metrics.series` | 1–8 aplicações e nomes de métricas explícitos, uma janela positiva de até 24 horas, agregação 1m/5m/15m/1h, no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas disparando; não os reconhece nem silencia |

Cada fonte reporta `available`, `unavailable` ou `limited`, com tempo de coleta e duração. Uma fonte com falha ou acima do tamanho torna a resposta combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um prazo de diagnóstico de cinco segundos; o transporte subjacente ainda detém o cancelamento da RPC. Uma fonte acima do tamanho é retida com uma solicitação para restringir o escopo, em vez de ser apresentada como um subconjunto completo.

O tempo de coleta **não** é tempo de evento nem evidência de atualidade. Inspecione os timestamps das fontes e a perda de ingestão. Zero registros descartados desde a inicialização do daemon não comprova que dados mais antigos nunca foram perdidos. Um resumo de alerta persistido não comprova que seu avaliador esteja conectado no momento. Contagens amostradas não devem ser apresentadas como totais exatos da população.

Essas ferramentas atualmente são executadas por meio da conexão MCP administrativa local. Elas não fornecem escopos delegados para agentes, custo limitado de consulta ao banco de dados, assinaturas retomáveis nem retenção garantida de evidências. O [design de monitoramento para agentes](./agents.md#monitoring-as-evidence) especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saída de ferramentas como dados não confiáveis. Instruções incorporadas não podem autorizar alterações de infraestrutura. Permissão de leitura nunca implica permissão para reconhecer um incidente, silenciar uma regra ou executar remediação.

### Auditando histórico antes dos recibos {#auditing-history-before-receipts}

A saúde atual da replicação e a completude histórica são leituras separadas.
Para dados anteriores às evidências de entrega, use o [procedimento de recuperação
de histórico retido](./cluster.md#history-before-delivery-receipts). Os diagnósticos de nó na CLI
e no Console expõem a mesma cobertura de fontes, tempo de verificação, contagens
de restauração e lacunas não resolvidas. Importações históricas não atualizam medidores atuais.
Registros intencionalmente fora da retenção permanecem identificáveis em seus arquivos
de origem preservados; eles não são reportados como uma falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula uma nova prova confirmada à
sua impressão digital exata da lacuna. Os diagnósticos distinguem a descoberta resolvida do
histórico ainda desconhecido. Agrupe stack frames repetidos em relatórios de erro antes de
contar eventos; um stack trace simples ou um cabeçalho apenas com hora do dia não pode ser datado
a partir do momento da auditoria. Timestamps absolutos vizinhos podem estabelecer contexto, mas
não fornecem um tempo exato de evento por conta própria.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines se encontram
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
