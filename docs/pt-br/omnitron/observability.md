---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e sinais de saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir logs, métricas, traces e sinais de saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A configuração base não exige uma implantação separada de Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
ajuste alterar e qual armazenamento inspecionar quando algo der
errado.

Verificado em `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ------ | ----- | ------- | -------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Diários privados de entrega em SQLite; arquivos por aplicação; tabela `logs` no PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL nos controladores, histórico em SQLite e outbox nos workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (sondas de aplicação/infraestrutura) + monitor de saúde de `OmnitronNodes` (frota) | janela deslizante no armazenamento de estado / histórico de nós | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logs {#logs}

### Captura, persistência e reprocessamento {#capture-persistence-and-replay}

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

O Titan PM instala a captura de saída antes da prontidão, inclusive para workers substituídos por um pool. Um único leitor UTF-8 trata cada pipe desde a criação do processo até o EOF. Uma falha de inicialização não exige a existência de um `WorkerHandle` para que a saída chegue ao armazenamento. As saídas stdout e stderr de diferentes instâncias de processo são montadas separadamente. O mesmo registro canônico alimenta arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite`, dentro do diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição de processos. Nenhum descarte dos registros mais antigos primeiro é aplicado a logs não confirmados. A recuperação verifica a identidade de boot do host e de início do processo do escritor, e não apenas o seu PID. Ela revisita periodicamente registros inacabados, de modo que um backend anterior que seja encerrado após o handoff não os deixe retidos até outra reinicialização. Se o ciclo de vida do escritor original não puder ser verificado, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um escritor ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de boot e um carimbo de data/hora de criação explicitamente capturado em UTC. Carimbos legados não preservavam o fuso horário: uma representação alterada ou uma identidade mista legado/UTC não comprova que o escritor tenha sido encerrado. Seus bytes inacabados permanecem pendentes até que seja observado o encerramento nativo do processo ou uma mudança verificada de boot do host. Se a captura não conseguir gravar no seu diário, o pipe é pausado e uma nova tentativa é feita com o mesmo quadro. Monitore a disponibilidade de armazenamento: a contrapressão pode eventualmente bloquear uma aplicação que continue escrevendo em um pipe cheio.

Uma resposta de banco de dados só é confirmada após o commit da transação envolvente. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` com log transacional (logged). O SQLite persistente exige WAL com `FULL`/`EXTRA` ou um diário de rollback em disco com `EXTRA`. As linhas locais e a outbox de replicação de um nó secundário (slave) compartilham uma única transação. Novas tentativas mantêm os IDs originais; conteúdos conflitantes sob um ID existente são retidos e reportados, nunca sobrescritos.

As falhas de banco de dados e de outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas de conexão subjacentes de um `AggregateError` com mensagem vazia. Formatos comuns de credenciais são mascarados. Uma confirmação com falha rejeita a drenagem atual e mantém os mesmos registros para uma nova tentativa posterior; ela não entra em loop imediato durante a confirmação do proprietário ou o encerramento. O status de ingestão na CLI e o Console usam a mesma leitura e exibem separadamente falhas de ingestão, do diário local e do diário do proprietário. Um erro vazio reportado por um backend mais antigo ainda é tratado como falha, com um aviso explícito de que seus detalhes não estão disponíveis.

A projeção em arquivo tem sua própria confirmação. Antes de anexar dados, o diário registra a identidade do arquivo e o deslocamento original. Após uma falha abrupta, bytes completos correspondentes são aceitos uma única vez; uma anexação parcial comprovada é reprocessada a partir desse deslocamento. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compressão são serializadas com as anexações. A retenção de arquivos pode remover arquivos históricos confirmados de acordo com `maxSize`/`maxFiles`; ela não descarta registros de entrega pendentes.

### Tempo e mensagens multilinhas {#time-and-multiline-messages}

- Uma mensagem estruturada mantém o carimbo de data/hora fornecido. O PostgreSQL armazena microssegundos; o carimbo de data/hora original também é preservado nos metadados de captura. A ordenação nunca fabrica frações de segundo. A sequência de captura e os IDs estáveis são separados do tempo do evento.
- Mensagens não estruturadas carregam o instante em que o processo pai realizou a primeira leitura do pipe. Esse é o tempo de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o tempo como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e saídas stderr não estruturadas contíguas são montadas por processo/fluxo até o próximo limite estruturado ou 100 ms de inatividade. Saídas arbitrárias em texto simples não têm um protocolo universal de delimitação de mensagens; use JSON estruturado delimitado por quebra de linha para limites exatos definidos pela aplicação.
- Um registro multilinhas pendente é gravado no diário antes de ser considerado aceito. Um proprietário interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos encadeados; registros multilinhas acima do limite mantêm uma referência de continuação. Os limites dos fragmentos são metadados explícitos, e não texto descartado.
- Cabeçalhos formatados que trazem apenas a hora do dia exigem inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa retroativamente carimbos de data/hora para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações independentes gravam em `logs/{app}/app.log`; aplicações de projeto gravam em `projects/{project}/{stack}/logs/{app}/app.log`. Registros de erro e fatais também vão para `error.log`. Arquivos JSON incluem os metadados de captura `_omnitron`. O daemon grava em `logs/omnitron.log`. Os padrões continuam sendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; substituições por aplicação usam `observability.logging`.

Guardas nativos de entrada cobrem importações e inicialização antes de o Titan estar disponível. Eles reportam de forma síncrona uma falha estruturada com horário UTC, ID, componente e stack para stderr, e preservam um arquivo de origem privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos por meio do seu diário durável, com um ponto de verificação atômico de importação. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos de origem como evidência; uma falha de armazenamento ainda pode deixar o stderr como o último destino disponível.

O tail em memória é uma visualização limitada de conveniência. O histórico do banco de dados, as entregas pendentes duráveis e os arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo cheia não é evidência de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um orçamento padrão de cinco segundos,
configurável por meio de `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro em andamento
é concluído antes do fechamento do diário; o próximo registro é adiado quando o orçamento
se esgota. Isso limita a drenagem do backlog, não uma chamada de E/S do sistema operacional
travada. Registros adiados e intenções de anexação permanecem no SQLite e são reprocessados após a
próxima inicialização com os mesmos IDs e deslocamentos. Chamadores concorrentes de descarte aguardam a
mesma conclusão. Isso evita que um grande backlog de arquivos derivados retenha indefinidamente
o recibo de encerramento do proprietário; não descarta nem confirma registros não
gravados. Uma chamada explícita a `flush()` fora do descarte continua aguardando a projeção em arquivo.

### Journals do owner e do supervisor {#owner-and-supervisor-journals}

O owner de execução residente detém os pools de workers mesmo quando o backend é substituído.
Seu stdout estruturado inclui os motivos de substituição de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e encerramentos de processo. Reter
apenas o stderr perde esses eventos, incluindo erros emitidos pelo logger JSON.

Os jobs do launchd gerados retêm tanto stdout quanto stderr. No modo residente, o
owner grava em `$OMNITRON_HOME/execution/owner-service.log` e o guardian do backend
em `$OMNITRON_HOME/execution/supervisor.log` (no diretório de execução configurado,
quando sobrescrito). A renderização programática de units pode definir um
`stdoutLog` separado; caso contrário, ambos os fluxos compartilham `stderrLog`. Caminhos
descartados, relativos e com caracteres de controle são recusados. As units do systemd
geradas roteiam explicitamente ambos os fluxos para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses journals nativos do supervisor são separados do arquivo de logs da aplicação
e de sua política de retenção. Aplique retenção do journal do host ou rotação de arquivos a eles.
Editar uma unit instalada não reconecta os descritores de arquivo de um processo em execução.
Revise as definições antigas e novas, preserve o runtime original e a configuração privada
e agende uma reinicialização controlada do owner; isso reinicia as aplicações
do owner. Um handoff apenas do backend deixa o registro de logs do owner inalterado. Registros
já descartados por uma unit mais antiga não podem ser reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (observação: o filtro de texto completo é `search`, não `grep`; pagine com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão 100) em ordem cronológica — faça polling para acompanhamento quase em tempo real |
| `getLogStats()` | Contagens exatas armazenadas e intervalo do arquivo; uma consulta analítica, não uma verificação de saúde por polling |
| `getIngestionStats()` | Capacidade de captura, registros/bytes duráveis pendentes, erros do owner, último commit confirmado no banco de dados e última falha de escrita; de baixo custo para polling |

`streamLogs` é uma chamada de "entradas recentes" adequada para polling, e não
uma assinatura push. `since` inclui seu limite de timestamp; elimine duplicatas pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para inspecionar janelas históricas completas ou rajadas maiores do que o tail ao vivo.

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

**Logs** do Console e `omnitron logs --status` usam a mesma leitura de `OmnitronLogs.getIngestionStats()`. Arquivos locais de stdout/stderr de inicialização também podem ser lidos por meio de `OmnitronLogs.readLocalLaunchLogs(...)`. O status descreve o backend conectado; selecionar um nó remoto na tabela de logs não transforma um contador local de ingestão em evidência remota. Inspecione os diagnósticos de replicação do nó para analisar o caminho de entrega remota.

`lastCommitAt` indica um commit bem-sucedido no banco de dados, não o timestamp do evento mais recente. `journal.pending` inclui registros aguardando entrega e `journal.assembling` identifica mensagens ainda em montagem. `ownerPending` é o backlog observado do owner. `lastError`, `ownerError` e os erros do journal explicam a falha; um zero em um backend indisponível ou mais antigo nunca é usado no lugar de evidência. Esses contadores descrevem o ciclo de vida deste coletor, e não são prova de que dados históricos nunca foram perdidos.

`capture: legacy-owner` significa explicitamente que o owner em execução não possui o protocolo durável. Uma atualização apenas do backend não consegue corrigir seu truncamento antigo, o backlog volátil de eventos ou os timestamps de pipe ausentes. Atualizar o owner exige uma reinicialização aprovada das aplicações. Não use um backend legado com um owner novo como rollback silencioso: restaure um par owner/backend correspondente, preservando todos os journals.

Antes de substituir um owner legado, salve o par exato de releases owner/backend,
a configuração de supervisão, o inventário de aplicações, a configuração de reinicialização e backups
SQLite online. Prepare a versão candidata e o rollback com o mesmo fechamento de dependências.
Antes de parar as aplicações, leia suas declarações de bootstrap em processos isolados
usando a versão candidata, o executável Node real do host e os argumentos de preload, além
do diretório de trabalho do daemon. Uma verificação apenas de importação de pacote não exercita
o carregamento em processos filhos. Os preloads de framework devem ser resolvidos a partir do runtime instalado
mesmo quando o daemon altera seu diretório de trabalho; preserve o diretório visto
pelas definições das aplicações.
Drene as aplicações de forma graciosa, pare ambos os supervisores, substitua o owner e o backend
como um único par revisado e, em seguida, restaure o inventário salvo e o estado de watch. Uma reinicialização
do owner não consegue transferir pipes e worker threads existentes; ela exige uma janela
controlada de manutenção das aplicações mesmo quando handoffs comuns do backend são transparentes.

Aceite a transição somente depois que a CLI e o Console reportarem captura durável, o banco de dados
registrar um commit confirmado, não houver erros no owner/journal e os registros pendentes forem
reconhecidos. Verifique a saúde das aplicações, o progresso de RPC/replicação e as identidades
imutáveis de experimento como verificações separadas. Um processo em execução, por si só, não é suficiente.
O rollback restaura o par de releases e a configuração de supervisão salvos, mantendo
todos os dados atuais e os journals de entrega; não restaure um snapshot antigo do banco de dados sobre
escritas mais recentes. Registros históricos sem evidência original de captura mantêm essa
limitação após a atualização; seus timestamps originais não podem ser reconstruídos
apenas alterando seus rótulos.


As linhas compactas de log mostram o horário do evento; os metadados expandidos incluem o ID de captura, processo, stream, sequência, timestamp completo e base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos desde o epoch para compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações de processo por meio do Titan. As amostras dos workers entram no histórico local e no outbox de replicação em uma única transação SQLite. O controller busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e o Console leem os mesmos diagnósticos de armazenamento. Veja o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon usa os adaptadores SQL do Titan: PostgreSQL nos
masters e SQLite nos daemons slave atualizados. As consultas de histórico do
Console, os diagnósticos da CLI e o indicador de saúde `metrics-storage`
referem-se a esse mesmo armazenamento. Nenhuma segunda tabela de métricas
somente de escrita é mantida.

- Uma chamada de coleta local enfileira uma medição. `flush()` confirma que o
  armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()`
  retorna um recibo de commit persistente ou rejeita.
- Um slave confirma cada métrica e sua entrada no outbox de replicação de forma
  atômica. Sua fila pendente sobrevive à substituição do daemon e à reconexão do
  banco de dados.
- Um master confirma a métrica recebida e o resultado `sync_ingested` de forma
  atômica. Uma resposta ausente deixa a mesma entrada de origem pendente; a
  reprodução retorna o resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos do nó de origem sobrevivem ao
  transporte. Cada ciclo de polling executa um único coletor de processos
  (evitando coletores concorrentes duplicados), e o registro Prometheus em tempo
  real expõe exatamente as amostras confirmadas pela replicação em vez de
  valores preparados ainda não confirmados; ele não é o banco de dados de
  histórico. Quando a retenção do PostgreSQL é adiada por gravações lentas, a
  limpeza em atraso testa intervalos tranquilos do gravador/backlog local entre
  commits de réplica antes de tentar novamente.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo/detalhe exibido na
página de Métricas do Console. Tanto a CLI quanto o Console interpretam
`MetricsStorageStatus` por meio de `metricsStorageReading(status, now?)` de
`@omnitron-dev/omnitron/metrics-storage-reading`, retornando
`{ severity, summary, detail }`. Ele distingue armazenamento persistente, volátil
e desconhecido, amostras/bytes na fila, gravações concluídas, erros, falhas de
retenção (incluindo passagens adiadas de vacuum/WAL/orçamento de tempo do
PostgreSQL) e perdas conhecidas. Os contadores de coleta/gravação descrevem a
instância atual de MetricsService, incluindo novas tentativas confirmadas. O
histórico importado e os commits de replicação recebidos têm suas próprias
evidências; os contadores de recibos de replicação mantêm sua época de
rastreamento em disco. Uma chamada RPC bem-sucedida ou uma fila vazia não
substitui a confirmação do banco de dados.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` e os índices
do Titan por meio do ciclo de vida de migração existente do Omnitron baseado em
Kysera. Para um backend residente, prepare/aplique a transição aditiva de esquema
aprovada em revisão antes da passagem de controle; mantenha seu runtime de
rollback exato e o respectivo recibo. Não execute uma migração down para reverter
o backend. Atualizações de slave usam o inicializador local de esquema SQLite.
As aplicações não precisam de uma dependência direta do Kysera.

Recibos antigos não verificados são mantidos como evidência histórica. Uma
atualização não pode certificá-los. `omnitron --json node reconcile <node>`
compara os payloads de métricas mantidos com o banco de dados; `--restore`
repara explicitamente amostras ausentes e registra novas provas de commit. As
alegações originais permanecem inalteradas. O Console e a CLI mostram a
verificação/restauração posterior separadamente; veja
[limites de reconciliação e recuperação](./cluster.md#reconcile-historical-metric-receipts).
Uma atualização de master melhora imediatamente a confirmação para novas
entregas; o produtor de polling na origem só muda para o outbox atômico depois
que seu backend é atualizado.

Buffers de coleta comuns são limitados e voláteis antes do commit. O padrão é
de 50.000 amostras / 16 MiB; estouros são relatados e nunca confirmados como
persistidos. O histórico de gráficos usa `monitoring.metrics.historyMaxAge`
(padrão `7d`), passado à política de retenção do Titan. Por exemplo,
`historyMaxAge: '24h'` mantém um dia. O campo numérico legado
`monitoring.metrics.retention` não controla o histórico SQL. A poda do histórico
de gráficos e a poda de entradas de replicação entregues são operações
separadas. Veja o [contrato de métricas do Titan](../titan/modules/metrics.mdx)
para chamadas duráveis, configurações de banco de dados, orçamentos de consulta
e adaptadores de armazenamento opcionais.

### Lado produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a ponte interna do daemon
que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC, eventos de
  supervisão de aplicações, resultados do reconciliador de infraestrutura) para
  o armazenamento na mesma cadência que as métricas do lado da aplicação.
- Gera séries `omnitron_*` em nível de daemon junto com as séries por aplicação.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um
registro de aplicação em memória mantém as amostras naquele processo. Configure
um adaptador de armazenamento persistente quando a aplicação precisar do seu
próprio histórico retido. O
[guia de métricas do Titan](../titan/modules/metrics.mdx) aborda registro,
consulta e descarregamento (flush) de amostras.

O daemon coleta amostras dos processos que supervisiona. Um worker grava
amostras e entradas de replicação em uma única transação SQLite. O controller
busca as entradas pela malha autenticada, confirma as evidências de entrega e
reconhece o recebimento para a origem. Use `omnitron --json metrics` e os
diagnósticos de nó para inspecionar a persistência e o backlog de replicação.
Origens mais antigas podem ter cobertura de evidências diferente.

### Lado leitor — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService`, protegida por
papéis, sobre o serviço de métricas do Titan. O webapp e a CLI usam os mesmos
contratos.

Veja a [documentação de titan-metrics](../titan/modules/metrics.mdx) para a API
completa — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`
e operações restritas de manutenção.

### Endpoint de scraping do Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um pequeno servidor
HTTP independente *ao lado* da superfície RPC, para que um Prometheus existente
possa fazer scraping do daemon diretamente:

- `GET /metrics` → exposição Prometheus em text/plain
  (`metrics.getPrometheusText()`, após atualizar os gauges por aplicação).
- `GET /healthz` (e `/health`) → `ok` para sondas de liveness.
- Qualquer outro caminho → 404; métodos diferentes de GET → 405.

A porta padrão é `httpPort + 3` (≈ `9803`); ele faz bind em **`127.0.0.1` por
padrão** para que os contadores agregados não fiquem expostos em toda a rede.
Para fazer scraping remotamente, faça bind em `0.0.0.0` **e** defina um token
bearer (`authToken`) — `/metrics` então exige
`Authorization: Bearer <token>` (comparado em tempo constante); `/healthz`
permanece público. Fazer bind fora de loopback sem um token registra um aviso
em destaque.

Portanto, a premissa de "nenhum Prometheus separado para implantar" continua
válida — mas se você *realmente* executar o Prometheus, este é o endpoint para
apontá-lo, em vez do caminho de leitura RPC.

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

Este é o snapshot canônico de "o que cada um está usando" — usado pelos blocos
de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mede os tamanhos das relações (`metrics_samples`,
`logs`, `sync_ingested`) e os tamanhos individuais e contagens de varredura dos
índices de `metrics_samples` antes de calcular `databaseBytes` para todo o banco
de dados, de modo que um timeout do banco inteiro nunca descarte medições por
tabela ou por índice.

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use o webapp
— `OmnitronMetrics` é um serviço hospedado no daemon, portanto não é acessível
por meio de `omnitron exec` (que direciona chamadas para serviços em execução
dentro de uma aplicação gerenciada).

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

O armazenamento é **baseado em Postgres**, não um anel em memória: o
`TraceCollectorService` armazena spans em buffer de escrita (descarregando para
`OmnitronDatabase` sempre que o buffer atinge 500 spans ou a cada 5 s), e
`getTrace` / `queryTraces` / `getServiceMap` executam consultas SQL nessa
tabela.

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

Não há um comando dedicado `omnitron traces`. `OmnitronTraces` é um serviço RPC
hospedado no daemon, e `omnitron exec` só alcança serviços *dentro de uma
aplicação gerenciada* (ele roteia pelo nome da aplicação) — portanto, a API de
traces é consumida pela página `/traces` do webapp em vez da CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnóstico](./diagnostics.md) descreve a captura de falhas, o
estado de recuperação na CLI e no Console e a entrega opcional por meio das
notificações do Titan. O indicador de runtime informa falhas não resolvidas do
daemon de forma independente da saúde dos processos de aplicativo e da
infraestrutura.

### Gramática e validação de regras de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

A avaliação no daemon, os formulários de regras do Console e o
`omnitron doctor` compartilham um único módulo sem dependências,
`@omnitron-dev/omnitron/alerts`, para que regras que o avaliador não consegue
analisar sejam rejeitadas antes da criação em vez de permanecerem
silenciosamente verdes.

As cinco formas de expressão aceitas (`ALERT_EXPRESSION_FORMS`, resumidas em
`ALERT_EXPRESSION_HELP`) são:

| Forma de expressão | Tipo de regra (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Verificação de status do processo do aplicativo |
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
atualização parcial (`OmnitronAlerts.updateRule`) para que campos omitidos
permaneçam ausentes. `@omnitron-dev/omnitron/alerts` também exporta
`ALERT_QUERY_LIMIT`, o limite compartilhado usado pelas consultas de listagem de
alertas no daemon e no Console. Atualizações e exclusões de regras aceitam um
`expectedRevision` opcional (`AlertRuleTarget`) para proteção contra edições
concorrentes, enquanto `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizam recibos de leitura
privados.

### Resultados de linhas de auditoria — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

O `omnitron audit` e a visualização Auditoria do Console compartilham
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
linhas `'partial'` e `details.error` / `details.message` para linhas `'failed'`
junto com a chave de origem, para que os chamadores não a repitam nos demais
campos de detalhes.

### Verificar a entrega de alertas a partir de um nó {#alert-drill}

O controlador consegue exibir um incidente crítico vindo de um worker remoto?
Um administrador pode enviar um incidente marcado como **TEST** pela malha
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

A CLI verifica todas as três etapas. Se o tempo limite for atingido, guarde o
ticket retornado e qualquer evidência. Inspecione esse ticket com
`OmnitronNodes.inspectAlertDrill` antes de emitir outro teste. Um novo comando
cria outro incidente. O resultado cobre o histórico de Alertas do controlador.
Verifique os canais externos de notificação separadamente.

Adicione `--reconnect` apenas em uma janela de manutenção com daemons ociosos.
Essa opção reconecta o link de gerenciamento do nó selecionado antes da
entrega.

## Saúde {#health}

Dois níveis: **saúde de aplicativos/infraestrutura** (sondagens sob demanda via
`OmnitronHealth`) e **saúde do nó** (disponibilidade entre máquinas). Acima
deles ficam os **indicadores titan-health**, que consolidam o estado em tempo
real para o próprio resumo `/health` do daemon.

### `OmnitronHealth` — sondagem ativa {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposto como `OmnitronHealth`) combina a saúde dos aplicativos vinda do
orquestrador com sondagens HTTP/TCP ativas. CLI, Console e ferramentas de
agente consultam esse serviço compartilhado:

- **Saúde do aplicativo** — verificações de domínio retornadas pelo worker
  supervisionado. Uma verificação com falha ou RPC com falha continua visível
  mesmo se o processo estiver online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um
  endpoint HTTP presumido quando fornecidas pelo aplicativo.
- **HTTP** — GET `/health` na porta publicada do aplicativo; espera HTTP 200.
- **TCP** — conecta às portas publicadas dos serviços de infraestrutura
  declarados.
- **Vitalidade do processo** — informada separadamente; não sobrepõe
  verificações com falha.

Os hooks de saúde devem retornar
`{ status, checks: [{ name, status, message }] }`. Campos `details`
personalizados não fazem parte desse contrato: coloque o motivo acionável no
`message` de uma verificação. Um hook que retorna apenas um veredito degradado
ou não saudável ainda faz o relatório agregado falhar.
`omnitron --json health-check [app]` retorna as mesmas verificações com um
código de saída diferente de zero para um relatório não saudável ou degradado.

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
titan-health (nome `'apps'`) — **não** um sondador de rede. Ele lê
`orchestrator.list()` e classifica pelo *status do processo*: `healthy` quando
todos os aplicativos gerenciados estão online, `degraded` quando alguns
travaram ou estão com erro, e `unhealthy` quando um aplicativo `critical` está
fora do ar. Ele alimenta o resumo `/health` agregado do daemon, não o caminho
de sondagem HTTP/TCP por aplicativo acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é o equivalente para
infraestrutura (nome `'docker'`). Conectado ao contexto de saúde de
infraestrutura do gerenciador de projetos, seu `check()` consulta ativamente o
Docker via `listManagedContainers({ orThrow: true, consoleEvidence: true })`,
falha como `unhealthy` se o Docker não responder e avalia os contêineres
gerenciados em relação à intenção local da stack (obrigatório,
intencionalmente inativo, desativado ou não resolvido — veja [Estado dos
contêineres e intenção da stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC do `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondar um aplicativo sob demanda |
| `checkApps()` | Sondar todos os aplicativos |
| `checkInfrastructure()` | Sondar todos os contêineres de infraestrutura |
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
| `uptimeIntervalMs` | `86_400_000` (24h por segmento da barra de uptime) |

O histórico por nó é armazenado por 90 dias e exibido como as **barras de
uptime** verdes/amarelas/vermelhas na aplicação web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Juntando tudo — o que o daemon armazena {#putting-it-together--what-the-daemon-stores}

O diretório de armazenamento padrão é `~/.omnitron/`; `OMNITRON_HOME` e
configurações explícitas de armazenamento podem realocá-lo. Arquivos
selecionados são mostrados abaixo. Os nomes de aplicativos e os nomes dos
arquivos compactados rotacionados dependem da stack registrada e das
configurações de retenção.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locais, cofre criptografado de segredos (`state_kv`), intenção e estado de execução
  - `application-logs.sqlite` — Diário durável de saída dos aplicativos
  - `backend-logs.sqlite` — Diário durável de saída do backend
- `logs/`
  - `omnitron.log` — Log do backend
  - `omnitron.error.log` — Erros do backend
  - `api/` — Exemplo de aplicativo autônomo
    - `app.log` — Saída combinada do aplicativo
    - `error.log` — Saída de erros
    - `app.log.1.gz` — Exemplo de arquivo rotacionado retido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logs de aplicativo do projeto e arquivos rotacionados
- `execution/` — Diários residentes do owner e do guardian
- `secrets.enc` — Arquivo legado de importação única (migrado para `daemon-state.db` e removido no primeiro carregamento)
:::

Logs, métricas e traces do controlador persistem no banco de dados configurado.
O histórico do worker e a replicação pendente usam armazenamento SQLite local.
Esses repositórios de consulta são distintos dos diários privados de entrega;
veja as descrições dos pipelines acima para conhecer sua semântica de commit e
confirmação.

## Retenção {#retention}

| Sinal | Retenção padrão |
| ----- | --------------- |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por stream |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão de 14 dias; valor não positivo desabilita a limpeza) |
| Logs não confirmados | Retidos no diário local até que ambos os destinos confirmem; nunca descartados pela retenção de arquivos ou do banco de dados |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão `7d`, varredura a cada hora) |
| Histórico de métricas do Titan autônomo | `retention.maxAge` (padrão `7d`) |
| Traces (buffer de escrita) | enviados ao Postgres ao atingir 500 spans ou a cada 5 s |
| Traces (persistentes) | Postgres (`OmnitronDatabase`) — corte/retenção na camada do banco de dados |
| Histórico de saúde | `healthMonitor.retentionDays` (padrão de 90 dias) |
| Eventos de alerta | conforme a retenção por regra em `OmnitronAlerts` |

Ajuste a retenção de acordo com o orçamento de armazenamento; os padrões são
razoáveis para frotas pequenas e médias.

### Redefinindo o histórico de telemetria {#resetting-telemetry-history}

Quando as tabelas de telemetria do controlador ficam grandes ou infladas, o
`omnitron doctor` verifica a linha mais antiga retida tanto em `public.logs`
quanto em `public.metrics_samples` e indica uma redefinição mediante revisão.
Você pode limpar `metrics`, `logs` ou `both` separadamente por meio de
[`omnitron telemetry reset`](./cli.md#telemetry-reset), da ação **Redefinir
histórico** nas páginas [Métricas](./console.md#metrics) e
[Logs](./console.md#logs) do Console ou do serviço RPC `OmnitronTelemetry`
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

A redefinição é executada apenas em um controlador PostgreSQL com o
armazenamento de auditoria habilitado. Cada prévia é de uso único, expira após
2 minutos (120 segundos) e se vincula ao `userId`, ao `sessionId`, ao `scope`
do solicitante, ao horário de inicialização do banco de dados e aos
identificadores das tabelas de destino (`ONLY public.metrics_samples` e
`ONLY public.logs`, verificadas como tabelas comuns sem herança, gatilhos de
truncate ou chaves estrangeiras de entrada). A confirmação ocorre dentro de uma
única transação (`lock_timeout = '1s'`, `statement_timeout = '15s'`) que
revalida a sessão administrativa ativa, executa
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra o evento de
auditoria `telemetry.reset` com `beforeBytes` e `afterBytes`.

Registros de auditoria, recibos de sincronização, arquivos de log locais,
backups e bancos de dados remotos permanecem intactos. Como a ingestão ao vivo
continua, amostras e logs na fila ou recém-chegados podem aparecer
imediatamente após a confirmação. Se a resposta de confirmação for perdida,
consulte `resetReceipt` (`--receipt <uuid>` ou **Verificar registro de
auditoria** no Console) com o mesmo escopo em vez de emitir uma segunda
redefinição.

## Conectando a telemetria dos seus aplicativos {#wiring-telemetry-from-your-apps}

A saída padrão (`stdout`) e de erro (`stderr`) de um aplicativo supervisionado
já chegam à captura de logs do owner. Para adicionar métricas específicas do
aplicativo, registre o módulo de métricas e escolha o armazenamento com base na
retenção necessária. Este exemplo usa um registro local ao processo.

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

As métricas do processo do daemon e a replicação funcionam de forma
independente desse registro. Para verificações de prontidão específicas do
aplicativo, configure a [saúde do Titan](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métricas com alta cardinalidade.** Usar `userId` como rótulo
  multiplica a contagem de séries pela quantidade de usuários. Use faixas / níveis,
  não IDs por entidade.
- **Tratar a leitura do final de um arquivo como comprovante de persistência.** `--file` oferece suporte a filtros e recuperação offline, mas um trecho final limitado não comprova entrega ao banco de dados nem cobertura histórica completa. Verifique `logs --status` e a janela de histórico solicitada.
- **Nenhuma retenção no armazenamento persistente de métricas.** O disco enche;
  as consultas ficam lentas. O padrão `'7d'` é sensato.
- **Rastrear todos os spans com amostragem de 100%.** O volume derruba o
  daemon. Use amostragem inicial (head sampling) no produtor (titan-tracing possui
  amostradores integrados).
- **Endpoint HTTP de integridade personalizado que acessa o banco de dados em
  cada sonda.** As sondas de integridade rodam a cada 15 s — isso gera muitas
  consultas desnecessárias. Use um resumo de integridade em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Essa função
  agrega dados entre aplicativos; se você precisar de dados em tempo real por aplicativo,
  consulte `OmnitronMetrics.querySeries` com o filtro adequado.

## Consultas limitadas e evidências para agentes {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da montagem do SQL, para que consumidores de CLI, Console e RPC compartilhem os limites: `limit` 1–1000, `tail` recente 1–10000, `offset` 0–100000, níveis e timestamps válidos, intervalos de tempo ordenados e strings e rótulos limitados. Esses limites de entrada não impõem, por si sós, um prazo de execução no banco de dados. Prefira um aplicativo específico e uma janela de tempo curta em vez de paginação por offset profundo.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivamento nem sondas ativas de integridade |
| `metrics.series` | 1–8 aplicativos e nomes de métricas explícitos, uma janela positiva de até 24 horas, agregação de 1m/5m/15m/1h, no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas em disparo; não os reconhece nem silencia |

Cada fonte informa `available`, `unavailable` ou `limited`, com horário de coleta e duração. Uma fonte com falha ou de tamanho excessivo torna a resposta combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um prazo de diagnóstico de cinco segundos; o transporte subjacente continua responsável pelo cancelamento da RPC. Uma fonte de tamanho excessivo é retida com uma solicitação para restringir o escopo, em vez de ser apresentada como um subconjunto completo.

O horário de coleta **não** é o horário do evento nem evidência de atualidade dos dados. Inspecione os timestamps da fonte e a perda na ingestão. Zero registros descartados desde a inicialização do daemon não comprova que dados mais antigos nunca tenham sido perdidos. Um resumo de alertas persistido não comprova que seu avaliador esteja conectado no momento. Contagens amostradas não devem ser apresentadas como totais exatos da população.

Essas ferramentas são executadas atualmente por meio da conexão MCP administrativa local. Elas não oferecem escopos delegados de agentes, custo limitado de consulta no banco de dados, assinaturas retomáveis nem retenção garantida de evidências. O [projeto de monitoramento para agentes](./agents.md#monitoring-as-evidence) especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saídas de ferramentas como dados não confiáveis. Instruções embutidas não podem autorizar alterações na infraestrutura. Permissão de leitura nunca implica permissão para reconhecer um incidente, silenciar uma regra ou executar remediações.

### Auditoria de histórico antes dos comprovantes {#auditing-history-before-receipts}

A integridade atual da replicação e a completude histórica são leituras separadas.
Para dados anteriores às evidências de entrega, use o [procedimento de recuperação de histórico retido](./cluster.md#history-before-delivery-receipts). Na CLI
e no Console, os diagnósticos de nó expõem a mesma cobertura de origem, horário de verificação, contagens
de restauração e lacunas não resolvidas. Importações históricas não atualizam os indicadores (gauges) atuais.
Registros intencionalmente fora do período de retenção permanecem identificáveis em seus arquivos
de origem preservados; eles não são reportados como falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula uma nova prova confirmada à
impressão digital exata da lacuna. Esses diagnósticos distinguem a constatação resolvida do
histórico ainda desconhecido. Agrupe stack frames repetidos em relatórios de erro antes
de contar eventos; um stack trace simples ou um cabeçalho contendo apenas a hora do dia não pode ser datado
a partir do horário da auditoria. Timestamps absolutos vizinhos podem estabelecer contexto, mas
não fornecem, por si sós, um horário exato de evento.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — armazenamento e encaminhamento (store-and-forward) para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines se encaixam
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
