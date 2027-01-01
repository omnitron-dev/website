---
sidebar_position: 10
id: "pt-br/omnitron/observability"
slug: "/pt-br/docs/omnitron/observability"
title: "Observabilidade"
description: "Como logs, métricas, traces e saúde fluem pelo Omnitron."
locale: "pt-br"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# Observabilidade {#observability}

Aplicações supervisionadas podem emitir logs, métricas, traces e sinais de saúde por meio do Titan e do Omnitron. Os sinais disponíveis dependem dos módulos da aplicação, da instrumentação e do armazenamento configurado. Um daemon em execução não implica instrumentação completa. A base de referência não exige uma implantação separada de Prometheus, Loki ou Tempo.

Esta página descreve esses pipelines de ponta a ponta para que você saiba qual
parâmetro ajustar e qual armazenamento inspecionar quando algo der
errado.

Verificado em relação a `apps/omnitron/src/{observability,monitoring,services}/`.

## Os quatro pipelines {#the-four-pipelines}

| Sinal | Responsável | Armazenamento | Exposição |
| ----- | ----------- | ------------- | --------- |
| **Logs** | Captura do Titan PM + `LogManager` + `LogCollectorService` | Diários privados de entrega em SQLite; arquivos por aplicação; `logs` em PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Métricas** | `MetricsBridge`, armazenamento do Titan e `OmnitronSync` | PostgreSQL em controladores, histórico e outbox em SQLite em workers | CLI e Console consultam `OmnitronMetrics` |
| **Traces** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), com buffer de escrita | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Saúde** | `OmnitronHealth` (sondas de aplicação/infraestrutura) + monitor de saúde `OmnitronNodes` (frota) | janela deslizante no armazenamento de estado / histórico do nó | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logs {#logs}

### Captura, persistência e reprodução {#capture-persistence-and-replay}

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

O Titan PM instala a captura de saída antes da prontidão, inclusive para workers substituídos por um pool. Um único leitor UTF-8 processa cada pipe desde a criação do processo até o EOF. Uma inicialização com falha não exige que um `WorkerHandle` exista antes de a saída chegar ao armazenamento. O stdout e o stderr de instâncias de processo diferentes são montados separadamente. O mesmo registro canônico alimenta os arquivos, o banco de dados e a replicação.

Os arquivos locais de entrega são `data/application-logs.sqlite` e `data/backend-logs.sqlite` sob o diretório de armazenamento configurado do Omnitron. Eles usam SQLite WAL com `synchronous=FULL` e permissões privadas. Mensagens pendentes e registros finalizados sobrevivem à substituição do processo. Nenhum descarte do mais antigo primeiro é aplicado a logs não confirmados. A recuperação verifica a inicialização do host e a identidade de início do processo gravador, não apenas seu PID. Ela revisita periodicamente registros inacabados, para que um backend anterior que morra após a transferência não os deixe retidos até outra reinicialização. Se o tempo de vida do gravador original não puder ser verificado, esses bytes permanecem pendentes com um diagnóstico explícito; eles não são finalizados enquanto um gravador ainda puder estar montando-os. No macOS, todos os leitores de processo usam o UUID da sessão de inicialização e um timestamp de criação capturado explicitamente em UTC. Timestamps legados não preservavam seu fuso horário: uma alteração de formatação ou uma identidade mista legado/UTC não prova que o gravador foi encerrado. Seus bytes inacabados permanecem pendentes até que o encerramento nativo ou uma mudança verificada na inicialização do host seja observada. Se a captura não conseguir gravar no seu diário, o pipe é pausado e a gravação do mesmo quadro é tentada novamente. Monitore a disponibilidade de armazenamento: a contrapressão pode eventualmente bloquear uma aplicação que continue escrevendo em um pipe cheio.

Uma resposta do banco de dados só é confirmada depois que a transação que a envolve realiza commit. A confirmação no PostgreSQL exige `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` e uma tabela `logs` com logging (logged). O SQLite persistente exige WAL com `FULL`/`EXTRA` ou um diário de rollback em disco com `EXTRA`. As linhas locais e o outbox de replicação de um slave compartilham uma única transação. As novas tentativas mantêm os IDs originais; conteúdo conflitante sob um ID existente é preservado e relatado, nunca sobrescrito.

Falhas de banco de dados e de outbox usam o formatador de diagnóstico limitado do Titan, incluindo as falhas subjacentes de conexão de um `AggregateError` com mensagem vazia. Formatos comuns de credenciais são ocultados. Uma confirmação com falha rejeita a drenagem atual e preserva os mesmos registros para uma nova tentativa posterior; ela não entra imediatamente em loop durante a confirmação do responsável ou o desligamento. O status de ingestão da CLI e o Console usam a mesma leitura e exibem separadamente falhas de ingestão, do diário local e do diário do responsável. Um erro vazio relatado por um backend mais antigo ainda é uma falha, com um aviso explícito de que seus detalhes não estão disponíveis.

A projeção em arquivo tem sua própria confirmação. Antes de anexar, o diário registra a identidade do arquivo e o deslocamento original. Após uma falha abrupta, bytes completos correspondentes são aceitos uma única vez; uma anexação parcial comprovada é reproduzida a partir desse deslocamento. Bytes não relacionados ou substituídos geram um diagnóstico e permanecem intactos. A rotação e a compressão são serializadas com as anexações. A retenção de arquivos pode remover arquivos históricos confirmados de acordo com `maxSize`/`maxFiles`; ela não descarta registros de entrega pendentes.

### Tempo e mensagens multilinhas {#time-and-multiline-messages}

- Uma mensagem estruturada mantém o timestamp fornecido. O PostgreSQL armazena microssegundos; o timestamp original também é preservado nos metadados de captura. A ordenação nunca fabrica frações de segundo. A sequência de captura e os IDs estáveis são separados do horário do evento.
- Mensagens não estruturadas carregam o horário da primeira leitura do pipe pelo processo pai. Esse é o horário de captura, não uma prova de quando o processo filho gerou o texto. O detalhe do registro identifica o horário como `reported`, `captured`, `inferred` ou o legado `observed`.
- Linhas JSON definem limites explícitos. Continuações indentadas e saídas stderr não estruturadas contíguas são montadas por processo/stream até o próximo limite estruturado ou 100 ms de ociosidade. A saída em texto simples arbitrário não possui um protocolo universal de limite de mensagem; use JSON estruturado delimitado por quebra de linha para obter limites exatos definidos pela aplicação.
- Um registro multilinhas pendente é gravado no diário antes de ser considerado aceito. Um responsável interrompido deixa esses bytes recuperáveis. Linhas físicas acima de 256 KiB usam fragmentos encadeados; registros multilinhas grandes demais mantêm uma referência de continuação. Os limites de fragmento são metadados explícitos, não texto descartado.
- Cabeçalhos formatados que exibem apenas a hora do dia exigem inferência de data. Saídas históricas sem data permanecem incertas; esta implementação não inventa timestamps retroativamente para arquivos antigos.

### Arquivos e falhas de inicialização {#files-and-startup-failures}

Aplicações independentes gravam em `logs/{app}/app.log`; aplicações de projeto gravam em `projects/{project}/{stack}/logs/{app}/app.log`. Registros de erro e fatais também vão para `error.log`. Arquivos JSON incluem metadados de captura `_omnitron`. O daemon grava em `logs/omnitron.log`. Os padrões continuam sendo `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; substituições por aplicação usam `observability.logging`.

Proteções nativas de entrada cobrem importações e inicialização antes de o Titan estar disponível. Elas relatam de forma síncrona uma única falha estruturada com horário UTC, ID, componente e stack para o stderr, e preservam um arquivo de origem privado em `$OMNITRON_HOME/data/startup-failures`. O próximo backend funcional importa esses arquivos por meio de seu diário durável com um ponto de verificação atômico de importação. Inicializações repetidas não duplicam a linha. Mantenha esses arquivos de origem como evidência; uma falha de armazenamento ainda pode deixar o stderr como o destino final disponível.

A cauda em memória (tail) é uma visualização de conveniência limitada. O histórico do banco de dados, as entregas pendentes duráveis e os arquivos rotacionados têm retenção e disponibilidade distintas; uma janela ao vivo cheia não é evidência de que não existam outros registros.

A projeção em arquivo durante `LogManager.dispose()` tem um orçamento padrão de cinco segundos,
configurável por meio de `LogManagerConfig.shutdownProjectionTimeoutMs`. Um registro
em andamento termina antes que o diário seja fechado; o próximo registro é adiado quando o
orçamento expira. Isso limita a drenagem do backlog, não uma chamada de E/S travada
do sistema operacional. Registros adiados e intenções de anexação permanecem no SQLite e são reproduzidos após a
próxima inicialização com os mesmos IDs e deslocamentos. Chamadores simultâneos de descarte aguardam a
mesma conclusão. Isso impede que um grande backlog de arquivos derivados retenha indefinidamente
o recibo de desligamento do responsável; isso não descarta nem confirma registros não
gravados. Uma chamada explícita a `flush()` fora do descarte ainda aguarda a projeção em arquivo.

### Journals do owner e do supervisor {#owner-and-supervisor-journals}

O owner de execução residente mantém a posse dos pools de workers mesmo quando o backend é substituído.
Sua saída stdout estruturada inclui os motivos de substituição de workers (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) e o encerramento de processos. Reter
apenas o stderr faz com que esses eventos sejam perdidos, incluindo erros emitidos pelo logger JSON.

Os jobs gerados para o launchd retêm tanto stdout quanto stderr. No modo residente, o
owner grava em `$OMNITRON_HOME/execution/owner-service.log` e o guardian do backend
em `$OMNITRON_HOME/execution/supervisor.log` (dentro do diretório de execução
configurado, quando sobrescrito). A renderização programática de unidades pode definir um
`stdoutLog` separado; caso contrário, ambos os fluxos compartilham `stderrLog`. Caminhos
descartados, relativos ou que contenham caracteres de controle são recusados. As unidades
systemd geradas roteiam explicitamente ambos os fluxos para o journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Esses journals nativos do supervisor são separados do arquivo de logs da aplicação
e de sua política de retenção. Aplique a eles a retenção de journal do host ou a rotação
de arquivos. Editar uma unidade instalada não reconecta os descritores de arquivo de um
processo em execução. Revise as definições antigas e novas, preserve o runtime original e
a configuração privada e agende uma reinicialização controlada do owner; isso reinicia as
aplicações do owner. Uma transferência (handoff) apenas do backend mantém o registro de logs
do owner inalterado. Registros já descartados por uma unidade antiga não podem ser
reconstruídos.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra e retorna entradas (observação: o filtro de texto completo é `search`, não `grep`; pagine com `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Retorna as últimas `tail` entradas (padrão 100) em ordem cronológica — faça polling para acompanhamento quase em tempo real |
| `getLogStats()` | Contagens exatas armazenadas e intervalo do arquivo de logs; uma consulta analítica, não uma verificação periódica de integridade |
| `getIngestionStats()` | Capacidade de captura, registros/bytes pendentes duráveis, erros do owner, último commit confirmado no banco de dados e última falha de gravação; leve para polling |

`streamLogs` é uma chamada de "entradas recentes" adequada para polling, em vez de
uma assinatura push. `since` inclui o limite de timestamp; remova duplicatas pelo ID da linha. A resposta é limitada por `tail`, portanto use `queryLogs` para inspecionar janelas históricas completas ou picos maiores que o tail ativo.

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

`lastCommitAt` indica um commit bem-sucedido no banco de dados, e não o timestamp do evento mais recente. `journal.pending` inclui os registros aguardando entrega e `journal.assembling` identifica mensagens que ainda estão sendo reagrupadas. `ownerPending` é o backlog observado do owner. `lastError`, `ownerError` e os erros do journal explicam falhas; um valor zero em um backend indisponível ou mais antigo nunca substitui evidência concreta. Os contadores descrevem apenas o tempo de vida deste coletor, não provando que dados históricos nunca foram perdidos.

`capture: legacy-owner` significa explicitamente que o owner em execução não possui o protocolo durável. Uma atualização apenas do backend não consegue corrigir o truncamento antigo, o backlog volátil de eventos nem os timestamps de pipe ausentes. Atualizar o owner exige uma reinicialização aprovada das aplicações. Não use um backend legado com um novo owner como rollback silencioso: restaure um par compatível de owner/backend, preservando todos os journals.

Antes de substituir um owner legado, salve o par exato de releases do owner/backend,
a configuração de supervisão, o inventário de aplicações, a configuração de reinicialização e backups
online do SQLite. Prepare a versão candidata e o rollback com o mesmo fecho de dependências.
Antes de parar as aplicações, leia suas declarações de bootstrap em processos isolados
usando a versão candidata, o executável Node real do host e seus argumentos de preload, além
do diretório de trabalho do daemon. Apenas uma verificação de importação de pacote não exercita
o carregamento em processo filho. Os preloads de framework precisam ser resolvidos a partir do runtime instalado
mesmo quando o daemon muda seu diretório de trabalho; preserve o diretório visto
pelas definições das aplicações.
Drene as aplicações de forma graciosa, pare ambos os supervisores, substitua o owner e o backend
como um único par conferido e, em seguida, restaure o inventário salvo e o estado de monitoramento. Uma reinicialização
do owner não consegue transferir pipes e worker threads existentes; ela exige uma janela
controlada de manutenção das aplicações, mesmo quando as transferências comuns de backend ocorrem sem interrupção.

Aceite a transição somente depois que a CLI e o Console informarem captura durável, o banco de dados
registrar um commit confirmado, não houver erros no owner/journal e os registros pendentes forem
reconhecidos. Verifique a integridade das aplicações, o progresso de RPC/replicação e as identidades
imutáveis de experimentos como checagens separadas. Apenas um processo em execução não é suficiente.
O rollback restaura o par de releases salvo e a configuração de supervisão, mantendo
todos os dados atuais e journals de entrega; não restaure um snapshot antigo do banco de dados sobre
gravações mais recentes. Registros históricos sem evidência original de captura mantêm essa
limitação após a atualização; seus timestamps originais não podem ser reconstruídos apenas
rotulando-os novamente.


As linhas compactas de log exibem o horário do evento; os metadados expandidos incluem o ID de captura, o processo, o fluxo, a sequência, o timestamp completo e a base de tempo. O JSON da CLI inclui os mesmos metadados. `LogEntryDto.timestamp` permanece em milissegundos desde a epoch para compatibilidade; use os metadados para inspecionar a precisão fracionária original.

## Métricas {#metrics}

### Fluxo {#flow}

O daemon coleta observações de processos por meio do Titan. As amostras dos workers entram no histórico local e na outbox de replicação em uma única transação SQLite. O controlador busca as entradas pendentes e grava o histórico resultante no PostgreSQL. A CLI e a Console leem os mesmos diagnósticos de armazenamento. Veja o [fluxo de dados de métricas](./architecture.md#data-flow--metrics-aggregation).

### Persistência e confirmação de métricas {#metric-persistence-and-confirmation}

O histórico de métricas do daemon utiliza os adaptadores SQL do Titan: PostgreSQL nos nós master e
SQLite nos daemons slave atualizados. As consultas de histórico na Console, os diagnósticos da CLI e o
indicador de saúde `metrics-storage` referem-se a esse mesmo armazenamento. Não há uma segunda
tabela de métricas somente para escrita.

- Uma chamada de coleta local enfileira uma medição. `flush()` confirma que o
  armazenamento selecionado concluiu as gravações enfileiradas; `recordDurable()` retorna um
  recibo de commit persistente ou é rejeitada.
- Um slave faz commit de cada métrica e da respectiva entrada na outbox de replicação de forma atômica. Sua
  fila pendente sobrevive à substituição do daemon e à reconexão do banco de dados.
- Um master faz commit da métrica recebida e do resultado `sync_ingested` de forma atômica.
  Uma resposta ausente mantém a mesma entrada de origem pendente; o replay retorna o
  resultado existente sem gravar a métrica duas vezes.
- Os timestamps originais das amostras e os rótulos de nó de origem sobrevivem ao transporte. Cada
  ciclo de polling executa um único amostrador de processos (evitando amostradores concorrentes duplicados),
  e o registro Prometheus em tempo real expõe exatamente as amostras confirmadas por
  replicação, em vez de valores preparados não confirmados; ele não é o banco de dados de histórico.
  Quando a retenção do PostgreSQL é adiada por gravações lentas, a limpeza atrasada sonda intervalos
  ociosos do gravador local e do backlog entre commits de réplicas antes de tentar novamente.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

O primeiro comando inclui `storage.status` e o mesmo resumo/detalhe exibido na
página Metrics da Console. Tanto a CLI quanto a Console interpretam `MetricsStorageStatus`
por meio de `metricsStorageReading(status, now?)` de
`@omnitron-dev/omnitron/metrics-storage-reading`, retornando `{ severity, summary, detail }`.
Ela distingue armazenamento persistente, volátil e desconhecido,
amostras/bytes enfileirados, gravações concluídas, erros, falhas de retenção (incluindo
execuções adiadas de vacuum/WAL/orçamento de tempo do PostgreSQL), amostragem intencional
de arquivamento (`sampledOut` anexa `"<N> periodic readings kept live only by archive policy"` a `detail` sem gerar um aviso em `issues`) e
perdas conhecidas (`droppedSamples`). Os contadores de coleta/gravação descrevem a instância atual de MetricsService, incluindo
novas tentativas confirmadas. O histórico importado e os commits de replicação recebidos têm suas próprias
evidências; os contadores de recibos de replicação
retêm sua época de rastreamento em disco. Uma chamada RPC bem-sucedida ou
uma fila vazia não substituem a confirmação do banco de dados.

#### Proteção de reserva do host virtual e cadência adaptativa de arquivamento {#virtual-host-reserve-protection}

Em um daemon master gerenciado com `storageRoots` virtuais configuradas (veja
[Raízes de armazenamento e reservas em lote](./infrastructure.md#storage-roots-and-batch-reservations)),
o contêiner de DI conecta `ControllerMetricsStorage` em vez do
`PostgresMetricsStorage` simples:

- **Guarda de reserva do host antes da gravação**: antes de abrir uma transação de gravação de métricas ou
  de recibo no PostgreSQL, o controlador verifica novamente as raízes de armazenamento `vm` e `backing`
  (exigindo digest de política inalterado e observações recentes `< 30_000 ms`),
  subtrai as reservas de armazenamento em lote pendentes (`reservedHostBytes`) e
  exige uma folga restante acima de **`1/16` da reserva de cada volume** em ambos os
  volumes. Se qualquer um dos volumes cair abaixo dessa marca d'água ou se sua leitura estiver ausente
  ou expirada, a gravação é adiada sem abrir uma transação PostgreSQL;
  os flushes automáticos por limite recuam para o `flushInterval` agendado enquanto
  as varreduras de retenção (`cleanup`) continuam sendo executadas. O estouro do buffer incrementa
  `droppedSamples`.
- **Cadência adaptativa de arquivamento com histerese**: inicia de forma conservadora no
  modo de pressão (cadência de arquivamento de `60_000 ms` para gauges repetidos de daemon, app, estado e
  coleta Prometheus), alterna para frequência total (`0 ms` para
  gauges de daemon/app/estado e `5_000 ms` para gauges de coleta Prometheus) assim que a
  folga mínima entre `vm` e `backing` atinge **`3×` a reserva** e
  retorna ao modo de pressão abaixo de **`2×` a reserva**.
- **Sinais sempre arquivados e atualidade em tempo real**: mudanças de estado (`app_status`,
  `app_restarts`, `app_instances`, contadores de requisições/erros), resets de uptime,
  amostras com IDs do chamador, `recordTyped` e `recordDurable` sempre ignoram a
  amostragem. Observações periódicas omitidas incrementam `sampledOut` (nunca
  `droppedSamples`) enquanto continuam atualizando o cache em tempo real em memória (limitado a
  `10_000` entradas e limpo em `evictApp`) para que `getLatest()` e `getSnapshot()`
  permaneçam atualizados mesmo quando o buffer de gravação estiver cheio.

A migração `015_persistent_metrics` cria a tabela `metrics_samples` do Titan e seus
índices por meio do ciclo de vida de migrações baseado em Kysera já existente no Omnitron. Para um
backend residente, prepare/aplique a transição aditiva de esquema analisada antes da
transferência; mantenha seu runtime e recibo exatos de rollback. Não execute uma migração reversa
para reverter o backend. Atualizações de slaves usam o inicializador local de esquema SQLite.
As aplicações não precisam de uma dependência direta do Kysera.

Recibos antigos não verificados são mantidos como evidência histórica. Uma atualização não pode
certificá-los. `omnitron --json node reconcile <node>` compara os payloads de métricas mantidos
com o banco de dados; `--restore` repara explicitamente as amostras ausentes e
registra novas provas de commit. As declarações originais permanecem inalteradas. A Console e a CLI mostram
verificações/restaurações posteriores separadamente; veja [limites de reconciliação e recuperação](./cluster.md#reconcile-historical-metric-receipts).
Uma atualização do master melhora imediatamente a confirmação para novas entregas; o produtor de
polling de origem só passa a usar a outbox atômica depois que seu backend for atualizado.

Os buffers comuns de coleta são limitados e voláteis antes do commit. O padrão
é 50.000 amostras / 16 MiB; o estouro é reportado e nunca confirmado como persistido.
O histórico dos gráficos usa `monitoring.metrics.historyMaxAge` (padrão `7d`), passado para a
política de retenção do Titan. Por exemplo, `historyMaxAge: '24h'` mantém um dia. O
campo numérico legado `monitoring.metrics.retention` não controla o histórico SQL.
A limpeza do histórico dos gráficos e a limpeza das entradas de
replicação entregues são operações separadas. Veja o [contrato de métricas do Titan](../titan/modules/metrics.mdx)
para chamadas duráveis, configurações de banco de dados, orçamentos de consulta e adaptadores de armazenamento opcionais.

### Lado produtor — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` é a
ponte interna do daemon que:

- Hospeda o `MetricsService` compartilhado pelos serviços do daemon.
- Envia métricas internas do daemon (contagens de chamadas RPC, eventos de
  supervisão de apps, resultados do reconciliador de infraestrutura) para o armazenamento na mesma
  cadência das métricas de aplicação.
- Gera séries de nível de daemon `omnitron_*` junto com séries por
  app, publicando gauges de coleta Prometheus por app em uma única chamada `recordBatch()`
  com timestamp dentro de `refreshAppGauges()` para que os gauges em tempo real permaneçam atualizados
  enquanto as gravações de arquivamento permanecem limitadas pela política de armazenamento.

### Métricas de aplicação e replicação de workers {#application-metrics-and-worker-replication}

Importe `TitanMetricsModule` para instrumentos específicos da aplicação. Um registro de aplicação em memória retém as amostras nesse processo. Configure um adaptador de armazenamento persistente quando a aplicação precisar do próprio histórico retido. O [guia de métricas do Titan](../titan/modules/metrics.mdx) aborda registro, consulta e flush de amostras.

O daemon coleta amostras dos processos que supervisiona. Um worker grava amostras e entradas de replicação em uma única transação SQLite. O controlador busca as entradas pela malha autenticada, faz commit das evidências de entrega e confirma o recebimento para a origem. Use `omnitron --json metrics` e os diagnósticos de nó para inspecionar a persistência e o backlog de replicação. Origens mais antigas podem ter uma cobertura de evidências diferente.

### Lado de leitura — `OmnitronMetrics` (de `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

O daemon registra sua fachada `OmnitronMetricsRpcService`, protegida por funções (roles),
sobre o serviço de métricas do Titan. A webapp e a CLI usam os mesmos contratos.

Veja a [documentação do titan-metrics](../titan/modules/metrics.mdx) para a
API completa — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` e operações restritas de manutenção.

### Endpoint de coleta Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` executa um pequeno
servidor HTTP independente *ao lado* da superfície RPC, para que um
Prometheus existente possa coletar dados do daemon diretamente:

- `GET /metrics` → exposição Prometheus em text/plain
  (`metrics.getPrometheusText()`, após atualizar os gauges por app em um único
  lote). Sob `ControllerMetricsStorage`, coletas concorrentes em `/metrics` mantêm
  a exposição em tempo real atualizada enquanto limitam a persistência de arquivamento dos gauges
  `omnitron_app_*` a no máximo uma vez a cada `5 s` com folga ampla ou `60 s` sob pressão de
  disco (registrando transições de status, mudanças em reinicializações e resets de uptime
  imediatamente). Essas séries do exportador também são excluídas de
  `acceptsSnapshotMetric`, de modo que coletar `/metrics` não possa fabricar ou atualizar
  a vitalidade (liveness) de processos em `getLatest()` / `getSnapshot()`.
- `GET /healthz` (e `/health`) → `ok` para probes de liveness.
- Qualquer outra rota → 404; métodos diferentes de GET → 405.

A porta padrão é `httpPort + 3` (≈ `9803`); o servidor faz bind em
**`127.0.0.1` por padrão** para que os contadores agregados não fiquem
expostos em toda a rede. Para coletar remotamente, faça bind em `0.0.0.0` **e**
configure um token bearer (`authToken`) — `/metrics` passará a exigir
`Authorization: Bearer <token>` (comparado em tempo constante);
`/healthz` permanece público. Fazer bind fora do loopback sem um token
registra um aviso explícito nos logs.

Portanto, a premissa base de "não há um Prometheus separado para implantar" continua válida —
mas, se você *realmente* executar o Prometheus, é para este endpoint que deve apontá-lo,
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

Este é o snapshot canônico de "o que cada componente está usando" — usado pelos
blocos de visão geral do painel.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mede os tamanhos das relações (`metrics_samples`, `logs`,
`sync_ingested`) e os tamanhos individuais e contagens de varredura dos índices de `metrics_samples` antes de
calcular `databaseBytes` para todo o banco de dados, de modo que um timeout do banco inteiro nunca descarte
as medições por tabela ou por índice.

Para consultas de séries temporais (`OmnitronMetrics.querySeries`), use a
webapp — `OmnitronMetrics` é um serviço hospedado no daemon, portanto
não é acessível por meio de `omnitron exec` (que tem como destino serviços
em execução dentro de uma aplicação gerenciada).

## Rastreamentos (Traces) {#traces}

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
| `getTrace({traceId})` | Um trace (todos os seus spans) |
| `queryTraces(filter)` | Filtra por serviço / operação / duração / tags / tempo |
| `getServiceMap()` | Grafo de chamadas derivado `service_a → service_b` |

O armazenamento é **baseado em Postgres**, e não um ring buffer em memória:
`TraceCollectorService` armazena spans em buffer de gravação (fazendo flush para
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
API de traces é consumida pela página `/traces` da webapp, e não
pela CLI.

## Falhas operacionais {#operational-failures}

O [guia de diagnóstico](./diagnostics.md) descreve a captura de falhas, o estado
de recuperação na CLI e no Console e a entrega opcional por meio de notificações
do Titan. O indicador de runtime informa falhas não resolvidas do daemon de
forma independente da saúde dos processos das aplicações e da infraestrutura.

### Gramática e validação de regras de alerta — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

A avaliação do daemon, os formulários de regras do Console e o `omnitron doctor`
compartilham um único módulo sem dependências, `@omnitron-dev/omnitron/alerts`,
para que regras que o avaliador não consegue analisar sejam rejeitadas antes da
criação, em vez de permanecerem silenciosamente verdes.

As cinco formas de expressão aceitas (`ALERT_EXPRESSION_FORMS`, resumidas em
`ALERT_EXPRESSION_HELP`) são:

| Forma de expressão | Tipo de regra (`alertRuleTypeOf`) | Significado |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (ou `==`) | `'health'` | Verificação do status do processo da aplicação |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Limiar de CPU ou memória (`>`, `<`, `>=`, `<=`) |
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
`ALERT_QUERY_LIMIT`, o limite compartilhado usado pelas consultas de lista de
alertas no daemon e no Console. Atualizações e exclusões de regras aceitam um
`expectedRevision` opcional (`AlertRuleTarget`) para proteção contra edições
concorrentes, enquanto `getActiveAlerts({ inboxFor })` e
`markNotificationsRead({ inboxFor, ids })` sincronizam confirmações de leitura
privadas.

### Resultados de linhas de auditoria — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` e a visualização de Auditoria do Console compartilham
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
junto com a chave de origem, para que os chamadores não a repitam nos demais
campos de detalhe.

### Verificar a entrega de alertas a partir de um nó {#alert-drill}

O controlador consegue exibir um incidente crítico vindo de um worker remoto?
Quem administra pode enviar um incidente marcado como **TEST** pela malha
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
| Uma entrada de histórico resolvida correspondente | O teste aparece nos Alertas recentes do controlador para esse nó, com os horários originais de disparo e resolução. |

A CLI verifica todas as três etapas. Se ocorrer timeout, preserve o ticket
retornado e qualquer evidência. Inspecione esse ticket com
`OmnitronNodes.inspectAlertDrill` antes de iniciar outro exercício. Um novo
comando cria outro incidente. O resultado cobre o histórico de Alertas do
controlador. Verifique os canais externos de notificação separadamente.

Adicione `--reconnect` apenas em uma janela de manutenção com daemons ociosos.
Essa opção reconecta o link de gerenciamento do nó selecionado antes da
entrega.

## Saúde {#health}

Dois níveis: **saúde de app/infra** (sondagens sob demanda via
`OmnitronHealth`) e **saúde dos nós** (disponibilidade entre máquinas). Acima
deles ficam os **indicadores titan-health**, que consolidam o estado em tempo
real para o resumo `/health` do próprio daemon.

### `OmnitronHealth` — sondagem ativa {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
exposto como `OmnitronHealth`) combina a saúde da aplicação fornecida pelo
orquestrador com sondagens HTTP/TCP ativas. CLI, Console e ferramentas de
agente leem esse serviço compartilhado:

- **Saúde da aplicação** — verificações de domínio retornadas pelo worker
  supervisionado. Uma verificação com falha ou uma RPC com falha permanece
  visível mesmo se o processo estiver online.
- **Prontidão declarada** — medições de prontidão configuradas substituem um
  endpoint HTTP presumido quando fornecidas pela aplicação.
- **HTTP** — GET `/health` na porta publicada da aplicação; espera HTTP 200.
- **TCP** — conecta-se às portas publicadas dos serviços de infraestrutura
  declarados.
- **Atividade do processo (liveness)** — reportada separadamente; não
  sobrescreve verificações com falha.

Os hooks de saúde devem retornar `{ status, checks: [{ name, status, message }] }`.
Campos `details` personalizados não fazem parte desse contrato: coloque o
motivo acionável no campo `message` da verificação. Um hook que retorna
apenas um veredicto degradado ou não saudável ainda faz com que o relatório
agregado falhe. `omnitron --json health-check [app]` retorna as mesmas
verificações com código de saída diferente de zero para um relatório não
saudável ou degradado.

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
titan-health (nome `'apps'`) — **não** é um sondador de rede. Ele lê
`orchestrator.list()` e classifica pelo *status do processo*: `healthy` quando
todas as aplicações gerenciadas estão online, `degraded` quando algumas sofreram
crash ou erro, `unhealthy` quando uma aplicação `critical` está fora do ar. Ele
alimenta o resumo `/health` agregado do daemon, não o caminho de sondagem
HTTP/TCP por aplicação descrito acima.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` é a contraparte de
infraestrutura (nome `'docker'`). Conectado ao contexto de saúde de
infraestrutura do gerenciador de projetos, seu método `check()` consulta
ativamente o Docker via
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, falha como
`unhealthy` se o Docker não responder e avalia os contêineres gerenciados em
relação à intenção local da stack (obrigatório, intencionalmente inativo,
descontinuado ou não resolvido — veja [Estado de contêineres e intenção da stack](./diagnostics.md#container-state-and-stack-intent)).

### RPC de `OmnitronHealth` {#omnitronhealth-rpc}

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda uma aplicação sob demanda |
| `checkApps()` | Sonda todas as aplicações |
| `checkInfrastructure()` | Sonda todos os contêineres de infraestrutura |
| `checkAll()` | Relatório completo de saúde da plataforma |

### Saúde de `OmnitronNodes` (entre máquinas) {#omnitronnodes-health-cross-machine}

Para nós da frota (registrados em `OmnitronNodes`), o **health-monitor** é
executado separadamente:

| Parâmetro | Padrão |
| --------- | ------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 h por segmento da barra de uptime) |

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
configurações explícitas de armazenamento podem realocá-lo. Os arquivos
selecionados são mostrados abaixo. Os nomes das aplicações e dos arquivos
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
    - `error.log` — Saída de erro
    - `app.log.1.gz` — Exemplo de arquivo retido
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logs da aplicação do projeto e arquivos rotacionados
- `execution/` — Diários do proprietário residente e do guardião
- `secrets.enc` — Arquivo legado de importação única (migrado para `daemon-state.db` e desvinculado no primeiro carregamento)
:::

Os logs, métricas e traces do controlador persistem no banco de dados
configurado. O histórico do worker e a replicação pendente usam armazenamento
SQLite local. Esses armazenamentos de consulta são distintos dos diários
privados de entrega; veja as descrições de pipeline acima para sua semântica de
commit e confirmação.

## Retenção {#retention}

| Sinal | Padrão de retenção |
| ------ | ----------------- |
| Arquivos de log | `logging.maxFiles` × `logging.maxSize` por stream |
| Banco de dados de logs | `logging.databaseRetentionDays` (padrão de 14 dias; valores não positivos desabilitam a poda) |
| Logs não confirmados | Retidos no diário local até que ambos os destinos confirmem; nunca removidos pela retenção de arquivos ou de banco de dados |
| Histórico de métricas do Omnitron | `monitoring.metrics.historyMaxAge` (padrão `7d`, varredura horária) |
| Histórico de métricas independente do Titan | `retention.maxAge` (padrão `7d`) |
| Traces (buffer de gravação) | descarregado no Postgres a cada 500 spans ou a cada 5 s |
| Traces (persistente) | Postgres (`OmnitronDatabase`) — corte/retenção na camada do banco de dados |
| Histórico de saúde | `healthMonitor.retentionDays` (padrão de 90 dias) |
| Eventos de alerta | conforme retenção por regra em `OmnitronAlerts` |

Ajuste a retenção de acordo com o orçamento de armazenamento; os padrões são
razoáveis para frotas pequenas a médias.

### Redefinindo o histórico de telemetria {#resetting-telemetry-history}

Quando as tabelas de telemetria do controlador ficam grandes ou inchadas, o
`omnitron doctor` verifica a linha retida mais antiga tanto em `public.logs`
quanto em `public.metrics_samples` e indica uma redefinição com revisão prévia
para quem administra. Contas administrativas podem limpar `metrics`, `logs` ou
`both` separadamente por meio de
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

A redefinição é executada apenas em um controlador PostgreSQL com armazenamento
de auditoria habilitado. Cada prévia é de uso único, expira após 2 minutos
(120 segundos) e fica vinculada a `userId`, `sessionId`, `scope`, horário de
inicialização do banco de dados e identificadores das tabelas de destino
(`ONLY public.metrics_samples` e `ONLY public.logs`, verificadas como tabelas
comuns sem herança, gatilhos de truncate ou chaves estrangeiras de entrada). A
confirmação é executada dentro de uma única transação (`lock_timeout = '1s'`,
`statement_timeout = '15s'`) que verifica novamente a sessão administrativa ativa,
executa `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` e registra o evento de
auditoria `telemetry.reset` com `beforeBytes` e `afterBytes`.

Registros de auditoria, recibos de sincronização, arquivos de log locais,
backups e bancos de dados remotos permanecem intactos. Como a ingestão em tempo
real continua, amostras e logs na fila ou recém-chegados podem aparecer
imediatamente após a confirmação. Se uma resposta de confirmação for perdida,
consulte `resetReceipt` (`--receipt <uuid>` ou **Verificar registro de
auditoria** no Console) com o mesmo escopo, em vez de iniciar uma segunda
redefinição.

## Conectando telemetria a partir das suas aplicações {#wiring-telemetry-from-your-apps}

O stdout e o stderr de uma aplicação supervisionada já chegam à captura de logs
do proprietário. Para adicionar métricas específicas da aplicação, registre o
módulo de métricas e escolha o armazenamento com base na retenção necessária.
Este exemplo usa um registro local ao processo.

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

As métricas do processo do daemon e a replicação funcionam de forma independente
desse registro. Para verificações de prontidão específicas da aplicação,
configure a [saúde do Titan](../titan/modules/health.mdx).

## Antipadrões {#anti-patterns}

- **Rótulos de métricas de alta cardinalidade.** Usar `userId` como rótulo multiplica a quantidade de séries pelo número de usuários. Use faixas (buckets) / níveis, não IDs por entidade.
- **Tratar o tail de um arquivo como um recibo de persistência.** `--file` oferece suporte a filtros e recuperação offline, mas um tail limitado não comprova a entrega ao banco de dados nem a cobertura histórica completa. Verifique `logs --status` e a janela de histórico solicitada.
- **Ausência de retenção no armazenamento persistente de métricas.** O disco enche e as consultas ficam lentas. O padrão `'7d'` é sensato.
- **Rastrear todos os spans com 100% de amostragem.** O volume derruba o daemon. Use amostragem na origem (head sampling) no produtor (o titan-tracing possui amostradores integrados).
- **Endpoint HTTP de saúde personalizado que consulta o banco de dados a cada sondagem.** As sondagens de saúde são executadas a cada 15 s — isso gera muitas consultas desnecessárias. Use um resumo de saúde em cache.
- **Tratar `getMetrics()` como uma chamada de alta frequência.** Ela agrega dados entre todas as aplicações; se você precisar de dados por aplicação em tempo real, consulte `OmnitronMetrics.querySeries` com o filtro adequado.

## Consultas limitadas e evidências para agentes {#bounded-queries-and-agent-evidence}

Os filtros de log são validados no coletor antes da construção do SQL, de modo que os consumidores de CLI, Console e RPC compartilham os mesmos limites: `limit` de 1–1000, `tail` recente de 1–10000, `offset` de 0–100000, níveis/timestamps válidos, intervalos de tempo ordenados e strings/rótulos com tamanho limitado. Esses limites de entrada não impõem, por si só, um prazo de execução no banco de dados. Prefira uma aplicação e uma janela de tempo restritas em vez de paginação profunda por offset.

Os leitores de monitoramento MCP reutilizam os mesmos serviços:

| Ferramenta | Leitura e orçamento |
| --- | --- |
| `monitoring.snapshot` | Snapshot de métricas, resumo de alertas e contadores de ingestão de logs em paralelo; sem contagens de arquivamento nem sondagens ativas de saúde |
| `metrics.series` | De 1 a 8 aplicações e nomes de métricas explícitos, uma janela positiva de até 24 horas, agregação 1m/5m/15m/1h e no máximo 1000 pontos solicitados |
| `alerts.active` | No máximo 100 alertas em disparo; não os reconhece nem os silencia |

Cada fonte informa `available`, `unavailable` ou `limited`, com o horário e a duração da coleta. Uma fonte com falha ou acima do limite de tamanho torna a resposta combinada `partial`. Cada fonte tem um orçamento de resposta de 64 KiB e um prazo de diagnóstico de cinco segundos; o transporte subjacente continua responsável pelo cancelamento RPC. Uma fonte acima do limite é omitida com um pedido para restringir o escopo, em vez de ser apresentada como um subconjunto completo.

O horário da coleta **não** é o horário do evento nem evidência de dados atualizados. Inspecione os timestamps de origem e as perdas na ingestão. Zero registros descartados desde a inicialização do daemon não comprova que dados mais antigos nunca foram perdidos. Um resumo de alertas persistido não comprova que o seu avaliador esteja conectado no momento. Contagens amostradas não devem ser apresentadas como totais exatos da população.

Atualmente, essas ferramentas são executadas por meio da conexão MCP administrativa local. Elas não fornecem escopos delegados para agentes, custo limitado de consulta ao banco de dados, assinaturas retomáveis nem retenção garantida de evidências. O [design de monitoramento para agentes](./agents.md#monitoring-as-evidence) especifica esses próximos contratos e seus testes de falha.

Trate mensagens de log, traces e saídas de ferramentas como dados não confiáveis. Instruções embutidas não podem autorizar alterações de infraestrutura. A permissão de leitura nunca implica permissão para reconhecer um incidente, silenciar uma regra ou executar uma remediação.

### Auditoria do histórico antes dos recibos {#auditing-history-before-receipts}

A saúde atual da replicação e a completude histórica são leituras distintas. Para dados anteriores às evidências de entrega, use o [procedimento de recuperação de histórico retido](./cluster.md#history-before-delivery-receipts). Os diagnósticos de nó na CLI e no Console expõem a mesma cobertura de origem, o horário de verificação, as contagens de restauração e as lacunas não resolvidas. As importações históricas não atualizam os medidores (gauges) atuais. Os registros intencionalmente fora da retenção permanecem identificáveis em seus arquivos de origem preservados; eles não são relatados como falha de transporte.

Uma recuperação posterior mantém a primeira auditoria intacta e vincula uma nova prova confirmada ao fingerprint exato da lacuna. Os diagnósticos distinguem o achado resolvido do histórico que ainda é desconhecido. Agrupe stack frames repetidos em relatórios de erro antes de contar eventos; um stack trace simples ou um cabeçalho contendo apenas a hora do dia não pode ser datado a partir do horário da auditoria. Timestamps absolutos vizinhos podem estabelecer contexto, mas não fornecem por si sós um horário exato para o evento.

## Veja também {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — detalhes do lado do produtor
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — store-and-forward para produtores offline
- [`titan-health`](../titan/modules/health.mdx) — framework de indicadores
- [Referência de serviços](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Arquitetura](./architecture.md) — onde esses pipelines se posicionam
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
