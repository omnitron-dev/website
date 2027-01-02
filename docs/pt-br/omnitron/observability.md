---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir sinais de logs, métricas, traces e saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A configuração base não exige uma implantação separada do Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
ajuste alterar e qual armazenamento inspecionar quando algo der
errado.

Verificado em `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ------ | ----- | ------- | -------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Diários privados de entrega em SQLite; arquivos por aplicação; `logs` em PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL nos controllers, histórico e outbox em SQLite nos workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (sondas de app/infra) + monitor de saúde do `OmnitronNodes` (frota) | janela deslizante no state-store / histórico do nó | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

O Titan PM instala a captura de saída antes da prontidão, inclusive para workers substituídos por um pool. Um leitor UTF-8 gerencia cada pipe desde a criação do processo até o EOF. Uma falha na inicialização não exige a existência de um `WorkerHandle` para que a saída chegue ao armazenamento. Stdout e stderr de diferentes instâncias de processo são montados separadamente. O mesmo registro canônico alimenta os arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite` no diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição de processos. Nenhuma remoção por antiguidade (oldest-first) é aplicada a logs não confirmados. A recuperação verifica a inicialização do host e a identidade de início do processo escritor, não apenas seu PID. Ela revisita periodicamente registros inacabados, de modo que um backend anterior que morra após a transferência de controle não os deixe presos até outra reinicialização. Se o tempo de vida do escritor original não puder ser verificado, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um escritor ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de inicialização e um timestamp de criação capturado explicitamente em UTC. Timestamps legados não retinham seu fuso horário: uma alteração na renderização ou uma identidade mista legado/UTC não comprova que o escritor foi encerrado. Seus bytes inacabados permanecem pendentes até que seja observada a morte nativa ou uma mudança verificada na inicialização do host. Se a captura não conseguir gravar seu diário, o pipe é pausado e o mesmo quadro é tentado novamente. Monitore a disponibilidade de armazenamento: a contrapressão pode acabar bloqueando uma aplicação que continue gravando em um pipe cheio.

Uma resposta do banco de dados só é confirmada depois que a transação envolvente é efetivada. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` com registro em log (logged). O SQLite persistente exige WAL com `FULL`/`EXTRA`, ou um diário de rollback em disco com `EXTRA`. As linhas locais de um slave e a outbox de replicação compartilham a mesma transação. Novas tentativas mantêm os IDs originais; conteúdo conflitante sob um ID existente é preservado e relatado, nunca sobrescrito.

Falhas no banco de dados e na outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas de conexão subjacentes de um `AggregateError` com mensagem vazia. Formas comuns de credenciais são ocultadas. Uma falha de confirmação rejeita o dreno atual e mantém os mesmos registros para uma nova tentativa posterior; ela não entra em loop imediato durante a confirmação do responsável ou o desligamento. O status de ingestão da CLI e o Console usam a mesma leitura e mostram separadamente falhas de ingestão, do diário local e do diário do responsável. Um erro vazio relatado por um backend mais antigo ainda é tratado como falha, com um aviso explícito de que seus detalhes não estão disponíveis.

A projeção em arquivo tem sua própria confirmação. Antes de anexar dados, o diário registra a identidade do arquivo e o deslocamento original. Após uma falha abrupta, bytes completos correspondentes são aceitos uma única vez; uma anexação parcial comprovada é reproduzida novamente a partir daquele deslocamento. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compressão são serializadas com as anexações. A retenção de arquivos pode remover arquivos históricos confirmados de acordo com `maxSize`/`maxFiles`; ela não remove registros pendentes de entrega.

### Tempo e mensagens multilinha {#time-and-multiline-messages}

- Uma mensagem estruturada mantém o timestamp fornecido. O PostgreSQL armazena microssegundos; o timestamp original também sobrevive nos metadados de captura. A ordenação nunca fabrica segundos fracionários. A sequência de captura e os IDs estáveis são separados do horário do evento.
- Mensagens não estruturadas carregam o horário da primeira leitura do pipe pelo processo pai. Esse é o horário de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o horário como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e stderr não estruturado contíguo são montados por processo/stream até o próximo limite estruturado ou 100 ms de inatividade. Saída arbitrária em texto simples não possui um protocolo universal de delimitação de mensagens; use JSON estruturado delimitado por quebra de linha para obter limites exatos definidos pela aplicação.
- Um registro multilinha pendente é gravado no diário antes de ser considerado aceito. Um responsável interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos encadeados; registros multilinha acima do limite mantêm uma referência de continuação. Os limites de fragmento são metadados explícitos, não texto descartado.
- Cabeçalhos formatados que exibem apenas a hora do dia exigem inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa timestamps retroativamente para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações autônomas gravam `logs/{app}/app.log`; aplicações de projeto gravam `projects/{project}/{stack}/logs/{app}/app.log`. Registros de erro e fatais também vão para `error.log`. Arquivos JSON incluem metadados de captura `_omnitron`. O daemon grava `logs/omnitron.log`. Os padrões continuam sendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; substituições por aplicação usam `observability.logging`.

Guardas nativos de entrada cobrem importações e inicialização antes que o Titan esteja disponível. Eles relatam de forma síncrona uma falha estruturada com horário UTC, ID, componente e stack para stderr, e preservam um arquivo-fonte privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos por meio de seu diário durável com um ponto de verificação atômico de importação. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos-fonte como evidência; uma falha de armazenamento ainda pode deixar o stderr como o último destino disponível.

O tail em memória é uma visualização de conveniência limitada. Histórico em banco de dados, entrega pendente durável e arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo cheia não é evidência de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um orçamento padrão de cinco segundos,
configurável por meio de `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro em
andamento é concluído antes do fechamento do diário; o próximo registro é adiado quando o
orçamento expira. Isso limita o esvaziamento da fila acumulada, não uma chamada de E/S travada
no sistema operacional. Registros adiados e intenções de anexação permanecem no SQLite e são
reproduzidos após a próxima inicialização com os mesmos IDs e deslocamentos. Chamadores simultâneos
de descarte aguardam a mesma conclusão. Isso evita que um grande acúmulo em arquivos derivados
retenha indefinidamente o recibo de desligamento do responsável; isso não descarta nem confirma
registros não gravados. Uma chamada explícita a `flush()` fora do descarte ainda aguarda a projeção em arquivo.

### Journals do owner e do supervisor {#owner-and-supervisor-journals}

O owner de execução residente mantém a posse dos pools de workers mesmo quando o backend é substituído.
Seu stdout estruturado inclui motivos de substituição de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e encerramentos de processos. Reter
apenas o stderr faz com que esses eventos sejam perdidos, incluindo erros emitidos pelo logger JSON.

Os jobs gerados do launchd retêm tanto stdout quanto stderr. No modo residente, o
owner grava em `$OMNITRON_HOME/execution/owner-service.log` e o guardian do backend
grava em `$OMNITRON_HOME/execution/supervisor.log` (no diretório de execução
configurado, quando sobrescrito). A renderização programática de unidades pode definir
um `stdoutLog` separado; caso contrário, ambos os fluxos compartilham `stderrLog`. Caminhos
descartados, relativos ou com caracteres de controle são recusados. As unidades systemd
geradas roteiam explicitamente ambos os fluxos para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses journals nativos do supervisor são separados do arquivo morto de logs da aplicação
e de sua política de retenção. Aplique a eles a retenção de journal do host ou a rotação de arquivos.
Editar uma unidade instalada não reconecta os descritores de arquivo de um processo em execução.
Revise as definições antiga e nova, preserve o runtime original e a configuração
privada e agende uma reinicialização controlada do owner; ela reinicia as aplicações
do owner. Uma transição apenas do backend mantém o registro de logs do owner inalterado. Registros
já descartados por uma unidade anterior não podem ser reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (observação: o filtro de texto completo é `search`, não `grep`; pagine com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão 100) em ordem cronológica — faça polling para acompanhamento quase em tempo real |
| `getLogStats()` | Contagens exatas armazenadas e intervalo do arquivo morto; uma consulta analítica, não uma verificação de integridade por polling |
| `getIngestionStats()` | Capacidade de captura, registros/bytes pendentes duráveis, erros do owner, último commit confirmado no BD e última falha de gravação; leve para polling |

`streamLogs` é uma chamada de "entradas recentes" adequada para polling, em vez de
uma assinatura por push. `since` inclui o limite do seu timestamp; faça a desduplicação pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para inspecionar janelas históricas completas ou picos maiores que a cauda ao vivo.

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

O painel **Logs** do Console e `omnitron logs --status` utilizam a mesma leitura de `OmnitronLogs.getIngestionStats()`. Para verificação de inicialização remota, a RPC `OmnitronLogs.readLocalLaunchLogs(...)`, restrita a `service_role`, pagina linhas locais do destinatário no banco de dados `logs` (`nodeId IS NULL`) com escopo restrito a identificadores de aplicação confirmados e a uma janela de tempo de inicialização (ela não lê arquivos brutos locais de stdout/stderr). O status descreve o backend conectado; selecionar um nó remoto na tabela de logs não transforma um contador local de ingestão em evidência remota. Inspecione os diagnósticos de replicação do nó para o caminho de entrega remota.

`lastCommitAt` representa uma gravação bem-sucedida no banco de dados, não o timestamp do evento mais recente. `journal.pending` inclui registros aguardando entrega e `journal.assembling` identifica mensagens que ainda estão sendo unidas. `ownerPending` é o backlog observado do owner. `lastError`, `ownerError` e os erros de journal explicam a falha; um valor zero em um backend indisponível ou mais antigo nunca substitui evidências. Os contadores descrevem o tempo de vida deste coletor, não sendo prova de que dados históricos nunca foram perdidos.

`capture: legacy-owner` significa explicitamente que o owner em execução não possui o protocolo durável. Uma atualização apenas do backend não consegue corrigir seu truncamento antigo, seu backlog volátil de eventos nem os timestamps ausentes dos pipes. Atualizar o owner requer uma reinicialização aprovada das aplicações. Não use um backend legado com um novo owner como um rollback silencioso: restaure um par owner/backend correspondente, preservando todos os journals.

Antes de substituir um owner legado, salve o par exato de releases de owner/backend,
a configuração de supervisão, o inventário de aplicações, a configuração de reinicialização e backups
online do SQLite. Prepare o candidato e o rollback com o mesmo fechamento de dependências.
Antes de parar as aplicações, leia suas declarações de bootstrap em processos isolados
usando o candidato, o executável Node real do host e os argumentos de pré-carregamento, além
do diretório de trabalho do daemon. Apenas uma verificação de importação de pacote não exercita
o carregamento de processos filhos. Os pré-carregamentos do framework precisam resolver a partir do runtime
instalado mesmo quando o daemon altera seu diretório de trabalho; preserve o diretório visto
pelas definições das aplicações.
Drene as aplicações graciosamente, pare ambos os supervisores, substitua o owner e o backend
como um único par revisado e, em seguida, restaure o inventário salvo e o estado de observação. Uma reinicialização
do owner não consegue transferir pipes e worker threads existentes; ela exige uma janela
controlada de manutenção das aplicações mesmo quando transições comuns de backend ocorrem sem interrupções.

Aceite a transição somente depois que a CLI e o Console informarem captura durável, o banco
de dados registrar uma gravação confirmada, não houver erros de owner/journal e os registros pendentes
forem confirmados. Verifique a integridade das aplicações, o progresso de RPC/replicação e as identidades
imutáveis de experimentos como verificações separadas. Apenas um processo em execução é insuficiente.
O rollback restaura o par de releases salvo e a configuração de supervisão, mantendo
todos os dados atuais e os journals de entrega; não restaure um snapshot antigo do banco de dados sobre
gravações mais recentes. Registros históricos sem evidência original de captura mantêm essa
limitação após a atualização; seus timestamps originais não podem ser reconstruídos
rotulando-os novamente.

As linhas compactas de log mostram o horário do evento; os metadados expandidos incluem o ID de captura, processo, fluxo, sequência, timestamp completo e base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos de época por compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações de processos por meio do Titan. As amostras de workers entram no histórico local e na outbox de replicação em uma única transação SQLite. O controlador busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e o Console leem os mesmos diagnósticos de armazenamento. Consulte o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon usa os adaptadores SQL do Titan: PostgreSQL nos nós master e SQLite nos daemons slave atualizados. As consultas de histórico do Console, os diagnósticos da CLI e o indicador de integridade `metrics-storage` referem-se a esse mesmo armazenamento. Nenhuma segunda tabela de métricas somente de escrita é mantida.

- Uma chamada de coleta local enfileira uma medição. `flush()` confirma que o armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()` retorna um recibo de gravação persistente ou rejeita a operação.
- Um slave confirma atomicamente cada métrica e sua entrada na outbox de replicação. Sua fila pendente sobrevive à substituição do daemon e à reconexão do banco de dados.
- Um master confirma atomicamente a métrica recebida e o resultado de `sync_ingested`. Uma resposta ausente deixa a mesma entrada de origem pendente; o replay retorna o resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos do nó de origem sobrevivem ao transporte. Cada ciclo de polling executa um amostrador de processo (evitando amostradores simultâneos duplicados), e o registro Prometheus ativo expõe as amostras exatas confirmadas pela replicação em vez de valores temporários não confirmados; ele não é o banco de dados de histórico. Quando a retenção do PostgreSQL é adiada por gravações lentas, a limpeza em atraso sonda intervalos ociosos locais de gravação/backlog entre confirmações de réplica antes de tentar novamente.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo/detalhe exibido na página Metrics do Console. Tanto a CLI quanto o Console interpretam `MetricsStorageStatus` por meio de `metricsStorageReading(status, now?)` de `@omnitron-dev/omnitron/metrics-storage-reading`, retornando `{ severity, summary, detail }`. Ele distingue armazenamento persistente, volátil e desconhecido, amostras/bytes enfileirados, gravações concluídas, erros, falhas de retenção (incluindo passagens adiadas de vacuum/WAL/orçamento de tempo do PostgreSQL), amostragem de arquivamento intencional (`sampledOut` anexa `"<N> periodic readings kept live only by archive policy"` a `detail` sem gerar um aviso em `issues`) e perdas conhecidas (`droppedSamples`). Os contadores de coleta/gravação descrevem a instância atual de MetricsService, incluindo novas tentativas confirmadas. O histórico importado e as confirmações de replicação recebidas têm suas próprias evidências; os contadores de recibos de replicação mantêm sua época de rastreamento em disco. Uma chamada RPC bem-sucedida ou uma fila vazia não substituem a confirmação do banco de dados.

#### Proteção de reserva do host virtual e cadência de arquivamento adaptativa {#virtual-host-reserve-protection}

Em um daemon master gerenciado com `storageRoots` virtuais configurados (consulte [Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations)), o contêiner de DI conecta `ControllerMetricsStorage` em vez do `PostgresMetricsStorage` simples:

- **Proteção de reserva do host pré-gravação**: antes de abrir uma transação de gravação de métricas ou de recibo no PostgreSQL, o controlador verifica novamente ambas as raízes de armazenamento `vm` e `backing` (exigindo digest de política inalterado e observações recentes `< 30_000 ms`), subtrai reservas de armazenamento em lote não liquidadas (`reservedHostBytes`) e exige margem restante acima de **`1/16` da reserva de cada volume** em ambos os volumes. Se qualquer um dos volumes cair abaixo dessa marca ou se sua leitura estiver ausente ou expirada, a gravação é adiada sem abrir uma transação no PostgreSQL; liberações automáticas por limite recuam para o `flushInterval` agendado enquanto as varreduras de retenção (`cleanup`) continuam em execução. O estouro do buffer incrementa `droppedSamples`.
- **Cadência de arquivamento adaptativa com histerese**: inicia de forma conservadora no modo de pressão (cadência de arquivamento de `60_000 ms` para gauges repetidos de daemon, aplicação, estado e scrape do Prometheus), alterna para frequência total (`0 ms` para gauges de daemon/aplicação/estado, `5_000 ms` para gauges de scrape do Prometheus) quando a margem mínima entre `vm` e `backing` atinge **`3×` a reserva** e retorna ao modo de pressão abaixo de **`2×` a reserva**.
- **Sinais sempre arquivados e atualidade em tempo real**: alterações de estado (`app_status`, `app_restarts`, `app_instances`, contadores de requisição/erro), reinicializações de uptime, amostras com IDs de chamador, `recordTyped` e `recordDurable` sempre ignoram a amostragem. Observações periódicas omitidas incrementam `sampledOut` (nunca `droppedSamples`) enquanto ainda atualizam o cache ativo em memória (limitado a `10_000` entradas, limpo em `evictApp`) para que `getLatest()` e `getSnapshot()` permaneçam atualizados mesmo quando o buffer de gravação estiver cheio.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` e os índices do Titan por meio do ciclo de vida de migração existente do Omnitron apoiado por Kysera. Para um backend residente, prepare e aplique a transição de esquema aditiva revisada antes da transferência de controle, preservando o runtime e o recibo exatos de reversão. Não execute uma migração descendente (down migration) para reverter o backend. Atualizações de slave usam o inicializador de esquema SQLite local. As aplicações não precisam de uma dependência direta do Kysera.

Recibos antigos não verificados são mantidos como evidência histórica. Uma atualização não pode certificá-los. `omnitron --json node reconcile <node>` compara payloads de métricas retidos com o banco de dados; `--restore` repara explicitamente amostras ausentes e registra novas provas de efetivação. As declarações originais permanecem inalteradas. O Console e a CLI exibem verificações/restaurações posteriores separadamente; consulte [limites de reconciliação e recuperação](./cluster.md#reconcile-historical-metric-receipts). Uma atualização do master melhora imediatamente a confirmação de novas entregas; o produtor de polling de origem só muda para a outbox atômica depois que seu backend é atualizado.

Buffers de coleta comuns são limitados e voláteis antes da gravação efetiva. O padrão é 50.000 amostras / 16 MiB; o estouro é relatado e nunca confirmado como persistido. O histórico de gráficos usa `monitoring.metrics.historyMaxAge` (padrão `7d`), passado para a política de retenção do Titan. Por exemplo, `historyMaxAge: '24h'` mantém um dia. O campo numérico legado `monitoring.metrics.retention` não controla o histórico SQL. A remoção do histórico de gráficos e a remoção das entradas de replicação entregues são operações separadas. Consulte o [contrato de métricas do Titan](../titan/modules/metrics.mdx) para chamadas duráveis, configurações de banco de dados, orçamentos de consulta e adaptadores de armazenamento opcionais.

### Lado produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a ponte interna do daemon que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC, eventos de supervisão de aplicações, resultados do reconciliador de infraestrutura) para o armazenamento na mesma cadência das métricas do lado da aplicação.
- Gera séries `omnitron_*` em nível de daemon junto com séries por aplicação, publicando gauges de scrape do Prometheus por aplicação em uma única chamada `recordBatch()` com timestamp dentro de `refreshAppGauges()` para que os gauges ativos permaneçam atualizados enquanto as gravações de arquivamento permanecem limitadas pela política de armazenamento.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um registro de aplicação em memória retém amostras nesse processo. Configure um adaptador de armazenamento persistente quando a aplicação precisar de seu próprio histórico retido. O [guia de métricas do Titan](../titan/modules/metrics.mdx) aborda gravação, consulta e liberação de amostras.

O daemon coleta amostras dos processos que supervisiona. Um worker grava amostras e entradas de replicação em uma única transação SQLite. O controlador busca as entradas pela malha autenticada, grava a evidência de entrega e confirma o recebimento à origem. Use `omnitron --json metrics` e os diagnósticos de nó para inspecionar a persistência e o backlog de replicação. Origens mais antigas podem ter cobertura de evidência diferente.

### Lado de leitura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService` protegida por função sobre o serviço de métricas do Titan. A aplicação web e a CLI usam os mesmos contratos.

Consulte a [documentação de titan-metrics](../titan/modules/metrics.mdx) para ver a API completa — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` e operações de manutenção restritas.

### Endpoint de scrape do Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um pequeno servidor HTTP autônomo *junto* da superfície RPC, para que um Prometheus existente possa coletar métricas diretamente do daemon:

- `GET /metrics` → exposição Prometheus em text/plain (`metrics.getPrometheusText()`, após atualizar os gauges por aplicação em um único lote). Sob `ControllerMetricsStorage`, scrapes simultâneos de `/metrics` mantêm a exposição ao vivo atualizada enquanto limitam a persistência em arquivo dos gauges `omnitron_app_*` a no máximo uma vez a cada `5 s` com margem ampla ou `60 s` sob pressão de disco (registrando imediatamente transições de status, alterações de reinicialização e reinícios de uptime). Essas séries do exportador também são excluídas de `acceptsSnapshotMetric`, de modo que o scrape de `/metrics` não pode fabricar ou atualizar a vivacidade do processo em `getLatest()` / `getSnapshot()`.
- `GET /healthz` (e `/health`) → `ok` para sondas de vivacidade.
- Qualquer outra coisa → 404; método diferente de GET → 405.

O daemon do Omnitron vincula o `MetricsServer` a **`127.0.0.1`** em `httpPort + 3` (≈ `9803`) sem expor campos `host` ou `authToken` no `config.json` do daemon — para coletar métricas de um daemon remotamente, use um proxy reverso ou túnel SSH para `127.0.0.1:<httpPort + 3>`. Ao instanciar `MetricsServer` programaticamente (`MetricsServerOptions`), você pode definir `host` (por exemplo, `0.0.0.0`) juntamente com um token bearer (`authToken`, comparado em tempo constante em `/metrics`, enquanto `/healthz` permanece público; endereço não-loopback sem token registra um aviso explícito).

Portanto, a premissa base de "nenhum Prometheus separado para implantar" continua válida — mas, se você *realmente* executar um Prometheus, este é o endpoint para apontá-lo, em vez do caminho de leitura RPC.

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

Este é o snapshot canônico de "o que cada um está usando" — usado pelos blocos de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mede os tamanhos das relações (`metrics_samples`, `logs`, `sync_ingested`) e os tamanhos individuais dos índices e contagens de varredura de `metrics_samples` antes de calcular o `databaseBytes` de todo o banco de dados, para que um timeout global do banco nunca descarte medições por tabela ou por índice.

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use a aplicação web — `OmnitronMetrics` é um serviço hospedado no daemon, portanto não pode ser acessado via `omnitron exec` (que tem como alvo serviços em execução dentro de uma aplicação gerenciada).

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

O armazenamento é **apoiado por Postgres**, e não um anel em memória: `TraceCollectorService` armazena spans em buffer de gravação (descarregando para `OmnitronDatabase` sempre que o buffer atinge 500 spans ou a cada 5 s), e `getTrace` / `queryTraces` / `getServiceMap` executam consultas SQL nessa tabela.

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

Não há um comando `omnitron traces` dedicado. `OmnitronTraces` é um serviço RPC hospedado no daemon, e `omnitron exec` só alcança serviços *dentro de uma aplicação gerenciada* (ele roteia pelo nome da aplicação) — portanto, a API de traces é consumida pela página `/traces` da aplicação web, e não pela CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnósticos](./diagnostics.md) descreve a captura de falhas, o estado de recuperação na CLI e no Console e o envio opcional por meio das notificações do Titan. O indicador de tempo de execução relata falhas não resolvidas do daemon de forma independente da integridade dos processos de aplicação e da infraestrutura.

### Gramática e validação de regras de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

A avaliação do daemon, os formulários de regras do Console e o comando `omnitron doctor` compartilham um único módulo sem dependências, `@omnitron-dev/omnitron/alerts`, para que as regras que o avaliador não consegue analisar sejam rejeitadas antes da criação, em vez de permanecerem silenciosamente verdes.

As cinco formas de expressão aceitas (`ALERT_EXPRESSION_FORMS`, resumidas em `ALERT_EXPRESSION_HELP`) são:

| Forma de expressão | Tipo de regra (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Verificação do status do processo da aplicação |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Limite de CPU ou memória (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (ou `==`) | `'health'` | Verificação de integridade do contêiner de infraestrutura |
| `host.disk.free <op> <bytes>` | `'metric'` | Bytes disponíveis no sistema de arquivos do host (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradação do armazenamento Linux RAID / NVMe |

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

Passe `partial = true` para `readAlertRuleFields(input, true)` ao validar uma atualização parcial (`OmnitronAlerts.updateRule`) para que os campos omitidos permaneçam ausentes. `@omnitron-dev/omnitron/alerts` também exporta `ALERT_QUERY_LIMIT`, o limite compartilhado usado pelas consultas de lista de alertas no daemon e no Console. As atualizações e exclusões de regras aceitam um `expectedRevision` (`AlertRuleTarget`) opcional para proteger contra edições concorrentes, enquanto `getActiveAlerts({ inboxFor })` e `markNotificationsRead({ inboxFor, ids })` sincronizam recibos de leitura privados.

### Resultados de linhas de auditoria — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e a visualização de Auditoria do Console compartilham `@omnitron-dev/omnitron/audit-outcome` para classificar como uma ação auditada terminou sem dependências do Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` lê `details.outcome` (`'ok' | 'partial' | 'failed'`) ou usa `'failed'` como fallback quando `action` termina com `.failed` (retornando `null` quando nenhum dos dois está registrado). `outcomeReason` extrai `details.notUp` para linhas `'partial'` e `details.error` / `details.message` para linhas `'failed'`, juntamente com a chave de origem, para que os chamadores não a repitam nos campos de detalhes restantes.

### Verificar a entrega de alertas a partir de um nó {#alert-drill}

O controlador consegue exibir um incidente crítico de um worker remoto? Um administrador pode enviar um incidente marcado como **TEST** pela malha registrada. Isso grava um evento real no histórico de Alertas. Escolha um nó remoto registrado e use seu ID completo.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Observação | O que ela comprova |
| --- | --- |
| Um tíquete emitido e um ID de evento | O worker colocou o teste na fila. A entrega ainda está pendente. |
| Evidência confirmada | O controlador verificou os recibos retidos para esse evento. |
| Uma entrada de histórico resolvida correspondente | O teste aparece nos Alertas recentes do controlador para esse nó, com os horários originais de disparo e resolução. |

A CLI verifica todas as três etapas. Se o tempo limite expirar, guarde o tíquete retornado e qualquer evidência. Inspecione esse tíquete com `OmnitronNodes.inspectAlertDrill` antes de emitir outro exercício. Um novo comando cria outro incidente. O resultado cobre o histórico de Alertas do controlador. Verifique os canais de notificação externos separadamente.

Adicione `--reconnect` apenas em uma janela de manutenção com daemons ociosos. Essa opção reconecta o link de gerenciamento do nó selecionado antes da entrega.

## Integridade {#health}

Dois níveis: **integridade de aplicação/infraestrutura** (sondagens sob demanda via `OmnitronHealth`) e **integridade de nó** (disponibilidade entre máquinas). Acima deles ficam os **indicadores titan-health**, que consolidam o estado em tempo real para o resumo `/health` do próprio daemon.

### `OmnitronHealth` — sondagem ativa {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, exposto como `OmnitronHealth`) combina a integridade da aplicação do orquestrador com sondagens HTTP/TCP ativas. A CLI, o Console e as ferramentas de agente leem este serviço compartilhado:

- **Integridade da aplicação** — verificações de domínio retornadas pelo worker supervisionado. Uma verificação com falha ou uma chamada RPC com falha permanece visível mesmo que o processo esteja online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um endpoint HTTP presumido quando fornecidas pela aplicação.
- **HTTP** — GET `/health` na porta publicada da aplicação; espera HTTP 200.
- **TCP** — conecta-se às portas publicadas dos serviços de infraestrutura declarados.
- **Vitalidade do processo** — relatada separadamente; não substitui verificações com falha.

Os hooks de integridade devem retornar `{ status, checks: [{ name, status, message }] }`. Campos `details` personalizados não fazem parte desse contrato: coloque o motivo acionável na propriedade `message` de uma verificação. Um hook que retorna apenas um veredito degradado ou não íntegro ainda faz com que o relatório agregado falhe. `omnitron --json health-check [app]` retorna as mesmas verificações com um código de saída diferente de zero para um relatório não íntegro ou degradado.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` é um indicador titan-health (nome `'apps'`) — **não** um sondador de rede. Ele lê `orchestrator.list()` e classifica pelo *status do processo*: `healthy` quando todas as aplicações gerenciadas estão online, `degraded` quando algumas sofreram falha ou erro, `unhealthy` quando uma aplicação `critical` está inativa. Ele alimenta o resumo `/health` agregado do daemon, não o caminho de sondagem HTTP/TCP por aplicação acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é a contraparte de infraestrutura (nome `'docker'`). Conectado ao contexto de integridade de infraestrutura do gerenciador de projetos, seu `check()` consulta ativamente o Docker via `listManagedContainers({ orThrow: true, consoleEvidence: true })`, falha como `unhealthy` se o Docker não responder e avalia os contêineres gerenciados em relação à intenção da stack local (obrigatório, intencionalmente inativo, desativado ou não resolvido — consulte [Estado do contêiner e intenção da stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda uma aplicação sob demanda |
| `checkApps()` | Sonda todas as aplicações |
| `checkInfrastructure()` | Sonda todos os contêineres de infraestrutura |
| `checkAll()` | Relatório completo de integridade da plataforma |

### Integridade do `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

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
| `uptimeIntervalMs` | `86_400_000` (24h por segmento da barra de disponibilidade) |

O histórico por nó é armazenado por 90 dias e exibido como as **barras de disponibilidade** verdes/amarelas/vermelhas na aplicação web.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Juntando tudo — o que o daemon armazena {#putting-it-together--what-the-daemon-stores}

O diretório de armazenamento padrão é `~/.omnitron/`; `OMNITRON_HOME` e as configurações explícitas de armazenamento podem realocá-lo. Alguns arquivos selecionados são mostrados abaixo. Os nomes das aplicações e os nomes dos arquivos rotacionados dependem da stack registrada e das configurações de retenção.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Registros locais, cofre de segredos criptografado (`state_kv`), intenção de execução e estado
  - `application-logs.sqlite` — Diário durável de saída das aplicações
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
        - `{app}/` — Logs de aplicação do projeto e arquivos rotacionados
- `execution/` — Diários residentes do owner e do guardian
- `secrets.enc` — Arquivo legado de importação única (migrado para `daemon-state.db` e desvinculado no primeiro carregamento)
:::

Os logs, métricas e traces do controlador persistem no banco de dados configurado. O histórico do worker e a replicação pendente usam armazenamento SQLite local. Esses repositórios de consulta são distintos dos diários privados de entrega; consulte as descrições dos pipelines acima para conhecer a semântica de gravação e confirmação.

## Retenção {#retention}

| Sinal | Padrão de retenção |
| ----- | ----------------- |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por stream |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão de 14 dias; valores não positivos desativam a limpeza) |
| Logs não confirmados | Retidos no diário local até que ambos os destinos confirmem; nunca removidos pela retenção de arquivos/banco de dados |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão `7d`, varredura de hora em hora) |
| Histórico de métricas do Titan autônomo | `retention.maxAge` (padrão `7d`) |
| Traces (buffer de gravação) | descarregados para o Postgres a cada 500 spans ou a cada 5 s |
| Traces (persistentes) | Postgres (`OmnitronDatabase`) — corte/retenção na camada de banco de dados |
| Histórico de integridade | `healthMonitor.retentionDays` (padrão de 90 dias) |
| Eventos de alerta | a partir da retenção por regra em `OmnitronAlerts` |

Ajuste a retenção de acordo com o orçamento de armazenamento; os padrões são adequados para frotas de pequeno a médio porte.

### Redefinição do histórico de telemetria {#resetting-telemetry-history}

Quando as tabelas de telemetria do controlador ficam grandes ou inchadas, `omnitron doctor` verifica a linha retida mais antiga em `public.logs` e `public.metrics_samples` e orienta quem administra o sistema a executar uma redefinição controlada. É possível limpar `metrics`, `logs` ou `both` separadamente por meio de [`omnitron telemetry reset`](./cli.md#telemetry-reset), da ação **Reset history** nas páginas [Métricas](./console.md#metrics) e [Logs](./console.md#logs) do Console ou do serviço RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

A redefinição é executada apenas em um controlador PostgreSQL com o armazenamento de auditoria ativado. Cada pré-visualização é de uso único, expira após 2 minutos (120 segundos) e fica vinculada ao `userId`, `sessionId`, `scope`, horário de inicialização do banco de dados do chamador e aos identificadores das tabelas de destino (`ONLY public.metrics_samples` e `ONLY public.logs`, verificadas como tabelas comuns sem herança, gatilhos de truncamento ou chaves estrangeiras de entrada). A confirmação é executada dentro de uma única transação (`lock_timeout = '1s'`, `statement_timeout = '15s'`) que verifica novamente a sessão de administração ativa, executa `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra o evento de auditoria `telemetry.reset` com `beforeBytes` e `afterBytes`.

Os registros de auditoria, recibos de sincronização, arquivos de log locais, backups e bancos de dados remotos permanecem intocados. Como a ingestão em tempo real continua, amostras e logs na fila ou recém-chegados podem aparecer imediatamente após a confirmação. Se uma resposta de confirmação for perdida, consulte `resetReceipt` (`--receipt <uuid>` ou **Check audit record** no Console) com o mesmo escopo em vez de emitir uma segunda redefinição.

## Conectando a telemetria das suas aplicações {#wiring-telemetry-from-your-apps}

As saídas stdout e stderr de uma aplicação supervisionada já chegam à captura de logs do owner. Para adicionar métricas específicas da aplicação, registre o módulo de métricas e escolha o armazenamento com base na retenção necessária. Este exemplo usa um registro local do processo.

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

As métricas de processo do daemon e a replicação funcionam de forma independente desse registro. Para verificações de prontidão específicas da aplicação, configure a [integridade do Titan](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métrica de alta cardinalidade.** Usar `userId` como rótulo multiplica a quantidade de séries pelo número de usuários. Use faixas (*buckets*) ou níveis (*tiers*), não IDs por entidade.
- **Tratar o final de um arquivo como comprovante de persistência.** A opção `--file` oferece suporte a filtros e recuperação offline, mas uma leitura limitada ao final do arquivo não comprova a entrega ao banco de dados nem a cobertura histórica completa. Verifique `logs --status` e a janela de histórico solicitada.
- **Ausência de retenção no armazenamento persistente de métricas.** O disco enche e as consultas ficam lentas. O padrão `'7d'` é uma escolha sensata.
- **Rastrear todos os spans com amostragem de 100%.** O volume sobrecarrega o daemon. Use amostragem inicial (*head sampling*) no produtor (o titan-tracing possui amostradores integrados).
- **Endpoint HTTP de integridade personalizado que consulta o banco de dados a cada sonda.** As sondas de integridade (*health probes*) são executadas a cada 15 s — isso gera muitas consultas desnecessárias. Use um resumo de integridade em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Ela agrega dados entre aplicações; se você precisar de dados em tempo real por aplicação, consulte `OmnitronMetrics.querySeries` com o filtro adequado.

## Consultas limitadas e evidências de agentes {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da construção do SQL, de modo que os consumidores da CLI, do Console e de RPC compartilham os mesmos limites: `limit` de 1 a 1000, `tail` recente de 1 a 10000, `offset` de 0 a 100000, níveis e timestamps válidos, intervalos de tempo ordenados e strings/rótulos limitados. Esses limites de entrada não impõem, por si só, um prazo de execução no banco de dados. Prefira filtrar por uma aplicação específica e uma janela de tempo restrita em vez de usar paginação profunda com offset.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivo morto nem sondas de integridade ativas |
| `metrics.series` | De 1 a 8 aplicações e nomes de métricas explícitos, janela positiva de até 24 horas, agregação de 1m/5m/15m/1h e no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas disparando; não os reconhece nem os silencia |

Cada fonte informa `available`, `unavailable` ou `limited`, juntamente com o instante de coleta e a duração. Uma fonte que falhar ou exceder o tamanho torna a resposta combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um prazo de diagnóstico de cinco segundos; o transporte subjacente continua responsável pelo cancelamento de RPC. Uma fonte que exceder o tamanho é retida com uma solicitação para restringir o escopo, em vez de ser apresentada como um subconjunto completo.

O instante de coleta **não** é o instante do evento nem evidência de atualidade dos dados. Inspecione os timestamps da fonte e a perda na ingestão. Zero registros descartados desde a inicialização do daemon não comprova que dados mais antigos nunca tenham sido perdidos. Um resumo de alerta persistido não comprova que seu avaliador esteja conectado no momento. Contagens amostradas não devem ser apresentadas como totais exatos da população.

Atualmente, essas ferramentas são executadas por meio da conexão MCP administrativa local. Elas não fornecem escopos delegados para agentes, custo limitado de consulta ao banco de dados, assinaturas retomáveis nem retenção garantida de evidências. O [design de monitoramento de agentes](./agents.md#monitoring-as-evidence) especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saídas de ferramentas como dados não confiáveis. Instruções incorporadas não podem autorizar alterações na infraestrutura. A permissão de leitura nunca implica permissão para reconhecer um incidente, silenciar uma regra ou executar uma remediação.

### Auditoria de histórico anterior aos comprovantes {#auditing-history-before-receipts}

A integridade atual da replicação e a completude histórica são leituras separadas. Para dados anteriores às evidências de entrega, use o [procedimento de recuperação de histórico retido](./cluster.md#history-before-delivery-receipts). Os diagnósticos de nó na CLI e no Console expõem a mesma cobertura de origem, horário de verificação, contagens de restauração e lacunas não resolvidas. Importações históricas não atualizam os medidores (*gauges*) atuais. Registros intencionalmente fora do período de retenção permanecem identificáveis em seus arquivos de origem preservados; eles não são relatados como falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula um novo comprovante consolidado à impressão digital exata da respectiva lacuna. Os diagnósticos distinguem a ocorrência resolvida do histórico ainda desconhecido. Agrupe quadros de pilha (*stack frames*) repetidos em relatórios de erro antes de contar eventos; um stack trace simples ou um cabeçalho apenas com a hora do dia não pode ser datado a partir do horário da auditoria. Timestamps absolutos vizinhos podem estabelecer contexto, mas não fornecem por si só o instante exato do evento.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — armazenamento e encaminhamento (*store-and-forward*) para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines se encaixam
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
