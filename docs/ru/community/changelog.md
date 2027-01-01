---
sidebar_position: 3
id: "ru/community/changelog"
slug: "/ru/docs/community/changelog"
title: "Примечания к релизам"
description: "Что вошло в релизы Omnitron, где найти соответствующий исходный код и как спланировать обновление."
locale: "ru"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Примечания к релизам {#release-notes}

В [справочнике API](../reference/api-index.mdx) описаны 35 пакетов, входящих в
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46).
На этой странице выделены изменения, влияющие на настройку, код приложений и эксплуатацию.
Полный перечень изменений для каждого релиза см. в [журнале изменений](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Что вошло в 0.4.46 {#where-to-find-release-notes}

| Область | На что обратить внимание |
| --- | --- |
| Сохранение ограниченных разрешений на хранилище и восстановление прерванных задач | [`openStorageJournal` и `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) в `@omnitron-dev/omnitron/storage-batch` позволяют доверенным планировщикам сохранять ограниченные разрешения, защищённые HMAC (по умолчанию `1024` записи, квота `25.75 MiB`, ошибка `StorageJournalFullError`), резервировать общую ёмкость с параметром `observedSettlement: true` и актуальным расчётом после записи (`settleStorage({ ticket, outcome, snapshot })`), проверять текущего владельца перед расчётом, сохранять право на расчёт при истечении срока доступа на финальном чтении квитанции и восстанавливать прерванную работу по бизнес-идентификатору (`reconcile`). Требуются приватный POSIX-каталог с правами `0700` и защитный режим `node:sqlite` (протестированная базовая версия: Node.js `24.13.0`, [совместимость](../reference/compatibility.md)). |
| Защита резервов виртуального хоста при приёме метрик и ограничение сборов Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) проверяет корни хранилища `vm` и `backing` и вычитает неурегулированные резервирования перед открытием транзакции записи метрик в PostgreSQL (сохраняя дополнительный резерв `1/16`, пока продолжает выполняться политика хранения), адаптирует периодичность архивирования с гистерезисом `3×`/`2×` (`60 s` под нагрузкой, `5 s` для параллельных запросов `/metrics` при достаточном запасе), корректно сообщает о `sampledOut` в [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) без предупреждений и исключает метрики сборов экспортера из `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) добавляет `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, ограниченный экспоненциальный откат при повторных попытках автосброса до `flushInterval` и `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Фиксация S3-назначений и строгие квитанции записи/удаления в `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) добавляет `S3Destination`, `S3Adapter.createVerified` и `assertDestination` для фиксации бакета, явного HTTP/HTTPS-источника, региона и режима адресации перед каждым запросом и повторной попыткой; добавляет [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` при неоднозначных сбоях после отправки, `S3PutAcknowledgementError` при отсутствующем или пустом ETag); и обеспечивает строгий учёт ключей 1-к-1 в каждом пакете для [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Разделение первичного чтения, обновления и пустых страниц в `AdminDataTable` из Prism | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) добавляет опциональные `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` и `paginationLabels.previousPage`: сохраняет нейтральное состояние ожидающих страниц за счёт подавления преждевременных итогов, удерживает подтверждённые строки доступными только для чтения с помощью `inert` и блокировки порталов на фазе перехвата во время обновления (сохраняя `Tab`/`Escape`), требует от вызывающего кода очистки строк и переключения в `loading` при изменении запроса или области видимости, а также сохраняет навигацию назад через `Previous page` на пустых последующих страницах. |
| Проверка SHA-1/SHA-256-коммитов потребителей и сохранение патча отката Prism при первом переходе | [SDK-переходы и `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) проверяют полные идентификаторы Git-объектов потребителей как в SHA-1 (40 шестнадцатеричных символов), так и в SHA-256 (64 шестнадцатеричных символа), сохраняя при этом коммиты фреймворка в SHA-1; первый переход на реестр с указанной областью видимости без предыдущей SDK-квитанции может сохранить ровно один закоммиченный патч `@omnitron-dev/prism` для отката (`plan.before.rollbackPatch` и [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) в `@omnitron-dev/omnitron/source-layout`), а записи пакетов в lock-файле, содержащие только контрольную сумму целостности, моделируются явно. |

## Что вошло в 0.4.45 {#release-0-4-45}

| Область | На что обратить внимание |
| --- | --- |
| Усиление локального допуска к хранилищу, нативных проверок и восстановления Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) и [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) ограничивают параллельный рост диска и MinIO с помощью постоянных резервирований контроллера; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) проверяют смонтированные тома по запросу; нативные Docker-проверки (`probe-unverified`) и кнопки Console **Check space** / **Not ready** верифицируют актуальные проверки работоспособности контейнеров; локальное восстановление Docker после кода выхода 255 и [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) восстанавливают шлюзы рабочих копий. |
| Политика ёмкости кластера, удержания размещения Fleet и улучшения рабочих процессов Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) и [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) рассчитывают бюджеты реплик и приостанавливают поочерёдные обновления до превышения резервной ёмкости. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) управляют удержаниями размещения по точным конечным точкам (`OmnitronFleet`: 9 методов). В [Console](../omnitron/console.md) добавлены сворачиваемые группы панели мониторинга **By project**, ссылки с параметром `?tab=` для добавления в закладки в разделах Settings и Backups, общий модуль чтения истории метрик, **Replica capacity**, **Remove registration**, ограниченный областью видимости **Releases → Prune** с дайджестами проверки и изоляция черновиков Studio по каждому диалогу. |
| Унификация автономных развёртываний, прямых обновлений Linux и повторной аттестации SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) и `xec update host-auto` координируют прямые холодные замены системы Linux A→C (включая systemd 249 и восстановление `observe-prepare`/`observe` через `service system-preview` и `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) и `sdk status --explain` подтверждают запуски с сохранением состояния и изменения `staticCheckoutFiles` по квитанциям APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) валидирует подготовленные миграции локального релиза, а `--add-application` / `--return-expansion` обеспечивают обратимые расширения с добавлением одного приложения. |
| Ужесточение отказоустойчивости, таймаутов, потоков, метрик, хранилища и PM в Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) теперь по умолчанию выполняет одну попытку и требует указания `hints.idempotent: true` для каждого вызова при отказоустойчивом переключении; добавлены `setBackendDraining`, `hints.signal` и `getBackendCallFailure`. HTTP-транспорты обеспечивают соблюдение сроков `min(requestTimeout, hints.timeout)` с помощью `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) добавляет токены чтения ES256 с привязкой к методу, [`PreparedWork`](../titan/application/shutdown.md) контролирует `activation: 'after-ready'`, а [`checkResponseCompatibility`](../titan/validation/contracts.md) проверяет порядок выкатки. [`titan-metrics`](../titan/modules/metrics.mdx) добавляет ограничение `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, бюджеты меток до буферизации и усиленные привилегии `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) исправляет распространение ошибок `S3Adapter.exists()` и добавляет `AbortSignal` и `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) реализует `heartbeat.maxMissed` и передачу управления при неподтверждённом запуске; [`titan-notifications`](../titan/modules/notifications.mdx) добавляет `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) закрывает принадлежащий модулю автономный Redis при уничтожении. |
| Подтверждение подписок Netron, ревизий чтения и повышение надёжности Prism/Lumen | [`netron-react`](../frontend/netron/react.md) добавляет `QueryRead` (`lastReadRevision`, `isReadConfirmed`), пассивные отключённые наблюдатели `useQuery` без `queryFn` и подтверждённую нативную WebSocket-подписку `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) добавляет перевод именованного бэкенда в режим дренирования, `HttpRefusalError`, позиционное фреймирование `WebSocketPeer` и повышенную надёжность выбора лидера между вкладками (передача при `pagehide`/`freeze`, heartbeat-сигналы, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) ограничивает HTTP-повторы по умолчанию только безопасными методами (`GET`/`HEAD`/`OPTIONS`) и отклоняет нечитаемые JSON-ответы, повторно экспортирует `EmptyConfig`/`DashboardBlockLabels` из `/blocks`, добавляет `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, адаптивный `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` и `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) проверяет якоря поиска и выявляет отсутствующие переводы глав (`resolveSearchSelection`). |

## Что вошло в 0.4.44 {#release-0-4-44}

- В **0.4.44** появились ограниченные пакетные резервирования локального хранилища (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, HTTP-повторы в Prism только для безопасных методов, подтверждённые нативные WebSocket-подписки и ревизии `QueryRead`. В **0.4.45** завершена реализация прямого пути развёртывания Linux A→C, подготовленных миграций локального релиза (`infra migrate --release --ledger`), SDK-квитанций с UUID тома APFS в macOS, группировки **By project** и диагностики **Check space** / **Not ready** в Console, а также обновлены закреплённые версии в рабочем пространстве до pnpm `12.31.0`, Xec `^0.13.11` и Kysera `0.10.8`.

## Что вошло в 0.4.43 {#release-0-4-43}

| Область | Что проверить |
| --- | --- |
| Усиление проверок работоспособности Docker JSON-RPC и учётных данных зондов | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) добавляет включаемые опционально `boundedProbe`, `requireResult`, `probeNetrcFile` и `probeNetrcAuth` (`'basic' \| 'digest'`) в паре с [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) возвращает `startedAt` и `healthCheck` (`{ completedAt, exitCode }`), отфильтрованные по текущему экземпляру контейнера. |
| Ограничение шлюзов релиза, распараллеливание хранения SDK и отслеживание базовых линий реестра | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) задаёт таймауты на каждый шлюз (`1..1440` мин, по умолчанию `120` мин), привязанные к Git и перепроверяемые перед каждым шлюзом. Хранение SDK копирует и хеширует параллельно с выводом прогресса каждые 2 секунды, [`sdk status --stack`](../omnitron/cli.md#development-sdk) проверяет цепочки принятых обновлений `local-sync` (`registrySdk`), а [передачи управления бэкендом](../omnitron/backend-handoff.md#replace-the-backend) проверяют как артефакт-кандидат, так и артефакт отката, а также контрольные точки `prepareBinding` модуля guardian. |
| Композиция инструментов Lumen MCP и отмена устаревшей подсветки и сканирований | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) подключает инструменты и ресурсы Lumen к принадлежащему приложению `McpServer` с лимитами в 128 элементов на инструмент и атомарным откатом конфликтов. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) принимает `{ signal }`, `CodeBlock` прерывает вытесненные операции подсветки и сворачивает нестилизованные хвосты, `DocumentCode` обновляется инкрементально, а [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) прерывает отменённые SQL-сканирования на границах страниц. |
| Ужесточение гарантий кэша, проверки работоспособности, базы данных, планировщика и событий Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) объединяет одновременные кэшируемые проверки в рамках поколения и изолирует брошенные пробы драйверов БД/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) ограждает вложенные и внешние транзакции и ограничивает повторы финализации PostgreSQL прямыми кодами `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) добавляет `context.preventRetry()`, `observerTimeout` и `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) добавляет `getL2TagStats()`, запись при переполнении только в L1 при 50 000 пар тегов, `IL2CacheAdapter.expiresAt`, сериализованную обратную запись с абсолютными дедлайнами и ограждение декораторов. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) снимает срез подтверждённых слушателей после перехватчиков `before` и проверяет совпадение версий `@omnitron-dev/eventemitter`. |
| Изоляция чувствительных чтений в браузере и усиление транспортов Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (и `useNetronSensitiveQuery` в `@omnitron-dev/prism/netron`) синхронно очищает приватные данные при `pagehide`, скрытии вкладки или опциональной потере фокуса окном и не попадает в SSR-дегидратацию. Стандартный [`RetryManager`](../frontend/netron/errors.md#retry-classification) теперь требует `idempotent: true` для HTTP `429`, повтор HTTP-аутентификации требует `preRpc401` или `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) обеспечивают соблюдение минимальных задержек `Retry-After`, а [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) лениво загружают только настроенный транспорт. |
| Уменьшение бандлов маршрутов Prism и улучшение доступности | Prism добавляет девять целевых подпутей, включая фиксированный LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), серверно-нейтральные [`/update-monitor`](../frontend/prism/components.md#update-notices) и [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) и [`/components/emoji`](../frontend/prism/components.md#content); добавляет [`ComparisonScale`](../frontend/prism/components.md#table) и [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); а также лениво загружает MapLibre, PMTiles и поля `DateRangePicker` по требованию. |

## Что вошло в 0.4.42 {#release-0-4-42}

- Lumen применяет отрендеренные на сервере стили до того, как общие компоненты инициализируют свои кэши. Интерактивные примеры по-прежнему загружаются по требованию.
- Netron React и Prism могут совместно использовать одновременные чтения в рамках явной области доступа. Titan сообщает счётчики допуска и учитывает окна повторов.
- Администраторы могут сбрасывать метрики и операционные журналы раздельно в CLI или Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Проверьте изменение локального шлюза после холодного запуска без запуска приложений. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Что вошло в 0.4.41 {#release-0-4-41}

| Задача | Что проверить |
| --- | --- |
| Отрепетировать аддитивную миграцию PostgreSQL с независимым владельцем данных | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) и `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) проверяют действующий релиз, релиз-кандидат и совместимый релиз возврата относительно выделенного владельца данных PostgreSQL (`OmnitronPreservedDataOwner`) с ограждением записывающих процессов, проверками помесячного партиционирования и надёжными квитанциями восстановления. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) подготавливает возврат к обработчику того же SDK, а `reviewRegistryCliRelease` проверяет исторические программы миграций реестра. |
| Выполнять онлайн-работу в PostgreSQL между зафиксированными миграциями | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) добавляет колбэки `afterMigration` и `afterMigrationPrefix`, разделяющие одну сессионную рекомендательную блокировку, заимствованный `MigrationSqlClient`, заимствованный Kysely `db` и `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` применяет включающий префикс. |
| Совместно работать над живыми документами и структурированными рабочими процессами ревью | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) расширяет `LumenService` до 38 RPC-методов через 14 миграций (`lumen_001`–`lumen_014`): правки диапазонов с возобновляемыми курсорами, история ревизий и восстановление, привязанные обсуждения и упоминания, предложения, условные маршруты/этапы/кворумы/напоминания/эскалации/перебалансировка ревью, потоки обзора и аналитики ревью, квитанции о прочтении во входящих и мультиинстансная синхронизация выделений через Redis (`createRedisLiveEditBus`). [Исследовательские рабочие пространства Prism](../frontend/prism/research.md) добавляют `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, визуальные формулы/таблицы TipTap и `useKnowledgeNavigation`. |
| Сопоставлять выделения DOM с исходным кодом Markdown и отслеживать альтернативные математические доказательства | `@omnitron-dev/lumen-ast` добавляет `projectTextRange` для точной UTF-16 проекции из исходника в текст ([Авторинг](../lumen/authoring.md#programmatic-ast-and-ui)), а `@omnitron-dev/lumen` добавляет математические публикации `CorpusGraph` и пересчёт поддержки множественных доказательств ([Обзор Lumen](../lumen/overview.md#mathematical-publications)). |
| Очищать устаревший кэш при отзыве доступа | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) очищает как обычные, так и бесконечные записи запросов и `keepPreviousData` при финальных ответах 401/403 и отменяет ожидающие чтения при `setError`; `@omnitron-dev/netron-browser/middleware` (и `@omnitron-dev/prism/netron`) экспортируют `errorStatus` наряду с `isAuthError`. |
| Разбирать оповещения, потоки, контейнеры, трассировки и дашборды в [Console](../omnitron/console.md) | Единый ящик входящих уведомлений об оповещениях и потоках (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` и `ReviewDialog`), оптимистичные проверки ревизий для правил оповещений (`expectedRevision`), привязка `expectedContainerId` для действий над контейнерами, переход от журналов к трассировкам, поиск по проектам и пайплайнам, истечение устаревшей готовности и редактирование дашбордов с клавиатуры. |

## Что вошло в 0.4.40 {#release-0-4-40}

| Задача | Что проверить |
| --- | --- |
| Проверить резервные копии и область рабочего пространства в [Console](../omnitron/console.md#backups) | Боковая панель и палитра команд группируют задачи контроллера и проекта в пять разделов. Новая страница **Резервные копии** (`/backups`) показывает покрытие, записи архивов с поиском и квитанции операций. Редактирование SSH-назначения узла очищает предыдущие учётные данные и требует явного выбора. |
| Перезагрузить локальный Lua-модуль шлюза | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) проверяет одно изменение `lua/*.lua` между двумя коммитами Git относительно смонтированных живых файлов и верифицирует замену рабочих процессов OpenResty при сохранении контейнера. |
| Восстановить отклонённую прямую загрузку на шлюз | Получатель записывает входящие архивы от имени зарегистрированной сервисной учётной записи (`0600`) и проверяет подлинность файла перед публикацией. [Подготовка шлюза](../omnitron/releases.md#prepare-gateway) поддерживает проверяемый одиночный повтор только для статики после отказа. |
| Возобновить прерванную передачу управления бэкендом | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) проверяет прерванную активацию в режиме только для чтения. Управляемые пользовательские установки macOS проверяют выгруженный супервизор и поддерживают [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) после завершения восстановленного исходного процесса. |
| Ограничить плавное завершение работы в [Titan](../titan/application/shutdown.md#appstop-options) | Прямой вызов `app.stop({ timeout })` использует единый монотонный дедлайн для дренирования, хуков, задач завершения, освобождения ресурсов, остановки Netron и обработчиков очистки. |
| Сохранить предсказуемыми фокус и прокрутку в UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) закрывает выдвижную панель и освобождает ловушку фокуса и блокировку прокрутки при переходе к десктопному режиму. [Граф знаний](../frontend/prism/components.md#knowledgegraph) задаёт метку развёрнутого диалога из своего заголовка и возвращает фокус на кнопку Expand. [Вкладки Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) сохраняют сфокусированные панели активными во время гидратации и откладывают сворачивание панели во время нажатий указателя. |

## Что вошло в 0.4.39 {#release-0-4-39}

| Задача | Что проверить |
| --- | --- |
| Зафиксировать [пакет событий Titan](../titan/modules/events.mdx#transactions) | Фиксация теперь ожидает каждого подтверждения и останавливается при сбое. Используйте каждый пакет один раз и выверяйте более ранние эффекты. |
| Сохранять несохранённую работу открытой | [Уведомления об обновлении Prism](../frontend/prism/components.md#update-notices) отделяют новую сборку от сбоя загрузки ресурса. [Console](../omnitron/console.md#publishing-console-updates) предлагает перезагрузку с сохранением редакторов. |
| Диагностировать перезапуск | Используйте [поколение запуска](../omnitron/console.md#which-launch) при чтении готовности. История журналов может охватывать перезапуски. Отказ в доступе очищает затронутые снимки. |
| Ускорить первую отрисовку | [Макеты Lumen](../lumen/this-site.md#client-asset-url) могут предзагружать шрифт с отпечатком и совместно использовать идентичные URL-адреса CSS. Prism позиционирует активную страницу в боковой панели до активации. |
| Проверить более новую ветку | [Закрепите обе ревизии исходников](../omnitron/releases.md#published-source) для одного обновления. Зарегистрированная рабочая копия остаётся на месте. |
| Проверить более ранние свидетельства инфраструктуры | [Проверки монтирования](../omnitron/backend-handoff.md#historical-mounts) могут валидировать полную историческую квитанцию с использованием того же наблюдения Docker. Нативная доставка закладывает бюджет как на валидацию архива, так и на распаковку. |

## Что вошло в 0.4.38 {#release-0-4-38}

| Задача | Изменение |
| --- | --- |
| Установка пакетов | Рабочие станции и CI могут [загружать пакеты без авторизации](../getting-started/package-registry.md). Для публикации по-прежнему требуется управляемый издатель. |
| Подтверждение локальной доставки событий | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) позволяет источнику дождаться непосредственных обработчиков перед тем, как отметить элемент outbox как доставленный. Получателям по-прежнему нужно обрабатывать дубликаты. |
| Обновление шлюза | Проверенное [изменение шлюза](../omnitron/releases.md#prepare-gateway) может подготовить один существующий модуль Lua для OpenResty на совместимых хостах. Проверка охватывает работающие воркеры, оба дерева и релиз для отката. |
| Оценка неудачного запуска | Сохранённый путь развёртывания проверяет свежие результаты HTTP-проб. Повторное наблюдение одной и той же кэшированной ошибки не может служить основанием для отката. |
| Восстановление публикации | Если отсутствует только релиз на GitHub, [проверьте исходную рабочую область релиза](./contributing.md#browser-approval-for-a-package-batch) перед его восстановлением. |

## Недавние изменения по задачам {#recent-changes}

- **0.4.37** сделал сохранение инфраструктуры поведением по умолчанию для
  обновлений стека Xec. Существующие прямые шлюзы могут подготавливать
  новые статические ресурсы перед переключением. Сначала проверьте
  [допуск релиза](../omnitron/releases.md).
- **0.4.35–0.4.36** добавили проверяемый переход SDK реестра и подготовку
  снимка для отката, пока приложения продолжают работать.
- **0.4.32** добавил доступное с клавиатуры копирование исходного кода в Lumen.
  В Netron React добавлены удаление запросов и очистка кэша для смонтированных представлений.

## Что вошло в 0.4.17 {#release-0-4-17}

| Область | Что меняется для вас |
| --- | --- |
| Восстановление доступа | Владелец установки может зарегистрировать passkey и хранить одноразовые коды офлайн. Связанное приложение затем сможет заменить пароль владельца и отозвать предыдущие сессии. [Восстановление владельца](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK проекта | Релиз может требовать архивы SDK, зафиксированные вместе с приложением. После локальной разработки восстановите этот дистрибутив командой `omnitron sdk vendored` и проверьте установленные файлы с помощью `omnitron sdk status`. [Выбор SDK](../omnitron/releases.md) |
| Объектное хранилище | Копирование в S3 сохраняет ключи, содержащие Unicode, пробелы и буквальные экранированные последовательности с процентом. [Операции хранилища](../titan/modules/storage.md#operations) |

## Что вошло в 0.4.16 {#release-0-4-16}

| Область | Что меняется для вас |
| --- | --- |
| Удалённые развёртывания | При обрыве соединения контроллер может использовать результат запуска принимающего узла и проверенные файлы для повторной попытки. При частичном запуске сообщается, какие приложения уже работают. [Восстановление развёртывания](../omnitron/releases.md) |
| Документация | Lumen сохраняет заголовки таблиц и выравнивание столбцов в HTML, Markdown и PDF. Комментарии в коде остаются читаемыми в обеих темах. Хлебные крошки следуют за активной темой начиная с первой отрисованной страницы. [Lumen](../lumen/architecture.md) |
| Приложения React | Prism сохраняет состояние дочерних компонентов при перестроении списка провайдеров. Netron изолирует сессии в памяти по умолчанию для каждого клиента и учитывает явно заданное хранилище браузера в своём React-клиенте и провайдере аутентификации. [Netron для React](../frontend/netron/multi-backend.md) |
| Уведомления | Закрытие Rotif во время запуска освобождает ожидающих издателей. Многопроцессные подписки сохраняют полные шаблоны каналов. [Уведомления Titan](../titan/modules/notifications.mdx) |

## Что вошло в 0.4.15 {#release-0-4-15}

| Если вы хотите… | Начните отсюда |
| --- | --- |
| Работать с несколькими агентами в одном проекте | Создайте комнату, выберите ведущего и подключите локальные адаптеры. Участники могут обмениваться заметками и брать задачи в работу. [Agent Studio](../omnitron/studio.md#team-room) |
| Автоматизировать операцию | Нарисуйте поток, просмотрите тестовое событие и проверьте следующую ревизию перед активацией. Другой зарегистрированный контроллер может получить неактивный черновик для собственного рассмотрения. [Потоки событий](../omnitron/flows.md) |
| Выяснить, почему узел выдал предупреждение о хранилище | Изучите показатели RAID и NVMe отчитавшегося Linux-узла в Console. [Состояние хранилища хоста](../omnitron/diagnostics.md#host-storage-health) |
| Создать сайт документации | Lumen передаёт управление между страницами во время параллельной отрисовки и может обслуживать опубликованное поколение без загрузки своего рендерера. [Отрисовка большого корпуса](../lumen/architecture.md#rendering-a-large-corpus) |

Релиз также включает обновления контроллера, хранение релизов, Netron React и Prism. Полный список и более ранние релизы смотрите в [журнале изменений репозитория](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Сопоставление установки с исходным кодом {#versioning-policy}

1. Проверьте установленный пакет с помощью `npm ls @omnitron-dev/titan` или подставьте пакет, который использует ваше приложение.
2. Откройте соответствующий Git-тег. Его манифесты объявляют поддерживаемые среды выполнения и диапазоны peer-зависимостей.
3. Для изменений, помеченных как **main**, проверьте указанный коммит перед тем, как полагаться на них. Пометка **Design proposal** обозначает спецификацию с работой, которую ещё предстоит реализовать.

### Как соотносятся версии пакетов {#per-package-versioning}

Рабочий процесс релиза Xec переносит подготовленные заметки **Unreleased** в версионированный раздел при подготовке релиза. Репозиторий использует единую версию релиза для публикуемого набора. Независимые проекты, такие как Xec и Kysera, имеют собственные истории релизов. [Процесс релиза](./contributing.md#release-process)

### Совместимость до версии 1.0 {#pre-10-exception}

Минорный релиз до версии 1.0 может изменять публичные контракты. Проверяйте клиент и сервер совместно при обновлении независимо развёрнутых сервисов.

## Планирование обновления {#upgrade-guides}

Прочитайте промежуточные записи журнала изменений, зафиксируйте граф зависимостей и проверьте сценарии, которые использует ваш проект. Обновление среды выполнения также требует совместимой сборки приложения и протестированного пути восстановления. [Совместимость](../reference/compatibility.md) · [Обновления среды выполнения](../omnitron/cli.md#local-runtime-updates)

### Выявление критических изменений {#breaking-change-communication}

Сравните журналы изменений двух тегов, публичные объявления и заметки о миграции для сценариев, которые использует ваше приложение. [Руководства по миграции](../titan/migrations/index.md) описывают конкретные переходы и указывают предлагаемые проектные решения.

### Проверка поддержки {#support-windows}

Требования к среде выполнения смотрите в разделе [Совместимость](../reference/compatibility.md). [Политика безопасности](./security.md#supported-versions) определяет поддерживаемые ветки релизов для отчётов об уязвимостях.

## Отслеживание релизов {#subscribe-to-releases}

### Даты публикаций {#release-cadence}

Используйте Git-тег для определения даты релиза. [Реестр пакетов](../getting-started/package-registry.md) фиксирует время импорта для перенесённых архивов. Проверяйте точную версию пакета и его целостность при сравнении релизов.

GitHub предоставляет [архив релизов](https://github.com/omnitron-dev/omni/releases) и [ленту Atom](https://github.com/omnitron-dev/omni/releases.atom). Чтобы проверить пакет независимо, выполните `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Связанные справочники {#see-also}

Найдите пакет по его роли в [индексе пакетов](../reference/packages.md) или изучите публичный символ в [индексе API](../reference/api-index.mdx).
