---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e sinais de saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir logs, métricas, traces e sinais de saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A configuração base não exige uma implantação separada de Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
parâmetro ajustar e qual armazenamento inspecionar quando algo der
errado.

Verificado em `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ------ | ----- | ------- | -------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Journals privados de entrega em SQLite; arquivos por aplicação; tabela `logs` no PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL em controladores, histórico e outbox em SQLite nos workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (sondas de aplicação/infra) + monitor de saúde do `OmnitronNodes` (frota) | janela deslizante no state-store / histórico de nós | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

O Titan PM instala a captura de saída antes do estado de prontidão, inclusive para workers substituídos por um pool. Um único leitor UTF-8 processa cada pipe da inicialização até EOF. Uma falha de inicialização não exige que exista um `WorkerHandle` para que a saída chegue ao armazenamento. Stdout e stderr de instâncias de processo diferentes são montados separadamente. O mesmo registro canônico alimenta os arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite` sob o diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição de processos. Nenhuma remoção do mais antigo primeiro é aplicada a logs não confirmados. A recuperação verifica o boot do host e a identidade de início de processo do escritor, não apenas o PID. Ela revisita periodicamente registros inacabados, de modo que um backend anterior que encerre após a transferência não os deixe retidos até outro reinício. Se o tempo de vida do escritor original não puder ser verificado, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um escritor ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de boot e um timestamp de criação capturado explicitamente em UTC. Timestamps legados não preservavam o fuso horário: uma formatação alterada ou uma identidade mista legado/UTC não prova que o escritor encerrou. Seus bytes inacabados permanecem pendentes até que o encerramento nativo ou uma mudança verificada no boot do host seja observada. Se a captura não conseguir gravar no journal, o pipe é pausado e o mesmo frame é reenviado. Monitore a disponibilidade de armazenamento: a contrapressão pode acabar bloqueando uma aplicação que continue escrevendo em um pipe cheio.

Uma resposta do banco de dados só é confirmada depois que a transação que a envolve faz commit. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` com registro em WAL (logged). O SQLite persistente exige WAL com `FULL`/`EXTRA`, ou um rollback journal em disco com `EXTRA`. As linhas locais de um slave e o outbox de replicação compartilham uma única transação. Novas tentativas preservam os IDs originais; conteúdo conflitante sob um ID existente é retido e relatado, nunca sobrescrito.

Falhas de banco de dados e de outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas de conexão subjacentes de um `AggregateError` com mensagem vazia. Formatos comuns de credenciais são ocultados. Uma confirmação com falha rejeita a drenagem atual e retém os mesmos registros para uma nova tentativa posterior; ela não entra em loop imediatamente durante a confirmação do proprietário ou o desligamento. O status de ingestão da CLI e o Console usam a mesma leitura e exibem separadamente as falhas de ingestão, do journal local e do journal do proprietário. Um erro vazio relatado por um backend mais antigo continua sendo uma falha, com um aviso explícito de que seus detalhes não estão disponíveis.

A projeção em arquivo tem sua própria confirmação. Antes de anexar, o journal registra a identidade do arquivo e o offset original. Após uma falha, bytes completos correspondentes são aceitos uma única vez; uma anexação parcial comprovada é reproduzida novamente a partir desse offset. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compressão são serializadas junto com as anexações. A retenção de arquivos pode remover arquivos históricos confirmados conforme `maxSize`/`maxFiles`; ela não remove registros de entrega pendentes.

### Tempo e mensagens multilinha {#time-and-multiline-messages}

- Uma mensagem estruturada mantém o timestamp fornecido. O PostgreSQL armazena microssegundos; o timestamp original também é preservado nos metadados de captura. A ordenação nunca fabrica frações de segundo. A sequência de captura e os IDs estáveis são separados do horário do evento.
- Mensagens não estruturadas carregam o horário da primeira leitura do pipe feita pelo processo pai. Esse é o horário de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o horário como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e stderr não estruturado contíguo são agrupados por processo/stream até o próximo limite estruturado ou 100 ms de ociosidade. A saída arbitrária em texto simples não tem um protocolo universal de limites de mensagem; use JSON estruturado delimitado por quebra de linha para limites exatos definidos pela aplicação.
- Um registro multilinha pendente é gravado no journal antes de ser considerado aceito. Um proprietário interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos vinculados; registros multilinha grandes demais preservam uma referência de continuação. Os limites de fragmento são metadados explícitos, não texto descartado.
- Cabeçalhos formatados que trazem apenas a hora do dia exigem uma inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa timestamps retroativamente para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações standalone gravam em `logs/{app}/app.log`; aplicações de projeto gravam em `projects/{project}/{stack}/logs/{app}/app.log`. Registros de erro e fatais também vão para `error.log`. Arquivos JSON incluem metadados de captura `_omnitron`. O daemon grava em `logs/omnitron.log`. Os padrões permanecem `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; substituições por aplicação usam `observability.logging`.

Proteções de entrada nativas cobrem importações e inicialização antes de o Titan estar disponível. Eles relatam de forma síncrona uma falha estruturada com horário UTC, ID, componente e stack para stderr, e preservam um arquivo-fonte privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos por meio de seu journal durável com um checkpoint de importação atômico. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos-fonte como evidência; uma falha de armazenamento ainda pode deixar stderr como o único destino final disponível.

O tail em memória é uma visualização limitada de conveniência. O histórico do banco de dados, a entrega pendente durável e os arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo cheia não é evidência de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um limite padrão de cinco segundos,
configurável por meio de `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro em
andamento é concluído antes do fechamento do journal; o próximo registro é adiado quando o
tempo expira. Isso limita a drenagem do backlog, não uma chamada de I/O travada do sistema
operacional. Registros adiados e intenções de anexação permanecem no SQLite e são reproduzidos
novamente na próxima inicialização com os mesmos IDs e offsets. Chamadores concorrentes de
descarte aguardam a mesma conclusão. Isso evita que um grande backlog de arquivos derivados
segure indefinidamente o recibo de desligamento do proprietário; isso não descarta nem
confirma registros não gravados. Um `flush()` explícito fora do descarte ainda aguarda a projeção em arquivo.

### Journals do owner e do supervisor {#owner-and-supervisor-journals}

O owner de execução residente controla os pools de workers mesmo quando o backend é substituído.
Seu stdout estruturado inclui os motivos de substituição de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e as saídas de processo. Reter
apenas o stderr perde esses eventos, incluindo erros emitidos pelo logger JSON.

Os jobs gerados do launchd retêm tanto stdout quanto stderr. No modo residente, o
owner grava em `$OMNITRON_HOME/execution/owner-service.log` e o guardian do backend
em `$OMNITRON_HOME/execution/supervisor.log` (no diretório de execução configurado,
quando sobrescrito). A renderização programática de unidades pode definir um
`stdoutLog` separado; caso contrário, ambos os fluxos compartilham `stderrLog`. Caminhos
descartados, relativos e com caracteres de controle são recusados. Unidades geradas para o systemd
encaminham explicitamente ambos os fluxos para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses journals nativos do supervisor são separados do arquivo de logs da aplicação
e de sua política de retenção. Aplique a eles a retenção do journal do host ou a rotação de arquivos.
Editar uma unidade instalada não reconecta os descritores de arquivo de um processo em execução.
Revise as definições antigas e novas, preserve o runtime original e a configuração
privada e agende uma reinicialização controlada do owner; ela reinicia as aplicações
do owner. Uma transição apenas do backend deixa o registro de logs do owner inalterado. Registros
já descartados por uma unidade anterior não podem ser reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (observação: o filtro de texto completo é `search`, não `grep`; pagine com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão: 100) em ordem cronológica — faça polling para acompanhamento quase em tempo real |
| `getLogStats()` | Contagens armazenadas exatas e intervalo do arquivo; uma consulta analítica, não uma verificação de saúde por polling |
| `getIngestionStats()` | Capacidade de captura, registros/bytes pendentes duráveis, erros do owner, último commit confirmado no banco de dados e última falha de gravação; de baixo custo para polling |

`streamLogs` é uma chamada de "entradas recentes" adequada para polling, em vez de
uma assinatura push. `since` inclui seu limite de timestamp; elimine duplicatas pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para inspecionar janelas históricas completas ou picos maiores que o tail ao vivo.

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

A seção **Logs** do Console e `omnitron logs --status` usam a mesma leitura de `OmnitronLogs.getIngestionStats()`. Arquivos locais de stdout/stderr de inicialização também podem ser lidos por meio de `OmnitronLogs.readLocalLaunchLogs(...)`. O status descreve o backend conectado; selecionar um nó remoto na tabela de logs não transforma um contador local de ingestão em evidência remota. Inspecione os diagnósticos de replicação do nó para verificar o caminho de entrega remota.

`lastCommitAt` é um commit bem-sucedido no banco de dados, não o timestamp do evento mais recente. `journal.pending` inclui registros aguardando entrega, e `journal.assembling` identifica mensagens que ainda estão sendo montadas. `ownerPending` é o backlog observado do owner. `lastError`, `ownerError` e os erros do journal explicam falhas; um zero em um backend indisponível ou mais antigo nunca substitui evidências. Os contadores descrevem o tempo de vida deste coletor e não provam que dados históricos nunca foram perdidos.

`capture: legacy-owner` significa explicitamente que o owner em execução não possui o protocolo durável. Uma atualização apenas do backend não consegue corrigir seu truncamento antigo, o backlog volátil de eventos nem os timestamps de pipe ausentes. Atualizar o owner exige uma reinicialização aprovada da aplicação. Não use um backend legado com um novo owner como rollback silencioso: restaure um par correspondente de owner e backend, preservando todos os journals.

Antes de substituir um owner legado, salve o par exato de releases de owner e backend,
a configuração de supervisão, o inventário de aplicações, a configuração de reinicialização e backups
SQLite online. Prepare o candidato e o rollback com o mesmo fechamento de dependências.
Antes de parar as aplicações, leia suas declarações de bootstrap em processos isolados
usando o candidato, o executável Node real do host e seus argumentos de preload, além do
diretório de trabalho do daemon. Apenas uma verificação de importação de pacote não exercita
o carregamento em processos filhos. Os preloads de framework devem ser resolvidos a partir do runtime instalado
mesmo quando o daemon altera seu diretório de trabalho; preserve o diretório visto
pelas definições de aplicação.
Drene as aplicações de forma graciosa, pare ambos os supervisores, substitua o owner e o backend
como um único par revisado e, em seguida, restaure o inventário e o estado de watch salvos. Uma reinicialização
do owner não consegue transferir pipes e threads de worker existentes; ela precisa de uma janela controlada
de manutenção da aplicação mesmo quando transições comuns do backend ocorrem sem interrupções.

Aceite a transição somente depois que a CLI e o Console reportarem captura durável, o banco de dados
registrar um commit confirmado, não houver erros de owner ou de journal e os registros pendentes forem
confirmados. Verifique a saúde das aplicações, o progresso de RPC/replicação e as identidades
imutáveis de experimento como verificações separadas. Apenas um processo em execução é insuficiente.
O rollback restaura o par de releases e a configuração de supervisão salvos, preservando
todos os dados atuais e os journals de entrega; não restaure um snapshot antigo do banco de dados sobre
gravações mais recentes. Registros históricos sem evidência original de captura mantêm essa
limitação após a atualização; seus timestamps originais não podem ser reconstruídos
apenas alterando seus rótulos.


As linhas compactas de log exibem o horário do evento; os metadados expandidos incluem o ID de captura, o processo, o fluxo, a sequência, o timestamp completo e a base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos epoch por compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações dos processos por meio do Titan. As amostras dos workers entram no histórico local e na caixa de saída de replicação em uma única transação SQLite. O controlador busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e o Console leem os mesmos diagnósticos de armazenamento. Consulte o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon usa os adaptadores SQL do Titan: PostgreSQL nos nós mestres e
SQLite nos daemons slave atualizados. As consultas de histórico no Console, os diagnósticos da CLI e o
indicador de saúde `metrics-storage` referem-se a esse mesmo armazenamento. Nenhuma segunda tabela de
métricas somente de escrita é mantida.

- Uma chamada local de coleta enfileira uma medição. `flush()` confirma que o
  armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()` retorna um
  comprovante de commit persistente ou rejeita a chamada.
- Um nó slave realiza o commit de cada métrica e de sua entrada na caixa de saída de replicação de forma atômica. Sua
  fila pendente sobrevive à substituição do daemon e à reconexão do banco de dados.
- Um nó mestre realiza o commit da métrica recebida e do resultado `sync_ingested` de forma atômica.
  Uma resposta ausente mantém a mesma entrada de origem pendente; a repetição retorna o
  resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos do nó de origem são preservados no transporte. O registro ativo
  do Prometheus é atualizado após o commit e não constitui o banco de dados de histórico.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo/detalhe exibido na
página de Métricas do Console. Tanto a CLI quanto o Console interpretam `MetricsStorageStatus`
por meio de `metricsStorageReading(status, now?)` de
`@omnitron-dev/omnitron/metrics-storage-reading`, retornando `{ severity, summary, detail }`.
A função distingue armazenamentos persistentes, voláteis e desconhecidos,
amostras/bytes enfileirados, gravações concluídas, erros, falhas de retenção (incluindo
execuções adiadas de vacuum/WAL/orçamento de tempo do PostgreSQL) e
perdas conhecidas. Os contadores de coleta/gravação descrevem a instância atual de MetricsService, incluindo
novas tentativas confirmadas. O histórico importado e os commits de replicação recebidos têm suas próprias
evidências; os contadores de comprovantes de replicação mantêm sua época de rastreamento em disco. Uma chamada RPC bem-sucedida ou
uma fila vazia não substitui a confirmação do banco de dados.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` e os índices do Titan
por meio do ciclo de vida de migrações existente do Omnitron baseado em Kysera. Para um
backend residente, prepare/aplique a transição aditiva de esquema revisada antes da
transferência; mantenha seu runtime exato de rollback e seu comprovante. Não execute uma migração de reversão (down migration)
para reverter o backend. As atualizações de nós slave usam o inicializador local de esquema SQLite.
As aplicações não precisam de uma dependência direta do Kysera.

Comprovantes antigos não verificados são mantidos como evidência histórica. Uma atualização não pode
certificá-los. `omnitron --json node reconcile <node>` compara os payloads de métricas retidos
com o banco de dados; `--restore` repara explicitamente as amostras ausentes e
registra novas provas de commit. As declarações originais permanecem inalteradas. O Console e a CLI exibem
verificações/restaurações posteriores separadamente; consulte [limites e recuperação da reconciliação](./cluster.md#reconcile-historical-metric-receipts).
Uma atualização de nó mestre melhora imediatamente a confirmação para novas entregas; o produtor de
polling de origem passa a usar a caixa de saída atômica somente após a atualização de seu backend.

Os buffers comuns de coleta são limitados e voláteis antes do commit. O padrão
é de 50.000 amostras / 16 MiB; o transbordamento é relatado e nunca confirmado como persistido.
O histórico de gráficos usa `monitoring.metrics.historyMaxAge` (padrão `7d`), passado para
a política de retenção do Titan. Por exemplo, `historyMaxAge: '24h'` mantém um dia. O
campo numérico legado `monitoring.metrics.retention` não controla o histórico SQL.
A limpeza do histórico de gráficos e a limpeza de entradas de
replicação entregues são operações separadas. Consulte o [contrato de métricas do Titan](../titan/modules/metrics.mdx)
para chamadas duráveis, configurações de banco de dados, orçamentos de consulta e adaptadores de armazenamento opcionais.

### Lado produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a
ponte interna do daemon que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC, eventos de
  supervisão de aplicações, resultados do reconciliador de infraestrutura) para o armazenamento na mesma
  cadência das métricas das aplicações.
- Gera séries `omnitron_*` em nível de daemon junto com as séries por
  aplicação.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um registro em memória da aplicação retém amostras nesse processo. Configure um adaptador de armazenamento persistente quando a aplicação precisar do próprio histórico retido. O [guia de métricas do Titan](../titan/modules/metrics.mdx) cobre o registro, a consulta e a descarga (flush) de amostras.

O daemon coleta amostras dos processos que supervisiona. Um worker grava amostras e entradas de replicação em uma única transação SQLite. O controlador busca as entradas pela malha autenticada, realiza o commit das evidências de entrega e confirma o recebimento à origem. Use `omnitron --json metrics` e os diagnósticos de nó para inspecionar a persistência e a fila acumulada de replicação. Origens mais antigas podem ter uma cobertura de evidências diferente.

### Lado leitor — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService`, protegida por funções (roles),
sobre o serviço de métricas do Titan. A aplicação web e a CLI usam os mesmos contratos.

Consulte a [documentação de titan-metrics](../titan/modules/metrics.mdx) para a
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e operações restritas de manutenção.

### Endpoint de coleta Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um pequeno
servidor HTTP independente *ao lado* da superfície RPC, para que um
Prometheus existente possa coletar dados do daemon diretamente:

- `GET /metrics` → exposição Prometheus em text/plain
  (`metrics.getPrometheusText()`, após atualizar os gauges por aplicação).
- `GET /healthz` (e `/health`) → `ok` para sondas de liveness.
- Qualquer outra rota → 404; métodos diferentes de GET → 405.

A porta padrão é `httpPort + 3` (≈ `9803`); o servidor faz bind em
**`127.0.0.1` por padrão** para que os contadores agregados não fiquem
expostos em toda a rede. Para coletar remotamente, faça bind em `0.0.0.0` **e**
defina um token bearer (`authToken`) — `/metrics` passará a exigir
`Authorization: Bearer <token>` (comparado em tempo constante);
`/healthz` permanece público. Fazer bind fora do loopback sem um token
registra um aviso enfático no log.

Assim, a premissa de "não precisar implantar um Prometheus separado" continua válida —
mas, se você *realmente* executar o Prometheus, este é o endpoint para o qual deve
apontá-lo, em vez do caminho de leitura RPC.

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

Este é o snapshot canônico de "o que cada serviço está usando" — usado pelos
blocos de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use a
aplicação web — `OmnitronMetrics` é um serviço hospedado pelo daemon, portanto
não pode ser acessado por meio de `omnitron exec` (que direciona chamadas a serviços
executados dentro de uma aplicação gerenciada).

## Rastreamentos {#traces}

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
| `ingestSpan(span)` | Envia um único span |
| `ingestBatch({spans})` | Envia vários spans |
| `getTrace({traceId})` | Obtém um trace (todos os seus spans) |
| `queryTraces(filter)` | Filtra por serviço / operação / duração / tags / tempo |
| `getServiceMap()` | Grafo de chamadas derivado `service_a → service_b` |

O armazenamento é **baseado em Postgres**, não um buffer circular em memória:
`TraceCollectorService` armazena spans em buffer de escrita (gravando em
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

Não existe um comando `omnitron traces` dedicado. `OmnitronTraces` é um
serviço RPC hospedado pelo daemon, e `omnitron exec` só alcança
serviços *dentro de uma aplicação gerenciada* (ele roteia pelo nome da aplicação) — portanto, a
API de traces é consumida pela página `/traces` da aplicação web, e não
pela CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnóstico](./diagnostics.md) descreve a captura de falhas, o estado de
recuperação na CLI e no Console e a entrega opcional por meio das notificações do Titan.
O indicador de runtime relata falhas não resolvidas do daemon de forma independente da saúde dos
processos das aplicações e da infraestrutura.

### Gramática e validação de regras de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

A avaliação do daemon, os formulários de regras do Console e `omnitron doctor` compartilham um único
módulo sem dependências, `@omnitron-dev/omnitron/alerts`, para que regras que o
avaliador não consegue analisar sejam rejeitadas antes da criação em vez de permanecerem
silenciosamente verdes.

As cinco formas de expressão aceitas (`ALERT_EXPRESSION_FORMS`, resumidas em
`ALERT_EXPRESSION_HELP`) são:

| Forma de expressão | Tipo de regra (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Verificação de status do processo da aplicação |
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
atualização parcial (`OmnitronAlerts.updateRule`) para que os campos omitidos permaneçam ausentes.
`@omnitron-dev/omnitron/alerts` também exporta `ALERT_QUERY_LIMIT`, o limite compartilhado
usado pelas consultas de listagem de alertas no daemon e no Console. Atualizações e
exclusões de regras aceitam um `expectedRevision` opcional (`AlertRuleTarget`) para proteger
contra edições concorrentes, enquanto `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizam recibos privados de leitura.

### Resultados de linhas de auditoria — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e a visualização de Auditoria do Console compartilham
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
nenhum dos dois é registrado). `outcomeReason` extrai `details.notUp` para linhas `'partial'`
e `details.error` / `details.message` para linhas `'failed'`, junto com a
chave de origem para que os chamadores não a repitam nos demais campos de detalhes.

### Verificar a entrega de alertas a partir de um nó {#alert-drill}

O controlador consegue exibir um incidente crítico originado de um worker remoto? Um
administrador pode enviar um incidente marcado como **TEST** pela malha registrada.
Isso grava um evento real no histórico de Alertas. Escolha um nó remoto
registrado e use seu ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observação | O que ela comprova |
| --- | --- |
| Um ticket emitido e um ID de evento | O worker enfileirou o teste. A entrega ainda está pendente. |
| Evidência confirmada | O controlador verificou os comprovantes retidos para esse evento. |
| Uma entrada de histórico resolvida correspondente | O teste aparece nos Alertas recentes do controlador para esse nó, com os horários originais de disparo e de resolução. |

A CLI verifica todas as três etapas. Se o tempo limite for atingido, mantenha o ticket retornado
e qualquer evidência. Inspecione esse ticket com `OmnitronNodes.inspectAlertDrill`
antes de executar outra simulação. Um novo comando cria outro incidente.
O resultado cobre o histórico de Alertas do controlador. Verifique os canais externos de
notificação separadamente.

Adicione `--reconnect` somente em uma janela de manutenção com daemons ociosos. Essa opção
reconecta o link de gerenciamento do nó selecionado antes da entrega.

## Saúde {#health}

Dois níveis: **saúde de aplicação/infra** (verificações sob demanda via
`OmnitronHealth`) e **saúde de nó** (disponibilidade entre máquinas). Acima
deles ficam os **indicadores titan-health**, que consolidam o estado em tempo
real para o resumo `/health` do próprio daemon.

### `OmnitronHealth` — verificação ativa {#omnitronhealth--active-probing}

O `HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposto como `OmnitronHealth`) combina a saúde das aplicações do orquestrador
com verificações ativas de HTTP/TCP. A CLI, o Console e as ferramentas de
agentes leem esse serviço compartilhado:

- **Saúde da aplicação** — verificações de domínio retornadas pelo worker
  supervisionado. Uma verificação com falha ou uma RPC com falha permanece
  visível mesmo que o processo esteja online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um
  endpoint HTTP presumido quando fornecidas pela aplicação.
- **HTTP** — GET em `/health` na porta publicada da aplicação; espera HTTP 200.
- **TCP** — conecta-se às portas publicadas dos serviços de infraestrutura
  declarados.
- **Vitalidade do processo** — reportada separadamente; não substitui
  verificações com falha.

Os hooks de saúde devem retornar `{ status, checks: [{ name, status, message }] }`.
Campos `details` personalizados não fazem parte desse contrato: coloque o
motivo acionável no `message` de uma verificação. Um hook que retorna apenas um
veredito degradado ou não saudável ainda faz com que o relatório agregado falhe.
`omnitron --json health-check [app]` retorna as mesmas verificações com código
de saída diferente de zero para um relatório não saudável ou degradado.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` é um indicador
titan-health (nome `'apps'`) — **não** um verificador de rede. Ele lê
`orchestrator.list()` e classifica pelo *status do processo*: `healthy` quando
todas as aplicações gerenciadas estão online, `degraded` quando algumas travaram
ou estão com erro e `unhealthy` quando uma aplicação `critical` está fora do ar.
Ele alimenta o resumo agregado `/health` do daemon, não o caminho de
verificação HTTP/TCP por aplicação descrito acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é o equivalente para
infraestrutura (nome `'docker'`). Ele lê `InfrastructureService.getState()` e
agrega o `status` / `health` reportado de cada contêiner gerenciado — ele não
executa verificações de saúde do Docker por conta própria nem recorre a uma
verificação TCP; ele reporta o estado em cache do serviço de infraestrutura.

### RPC de `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica uma aplicação sob demanda |
| `checkApps()` | Verifica todas as aplicações |
| `checkInfrastructure()` | Verifica todos os contêineres de infraestrutura |
| `checkAll()` | Relatório completo de saúde da plataforma |

### Saúde de `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

Para nós da frota (registrados em `OmnitronNodes`), o **health-monitor** é
executado separadamente:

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

O histórico por nó é armazenado por 90 dias e exibido como as **barras de
disponibilidade** verde/amarela/vermelha na aplicação web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Visão geral — o que o daemon armazena {#putting-it-together--what-the-daemon-stores}

O diretório de armazenamento padrão é `~/.omnitron/`; `OMNITRON_HOME` e
configurações explícitas de armazenamento podem realocá-lo. Os arquivos
selecionados são exibidos abaixo. Os nomes de aplicações e os nomes de arquivos
rotacionados dependem da stack registrada e das configurações de retenção.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locais, cofre de segredos criptografado (`state_kv`), intenção e estado de execução
  - `application-logs.sqlite` — Diário durável de saída das aplicações
  - `backend-logs.sqlite` — Diário durável de saída do backend
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
  - `api/` — Exemplo de aplicação independente
    - `app.log` — Saída combinada da aplicação
    - `error.log` — Saída de erros
    - `app.log.1.gz` — Exemplo de arquivo compactado retido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logs da aplicação do projeto e arquivos rotacionados
- `execution/` — Diários do owner residente e do guardian
- `secrets.enc` — Arquivo legado de importação única (migrado para `daemon-state.db` e removido no primeiro carregamento)
:::

Os logs, métricas e traces do controller persistem no banco de dados
configurado. O histórico do worker e a replicação pendente usam armazenamento
SQLite local. Esses repositórios de consulta são distintos dos diários privados
de entrega; consulte as descrições de pipeline acima para entender sua
semântica de commit e confirmação.

## Retenção {#retention}

| Sinal | Retenção padrão |
| ------ | ----------------- |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por fluxo |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão de 14 dias; valores não positivos desativam a limpeza) |
| Logs não confirmados | Retidos no diário local até que ambos os destinos confirmem; nunca removidos pela retenção de arquivo/banco de dados |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão `7d`, varredura horária) |
| Histórico de métricas do Titan independente | `retention.maxAge` (padrão `7d`) |
| Traces (buffer de escrita) | descarregado para o Postgres a cada 500 spans ou a cada 5 s |
| Traces (persistente) | Postgres (`OmnitronDatabase`) — corte/retenção na camada do banco de dados |
| Histórico de saúde | `healthMonitor.retentionDays` (padrão de 90 dias) |
| Eventos de alerta | conforme a retenção por regra do `OmnitronAlerts` |

Ajuste a retenção para corresponder ao orçamento de armazenamento; os padrões
são adequados para frotas pequenas e médias.

### Redefinição do histórico de telemetria {#resetting-telemetry-history}

Quando as tabelas de telemetria do controller ficam grandes ou inchadas, o
`omnitron doctor` verifica a linha retida mais antiga em `public.logs` e
`public.metrics_samples` e orienta os administradores a realizar uma redefinição
com revisão prévia. A limpeza de `metrics`, `logs` ou `both` pode ser executada
separadamente por administradores via
[`omnitron telemetry reset`](./cli.md#telemetry-reset), pela ação **Redefinir
histórico** nas páginas [Métricas](./console.md#metrics) e
[Logs](./console.md#logs) do Console ou pelo serviço RPC `OmnitronTelemetry`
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

A redefinição é executada apenas em um controller PostgreSQL com armazenamento
de auditoria ativado. Cada prévia é de uso único, expira após 2 minutos (120
segundos) e fica vinculada a `userId`, `sessionId`, `scope` do chamador, ao
horário de inicialização do banco de dados e aos identificadores das
tabelas-alvo (`ONLY public.metrics_samples` e `ONLY public.logs`, verificadas
como tabelas comuns sem herança, gatilhos de truncate nem chaves estrangeiras
de entrada). A confirmação é executada dentro de uma única transação
(`lock_timeout = '1s'`, `statement_timeout = '15s'`) que verifica novamente a
sessão administrativa ativa, executa
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra o evento de auditoria
`telemetry.reset` com `beforeBytes` e `afterBytes`.

Registros de auditoria, comprovantes de sincronização, arquivos de log locais,
backups e bancos de dados remotos permanecem intactos. Como a ingestão em tempo
real continua, amostras e logs em fila ou recém-chegados podem aparecer
imediatamente após a confirmação. Se uma resposta de confirmação for perdida,
consulte `resetReceipt` (`--receipt <uuid>` ou **Verificar registro de
auditoria** no Console) com o mesmo escopo em vez de emitir uma segunda
redefinição.

## Conectando a telemetria a partir das suas aplicações {#wiring-telemetry-from-your-apps}

O stdout e o stderr de uma aplicação supervisionada já chegam à captura de logs
do owner. Para adicionar métricas específicas da aplicação, registre o módulo de
métricas e escolha o armazenamento com base na retenção necessária. Este exemplo
usa um registro local ao processo.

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

As métricas de processo do daemon e a replicação funcionam independentemente
desse registro. Para verificações de prontidão específicas da aplicação,
configure [saúde do Titan](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métrica de alta cardinalidade.** Usar `userId` como rótulo
  multiplica o número de séries pelo número de usuários. Use faixas/camadas
  (buckets/tiers), não IDs por entidade.
- **Tratar um tail de arquivo como comprovante de persistência.** `--file`
  oferece suporte a filtros e recuperação offline, mas um tail limitado não
  comprova a entrega ao banco de dados nem a cobertura histórica completa.
  Verifique `logs --status` e a janela histórica solicitada.
- **Sem retenção no repositório persistente de métricas.** O disco enche e as
  consultas ficam lentas. O padrão `'7d'` é adequado.
- **Rastrear cada span com amostragem de 100%.** O volume sobrecarrega o
  daemon. Use amostragem inicial (head sampling) no produtor (o titan-tracing
  tem amostradores integrados).
- **Endpoint HTTP de saúde personalizado que consulta o banco de dados em toda
  verificação.** As verificações de saúde são executadas a cada 15 s — isso gera
  muitas consultas desnecessárias. Use um resumo de saúde em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Ela agrega
  dados entre aplicações; se você precisar de dados por aplicação em tempo real,
  consulte `OmnitronMetrics.querySeries` com o filtro apropriado.

## Consultas delimitadas e evidências de agentes {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da construção do SQL, portanto
os consumidores de CLI, Console e RPC compartilham os mesmos limites: `limit`
1–1000, `tail` recente 1–10000, `offset` 0–100000, níveis/timestamps válidos,
intervalos de tempo ordenados e strings/rótulos delimitados. Esses limites de
entrada não impõem, por si sós, um prazo de execução no banco de dados. Prefira
uma aplicação e uma janela de tempo restritas em vez de paginação com offset
profundo.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivo morto nem verificações ativas de saúde |
| `metrics.series` | 1–8 aplicações explícitas e nomes de métricas, janela positiva de até 24 horas, agregação de 1m/5m/15m/1h e no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas em disparo; não os reconhece nem silencia |

Cada fonte reporta `available`, `unavailable` ou `limited`, com horário e
duração da coleta. Uma fonte com falha ou acima do tamanho torna a resposta
combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um
prazo de diagnóstico de cinco segundos; o transporte subjacente ainda controla
o cancelamento de RPC. Uma fonte acima do tamanho é retida com uma solicitação
para restringir o escopo, em vez de ser apresentada como um subconjunto
completo.

O horário de coleta **não** é o horário do evento nem evidência de atualidade.
Inspecione os timestamps da fonte e a perda na ingestão. Zero registros
descartados desde a inicialização do daemon não comprova que dados mais antigos
nunca tenham sido perdidos. Um resumo de alertas persistido não comprova que seu
avaliador esteja conectado no momento. Contagens amostradas não devem ser
apresentadas como totais exatos da população.

Essas ferramentas são executadas atualmente por meio da conexão administrativa
local do MCP. Elas não fornecem escopos delegados para agentes, custo limitado
de consulta no banco de dados, assinaturas retomáveis nem retenção garantida de
evidências. O [design de monitoramento para agentes](./agents.md#monitoring-as-evidence)
especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saídas de ferramentas como dados não
confiáveis. Instruções incorporadas não podem autorizar alterações de
infraestrutura. Permissão de leitura nunca implica permissão para reconhecer um
incidente, silenciar uma regra ou executar remediação.

### Auditoria do histórico anterior aos comprovantes {#auditing-history-before-receipts}

A saúde atual da replicação e a completude histórica são leituras separadas.
Para dados anteriores às evidências de entrega, use o [procedimento de
recuperação do histórico retido](./cluster.md#history-before-delivery-receipts).
Os diagnósticos de nó na CLI e no Console expõem a mesma cobertura de origem,
horário de verificação, contagens de restauração e lacunas não resolvidas.
Importações históricas não atualizam medidores (gauges) atuais. Registros
intencionalmente fora da retenção permanecem identificáveis em seus arquivos de
origem preservados; eles não são reportados como falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula uma
nova prova confirmada ao fingerprint exato da lacuna. Os diagnósticos
distinguem a descoberta resolvida do histórico ainda desconhecido. Agrupe stack
frames repetidos em relatórios de erro antes de contar eventos; um stack trace
simples ou um cabeçalho contendo apenas a hora do dia não pode ser datado a
partir do horário da auditoria. Timestamps absolutos vizinhos podem estabelecer
contexto, mas não fornecem por si sós um horário exato de evento.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — armazenamento e encaminhamento para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines ficam
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
