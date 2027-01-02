---
sidebar_position: 3
id: "ru/community/changelog"
slug: "/ru/docs/community/changelog"
title: "Примечания к релизам"
description: "Что вышло в Omnitron, где найти соответствующий исходный код и как спланировать обновление."
locale: "ru"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# Примечания к релизам {#release-notes}

[Справочник API](../reference/api-index.mdx) охватывает 35 пакетов в составе
[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47).
На этой странице выделены изменения, влияющие на настройку, код приложений и эксплуатацию.
Полный список изменений по каждому релизу смотрите в [полном журнале изменений](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Что вышло в 0.4.47 {#where-to-find-release-notes}

| Область | Что проверить |
| --- | --- |
| Отзыв невостребованных задач хранения, восстановление подтверждённых коммитов и фенсинг передачи управления | [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) в `@omnitron-dev/omnitron/storage-batch` добавляет `declineReady` (атомарный перевод невостребованных задач со статусом `'ready'` в `'withdrawn'` и подтверждение расчёта `declined-ready`) и `recoverCommitted` (однократная попытка завершения расчёта после непредвиденной потери изолированного владельца при наличии строго более нового гранта на выполнение). `runStorageBatch` / `bindStorageJob` перед выполнением проверяют сохранённые `jobVersion`, `withdrawalDigest` и `outstandingTopology` через `storageStatus`, а демон дренирует незавершённые удержания хранилища (`StorageAdmission.assertDrained()`) перед передачей управления или перезапуском. |
| Ограниченное сканирование префиксов S3, однократное удаление версий и проверка маршрутов | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) добавляет [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) (ограниченную некэшируемую инвентаризацию `ListObjectsV2`, завершающуюся ошибкой при неполных страницах или нарушении порядка), [`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion) (`S3DeleteVersionOutcomeUnknownError` при неподтверждённом удалении; никогда не откатывается к удалению только по ключу) и усиленные проверки ключа/метода/пути/хоста закреплённого назначения при однократных запросах `PUT`, `HEAD` и `GET`. |
| Подготовка и передача сервисов пользовательского менеджера Linux в рамках единой проверки Fleet | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) добавляют операции `user-operator`, `user-pair-prepare`, `user-pair-import` и `user-pair` (на базе административных RPC `OmnitronNodes` и `stack maintenance --user-hold`), а [`xec host-operator --user-pair` и `xec update deploy`](../omnitron/cluster.md) координируют подготовку бэкенда с `kind: 'user'` и передачу управления резидентному пользовательскому менеджеру в рамках единой проверки развёртывания (`verifyManagedBoot`), а также `fleet rollout system-transition observe-external` и `xec update supersede-deploy` для согласования независимо принятых установок. |
| Повторное использование проверенных локальных сред выполнения, инкрементальных сборок и общих архивов SDK | Изменения только в контроллере оставляют несвязанные ключи сборки Turbo нетронутыми (`OMNITRON_DEV_BUILD_ENV` задаёт список разрешённых дополнительных переменных окружения сборки), `xec update local-auto` повторно использует проверенные планы `--dry-run`, `copyRuntimeTree` выполняет независимое копирование пакетов с перекрытием по времени и сохраняет бинарные файлы Node 22, [образы восстановления SDK](../omnitron/releases.md#local-sdk-development-and-registry-deployments) передают каталоги `node_modules` размером `>= 8 MiB` в виде индексированных архивов формата 1 с общей проверкой архивов между читателями, а нативные сборки GitHub загружаются ограниченными диапазонами (`xec update fetch --baseline-catalog`). |
| Усиление защиты фокуса, пагинации и подтверждений в Prism и согласование выкаток в Console | [Prism](../frontend/prism/components.md) оборачивает `Select`/`TextField` и `Field.Select` для сброса фокуса меню при быстром повторном открытии без перемонтирования, сохраняет фокус на строках с ключами при обновлениях `AdminDataTable`, скрывает селекторы размера страницы, когда он фиксирован (`usePageSizeOptions`), и синхронно защищает `ConfirmDialog` от повторной отправки или закрытия. [Console](../omnitron/console.md) записывает маркеры отправки для каждой вкладки для блокировки дублирующихся развёртываний/выкаток, опрашивает неподтверждённые запуски без повторной отправки команд старта, передаёт `preflightSelectionRevision` и сохраняет доступность предыдущих страниц Pipelines при сбоях загрузки. |

## Что вышло в 0.4.46 {#release-0-4-46}

| Область | Что проверить |
| --- | --- |
| Сохранение ограниченных одобрений хранилища и согласование прерванных задач | [`openStorageJournal` и `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) в `@omnitron-dev/omnitron/storage-batch` позволяют доверенным планировщикам сохранять ограниченные одобрения с HMAC-подписью (по умолчанию `1024` записей, квота `25.75 MiB`, ошибка `StorageJournalFullError`), резервировать общую ёмкость с `observedSettlement: true` и свежим расчётом после записи (`settleStorage({ ticket, outcome, snapshot })`), проверять текущего владельца перед расчётом, сохранять право на расчёт при истечении доступа во время финального чтения квитанции и восстанавливать прерванную работу по бизнес-идентификатору (`reconcile`). Требуются приватный POSIX-каталог с правами `0700` и защищённый режим `node:sqlite` (проверенная базовая версия: Node.js `24.13.0`, [совместимость](../reference/compatibility.md)). |
| Защита резервов виртуальных хостов при приёме метрик и ограничение сборов Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) проверяет корни хранилища `vm` и `backing` и вычитает незавершённые резервирования перед открытием транзакции записи метрик PostgreSQL (сохраняя дополнительный резерв `1/16`, пока продолжается очистка по сроку хранения), адаптирует периодичность архивации с гистерезисом `3×`/`2×` (`60 s` под нагрузкой, `5 s` при одновременных запросах `/metrics` с достаточным запасом), корректно сообщает `sampledOut` в [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) без предупреждений и исключает датчики сбора экспортёра из `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) добавляет `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, ограниченный интервал повторных попыток автосброса до `flushInterval`, а также `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Закрепление назначений S3 и строгий контроль квитанций записи и удаления в `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) добавляет `S3Destination`, `S3Adapter.createVerified` и `assertDestination` для закрепления бакета, явного origin HTTP/HTTPS, региона и режима адресации перед каждым запросом и повторной попыткой; добавляет [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` при неоднозначных сбоях после отправки, `S3PutAcknowledgementError` при отсутствии или пустом ETag); а также обеспечивает строгий поштучный учёт ключей 1-к-1 для каждого пакета в [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Разделение первичного чтения, обновлений и пустых страниц в `AdminDataTable` в Prism | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) добавляет опциональные свойства `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` и `paginationLabels.previousPage`: оставляет ожидающие загрузки страницы нейтральными, скрывая преждевременные итоги, удерживает подтверждённые строки в режиме только для чтения с помощью `inert` и блокировки порталов на фазе перехвата во время обновления (сохраняя `Tab`/`Escape`), требует от вызывающего кода очистки строк и переключения в состояние `loading` при изменении запроса или области видимости, а также сохраняет навигацию назад по `Previous page` на пустых последующих страницах. |
| Проверка коммитов потребителей в SHA-1/SHA-256 и сохранение патча отката Prism при первом переходе | [Переходы SDK и `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) проверяют полные идентификаторы Git-объектов потребителей как в формате SHA-1 (40 hex-символов), так и в SHA-256 (64 hex-символа), оставляя коммиты фреймворка в SHA-1; первый переход к реестру в ограниченной области без предшествующей квитанции SDK может сохранять один точный закоммиченный патч `@omnitron-dev/prism` для отката (`plan.before.rollbackPatch` и [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) в `@omnitron-dev/omnitron/source-layout`), а записи пакетов в lock-файле только с контрольной суммой целостности моделируются явно. |

## Что вошло в 0.4.45 {#release-0-4-45}

| Область | На что обратить внимание |
| --- | --- |
| Усиление контроля допуска локального хранилища, нативных проверок и восстановления Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) и [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) ограничивают одновременный рост дискового пространства и MinIO с помощью персистентных резервирований контроллера; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) проверяют смонтированные тома по запросу; нативные проверки Docker (`probe-unverified`) и индикаторы **Check space** / **Not ready** в Консоли верифицируют свежие проверки работоспособности контейнеров; восстановление локального Docker при коде выхода 255 и [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) восстанавливают шлюзы рабочих копий. |
| Политика ёмкости кластера, удержания размещения во Fleet и улучшения рабочих процессов в Консоли | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) и [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) рассчитывают бюджеты реплик и приостанавливают последовательные обновления до пересечения резервной ёмкости. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) управляют удержаниями размещения по точным конечным точкам (`OmnitronFleet`: 9 методов). [Консоль](../omnitron/console.md) добавляет сворачиваемые группы дашборда **By project**, ссылки с параметром `?tab=` для добавления в закладки в разделах Settings и Backups, общий модуль чтения истории метрик, разделы **Replica capacity**, **Remove registration**, область **Releases → Prune** с дайджестами проверки и изоляцию черновиков Studio по каждому диалогу. |
| Унификация автоматических развёртываний, прямых обновлений Linux и повторной аттестации SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) и `xec update host-auto` координируют прямую холодную замену систем Linux A→C (включая systemd 249 и восстановление `observe-prepare`/`observe` через `service system-preview` и `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) и `sdk status --explain` подтверждают запуски с сохранением состояния и правки `staticCheckoutFiles` по квитанциям APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) валидирует подготовленные миграции локальных релизов, а `--add-application` / `--return-expansion` обеспечивают обратимое расширение для одного приложения. |
| Усиление отказоустойчивости, дедлайнов, потоков, метрик, хранилища и PM в Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) теперь по умолчанию выполняет одну попытку и требует указания `hints.idempotent: true` для каждого вызова при переключении на резервный бэкенд; добавлены `setBackendDraining`, `hints.signal` и `getBackendCallFailure`. HTTP-транспорты обеспечивают соблюдение дедлайнов `min(requestTimeout, hints.timeout)` с помощью `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) добавляет токены чтения ES256 с областью действия на уровне метода, [`PreparedWork`](../titan/application/shutdown.md) контролирует `activation: 'after-ready'`, а [`checkResponseCompatibility`](../titan/validation/contracts.md) проверяет порядок выкатки. [`titan-metrics`](../titan/modules/metrics.mdx) добавляет ограниченный `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, бюджеты меток до буферизации и усиленные права доступа `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) исправляет передачу ошибок в `S3Adapter.exists()` и добавляет `AbortSignal` и `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) реализует `heartbeat.maxMissed` и передачу управления при неподтверждённом запуске процесса; [`titan-notifications`](../titan/modules/notifications.mdx) добавляет `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) закрывает принадлежащий модулю автономный Redis при уничтожении. |
| Подтверждённые подписки и ревизии чтения в Netron, а также усиление Prism/Lumen | [`netron-react`](../frontend/netron/react.md) добавляет `QueryRead` (`lastReadRevision`, `isReadConfirmed`), пассивные отключённые наблюдатели `useQuery` без `queryFn` и подтверждённый нативный WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) добавляет вывод именованных бэкендов (draining), `HttpRefusalError`, позиционное кадрирование `WebSocketPeer` и усиленный выбор лидера среди нескольких вкладок (передача при `pagehide`/`freeze`, пульсации heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) ограничивает повторные HTTP-попытки по умолчанию безопасными методами (`GET`/`HEAD`/`OPTIONS`) и отклоняет нечитаемые ответы JSON, повторно экспортирует `EmptyConfig`/`DashboardBlockLabels` из `/blocks`, добавляет `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, адаптивный `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` и `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) валидирует якоря поиска и отображает отсутствующие переводы глав (`resolveSearchSelection`). |

## Что вошло в 0.4.44 {#release-0-4-44}

- В **0.4.44** были представлены ограниченные пакетные резервирования локального хранилища (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, повторные HTTP-попытки в Prism только для безопасных методов, подтверждённые нативные подписки WebSocket и ревизии `QueryRead`. В **0.4.45** завершён прямой путь развёртывания Linux A→C, добавлены подготовленные миграции локальных релизов (`infra migrate --release --ledger`), квитанции SDK с UUID томов APFS в macOS, группировка **By project** и диагностика **Check space** / **Not ready** в Консоли, а также обновлены закреплённые версии в рабочем пространстве до pnpm `12.31.0`, Xec `^0.13.11` и Kysera `0.10.8`.

## Что вошло в 0.4.43 {#release-0-4-43}

| Область | На что обратить внимание |
| --- | --- |
| Усиление JSON-RPC проверок работоспособности Docker и учётных данных зондов | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) добавляет опциональные параметры `boundedProbe`, `requireResult`, `probeNetrcFile` и `probeNetrcAuth` (`'basic' \| 'digest'`) в паре с [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) сообщает `startedAt` и `healthCheck` (`{ completedAt, exitCode }`), отфильтрованные по текущему воплощению контейнера. |
| Ограничение релизных шлюзов, распараллеливание удержания SDK и отслеживание базовых линий реестра | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) задаёт дедлайны для каждого шлюза (`1..1440` мин, по умолчанию `120` мин), привязанные к Git и перепроверяемые перед каждым шлюзом. Механизм удержания SDK копирует и хеширует параллельно с выводом прогресса каждые 2 секунды, [`sdk status --stack`](../omnitron/cli.md#development-sdk) проверяет цепочки принятых обновлений `local-sync` (`registrySdk`), а [передачи управления бэкендом](../omnitron/backend-handoff.md#replace-the-backend) проверяют как артефакты-кандидаты, так и артефакты отката плюс контрольные точки `prepareBinding` guardian. |
| Композиция инструментов Lumen MCP и отмена устаревшей подсветки/сканирования | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) подключает инструменты и ресурсы Lumen к принадлежащему приложению экземпляру `McpServer` с лимитом 128 элементов на инструмент и атомарным откатом конфликтов. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) принимает `{ signal }`, `CodeBlock` прерывает вытесненные операции подсветки и сворачивает нестилизованные хвосты, `DocumentCode` обновляется инкрементально, а [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) прерывает отменённые SQL-сканирования на границах страниц. |
| Усиление гарантий кэша, проверок работоспособности, базы данных, планировщика и событий в Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) объединяет параллельные кэшированные проверки в рамках поколения и изолирует брошенные проверки драйверов БД/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) изолирует вложенные/сторонние транзакции и ограничивает повторные попытки финализации PostgreSQL прямыми кодами `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) добавляет `context.preventRetry()`, `observerTimeout` и `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) добавляет `getL2TagStats()`, запись при переполнении только в L1 при 50 000 пар тегов, `IL2CacheAdapter.expiresAt`, сериализованную отложенную запись (write-back) с абсолютными дедлайнами и изоляцию декораторов. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) делает снимок подтверждённых слушателей после перехватчиков `before` и проверяет совпадение версий `@omnitron-dev/eventemitter`. |
| Изоляция конфиденциальных чтений в браузере и усиление транспортов Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (и `useNetronSensitiveQuery` в `@omnitron-dev/prism/netron`) синхронно очищает приватные данные при событии `pagehide`, скрытии вкладки или опциональной потере фокуса окна и не участвует в SSR-дегидратации. [`RetryManager`](../frontend/netron/errors.md#retry-classification) по умолчанию теперь требует `idempotent: true` для HTTP `429`, повторная попытка HTTP-аутентификации требует `preRpc401` или `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) обеспечивают минимальные пороги `Retry-After`, а [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) лениво загружают только настроенный транспорт. |
| Облегчение бандлов маршрутов Prism и улучшение доступности | Prism добавляет девять целевых подпутей, включая [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) с фиксированным LTR, серверно-нейтральные [`/update-monitor`](../frontend/prism/components.md#update-notices) и [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) и [`/components/emoji`](../frontend/prism/components.md#content); добавляет [`ComparisonScale`](../frontend/prism/components.md#table) и [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); а также лениво загружает MapLibre, PMTiles и поля `DateRangePicker` по требованию. |

## Что вошло в 0.4.42 {#release-0-4-42}

- Lumen применяет отрендеренные на сервере стили до инициализации кэшей общих компонентов. Интерактивные примеры по-прежнему загружаются по требованию.
- Netron React и Prism могут совместно использовать параллельные чтения в рамках явной области доступа. Titan передаёт счётчики допуска и отслеживает окна повторных попыток.
- Администраторы могут сбрасывать метрики и операционные журналы по отдельности в CLI или Консоли. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Проверяйте изменения локального шлюза после холодного запуска без старта приложений. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Что вошло в 0.4.41 {#release-0-4-41}

| Задача | Что проверить |
| --- | --- |
| Отработать аддитивную миграцию PostgreSQL с независимым владельцем данных | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) и `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) проверяют действующий, кандидатный и совместимый возвратный релизы с выделенным владельцем данных PostgreSQL (`OmnitronPreservedDataOwner`), изоляцией записи (writer fencing), проверками месячных партиций и надёжными квитанциями восстановления. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) подготавливает возврат обработчика на той же версии SDK, а `reviewRegistryCliRelease` проверяет исторические программы миграции реестра. |
| Выполнять онлайн-операции PostgreSQL между зафиксированными миграциями | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) добавляет колбэки `afterMigration` и `afterMigrationPrefix`, разделяющие одну сеансовую рекомендательную блокировку, заимствованный `MigrationSqlClient`, заимствованный Kysely `db` и `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` применяет включительный префикс. |
| Совместно работать над живыми документами и структурированными процессами рецензирования | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) расширяет `LumenService` до 38 RPC-методов в рамках 14 миграций (`lumen_001`–`lumen_014`): правки диапазонов с возобновляемыми курсорами, история ревизий и восстановление, привязанные обсуждения и упоминания, предложения правок, условные маршруты, этапы, кворумы, напоминания, эскалации и перебалансировка рецензирования, потоки обзора и аналитики рецензирования, уведомления о прочтении в личных входящих и синхронизация выделения между несколькими экземплярами через Redis (`createRedisLiveEditBus`). [Исследовательские рабочие пространства Prism](../frontend/prism/research.md) добавляют `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, визуальные формулы/таблицы TipTap и `useKnowledgeNavigation`. |
| Сопоставлять выделения DOM с исходником Markdown и отслеживать альтернативы математических доказательств | `@omnitron-dev/lumen-ast` добавляет `projectTextRange` для точной проекции из исходника в текст в UTF-16 ([Создание контента](../lumen/authoring.md#programmatic-ast-and-ui)), а `@omnitron-dev/lumen` добавляет математические публикации `CorpusGraph` и пересчёт поддержки множества доказательств ([Обзор Lumen](../lumen/overview.md#mathematical-publications)). |
| Очищать устаревший кеш при отзыве доступа | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) очищает как обычные, так и бесконечные записи запросов и `keepPreviousData` при итоговых ответах 401/403, а также отменяет ожидающие чтения при вызове `setError`; `@omnitron-dev/netron-browser/middleware` (и `@omnitron-dev/prism/netron`) экспортируют `errorStatus` наряду с `isAuthError`. |
| Разбирать оповещения, потоки, контейнеры, трассировки и дашборды в [Console](../omnitron/console.md) | Единые входящие уведомления об оповещениях и потоках (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` и `ReviewDialog` в Prism), оптимистичные проверки ревизий в правилах оповещений (`expectedRevision`), привязка `expectedContainerId` для действий с контейнерами, переход от логов к трассировкам, поиск по проектам и пайплайнам, истечение срока актуальности готовности и редактирование дашбордов с клавиатуры. |

## Что вошло в 0.4.40 {#release-0-4-40}

| Задача | Что проверить |
| --- | --- |
| Проверить резервные копии и область рабочего пространства в [Console](../omnitron/console.md#backups) | Боковая панель и палитра команд группируют задачи контроллера и проекта в пять разделов. Новая страница **Резервные копии** (`/backups`) показывает покрытие, архивные записи с поиском и квитанции операций. Редактирование SSH-назначения узла очищает прежние учётные данные и требует явного выбора. |
| Перезагрузить локальный Lua-модуль шлюза | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) проверяет одно изменение `lua/*.lua` между двумя коммитами Git по смонтированным в реальном времени файлам и верифицирует замену воркеров OpenResty с сохранением контейнера. |
| Восстановить отклонённую прямую загрузку на шлюз | Получатель записывает входящие архивы от имени зарегистрированной сервисной учётной записи (`0600`) и проверяет идентичность файла перед публикацией. [Подготовка шлюза](../omnitron/releases.md#prepare-gateway) поддерживает проверенную однократную повторную попытку только для статики после отказа. |
| Возобновить прерванную передачу управления бэкенду | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) инспектирует прерванную активацию в режиме только для чтения. Управляемые пользовательские установки macOS проверяют выгруженный супервизор и поддерживают [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) после завершения работы восстановленного источника. |
| Ограничить корректное завершение работы в [Titan](../titan/application/shutdown.md#appstop-options) | Прямой вызов `app.stop({ timeout })` использует единый монотонный крайний срок для дренирования, хуков, задач завершения, освобождения ресурсов, остановки Netron и обработчиков очистки. |
| Сохранять предсказуемость фокуса и прокрутки в UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) закрывает выдвижную панель и снимает ловушку фокуса и блокировку прокрутки при переходе на десктопный вид. [Граф знаний](../frontend/prism/components.md#knowledgegraph) задаёт метку расширенного диалога по его заголовку и возвращает фокус на кнопку «Развернуть». [Вкладки Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) сохраняют сфокусированные панели активными во время гидратации и откладывают сворачивание панели при нажатии указателя. |

## Что вошло в 0.4.39 {#release-0-4-39}

| Задача | Что проверить |
| --- | --- |
| Зафиксировать [пакет событий Titan](../titan/modules/events.mdx#transactions) | Фиксация теперь ожидает каждого подтверждения и останавливается при сбое. Используйте каждый пакет однократно и сверяйте более ранние эффекты. |
| Сохранить несохранённую работу открытой | [Уведомления об обновлении Prism](../frontend/prism/components.md#update-notices) разделяют новую сборку и сбой загрузки ресурса. [Console](../omnitron/console.md#publishing-console-updates) предлагает перезагрузку с сохранением открытых редакторов. |
| Диагностировать перезапуск | Используйте [поколение запуска](../omnitron/console.md#which-launch) при чтении статуса готовности. История логов может охватывать несколько перезапусков. Отказ в доступе очищает затронутые снимки состояния. |
| Ускорить первую отрисовку | [Макеты Lumen](../lumen/this-site.md#client-asset-url) могут предзагружать шрифт с отпечатком и использовать идентичные URL-адреса CSS. Prism позиционирует активную страницу на боковой панели до активации. |
| Проверить более новую ветку | [Закрепите обе исходные ревизии](../omnitron/releases.md#published-source) для одного обновления. Зарегистрированная рабочая копия остаётся на месте. |
| Проверить более ранние инфраструктурные свидетельства | [Проверки монтирования](../omnitron/backend-handoff.md#historical-mounts) могут валидировать полную историческую квитанцию с помощью того же наблюдения Docker. Нативная доставка учитывает бюджет времени как на проверку архива, так и на распаковку. |

## Что вошло в 0.4.38 {#release-0-4-38}

| Задача | Изменение |
| --- | --- |
| Установить пакеты | Рабочие станции и CI могут [скачивать пакеты без входа в систему](../getting-started/package-registry.md). Для публикации по-прежнему требуется управляемый издатель. |
| Подтвердить локальную доставку событий | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) позволяет отправителю дождаться немедленных слушателей перед тем, как отметить элемент outbox доставленным. Потребителям по-прежнему нужно обрабатывать дубликаты. |
| Обновить шлюз | Проверенное [изменение шлюза](../omnitron/releases.md#prepare-gateway) может подготовить один существующий Lua-модуль OpenResty на совместимых хостах. Проверка охватывает работающие воркеры, оба дерева и возвратный релиз. |
| Оценить неудачный запуск | Сохранённый путь развёртывания проверяет свежие результаты HTTP-проб. Повторное наблюдение одного и того же кешированного сбоя не может авторизовать откат. |
| Восстановить публикацию | Если отсутствует только релиз GitHub, [проверьте исходное рабочее пространство релиза](./contributing.md#browser-approval-for-a-package-batch) перед его восстановлением. |

## Недавние изменения по задачам {#recent-changes}

- **0.4.37** сделал сохранение инфраструктуры поведением по умолчанию для
  обновлений стека Xec. Существующие прямые шлюзы могут подготавливать новые
  статические ресурсы перед переключением. Сначала проверьте
  [допуск релиза](../omnitron/releases.md).
- **0.4.35–0.4.36** добавили проверяемый переход SDK из реестра и подготовку
  снимка для отката, пока приложения продолжают работать.
- **0.4.32** добавил доступное с клавиатуры копирование исходного кода в
  Lumen. Netron React добавил удаление запросов и очистку кеша для
  смонтированных представлений.

## Что вошло в 0.4.17 {#release-0-4-17}

| Область | Что меняется для вас |
| --- | --- |
| Восстановление доступа | Владелец установки может зарегистрировать passkey и хранить одноразовые коды офлайн. Сопряжённое приложение затем сможет заменить пароль владельца и отозвать предыдущие сессии. [Восстановление владельца](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK проекта | Релиз может требовать архивы SDK, зафиксированные вместе с приложением. После локальной разработки восстановите этот дистрибутив с помощью `omnitron sdk vendored` и проверьте установленные файлы с помощью `omnitron sdk status`. [Выбор SDK](../omnitron/releases.md) |
| Объектное хранилище | Операции копирования в S3 сохраняют ключи, содержащие Unicode, пробелы и буквальные процент-кодированные последовательности. [Операции хранилища](../titan/modules/storage.md#operations) |

## Что вошло в 0.4.16 {#release-0-4-16}

| Область | Что меняется для вас |
| --- | --- |
| Удалённые развёртывания | При обрыве соединения контроллер может использовать результат запуска принимающего узла и проверенные файлы для повторной попытки. Частичный запуск сообщает о приложениях, которые уже в сети. [Восстановление развёртывания](../omnitron/releases.md) |
| Документация | Lumen сохраняет заголовки таблиц и выравнивание столбцов в HTML, Markdown и PDF. Комментарии в коде остаются разборчивыми в обеих темах. Навигационные цепочки следуют за активной темой с первой отрисованной страницы. [Lumen](../lumen/architecture.md) |
| Приложения React | Prism сохраняет состояние дочерних элементов при пересборке списка провайдеров. Netron изолирует сессии в памяти по умолчанию для каждого клиента и учитывает явное хранилище браузера в своём React-клиенте и провайдере аутентификации. [Netron для React](../frontend/netron/multi-backend.md) |
| Уведомления | Закрытие Rotif во время запуска освобождает ожидающих издателей. Многопроцессные подписки сохраняют полные шаблоны каналов. [Уведомления Titan](../titan/modules/notifications.mdx) |

## Что вошло в 0.4.15 {#release-0-4-15}

| Если вы хотите… | Начните здесь |
| --- | --- |
| Работать с несколькими агентами в одном проекте | Создайте комнату, выберите ведущего и подключите локальные адаптеры. Участники могут обмениваться заметками и брать задания. [Agent Studio](../omnitron/studio.md#team-room) |
| Автоматизировать операцию | Нарисуйте поток, выполните предпросмотр примера события и проверьте его следующую ревизию перед активацией. Другой зарегистрированный контроллер может получить неактивный черновик для собственной проверки. [Потоки событий](../omnitron/flows.md) |
| Выяснить, почему узел выдал оповещение о хранилище | Проверьте показатели RAID и NVMe отчитывающегося узла Linux в Console. [Состояние хранилища хоста](../omnitron/diagnostics.md#host-storage-health) |
| Собрать сайт документации | Lumen уступает поток между страницами при параллельном рендеринге и может обслуживать опубликованное поколение без загрузки своего рендерера. [Рендеринг большого корпуса](../lumen/architecture.md#rendering-a-large-corpus) |

Релиз также охватывает обновления контроллера, хранение релизов, Netron React и Prism. Полный список и более ранние релизы читайте в [журнале изменений репозитория](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Сопоставление установки с её исходным кодом {#versioning-policy}

1. Проверьте установленный пакет с помощью `npm ls @omnitron-dev/titan` или подставьте пакет, который использует ваше приложение.
2. Откройте соответствующий Git-тег. В его манифестах указаны поддерживаемые среды выполнения и диапазоны peer-зависимостей.
3. Для изменений с пометкой **main** проверьте указанный коммит, прежде чем полагаться на них. Пометка **Design proposal** обозначает спецификацию, работа над реализацией которой ещё продолжается.

### Согласование версий пакетов {#per-package-versioning}

Рабочий процесс выпуска Xec при подготовке релиза переносит подготовленные заметки из раздела **Unreleased** в раздел конкретной версии. Репозиторий использует единую версию релиза для всего публикуемого набора пакетов. Независимые проекты, такие как Xec и Kysera, имеют собственные истории релизов. [Процесс выпуска](./contributing.md#release-process)

### Совместимость до версии 1.0 {#pre-10-exception}

Минорный релиз до версии 1.0 может изменять публичные контракты. Проверяйте клиент и сервер совместно при обновлении независимо развёрнутых сервисов.

## Планирование обновления {#upgrade-guides}

Изучите промежуточные записи списка изменений, зафиксируйте граф зависимостей и проверьте сценарии, которые использует ваш проект. Обновление среды выполнения также требует совместимой сборки приложения и протестированного плана восстановления. [Совместимость](../reference/compatibility.md) · [Обновления среды выполнения](../omnitron/cli.md#local-runtime-updates)

### Выявление критических изменений {#breaking-change-communication}

Сравните списки изменений двух тегов, публичные объявления и заметки по миграции для сценариев, которые использует ваше приложение. [Руководства по миграции](../titan/migrations/index.md) описывают конкретные переходы и указывают предлагаемые архитектурные решения.

### Проверка поддержки {#support-windows}

Требования к среде выполнения приведены в разделе [Совместимость](../reference/compatibility.md). В [политике безопасности](./security.md#supported-versions) указаны поддерживаемые ветки релизов для сообщений об уязвимостях.

## Отслеживание релизов {#subscribe-to-releases}

### Даты публикаций {#release-cadence}

Используйте Git-тег для определения даты релиза. [Реестр пакетов](../getting-started/package-registry.md) фиксирует время импорта перенесённых архивов. При сравнении релизов проверяйте точную версию пакета и его целостность.

GitHub предоставляет [архив релизов](https://github.com/omnitron-dev/omni/releases) и [Atom-ленту](https://github.com/omnitron-dev/omni/releases.atom). Чтобы проверить пакет независимо, выполните `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Связанные справочники {#see-also}

Найдите пакет по его роли в [указателе пакетов](../reference/packages.md) или изучите публичный символ в [указателе API](../reference/api-index.mdx).
