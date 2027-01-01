---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон — назви, методи, ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Довідник сервісів {#services-reference}

Знайдіть ідентифікатор сервісу та кількість публічних методів для [проіндексованого вихідного коду](../reference/api-index.mdx) нижче. Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований peer-вузол використовують різні сервіси для перевірки передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Перевірте цю сторінку повторно з кореня репозиторію вебсайту, замінивши приклад шляху
на вашу окремо отриману робочу копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції щодо отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Короткий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання площини керування (статус); локальний адміністратор Unix (керівна адреса та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (фактичні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активний сеанс людини / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні підтвердження прочитання) + operator (зміна) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміна) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, скасування підписки, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Читання для viewer, інвентаризація та утримання розміщення для operator (`drainNode`/`resumeNode`), офлайн-звільнення для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори попередньо переглядають графи та надсилають пропозиції кімнат. Адміністратори керують активаціями, доставками та підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє підтвердження контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для peer-перевірки й підтвердження. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Інвентаризація та спостереження сховища для viewer, керування контейнерами для operator, допуск сховища площини керування, обмежені дії хоста та шлюзу |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Інвентаризація для viewer, операції з пакетами для operator, відновлення, тренування та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або підтвердження конкретної церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активний сеанс людини / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Читання та перевірки зупинки для viewer; життєвий цикл, перевірки запуску та релізу для operator; адміністратор керує реєстраціями, перевірками хоста/міграції/розміщення, локальними перезавантаженнями шлюзу, підготовленими міграціями релізів, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентаризація для viewer, тестовий попередній перегляд, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати, інструменти в межах ходу та локально підключені адаптери для operator. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання площини керування, обмежене відновлення та тренувальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері надається на контролерах, воркерах та автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень адміністратора |

Плюс основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає свій фасад метрик, захищений ролями, та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer/площини керування (включно з `getStorageStatus`); `flush` для operator/площини керування; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` та `ready`, 5 детальних методів потребують доступу на читання площини керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого підключення. Він повідомляє про виявлену доступність як `auth.anonymous-surface`.

## Угода про іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують форму `Omnitron<Subsystem>` у стилі PascalCase без
суфікса версії. `Health@1.0.0` є винятком, і його не планується
перейменовувати: цей ідентифікатор — власна версіонована форма Netron, оголошена пакетом
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тож змінити його може не omnitron. Запитуйте його разом із суфіксом.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли `query_interface` завершується невдачею, демон записує в журнал ідентифікатори, які він має.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність імені в цьому списку не є доказом того, що це сервіс демона, а його відсутність
на цій сторінці не свідчить про прогалину.

Запитуйте сервіси через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок виконують під капотом саме це. Типізовані клієнтські
інтерфейси для сервісів демона публікуються з
`@omnitron-dev/omnitron/dto/services` (включно з `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
та іншими); приватні внутрішні IPC-сервіси демона/guardian на виділених локальних
Unix-сокетах (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) не відкриваються на публічній шині демона.

## Огляд за сервісами {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати напряму. Повні типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts` та типах із `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставлення для визначених оператором порогів (метрика перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Створити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від конкурентного редагування) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` із необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId})` | Позначити як підтверджене (автор підтвердження визначається з автентифікованої сесії) |
| `getActiveAlerts({limit?, inboxFor?})` | Активні, невирішені сповіщення (передайте `inboxFor`, щоб проєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти підтвердження прочитання вхідних сповіщень для користувача (`viewer`+) |
| `getSummary()` | Зведені лічильники (відкриті / підтверджені / вирішені) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сесію; повертає JWT і ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає claims |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Подовжити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Отримати список власних активних сесій викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` і `signOut` мають позначку `allowAnonymous` (ідентифікатор сесії або токен є обліковими даними). `getActiveSessions` і `changePassword` мають `@Public({ auth: true })` — доступні будь-якому автентифікованому викликачу для операцій над власною ідентичністю (не обмежуються роллю адміністратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Одноразове резервне копіювання однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зняти резервну копію `storage-objects` (явно вказаний bucket) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервну копію кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повне резервне копіювання, включно зі станом поза базами даних |
| `listBackups({database?})` | Список доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Чинний бюджет передачі даних баз, результати розкладів, наступні запуски та покриття стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Незавершені квитанції резервного копіювання та відновлення, включно з переглянутими невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати володіння бекендом; ніколи не повторює дію |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нове резервне копіювання, зберігаючи невідомий результат і обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають рівня `viewer`; кожна мутація потребує ролі `admin`.

Ідентифікатор операції визначає одну спробу;
його повторне використання не запускає резервне копіювання або відновлення знову. Перед скасуванням або узгодженням прочитайте останню квитанцію: змінену ревізію буде відхилено. Скасування може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не скасовує записи в базі даних, уже застосовані під час відновлення. Узгодження спостерігає за зафіксованим ресурсом виконання; воно не може вивести успішність із відсутності процесу або повторно запустити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого актора й точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див. [перегляд невідомого резервного копіювання](./cli.md#backup-unknown-review) щодо допуску в онлайн/офлайн-режимі та вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ сумісності до застарілих записів операцій для окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє запит: використовуйте робочий процес розгортання релізу/стека |
| `rollback({app, deployedBy?})` | Відхиляє запит до будь-якої мутації; виберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням артефакту |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як свідчення реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron через Docker і SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Просканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для живих оновлень інтерфейсу.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить з'єднанню-викликачу |
| `getStats()` | Кількість підписників |

Усі три методи доступні для ролі `viewer`. Публікація є внутрішньою функцією демона.

Типізовані константи каналів і корисні навантаження подій експортуються з
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — включно з `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, а також типи `DaemonEvent<T>` та `EventChannel`):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Міжвузлові операції флоту: реєстрація вузлів, дренаж, призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Зведений стан / лічильники |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Встановити обмеження на розміщення кінцевих точок (`{ success, drainRevision }`); запущені процеси продовжують працювати |
| `resumeNode({nodeId, drainRevision})` | Зняти обмеження на розміщення, коли вузол має свіжий heartbeat (`<= 30s`) і відповідний `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Зняти обмеження на розміщення на офлайн-вузлі та позначити його як офлайн (`admin`) |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають рівня `viewer`;
оновлення інвентарю та обмеження розміщення (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) —
рівня `operator`; `releaseOfflineNode` потребує ролі `admin`. Планувальник фіксує локальну активність щодо власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки справності — виконує перевірки HTTP / TCP / БД на вимогу.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis / тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар розгорнутої інфраструктури, керування контейнерами та вхідний трафік (ingress), що належить хосту.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers({owner?}?)` | Усі керовані контейнери (необов'язковий фільтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити наявну інфраструктуру стека для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, журналів чи облікових даних |
| `selectGatewayModule` | Перевірити й вибрати переглянутий Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати володіння ingress або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевірками покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення за допомогою очікуваного покоління |
| `recoverHostIngress` | Відновити перервану публікацію ingress |
| `observeStorage` / `storageActivity` | Прочитати локальні запаси сховища, обмеження монтування та активні/призупинені резервування пакетів сховища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Перевіряти, резервувати, надсилати та врегульовувати обмежені квитки пакетів сховища контролера (`CONTROL_PLANE_ROLES`); підтримує `observedSettlement: true` у `StorageBatch`/`StorageReservation` і свіже врегулювання після запису через `settleStorage({ ticket, outcome, snapshot? })` |

Користувачі з роллю `viewer` можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів вимагають ролі оператора або адміністратора. Деталі з'єднання, розгортання інфраструктури, інспекція хоста та вибір шлюзу доступні операторам, адміністраторам і автентифікованим машинам. Налаштування ingress, відкат перехоплення та відновлення вимагають `admin` або `service_role`. Сервісні облікові дані надають доступ лише до тих методів, які їх допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ----- | --- |
| `listPods({namespace?, labelSelector?})` | Отримати список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки логів |
| `listDeployments({namespace?})` | Отримати список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск |
| `listServices({namespace?})` | Отримати список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується командами `omnitron k8s ...`. Кожен метод вимагає `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити та потокова передача логів.

| Метод | Дія |
| ----- | --- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Відфільтрувати логи |
| `getLogStats()` | Статистика розміру та ротації логів для кожного застосунку |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Останні `tail` записів від найстаріших до новіших (типово 100) |
| `readLocalLaunchLogs({app, ...})` | Читати локальні файли запуску stdout/stderr (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
повнотекстовим фільтром є `search`, а не `grep`, і `streamLogs` працює
через опитування — метод повертає сторінку, що закінчується поточним моментом,
і не тримає підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes` для перевірки зареєстрованої машини, перегляду історії її стану або керування її програмним забезпеченням. Порядок операцій дивіться в розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| ----------------- | ------ |
| Інвентаризація | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-мережа та телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Виправлення історичних даних (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Тренування доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм смужок безперервної роботи (uptime-bar), який вебзастосунок використовує
для відображення зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та shell, спільна для Console, CLI й локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні ідентифікатори запусків, згенеровані стороною виклику, використовують єдиний надійний контракт виконання. Усі методи вимагають `admin`; сесія людини повторно перевіряється на межі сервісу. Зміни мають зафіксувати намір в аудиті перед набуттям чинності.

| Метод | Дія |
| ----- | --- |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити перевірене визначення, зберігаючи його ID та історію запусків |
| `getPipeline({id, workspace?})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines(query?)` | Отримати список зареєстрованих визначень (необов’язковий запит пагінації/фільтрації) |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують свої поточні цілі, а запуски — цілі, зафіксовані під час прийняття. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Захопити перевірений запит одноразово або відновити наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити перевірену контрольну точку, зберігаючи виконану роботу та блокуючи невизначені ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без надсилання, зберігаючи узгодженість цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати й запустити через той самий контракт стабільного ID запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення керованого виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кроках і діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містить виводу кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити репетицію фізичного відновлення PostgreSQL та зафіксовані підтвердження |

Обмеження виконання, перевірку ревізій, скасування та відновлення після збоїв дивіться в розділі [Автоматизація Xec](./automation.md). Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Верифікований резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережені підтвердження встановлення та власника окремо від збереженого визначення. Дивіться [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованою пісочницею для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступна лише адміністраторам: вона захоплює декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок.
Вона повертає `refreshed` і `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою.
Операції перегляду `getTopology` і `getTopologyWorkspace` повідомляють джерело декларацій, час захоплення та попередження щодо покриття без імпорту коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція перегляду. Вона порівнює збережені хеші архівів і кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її аналог на вузлі — `OmnitronDaemon.inspectInstalledArtifacts({ names })` — приймає канонічні ключі інвентаря власника та допускає читачів-людей і автентифіковані сервісні ідентичності кластера. Обидві операції доступні лише для читання, обмежені та відсутні в опитуванні стану. Див. [свідчення релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція перегляду. Вона повертає перевірки передумов із мітками часу, заплановані зміни та явне неперевірене покриття без розгортання інфраструктури чи імпорту початкового завантаження застосунків. Імпортовані назви конфігурацій розв'язуються в ту саму область виконання, що й Start; звіт зберігає публічні назви проєкту та стека. Одночасні читачі спільно використовують поточну інспекцію. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу для кожного вузла.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки проєкту та топологія | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення отримувача | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передавання отримувача | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` і `migrateRelease` (лише для адміністраторів) перевіряють та виконують підготовлені локальні міграції релізу щодо збережених прив'язок PostgreSQL із журналами для кожної програми (відхиляються методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (лише для адміністраторів) прив'язує одноразові лічильники спроб контролера для відновлюваної відправки релізу, а `checkRelease`/`deployReviewedRelease` приймають `applicationChange` (`{ add }` або `{ returnOf }`) за умови `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступна лише адміністраторам. Без `review` вона попередньо переглядає локальне перезавантаження шлюзу з робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git щодо змонтованого робочого примірника та збереженого контейнера (`operation: 'reload'` або
`'adopt'`). Передання `retainedStop` (UUID v4 у нижньому регістрі для поточного завершеного зупинення `--keep-infrastructure` на вимкненому локальному стеку) перевіряє холодний шлюз робочого примірника без запуску застосунків (`savedStart: null`,
`launch: 'separate-review-required'`). Передання повернутого 64-символьного дайджесту SHA-256
`review` застосовує саме цей перехід і фіксує в аудиті
`project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо він присутній)
без запису локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидві лише для адміністраторів)
координують перевірене відновлення після відхиленого прямого завантаження шлюзу.
`reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий
селектор, поточне покоління обслуговування та докази відмови під орендою хоста, повертаючи
`{ gatewayReview }`. Передання `gatewayReview` до `retryPublishedApplications`
виконує одну повторну спробу лише для статики без повторного встановлення застосунків, зміни
селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи
назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочого простору.
Базове ім'я каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перш ніж
переміщувати проєкт до іншого каталогу релізів. Конфігурація перезавантажується з
нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін.
Використовуйте незмінний каталог релізів для оновлень; змінне символічне посилання `current` може
інакше призвести до розбіжності між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) контролюються роллю
`viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — роллю `operator`; CRUD-операції проєктів
(`addProject`, `updateProject`, `removeProject`) і CRUD-операції стеків
(`createStack`, `deleteStack`) — роллю `admin`. Цільові мутації (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) також вимагають ролі `admin`. Вони зберігають цільовий намір,
а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і
`stopStack({ project, stack, review?, keepInfrastructure? })` використовують однаковий строгий
булевий режим. Якщо параметр опущено або передано `false`, контейнери стека видаляються після зупинки
застосунків; `true` зберігає їх та їхнє володіння. Рядки, числа й `null`
є неприпустимими. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу
кластера; його перемикання робить перевірку недійсною. Підтверджена квитанція збереження фіксує
`keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`.
Публічне поле `stopOperation.keepInfrastructure` переносить вибраний режим через перезавантаження сторінки
та бекенду. Збереження залишає вибір релізу, але вимикає автоматичний
запуск застосунків, як і повна зупинка. Воно не додає шлях виконання лише для
адміністратора та не надає ролі `viewer` дозволу на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції для зашифрованих секретів.

| Метод | Дія |
| ----- | --- |
| `get({key})` | Розшифрувати й прочитати один секрет |
| `set({key, value})` | Зашифрувати й зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелічити ключі (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати й зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди контролюється роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (сервіс-до-сервісу, використовується в
кластерному режимі).

| Метод | Дія |
| ----- | --- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Забрати дані синхронізації, що очікують |
| `issueAlertDrill()` | Поставити в чергу позначений тестовий інцидент на воркері для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати свідчення воркера для вихідного тікета. Обидва методи навчань вимагають `service_role`. |
| `ackDrained({ids, receipt?})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісна ідентичність |
| `acknowledgeReconciliation({proofs})` | Звірити збережені свідчення з прив'язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтвердити вичитаний пакет або звірити історичні свідчення. Адміністратори перевіряють і виправляють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. За замовчуванням виконується перевірка. Для виправлення передайте `restore: true`. Контролер прив'язує кожен пакет до його автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Реплікація в робочому середовищі використовує автентифіковане mesh-з'єднання ведучого вузла для отримання
пакетів `drainBuffer` із кожного підлеглого вузла. Ведучий вузол поглинає пакет перед викликом
`ackDrained`; записи, що очікують, залишаються доступними для повторної спроби до підтвердження.
Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи журналюються як
помилки та підтверджуються явно.

Під час діагностики реплікації перевіряйте записи в очікуванні, останнє
підтвердження, доступність вузла та журнали mesh.
Недоступне значення означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Дія |
| ----- | --- |
| `getSnapshot({ fresh?, section? }?)` | ЦП хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує одного спільного збору, коли кешований знімок застарів; передайте `{ fresh: true, section: 'disks' }` для легковагового `DiskSnapshot`. |

Вебзастосунок використовує цей метод для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Дія |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляції для авторизованих читачів і машинних вузлів на майстер-вузлі |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID перевірки, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Верифікація прив'язаної перевірки, очищення вибраних таблиць і фіксація квитанції аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Воркери використовують автентифікований протокол `OmnitronSync` для реплікації
журналів і метрик; контролер підтверджує зафіксовані дані (див.
[докази реплікації](./cluster.md)).

Операції скидання вимагають контролера PostgreSQL з увімкненим сховищем аудиту
(воркери/підлеглі вузли та демони лише на SQLite відхиляють їх). Кожна перевірка
прив'язана до `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`)
викликача та ідентифікатора бази даних/таблиці (`oid` і `pg_relation_filenode`),
стає недійсною через 120 секунд і витрачається до початку виконання запиту до бази даних.

Спільні DTO та валідатори типів часу виконання експортуються з
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`.
Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) і
[Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь у кластері. Зареєстрований контролер додатково повідомляє про свою оренду (lease) PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, довговічна епоха, актуальність оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локальне пониження ролі та звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або службової ідентичності
площини керування. Пониження ролі вимагає прав адміністратора. Колишні
анонімні методи голосування та пульсу (heartbeat) видалено. Спостереження за орендою
не є захисним бар'єром для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити розподілених трасувань.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати групу спанів |
| `getTrace({traceId})` | Одне трасування |
| `queryTraces(filter)` | Фільтрація за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Виведена топологія викликів сервісів |

## Підсумок ролей авторизації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспекція лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл і масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, вимкнення, секрети, зміна ролей |
| анонімний   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть вимагати різних ролей:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача
  (`@Public({ auth: true })`), працюючи з власною ідентичністю викликача
  — без обмеження правами адміністратора.
- `OmnitronProject.listProjects` доступний для `viewer`;
  `OmnitronProject.startStack` — для `operator`; `OmnitronProject.deleteStack`
  — для `admin`.

## Запити до сервісу з вашого коду {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Той самий код працює з віддаленим демоном, якщо замінити URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні
допоміжні утиліти площини керування, зокрема `isLostRpcAcknowledgement` (розрізняє
неоднозначну втрату транспортного зв'язку та підтверджене відхилення RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` і
`projectStarterOptions`.

### Оголошення початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження повинен приймати запити зі зміщеним зсувом порту,
відкладаючи фонові завдання з побічними ефектами до явної перевірки,
експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Воно
відфільтровує суто фонові модулі без портів прослуховування або відкритої топології,
застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб читачі метаданих та
звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик методів змінювання стану через публічну площину TCP без
  RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише
  за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з резервної копії)
  можуть виконуватися хвилинами — віддавайте перевагу патерну «запустив і забув»
  (запустіть виконання; опитуйте статус) замість тривалого утримання RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй черзі вихідних повідомлень (outbox). Відстежуйте доставку через зареєстрований вузол і його квитанції збереження.
- **Ставлення до `OmnitronSync` як до публічного API.** Це внутрішній механізм взаємодії
  між демонами. Його формат може змінюватися між релізами без
  попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає методи `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` і
`deployments`. Оператори можуть використовувати `previewTests` для перегляду вибірки тестів на
запитаній ревізії проєкту перед запуском збірки. Метод `prune` (лише для адміністратора) приймає
необов'язкову область дії `project`, захищає активні вибори стеків (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` і докази воркерів чи
споживачів) разом з історією аудиту, відхиляє застарілий параметр `apply: true` та вимагає
64-символьний шістнадцятковий дайджест `review`, повернутий під час попереднього перегляду, перед видаленням артефактів. Виконання збірки та стан артефактів відокремлені від історії розгортань.
Див. [Релізи та верифікація](./releases.md) щодо робочого процесу.

`OmnitronAudit` надає методи `available` і `list`, обидва доступні лише адміністраторам.
Перевіряйте доступність перед тим, як інтерпретувати порожній результат як доказ того, що жодних
операцій не відбувалося. Журнал аудиту фіксує, хто запитував зміни площини керування
та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до Console](./access.md) щодо транзакцій, аудиту та відкликання сесій.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння сесіями, перевірки хоста та обмеженого бінарного вводу-виводу. Обидва сервіси зареєстровані на майстер-вузлі; це не API для керування користувачами застосунку.

## Додаткові методи сервісів демона {#additional-daemon-service-methods}

| Сервіс | Публічні методи |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Сервіси файлового робочого простору {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Обмеження ролі |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адміністратор + активна людська сесія / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована службова ідентичність mesh-мережі |

`OmnitronFiles` — це API адміністратора лише на майстер-вузлі: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; операції змінювання та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode.invoke` працює на кожному вузлі та приймає типізований файловий протокол v1 лише від автентифікованих службових вузлів площини керування. Він реалізує доступ до ОС, приватне проміжне збереження (staging) і довговічні квитанції запису. Це не проксі-сервер RPC для браузера чи застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють право власності та допуск перед застосуванням ефекту. Їхні довговічні
квитанції доступні контролеру після переривання транспортного зв'язку.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL
за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегуючи ізоляцію
записувачів (writer fencing) і довговічне збереження результатів незалежному локальному
сервісу Unix-сокета отримувача `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково
надає `markNotificationsRead` (і `inboxFor` для `notifications`) поряд із
`OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій прочитання приватної
скриньки через Netron (`daemon.inbox_changed`). Операції змінювання контейнерів у
`OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб
застаріла дія не могла вплинути на повторно створений контейнер. Див.
[Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
