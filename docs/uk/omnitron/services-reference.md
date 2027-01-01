---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які відкриває демон — назви, методи та ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Довідник сервісів {#services-reference}

Дізнайтеся ідентифікатор сервісу та кількість публічних методів для [індексованого вихідного коду](../reference/api-index.mdx) нижче. Ролі, обмеження транспорту та увімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол-партнер використовують різні сервіси для перевірки передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях
на ваш окремо отриманий вихідний код Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції щодо отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типове) |
| ---- | ------------------------------ | ------ | ---------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання на рівні control-plane (статус); локальний адміністратор Unix (керувальна адреса та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (фактичні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія користувача / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні підтвердження прочитання) + operator (зміна) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішаний доступ (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміна) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Читання для viewer, інвентаризація та утримання розміщення для operator (`drainNode`/`resumeNode`), офлайн-вивільнення для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графи та надсилають пропозиції кімнат. Адміністратори керують активаціями, доставками та підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє підтвердження контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для зондування вузла-партнера й підтвердження. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Інвентаризація та спостереження за сховищем для viewer, керування контейнерами для operator, допуск сховища control-plane, обмежені дії на хості та шлюзі |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів до журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Інвентаризація для viewer, операції з пакетами для operator, відновлення, тренування та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або специфічний для церемонії доказ. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія користувача / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Читання та перегляд для viewer, запуск/зупинка для operator; адміністратор керує реєстраціями, перезавантаженнями локального шлюзу, підготовленими міграціями релізів, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентаризація для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор інстансу через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії оператора в кімнаті, інструменти в межах ходу та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання control-plane, обмежене відновлення та тренувальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері відкрита на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------------------ | ------ | ------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень адміністратором |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | --------------------- | ------ | ------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішаний доступ — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон відкриває свій захищений ролями фасад метрик та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | --------------------- | ------ | ------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer/control-plane (включно з `getStorageStatus`); `flush` для operator/control-plane; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` і `ready`, 5 детальних методів потребують доступу на читання control-plane |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він повідомляє про виявлену відкритість як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують формат PascalCase `Omnitron<Subsystem>` без
суфікса версії. `Health@1.0.0` є винятком, і його не збираються
перейменовувати: цей ідентифікатор є власною версіонованою формою Netron, оголошеною
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тому omnitron не може його змінювати. Робіть запити до нього із зазначенням
суфікса.

## Що містить `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується невдачею, демон записує до журналу ідентифікатори, які в нього є.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність імені в цьому списку не свідчить про те, що це сервіс демона, а його відсутність
на цій сторінці не свідчить про прогалину.

Звертайтеся до сервісів через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок роблять саме це під капотом. Типізовані клієнтські
інтерфейси публікуються з підшляху `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); інші сервіси можна запитувати
без типізації через `queryInterface(serviceId)`.

## Зведення за сервісами {#per-service-summary}

Кожен підрозділ перелічує методи, які ви можете викликати напряму. Повні
типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts`
та типах із `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для визначених оператором порогів (метрика
перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ----- | --- |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від одночасних змін) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` з необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts({limit?, inboxFor?})` | Активні, невирішені сповіщення на цей момент (передайте `inboxFor`, щоб спроєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти підтвердження прочитання вхідних сповіщень для конкретного користувача (`viewer`+) |
| `getSummary()` | Агрегована кількість (відкриті / підтверджені / вирішені) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ----- | --- |
| `signIn(credentials)` | Почати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає claims |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Подовжити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Отримати список власних активних сесій того, хто викликає |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` і
`signOut` усі мають `allowAnonymous` (ідентифікатор сесії / токен є
обліковими даними). `getActiveSessions` і `changePassword` мають
`@Public({ auth: true })` — будь-який автентифікований викликач працює
зі своєю власною ідентичністю (без обмеження роллю admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ----- | --- |
| `createBackup({database, compress?, operationId?})` | Одноразова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зберегти `storage-objects` (явний бакет) або `tor-keys` одного стеку |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія, включно зі станом поза базою даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати регулярне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Кожен налаштований розклад |
| `getBackupStatus()` | Фактичний бюджет передачі баз даних, результати розкладу, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Очікувані квитанції резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо вона відсутня |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точної перевіреної ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати володіння бекендом; ніколи не відтворювати дію повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Записати рішення адміністратора дозволити нове резервне копіювання зі збереженням невідомого результату та обмеження на відновлення; доступно з версії 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; кожна зміна потребує ролі `admin`.

Ідентифікатор операції визначає одну спробу;
його повторне використання не запускає резервне копіювання або відновлення знову. Прочитайте останню квитанцію
перед скасуванням або узгодженням: змінена ревізія відхиляється. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
скасовує записи до бази даних, уже застосовані під час відновлення. Узгодження спостерігає за
зафіксованим ресурсом виконання; воно не може виснувати успіх через відсутній процес або
повторно відтворити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого суб'єкта
та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див.
[перегляд невідомих резервних копій](./cli.md#backup-unknown-review) щодо онлайн/офлайн допуску
та вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для сумісності до застарілих записів операцій для окремих застосунків.

| Метод | Дія |
| ----- | --- |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє виклик: використовуйте робочий процес розгортання релізу/стеку |
| `rollback({app, deployedBy?})` | Відхиляє виклик до будь-яких змін; оберіть попередній реліз через робочий процес стеку |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є доказом наявності артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron у Docker та через SSH.

| Метод | Дія |
| ----- | --- |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані вузли через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ----- | --- |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи доступні для ролі переглядача. Публікація подій є внутрішньою функцією демона.

Типізовані константи каналів та корисні навантаження подій експортуються з
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — включно з `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, а також типами `DaemonEvent<T>` та `EventChannel`):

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

Міжвузлові операції з парком машин: реєстрація вузлів, виведення з експлуатації (drain), призначення ролей.

| Метод | Дія |
| ----- | --- |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Зведений стан справності / лічильники |
| `registerNode(registration)` | Додати вузол до парку |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Встановити блокування розміщення кінцевих точок (`{ success, drainRevision }`); запущені процеси продовжують працювати |
| `resumeNode({nodeId, drainRevision})` | Зняти блокування розміщення, якщо вузол має актуальний сигнал активності (`<= 30s`) і відповідний `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Зняти блокування розміщення на офлайн-вузлі та позначити його як офлайн (`admin`) |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
оновлення інвентарю та блокування розміщення (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) —
ролі `operator`; для `releaseOfflineNode` потрібна роль `admin`. Планувальник фіксує локальну життєздатність у власній реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні зонди справності — виконує перевірки HTTP / TCP / БД за запитом.

| Метод | Дія |
| ----- | --- |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis / тощо |
| `checkAll()` | Повний звіт про справність платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Підготовлений інвентар інфраструктури, керування контейнерами та вхідний трафік (ingress) на рівні хоста.

| Метод | Дія |
| ----- | --- |
| `getState()` | Повний стан інфраструктури (контейнери, змінні оточення, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначений хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Отримати останні рядки логів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити наявну інфраструктуру стеку для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, логів або облікових даних |
| `selectGatewayModule` | Перевірити та вибрати переглянутий Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на ingress або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевірками покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або скасувати перехоплення з використанням очікуваного покоління |
| `recoverHostIngress` | Відновити перервану публікацію ingress |
| `observeStorage` / `storageActivity` | Прочитати локальні запаси сховища, обмеження монтування та активні/призупинені резервування пакетів сховища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Перевірити, зарезервувати, надіслати та закрити обмежені тікети пакетів сховища контролера (`CONTROL_PLANE_ROLES`); підтримує `observedSettlement: true` у `StorageBatch`/`StorageReservation` та актуальне закриття після запису через `settleStorage({ ticket, outcome, snapshot? })` |

Переглядачі можуть читати інвентар і логи. Запуск, зупинка та видалення контейнерів
вимагають ролі оператора або адміністратора. Деталі підключення, підготовка інфраструктури,
інспектування хоста та вибір шлюзу доступні операторам, адміністраторам та автентифікованим
машинам. Налаштування ingress, відкат перехоплення та відновлення вимагають ролі `admin`
або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ----- | --- |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки логів |
| `listDeployments({namespace?})` | Список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Поступовий перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується командами `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до логів і потокове читання.

| Метод | Дія |
| ----- | --- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати логи |
| `getLogStats()` | Статистика розміру логів та ротації по кожному застосунку |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів та глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів від найстарішого до найновішого (типово 100) |
| `readLocalLaunchLogs({app, ...})` | Читати локальні файли запуску stdout/stderr (`service_role`) |

Команда `omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
фільтр повнотекстового пошуку називається `search`, а не `grep`, і `streamLogs` працює
за принципом опитування — він повертає сторінку, що завершується поточним моментом,
а не утримує відкриту підписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes` для перевірки зареєстрованої машини, перегляду історії її справності або керування її програмним забезпеченням. Порядок операцій див. у розділі [Доставка та відновлення для Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| ----------------- | ------ |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Історичне відновлення (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчальна тривога доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Пасивне відновлення стадій | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включає механізм шкали доступності (uptime-bar), який вебзастосунок використовує
для відображення зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та оболонки (shell), спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` та стабільні ідентифікатори запусків, згенеровані клієнтом, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Мутації повинні зафіксувати намір в аудиті перед набуттям чинності.

| Метод | Дія |
| ----- | --- |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити переглянуте визначення зі збереженням його ID та історії запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Показати список усіх зареєстрованих визначень |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують свої поточні цілі, а запуски — цілі, зафіксовані на момент допуску. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Отримати право на виконання переглянутого запиту один раз або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити з переглянутої контрольної точки, зберігаючи виконану роботу та блокуючи невизначені ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без диспетчеризації, зберігаючи конвергенцію цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ID запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення власного виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кожному кроку та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містить виводу кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити репетицію фізичного відновлення PostgreSQL та її зафіксовані докази |

Див. [Автоматизація Xec](./automation.md), щоб дізнатися про ліміти виконання, перегляд ревізій, скасування та відновлення після збоїв. Крок із `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Верифікований резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережувані докази встановлення та власника окремо від збереженого визначення. Див. [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є пісочницею для недовіреного коду агентів.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступний лише адміністратору: він захоплює оголошення початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Метод повертає `refreshed` і `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Для ролі перегляду `getTopology` і `getTopologyWorkspace` повідомляють джерело оголошення, час захоплення та попередження про покриття без імпорту коду початкового завантаження. Див. [покриття оголошень](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явна операція перегляду (`viewer`). Вона порівнює збережені хеші архівів і кількість байтів із каталогом релізів, звітує про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентаря власника й допускає як користувачів-читачів, так і автентифіковані сервісні ідентичності кластера. Обидві операції працюють лише для читання, мають обмежений обсяг і відсутні в опитуванні статусу. Див. [підтвердження релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операція перегляду (`viewer`). Вона повертає перевірки передумов із часовими мітками, заплановані зміни та явне неперевірене покриття без підготовки інфраструктури чи імпорту коду початкового завантаження застосунків. Імпортовані імена конфігурацій розв'язуються в ту саму область виконання, що й Start; звіт зберігає публічні імена проєкту та стека. Одночасні читачі спільно використовують поточну перевірку, що вже виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, керування володінням інфраструктурою та повзлові квитанції життєвого циклу.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки проєкту та топологія | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стека | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка й відновлення на отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передача на отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` і `migrateRelease` (лише для адміністратора) переглядають і запускають підготовлені локальні міграції релізу щодо збережених прив'язок PostgreSQL із поокремими журналами програм (відхиляються методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (лише для адміністратора) прив'язує одноразові лічильники спроб контролера для відновлюваної відправки релізу, а `checkRelease`/`deployReviewedRelease` приймають `applicationChange` (`{ add }` або `{ returnOf }`) за умови `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступний лише адміністратору. Без `review` він виконує попередній перегляд перезавантаження шлюзу локального робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git відносно змонтованого робочого дерева та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передання `retainedStop` (UUID v4 у нижньому регістрі поточної завершеної зупинки з `--keep-infrastructure` на вимкненому локальному стеку) перевіряє холодний шлюз робочого дерева без запуску застосунків (`savedStart: null`, `launch: 'separate-review-required'`). Передання поверненого 64-символьного дайджесту SHA-256 `review` застосовує саме цей перехід і записує подію аудиту `project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо його передано) без збереження локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидва лише для адміністратора) координують перевірене відновлення після відхиленого прямого завантаження шлюзу. `reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий селектор, обслуговуване покоління та докази відмови під орендою хоста, повертаючи `{ gatewayReview }`. Передання `gatewayReview` до `retryPublishedApplications` виконує одну повторну спробу лише для статичних ресурсів без перевстановлення застосунків, зміни селектора чи перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочого простору. Базова назва каталогу не вважається запитом на перейменування. Зупиніть активні стеки або стеки в стані запуску перед переміщенням проєкту в інший каталог релізів. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Для оновлень використовуйте незмінний каталог релізів; інакше змінне символічне посилання `current` може призвести до розбіжності між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) обмежені роллю `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — роллю `operator`; CRUD проєктів (`addProject`, `updateProject`, `removeProject`) та CRUD стеків (`createStack`, `deleteStack`) — роллю `admin`. Мутації цільової топології (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають ролі `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і `stopStack({ project, stack, review?, keepInfrastructure? })` використовують той самий суворий булевий режим. Якщо значення не задано або воно дорівнює `false`, контейнери стека видаляються після зупинки застосунків; значення `true` зберігає їх та їхнє володіння. Рядки, числа й `null` є недійсними. Цей режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його перемикання робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` переносить вибраний режим між перезавантаженнями сторінки та бекенду. Збереження інфраструктури зберігає вибір релізу, але вимикає автоматичний запуск застосунків — так само, як і повна зупинка. Воно не додає шляху виконання лише для адміністратора й не надає ролі `viewer` права на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції для зашифрованих секретів.

| Метод | Ефект |
| ----- | ----- |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Отримати список ключів (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати та зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (сервіс-до-сервісу, використовується в кластерному режимі).

| Метод | Ефект |
| ----- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати очікувані дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу позначений тестовий інцидент на воркері для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для вихідного тікета. Обидва методи навчальної тривоги вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити дані, які абонент надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісна ідентичність |
| `acknowledgeReconciliation({proofs})` | Узгодити збережені докази з прив'язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтверджувати отриману партію або узгоджувати історичні докази. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Перевірка є типовим режимом. Передайте `restore: true` для відновлення. Контролер прив'язує кожну партію до автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Виробнича реплікація використовує автентифіковане mesh-з'єднання головного вузла, щоб забирати партії `drainBuffer` із кожного підлеглого вузла. Головний вузол поглинає партію перед викликом `ackDrained`; очікувані записи залишаються доступними для повторної спроби до підтвердження. Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи журналюються як помилки й підтверджуються явно.

Під час діагностики реплікації перевіряйте очікувані записи, останнє підтвердження, доступність вузла та журнали mesh-мережі. Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Ефект |
| ----- | ----- |
| `getSnapshot({ fresh?, section? }?)` | CPU, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон хоста. Свіже читання очікує одного спільного збору, коли кешований знімок застарів; передайте `{ fresh: true, section: 'disks' }` для легкого `DiskSnapshot`. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Дія |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляції для авторизованих читачів і машинних вузлів на головному вузлі |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID підтвердження, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного підтвердження, очищення вибраних таблиць і фіксація квитанції аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик; контролер підтверджує зафіксовані дані (див. [докази реплікації](./cluster.md)).

Операції скидання вимагають контролер PostgreSQL із увімкненим сховищем аудиту (воркери/підлеглі вузли та демони лише з SQLite відхиляють їх). Кожне підтвердження прив'язується до `userId` і `sessionId` викликача, області дії `scope` (`'metrics' | 'logs' | 'both'`) та ідентичності бази даних/таблиці (`oid` і `pg_relation_filenode`), спливає через 120 секунд і споживається до початку виконання в базі даних.

Спільні DTO та перевірки типів під час виконання експортуються з `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`. Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) і [Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони звітують про свою участь. Зареєстрований контролер додатково звітує про свою оренду в PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, тривала епоха, свіжість оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локальне пониження статусу та звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або службової ідентичності площини керування. Пониження статусу вимагає ролі адміністратора. Колишні анонімні методи голосування та heartbeat було видалено. Спостереження оренди не є бар'єром (fence) для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Прийом та запит розподілених трасувань.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати кілька спанів |
| `getTrace({traceId})` | Одне трасування |
| `queryTraces(filter)` | Фільтрація за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Короткий огляд ролей автентифікації {#auth-role-recap}

| Роль | Учасники | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Інспекція лише для читання |
| `operator` | `operator`, `admin` | Життєвий цикл і масштабування |
| `admin` | лише `admin` | Довільне виконання, автоматизація, SSH, завершення роботи, секрети, зміна ролей |
| анонімний | будь-хто з доступом до сокета | `ping` і публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть відрізнятися за ролями:
- `OmnitronAuth.signIn` є анонімним; `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача (`@Public({ auth: true })`), працюючи з власною ідентичністю викликача — без обмеження лише для адміністраторів.
- `OmnitronProject.listProjects` має роль viewer; `OmnitronProject.startStack` — operator; `OmnitronProject.deleteStack` — admin.

## Запит до сервісу з вашого коду {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Той самий код працює з віддаленим демоном після заміни URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні допоміжні засоби площини керування, зокрема `isLostRpcAcknowledgement` (відрізняє неоднозначну втрату транспорту від підтвердженого відхилення RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` та `projectStarterOptions`.

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли ізольований артефакт початкового завантаження має приймати запити на зміщеному порту, водночас відкладаючи фонові завдання з побічними ефектами до явної перевірки, експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Він відфільтровує суто фонові модулі без портів прослуховування чи відкритої топології, застосовує `spec.portOffset` та ізолює перехоплювачі життєвого циклу, щоб читачі метаданих і звичайні власники процесів не могли випадково запустити відкладених воркерів.

## Антипатерни {#anti-patterns}

- **Виклик методів мутації через публічну площину TCP без RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з резервної копії) можуть виконуватися хвилинами — віддавайте перевагу патерну fire-and-forget (запустити виконання; опитувати статус) замість довго утримуваного RPC.
- **Надсилання неавтентифікованої телеметрії демону.** Керовані воркери зберігають записи реплікації у своїй вихідній черзі (outbox). Відстежуйте доставку через зареєстрований вузол та його квитанції збереження.
- **Трактування `OmnitronSync` як публічного API.** Це внутрішній механізм взаємодії між демонами. Його структура може змінюватися між релізами без попередження.

## Сервіси релізів і аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та `deployments`. Оператори можуть використовувати `previewTests` для перевірки вибірки тестів на запитаній ревізії проєкту перед запуском збірки. `prune` (лише для адміністраторів) приймає необов'язкову область дії `project`, захищає активні вибори стеків (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а також докази воркерів або споживачів) поряд з історією аудиту, відхиляє застаріле `apply: true` і вимагає 64-символьний шістнадцятковий дайджест `review`, повернутий його попереднім переглядом, перед видаленням артефактів. Виконання збірки та стан артефактів відокремлені від історії розгортання. Робочий процес див. у розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає `available` та `list`, обидва обмежені для адміністраторів. Перевіряйте доступність, перш ніж інтерпретувати порожній результат як доказ того, що жодна операція не виконувалася. Журнал аудиту фіксує, хто запитував зміни в площині керування та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до Console](./access.md) щодо транзакцій, аудиту та відкликання сесій.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння, перевірки хоста та обмеженого двійкового вводу/виводу. Обидва сервіси зареєстровані на головному вузлі; вони не є API для керування користувачами застосунку.

## Додаткові методи сервісів демона {#additional-daemon-service-methods}

| Сервіс | Публічні методи |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Сервіси файлового робочого простору {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Вимога до ролі |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована ідентичність сервісу mesh-мережі |

`OmnitronFiles` — це API адміністратора лише для головного вузла: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode.invoke` працює на кожному вузлі та приймає типізований файловий протокол v1 лише для автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватну проміжну підготовку (staging) та квитанції тривалого запису. Це не проксі-сервер RPC для браузера або застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування на стороні отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані. `stopStack` і `resumeInstalledStack` координують їх від імені оператора. Вузли перевіряють володіння та допуск перед застосуванням ефекту. Їхні тривалі квитанції доступні контролеру після переривання транспорту.

`OmnitronProject` також координує переглянуті адитивні міграції PostgreSQL через шість методів (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегуючи блокування записувачів та тривале збереження результатів незалежному локальному сервісу отримувача на Unix-сокеті `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково надає `markNotificationsRead` (і `inboxFor` у `notifications`) поряд із `OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій прочитання приватної скриньки через Netron (`daemon.inbox_changed`). Мутації контейнерів у `OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб застаріла дія не могла вплинути на повторно створений контейнер. Див. [Переглянуті адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Дивіться також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
