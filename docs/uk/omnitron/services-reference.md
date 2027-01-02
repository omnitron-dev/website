---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон: назви, методи та ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Довідник сервісів {#services-reference}

Нижче наведено ідентифікатори сервісів і кількість публічних методів для [проіндексованого вихідного коду](../reference/api-index.mdx). Ролі, транспортні обмеження та увімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол (peer) використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях
на вашу окремо отриману робочу копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання рівня керування (статус); локальний адміністратор Unix (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (чинні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія людини / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні сповіщення про прочитання) + operator (зміна стану) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 з автентифікацією) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміна стану) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | читання для viewer, інвентар і блокування розміщення для operator (`drainNode`/`resumeNode`), офлайн-звільнення для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | оператори попередньо переглядають графи й надсилають пропозиції кімнат; адміністратори керують активаціями, доставками та сповіщеннями про прочитання |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | адміністратор готує, запрошує, відкликає, доставляє та перевіряє сповіщення про отримання від контролера-отримувача |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | зареєстрована ідентичність сервісу та допуск передачі для зондування й отримання сповіщень від вузла (peer) |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | інвентар і спостереження за сховищем для viewer, керування контейнерами для operator, допуск сховища рівня керування, обмежені дії на хості та шлюзі |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | інвентар для viewer, операції з пакетами (bundle) для operator, відновлення, навчання, системні переходи й оновлення пар користувацького менеджера Linux для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | кожна операція перевіряє свою зареєстровану ідентичність, підпис або доказ, специфічний для церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія людини / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | читання та перегляди зупинки для viewer; життєвий цикл, перегляди запуску та перевірки релізів для operator; адміністратор керує реєстраціями, переглядами хоста/міграції/розміщення, локальним перезавантаженням шлюзу, підготовленими міграціями релізів, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | інвентар для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | адміністратор екземпляра через приватний локальний сокет Unix |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | дії в кімнаті для operator, інструменти в межах ходу й локально підключені адаптери |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | читання рівня керування, обмежене відновлення та навчальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері доступна на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та передача повноважень адміністратора (step-down) |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає захищений ролями фасад метрик та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | читання для viewer/рівня керування (включно з `getStorageStatus`); `flush` для operator/рівня керування; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` та `ready`, 5 детальних методів вимагають доступу на читання рівня керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він звітує про виявлену доступність як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують формат PascalCase `Omnitron<Subsystem>` без
суфікса версії. `Health@1.0.0` — це виняток, і його не планується
перейменовувати: цей ідентифікатор є власною версіонованою формою Netron, оголошеною в
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тому Omnitron не може його змінювати. Виконуйте запити до нього разом із суфіксом.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується невдачею, демон записує в журнал ідентифікатори, які в нього є.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поруч із власними сервісами демона.
Наявність імені в цьому списку не свідчить про те, що це сервіс демона, а його відсутність
на цій сторінці не свідчить про прогалину.

Запитуйте сервіси через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Саме це роблять «під капотом» CLI та вебзастосунок. Типізовані клієнтські
інтерфейси для сервісів демона публікуються з
`@omnitron-dev/omnitron/dto/services` (зокрема `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
та інші); приватні внутрішні IPC-сервіси демона й guardian на виділених локальних
сокетах Unix (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) не експонуються на публічній шині демона.

## Короткий огляд за сервісами {#per-service-summary}

Кожен підрозділ містить перелік методів, які ви можете викликати безпосередньо. Повні
типи параметрів і значень, що повертаються, дивіться в `src/services/<name>.rpc-service.ts`
та в типах із `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставлення для визначених оператором порогів (метрика
перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ----- | --- |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від одночасних змін) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` із необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId})` | Позначити як підтверджене (користувач, що підтверджує, визначається з автентифікованої сесії) |
| `getActiveAlerts({limit?, inboxFor?})` | Активні на цей момент, невирішені сповіщення (передайте `inboxFor` для проєктування стану прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти позначки прочитання у вхідних сповіщеннях користувача (`viewer`+) |
| `getSummary()` | Зведені лічильники (відкриті / підтверджені / вирішені) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ----- | --- |
| `signIn(credentials)` | Розпочати сесію; повертає JWT та ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає claims |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Подовжити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Отримати список власних активних сесій викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

Усі методи `signIn`, `validateToken`, `validateSession`, `refreshSession` і
`signOut` мають `allowAnonymous` (обліковими даними виступає ідентифікатор сесії
або токен). `getActiveSessions` і `changePassword` позначені
`@Public({ auth: true })` — їх може викликати будь-який автентифікований користувач
для роботи з власним обліковим записом (без вимоги прав адміністратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ----- | --- |
| `createBackup({database, compress?, operationId?})` | Одноразова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зробити знімок `storage-objects` (явний бакет) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія включно зі станом поза базами даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Фактичний бюджет передавання баз даних, результати виконання за розкладом, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Незавершені квитанції операцій резервного копіювання та відновлення, зокрема перевірені невідомі резервні копії |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Запросити скасування точної перевіреної ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати контролю з боку бекенду; ніколи не відтворювати дію повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нове резервне копіювання зі збереженням невідомого результату та обмеження на відновлення; доступно з версії 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) потребують ролі
`viewer`; кожна мутація вимагає `admin`.

Ідентифікатор операції визначає одну спробу;
його повторне використання не запускає резервне копіювання чи відновлення знову. Перед скасуванням
або узгодженням прочитайте останню квитанцію: змінена ревізія буде відхилена. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
відкочує записи в базу даних, уже внесені під час відновлення. Узгодження спостерігає за
зафіксованим ресурсом виконання; воно не може зробити висновок про успіх за відсутнім процесом або
повторно відтворити непідтверджену операцію. Адміністративний розгляд фіксує автентифікованого актора
й точну ревізію; він не сертифікує архів і не зупиняє виконавця. Дивіться
[перегляд невідомої резервної копії](./cli.md#backup-unknown-review) щодо онлайн-/офлайн-допуску
та вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для сумісності до застарілих записів операцій для окремих застосунків.

| Метод | Дія |
| ----- | --- |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє виклик: використовуйте робочий процес розгортання релізу/стека |
| `rollback({app, deployedBy?})` | Відхиляє виклик до будь-якої мутації; виберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням існування артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення керованих Omnitron цілей у Docker та через SSH.

| Метод | Дія |
| ----- | --- |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Просканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для
отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ----- | --- |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з'єднанню |
| `getStats()` | Кількість підписників |

Усі три методи доступні користувачам із роллю viewer. Публікація є внутрішньою для демона.

Типізовані константи каналів і корисні навантаження подій експортуються з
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

Міжвузлові операції з флотом: реєстрація вузлів, переведення в режим дренування (drain), призначення ролей.

| Метод | Дія |
| ----- | --- |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Зведений стан працездатності / лічильники |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Встановити блокування розміщення кінцевих точок (`{ success, drainRevision }`); запущені процеси продовжують роботу |
| `resumeNode({nodeId, drainRevision})` | Зняти блокування розміщення, коли вузол має свіжий сигнал серцебиття (`<= 30s`) і відповідну `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Зняти блокування розміщення на офлайн-вузлі та позначити його як офлайн (`admin`) |

Операції читання (`listNodes`, `getNode`, `getSummary`) потребують ролі `viewer`;
оновлення інвентарю та блокування розміщення (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
потребують `operator`; `releaseOfflineNode` вимагає `admin`. Планувальник фіксує локальну життєздатність відносно власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки працездатності — виконує HTTP / TCP / DB-перевірки на вимогу.

| Метод | Дія |
| ----- | --- |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про працездатність платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар розгорнутої інфраструктури, керування контейнерами та вхідний трафік (ingress), що належить хосту.

| Метод | Дія |
| ----- | --- |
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
| `selectGatewayModule` | Перевірити та вибрати перевірений модуль Lua на збереженому шлюзі під точкою зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на вхідний трафік (ingress) або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити вхідний трафік власника з перевіркою покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення за допомогою очікуваного покоління |
| `recoverHostIngress` | Відновити перервану публікацію вхідного трафіку |
| `observeStorage` / `storageActivity` | Прочитати локальні резерви сховища, обмеження монтування (`readyDecline?`) та активні/призупинені резервування пакетів сховища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Перевіряти, резервувати, надсилати та завершувати розрахунок обмежених пакетних квитків сховища контролера (`CONTROL_PLANE_ROLES`); підтримує `observedSettlement: true`, прив'язку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свіже завершення після запису `settleStorage({ ticket, outcome, snapshot?, recovery? })` та незатребуване вилучення через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Користувачі з роллю viewer можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів
вимагають ролі оператора або адміністратора. Деталі підключення, розгортання інфраструктури, інспектування хоста
та вибір шлюзу доступні операторам, адміністраторам і автентифікованим машинам. Налаштування вхідного трафіку (ingress),
відкат перехоплення та відновлення потребують `admin` або `service_role`. Сервісні облікові дані надають доступ лише до тих методів, які їх допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Перелік подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалення пода |
| `getPodLogs({name, namespace?, tail?})` | Отримання останніх рядків журналів |
| `listDeployments({namespace?})` | Перелік розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабування |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск |
| `listServices({namespace?})` | Перелік сервісів |
| `execInPod({pod, command, namespace?})` | Виконання команди в поді |

Керується через `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до журналів і потокова передача.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрація журналів |
| `getLogStats()` | Статистика розміру та ротації журналів за кожним застосунком |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Останні `tail` записів у порядку від найстаріших до найновіших (типово 100) |
| `readLocalLaunchLogs({handles, ...})` | Посторінкове читання локальних для отримувача рядків таблиці `logs` у базі даних (`nodeId IS NULL`) для підтверджених дескрипторів і вікна запуску (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу,
що повнотекстовим фільтром є `search`, а не `grep`, і `streamLogs`
працює за принципом опитування — він повертає сторінку даних станом на
поточний момент і не тримає підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевірити зареєстровану машину, переглянути історію її стану здоров'я або керувати її програмним забезпеченням. Порядок операцій наведено в розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентаризація | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-мережа та телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Відновлення історичних даних (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з пакетами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Тренування доставлення сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка й активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Оновлення пар user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Оновлення версій | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (надає `preflightSelectionRevision` у `KernelRolloutTarget`) |

Містить механізм смужок безперебійної роботи, який вебзастосунок використовує
для побудови зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec і shell, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні ідентифікатори запусків, згенеровані стороною виклику, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Мутації мають записувати намір аудиту до набуття чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначення пайплайну |
| `updatePipeline({id, definition, expectedRevision})` | Умовна заміна перевіреного визначення зі збереженням його ID та історії запусків |
| `getPipeline({id, workspace?})` | Читання одного пайплайну, його ревізії та можливості умовного оновлення |
| `listPipelines(query?)` | Перелік зареєстрованих визначень (необов'язковий запит пагінації/фільтрації) |
| `listWorkspace({project, stack?, limit?})` | Повернення визначень і підсумків історичних запусків для вибраного робочого простору. Визначення використовують поточні цілі, а запуски — цілі, зафіксовані під час прийняття. |
| `deletePipeline({id})` | Видалення пайплайну |
| `prepareRun({runId, id, expectedRevision, params?})` | Збереження стабільного запиту без його виконання |
| `startRun({runId, expectedDigest, params?})` | Одноразове захоплення перевіреного запиту або відновлення його наявної квитанції |
| `resumeRun({runId, expectedDigest, params?})` | Продовження з перевіреної контрольної точки зі збереженням виконаної роботи та блокуванням невизначених ефектів |
| `reconcileRun({runId})` | Перевірка віддалених квитанцій запуску без відправлення команд, зберігаючи сходження стану цілі або невідомий результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготовка та запуск через той самий контракт зі стабільним run-ID |
| `cancelRun({runId})` | Запит на скасування й очікування завершення власного виконання |
| `getRunStatus({runId})` | Інформація про один запуск з обмеженим виведенням і діагностикою для кожного кроку |
| `listRuns({pipelineId?, limit?})` | Обмежені підсумки історії; без виведення кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірка репетиції фізичного відновлення PostgreSQL і зафіксованих свідчень |

Відомості про обмеження виконання, перегляд ревізій, скасування та відновлення після збоїв див. у розділі [Автоматизація Xec](./automation.md). Крок із `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Верифікований резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережені свідчення встановлення та власника окремо від збереженого визначення. Див. [кроки закріпленого релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованим середовищем (sandbox) для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступна лише адміністраторам (`admin`): вона збирає декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Метод повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Роль `viewer` через `getTopology` та `getTopologyWorkspace` отримує джерело декларацій, час збору та попередження про покриття без імпортування коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` є явною операцією для ролі `viewer`. Вона порівнює збережені геші архівів і кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає читачів-людей і автентифіковані сервісні ідентичності кластера. Обидві операції працюють лише на читання, є обмеженими та відсутні в опитуванні стану. Див. [свідчення релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` є операцією для ролі `viewer`. Вона повертає перевірки попередніх умов із позначками часу, заплановані зміни та явне неперевірене покриття без розгортання інфраструктури чи імпортування коду початкового завантаження застосунків. Імена імпортованої конфігурації розв'язуються в ту саму область виконання, що й Start; звіт зберігає публічні назви проєкту та стека. Одночасні читачі спільно використовують поточну перевірку, що виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу для кожного вузла.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки проєкту та топологія | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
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

`reviewReleaseMigrations` і `migrateRelease` (лише `admin`) перевіряють і запускають підготовлені локальні міграції релізу щодо збережених прив'язок PostgreSQL із журналами для кожної програми (відхиляються методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (лише `admin`) прив'язує одноразові лічильники спроб контролера для відновлюваної відправки релізу, `checkRelease`/`deployReviewedRelease` приймають `applicationChange` (`{ add }` або `{ returnOf }`) за `infrastructure: 'preserve'`, а `stackMaintenance` додатково підтримує перевірені дії обслуговування пар користувачів `'review' | 'hold' | 'verify' | 'release'` з `userHold` (повертаючи `UserMaintenanceReceipt` і `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступна лише адміністраторам (`admin`). Без `review` вона створює попередній перегляд перезавантаження шлюзу локального робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git щодо змонтованого робочого каталогу та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передавання `retainedStop` (UUID v4 у нижньому регістрі поточної завершеної зупинки з `--keep-infrastructure` на вимкненому локальному стеку) перевіряє «холодний» шлюз робочого каталогу без запуску застосунків (`savedStart: null`, `launch: 'separate-review-required'`). Передавання повернутого 64-символьного дайджесту SHA-256 `review` застосовує саме цей перехід і записує в аудит `project.infrastructure.reload-gateway` (разом із `retainedStop`, якщо він присутній) без фіксації локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидві лише для `admin`) координують перевірене відновлення після відхиленого прямого завантаження шлюзу. `reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий селектор, покоління, що обслуговує трафік, та свідчення відмови під орендою хоста, повертаючи `{ gatewayReview }`. Передавання `gatewayReview` до `retryPublishedApplications` виконує єдину повторну спробу лише для статики без повторного встановлення застосунків, зміни селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочої області. Базова назва каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перед переміщенням проєкту до іншого каталогу релізу. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Для оновлень використовуйте незмінний каталог релізу; змінне символічне посилання `current` інакше може спричинити розбіжність між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; CRUD-операції проєктів (`addProject`, `updateProject`, `removeProject`) та CRUD-операції стеків (`createStack`, `deleteStack`) — `admin`. Цільові мутації (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочої області](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і `stopStack({ project, stack, review?, keepInfrastructure? })` поділяють той самий суворий булевий режим. Якщо параметр опущено або передано `false`, контейнери стека видаляються після зупинки застосунків; `true` зберігає їх та право власності на них. Рядки, числа та `null` є неприпустимими. Цей режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його перемикання робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` переносить вибраний режим через перезавантаження сторінки та бекенду. Збереження інфраструктури залишає вибір релізу, але вимикає автоматичний запуск застосунків — так само, як і повна зупинка. Воно не додає шляху виконання лише для адміністратора та не надає ролі `viewer` дозволу на зміну стану.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції для зашифрованих секретів.

| Метод | Ефект |
| ----- | ----- |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелічити ключі (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати та зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди обмежується роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (сервіс-до-сервісу, використовується в кластерному режимі).

| Метод | Ефект |
| ----- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати очікувані дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу позначений тестовий інцидент на воркері для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати свідчення воркера для вихідного тікета. Обидва методи навчальних тривог вимагають `service_role`. |
| `ackDrained({ids, receipt?})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісна ідентичність |
| `acknowledgeReconciliation({proofs})` | Врегулювати збережені свідчення за доказами бази даних, прив'язаними до корисного навантаження (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтверджувати вивантажений пакет або врегульовувати історичні свідчення. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. За замовчуванням виконується лише перевірка. Передайте `restore: true` для відновлення. Контролер прив'язує кожен пакет до його автентифікованого з'єднання з вузлом. Усі ролі читання Консолі та автентифікована машина можуть викликати `getSyncStatus`.

Продакшн-реплікація використовує автентифіковане mesh-з'єднання майстра для отримання пакетів `drainBuffer` від кожного підпорядкованого вузла. Майстер обробляє пакет перед викликом `ackDrained`; очікувані записи залишаються доступними для повторної спроби до моменту підтвердження. Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи реєструються як помилки та підтверджуються явно.

Під час діагностики реплікації перевіряйте очікувані записи, останнє підтвердження, досяжність вузла та журнали mesh-мережі. Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Ефект |
| ----- | ----- |
| `getSnapshot({ fresh?, section? }?)` | ЦП хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує на один спільний збір даних, коли кешований знімок застарів; передайте `{ fresh: true, section: 'disks' }` для полегшеного `DiskSnapshot`. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Дія |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляції для авторизованих читачів і машинних вузлів-пірів на master-вузлі |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) та видача одноразового UUID перевірки, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного запису перевірки, очищення вибраних таблиць і фіксація запису аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик; контролер підтверджує зафіксовані дані (див. [докази реплікації](./cluster.md)).

Операції скидання вимагають контролера PostgreSQL з увімкненим сховищем аудиту (воркери/підлеглі вузли та демони лише з SQLite відхиляють їх). Кожна перевірка прив'язана до `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) викликача та ідентичності бази даних/таблиці (`oid` і `pg_relation_filenode`), стає недійсною через 120 секунд і витрачається до початку виконання в базі даних.

Спільні DTO та захисники типів часу виконання експортуються з `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`. Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) і [Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду (lease) PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, довговічна епоха, актуальність оренди, спостережуваний лідер і кількість пірів |
| `stepDown()` | Локальне пониження статусу та звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або службової ідентичності площини керування. Пониження статусу вимагає прав адміністратора. Колишні анонімні методи голосування та пульсу (heartbeat) видалено. Спостереження за орендою не є бар'єром ізоляції для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити розподілених трасувань.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати пакет |
| `getTrace({traceId})` | Одне трасування |
| `queryTraces(filter)` | Фільтрація за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Виведена топологія викликів сервісів |

## Підсумок щодо ролей авторизації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспектування лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл + масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, вимкнення, секрети, зміна ролей |
| anonymous   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть відрізнятися за роллю:
- `OmnitronAuth.signIn` є анонімним; `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача (`@Public({ auth: true })`), працюючи з власною ідентичністю викликача — без обмеження лише для адміністратора.
- `OmnitronProject.listProjects` вимагає ролі viewer; `OmnitronProject.startStack` — operator; `OmnitronProject.deleteStack` — admin.

## Запит до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном після заміни URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні допоміжні утиліти площини керування, зокрема `isLostRpcAcknowledgement` (розрізняє неоднозначну втрату транспорту та підтверджене відхилення RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` і `projectStarterOptions`.

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли запечатаний артефакт початкового завантаження має приймати запити зі зміщенням порту, відкладаючи фонові завдання з побічними ефектами до явної перевірки, експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Він відфільтровує суто фонові модулі без портів прослуховування або відкритої топології, застосовує `spec.portOffset` і запечатує хуки життєвого циклу, щоб читачі метаданих та звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик методів змінювання стану через публічну TCP-площину без RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення резервної копії) можуть тривати хвилинами — надавайте перевагу патернам «запустити й забути» (запустіть виконання й опитуйте статус) замість довготривалого RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй вихідній черзі (outbox). Контролюйте доставку через зареєстрований вузол та його квитанції збереження.
- **Сприйняття `OmnitronSync` як публічного API.** Це внутрішній механізм взаємодії між демонами. Його структура може змінюватися між релізами без попередження.

## Сервіси релізів і аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та `deployments`. Оператори можуть використовувати `previewTests` для перегляду вибірки тестів для запитаної ревізії проєкту перед запуском збирання. Метод `prune` (лише для адміністратора) приймає необов'язкову область `project`, захищає активні вибори стеків (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` і свідчення воркерів або споживачів) разом з історією аудиту, відхиляє застарілий параметр `apply: true` та вимагає 64-символьний шістнадцятковий дайджест `review`, повернений під час попереднього перегляду, перед видаленням артефактів. У типовому приватному сховищі релізів контролера (коли `OMNITRON_RELEASES_DIR` не задано і немає активних або поставлених у чергу збирань) підтверджені розгортання застосунків також автоматично виводять з ужитку застарілі архіви застосунків без посилань, зберігаючи цілі відкату, шляхи шлюзу `statics/`, ідентичність маніфесту та журнали підготовки (записуючи події аудиту `release.retention.archived` або `release.retention.deferred`). Виконання збирання і стан артефактів відокремлені від історії розгортань. Робочий процес див. у [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає методи `available` та `list`, обидва доступні лише адміністраторам. Перевіряйте доступність перед тим, як трактувати порожній результат як доказ того, що жодна операція не виконувалася. Журнал аудиту фіксує, хто запитував зміни площини керування та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Про транзакції, аудит і відкликання див. у [Доступ до Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Про право власності, перевірку хостів та обмежений двійковий ввід/вивід див. у [Робочий простір SSH](./terminal.md). Обидва сервіси реєструються на master-вузлі; це не API для керування користувачами застосунку.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована сервісна ідентичність mesh-мережі |

`OmnitronFiles` — це API адміністратора лише на master-вузлі: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; зміни та читання вмісту вимагають зазначення мети для аудиту.

`OmnitronFileNode.invoke` працює на кожному вузлі й приймає типізований файловий протокол v1 лише від автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватне проміжне розміщення (staging) і довговічні квитанції запису. Це не RPC-проксі для браузера чи застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані. `stopStack` і `resumeInstalledStack` координують їх від імені оператора. Вузли перевіряють право власності та допуск перед застосуванням дії. Їхні довговічні квитанції доступні контролеру після переривання транспорту.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегуючи ізоляцію записувача (writer fencing) і довговічне збереження результатів незалежному локальному сервісу `OmnitronPreservedDataOwner` на Unix-сокеті отримувача (`serveMigrationDataOwner` з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково надає `markNotificationsRead` (і `inboxFor` у `notifications`) поряд з `OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій про прочитання приватних вхідних повідомлень через Netron (`daemon.inbox_changed`). Операції змінювання контейнерів в `OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб застаріла дія не могла вплинути на перестворений контейнер. Див. [Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` + модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з методів тут
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
