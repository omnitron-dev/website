---
sidebar_position: 3
id: "uk/community/changelog"
slug: "/uk/docs/community/changelog"
title: "Нотатки до випусків"
description: "Що увійшло до випусків Omnitron, де знайти відповідний вихідний код і як спланувати оновлення."
locale: "uk"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Нотатки до випусків {#release-notes}

[Індекс API](../reference/api-index.mdx) охоплює 35 пакетів у складі
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
На цій сторінці висвітлено зміни, що впливають на налаштування, код застосунків та експлуатацію.
Повний перелік змін для кожного випуску див. у [повному журналі змін](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Що увійшло до 0.4.43 {#where-to-find-release-notes}

| Напрям | Що перевірити |
| --- | --- |
| Посилення перевірок справності Docker JSON-RPC та облікових даних для проб | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) додає опційні поля `boundedProbe`, `requireResult`, `probeNetrcFile` та `probeNetrcAuth` (`'basic' \| 'digest'`) у поєднанні з [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) повертає `startedAt` та `healthCheck` (`{ completedAt, exitCode }`), відфільтровані для поточного запуску контейнера. |
| Обмеження часу контрольних етапів випуску, паралельне збереження SDK та відстеження базових станів реєстру | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) задає ліміти часу для кожного контрольного етапу (`1..1440` хв, типово `120` хв), прив'язані до Git і повторно перевірювані перед кожним етапом. Збереження SDK копіює та хешує паралельно з виведенням поступу кожні 2 секунди, [`sdk status --stack`](../omnitron/cli.md#development-sdk) перевіряє ланцюжки прийнятих оновлень `local-sync` (`registrySdk`), а [передача керування бекендом](../omnitron/backend-handoff.md#replace-the-backend) перевіряє як артефакти кандидата, так і артефакти відкоту, а також контрольні точки `prepareBinding` для guardian. |
| Композиція MCP-інструментів Lumen і скасування застарілого підсвічування й сканувань | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) підключає інструменти та ресурси Lumen до `McpServer`, що належить застосунку, з лімітом у 128 елементів на інструмент і атомарним відкотом конфліктів. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) приймає `{ signal }`, `CodeBlock` перериває застарілі підсвічування та згортає нестилізовані хвости, `DocumentCode` оновлюється інкрементально, а [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) перериває скасовані SQL-сканування на межах сторінок. |
| Посилення гарантій кешу, перевірок справності, бази даних, планувальника та подій у Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) об'єднує одночасні кешовані перевірки в межах покоління й ізолює покинуті проби драйверів БД/Redis. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) відмежовує вкладені та сторонні транзакції й обмежує повторні спроби фіналізації PostgreSQL прямими кодами `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) додає `context.preventRetry()`, `observerTimeout` та `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) додає `getL2TagStats()`, запис переповнення лише в L1 за межі 50 000 пар тегів, `IL2CacheAdapter.expiresAt`, послідовний відкладений запис з абсолютними дедлайнами та захист декораторів. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) знімає зліпок підтверджених слухачів після перехоплювачів `before` та перевіряє відповідність версій `@omnitron-dev/eventemitter`. |
| Ізоляція чутливих читань у браузері та посилення транспортів Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (і `useNetronSensitiveQuery` в `@omnitron-dev/prism/netron`) синхронно очищує приватні дані під час `pagehide`, приховування вкладки або опційної втрати фокусу вікном і не потрапляє до дегідратації SSR. Типовий [`RetryManager`](../frontend/netron/errors.md#retry-classification) тепер вимагає `idempotent: true` для HTTP `429`, повторна спроба HTTP-автентифікації вимагає `preRpc401` або `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) забезпечують мінімальні затримки `Retry-After`, а [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) ліниво завантажують лише налаштований транспорт. |
| Зменшення бандлів маршрутів Prism і покращення доступності | Prism додає дев'ять цільових підшляхів, зокрема фіксований LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), серверно-нейтральні [`/update-monitor`](../frontend/prism/components.md#update-notices) та [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) та [`/components/emoji`](../frontend/prism/components.md#content); додає [`ComparisonScale`](../frontend/prism/components.md#table) та [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); а також ліниво завантажує MapLibre, PMTiles і поля `DateRangePicker` за вимогою. |

## Що увійшло до 0.4.42 {#release-0-4-42}

- Lumen застосовує згенеровані на сервері стилі до того, як спільні компоненти ініціалізують свої кеші. Інтерактивні приклади, як і раніше, завантажуються за вимогою.
- Netron React та Prism можуть спільно використовувати одночасні читання в межах явної області доступу. Titan звітує про лічильники допуску та відстежує вікна повторних спроб.
- Адміністратори можуть скидати метрики та операційні журнали окремо через CLI або Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Перегляд локальної зміни шлюзу після холодного старту без запуску застосунків. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Що увійшло до 0.4.41 {#release-0-4-41}

| Завдання | Що перевірити |
| --- | --- |
| Репетиція адитивної міграції PostgreSQL із незалежним власником даних | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) та `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) перевіряють чинний випуск, кандидата та сумісний випуск повернення відносно виділеного власника даних PostgreSQL (`OmnitronPreservedDataOwner`) з блокуванням записувачів, перевірками щомісячних партицій і надійними квитанціями відновлення. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) готує повернення обробників у межах того самого SDK, а `reviewRegistryCliRelease` перевіряє історичні програми міграцій у реєстрі. |
| Виконання онлайн-операцій PostgreSQL між зафіксованими міграціями | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) додає функції зворотного виклику `afterMigration` і `afterMigrationPrefix`, що спільно використовують одне сесійне консультативне блокування, позичений `MigrationSqlClient`, позичений Kysely `db` та `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` застосовує інклюзивний префікс. |
| Спільна робота над живими документами та структурованими процесами рецензування | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) розширює `LumenService` до 38 RPC-методів у 14 міграціях (`lumen_001`–`lumen_014`): редагування діапазонів із відновлюваними курсорами, історія ревізій та відновлення, прив'язані обговорення та згадування, пропозиції, умовні маршрути/етапи/кворуми/нагадування/ескалації/перебалансування рецензування, потоки огляду та аналітики рецензування, підтвердження прочитання в особистій скриньці й синхронізація виділень між кількома екземплярами через Redis (`createRedisLiveEditBus`). [Дослідницькі робочі простори Prism](../frontend/prism/research.md) додають `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, візуальні рівняння й таблиці TipTap та `useKnowledgeNavigation`. |
| Відображення виділень DOM на вихідний Markdown і відстеження альтернатив математичних доведень | `@omnitron-dev/lumen-ast` додає `projectTextRange` для точної проєкції вихідного коду в текст UTF-16 ([Авторство](../lumen/authoring.md#programmatic-ast-and-ui)), а `@omnitron-dev/lumen` додає математичні публікації `CorpusGraph` і перерахунок підтримки кількох доведень ([Огляд Lumen](../lumen/overview.md#mathematical-publications)). |
| Очищення застарілого кешу в разі відкликання доступу | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) очищує як звичайні, так і нескінченні записи запитів, а також `keepPreviousData` у разі остаточних відповідей 401/403 і скасовує незавершені читання під час `setError`; `@omnitron-dev/netron-browser/middleware` (та `@omnitron-dev/prism/netron`) експортують `errorStatus` поряд із `isAuthError`. |
| Сортування сповіщень, потоків, контейнерів, трасувань і панелей у [Console](../omnitron/console.md) | Єдина скринька сповіщень про тривоги та потоки (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` та `ReviewDialog` у Prism), оптимістичні перевірки ревізій у правилах сповіщень (`expectedRevision`), прив'язка `expectedContainerId` для дій із контейнерами, перехід від журналів до трасувань, пошук за проєктами й конвеєрами, закінчення строку застарілої готовності та редагування панелей із клавіатури. |

## Що увійшло до 0.4.40 {#release-0-4-40}

| Завдання | Що перевірити |
| --- | --- |
| Перегляд резервних копій і області робочого простору в [Console](../omnitron/console.md#backups) | Бічна панель і палітра команд групують завдання контролера та проєктів у п'ять розділів. Нова сторінка **Резервні копії** (`/backups`) відображає покриття, записи архівів із пошуком та квитанції операцій. Редагування SSH-призначення вузла очищує попередні облікові дані та вимагає явного вибору. |
| Перезавантаження локального Lua-модуля шлюзу | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) перевіряє одну зміну `lua/*.lua` між двома комітами Git відносно змонтованих робочих файлів і перевіряє замінені робочі процеси OpenResty зі збереженням контейнера. |
| Відновлення після відхиленого прямого завантаження шлюзу | Отримувач записує вхідні архіви від імені зареєстрованого сервісного облікового запису (`0600`) та перевіряє ідентичність файлу перед публікацією. [Підготовка шлюзу](../omnitron/releases.md#prepare-gateway) підтримує перевірену одноразову повторну спробу лише для статики після відмови. |
| Відновлення перерваної передачі керування бекендом | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) виконує перевірку перерваної активації в режимі лише для читання. Керовані користувацькі інсталяції macOS перевіряють вивантажений нагляд і підтримують [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) після завершення відновленого джерела. |
| Обмеження часу плавного завершення роботи в [Titan](../titan/application/shutdown.md#appstop-options) | Прямий виклик `app.stop({ timeout })` використовує спільний монотонний дедлайн для дренування, хуків, завдань завершення роботи, звільнення ресурсів, зупинки Netron та обробників очищення. |
| Передбачувана поведінка фокусу та прокручування в інтерфейсі | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) закриває висувну панель і знімає захоплення фокусу та блокування прокручування, коли переважає десктопний режим. [Граф знань](../frontend/prism/components.md#knowledgegraph) використовує свій заголовок як мітку розгорнутого діалогового вікна та повертає фокус на кнопку розгортання. [Вкладки Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) зберігають активність сфокусованих панелей під час гідратації та відкладають згортання панелі під час натискання вказівником. |

## Що увійшло до випуску 0.4.39 {#release-0-4-39}

| Завдання | Що перевірити |
| --- | --- |
| Фіксація [пакета подій Titan](../titan/modules/events.mdx#transactions) | Тепер фіксація очікує кожного підтвердження та зупиняється в разі збою. Використовуйте кожен пакет лише один раз і узгоджуйте попередні ефекти. |
| Збереження відкритих незбережених даних | [Сповіщення про оновлення Prism](../frontend/prism/components.md#update-notices) розмежовують нову збірку та збій завантаження ресурсів. [Console](../omnitron/console.md#publishing-console-updates) пропонує перезавантаження зі збереженням відкритих редакторів. |
| Діагностика перезапуску | Під час перевірки готовності орієнтуйтеся на [покоління запуску](../omnitron/console.md#which-launch). Історія журналів може охоплювати кілька перезапусків. Відмова в доступі очищає відповідні знімки стану. |
| Прискорення першого відтворення | [Макети Lumen](../lumen/this-site.md#client-asset-url) можуть попередньо завантажувати шрифти з цифровим відбитком (fingerprint) і спільно використовувати ідентичні URL-адреси CSS. Prism позиціонує активну сторінку на бічній панелі ще до активації. |
| Перевірка новішої гілки | [Закріпіть обидві ревізії вихідного коду](../omnitron/releases.md#published-source) для одного оновлення. Зареєстрована робоча копія залишається на місці. |
| Перевірка попередніх свідчень інфраструктури | [Перевірки монтування](../omnitron/backend-handoff.md#historical-mounts) дають змогу валідувати повну історичну квитанцію за допомогою того самого спостереження Docker. Нативна доставка закладає ресурсний бюджет як на перевірку архіву, так і на його розпакування. |

## Що увійшло до випуску 0.4.38 {#release-0-4-38}

| Завдання | Зміна |
| --- | --- |
| Встановлення пакетів | Робочі станції та CI можуть [завантажувати пакети без автентифікації](../getting-started/package-registry.md). Для публікації все ще потрібен керований публікатор. |
| Підтвердження локальної доставки подій | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) дає відправнику змогу дочекатися відповіді від безпосередніх слухачів, перш ніж позначити елемент вихідної черги (outbox) як доставлений. Споживачі все одно мають обробляти дублікати. |
| Оновлення шлюзу | Перевірена [зміна шлюзу](../omnitron/releases.md#prepare-gateway) може підготувати один наявний модуль OpenResty Lua на сумісних хостах. Перевірка охоплює запущені воркери, обидва дерева конфігурації та реліз для відкоту. |
| Оцінювання невдалого запуску | Збережений шлях розгортання перевіряє свіжі результати HTTP-перевірок. Повторне отримання того самого кешованого збою не може стати підставою для відкоту. |
| Відновлення публікації | Якщо бракує лише релізу на GitHub, [перевірте початковий робочий простір релізу](./contributing.md#browser-approval-for-a-package-batch) перед його відновленням. |

## Недавні зміни за завданнями {#recent-changes}

- У **0.4.37** збереження інфраструктури стало типовою поведінкою для оновлень стеків Xec. Наявні прямі шлюзи можуть попередньо підготувати нові статичні ресурси перед перемиканням. Спочатку ознайомтеся з вимогами [допуску релізу](../omnitron/releases.md).
- У **0.4.35–0.4.36** додано контрольований перехід на SDK із реєстру та підготовку знімка для відкоту під час безперервної роботи застосунків.
- У **0.4.32** додано копіювання вихідного коду за допомогою клавіатури в Lumen. У Netron React з'явилися видалення запитів та очищення кешу для змонтованих подань.

## Що увійшло до випуску 0.4.17 {#release-0-4-17}

| Сфера | Що змінюється для вас |
| --- | --- |
| Відновлення доступу | Власник інсталяції може зареєструвати ключ доступу (passkey) і зберігати одноразові коди офлайн. Після цього пов'язаний застосунок зможе замінити пароль власника та відкликати попередні сесії. [Відновлення доступу власника](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK проєкту | Реліз може вимагати архівів SDK, зафіксованих у репозиторії разом із застосунком. Після локальної розробки відновіть цей дистрибутив командою `omnitron sdk vendored` та перевірте встановлені файли за допомогою `omnitron sdk status`. [Вибір SDK](../omnitron/releases.md) |
| Об'єктне сховище | Операції копіювання S3 зберігають ключі, що містять символи Unicode, пробіли та буквальні відсоткові екранування. [Операції зі сховищем](../titan/modules/storage.md#operations) |

## Що увійшло до випуску 0.4.16 {#release-0-4-16}

| Сфера | Що змінюється для вас |
| --- | --- |
| Віддалене розгортання | У разі обриву з'єднання контролер може використати результат запуску приймального вузла та перевірені файли для повторної спроби. У разі часткового запуску повідомляється про застосунки, які вже працюють. [Відновлення розгортання](../omnitron/releases.md) |
| Документація | Lumen зберігає заголовки таблиць і вирівнювання стовпців у HTML, Markdown та PDF. Коментарі в коді залишаються чіткими в обох темах оформлення. Навігаційний ланцюжок («хлібні крихти») відповідає активній темі вже з першої відрендереної сторінки. [Lumen](../lumen/architecture.md) |
| React-застосунки | Prism зберігає стан дочірніх компонентів під час перебудови списку провайдерів. Netron ізолює типові сесії в пам'яті для кожного клієнта та враховує явно задане сховище браузера у своєму React-клієнті та провайдері автентифікації. [Netron для React](../frontend/netron/multi-backend.md) |
| Сповіщення | Закриття Rotif під час запуску звільняє відправників, які очікують. Багатопроцесні підписки зберігають повні шаблони каналів. [Сповіщення Titan](../titan/modules/notifications.mdx) |

## Що увійшло до випуску 0.4.15 {#release-0-4-15}

| Якщо ви хочете… | Почніть тут |
| --- | --- |
| Працювати з кількома агентами в одному проєкті | Створіть кімнату, оберіть головного агента та підключіть локальні адаптери. Учасники можуть обмінюватися нотатками й брати завдання. [Agent Studio](../omnitron/studio.md#team-room) |
| Автоматизувати операцію | Побудуйте потік, перегляньте приклад події та перевірте його наступну ревізію перед активацією. Інший зареєстрований контролер може отримати неактивну чернетку для власної перевірки. [Потоки подій](../omnitron/flows.md) |
| З'ясувати, чому вузол видав попередження про сховище | Перевірте показники RAID та NVMe відповідного вузла Linux у Console. [Стан сховища хоста](../omnitron/diagnostics.md#host-storage-health) |
| Створити сайт документації | Lumen передає керування між сторінками під час паралельного рендерингу й може обслуговувати опубліковану версію без завантаження рендерера. [Рендеринг великого корпусу документів](../lumen/architecture.md#rendering-a-large-corpus) |

Цей випуск також охоплює оновлення контролера, зберігання релізів, Netron React і Prism. Щоб переглянути повний перелік змін і попередні випуски, прочитайте [журнал змін репозиторію](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Зіставлення інсталяції з її вихідним кодом {#versioning-policy}

1. Перевірте встановлений пакет командою `npm ls @omnitron-dev/titan` або вкажіть пакет, який використовує ваш застосунок.
2. Відкрийте відповідний тег Git. Його маніфести визначають підтримувані середовища виконання та діапазони однорангових залежностей (peer dependencies).
3. Для змін із позначкою **main** перевірте зазначений коміт, перш ніж покладатися на них. Позначка **Design proposal** вказує на специфікацію, реалізація якої ще триває.

### Як узгоджуються версії пакетів {#per-package-versioning}

Під час підготовки релізу робочий процес випуску Xec переносить підготовлені нотатки з розділу **Unreleased** у розділ конкретної версії. Репозиторій використовує єдину версію релізу для всього опублікованого набору пакетів. Незалежні проєкти, як-от Xec і Kysera, мають власні історії випусків. [Процес випуску](./contributing.md#release-process)

### Сумісність до версії 1.0 {#pre-10-exception}

Мінорний випуск до версії 1.0 може змінювати публічні контракти. Під час оновлення сервісів, що розгортаються незалежно, перевіряйте сумісність клієнта та сервера разом.

## Планування оновлення {#upgrade-guides}

Ознайомтеся з усіма проміжними записами журналу змін, зафіксуйте граф залежностей і перевірте сценарії, які використовує ваш проєкт. Оновлення середовища виконання також потребує сумісної збірки застосунку та перевіреного шляху відновлення. [Сумісність](../reference/compatibility.md) · [Оновлення середовища виконання](../omnitron/cli.md#local-runtime-updates)

### Виявлення критичних змін {#breaking-change-communication}

Порівняйте журнали змін двох тегів, публічні декларації та примітки щодо міграції для шляхів, які використовує ваш застосунок. У [посібниках із міграції](../titan/migrations/index.md) описано конкретні переходи та позначено запропоновані проєктні рішення.

### Перевірка підтримки {#support-windows}

Вимоги до середовища виконання наведено в розділі [Сумісність](../reference/compatibility.md). У [політиці безпеки](./security.md#supported-versions) визначено підтримувані гілки випусків для повідомлень про вразливості.

## Відстеження випусків {#subscribe-to-releases}

### Дати публікації {#release-cadence}

Орієнтуйтеся на тег Git, щоб визначити дату випуску. [Реєстр пакетів](../getting-started/package-registry.md) фіксує час імпорту для мігрованих архівів. Під час порівняння випусків перевіряйте точну версію пакета та його цілісність.

На GitHub доступні [архів релізів](https://github.com/omnitron-dev/omni/releases) і [стрічка Atom](https://github.com/omnitron-dev/omni/releases.atom). Щоб перевірити пакет окремо, виконайте команду `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Пов'язані довідники {#see-also}

Знайдіть пакет за його призначенням в [індексі пакетів](../reference/packages.md) або перегляньте публічний символ в [індексі API](../reference/api-index.mdx).
