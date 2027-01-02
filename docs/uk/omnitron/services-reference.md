---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон — назви, методи, ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Довідник сервісів {#services-reference}

Знайдіть ідентифікатор сервісу та кількість публічних методів для [проіндексованого вихідного коду](../reference/api-index.mdx) нижче. Ролі, обмеження транспорту та увімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол-учасник (peer) використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях
на вашу окремо отриману локальну копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Дивіться
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | зчитування для площини керування (статус); локальний адміністратор Unix (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (ефективні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія користувача / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (зчитування + власні підтвердження прочитання) + operator (зміна даних) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 з автентифікацією) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (зчитування) + admin (зміна даних) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Зчитування для viewer, інвентар та призупинення розміщення для operator (`drainNode`/`resumeNode`), виведення з експлуатації в офлайн для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графи та подають пропозиції для кімнат. Адміністратори керують активаціями, доставками та підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє підтвердження отримання контролера-одержувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Ідентичність зареєстрованого сервісу та допуск передачі для перевірки вузла-учасника (peer probe) і підтвердження отримання. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Інвентар і спостереження за сховищем для viewer, керування контейнерами для operator, допуск сховища та запобіжники відхилення для площини керування, обмежені дії на хості та шлюзі |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів до журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Інвентар для viewer, операції з пакетами для operator, відновлення, тренування, системні переходи, повторна валідація підготовки та оновлення пар користувач-менеджер Linux для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або доказ, специфічний для церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія користувача / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Зчитування та перевірки зупинки для viewer; життєвий цикл, перевірки запуску та перевірки релізів для operator; адміністратор керує реєстраціями, перевірками хоста/міграції/розміщення, локальними перезавантаженнями шлюзу, підготовленими міграціями релізів, перевіреними адитивними міграціями PostgreSQL і протоколом одержувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентар для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати, інструменти в межах ходу та локально підключені адаптери для operator. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Зчитування площини керування, обмежене відновлення та тренувальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (зчитування); operator/admin (приймання трасувань) |

Участь у кластері надається на контролерах, воркерах та автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | зчитування з автентифікацією та складання повноважень адміністратором |

А також базовий супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — дивіться [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає захищений ролями фасад метрик та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Зчитування для viewer/площини керування (зокрема `getStorageStatus`); `flush` для operator/площини керування; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` та `ready`, 5 детальних методів вимагають доступу зчитування до площини керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він звітує про виявлену доступність як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують форму `Omnitron<Subsystem>` у стилі PascalCase без
суфікса версії. `Health@1.0.0` є винятком, і його не збираються
перейменовувати: цей ідентифікатор є власною версійованою формою Netron, оголошеною
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тому Omnitron не може його змінювати. Запитуйте його разом із
суфіксом.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується помилкою, демон записує в журнал ідентифікатори, які в нього є.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність назви в цьому списку не є доказом того, що це сервіс демона, а її відсутність
на цій сторінці не свідчить про прогалину.

Запитуйте сервіси через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок роблять саме це під капотом. Типізовані клієнтські
інтерфейси для сервісів демона публікуються з
`@omnitron-dev/omnitron/dto/services` (зокрема `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
та інші); приватні внутрішні IPC-сервіси демона/охоронця (guardian) на виділених локальних
Unix-сокетах (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) не надаються на публічній шині демона.

## Огляд кожного сервісу {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Повні типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts` та типах із `src/shared/dto/`, які цей файл імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставлення для визначених оператором порогів (метрика перевищує значення, аварійне завершення застосунку N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Частково оновити правило (необов’язковий параметр `expectedRevision` захищає від одночасного редагування) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` з необов’язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId})` | Позначити як підтверджене (особа, яка підтверджує, визначається з автентифікованого сеансу) |
| `getActiveAlerts({limit?, inboxFor?})` | Поточні активні, нерозв’язані сповіщення (передайте `inboxFor`, щоб спроєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти позначки прочитання вхідних сповіщень для конкретного користувача (`viewer`+) |
| `getSummary()` | Агрегована кількість (відкриті / підтверджені / розв’язані) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сеансами, видача JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сеанс; повертає JWT + ідентифікатор сеансу |
| `validateToken({token})` | Перевірити JWT; повертає claims |
| `validateSession({sessionId})` | Перевірити ідентифікатор сеансу |
| `refreshSession({sessionId})` | Поновити термін дії сеансу |
| `signOut({sessionId})` | Завершити сеанс |
| `getActiveSessions()` | Отримати список власних активних сеансів ініціатора виклику |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` та
`signOut` мають доступ `allowAnonymous` (обліковими даними є ідентифікатор
сеансу або токен). `getActiveSessions` і `changePassword` позначені
`@Public({ auth: true })` — їх може викликати будь-який автентифікований
ініціатор виклику для роботи з власною ідентичністю (без обмеження роллю адміністратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання, відновлення та планування для баз даних.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Одноразове резервне копіювання однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Створити резервну копію `storage-objects` (явний bucket) або `tor-keys` одного стеку |
| `createAllBackups(...)` | Створити резервну копію кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повне резервне копіювання включно зі станом поза базами даних |
| `listBackups({database?})` | Список доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Ефективний бюджет передавання даних баз даних, результати виконання за розкладом, наступні запуски та покриття стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Незавершені квитанції резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо вона відсутня |
| `cancelOperation({id, revision})` | Запитати скасування точної перевіреної ревізії операції |
| `reconcileOperation({id, revision})` | Оглянути збережені докази виконання після втрати володіння з боку бекенду; ніколи не відтворює дію повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нове резервне копіювання, зберігаючи невідомий результат і обмеження на відновлення; доступно з версії 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; будь-яка мутація потребує ролі `admin`.

Ідентифікатор операції визначає одну спробу;
його повторне використання не запускає резервне копіювання чи відновлення повторно. Перед скасуванням або узгодженням прочитайте останню квитанцію:
змінена ревізія відхиляється. Скасування може повернути `cancelling` або `unknown`, поки завершення не підтверджено, і не
скасовує записи до бази даних, уже застосовані під час відновлення. Узгодження аналізує
зафіксований ресурс виконання; воно не може зробити висновок про успіх за відсутності процесу або
повторно відтворити непідтверджену операцію. Адміністративна перевірка фіксує автентифікованого суб’єкта
й точну ревізію; вона не сертифікує архів і не зупиняє виконавець. Дивіться
[перевірку невідомих резервних копій](./cli.md#backup-unknown-review), щоб дізнатися про допуск в онлайн-/офлайн-режимі
та вимогу сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для сумісності до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє запит: використовуйте робочий процес розгортання релізу/стеку |
| `rollback({app, deployedBy?})` | Відхиляє запит до будь-якої зміни стану; виберіть попередній реліз через робочий процес стеку |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є доказом наявності артефактів |
| `listDeployableApps()` | Порожній список: не встановлено жодного виконавця артефактів на рівні окремого застосунку |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ реалізованого викату.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей, керованих Omnitron, через Docker та SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується на неї для
отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Видалити підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи допускають переглядачів. Публікація є внутрішньою операцією демона.

Типізовані константи каналів і корисні навантаження подій експортуються з
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — зокрема `DAEMON_EVENTS.INBOX_CHANGED` =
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

Міжвузлові операції флоту: реєстрація вузлів, переведення в режим осушення (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Оглянути один вузол |
| `getSummary()` | Агрегований стан / лічильники |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Встановити утримання розміщення кінцевих точок (`{ success, drainRevision }`); запущені процеси продовжують працювати |
| `resumeNode({nodeId, drainRevision})` | Зняти утримання розміщення, коли вузол має свіжий сигнал активності (`<= 30s`) і відповідний `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Зняти утримання розміщення на вузлі поза мережею та позначити його як офлайн (`admin`) |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
оновлення інвентарю та утримання розміщення (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) —
ролі `operator`; `releaseOfflineNode` потребує ролі `admin`. Планувальник фіксує локальну життєздатність відносно власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки стану — виконує перевірки HTTP / TCP / БД за запитом.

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
| `listContainers({owner?}?)` | Усі керовані контейнери (необов’язковий фільтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Оглянути наявну інфраструктуру стеку для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або оглянути інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, журналів чи облікових даних |
| `selectGatewayModule` | Перевірити та вибрати перевірений модуль Lua на збереженому шлюзі під зупинкою отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати володіння вхідним трафіком або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Оглянути запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити вхідний трафік власника з перевіркою покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення, використовуючи очікуване покоління |
| `recoverHostIngress` | Відновити перервану публікацію вхідного трафіку |
| `observeStorage` / `storageActivity` | Прочитати локальні запаси сховища, обмеження монтування (`readyDecline?`) та активні/призупинені пакетні резервування сховища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Оглядати, захищати відхилення без підтвердження, резервувати, надсилати й врегульовувати обмежені пакетні квитки сховища контролера (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` приймає необов’язкові ідентифікатори знімків `declineId` і `headroom` (`StorageStatusRequest`) та повертає `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` і `declineAfterMs`; `guardStorageDecline` запобігає тому, щоб застарілий контролер прийняв другий запис після відхилення без підтвердження; підтримує `observedSettlement: true`, прив’язку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свіже післязаписне `settleStorage({ ticket, outcome, snapshot?, recovery? })` та незапитане відкликання через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Переглядачі можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів
потребують ролі оператора або адміністратора. Дані для підключення, розгортання інфраструктури,
інспектування хоста та вибір шлюзу допускають операторів, адміністраторів і автентифіковані
машини. Налаштування вхідного трафіку, відкат перехоплення та відновлення вимагають ролі `admin`
або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Отримати список подів |
| `getPod({name, namespace?})` | Отримати один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки журналів |
| `listDeployments({namespace?})` | Отримати список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Поступовий перезапуск |
| `listServices({namespace?})` | Отримати список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується командою `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити та потокове читання журналів.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Відфільтрувати журнали |
| `getLogStats()` | Статистика розміру та ротації журналів за застосунками |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і заповненість буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Останні `tail` записів, від найстаріших до новіших (типово 100) |
| `readLocalLaunchLogs({handles, ...})` | Посторінкове читання локальних для отримувача рядків бази даних `logs` (`nodeId IS NULL`) для підтверджених дескрипторів і вікна запуску (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
повнотекстовий фільтр називається `search`, а не `grep`, і `streamLogs` працює
через опитування — він повертає сторінку, що закінчується поточним моментом,
а не утримує відкриту підписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевіряти зареєстровані машини, переглядати історію їхнього стану або керувати їхнім програмним забезпеченням. Порядок операцій наведено в розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Інше | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-мережа та телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Відновлення історії (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Тренування доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системна доставка й активація | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Оновлення пар керування користувачами (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (відкриває `preflightSelectionRevision` у `KernelRolloutTarget`) |

Містить механіку смуг часу безперервної роботи, яку вебзастосунок використовує
для відображення зелених, жовтих і червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec і командної оболонки, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні згенеровані клієнтом ідентифікатори запусків мають єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Мутації мають записувати намір аудиту до набуття чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити переглянуте визначення зі збереженням його ID та історії запусків |
| `getPipeline({id, workspace?})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines(query?)` | Отримати список зареєстрованих визначень (необов'язковий запит пагінації/фільтрації) |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують свої поточні цілі, а запуски — цілі, зафіксовані під час приймання. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Одноразово захопити переглянутий запит або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити з переглянутої контрольної точки, зберігаючи виконану роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без відправлення, зберігаючи конвергенцію цілей або невідомий результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати й запустити за тим самим контрактом стабільного run-ID |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися керованого виконання, повернувши `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Один запуск з обмеженим покроковим виводом, полем `remoteOutcome?: 'completed' \| 'unconfirmed'` і діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містить виводу кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити репетицію фізичного відновлення PostgreSQL та її зафіксовані докази |

Обмеження виконання, перевірка ревізій, скасування й відновлення після збоїв описані в розділі [Автоматизація Xec](./automation.md). Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Перевірений резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережені дані про встановлення та докази власника окремо від збереженого визначення. Дивіться [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованою пісочницею для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Метод `refreshTopologyMetadata({ project, stack? })` доступний лише адміністраторам: він захоплює декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Він повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Операції перегляду `getTopology` та `getTopologyWorkspace` повідомляють джерело декларації, час захоплення та попередження про покриття без імпорту коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція перегляду (`viewer`). Вона порівнює збережені хеші архівів і кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збирання фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає читачів-людей і автентифіковані сервісні ідентичності кластера. Обидві операції працюють лише на читання, обмежені за ресурсами та відсутні в опитуванні стану. Див. [підтвердження релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція перегляду (`viewer`). Вона повертає перевірки передумов із позначками часу, заплановані зміни та явне неперевірене покриття без розгортання інфраструктури чи імпорту коду початкового завантаження застосунків. Імена імпортованої конфігурації розв'язуються в ту саму область виконання, що й Start; звіт зберігає публічні імена проєкту та стека. Одночасні запити на читання спільно використовують перевірку, що вже виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу на кожному вузлі.

| Категорія методів | Методи |
| --------------- | ------- |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки та топологія проєкту | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільова робоча область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стека | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення на вузлі-отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передача на вузлі-отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` та `migrateRelease` (лише для адміністраторів) перевіряють і запускають підготовлені локальні міграції релізу для збережених прив'язок PostgreSQL із журналами для кожної програми (відхиляються методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (лише для адміністраторів) прив'язує одноразові лічильники спроб контролера для відновлюваного розсилання релізу, `checkRelease`/`deployReviewedRelease` приймають `applicationChange` (`{ add }` або `{ returnOf }`) при `infrastructure: 'preserve'`, а `stackMaintenance` додатково підтримує перевірені дії обслуговування пар користувачів `'review' | 'hold' | 'verify' | 'release'` із `userHold` (повертаючи `UserMaintenanceReceipt` і `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступний лише адміністраторам. Без `review` він формує попередній перегляд перезавантаження шлюзу з локального робочого дерева
для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git
відносно змонтованого робочого дерева та збереженого контейнера (`operation: 'reload'` або
`'adopt'`). Передавання `retainedStop` (UUID v4 у нижньому регістрі поточної
завершеної зупинки з `--keep-infrastructure` на вимкненому локальному стеку) перевіряє «холодний»
шлюз робочого дерева без запуску застосунків (`savedStart: null`,
`launch: 'separate-review-required'`). Передавання повернутого 64-символьного дайджесту SHA-256
`review` застосовує саме цей перехід і записує в аудит подію
`project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо він присутній)
без фіксації локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` та `retryPublishedApplications` (обидва лише для адміністраторів)
координують перевірене відновлення після відхиленого прямого завантаження шлюзу.
`reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий
селектор, обслуговуване покоління та докази відмови під блокуванням хоста (host lease), повертаючи
`{ gatewayReview }`. Передавання `gatewayReview` у `retryPublishedApplications`
виконує одну повторну спробу лише для статичних ресурсів без повторного встановлення застосунків, зміни
селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи
назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочої області.
Базове ім'я каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перед
перенесенням проєкту до іншого каталогу релізу. Конфігурація перезавантажується з
нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін.
Для оновлень використовуйте незмінний каталог релізу; інакше змінне символічне посилання `current` може
призвести до розбіжності між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають ролі
`viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — ролі `operator`; CRUD-операції з проєктами
(`addProject`, `updateProject`, `removeProject`) та стеками
(`createStack`, `deleteStack`) — ролі `admin`. Цільові мутації (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) також вимагають ролі `admin`. Вони зберігають цільовий намір,
а не виконувану конфігурацію розгортання. Див. [контракт робочої області](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і
`stopStack({ project, stack, review?, keepInfrastructure? })` поділяють той самий суворий
булевий режим. Якщо значення не задано або задано `false`, контейнери стека видаляються після зупинки
застосунків; `true` зберігає їх і право власності на них. Рядки, числа та `null` є
недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу
кластера; його зміна робить перевірку недійсною. Підтверджена квитанція збереження фіксує
`keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`.
Публічне поле `stopOperation.keepInfrastructure` зберігає вибраний режим під час перезавантаження сторінки
та бекенду. Збереження інфраструктури залишає чинним вибір релізу, але вимикає автоматичний
запуск застосунків, так само як і повна зупинка. Воно не додає шлях виконання лише для адміністратора
і не надає читачеві (`viewer`) прав на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD для зашифрованих секретів.

| Метод | Ефект |
| ------ | ------ |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Показати список ключів (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати та зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (сервіс-до-сервісу, використовується в
кластерному режимі).

| Метод | Ефект |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати дані синхронізації, що очікують |
| `issueAlertDrill()` | Поставити в чергу на воркері позначений тестовий інцидент для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для вихідного тікета. Обидва методи навчальної тривоги вимагають ролі `service_role`. |
| `ackDrained({ids, receipt?})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; ідентичність адміністратора або сервісу |
| `acknowledgeReconciliation({proofs})` | Врегулювати збережені докази за прив'язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають запити від адміністраторів та автентифікованих машин. Лише `service_role` може підтверджувати вивантажений пакет або врегульовувати історичні докази. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Перевірка є поведінкою за замовчуванням. Передайте `restore: true` для відновлення. Контролер прив'язує кожен пакет до його автентифікованого з'єднання з вузлом. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Продакшн-реплікація використовує автентифіковане mesh-з'єднання майстра для отримання
пакетів `drainBuffer` із кожного підлеглого вузла. Майстер приймає пакет перед викликом
`ackDrained`; записи, що очікують, залишаються доступними для повторної спроби до моменту підтвердження.
Відхилені записи залишаються в очікуванні. Назавжди відкинуті записи журналюються як
помилки й підтверджуються явно.

Під час діагностики реплікації перевірте записи, що очікують, останнє
підтвердження, доступність вузлів і журнали mesh-мережі.
Недоступне значення показника означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Ефект |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | Процесор хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує на один спільний збір даних, коли кешований знімок застарів; передайте `{ fresh: true, section: 'disks' }` для легковагого `DiskSnapshot`. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Ефект |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляції для авторизованих читачів і машинних вузлів на master |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID перевірки, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного підтвердження, очищення вибраних таблиць і фіксація квитанції аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Робочі вузли використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик; контролер підтверджує зафіксовані дані (див. [підтвердження реплікації](./cluster.md)).

Операції скидання вимагають контролер PostgreSQL з увімкненим сховищем аудиту (робочі вузли/slave-вузли та демони, що працюють лише з SQLite, відхиляють їх). Кожне підтвердження (`review`) прив'язане до `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) викликача та ідентифікатора бази даних/таблиці (`oid` і `pg_relation_filenode`), втрачає чинність через 120 секунд і витрачається до початку виконання операції в базі даних.

Спільні DTO та перевірки типів часу виконання експортуються з `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`. Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) та [Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, робочі вузли та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду (lease) PostgreSQL.

| Метод | Ефект |
| --- | --- |
| `getClusterState()` | Повноваження, причина, тривала епоха (durable epoch), актуальність оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локальне пониження ролі та звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або ідентичності сервісу площини керування. Операція `stepDown` вимагає прав адміністратора. Колишні анонімні методи голосування та heartbeat були видалені. Спостереження оренди не є бар'єром (fence) для віддалених ефектів; див. [координація кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити розподіленого трасування.

| Метод | Ефект |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати пакет спанів |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Огляд ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспектування лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл і масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, завершення роботи, секрети, зміна ролей |
| анонімний   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесій |

Методи одного й того самого сервісу можуть відрізнятися за необхідною роллю:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача
  (`@Public({ auth: true })`), працюючи з власною ідентичністю викликача
  — без обмеження лише для адміністратора.
- `OmnitronProject.listProjects` вимагає роль viewer;
  `OmnitronProject.startStack` — operator; `OmnitronProject.deleteStack`
  — admin.

## Виконання запитів до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном, якщо замінити URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні допоміжні утиліти площини керування, зокрема `isLostRpcAcknowledgement` (яка розрізняє неоднозначну втрату транспорту та підтверджене відхилення RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` та `projectStarterOptions`.

### Оголошення початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження має приймати запити зі зміщеним портом, відкладаючи фонові завдання з побічними ефектами до явної верифікації, експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` із `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Вона відфільтровує суто фонові модулі без портів прослуховування або відкритої топології, застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб читачі метаданих та звичайні власники процесів не могли випадково запустити відкладені робочі процеси.

## Антипатерни {#anti-patterns}

- **Виклик мутуючих методів через публічну TCP-площину без RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з резервної копії) можуть виконуватися хвилинами — надавайте перевагу патернам «запустити й забути» (запустити завдання; опитувати статус) замість тривалого утримання RPC-виклику.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані робочі вузли зберігають записи реплікації у своїй вихідній черзі (outbox). Контролюйте доставку через зареєстрований вузол і його квитанції збереження.
- **Ставлення до `OmnitronSync` як до публічного API.** Це внутрішній механізм взаємодії між демонами. Його структура може змінюватися між релізами без попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та `deployments`. Оператори можуть використовувати `previewTests` для перегляду вибірки тестів на запитаній ревізії проєкту перед запуском збирання; як `projectCommit`, так і `testBase` приймають повні 40-символьні SHA-1 або 64-символьні SHA-256 Git OID у нижньому регістрі та повинні використовувати однаковий формат об'єктів. `prune` (лише для адміністратора) приймає необов'язкову область `project`, захищає активні вибори стеків (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а також підтвердження робочих вузлів або споживачів) разом з історією аудиту, відхиляє застаріле поле `apply: true` і вимагає 64-символьний шістнадцятковий дайджест `review`, повернутий попереднім переглядом, перед видаленням артефактів. У типовому приватному сховищі релізів контролера (коли `OMNITRON_RELEASES_DIR` не задано і немає активних або поставлених у чергу збирань) підтверджені розгортання застосунків також автоматично виводять з обігу застарілі архіви застосунків, на які немає посилань, зберігаючи водночас цілі для відкату, шляхи шлюзу `statics/`, ідентичність маніфесту та журнали підготовки (записуючи записи аудиту `release.retention.archived` або `release.retention.deferred`). Виконання збирань і стан артефактів відокремлені від історії розгортань. Процес описано в розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає `available` і `list`, обидва доступні лише адміністраторам. Перевіряйте доступність перед тим, як інтерпретувати порожній результат як доказ того, що жодної операції не відбувалося. Журнал аудиту фіксує, хто запитував зміни в площині керування та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до Console](./access.md) щодо транзакцій, аудиту та відкликання доступу.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння, перевірки хостів та обмеженого бінарного вводу-виводу. Обидва сервіси зареєстровані на master; це не API керування користувачами застосунку.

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

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адміністратор + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | автентифікована сервісна ідентичність у mesh-мережі |

`OmnitronFiles` — це API адміністратора, доступне лише на master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode` працює на кожному вузлі та надає `invoke` (типізований файловий протокол v1 для доступу до ОС, приватного проміжного збереження та надійних квитанцій запису) і `confirmArchiveRetirement` (сповіщення отримувача лише на slave-вузлах, що підтверджує виведені з обігу архіви передавання після підтвердженого просування релізу) виключно для автентифікованих сервісних вузлів площини керування (`service_role`). Це не проксі-сервер RPC для браузера чи застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передавання керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані. `stopStack` та `resumeInstalledStack` координують їх від імені оператора. Вузли перевіряють право власності та допуск перед застосуванням ефекту. Їхні надійні квитанції доступні контролеру після переривання транспорту.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегуючи блокування записувача (writer fencing) і надійне збереження результатів незалежному локальному сервісу отримувача `OmnitronPreservedDataOwner` на Unix-сокеті (`serveMigrationDataOwner` з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково надає `markNotificationsRead` (і `inboxFor` у `notifications`) поряд з `OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій про прочитання приватних вхідних повідомлень через Netron (`daemon.inbox_changed`). Мутації контейнерів у `OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб застаріла дія не могла вплинути на повторно створений контейнер. Див. [Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
