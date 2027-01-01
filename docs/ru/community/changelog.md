---
sidebar_position: 3
id: "ru/community/changelog"
slug: "/ru/docs/community/changelog"
title: "Примечания к релизам"
description: "Что вошло в выпуски Omnitron, где найти соответствующий исходный код и как спланировать обновление."
locale: "ru"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Примечания к релизам {#release-notes}

[Индекс API](../reference/api-index.mdx) охватывает 35 пакетов в составе
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
На этой странице выделены изменения, влияющие на настройку, код приложений и эксплуатацию.
Полный список изменений для каждого выпуска смотрите в [полном журнале изменений](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Что вошло в 0.4.45 {#where-to-find-release-notes}

| Область | Что проверить |
| --- | --- |
| Усиление контроля локального хранилища, нативные проверки и восстановление Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) и [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) ограничивают параллельный рост диска и MinIO с помощью постоянных резервирований контроллера; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) проверяют смонтированные тома по запросу; нативные проверки Docker (`probe-unverified`) и экраны Console **Check space** / **Not ready** подтверждают проверки работоспособности новых контейнеров; локальное восстановление Docker после кода выхода 255 и [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) восстанавливают шлюзы чекаутов. |
| Политика ёмкости кластера, блокировки размещения Fleet и улучшения рабочих процессов Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) и [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) рассчитывают бюджеты реплик и приостанавливают последовательные обновления до выхода за пределы резервной ёмкости. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) управляют блокировками размещения на точных конечных точках (`OmnitronFleet`: 9 методов). В [Console](../omnitron/console.md) добавлены сворачиваемые группы дашборда **By project**, ссылки с `?tab=` для закладок в Settings и Backups, общий считыватель истории метрик, **Replica capacity**, **Remove registration**, область видимости **Releases → Prune** с дайджестами проверки и изоляция черновиков Studio по диалогам. |
| Унификация автоматических развёртываний, прямые обновления Linux и переаттестация SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) и `xec update host-auto` координируют прямые холодные замены систем Linux A→C (включая systemd 249 и восстановление `observe-prepare`/`observe` через `service system-preview` и `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) и `sdk status --explain` подтверждают запуски в режиме preserve и правки `staticCheckoutFiles` по квитанциям APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) проверяет подготовленные миграции локальных релизов, а `--add-application` / `--return-expansion` обеспечивают обратимые расширения для одного приложения. |
| Усиление отказоустойчивости, дедлайнов, потоков, метрик, хранилища и PM в Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) теперь по умолчанию выполняет одну попытку и требует `hints.idempotent: true` для каждого вызова при переключении на резерв; добавлены `setBackendDraining`, `hints.signal` и `getBackendCallFailure`. HTTP-транспорты применяют дедлайны `min(requestTimeout, hints.timeout)` с `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) добавляет токены чтения ES256 с областью действия на уровне метода, [`PreparedWork`](../titan/application/shutdown.md) контролирует `activation: 'after-ready'`, а [`checkResponseCompatibility`](../titan/validation/contracts.md) проверяет порядок выкатки. [`titan-metrics`](../titan/modules/metrics.mdx) добавляет ограничение `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, предварительные бюджеты меток перед буферизацией и усиленные права `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) исправляет передачу ошибок `S3Adapter.exists()` и добавляет `AbortSignal` и `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) реализует `heartbeat.maxMissed` и передачу неподтверждённого запуска процесса; [`titan-notifications`](../titan/modules/notifications.mdx) добавляет `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) закрывает принадлежащий модулю автономный Redis при уничтожении. |
| Подтверждение подписок Netron, ревизии чтения и усиление Prism/Lumen | [`netron-react`](../frontend/netron/react.md) добавляет `QueryRead` (`lastReadRevision`, `isReadConfirmed`), пассивные отключённые наблюдатели `useQuery` без `queryFn` и подтверждённый нативный WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) добавляет перевод именованного бэкенда в режим дренирования, `HttpRefusalError`, позиционное кадрирование `WebSocketPeer` и усиленный выбор лидера среди вкладок (передача при `pagehide`/`freeze`, пульсы heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) ограничивает повторные HTTP-запросы по умолчанию только безопасными методами (`GET`/`HEAD`/`OPTIONS`) и отклоняет нечитаемые ответы JSON, повторно экспортирует `EmptyConfig`/`DashboardBlockLabels` из `/blocks`, добавляет `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, адаптивный `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` и `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) проверяет якоря поиска и отображает отсутствующие переводы глав (`resolveSearchSelection`). |

## Что вошло в 0.4.44 {#release-0-4-44}

- В **0.4.44** появились ограниченные пакетные резервирования локального хранилища (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, повторные HTTP-запросы Prism только для безопасных методов, подтверждённые нативные подписки WebSocket и ревизии `QueryRead`. В **0.4.45** завершён прямой путь развёртывания Linux A→C, подготовленные локальные миграции релизов (`infra migrate --release --ledger`), квитанции SDK с UUID тома APFS в macOS, группировка **By project** и диагностика **Check space** / **Not ready** в Console, а также обновлены версии в рабочем пространстве до pnpm `12.31.0`, Xec `^0.13.11` и Kysera `0.10.8`.

## Что вошло в 0.4.43 {#release-0-4-43}

| Область | Что проверить |
| --- | --- |
| Усиление JSON-RPC-проверок работоспособности Docker и учётных данных проверок | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) добавляет опциональные параметры `boundedProbe`, `requireResult`, `probeNetrcFile` и `probeNetrcAuth` (`'basic' \| 'digest'`) в паре с [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) возвращает `startedAt` и `healthCheck` (`{ completedAt, exitCode }`), отфильтрованные по текущему экземпляру контейнера. |
| Ограничение этапов выпуска, распараллеливание хранения SDK и трассировка базовых линий реестра | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) задаёт дедлайны для каждого этапа (`1..1440` мин, по умолчанию `120` мин), привязанные к Git и перепроверяемые перед каждым этапом. Хранение SDK копирует и хеширует параллельно с выводом прогресса каждые 2 секунды, [`sdk status --stack`](../omnitron/cli.md#development-sdk) проверяет цепочки принятых обновлений `local-sync` (`registrySdk`), а [передачи управления бэкенду](../omnitron/backend-handoff.md#replace-the-backend) проверяют как артефакт-кандидат, так и артефакт отката плюс контрольные точки guardian `prepareBinding`. |
| Композиция инструментов MCP в Lumen и отмена устаревшей подсветки/сканирования | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) подключает инструменты и ресурсы Lumen к `McpServer`, принадлежащему приложению, с ограничением в 128 элементов на инструмент и атомарным откатом конфликтов. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) принимает `{ signal }`, `CodeBlock` прерывает устаревшую подсветку и сворачивает нестилизованные хвосты, `DocumentCode` обновляется инкрементально, а [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) прерывает отменённые SQL-сканирования на границах страниц. |
| Усиление гарантий кэша, проверок работоспособности, БД, планировщика и событий в Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) объединяет параллельные кэшированные проверки в пределах поколения и изолирует зависшие проверки драйверов БД/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) изолирует вложенные/сторонние транзакции и ограничивает повторные попытки финализации PostgreSQL только прямыми кодами `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) добавляет `context.preventRetry()`, `observerTimeout` и `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) добавляет `getL2TagStats()`, запись переполнения только в L1 при 50 000 пар тегов, `IL2CacheAdapter.expiresAt`, сериализованную обратную запись с абсолютными дедлайнами и изоляцию декораторов. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) снимает срез подтверждённых слушателей после перехватчиков `before` и проверяет совпадение версий `@omnitron-dev/eventemitter`. |
| Изоляция конфиденциальных чтений в браузере и усиление транспортов Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (и `useNetronSensitiveQuery` в `@omnitron-dev/prism/netron`) синхронно очищает приватные данные при `pagehide`, скрытии вкладки или опциональной потере фокуса окна и не попадает в дегидратацию SSR. Стандартный [`RetryManager`](../frontend/netron/errors.md#retry-classification) теперь требует `idempotent: true` для HTTP `429`, повторная попытка HTTP-аутентификации требует `preRpc401` или `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) применяют минимальные задержки `Retry-After`, а [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) лениво загружают только настроенный транспорт. |
| Оптимизация бандлов маршрутов Prism и повышение доступности | Prism добавляет девять целевых подпутей, включая [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) с фиксированным LTR, серверно-нейтральные [`/update-monitor`](../frontend/prism/components.md#update-notices) и [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) и [`/components/emoji`](../frontend/prism/components.md#content); добавляет [`ComparisonScale`](../frontend/prism/components.md#table) и [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); а также лениво загружает MapLibre, PMTiles и поля `DateRangePicker` по требованию. |

## Что вошло в 0.4.42 {#release-0-4-42}

- Lumen применяет стили серверного рендеринга до того, как общие компоненты инициализируют свои кэши. Интерактивные примеры по-прежнему загружаются по требованию.
- Netron React и Prism могут совместно использовать параллельные чтения в рамках явной области доступа. Titan сообщает счётчики допуска и отслеживает окна повторных попыток.
- Администраторы могут сбрасывать метрики и операционные журналы по отдельности через CLI или Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Проверяйте локальные изменения шлюза после холодного старта без запуска приложений. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Что вышло в 0.4.41 {#release-0-4-41}

| Задача | Что проверить |
| --- | --- |
| Отрепетировать аддитивную миграцию PostgreSQL с независимым владельцем данных | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) и `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) проверяют действующий, кандидатный и совместимый возвратный релизы с выделенным владельцем данных PostgreSQL (`OmnitronPreservedDataOwner`), блокировкой записи (writer fencing), проверками ежемесячных партиций и надёжными квитанциями восстановления. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) подготавливает возврат обработчика с тем же SDK, а `reviewRegistryCliRelease` проверяет исторические программы миграции из реестра. |
| Выполнять онлайн-операции PostgreSQL между зафиксированными миграциями | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) добавляет колбэки `afterMigration` и `afterMigrationPrefix`, разделяющие одну сессионную рекомендательную блокировку, заимствованный `MigrationSqlClient`, заимствованный Kysely `db` и `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` применяет включительный префикс. |
| Совместная работа с живыми документами и структурированные процессы ревью | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) расширяет `LumenService` до 38 RPC-методов за 14 миграций (`lumen_001`–`lumen_014`): редактирование диапазонов с возобновляемыми курсорами, история ревизий и восстановление, привязанные обсуждения и упоминания, предложения правок, условные маршруты/этапы/кворумы/напоминания/эскалации/перебалансировка ревью, потоки обзора и аналитики ревью, квитанции прочтения для личных входящих и синхронизация выделений между экземплярами через Redis (`createRedisLiveEditBus`). [Исследовательские рабочие пространства Prism](../frontend/prism/research.md) добавляют `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, визуальные формулы и таблицы TipTap, а также `useKnowledgeNavigation`. |
| Сопоставлять выделения DOM с исходным Markdown и отслеживать альтернативы математических доказательств | `@omnitron-dev/lumen-ast` добавляет `projectTextRange` для точной UTF-16 проекции из исходника в текст ([Создание контента](../lumen/authoring.md#programmatic-ast-and-ui)), а `@omnitron-dev/lumen` добавляет математические публикации `CorpusGraph` и пересчёт поддержки множественных доказательств ([Обзор Lumen](../lumen/overview.md#mathematical-publications)). |
| Очищать устаревший кэш при отзыве доступа | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) очищает как обычные, так и бесконечные записи запросов и `keepPreviousData` при финальных ответах 401/403, а также отменяет ожидающие чтения при вызове `setError`; `@omnitron-dev/netron-browser/middleware` (и `@omnitron-dev/prism/netron`) экспортируют `errorStatus` наряду с `isAuthError`. |
| Разбирать оповещения, потоки, контейнеры, трассировки и дашборды в [Console](../omnitron/console.md) | Единые входящие уведомлений об оповещениях и потоках (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` и `ReviewDialog`), оптимистичные проверки ревизий для правил оповещений (`expectedRevision`), привязка `expectedContainerId` для действий с контейнерами, переход от логов к трассировкам, поиск по проектам и пайплайнам, истечение устаревшей готовности и редактирование дашбордов с клавиатуры. |

## Что вышло в 0.4.40 {#release-0-4-40}

| Задача | Что проверить |
| --- | --- |
| Проверять резервные копии и область рабочего пространства в [Console](../omnitron/console.md#backups) | Боковая панель и палитра команд группируют задачи контроллера и проекта в пять разделов. Новая страница **Резервные копии** (`/backups`) показывает покрытие, записи архивов с возможностью поиска и квитанции операций. Редактирование SSH-назначения узла очищает предыдущие учётные данные и требует явного выбора. |
| Перезагрузить локальный Lua-модуль шлюза | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) сверяет одно изменение `lua/*.lua` между двумя коммитами Git с примонтированными на лету файлами и проверяет сменные воркеры OpenResty, сохраняя контейнер. |
| Восстановить отклонённую прямую загрузку на шлюз | Получатель записывает входящие архивы от имени зарегистрированной сервисной учётной записи (`0600`) и проверяет подлинность файла перед публикацией. [Подготовка шлюза](../omnitron/releases.md#prepare-gateway) поддерживает проверенную однократную повторную попытку только со статикой после отказа. |
| Возобновить прерванную передачу управления бэкенду | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) инспектирует прерванную активацию в режиме только для чтения. Управляемые пользовательские установки macOS проверяют выгруженный супервизор и поддерживают [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) после завершения восстановленного источника. |
| Ограничить плавное завершение работы в [Titan](../titan/application/shutdown.md#appstop-options) | Прямой вызов `app.stop({ timeout })` распределяет один монотонный дедлайн между осушением (drain), хуками, задачами завершения, освобождением ресурсов, остановкой Netron и обработчиками очистки. |
| Сохранять предсказуемость фокуса и прокрутки в интерфейсе | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) закрывает выдвижную панель и снимает ловушку фокуса и блокировку прокрутки при переходе на десктопный режим. [Граф знаний](../frontend/prism/components.md#knowledgegraph) задаёт метку развёрнутого диалога по его заголовку и возвращает фокус на кнопку разворачивания. [Вкладки Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) оставляют сфокусированные панели активными во время гидратации и откладывают сворачивание панели во время нажатия указателем. |

## Что вышло в 0.4.39 {#release-0-4-39}

| Задача | Что проверить |
| --- | --- |
| Зафиксировать [пакет событий Titan](../titan/modules/events.mdx#transactions) | Фиксация теперь ожидает каждого подтверждения и останавливается при сбое. Используйте каждый пакет однократно и сверяйте более ранние эффекты. |
| Сохранять несохранённую работу открытой | [Уведомления об обновлении Prism](../frontend/prism/components.md#update-notices) отделяют новую сборку от сбоя загрузки ресурса. [Console](../omnitron/console.md#publishing-console-updates) предлагает перезагрузку с сохранением редакторов. |
| Диагностировать перезапуск | Используйте [поколение запуска](../omnitron/console.md#which-launch) при чтении состояния готовности. История логов может охватывать перезапуски. Отказ в доступе очищает затронутые снимки. |
| Улучшить первую отрисовку | [Макеты Lumen](../lumen/this-site.md#client-asset-url) могут предзагружать шрифт с отпечатком (fingerprint) и переиспользовать идентичные URL-адреса CSS. Prism позиционирует активную страницу в боковой панели до активации. |
| Проверить более новую ветку | [Закрепите обе ревизии исходников](../omnitron/releases.md#published-source) для одного обновления. Зарегистрированная рабочая копия остаётся на месте. |
| Проверить более ранние свидетельства инфраструктуры | [Проверки монтирования](../omnitron/backend-handoff.md#historical-mounts) могут валидировать полную историческую квитанцию, используя то же наблюдение Docker. Нативная доставка учитывает бюджет времени как на проверку архива, так и на распаковку. |

## Что вышло в 0.4.38 {#release-0-4-38}

| Задача | Изменение |
| --- | --- |
| Устанавливать пакеты | Рабочие станции и CI могут [скачивать пакеты без входа в систему](../getting-started/package-registry.md). Для публикации по-прежнему требуется управляемый издатель. |
| Подтверждать локальную доставку событий | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) позволяет отправителю дождаться непосредственных слушателей, прежде чем пометить элемент outbox как доставленный. Получателям по-прежнему нужно обрабатывать дубликаты. |
| Обновить шлюз | Проверенное [изменение шлюза](../omnitron/releases.md#prepare-gateway) может подготовить один существующий Lua-модуль OpenResty на совместимых хостах. Проверка охватывает работающие воркеры, оба дерева и возвратный релиз. |
| Оценить неудачный запуск | Сохранённый путь развёртывания проверяет свежие результаты HTTP-проб. Повторное получение одного и того же кэшированного сбоя не может авторизовать откат. |
| Восстановить публикацию | Если отсутствует только релиз на GitHub, [проверьте исходное рабочее пространство релиза](./contributing.md#browser-approval-for-a-package-batch) перед его восстановлением. |

## Недавние изменения по задачам {#recent-changes}

- **0.4.37** сделал сохранение инфраструктуры поведением по умолчанию для обновлений стека Xec. Существующие прямые шлюзы могут подготавливать новые статические ресурсы перед переключением. Сначала проверьте [допуск релиза](../omnitron/releases.md).
- **0.4.35–0.4.36** добавили проверяемый переход SDK реестра и подготовку снимка отката во время продолжения работы приложений.
- **0.4.32** добавил доступное с клавиатуры копирование исходного кода в Lumen. Netron React добавил удаление запросов и очистку кэша для смонтированных представлений.

## Что вышло в 0.4.17 {#release-0-4-17}

| Область | Что меняется для вас |
| --- | --- |
| Восстановление доступа | Владелец установки может зарегистрировать passkey и хранить одноразовые коды офлайн. Связанное приложение затем сможет заменить пароль владельца и отозвать предыдущие сессии. [Восстановление владельца](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK проекта | Релиз может требовать архивы SDK, зафиксированные вместе с приложением. После локальной разработки восстановите этот дистрибутив с помощью `omnitron sdk vendored` и проверьте установленные файлы с помощью `omnitron sdk status`. [Выбор SDK](../omnitron/releases.md) |
| Объектное хранилище | Копирование в S3 сохраняет ключи, содержащие Unicode, пробелы и буквальные процент-последовательности (percent escapes). [Операции хранилища](../titan/modules/storage.md#operations) |

## Что вышло в 0.4.16 {#release-0-4-16}

| Область | Что меняется для вас |
| --- | --- |
| Удалённые развёртывания | При обрыве соединения контроллер может использовать результат запуска принимающего узла и проверенные файлы для повторной попытки. Частичный запуск сообщает о приложениях, которые уже в сети. [Восстановление развёртывания](../omnitron/releases.md) |
| Документация | Lumen сохраняет заголовки таблиц и выравнивание столбцов в HTML, Markdown и PDF. Комментарии в коде остаются разборчивыми в обеих темах. Навигационные цепочки (breadcrumbs) следуют активной теме с первой отрендеренной страницы. [Lumen](../lumen/architecture.md) |
| Приложения React | Prism сохраняет состояние дочерних компонентов при перестройке списка провайдеров. Netron изолирует сессии в памяти по умолчанию для каждого клиента и учитывает явно заданное хранилище браузера в своём React-клиенте и провайдере аутентификации. [Netron для React](../frontend/netron/multi-backend.md) |
| Уведомления | Закрытие Rotif во время запуска освобождает ожидающих отправителей. Многопроцессные подписки сохраняют полные шаблоны каналов. [Уведомления Titan](../titan/modules/notifications.mdx) |

## Что вышло в 0.4.15 {#release-0-4-15}

| Если вы хотите… | Начните здесь |
| --- | --- |
| Работать с несколькими агентами в одном проекте | Создайте комнату, выберите ведущего агента и подключите локальные адаптеры. Участники могут обмениваться заметками и брать задания. [Agent Studio](../omnitron/studio.md#team-room) |
| Автоматизировать операцию | Постройте поток, просмотрите пример события и проверьте его следующую ревизию перед активацией. Другой зарегистрированный контроллер может получить неактивный черновик для собственной проверки. [Потоки событий](../omnitron/flows.md) |
| Узнать, почему узел вызвал оповещение о хранилище | Изучите показатели RAID и NVMe отчитывающегося Linux-узла в Console. [Состояние хранилища хоста](../omnitron/diagnostics.md#host-storage-health) |
| Собрать сайт документации | Lumen уступает управление между страницами при параллельном рендеринге и может обслуживать опубликованное поколение без загрузки своего рендерера. [Рендеринг большого корпуса](../lumen/architecture.md#rendering-a-large-corpus) |

Релиз также включает обновления контроллера, хранение релизов, Netron React и Prism. Полный список изменений и более ранние релизы смотрите в [журнале изменений репозитория](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Сопоставление установки с исходным кодом {#versioning-policy}

1. Проверьте установленный пакет с помощью `npm ls @omnitron-dev/titan` или подставьте пакет, который использует ваше приложение.
2. Откройте соответствующий тег Git. В его манифестах указаны поддерживаемые среды выполнения и диапазоны peer-зависимостей.
3. Для изменений с пометкой **main** проверьте указанный коммит, прежде чем полагаться на них. Пометка **Design proposal** обозначает спецификацию, работа над реализацией которой ещё не завершена.

### Как согласуются версии пакетов {#per-package-versioning}

При подготовке релиза рабочий процесс Xec переносит подготовленные заметки из раздела **Unreleased** в раздел с номером версии. В репозитории используется единая версия релиза для всего публикуемого набора пакетов. Независимые проекты, такие как Xec и Kysera, имеют собственные истории релизов. [Процесс выпуска релизов](./contributing.md#release-process)

### Совместимость до версии 1.0 {#pre-10-exception}

Минорный релиз до версии 1.0 может изменять публичные контракты. Проверяйте клиент и сервер совместно при обновлении независимо развёртываемых сервисов.

## Планирование обновления {#upgrade-guides}

Изучите промежуточные записи списка изменений, зафиксируйте граф зависимостей и протестируйте сценарии, которые использует ваш проект. Обновление среды выполнения также требует совместимой сборки приложения и проверенного плана восстановления. [Совместимость](../reference/compatibility.md) · [Обновления среды выполнения](../omnitron/cli.md#local-runtime-updates)

### Выявление критических изменений {#breaking-change-communication}

Сравните списки изменений для двух тегов, публичные объявления и заметки о миграции для тех возможностей, которые использует ваше приложение. В [руководствах по миграции](../titan/migrations/index.md) описаны конкретные переходы и отмечены предлагаемые проектные решения.

### Проверка поддержки {#support-windows}

Требования к среде выполнения приведены в разделе [Совместимость](../reference/compatibility.md). В [политике безопасности](./security.md#supported-versions) указаны поддерживаемые ветки релизов для отчётов об уязвимостях.

## Отслеживание релизов {#subscribe-to-releases}

### Даты публикации {#release-cadence}

Используйте тег Git для определения даты релиза. В [реестре пакетов](../getting-started/package-registry.md) фиксируется время импорта для перенесённых архивов. При сравнении релизов проверяйте точную версию пакета и его целостность.

На GitHub доступны [архив релизов](https://github.com/omnitron-dev/omni/releases) и [лента Atom](https://github.com/omnitron-dev/omni/releases.atom). Чтобы проверить пакет независимо, выполните `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Связанные справочники {#see-also}

Найдите пакет по его роли в [указателе пакетов](../reference/packages.md) или изучите публичный символ в [указателе API](../reference/api-index.mdx).
