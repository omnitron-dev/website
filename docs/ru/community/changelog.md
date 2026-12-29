---
sidebar_position: 3
id: "ru/community/changelog"
slug: "/ru/docs/community/changelog"
title: "Примечания к релизам"
description: "Что вошло в релизы Omnitron, где найти соответствующий исходный код и как спланировать обновление."
locale: "ru"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Примечания к релизам {#release-notes}

[Индекс API](../reference/api-index.mdx) охватывает 35 пакетов в
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
На этой странице выделены изменения, влияющие на настройку, код приложений и эксплуатацию.
Полный список изменений для каждого релиза приведён в [журнале изменений](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Что вошло в 0.4.43 {#where-to-find-release-notes}

| Область | Что проверить |
| --- | --- |
| Усиление JSON-RPC-проверок состояния Docker и учётных данных проб | В [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) добавлены опциональные поля `boundedProbe`, `requireResult`, `probeNetrcFile` и `probeNetrcAuth` (`'basic' \| 'digest'`), работающие в паре с командой [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) возвращает `startedAt` и `healthCheck` (`{ completedAt, exitCode }`), отфильтрованные по текущему экземпляру контейнера. |
| Ограничение времени шлюзов релиза, распараллеливание удержания SDK и отслеживание базовых версий реестра | Параметр [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) задаёт таймауты на каждый шлюз (`1..1440` мин, по умолчанию `120` мин), привязанные к Git и перепроверяемые перед каждым шлюзом. Удержание SDK выполняет копирование и хеширование параллельно с выводом прогресса каждые 2 секунды, [`sdk status --stack`](../omnitron/cli.md#development-sdk) проверяет цепочки принятых обновлений `local-sync` (`registrySdk`), а [передача управления бэкендом](../omnitron/backend-handoff.md#replace-the-backend) проверяет артефакты как кандидата, так и отката вместе с контрольными точками `prepareBinding` службы guardian. |
| Компоновка MCP-инструментов Lumen и отмена устаревшей подсветки и сканирований | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) подключает инструменты и ресурсы Lumen к принадлежащему приложению экземпляру `McpServer` с ограничением в 128 элементов на инструмент и атомарным откатом при конфликтах. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) принимает `{ signal }`, `CodeBlock` прерывает устаревшие операции подсветки и сворачивает нестилизованные фрагменты, `DocumentCode` обновляется инкрементально, а [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) прерывает отменённые SQL-сканирования на границах страниц. |
| Усиление гарантий кеша, проверок состояния, баз данных, планировщика и событий в Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) объединяет параллельные кешируемые проверки в рамках одного поколения и изолирует зависшие пробы драйверов БД/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) изолирует вложенные/сторонние транзакции и ограничивает повторные попытки финализации PostgreSQL прямыми кодами `40001`/`40P01`. В [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) добавлены `context.preventRetry()`, `observerTimeout` и `maxPendingObservers`. В [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) добавлены `getL2TagStats()`, запись только в L1 при переполнении сверх 50 000 пар тегов, `IL2CacheAdapter.expiresAt`, сериализованная отложенная запись с жёсткими дедлайнами и изоляция декораторов. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) фиксирует снимок слушателей с подтверждением после перехватчиков `before` и проверяет совпадение версий `@omnitron-dev/eventemitter`. |
| Изоляция чувствительных чтений в браузере и усиление транспортов Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (и `useNetronSensitiveQuery` в `@omnitron-dev/prism/netron`) синхронно очищает приватные данные при `pagehide`, скрытии вкладки или опциональной потере фокуса окна и не попадает в дегидратацию SSR. Стандартный [`RetryManager`](../frontend/netron/errors.md#retry-classification) теперь требует `idempotent: true` для HTTP `429`, повторный запрос при ошибке HTTP-аутентификации требует `preRpc401` или `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) обеспечивают соблюдение нижнего порога `Retry-After`, а [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) лениво загружают только настроенный транспорт. |
| Оптимизация бандлов маршрутов Prism и улучшение доступности | В Prism добавлено девять целевых подпутей, включая [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) с фиксированным LTR, серверно-нейтральные [`/update-monitor`](../frontend/prism/components.md#update-notices) и [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) и [`/components/emoji`](../frontend/prism/components.md#content); добавлены [`ComparisonScale`](../frontend/prism/components.md#table) и [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); а поля MapLibre, PMTiles и `DateRangePicker` теперь загружаются лениво по требованию. |

## Что вошло в 0.4.42 {#release-0-4-42}

- Lumen применяет отрендеренные на сервере стили до того, как общие компоненты инициализируют свои кеши. Интерактивные примеры по-прежнему загружаются по требованию.
- Netron React и Prism могут совместно использовать параллельные чтения в пределах явной области доступа. Titan передаёт счётчики допуска и отслеживает окна повторных попыток.
- Администраторы могут сбрасывать метрики и операционные журналы по отдельности через CLI или Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Проверяйте изменения локального шлюза после холодного старта без запуска приложений. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Что вошло в 0.4.41 {#release-0-4-41}

| Задача | Что проверить |
| --- | --- |
| Отработка аддитивной миграции PostgreSQL с независимым владельцем данных | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) и `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) проверяют действующий, кандидатский и совместимый возвратный релизы с выделенным владельцем данных PostgreSQL (`OmnitronPreservedDataOwner`), изоляцией писателей, проверками месячных партиций и надёжными квитанциями восстановления. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) подготавливает возврат обработчика с тем же SDK, а `reviewRegistryCliRelease` проверяет исторические программы миграций из реестра. |
| Выполнение онлайн-операций PostgreSQL между зафиксированными миграциями | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) добавляет колбэки `afterMigration` и `afterMigrationPrefix`, разделяющие одну сессионную рекомендательную блокировку, заимствованный `MigrationSqlClient`, заимствованный Kysely `db` и `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` применяет включительный префикс миграций. |
| Совместная работа с живыми документами и структурированными рабочими процессами рецензирования | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) расширяет `LumenService` до 38 RPC-методов в 14 миграциях (`lumen_001`–`lumen_014`): правки диапазонов с возобновляемыми курсорами, история ревизий и восстановление, привязанные обсуждения и упоминания, предложения правок, условные маршруты/этапы/кворумы/напоминания/эскалации/перебалансировка рецензирования, потоки обзора и аналитики рецензирования, отметки о прочтении в личных входящих и синхронизация выделения между несколькими экземплярами через Redis (`createRedisLiveEditBus`). [Исследовательские рабочие пространства Prism](../frontend/prism/research.md) добавляют `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, визуальные формулы/таблицы TipTap и `useKnowledgeNavigation`. |
| Сопоставление выделений DOM с исходником Markdown и отслеживание вариантов математических доказательств | В `@omnitron-dev/lumen-ast` добавлена функция `projectTextRange` для точной проекции UTF-16 из исходного кода в текст ([Создание контента](../lumen/authoring.md#programmatic-ast-and-ui)), а в `@omnitron-dev/lumen` добавлены математические публикации `CorpusGraph` и пересчёт поддержки множества доказательств ([Обзор Lumen](../lumen/overview.md#mathematical-publications)). |
| Очистка устаревшего кеша при отзыве доступа | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) очищает записи как обычных, так и бесконечных запросов (infinite queries), а также `keepPreviousData` при итоговых ответах 401/403 и отменяет ожидающие чтения в `setError`; `@omnitron-dev/netron-browser/middleware` (и `@omnitron-dev/prism/netron`) экспортируют `errorStatus` наряду с `isAuthError`. |
| Разбор оповещений, потоков, контейнеров, трассировок и дашбордов в [Console](../omnitron/console.md) | Единые входящие уведомления для оповещений и потоков (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` и `ReviewDialog`), оптимистичная проверка ревизий в правилах оповещений (`expectedRevision`), привязка `expectedContainerId` для действий с контейнерами, переход от журналов к трассировкам, поиск по проектам и пайплайнам, истечение устаревшей готовности и редактирование дашбордов с клавиатуры. |

## Что вошло в 0.4.40 {#release-0-4-40}

| Задача | Что проверить |
| --- | --- |
| Просмотр резервных копий и области рабочего пространства в [Console](../omnitron/console.md#backups) | Боковая панель и палитра команд группируют задачи контроллера и проектов в пять разделов. Новая страница **Backups** (`/backups`) отображает покрытие, доступные для поиска архивные записи и квитанции операций. Редактирование SSH-адреса узла очищает предыдущие учётные данные и требует явного выбора. |
| Перезагрузка локального Lua-модуля шлюза | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) проверяет одно изменение `lua/*.lua` между двумя коммитами Git относительно смонтированных рабочих файлов и верифицирует замену воркеров OpenResty с сохранением контейнера. |
| Восстановление после отклонённой прямой загрузки на шлюз | Получатель записывает входящие архивы от имени зарегистрированной сервисной учётной записи (`0600`) и проверяет идентичность файла перед публикацией. [Подготовка шлюза](../omnitron/releases.md#prepare-gateway) поддерживает контролируемую одиночную повторную попытку только для статики после отказа. |
| Возобновление прерванной передачи управления бэкендом | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) выполняет инспекцию прерванной активации в режиме только для чтения. Управляемые пользовательские установки на macOS проверяют выгруженный супервизор и поддерживают [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) после завершения восстановленного исходного процесса. |
| Ограничение времени корректного завершения работы в [Titan](../titan/application/shutdown.md#appstop-options) | Прямой вызов `app.stop({ timeout })` распределяет единый монотонный дедлайн на завершение обработки запросов, хуки, задачи завершения, освобождение ресурсов, остановку Netron и обработчики очистки. |
| Предсказуемое управление фокусом и прокруткой в интерфейсе | [Компонент Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) закрывает выдвижную панель и снимает ловушку фокуса и блокировку прокрутки при переходе к десктопному режиму. [Граф знаний](../frontend/prism/components.md#knowledgegraph) связывает метку развёрнутого диалогового окна с его заголовком и возвращает фокус на кнопку Expand. [Вкладки Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) сохраняют активность панелей в фокусе во время гидратации и откладывают сворачивание панели при нажатии указателя. |

## Что вошло в 0.4.39 {#release-0-4-39}

| Задача | Что проверить |
| --- | --- |
| Фиксация [пакета событий Titan](../titan/modules/events.mdx#transactions) | Фиксация теперь ожидает каждое подтверждение и останавливается при сбое. Используйте каждый пакет однократно и сверяйте более ранние эффекты. |
| Сохранение несохранённой работы открытой | [Уведомления об обновлении Prism](../frontend/prism/components.md#update-notices) отделяют новую сборку от сбоя загрузки ресурса. [Console](../omnitron/console.md#publishing-console-updates) предлагает перезагрузку с сохранением редакторов. |
| Диагностика перезапуска | Используйте [поколение запуска](../omnitron/console.md#which-launch) при чтении состояния готовности. История журналов может охватывать несколько перезапусков. Отказ в доступе очищает затронутые снимки состояния. |
| Ускорение первой отрисовки | [Макеты Lumen](../lumen/this-site.md#client-asset-url) могут предзагружать шрифт с хеш-отпечатком и использовать общие идентичные URL-адреса CSS. Prism позиционирует активную страницу на боковой панели до активации. |
| Проверка более новой ветки | [Закрепите обе ревизии исходников](../omnitron/releases.md#published-source) для одного обновления. Зарегистрированная рабочая копия остаётся на месте. |
| Проверка более ранних свидетельств инфраструктуры | [Проверки монтирования](../omnitron/backend-handoff.md#historical-mounts) могут валидировать полную историческую квитанцию с помощью того же наблюдения Docker. Нативная доставка учитывает в бюджете времени как проверку архива, так и его распаковку. |

## Что вошло в 0.4.38 {#release-0-4-38}

| Задача | Изменение |
| --- | --- |
| Установка пакетов | Рабочие станции и CI могут [загружать пакеты без входа в систему](../getting-started/package-registry.md). Для публикации по-прежнему требуется управляемый издатель. |
| Подтверждение локальной доставки событий | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) позволяет источнику дожидаться немедленных слушателей перед тем, как пометить элемент исходящей очереди как доставленный. Потребителям по-прежнему нужно обрабатывать дубликаты. |
| Обновление шлюза | Проверенное [изменение шлюза](../omnitron/releases.md#prepare-gateway) может подготовить один существующий модуль OpenResty Lua на совместимых хостах. Проверка охватывает запущенные воркеры, оба дерева и возвратный релиз. |
| Оценка неудачного запуска | Путь сохранённого развёртывания проверяет свежие результаты HTTP-проб. Повторное наблюдение одного и того же кэшированного сбоя не может служить основанием для отката. |
| Восстановление публикации | Если отсутствует только релиз на GitHub, [проверьте исходное рабочее пространство релиза](./contributing.md#browser-approval-for-a-package-batch) перед его восстановлением. |

## Недавние изменения по задачам {#recent-changes}

- В **0.4.37** сохранение инфраструктуры стало поведением по умолчанию при
  обновлении стеков Xec. Существующие прямые шлюзы могут подготавливать новые
  статические ресурсы перед переключением. Сначала проверьте
  [допуск релиза](../omnitron/releases.md).
- В **0.4.35–0.4.36** добавлены проверяемый переход SDK реестра и подготовка
  снимка для отката во время продолжения работы приложений.
- В **0.4.32** в Lumen добавлено копирование исходников с клавиатуры. В Netron
  React добавлены удаление запросов и очистка кэша для смонтированных представлений.

## Что вошло в 0.4.17 {#release-0-4-17}

| Область | Что меняется для вас |
| --- | --- |
| Восстановление доступа | Владелец установки может зарегистрировать passkey и хранить одноразовые коды офлайн. После этого сопряжённое приложение может заменить пароль владельца и отозвать предыдущие сеансы. [Восстановление доступа владельца](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK проекта | Релиз может требовать архивы SDK, зафиксированные вместе с приложением. После локальной разработки восстановите этот дистрибутив с помощью `omnitron sdk vendored` и проверьте установленные файлы с помощью `omnitron sdk status`. [Выбор SDK](../omnitron/releases.md) |
| Объектное хранилище | Операции копирования S3 сохраняют ключи, содержащие символы Юникода, пробелы и буквальные процентные escape-последовательности. [Операции хранилища](../titan/modules/storage.md#operations) |

## Что вошло в 0.4.16 {#release-0-4-16}

| Область | Что меняется для вас |
| --- | --- |
| Удалённые развёртывания | При обрыве соединения контроллер может использовать результат запуска принимающего узла и проверенные файлы для повторной попытки. При частичном запуске сообщается о приложениях, которые уже вышли в сеть. [Восстановление развёртывания](../omnitron/releases.md) |
| Документация | Lumen сохраняет заголовки таблиц и выравнивание столбцов в HTML, Markdown и PDF. Комментарии в коде остаются читаемыми в обеих темах. Навигационные цепочки следуют за активной темой начиная с первой отрендеренной страницы. [Lumen](../lumen/architecture.md) |
| Приложения React | Prism сохраняет состояние дочерних компонентов при перестроении списка провайдеров. Netron изолирует сеансы в памяти по умолчанию для каждого клиента и учитывает явно заданное хранилище браузера в своём React-клиенте и провайдере аутентификации. [Netron для React](../frontend/netron/multi-backend.md) |
| Уведомления | Закрытие Rotif во время запуска освобождает ожидающих издателей. Межпроцессные подписки сохраняют полные шаблоны каналов. [Уведомления Titan](../titan/modules/notifications.mdx) |

## Что вошло в 0.4.15 {#release-0-4-15}

| Если вы хотите… | Начните здесь |
| --- | --- |
| Работать с несколькими агентами в одном проекте | Создайте комнату, выберите ведущего и подключите локальные адаптеры. Участники могут делиться заметками и брать задания. [Agent Studio](../omnitron/studio.md#team-room) |
| Автоматизировать операцию | Нарисуйте поток, просмотрите образец события и проверьте его следующую ревизию перед активацией. Другой зарегистрированный контроллер может получить неактивный черновик для собственной проверки. [Потоки событий](../omnitron/flows.md) |
| Узнать, почему узел выдал предупреждение о хранилище | Проверьте показатели RAID и NVMe отчитывающегося Linux-узла в Console. [Состояние хранилища хоста](../omnitron/diagnostics.md#host-storage-health) |
| Создать сайт документации | Lumen уступает управление между страницами во время параллельного рендеринга и может обслуживать опубликованное поколение без загрузки своего рендерера. [Рендеринг большого корпуса документов](../lumen/architecture.md#rendering-a-large-corpus) |

Релиз также охватывает обновления контроллера, хранение релизов, Netron React и Prism. Полный список и более ранние релизы читайте в [журнале изменений репозитория](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Сопоставление установки с её исходным кодом {#versioning-policy}

1. Проверьте установленный пакет с помощью `npm ls @omnitron-dev/titan` или подставьте пакет, который использует ваше приложение.
2. Откройте соответствующий тег Git. В его манифестах объявлены поддерживаемые среды выполнения и диапазоны одноранговых зависимостей.
3. Для изменений, помеченных как **main**, проверьте указанный коммит, прежде чем полагаться на них. Пометка **Design proposal** обозначает спецификацию, работа над реализацией которой ещё не завершена.

### Как согласуются версии пакетов {#per-package-versioning}

Рабочий процесс релиза Xec переносит подготовленные заметки из раздела **Unreleased** в раздел конкретной версии при подготовке релиза. Репозиторий использует единую версию релиза для публикуемого набора пакетов. Независимые проекты, такие как Xec и Kysera, ведут собственную историю релизов. [Процесс релиза](./contributing.md#release-process)

### Совместимость до версии 1.0 {#pre-10-exception}

Минорный релиз до версии 1.0 может изменять публичные контракты. При обновлении независимо развёртываемых сервисов проверяйте клиент и сервер совместно.

## Планирование обновления {#upgrade-guides}

Изучите промежуточные записи журнала изменений, закрепите граф зависимостей и протестируйте пути, используемые вашим проектом. Обновление среды выполнения также требует совместимой сборки приложения и проверенного пути восстановления. [Совместимость](../reference/compatibility.md) · [Обновления среды выполнения](../omnitron/cli.md#local-runtime-updates)

### Выявление критических изменений {#breaking-change-communication}

Сравните журналы изменений двух тегов, публичные объявления и заметки по миграции для путей, используемых вашим приложением. В [руководствах по миграции](../titan/migrations/index.md) описаны конкретные переходы и указаны предлагаемые проекты изменений.

### Проверка поддержки {#support-windows}

Требования к среде выполнения приведены в разделе [Совместимость](../reference/compatibility.md). В [политике безопасности](./security.md#supported-versions) указаны поддерживаемые ветки релизов для отчётов об уязвимостях.

## Отслеживание релизов {#subscribe-to-releases}

### Даты публикации {#release-cadence}

Используйте тег Git для определения даты релиза. [Реестр пакетов](../getting-started/package-registry.md) фиксирует время импорта для перенесённых архивов. При сравнении релизов проверяйте точную версию пакета и его целостность.

На GitHub доступны [архив релизов](https://github.com/omnitron-dev/omni/releases) и [лента Atom](https://github.com/omnitron-dev/omni/releases.atom). Чтобы проверить пакет независимо, выполните `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Связанные справочники {#see-also}

Найдите пакет по его роли в [указателе пакетов](../reference/packages.md) или изучите публичный символ в [указателе API](../reference/api-index.mdx).
