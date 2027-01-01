---
sidebar_position: 3
id: "pt-br/community/changelog"
slug: "/pt-br/docs/community/changelog"
title: "Notas de lançamento"
description: "O que foi lançado no Omnitron, onde encontrar o código-fonte correspondente e como planejar uma atualização."
locale: "pt-br"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Notas de lançamento {#release-notes}

O [índice da API](../reference/api-index.mdx) cobre os 35 pacotes do
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46).
Esta página destaca mudanças que afetam a configuração, o código da aplicação e as operações.
Para consultar todas as versões, veja o [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## O que foi lançado na 0.4.46 {#where-to-find-release-notes}

| Área | O que verificar |
| --- | --- |
| Persistir aprovações de armazenamento limitadas e reconciliar jobs interrompidos | [`openStorageJournal` e `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) em `@omnitron-dev/omnitron/storage-batch` permitem que agendadores confiáveis persistam aprovações limitadas seladas com HMAC (padrão de `1024` entradas, cota de `25.75 MiB`, `StorageJournalFullError`), reservem capacidade compartilhada com `observedSettlement: true` e liquidação recente pós-gravação (`settleStorage({ ticket, outcome, snapshot })`), verifiquem o proprietário atual antes da liquidação, preservem a elegibilidade à liquidação caso o acesso expire na leitura final do recibo e recuperem trabalhos interrompidos por ID de negócio (`reconcile`). Requer um diretório POSIX privado `0700` e o modo defensivo de `node:sqlite` (linha de base testada: Node.js `24.13.0`, [compatibilidade](../reference/compatibility.md)). |
| Proteger reservas de hosts virtuais durante a ingestão de métricas e limitar coletas do Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) verifica as raízes de armazenamento `vm` e `backing` e subtrai reservas não liquidadas antes de abrir uma transação de gravação de métricas no PostgreSQL (preservando uma reserva extra de `1/16` enquanto a retenção continua em execução), adapta a cadência de arquivamento com histerese de `3×`/`2×` (`60 s` sob pressão, `5 s` para coletas concorrentes em `/metrics` com folga ampla), relata `sampledOut` de forma limpa em [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) sem emitir aviso e exclui medidores de coleta do exportador de `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) adiciona `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, backoff limitado de novas tentativas de auto-flush até `flushInterval` e `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Fixar destinos S3 e impor recibos inequívocos de gravação/exclusão em `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) adiciona `S3Destination`, `S3Adapter.createVerified` e `assertDestination` para fixar bucket, origem HTTP/HTTPS explícita, região e modo de endereçamento antes de cada requisição e nova tentativa; adiciona [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` em falhas ambíguas pós-despacho, `S3PutAcknowledgementError` quando o ETag está ausente ou em branco); e impõe contabilização estrita de 1 para 1 das chaves por lote em [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Separar leituras iniciais, atualizações e páginas vazias em `AdminDataTable` do Prism | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) adiciona os parâmetros opcionais `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` e `paginationLabels.previousPage`: mantém páginas pendentes neutras ao suprimir totais prematuros, mantém linhas confirmadas em somente leitura com `inert` além de bloqueio de portais na fase de captura durante a atualização (preservando `Tab`/`Escape`), exige que os chamadores limpem as linhas e alternem para `loading` em alterações de consulta ou escopo e mantém a navegação para trás com `Previous page` em páginas posteriores vazias. |
| Verificar commits de consumidores SHA-1/SHA-256 e reter um patch de rollback do Prism na primeira transição | [Transições de SDK e `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) verificam os IDs completos de objetos Git de consumidores tanto em SHA-1 (40 hex) quanto em SHA-256 (64 hex), mantendo os commits do framework em SHA-1; uma primeira transição de registry com escopo e sem recibo de SDK anterior pode reter um patch exato comitado de `@omnitron-dev/prism` para rollback (`plan.before.rollbackPatch` e [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) em `@omnitron-dev/omnitron/source-layout`), e entradas de pacotes apenas de integridade no lockfile são modeladas explicitamente. |

## O que foi lançado na 0.4.45 {#release-0-4-45}

| Área | O que verificar |
| --- | --- |
| Reforçar a admissão de armazenamento local, sondas nativas e recuperação do Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) e [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) controlam o crescimento concorrente em disco e no MinIO com reservas persistentes no controlador; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) inspecionam volumes montados sob demanda; sondas nativas do Docker (`probe-unverified`) e os indicadores **Check space** / **Not ready** do Console verificam checagens de integridade recentes de contêineres; a recuperação local de saída 255 do Docker e [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) recuperam gateways de checkout. |
| Adicionar política de capacidade de cluster, retenções de posicionamento do Fleet e melhorias de fluxo no Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) e [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) calculam orçamentos de réplicas e pausam atualizações contínuas antes de ultrapassar a capacidade de reserva. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) gerenciam retenções de posicionamento por endpoint exato (`OmnitronFleet`: 9 métodos). O [Console](../omnitron/console.md) adiciona grupos recolhíveis **By project** no painel, links com `?tab=` favoráveis a favoritos em Settings e Backups, um leitor compartilhado de histórico de métricas, **Replica capacity**, **Remove registration**, **Releases → Prune** com escopo e digests de revisão, além de isolamento de rascunhos do Studio por conversa. |
| Unificar implantações autônomas, atualizações diretas no Linux e reatestação de SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) e `xec update host-auto` coordenam substituições diretas a frio A→C de sistemas Linux (incluindo systemd 249 e recuperação de `observe-prepare`/`observe` via `service system-preview` e `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) e `sdk status --explain` confirmam inicializações preservadas e edições de `staticCheckoutFiles` em recibos de APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) valida migrações locais de release preparadas, e `--add-application` / `--return-expansion` habilitam expansões reversíveis de aplicação única. |
| Reforçar failover, prazos, streams, métricas, armazenamento e PM do Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) agora faz uma tentativa por padrão e exige `hints.idempotent: true` por chamada para failover; adiciona `setBackendDraining`, `hints.signal` e `getBackendCallFailure`. Transportes HTTP impõem prazos `min(requestTimeout, hints.timeout)` com `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) adiciona tokens de leitura ES256 com escopo por método, [`PreparedWork`](../titan/application/shutdown.md) controla `activation: 'after-ready'`, e [`checkResponseCompatibility`](../titan/validation/contracts.md) verifica a ordem de rollout. [`titan-metrics`](../titan/modules/metrics.mdx) adiciona `maxSeries` limitado (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, orçamentos de rótulos pré-buffer e concessões reforçadas de `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) corrige a propagação de erro de `S3Adapter.exists()` e adiciona `AbortSignal` e `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementa `heartbeat.maxMissed` e transferência de spawn não confirmado; [`titan-notifications`](../titan/modules/notifications.mdx) adiciona `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) fecha o Redis autônomo pertencente ao módulo ao destruir. |
| Confirmar assinaturas do Netron, revisões de leitura e reforçar Prism/Lumen | [`netron-react`](../frontend/netron/react.md) adiciona `QueryRead` (`lastReadRevision`, `isReadConfirmed`), observadores passivos desabilitados de `useQuery` sem `queryFn` e `useSubscription` nativo confirmado via WebSocket (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) adiciona drenagem de backend nomeado, `HttpRefusalError`, enquadramento posicional de `WebSocketPeer` e eleição de líder multi-aba reforçada (transferência em `pagehide`/`freeze`, heartbeats, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) restringe novas tentativas HTTP padrão a métodos seguros (`GET`/`HEAD`/`OPTIONS`) e rejeita respostas JSON ilegíveis, reexporta `EmptyConfig`/`DashboardBlockLabels` a partir de `/blocks`, adiciona `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` responsivo, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` e `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) valida âncoras de busca e expõe traduções de capítulos ausentes (`resolveSearchSelection`). |

## O que foi lançado na 0.4.44 {#release-0-4-44}

- A versão **0.4.44** introduziu reservas em lote limitadas de armazenamento local (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, novas tentativas HTTP do Prism apenas para métodos seguros, assinaturas WebSocket nativas confirmadas e revisões `QueryRead`. A versão **0.4.45** concluiu o caminho de implantação direta no Linux A→C, preparou migrações locais de release (`infra migrate --release --ledger`), recibos de SDK por UUID de volume APFS no macOS, agrupamento **By project** no Console e diagnósticos **Check space** / **Not ready**, além de atualizar as versões fixadas no workspace para pnpm `12.31.0`, Xec `^0.13.11` e Kysera `0.10.8`.

## O que foi entregue na 0.4.43 {#release-0-4-43}

| Área | O que verificar |
| --- | --- |
| Reforçar verificações de integridade JSON-RPC do Docker e credenciais de sonda | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) adiciona `boundedProbe`, `requireResult`, `probeNetrcFile` e `probeNetrcAuth` (`'basic' \| 'digest'`) opcionais, em conjunto com [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) reporta `startedAt` e `healthCheck` (`{ completedAt, exitCode }`) filtrados para a encarnação atual do contêiner. |
| Limitar gates de release, paralelizar a retenção do SDK e rastrear linhas de base do registro | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) define prazos por gate (`1..1440` min, padrão `120` min) fixados no Git e reverificados antes de cada gate. A retenção do SDK copia e gera hashes em paralelo com saída de progresso a cada 2 segundos, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifica cadeias de atualizações `local-sync` aceitas (`registrySdk`), e as [transferências de backend](../omnitron/backend-handoff.md#replace-the-backend) verificam tanto artefatos candidatos quanto de reversão, além dos checkpoints `prepareBinding` do guardian. |
| Compor ferramentas MCP do Lumen e cancelar realces/varreduras obsoletos | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) anexa as ferramentas e os recursos do Lumen a um `McpServer` pertencente à aplicação, com limites de 128 elementos por ferramenta e reversão atômica em caso de conflito. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) aceita `{ signal }`, `CodeBlock` aborta realces substituídos e recolhe caudas sem estilo, `DocumentCode` atualiza incrementalmente e [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) aborta varreduras SQL canceladas nos limites de página. |
| Reforçar garantias de cache, integridade, banco de dados, agendador e eventos do Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) agrupa verificações em cache concorrentes por geração e contém sondas abandonadas de drivers de banco de dados/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) isola transações aninhadas/externas e restringe novas tentativas de finalização do PostgreSQL a erros diretos `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) adiciona `context.preventRetry()`, `observerTimeout` e `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) adiciona `getL2TagStats()`, gravações de estouro somente em L1 a partir de 50.000 pares de tags, `IL2CacheAdapter.expiresAt`, write-back serializado com prazos absolutos e isolamento de decoradores. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) captura um snapshot dos ouvintes confirmados após os interceptadores `before` e verifica a correspondência de versões de `@omnitron-dev/eventemitter`. |
| Isolar leituras sensíveis no navegador e reforçar transportes do Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (e `useNetronSensitiveQuery` em `@omnitron-dev/prism/netron`) limpa dados privados de forma síncrona em `pagehide`, aba oculta ou perda de foco opcional da janela, e fica fora da desidratação SSR. O [`RetryManager`](../frontend/netron/errors.md#retry-classification) padrão agora exige `idempotent: true` para HTTP `429`, a nova tentativa de autenticação HTTP exige `preRpc401` ou `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) aplicam pisos de `Retry-After`, e [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) carregam sob demanda apenas o transporte configurado. |
| Reduzir pacotes de rotas do Prism e melhorar a acessibilidade | O Prism adiciona nove subcaminhos direcionados, incluindo [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) com LTR fixo, [`/update-monitor`](../frontend/prism/components.md#update-notices) e [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) neutros para servidor, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) e [`/components/emoji`](../frontend/prism/components.md#content); adiciona [`ComparisonScale`](../frontend/prism/components.md#table) e [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); e carrega MapLibre, PMTiles e campos de `DateRangePicker` sob demanda. |

## O que foi entregue na 0.4.42 {#release-0-4-42}

- O Lumen aplica estilos renderizados no servidor antes que os componentes compartilhados inicializem seus caches. Exemplos interativos continuam carregando sob demanda.
- O Netron React e o Prism podem compartilhar leituras concorrentes dentro de um escopo de acesso explícito. O Titan reporta contadores de admissão e observa janelas de nova tentativa.
- Administradores podem redefinir métricas e logs operacionais separadamente na CLI ou no Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Revise uma alteração local do gateway após uma inicialização a frio sem iniciar aplicações. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## O que foi entregue na 0.4.41 {#release-0-4-41}

| Tarefa | O que verificar |
| --- | --- |
| Ensaiar uma migração aditiva do PostgreSQL com um proprietário de dados independente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) e `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verificam releases vigentes, candidatas e de retorno compatível em relação a um proprietário de dados PostgreSQL dedicado (`OmnitronPreservedDataOwner`), com isolamento de gravador, verificações de partição mensal e recibos duráveis de recuperação. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara um retorno de manipulador do mesmo SDK e `reviewRegistryCliRelease` verifica programas históricos de migração do registro. |
| Executar tarefas online do PostgreSQL entre migrações confirmadas | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) adiciona callbacks `afterMigration` e `afterMigrationPrefix` compartilhando um bloqueio consultivo de sessão, `MigrationSqlClient` emprestado, `db` Kysely emprestado e `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` aplica um prefixo inclusivo. |
| Colaborar em documentos ao vivo e fluxos de trabalho estruturados de revisão | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) expande `LumenService` para 38 métodos RPC em 14 migrações (`lumen_001`–`lumen_014`): edições por intervalo com cursores retomáveis, histórico e restauração de revisões, discussões ancoradas e menções, sugestões, rotas/etapas/quóruns/lembretes/escalonamentos/rebalanceamento condicionais de revisão, fluxos de visão geral/análise de revisão, recibos de leitura da caixa de entrada pessoal e sincronização de seleção Redis multi-instância (`createRedisLiveEditBus`). Os [espaços de trabalho de pesquisa do Prism](../frontend/prism/research.md) adicionam `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, equações/tabelas visuais do TipTap e `useKnowledgeNavigation`. |
| Mapear seleções do DOM para o código-fonte Markdown e rastrear alternativas de provas matemáticas | `@omnitron-dev/lumen-ast` adiciona `projectTextRange` para projeção UTF-16 exata de código-fonte para texto ([Autoria](../lumen/authoring.md#programmatic-ast-and-ui)), e `@omnitron-dev/lumen` adiciona publicações matemáticas `CorpusGraph` e recomputação de suporte multi-prova ([Visão geral do Lumen](../lumen/overview.md#mathematical-publications)). |
| Limpar cache obsoleto na revogação de acesso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) limpa entradas de consultas regulares e infinitas e `keepPreviousData` em respostas finais 401/403 e cancela leituras pendentes em `setError`; `@omnitron-dev/netron-browser/middleware` (e `@omnitron-dev/prism/netron`) exportam `errorStatus` junto com `isAuthError`. |
| Fazer triagem de alertas, fluxos, contêineres, traces e painéis no [Console](../omnitron/console.md) | Caixa de entrada unificada de notificações de alertas e fluxos (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` e `ReviewDialog` do Prism), proteções otimistas de revisão em regras de alerta (`expectedRevision`), vinculação `expectedContainerId` para ações de contêiner, navegação de Logs para Traces, pesquisa de projetos e pipelines, expiração de prontidão obsoleta e edição de painéis por teclado. |

## O que foi entregue na 0.4.40 {#release-0-4-40}

| Tarefa | O que verificar |
| --- | --- |
| Revisar backups e escopo do espaço de trabalho no [Console](../omnitron/console.md#backups) | A barra lateral e a paleta de comandos agrupam tarefas do controlador e do projeto em cinco seções. A nova página **Backups** (`/backups`) mostra cobertura, registros de arquivos pesquisáveis e recibos de operação. Editar o destino SSH de um nó limpa credenciais anteriores e exige seleção explícita. |
| Recarregar um módulo Lua local do gateway | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) revisa uma alteração em `lua/*.lua` entre dois commits do Git em relação aos arquivos montados em execução e verifica os workers substitutos do OpenResty preservando o contêiner. |
| Recuperar um envio direto recusado pelo gateway | O destinatário grava os arquivos recebidos como a conta de serviço inscrita (`0600`) e valida a identidade do arquivo antes da publicação. O [staging do gateway](../omnitron/releases.md#prepare-gateway) dá suporte a uma única nova tentativa revisada somente estática após recusa. |
| Retomar uma transferência de backend interrompida | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspeciona uma ativação interrompida em modo somente leitura. Instalações gerenciadas de usuário no macOS verificam a supervisão descarregada e oferecem suporte a [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) após o encerramento de uma origem restaurada. |
| Limitar o encerramento gracioso no [Titan](../titan/application/shutdown.md#appstop-options) | A chamada direta `app.stop({ timeout })` compartilha um único prazo monotônico entre drenagem, hooks, tarefas de encerramento, descarte, parada do Netron e manipuladores de limpeza. |
| Manter o foco e a rolagem previsíveis na interface | O [`MobileSidenav` do Prism](../frontend/prism/layouts.md#behaviour) fecha sua gaveta e libera a captura de foco e o bloqueio de rolagem quando o layout de desktop assume. O [grafo de conhecimento](../frontend/prism/components.md#knowledgegraph) rotula seu diálogo expandido a partir de seu título e retorna o foco para Expandir. As [abas do Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantêm os painéis focados ativos durante a hidratação e adiam o recolhimento do painel enquanto o ponteiro estiver pressionado. |

## O que foi entregue na 0.4.39 {#release-0-4-39}

| Tarefa | O que verificar |
| --- | --- |
| Confirmar um [lote de eventos do Titan](../titan/modules/events.mdx#transactions) | A confirmação agora aguarda cada reconhecimento e interrompe em caso de falha. Use cada lote uma única vez e reconcilie efeitos anteriores. |
| Manter o trabalho não salvo aberto | Os [avisos de atualização do Prism](../frontend/prism/components.md#update-notices) separam uma nova compilação de uma falha no carregamento de recursos. O [Console](../omnitron/console.md#publishing-console-updates) oferece recarregamento mantendo os editores abertos. |
| Diagnosticar uma reinicialização | Use a [geração de inicialização](../omnitron/console.md#which-launch) ao ler a prontidão. O histórico de logs pode abranger reinicializações. A negação de acesso limpa os snapshots afetados. |
| Melhorar a primeira pintura | Os [layouts do Lumen](../lumen/this-site.md#client-asset-url) podem pré-carregar uma fonte com impressão digital e compartilhar URLs CSS idênticas. O Prism posiciona a página ativa na barra lateral antes da ativação. |
| Revisar um branch mais recente | [Fixe ambas as revisões de origem](../omnitron/releases.md#published-source) para uma única atualização. O checkout registrado permanece no lugar. |
| Verificar evidências anteriores de infraestrutura | As [verificações de montagem](../omnitron/backend-handoff.md#historical-mounts) podem validar um recibo histórico completo usando a mesma observação do Docker. A entrega nativa contabiliza tanto a validação quanto a extração do arquivo. |

## O que foi entregue na 0.4.38 {#release-0-4-38}

| Tarefa | Alteração |
| --- | --- |
| Instalar pacotes | Estações de trabalho e ambientes de CI podem [baixar pacotes sem login](../getting-started/package-registry.md). A publicação ainda exige o publicador gerenciado. |
| Confirmar entrega local de eventos | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) permite que o produtor aguarde os ouvintes imediatos antes de marcar um item da caixa de saída como entregue. Os consumidores ainda precisam tratar duplicatas. |
| Atualizar um gateway | Uma [alteração de gateway](../omnitron/releases.md#prepare-gateway) revisada pode preparar um módulo Lua do OpenResty existente em hosts compatíveis. A revisão abrange os workers em execução, ambas as árvores e a release de retorno. |
| Avaliar uma inicialização com falha | O caminho de implantação retido verifica resultados recentes de sondas HTTP. Ver a mesma falha em cache várias vezes não pode autorizar um rollback. |
| Recuperar publicação | Se apenas a release do GitHub estiver faltando, [verifique o workspace original da release](./contributing.md#browser-approval-for-a-package-batch) antes de repará-la. |

## Alterações recentes por tarefa {#recent-changes}

- **0.4.37** tornou a preservação de infraestrutura o padrão para atualizações
  de stack do Xec. Gateways diretos existentes podem preparar novos ativos estáticos
  antes da troca. Consulte primeiro a [admissão de releases](../omnitron/releases.md).
- **0.4.35–0.4.36** adicionou uma transição revisada do SDK do registro e a preparação
  de um snapshot de rollback enquanto as aplicações continuam em execução.
- **0.4.32** adicionou cópia de código-fonte acessível por teclado no Lumen. O Netron
  React adicionou remoção de consultas e limpeza de cache para visualizações montadas.

## O que foi entregue na 0.4.17 {#release-0-4-17}

| Área | O que muda para você |
| --- | --- |
| Recuperação de acesso | Um proprietário da instalação pode cadastrar uma passkey e manter códigos de uso único offline. Uma aplicação pareada pode então substituir a senha do proprietário e revogar sessões anteriores. [Recuperação do proprietário](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK do projeto | Uma release pode exigir arquivos do SDK versionados junto com a aplicação. Após o desenvolvimento local, restaure essa distribuição com `omnitron sdk vendored` e verifique os arquivos instalados com `omnitron sdk status`. [Seleção de SDK](../omnitron/releases.md) |
| Armazenamento de objetos | Cópias no S3 preservam chaves que contêm Unicode, espaços e sequências de escape de porcentagem literais. [Operações de armazenamento](../titan/modules/storage.md#operations) |

## O que foi entregue na 0.4.16 {#release-0-4-16}

| Área | O que muda para você |
| --- | --- |
| Implantações remotas | Quando uma conexão cai, o controlador pode usar o resultado de inicialização e os arquivos verificados do nó receptor para tentar novamente. Uma inicialização parcial informa as aplicações que já estão online. [Recuperação de implantação](../omnitron/releases.md) |
| Documentação | O Lumen preserva cabeçalhos de tabela e alinhamento de colunas entre HTML, Markdown e PDF. Comentários de código permanecem legíveis em ambos os temas. Breadcrumbs seguem o tema ativo desde a primeira página renderizada. [Lumen](../lumen/architecture.md) |
| Aplicações React | O Prism mantém o estado dos componentes filhos quando uma lista de provedores é reconstruída. O Netron isola sessões de memória padrão por cliente e respeita o armazenamento explícito do navegador em seu cliente React e provedor de autenticação. [Netron para React](../frontend/netron/multi-backend.md) |
| Notificações | Fechar o Rotif durante a inicialização libera os publicadores em espera. Assinaturas multiprocesso preservam padrões completos de canal. [Notificações do Titan](../titan/modules/notifications.mdx) |

## O que foi entregue na 0.4.15 {#release-0-4-15}

| Se você quiser… | Comece por aqui |
| --- | --- |
| Trabalhar com vários agentes em um projeto | Crie uma sala, escolha um líder e conecte adaptadores locais. Os membros podem compartilhar notas e assumir tarefas. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizar uma operação | Desenhe um fluxo, visualize um evento de exemplo e revise sua próxima revisão antes da ativação. Outro controlador registrado pode receber um rascunho inativo para sua própria revisão. [Fluxos de eventos](../omnitron/flows.md) |
| Descobrir por que um nó gerou um alerta de armazenamento | Inspecione no Console as observações de RAID e NVMe do nó Linux que enviou o alerta. [Saúde do armazenamento do host](../omnitron/diagnostics.md#host-storage-health) |
| Construir um site de documentação | O Lumen cede o controle entre páginas durante a renderização paralela e pode servir uma geração publicada sem carregar seu renderizador. [Renderizando um grande corpus](../lumen/architecture.md#rendering-a-large-corpus) |

A release também abrange atualizações do controlador, retenção de releases, Netron React e Prism. Para ver a lista completa e releases anteriores, leia o [changelog do repositório](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Relacionar uma instalação ao seu código-fonte {#versioning-policy}

1. Verifique o pacote instalado com `npm ls @omnitron-dev/titan`, ou substitua pelo pacote que sua aplicação utiliza.
2. Abra a tag Git correspondente. Seus manifestos declaram os runtimes suportados e os intervalos de dependências de pares (peer dependencies).
3. Para alterações descritas como **main**, verifique o commit indicado antes de depender delas. **Proposta de design** identifica uma especificação com trabalho ainda a ser implementado.

### Como as versões dos pacotes se alinham {#per-package-versioning}

O fluxo de trabalho de release do Xec promove as notas redigidas em **Unreleased** para a seção versionada ao preparar uma release. O repositório usa uma única versão de release para o conjunto publicado. Projetos independentes como Xec e Kysera têm seus próprios históricos de releases. [Processo de release](./contributing.md#release-process)

### Compatibilidade pré-1.0 {#pre-10-exception}

Uma release minor pré-1.0 pode alterar contratos públicos. Verifique seu cliente e servidor juntos ao atualizar serviços implantados de forma independente.

## Planejar uma atualização {#upgrade-guides}

Leia as entradas intermediárias do changelog, fixe seu grafo de dependências e exercite os fluxos que seu projeto utiliza. Uma atualização de runtime também precisa de um build de aplicação compatível e de um caminho de recuperação testado. [Compatibilidade](../reference/compatibility.md) · [Atualizações de runtime](../omnitron/cli.md#local-runtime-updates)

### Identificar alterações incompatíveis {#breaking-change-communication}

Compare os changelogs das duas tags, as declarações públicas e as notas de migração para os fluxos que sua aplicação utiliza. Os [guias de migração](../titan/migrations/index.md) descrevem transições específicas e identificam designs propostos.

### Verificar suporte {#support-windows}

Para requisitos de runtime, consulte [Compatibilidade](../reference/compatibility.md). A [política de segurança](./security.md#supported-versions) identifica as linhas de release suportadas para relatos de vulnerabilidades.

## Acompanhar releases {#subscribe-to-releases}

### Datas de publicação {#release-cadence}

Use a tag Git para datar uma release. O [registro de pacotes](../getting-started/package-registry.md) registra o horário de importação para arquivos migrados. Verifique a versão exata e a integridade do pacote ao comparar releases.

O GitHub fornece o [arquivo de releases](https://github.com/omnitron-dev/omni/releases) e o [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Para verificar um pacote de forma independente, execute `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Referências relacionadas {#see-also}

Encontre um pacote pela sua função no [índice de pacotes](../reference/packages.md) ou inspecione um símbolo público no [índice da API](../reference/api-index.mdx).
