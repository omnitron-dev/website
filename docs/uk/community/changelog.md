---
sidebar_position: 3
id: "uk/community/changelog"
slug: "/uk/docs/community/changelog"
title: "Нотатки до релізів"
description: "Що увійшло до релізів Omnitron, де знайти відповідний вихідний код і як спланувати оновлення."
locale: "uk"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Нотатки до релізів {#release-notes}

[Індекс API](../reference/api-index.mdx) охоплює 35 пакетів у
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46).
На цій сторінці висвітлено зміни, що впливають на налаштування, код застосунків та експлуатацію.
Перелік змін для кожного релізу дивіться у [повному журналі змін](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Що увійшло до 0.4.46 {#where-to-find-release-notes}

| Сфера | Що перевірити |
| --- | --- |
| Збереження обмежених погоджень сховища та узгодження перерваних завдань | [`openStorageJournal` і `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) у `@omnitron-dev/omnitron/storage-batch` дозволяють довіреним планувальникам зберігати обмежені погодження із захистом HMAC (типово `1024` записів, квота `25.75 MiB`, `StorageJournalFullError`), резервувати спільну місткість з `observedSettlement: true` та актуальним розрахунком після запису (`settleStorage({ ticket, outcome, snapshot })`), перевіряти поточного власника перед розрахунком, зберігати право на розрахунок, якщо термін доступу спливає під час фінального читання квитанції, а також відновлювати перервану роботу за бізнес-ідентифікатором (`reconcile`). Потребує приватного POSIX-каталогу з правами `0700` і захисного режиму `node:sqlite` (протестована базова версія: Node.js `24.13.0`, [сумісність](../reference/compatibility.md)). |
| Захист резервів віртуальних хостів під час приймання метрик та обмеження скрейпів Prometheus | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) перевіряє кореневі каталоги сховища `vm` та `backing` і віднімає нерозраховані резервування перед відкриттям транзакції запису метрик у PostgreSQL (зберігаючи додатковий резерв `1/16`, поки триває очищення за політикою зберігання), адаптує частоту архівування з гістерезисом `3×`/`2×` (`60 s` під навантаженням, `5 s` для конкурентних скрейпів `/metrics` із достатнім запасом), коректно повідомляє `sampledOut` у [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) без попереджень і виключає показники скрейпу експортера з `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) додає `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, обмежену затримку повторних спроб автоскидання до `flushInterval` та `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Фіксація S3-призначень і забезпечення однозначних квитанцій запису/видалення в `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) додає `S3Destination`, `S3Adapter.createVerified` та `assertDestination` для фіксації бакета, явного HTTP/HTTPS origin, регіону й режиму адресації перед кожним запитом і повторною спробою; додає [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` при неоднозначних збоях після надсилання, `S3PutAcknowledgementError` при відсутньому або порожньому ETag); а також забезпечує суворий облік ключів 1-до-1 у кожному пакеті в [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Розділення початкового читання, оновлень і порожніх сторінок у Prism `AdminDataTable` | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) додає опційні `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` та `paginationLabels.previousPage`: утримує сторінки в стані очікування нейтральними, приховуючи передчасні підсумки, переводить підтверджені рядки в режим лише для читання за допомогою `inert` і блокування порталів на фазі перехоплення під час оновлення (зберігаючи `Tab`/`Escape`), вимагає від викликача очищати рядки та перемикатися на `loading` при зміні запиту чи області видимості, а також зберігає зворотну навігацію `Previous page` на порожніх наступних сторінках. |
| Перевірка SHA-1/SHA-256 комітів споживачів і збереження патчу відкату Prism першого переходу | [Переходи SDK і `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) перевіряють повні ідентифікатори Git-об'єктів споживачів як у SHA-1 (40 шістнадцяткових символів), так і в SHA-256 (64 шістнадцяткові символи), залишаючи коміти фреймворку у SHA-1; перший ізольований перехід реєстру без попередньої квитанції SDK може зберігати один точний зафіксований патч `@omnitron-dev/prism` для відкату (`plan.before.rollbackPatch` і [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) у `@omnitron-dev/omnitron/source-layout`), а записи пакетів у lock-файлі, що містять лише дані цілісності, моделюються явно. |

## Що увійшло до 0.4.45 {#release-0-4-45}

| Сфера | Що перевірити |
| --- | --- |
| Посилення допуску локального сховища, нативних перевірок і відновлення Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) і [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) обмежують конкурентне зростання диска й MinIO за допомогою постійних резервувань контролера; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) перевіряють змонтовані томи на вимогу; нативні перевірки Docker (`probe-unverified`) та **Check space** / **Not ready** у Console верифікують актуальні перевірки стану контейнерів; локальне відновлення Docker після коду виходу 255 та [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) відновлюють шлюзи чекаутів. |
| Політика місткості кластера, утримання розміщення у Fleet та оновлення робочих процесів у Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) і [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) обчислюють бюджети реплік і призупиняють поетапні оновлення до перевищення резервної місткості. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) керують утриманнями розміщення для точних кінцевих точок (`OmnitronFleet`: 9 методів). [Console](../omnitron/console.md) додає згортані групи панелі керування **By project**, посилання `?tab=` для додавання в закладки у Settings і Backups, спільний модуль читання історії метрик, **Replica capacity**, **Remove registration**, ізольоване **Releases → Prune** із дайджестами перевірки та ізоляцію чернеток Studio для кожної розмови. |
| Уніфікація автоматичних розгортань, прямих оновлень Linux і повторної атестації SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) і `xec update host-auto` координують прямі холодні заміни систем Linux A→C (включно з systemd 249 і відновленням `observe-prepare`/`observe` через `service system-preview` та `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) і `sdk status --explain` підтверджують збережені запуски та редагування `staticCheckoutFiles` у квитанціях APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) валідує підготовлені локальні міграції релізів, а `--add-application` / `--return-expansion` забезпечують зворотні розширення одного застосунку. |
| Посилення перемикання при відмові, дедлайнів, потоків, метрик, сховища та PM у Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) тепер типово робить одну спробу та вимагає `hints.idempotent: true` на рівні виклику для перемикання при відмові; додає `setBackendDraining`, `hints.signal` і `getBackendCallFailure`. HTTP-транспорти забезпечують дотримання дедлайнів `min(requestTimeout, hints.timeout)` за допомогою `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) додає токени читання ES256 з обмеженням на рівні методу, [`PreparedWork`](../titan/application/shutdown.md) керує допуском `activation: 'after-ready'`, а [`checkResponseCompatibility`](../titan/validation/contracts.md) перевіряє порядок розгортання. [`titan-metrics`](../titan/modules/metrics.mdx) додає обмежений `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, бюджети міток до буферизації та посилені права `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) виправляє поширення помилок `S3Adapter.exists()` і додає `AbortSignal` та `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) реалізує `heartbeat.maxMissed` і передачу непідтвердженого запуску; [`titan-notifications`](../titan/modules/notifications.mdx) додає `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) закриває окремий Redis, що належить модулю, під час знищення. |
| Підтвердження підписок Netron, ревізій читання та посилення надійності Prism/Lumen | [`netron-react`](../frontend/netron/react.md) додає `QueryRead` (`lastReadRevision`, `isReadConfirmed`), пасивні вимкнені спостерігачі `useQuery` без `queryFn` і підтверджену нативну WebSocket-підписку `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) додає осушення іменованого бекенду, `HttpRefusalError`, позиційне фреймування `WebSocketPeer` та посилений вибір лідера серед кількох вкладок (передача `pagehide`/`freeze`, пульси, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) обмежує типові повторні HTTP-спроби безпечними методами (`GET`/`HEAD`/`OPTIONS`) і відхиляє нечитабельні JSON-відповіді, повторно експортує `EmptyConfig`/`DashboardBlockLabels` із `/blocks`, додає `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, адаптивний `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` і `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) валідує якорі пошуку та виявляє відсутні переклади розділів (`resolveSearchSelection`). |

## Що увійшло до 0.4.44 {#release-0-4-44}

- **0.4.44** представив обмежені пакетні резервування локального сховища (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, повторні HTTP-спроби Prism лише для безпечних методів, підтверджені нативні WebSocket-підписки та ревізії `QueryRead`. **0.4.45** завершив прямий шлях розгортання Linux A→C, підготовлені локальні міграції релізів (`infra migrate --release --ledger`), квитанції SDK з UUID тома macOS APFS, групування **By project** і діагностику **Check space** / **Not ready** у Console, а також оновив зафіксовані версії робочого простору до pnpm `12.31.0`, Xec `^0.13.11` та Kysera `0.10.8`.

## Що вийшло у версії 0.4.43 {#release-0-4-43}

| Напрям | Що перевірити |
| --- | --- |
| Посилення перевірок справності Docker JSON-RPC та облікових даних для зондів | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) додає опційні параметри `boundedProbe`, `requireResult`, `probeNetrcFile` та `probeNetrcAuth` (`'basic' \| 'digest'`), які працюють у парі з [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) повертає `startedAt` і `healthCheck` (`{ completedAt, exitCode }`), відфільтровані за поточним екземпляром контейнера. |
| Обмеження часу контрольних етапів релізу, паралелізація зберігання SDK та відстеження базових станів реєстру | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) встановлює часові обмеження для кожного контрольного етапу (`1..1440` хв, типово `120` хв), прив'язані до Git і повторно перевірювані перед кожним етапом. Зберігання SDK копіює та хешує паралельно з виведенням прогресу кожні 2 секунди, [`sdk status --stack`](../omnitron/cli.md#development-sdk) перевіряє ланцюжки прийнятих оновлень `local-sync` (`registrySdk`), а [передачі керування бекендом](../omnitron/backend-handoff.md#replace-the-backend) перевіряють артефакти як кандидата, так і відкату разом із контрольними точками `prepareBinding` у guardian. |
| Компонування MCP-інструментів Lumen і скасування застарілого підсвічування/сканувань | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) приєднує інструменти та ресурси Lumen до належного застосунку `McpServer` із лімітами у 128 елементів на інструмент та атомарним відкатом у разі конфліктів. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) приймає `{ signal }`, `CodeBlock` перериває застаріле підсвічування та згортає нестилізовані хвости, `DocumentCode` оновлюється інкрементально, а [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) перериває скасовані SQL-сканування на межах сторінок. |
| Посилення гарантій кешу, справності, бази даних, планувальника та подій у Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) об'єднує паралельні кешовані перевірки в межах покоління та ізолює покинуті зонди драйверів БД/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) ізолює вкладені та сторонні транзакції й обмежує повторні спроби фіналізації в PostgreSQL лише прямими кодами `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) додає `context.preventRetry()`, `observerTimeout` та `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) додає `getL2TagStats()`, запис при переповненні лише в L1 за межі 50 000 пар тегів, `IL2CacheAdapter.expiresAt`, серіалізований зворотний запис з абсолютними дедлайнами та захист декораторів. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) робить знімок слухачів із підтвердженням після перехоплювачів `before` та перевіряє відповідність версій `@omnitron-dev/eventemitter`. |
| Ізоляція чутливих браузерних читань та посилення транспортів Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (і `useNetronSensitiveQuery` у `@omnitron-dev/prism/netron`) синхронно очищує приватні дані при `pagehide`, приховуванні вкладки або опційній втраті фокуса вікна та виключається з SSR-дегідратації. Типовий [`RetryManager`](../frontend/netron/errors.md#retry-classification) тепер вимагає `idempotent: true` для HTTP `429`, повторна спроба HTTP-автентифікації вимагає `preRpc401` або `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) забезпечують дотримання мінімальних затримок `Retry-After`, а [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) ліниво завантажують лише налаштований транспорт. |
| Зменшення бандлів маршрутів Prism та покращення доступності | Prism додає дев'ять цільових підшляхів, зокрема [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) із фіксованим LTR, серверно-нейтральні [`/update-monitor`](../frontend/prism/components.md#update-notices) і [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) та [`/components/emoji`](../frontend/prism/components.md#content); додає [`ComparisonScale`](../frontend/prism/components.md#table) і [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); а також ліниво завантажує MapLibre, PMTiles і поля `DateRangePicker` за запитом. |

## Що вийшло у версії 0.4.42 {#release-0-4-42}

- Lumen застосовує відрендерені на сервері стилі до того, як спільні компоненти ініціалізують свої кеші. Інтерактивні приклади все так само завантажуються за запитом.
- Netron React і Prism можуть спільно використовувати паралельні читання в межах явної області доступу. Titan звітує про лічильники допуску та відстежує вікна повторних спроб.
- Адміністратори можуть скидати метрики та операційні журнали окремо в CLI або Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Переглядайте локальні зміни шлюзу після холодного запуску без запуску застосунків. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Що вийшло у версії 0.4.41 {#release-0-4-41}

| Завдання | Що перевірити |
| --- | --- |
| Репетиція адитивної міграції PostgreSQL із незалежним власником даних | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) та `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) перевіряють чинний реліз, реліз-кандидат і сумісний реліз повернення відносно виділеного власника даних PostgreSQL (`OmnitronPreservedDataOwner`) з ізоляцією записувача, перевірками місячних партицій і надійними квитанціями відновлення. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) готує повернення обробника з тією самою версією SDK, а `reviewRegistryCliRelease` перевіряє історичні програми міграції з реєстру. |
| Виконання онлайн-операцій PostgreSQL між зафіксованими міграціями | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) додає зворотні виклики `afterMigration` та `afterMigrationPrefix`, які спільно використовують одне сесійне консультативне блокування, позичений `MigrationSqlClient`, позичений Kysely `db` та `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` застосовує включний префікс. |
| Спільна робота над живими документами та структурованими процесами рецензування | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) розширює `LumenService` до 38 RPC-методів у межах 14 міграцій (`lumen_001`–`lumen_014`): редагування діапазонів із поновлюваними курсорами, історія ревізій і відновлення, прив'язані обговорення та згадки, пропозиції, умовні маршрути/етапи/кворуми/нагадування/ескалації/перебалансування рецензування, потоки огляду й аналітики рецензування, підтвердження прочитання в особистих вхідних і синхронізація виділень між кількома екземплярами через Redis (`createRedisLiveEditBus`). [Робочі простори досліджень Prism](../frontend/prism/research.md) додають `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, візуальні рівняння й таблиці TipTap та `useKnowledgeNavigation`. |
| Відображення виділень DOM на джерело Markdown та відстеження альтернативних математичних доведень | `@omnitron-dev/lumen-ast` додає `projectTextRange` для точної UTF-16 проєкції з вихідного коду в текст ([Створення контенту](../lumen/authoring.md#programmatic-ast-and-ui)), а `@omnitron-dev/lumen` додає математичні публікації `CorpusGraph` і перерахунок підтримки кількох доведень ([Огляд Lumen](../lumen/overview.md#mathematical-publications)). |
| Очищення застарілого кешу при відкликанні доступу | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) очищує як звичайні, так і нескінченні записи запитів та `keepPreviousData` при остаточних відповідях 401/403 і скасовує очікувані читання при `setError`; `@omnitron-dev/netron-browser/middleware` (та `@omnitron-dev/prism/netron`) експортують `errorStatus` поряд з `isAuthError`. |
| Сортування сповіщень, потоків, контейнерів, трасувань і дашбордів у [Console](../omnitron/console.md) | Уніфікована скринька сповіщень про тривоги та потоки (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` і `ReviewDialog` у Prism), оптимістичні перевірки ревізій для правил сповіщень (`expectedRevision`), прив'язка `expectedContainerId` для дій із контейнерами, перехід від журналів до трасувань, пошук проєктів і конвеєрів, завершення терміну дії застарілої готовності та редагування дашбордів із клавіатури. |

## Що вийшло у версії 0.4.40 {#release-0-4-40}

| Завдання | Що перевірити |
| --- | --- |
| Перегляд резервних копій та області робочого простору в [Console](../omnitron/console.md#backups) | Бічна панель і палітра команд групують завдання контролера та проєкту в п'ять розділів. Нова сторінка **Резервні копії** (`/backups`) показує покриття, записи архівів із пошуком і квитанції операцій. Редагування SSH-призначення вузла очищує попередні облікові дані та вимагає явного вибору. |
| Перезавантаження локального Lua-модуля шлюзу | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) перевіряє одну зміну `lua/*.lua` між двома комітами Git відносно змонтованих живих файлів і верифікує замінені робочі процеси OpenResty зі збереженням контейнера. |
| Відновлення після відхиленого прямого завантаження на шлюз | Отримувач записує вхідні архіви від імені зареєстрованого сервісного облікового запису (`0600`) та перевіряє ідентичність файлу перед публікацією. [Проміжна підготовка шлюзу](../omnitron/releases.md#prepare-gateway) підтримує перевірену одноразову повторну спробу лише для статики після відмови. |
| Відновлення перерваної передачі керування бекендом | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) перевіряє перервану активацію в режимі лише для читання. Керовані користувацькі інсталяції macOS перевіряють вивантажений нагляд і підтримують [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) після завершення роботи відновленого джерела. |
| Обмеження часу коректного завершення роботи в [Titan](../titan/application/shutdown.md#appstop-options) | Прямий виклик `app.stop({ timeout })` використовує єдиний монотонний дедлайн для дренування, хуків, завдань завершення роботи, вивільнення ресурсів, зупинки Netron та обробників очищення. |
| Передбачуваний фокус і прокрутка в UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) закриває свою шухляду та знімає захоплення фокуса й блокування прокрутки, коли перемикається на десктопний режим. [Граф знань](../frontend/prism/components.md#knowledgegraph) іменує розгорнуте діалогове вікно за своїм заголовком і повертає фокус на кнопку розгортання. [Вкладки Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) зберігають сфокусовані панелі активними під час гідратації та відкладають згортання панелі під час натискання вказівником. |

## Що вийшло у версії 0.4.39 {#release-0-4-39}

| Завдання | Що перевірити |
| --- | --- |
| Фіксація [пакета подій Titan](../titan/modules/events.mdx#transactions) | Фіксація тепер очікує на кожне підтвердження та зупиняється в разі збою. Використовуйте кожен пакет одноразово й узгоджуйте попередні ефекти. |
| Збереження відкритої незбереженої роботи | [Сповіщення про оновлення Prism](../frontend/prism/components.md#update-notices) відокремлюють нову збірку від невдалого завантаження ресурсу. [Console](../omnitron/console.md#publishing-console-updates) пропонує перезавантаження зі збереженням редакторів. |
| Діагностика перезапуску | Використовуйте [покоління запуску](../omnitron/console.md#which-launch) під час читання готовності. Історія журналів може охоплювати кілька перезапусків. Відмова в доступі очищує відповідні знімки стану. |
| Прискорення першого відтворення | [Макети Lumen](../lumen/this-site.md#client-asset-url) можуть попередньо завантажувати шрифт із цифровим відбитком та спільно використовувати ідентичні CSS URL. Prism позиціонує активну сторінку на бічній панелі до активації. |
| Перегляд новішої гілки | [Закріпіть обидві ревізії вихідного коду](../omnitron/releases.md#published-source) для одного оновлення. Зареєстрована робоча копія залишається на місці. |
| Перевірка попередніх свідчень інфраструктури | [Перевірки монтування](../omnitron/backend-handoff.md#historical-mounts) можуть валідувати повну історичну квитанцію за допомогою того самого спостереження Docker. Нативна доставка обмежує час як валідації архіву, так і розпакування. |

## Що увійшло до 0.4.38 {#release-0-4-38}

| Завдання | Зміна |
| --- | --- |
| Встановлення пакетів | Робочі станції та CI можуть [завантажувати пакети без входу](../getting-started/package-registry.md). Для публікації все ще потрібен керований видавець. |
| Підтвердження локальної доставки подій | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) дає змогу відправнику дочекатися безпосередніх слухачів, перш ніж позначити елемент outbox як доставлений. Споживачі все одно мають обробляти дублікати. |
| Оновлення шлюзу | Перевірена [зміна шлюзу](../omnitron/releases.md#prepare-gateway) може підготувати один наявний модуль OpenResty Lua на сумісних хостах. Перевірка охоплює запущені воркери, обидва дерева та реліз повернення. |
| Оцінка невдалого запуску | Збережений шлях розгортання перевіряє свіжі результати HTTP-перевірок. Повторне виявлення тієї самої кешованої помилки не може санкціонувати відкочування. |
| Відновлення публікації | Якщо відсутній лише реліз GitHub, [перевірте початковий робочий простір релізу](./contributing.md#browser-approval-for-a-package-batch), перш ніж виправляти його. |

## Нещодавні зміни за завданнями {#recent-changes}

- **0.4.37** зробив збереження інфраструктури поведінкою за замовчуванням для оновлень стеків Xec. Наявні прямі шлюзи можуть підготувати нові статичні ресурси перед перемиканням. Спочатку перевірте [допуск релізу](../omnitron/releases.md).
- **0.4.35–0.4.36** додали перевірений перехід SDK реєстру та підготовку знімка для відкочування, поки застосунки продовжують працювати.
- **0.4.32** додав копіювання вихідного коду в Lumen з клавіатурною доступністю. Netron React додав видалення запитів та очищення кешу для змонтованих представлень.

## Що увійшло до 0.4.17 {#release-0-4-17}

| Область | Що змінюється для вас |
| --- | --- |
| Відновлення доступу | Власник інсталяції може зареєструвати passkey і зберігати одноразові коди офлайн. Після цього пов’язаний застосунок може замінити пароль власника та відкликати попередні сесії. [Відновлення власника](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK проєкту | Реліз може вимагати архівів SDK, закомічених разом із застосунком. Після локальної розробки відновіть цей дистрибутив за допомогою `omnitron sdk vendored` і перевірте встановлені файли командою `omnitron sdk status`. [Вибір SDK](../omnitron/releases.md) |
| Об’єктне сховище | Операції копіювання S3 зберігають ключі, що містять Unicode, пробіли та буквальні екрановані послідовності з відсотками. [Операції зі сховищем](../titan/modules/storage.md#operations) |

## Що увійшло до 0.4.16 {#release-0-4-16}

| Область | Що змінюється для вас |
| --- | --- |
| Віддалені розгортання | Коли з’єднання обривається, контролер може використати результат запуску приймального вузла та перевірені файли для повторної спроби. Частковий запуск повідомляє про застосунки, які вже працюють онлайн. [Відновлення розгортання](../omnitron/releases.md) |
| Документація | Lumen зберігає заголовки таблиць і вирівнювання стовпців у HTML, Markdown і PDF. Коментарі в коді залишаються розбірливими в обох темах. Навігаційний ланцюжок дотримується активної теми з першої відрендереної сторінки. [Lumen](../lumen/architecture.md) |
| Застосунки React | Prism зберігає стан дочірніх компонентів під час перебудови списку провайдерів. Netron ізолює типові сесії в пам’яті для кожного клієнта та дотримується явного сховища браузера у своєму клієнті React і провайдері автентифікації. [Netron для React](../frontend/netron/multi-backend.md) |
| Сповіщення | Закриття Rotif під час запуску звільняє видавців, що очікують. Багатопроцесні підписки зберігають повні шаблони каналів. [Сповіщення Titan](../titan/modules/notifications.mdx) |

## Що увійшло до 0.4.15 {#release-0-4-15}

| Якщо ви хочете… | Почніть тут |
| --- | --- |
| Працювати з кількома агентами в одному проєкті | Створіть кімнату, виберіть керівника та підключіть локальні адаптери. Учасники можуть ділитися нотатками та брати завдання. [Agent Studio](../omnitron/studio.md#team-room) |
| Автоматизувати операцію | Побудуйте потік, перегляньте зразок події та перевірте його наступну ревізію перед активацією. Інший зареєстрований контролер може отримати неактивну чернетку для власного перегляду. [Потоки подій](../omnitron/flows.md) |
| Дізнатися, чому вузол видав сповіщення про сховище | Перевірте спостереження RAID і NVMe вузла Linux, що звітує, у Console. [Стан сховища хоста](../omnitron/diagnostics.md#host-storage-health) |
| Створити сайт документації | Lumen передає керування між сторінками під час паралельного рендерингу та може обслуговувати опубліковане покоління без завантаження свого рендерера. [Рендеринг великого корпусу](../lumen/architecture.md#rendering-a-large-corpus) |

Реліз також охоплює оновлення контролера, збереження релізів, Netron React і Prism. Щоб переглянути повний список і попередні релізи, прочитайте [журнал змін репозиторію](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Зіставлення інсталяції з її вихідним кодом {#versioning-policy}

1. Перевірте встановлений пакет за допомогою `npm ls @omnitron-dev/titan` або підставте пакет, який використовує ваш застосунок.
2. Відкрийте відповідний тег Git. Його маніфести визначають підтримувані середовища виконання та діапазони однорангових залежностей.
3. Для змін, позначених як **main**, перевірте вказаний коміт, перш ніж покладатися на них. **Design proposal** позначає специфікацію з роботою, яку ще потрібно реалізувати.

### Як узгоджуються версії пакетів {#per-package-versioning}

Робочий процес релізу Xec переносить підготовлені нотатки **Unreleased** до версіонованого розділу під час підготовки релізу. Репозиторій використовує єдину версію релізу для опублікованого набору. Незалежні проєкти, як-от Xec і Kysera, мають власні історії релізів. [Процес релізу](./contributing.md#release-process)

### Сумісність до версії 1.0 {#pre-10-exception}

Мінорний реліз до 1.0 може змінювати публічні контракти. Під час оновлення сервісів, що розгортаються незалежно, перевіряйте клієнт і сервер разом.

## Планування оновлення {#upgrade-guides}

Прочитайте проміжні записи журналу змін, зафіксуйте граф залежностей і перевірте шляхи, які використовує ваш проєкт. Оновлення середовища виконання також потребує сумісної збірки застосунку та перевіреного шляху відновлення. [Сумісність](../reference/compatibility.md) · [Оновлення середовища виконання](../omnitron/cli.md#local-runtime-updates)

### Виявлення критичних змін {#breaking-change-communication}

Порівняйте два теговані журнали змін, публічні декларації та нотатки щодо міграції для шляхів, які використовує ваш застосунок. [Посібники з міграції](../titan/migrations/index.md) описують конкретні переходи та позначають запропоновані проєктні рішення.

### Перевірка підтримки {#support-windows}

Вимоги до середовища виконання наведено в розділі [Сумісність](../reference/compatibility.md). [Політика безпеки](./security.md#supported-versions) визначає підтримувані гілки релізів для повідомлень про вразливості.

## Стеження за релізами {#subscribe-to-releases}

### Дати публікації {#release-cadence}

Використовуйте тег Git, щоб визначити дату релізу. [Реєстр пакетів](../getting-started/package-registry.md) фіксує час імпорту для перенесених архівів. Порівнюючи релізи, перевіряйте точну версію пакета та його цілісність.

GitHub надає [архів релізів](https://github.com/omnitron-dev/omni/releases) і [стрічку Atom](https://github.com/omnitron-dev/omni/releases.atom). Щоб перевірити пакет незалежно, виконайте `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Пов’язані довідники {#see-also}

Знайдіть пакет за його роллю в [індексі пакетів](../reference/packages.md) або перегляньте публічний символ в [індексі API](../reference/api-index.mdx).
