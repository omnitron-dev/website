---
sidebar_position: 3
id: "uk/community/changelog"
slug: "/uk/docs/community/changelog"
title: "Примітки до випусків"
description: "Що увійшло до випусків Omnitron, де знайти відповідний вихідний код і як спланувати оновлення."
locale: "uk"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Примітки до випусків {#release-notes}

[Покажчик API](../reference/api-index.mdx) охоплює 35 пакетів у
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
На цій сторінці висвітлено зміни, що впливають на налаштування, код застосунків та експлуатацію.
Повний перелік змін для кожного випуску дивіться в [повному журналі змін](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Що увійшло до 0.4.45 {#where-to-find-release-notes}

| Напрямок | Що перевірити |
| --- | --- |
| Посилення допуску локального сховища, нативних перевірок стану та відновлення Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) та [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) обмежують конкурентне зростання диска й MinIO за допомогою постійних резервувань контролера; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) перевіряють змонтовані томи на вимогу; нативні перевірки Docker (`probe-unverified`) і стани **Check space** / **Not ready** у Console верифікують перевірки справності нових контейнерів; локальне відновлення після виходу Docker із кодом 255 та [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) відновлюють шлюзи робочої копії. |
| Політика місткості кластера, утримання розміщення у Fleet та оновлення робочих процесів Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) та [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) обчислюють бюджети реплік і призупиняють поетапні оновлення перед перетином резервної місткості. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) керують утриманнями розміщення для точних кінцевих точок (`OmnitronFleet`: 9 методів). У [Console](../omnitron/console.md) додано згортані групи панелі моніторингу **By project**, посилання `?tab=` для закладок у розділах Settings та Backups, спільний зчитувач історії метрик, **Replica capacity**, **Remove registration**, обмежене областю дії **Releases → Prune** з дайджестами перевірки, а також ізоляцію чернеток Studio для кожної розмови. |
| Уніфікація автоматичних розгортань, прямих оновлень Linux та повторної атестації SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) та `xec update host-auto` координують пряму холодну заміну систем Linux A→C (зокрема systemd 249 і відновлення `observe-prepare`/`observe` через `service system-preview` та `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) і `sdk status --explain` підтверджують запуски зі збереженням стану та редагування `staticCheckoutFiles` за квитанціями APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) перевіряє підготовлені локальні міграції випусків, а `--add-application` / `--return-expansion` забезпечують оборотні розширення для одного застосунку. |
| Посилення вимог до відмовостійкості, дедлайнів, потоків, метрик, сховища та PM у Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) тепер типово виконує одну спробу та вимагає `hints.idempotent: true` для кожного виклику для перемикання у разі збою; додано `setBackendDraining`, `hints.signal` і `getBackendCallFailure`. HTTP-транспорти забезпечують дотримання дедлайнів `min(requestTimeout, hints.timeout)` за допомогою `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) додає токени читання ES256 із прив'язкою до методів, [`PreparedWork`](../titan/application/shutdown.md) керує допуском `activation: 'after-ready'`, а [`checkResponseCompatibility`](../titan/validation/contracts.md) перевіряє порядок розгортання. [`titan-metrics`](../titan/modules/metrics.mdx) додає обмежене значення `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, бюджети міток до буферизації та посилені права доступу `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) виправляє поширення помилок `S3Adapter.exists()` та додає `AbortSignal` і `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) реалізує `heartbeat.maxMissed` і передачу непідтверджених запусків; [`titan-notifications`](../titan/modules/notifications.mdx) додає `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) закриває автономний Redis, що належить модулю, під час знищення. |
| Підтвердження підписок Netron, ревізій читання та посилення безпеки Prism/Lumen | [`netron-react`](../frontend/netron/react.md) додає `QueryRead` (`lastReadRevision`, `isReadConfirmed`), пасивних вимкнених спостерігачів `useQuery` без `queryFn` та підтверджений нативний WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) додає осушення іменованих бекендів, `HttpRefusalError`, позиційне фреймування `WebSocketPeer` та посилений вибір лідера між вкладками (передача через `pagehide`/`freeze`, сигнали пульсу, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) обмежує типові повторні спроби HTTP безпечними методами (`GET`/`HEAD`/`OPTIONS`) і відхиляє нечитабельні JSON-відповіді, повторно експортує `EmptyConfig`/`DashboardBlockLabels` із `/blocks`, додає `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, адаптивний `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` та `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) перевіряє якорі пошуку та виявляє відсутні переклади розділів (`resolveSearchSelection`). |

## Що увійшло до 0.4.44 {#release-0-4-44}

- **0.4.44** представив обмежені пакетні резервування локального сховища (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, повторні HTTP-спроби в Prism лише для безпечних методів, підтверджені нативні WebSocket-підписки та ревізії `QueryRead`. **0.4.45** завершив прямий шлях розгортання Linux A→C, підготовлені локальні міграції випусків (`infra migrate --release --ledger`), SDK-квитанції з UUID тома APFS у macOS, групування **By project** та діагностику **Check space** / **Not ready** у Console, а також оновив зафіксовані версії робочої області до pnpm `12.31.0`, Xec `^0.13.11` і Kysera `0.10.8`.

## Що увійшло до 0.4.43 {#release-0-4-43}

| Напрямок | Що перевірити |
| --- | --- |
| Посилення перевірок справності Docker JSON-RPC та облікових даних для перевірок | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) додає опційні `boundedProbe`, `requireResult`, `probeNetrcFile` та `probeNetrcAuth` (`'basic' \| 'digest'`) у поєднанні з [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) повертає `startedAt` і `healthCheck` (`{ completedAt, exitCode }`), відфільтровані до поточної інкарнації контейнера. |
| Обмеження контрольних точок випуску, паралельне збереження SDK та відстеження базових станів реєстру | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) встановлює дедлайни для кожної контрольної точки (`1..1440` хв, типово `120` хв), прив'язані до Git і повторно перевірювані перед кожною точкою. Збереження SDK виконує копіювання та гешування паралельно з виведенням прогресу кожні 2 секунди, [`sdk status --stack`](../omnitron/cli.md#development-sdk) перевіряє ланцюжки прийнятих оновлень `local-sync` (`registrySdk`), а [передачі бекенду](../omnitron/backend-handoff.md#replace-the-backend) перевіряють як артефакти кандидата, так і артефакти відкату разом із контрольними точками `prepareBinding` у guardian. |
| Композиція інструментів MCP у Lumen та скасування застарілого підсвічування й сканувань | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) приєднує інструменти та ресурси Lumen до належного застосунку `McpServer` з обмеженням у 128 елементів на інструмент та атомарним відкатом конфліктів. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) приймає `{ signal }`, `CodeBlock` перериває замінені операції підсвічування та згортає нестилізовані хвости, `DocumentCode` оновлюється інкрементально, а [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) перериває скасовані SQL-сканування на межах сторінок. |
| Посилення гарантій кешу, перевірок справності, баз даних, планувальника та подій у Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) об'єднує конкурентні кешовані перевірки в межах покоління та ізолює покинуті перевірки драйверів БД/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) ізолює вкладені/сторонні транзакції та обмежує повторні спроби фіналізації PostgreSQL прямими кодами `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) додає `context.preventRetry()`, `observerTimeout` і `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) додає `getL2TagStats()`, запис переповнення лише в L1 при 50 000 пар тегів, `IL2CacheAdapter.expiresAt`, серіалізований зворотний запис із абсолютними дедлайнами та ізоляцію декораторів. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) створює знімок підтверджених слухачів після перехоплювачів `before` та перевіряє відповідність версій `@omnitron-dev/eventemitter`. |
| Ізоляція чутливих зчитувань у браузері та посилення безпеки транспортів Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (та `useNetronSensitiveQuery` в `@omnitron-dev/prism/netron`) синхронно очищує приватні дані під час події `pagehide`, приховування вкладки або опційного втрачання фокуса вікном і не потрапляє до дегідратації SSR. Типовий [`RetryManager`](../frontend/netron/errors.md#retry-classification) тепер вимагає `idempotent: true` для HTTP `429`, повторна спроба HTTP-автентифікації вимагає `preRpc401` або `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) забезпечують мінімальні пороги `Retry-After`, а [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) ліниво завантажують лише налаштований транспорт. |
| Зменшення бандлів маршрутів Prism та покращення доступності | Prism додає дев'ять цільових підшляхів, зокрема фіксований LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), серверно-нейтральні [`/update-monitor`](../frontend/prism/components.md#update-notices) та [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) та [`/components/emoji`](../frontend/prism/components.md#content); додає [`ComparisonScale`](../frontend/prism/components.md#table) і [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); а також ліниво завантажує MapLibre, PMTiles та поля `DateRangePicker` на вимогу. |

## Що увійшло до 0.4.42 {#release-0-4-42}

- Lumen застосовує серверно відрендерені стилі до того, як спільні компоненти ініціалізують свої кеші. Інтерактивні приклади, як і раніше, завантажуються на вимогу.
- Netron React і Prism можуть спільно використовувати конкурентні зчитування в межах явної області доступу. Titan повідомляє лічильники допуску та відстежує вікна повторних спроб.
- Адміністратори можуть скидати метрики й операційні журнали окремо через CLI або Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Перегляд локальної зміни шлюзу після холодного запуску без запуску застосунків. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Що увійшло у версію 0.4.41 {#release-0-4-41}

| Завдання | Що перевірити |
| --- | --- |
| Репетиція адитивної міграції PostgreSQL із незалежним власником даних | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) і `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) перевіряють поточний реліз, реліз-кандидат і сумісний реліз повернення відносно окремого власника даних PostgreSQL (`OmnitronPreservedDataOwner`) із блокуванням записувачів (writer fencing), перевірками щомісячних партицій і надійними квитанціями відновлення. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) готує повернення обробників того самого SDK, а `reviewRegistryCliRelease` перевіряє історичні програми міграції реєстру. |
| Виконання онлайн-операцій PostgreSQL між зафіксованими міграціями | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) додає зворотні виклики `afterMigration` і `afterMigrationPrefix`, які спільно використовують одне сесійне консультативне блокування, позичений `MigrationSqlClient`, позичену базу даних Kysely `db` та `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` застосовує включний префікс. |
| Спільна робота над живими документами та структурованими процесами рецензування | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) розширює `LumenService` до 38 методів RPC у 14 міграціях (`lumen_001`–`lumen_014`): редагування діапазонів із відновлюваними курсорами, історія ревізій та відновлення, прив'язані обговорення та згадки, пропозиції, умовні маршрути/етапи/кворуми/нагадування/ескалації/перебалансування рецензування, потоки огляду й аналітики рецензування, сповіщення про прочитання в особистих вхідних та синхронізація виділення між кількома екземплярами через Redis (`createRedisLiveEditBus`). [Дослідницькі робочі простори Prism](../frontend/prism/research.md) додають `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, візуальні рівняння й таблиці TipTap та `useKnowledgeNavigation`. |
| Зіставлення виділень DOM із вихідним кодом Markdown та відстеження альтернативних математичних доведень | `@omnitron-dev/lumen-ast` додає `projectTextRange` для точної проєкції UTF-16 із вихідного коду в текст ([Створення контенту](../lumen/authoring.md#programmatic-ast-and-ui)), а `@omnitron-dev/lumen` додає математичні публікації `CorpusGraph` і перерахунок підтримки кількох доведень ([Огляд Lumen](../lumen/overview.md#mathematical-publications)). |
| Очищення застарілого кешу при відкликанні доступу | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) очищує як звичайні, так і нескінченні записи запитів та `keepPreviousData` при остаточних відповідях 401/403 і скасовує незавершені читання при виклику `setError`; `@omnitron-dev/netron-browser/middleware` (і `@omnitron-dev/prism/netron`) експортують `errorStatus` поряд із `isAuthError`. |
| Сортування сповіщень, потоків, контейнерів, трасувань і дашбордів у [Console](../omnitron/console.md) | Єдина скринька сповіщень про тривоги та потоки (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` і `ReviewDialog` у Prism), оптимістичні перевірки ревізій для правил сповіщень (`expectedRevision`), прив'язка `expectedContainerId` для дій із контейнерами, перехід від журналів до трасувань, пошук за проєктами та пайплайнами, закінчення терміну дії застарілої готовності та редагування дашбордів із клавіатури. |

## Що увійшло у версію 0.4.40 {#release-0-4-40}

| Завдання | Що перевірити |
| --- | --- |
| Перегляд резервних копій і області робочого простору в [Console](../omnitron/console.md#backups) | Бічна панель і палітра команд групують завдання контролера та проєкту в п'ять розділів. Нова сторінка **Backups** (`/backups`) відображає охоплення, записи архівів із можливістю пошуку та квитанції операцій. Редагування SSH-призначення вузла очищує попередні облікові дані й вимагає явного вибору. |
| Перезавантаження локального модуля Lua шлюзу | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) перевіряє одну зміну `lua/*.lua` між двома комітами Git відносно змонтованих у реальному часі файлів і верифікує замінені робочі процеси OpenResty зі збереженням контейнера. |
| Відновлення після відхиленого прямого завантаження шлюзу | Отримувач записує вхідні архіви від імені зареєстрованого сервісного облікового запису (`0600`) та перевіряє ідентичність файлу перед публікацією. [Підготовка шлюзу](../omnitron/releases.md#prepare-gateway) підтримує перевірену одноразову повторну спробу лише для статичних ресурсів після відмови. |
| Відновлення перерваної передачі керування бекендом | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) перевіряє перервану активацію в режимі лише для читання. Керовані користувацькі інсталяції macOS перевіряють вивантажений нагляд (supervision) і підтримують [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) після завершення відновленого джерела. |
| Обмеження коректного завершення роботи в [Titan](../titan/application/shutdown.md#appstop-options) | Прямий виклик `app.stop({ timeout })` використовує один спільний монотонний дедлайн для зливу (drain), хуків, завдань завершення роботи, звільнення ресурсів, зупинки Netron і обробників очищення. |
| Передбачувана поведінка фокуса та прокручування в UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) закриває висувну панель і звільняє захоплення фокуса та блокування прокручування при переході до десктопного режиму. [Граф знань](../frontend/prism/components.md#knowledgegraph) задає мітку розгорнутого діалогового вікна на основі його заголовка й повертає фокус на кнопку розгортання. [Вкладки Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) зберігають сфокусовані панелі активними під час гідратації та відкладають згортання панелей під час натискання вказівником. |

## Що увійшло у версію 0.4.39 {#release-0-4-39}

| Завдання | Що перевірити |
| --- | --- |
| Фіксація [пакета подій Titan](../titan/modules/events.mdx#transactions) | Фіксація тепер очікує на кожне підтвердження та зупиняється в разі збою. Використовуйте кожен пакет лише один раз і узгоджуйте попередні ефекти. |
| Збереження незбереженої роботи відкритою | [Сповіщення про оновлення Prism](../frontend/prism/components.md#update-notices) розрізняють нову збірку та невдале завантаження ресурсу. [Console](../omnitron/console.md#publishing-console-updates) пропонує перезавантаження, зберігаючи відкриті редактори. |
| Діагностика перезапуску | Використовуйте [покоління запуску](../omnitron/console.md#which-launch) під час зчитування готовності. Історія журналів може охоплювати кілька перезапусків. Відмова в доступі очищує відповідні знімки стану. |
| Покращення першого відмалювання (first paint) | [Макети Lumen](../lumen/this-site.md#client-asset-url) можуть попередньо завантажувати шрифт із відбитком (fingerprinted) і спільно використовувати однакові CSS URL. Prism позиціонує активну сторінку на бічній панелі перед активацією. |
| Перевірка новішої гілки | [Закріпіть обидві ревізії вихідного коду](../omnitron/releases.md#published-source) для одного оновлення. Зареєстрована робоча копія залишається на місці. |
| Перевірка попередніх свідчень інфраструктури | [Перевірки монтувань](../omnitron/backend-handoff.md#historical-mounts) можуть верифікувати повну історичну квитанцію за допомогою того самого спостереження Docker. Нативна доставка обмежує за бюджетом часу як перевірку архіву, так і його розпакування. |

## Що увійшло у версію 0.4.38 {#release-0-4-38}

| Завдання | Зміна |
| --- | --- |
| Встановлення пакетів | Робочі станції та CI можуть [завантажувати пакети без входу в обліковий запис](../getting-started/package-registry.md). Для публікації все ще потрібен керований видавець. |
| Підтвердження локальної доставки подій | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) дозволяє відправнику дочекатися безпосередніх слухачів, перш ніж позначити елемент вихідної черги (outbox) як доставлений. Споживачі все одно мають обробляти дублікати. |
| Оновлення шлюзу | Перевірена [зміна шлюзу](../omnitron/releases.md#prepare-gateway) може підготувати один наявний модуль Lua OpenResty на сумісних хостах. Перевірка охоплює запущені робочі процеси, обидва дерева файлів та реліз повернення. |
| Оцінювання невдалого запуску | Збережений шлях розгортання перевіряє свіжі результати HTTP-проб. Повторне спостереження одного й того самого кешованого збою кілька разів не дає підстав для відкату. |
| Відновлення публікації | Якщо відсутній лише реліз GitHub, [перевірте початковий робочий простір релізу](./contributing.md#browser-approval-for-a-package-batch), перш ніж виправляти його. |

## Нещодавні зміни за завданнями {#recent-changes}

- **0.4.37** зробила збереження інфраструктури стандартною поведінкою для оновлень стеків Xec. Наявні прямі шлюзи можуть заздалегідь підготувати нові статичні ресурси перед перемиканням. Спочатку перевірте [допуск релізу](../omnitron/releases.md).
- **0.4.35–0.4.36** додали перевірений перехід реєстру SDK і підготовку знімка для відкату під час безперервної роботи застосунків.
- **0.4.32** додала доступне з клавіатури копіювання вихідного коду в Lumen. У Netron React додано видалення запитів і очищення кешу для змонтованих представлень.

## Що увійшло у версію 0.4.17 {#release-0-4-17}

| Сфера | Що змінюється для вас |
| --- | --- |
| Відновлення доступу | Власник інсталяції може зареєструвати ключ доступу (passkey) і зберігати одноразові коди офлайн. Після цього пов'язаний застосунок може замінити пароль власника та відкликати попередні сесії. [Відновлення доступу власника](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK проєкту | Реліз може вимагати архіви SDK, зафіксовані разом із застосунком. Після локальної розробки відновіть цей дистрибутив командою `omnitron sdk vendored` та перевірте встановлені файли командою `omnitron sdk status`. [Вибір SDK](../omnitron/releases.md) |
| Об'єктне сховище | Копіювання в S3 зберігає ключі, що містять символи Unicode, пробіли та буквальні екранування зі знаком відсотка. [Операції зі сховищем](../titan/modules/storage.md#operations) |

## Що увійшло у версію 0.4.16 {#release-0-4-16}

| Сфера | Що змінюється для вас |
| --- | --- |
| Віддалені розгортання | У разі обриву з'єднання контролер може використати результат запуску приймального вузла та перевірені файли для повторної спроби. Частковий запуск повідомляє про застосунки, які вже працюють онлайн. [Відновлення розгортання](../omnitron/releases.md) |
| Документація | Lumen зберігає заголовки таблиць і вирівнювання стовпців в HTML, Markdown і PDF. Коментарі в коді залишаються чіткими в обох темах. Навігаційний ланцюжок (breadcrumbs) відповідає активній темі з першої відрендереної сторінки. [Lumen](../lumen/architecture.md) |
| React-застосунки | Prism зберігає стан дочірніх компонентів при перебудові списку провайдерів. Netron ізолює стандартні сесії в пам'яті для кожного клієнта та враховує явно задане сховище браузера у своєму React-клієнті й провайдері автентифікації. [Netron для React](../frontend/netron/multi-backend.md) |
| Сповіщення | Закриття Rotif під час запуску звільняє видавців, які очікують. Багатопроцесні підписки зберігають повні шаблони каналів. [Сповіщення Titan](../titan/modules/notifications.mdx) |

## Що увійшло у версію 0.4.15 {#release-0-4-15}

| Якщо ви хочете… | Почніть тут |
| --- | --- |
| Працювати з кількома агентами в одному проєкті | Створіть кімнату, оберіть головного агента та під'єднайте локальні адаптери. Учасники можуть обмінюватися нотатками та брати завдання. [Agent Studio](../omnitron/studio.md#team-room) |
| Автоматизувати операцію | Намалюйте потік, перегляньте приклад події та перевірте наступну ревізію перед активацією. Інший зареєстрований контролер може отримати неактивну чернетку для власної перевірки. [Потоки подій](../omnitron/flows.md) |
| Дізнатися, чому вузол викликав сповіщення про сховище | Перегляньте показники RAID та NVMe відповідного вузла Linux у Console. [Стан сховища хоста](../omnitron/diagnostics.md#host-storage-health) |
| Створити сайт документації | Lumen передає керування між сторінками під час паралельного рендерингу й може обслуговувати опубліковане покоління без завантаження свого рендерера. [Рендеринг великого корпусу](../lumen/architecture.md#rendering-a-large-corpus) |

Цей реліз також охоплює оновлення контролера, зберігання релізів, Netron React і Prism. Повний перелік і попередні релізи дивіться в [журналі змін репозиторію](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Зіставлення інсталяції з вихідним кодом {#versioning-policy}

1. Перевірте встановлений пакет за допомогою `npm ls @omnitron-dev/titan` або підставте пакет, який використовує ваш застосунок.
2. Відкрийте відповідний тег Git. Його маніфести визначають підтримувані середовища виконання та діапазони peer-залежностей.
3. Для змін, позначених як **main**, перевірте вказаний коміт, перш ніж покладатися на них. Позначка **Design proposal** визначає специфікацію, робота над реалізацією якої ще триває.

### Як узгоджуються версії пакетів {#per-package-versioning}

Робочий процес випуску Xec переносить підготовлені нотатки з розділу **Unreleased** до версіонованого розділу під час підготовки релізу. Репозиторій використовує єдину версію релізу для всього опублікованого набору. Незалежні проєкти, як-от Xec і Kysera, мають власні історії релізів. [Процес випуску релізів](./contributing.md#release-process)

### Сумісність до версії 1.0 {#pre-10-exception}

Мінорний реліз до версії 1.0 може змінювати публічні контракти. Перевіряйте клієнт і сервер разом під час оновлення незалежно розгорнутих сервісів.

## Планування оновлення {#upgrade-guides}

Ознайомтеся з проміжними записами журналу змін, зафіксуйте граф залежностей і протестуйте сценарії, які використовує ваш проєкт. Оновлення середовища виконання також потребує сумісної збірки застосунку та перевіреного плану відновлення. [Сумісність](../reference/compatibility.md) · [Оновлення середовища виконання](../omnitron/cli.md#local-runtime-updates)

### Виявлення несумісних змін {#breaking-change-communication}

Порівняйте два теговані журнали змін, публічні декларації та примітки щодо міграції для шляхів, які використовує ваш застосунок. [Посібники з міграції](../titan/migrations/index.md) описують конкретні переходи та позначають запропоновані архітектурні рішення.

### Перевірка підтримки {#support-windows}

Щодо вимог до середовища виконання зверніться до розділу [Сумісність](../reference/compatibility.md). [Політика безпеки](./security.md#supported-versions) визначає підтримувані гілки релізів для повідомлень про вразливості.

## Відстеження релізів {#subscribe-to-releases}

### Дати публікації {#release-cadence}

Використовуйте тег Git, щоб визначити дату релізу. [Реєстр пакетів](../getting-started/package-registry.md) фіксує час імпорту для мігрованих архівів. Під час порівняння релізів перевіряйте точну версію пакета та його цілісність.

GitHub надає [архів релізів](https://github.com/omnitron-dev/omni/releases) та [стрічку Atom](https://github.com/omnitron-dev/omni/releases.atom). Щоб перевірити пакет незалежно, виконайте `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Пов'язані довідкові матеріали {#see-also}

Знайдіть пакет за його роллю в [покажчику пакетів](../reference/packages.md) або перегляньте публічний символ у [покажчику API](../reference/api-index.mdx).
