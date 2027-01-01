---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон: назви, методи та ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Довідник сервісів {#services-reference}

Нижче наведено ідентифікатори сервісів і кількість публічних методів для [проіндексованого вихідного коду](../reference/api-index.mdx). Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може робити клієнт. Локальний адміністратор і зареєстрований вузол використовують різні сервіси для перегляду передавання потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях
на ваш окремо отриманий каталог вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу справності Titan, після чого порівнює їх із таблицею. Див.
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання контрольної площини (статус); локальний адміністратор Unix (керівна адреса та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (чинні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія людини / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні сповіщення про прочитання) + operator (зміни) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 з автентифікацією) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміни) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкочування) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Читання для viewer, інвентар і призупинення розміщення для operator (`drainNode`/`resumeNode`), офлайн-вивільнення для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графіки та подають пропозиції для кімнат. Адміністратори керують активаціями, доставками та сповіщеннями про прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє квитанцію контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передавання для перевірки й квитанції вузла. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Інвентар і спостереження за сховищем для viewer, керування контейнерами для operator, допуск сховища контрольної площини, обмежені дії хоста та шлюзу |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Інвентар для viewer, операції з пакетами для operator, відновлення, навчання та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або підтвердження, специфічне для церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія людини / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Читання та перевірки для viewer, запуск/зупинка для operator; адміністратор керує реєстраціями, перезавантаженням локального шлюзу, підготовленими міграціями релізів, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентар для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний сокет Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати для operator, інструменти в межах ходу та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання контрольної площини, обмежене відновлення та операції навчань лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (надходження даних) |

Участь у кластері надається на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за ролями |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | читання з автентифікацією та складання повноважень адміністратором |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає свій фасад метрик із захистом за ролями й імпортує сервіс справності Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за ролями |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer / контрольної площини (включно з `getStorageStatus`); `flush` для operator / контрольної площини; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` та `ready`, 5 детальних методів вимагають доступу читання до контрольної площини |

`OmnitronMetrics` вимагає авторизації для кожного методу. Скористайтеся `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він повідомляє про виявлену доступність як `auth.anonymous-surface`.

## Угода щодо іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують формат PascalCase `Omnitron<Subsystem>` без
суфікса версії. `Health@1.0.0` є винятком, і його не планується
перейменовувати: цей ідентифікатор є власною версіонованою формою Netron, оголошеною в
`@omnitron-dev/titan-health` для кожного застосунку, що імпортує
модуль, тому Omnitron не може його змінювати. Виконуйте запити до нього, зазначаючи суфікс.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли `query_interface` завершується невдачею, демон записує в журнал ідентифікатори, які він має.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність назви в цьому списку не є свідченням того, що це сервіс демона, а її відсутність
на цій сторінці не свідчить про прогалину.

Надсилайте запити до сервісів через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Клієнт CLI та вебзастосунок роблять саме це під капотом. Типізовані клієнтські
інтерфейси публікуються з підшляху `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); до інших сервісів можна звертатися
без типізації через `queryInterface(serviceId)`.

## Зведення за сервісами {#per-service-summary}

У кожному підрозділі перелічено методи, які ви можете викликати безпосередньо. Повні
типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts`
та типах `src/shared/dto/`, які цей файл імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для порогових значень, визначених оператором (перевищення
значення метрики, аварійне завершення застосунку N разів тощо).

| Метод | Ефект |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від одночасних змін) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` із необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацювання сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts({limit?, inboxFor?})` | Активні нерозв'язані сповіщення, що зараз спрацьовують (передайте `inboxFor`, щоб проєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти підтвердження прочитання вхідних сповіщень для окремого користувача (`viewer`+) |
| `getSummary()` | Агрегована кількість (відкриті / підтверджені / розв'язані) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Ефект |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Продовжити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Отримати список власних активних сесій викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` та
`signOut` усі мають прапорець `allowAnonymous` (ідентифікатор сесії / токен є
обліковими даними). `getActiveSessions` та `changePassword` мають
`@Public({ auth: true })` — доступні будь-якому автентифікованому викликачу, діють над
його власною ідентичністю (не обмежуються роллю `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання, відновлення та планування баз даних.

| Метод | Ефект |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разове резервне копіювання однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зберегти `storage-objects` (явний бакет) або `tor-keys` одного стеку |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повне резервне копіювання, включно зі станом поза базами даних |
| `listBackups({database?})` | Переглянути список доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Кожен налаштований розклад |
| `getBackupStatus()` | Чинний бюджет передавання баз даних, результати розкладів, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Очікувані квитанції резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Запитати скасування точної перевіреної ревізії операції |
| `reconcileOperation({id, revision})` | Оглянути збережені докази виконання після втрати володіння бекендом; ніколи не відтворювати ефект повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Записати рішення адміністратора дозволити нове резервне копіювання зі збереженням невідомого результату й обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; кожна зміна потребує ролі `admin`.

Ідентифікатор операції визначає одну спробу;
його повторне використання не запускає резервне копіювання чи відновлення знову. Прочитайте останню квитанцію
перед скасуванням або узгодженням: змінена ревізія відхиляється. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
скасовує записи в базі даних, уже застосовані під час відновлення. Узгодження спостерігає за
зафіксованим ресурсом виконання; воно не може виснувати успіх на основі відсутності процесу або
повторно відтворити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого актора
та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див.
[перегляд невідомого резервного копіювання](./cli.md#backup-unknown-review) щодо правил допуску онлайн/офлайн
і вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ сумісності до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє запит: використовуйте робочий процес розгортання релізів або стеків |
| `rollback({app, deployedBy?})` | Відхиляє запит до будь-якої зміни стану; виберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням наявності артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ реалізованого розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення керованих Omnitron цілей у Docker та через SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут для
отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи допускають переглядачів. Публікація відбувається всередині демона.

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

Міжвузлові операції флоту: реєстрація вузлів, виведення з експлуатації (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Переглянути один вузол |
| `getSummary()` | Зведені дані про стан та кількість |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Встановити блокування розміщення кінцевих точок (`{ success, drainRevision }`); запущені процеси продовжують працювати |
| `resumeNode({nodeId, drainRevision})` | Зняти блокування розміщення, якщо вузол має свіжий heartbeat (`<= 30s`) і відповідний `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Зняти блокування розміщення з вузла, що не в мережі, і позначити його як офлайн (`admin`) |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
оновлення інвентарю та блокування розміщення (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) —
ролі `operator`; `releaseOfflineNode` потребує ролі `admin`. Планувальник фіксує локальну активність (liveness) у власній реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки справності — виконує HTTP / TCP / DB-перевірки на вимогу.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар розгорнутої інфраструктури, керування контейнерами та вхідний трафік (ingress), що належить хосту.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначений хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити інфраструктуру наявного стека для її збереження без узгодження (reconciliation) |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, журналів чи облікових даних |
| `selectGatewayModule` | Перевірити та вибрати перевірений модуль Lua на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати володіння вхідним трафіком (ingress) або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Переглянути запропоновану зміну та перевірити вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевіркою покоління (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або скасувати перехоплення, використовуючи очікуване покоління |
| `recoverHostIngress` | Відновити перервану публікацію ingress |
| `observeStorage` / `storageActivity` | Прочитати локальні резерви сховища, ліміти монтування та активні або призупинені пакетні резервування сховища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Переглянути, зарезервувати, надіслати та завершити розрахунки за обмеженими пакетними квитками сховища контролера (`CONTROL_PLANE_ROLES`) |

Користувачі з роллю viewer можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів
потребують ролі оператора або адміністратора. Дані підключення, розгортання інфраструктури (provisioning),
інспектування хоста та вибір шлюзу допускають операторів, адміністраторів і автентифіковані
машини. Налаштування ingress, відкат перехоплення та відновлення потребують ролі `admin`
або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Отримати список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки журналів |
| `listDeployments({namespace?})` | Отримати список розгортань (deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск (rolling restart) |
| `listServices({namespace?})` | Отримати список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується командами `omnitron k8s ...`. Усі методи потребують ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запит і потокове передавання журналів.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Відфільтрувати журнали |
| `getLogStats()` | Статистика розміру та ротації журналів за кожним застосунком |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів, від найстаріших до найновіших (за замовчуванням 100) |
| `readLocalLaunchLogs({app, ...})` | Прочитати локальні файли запуску stdout/stderr (`service_role`) |

Команда `omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
повнотекстовим фільтром є `search`, а не `grep`, і `streamLogs` працює за принципом
опитування — метод повертає сторінку даних, що закінчується поточним моментом, а не тримає
підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевірити зареєстровану машину, переглянути її історію стану або керувати її програмним забезпеченням. Порядок операцій див. у розділі [доставлення та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Відновлення історичних даних (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Тренування з доставлення сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системне доставлення та активація | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм смуги безвідмовної роботи (uptime-bar), який вебзастосунок використовує для побудови
зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та оболонки (shell), спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` та стабільні ідентифікатори запусків, згенеровані ініціатором виклику, використовують єдиний надійний (durable) контракт виконання. Усі методи потребують ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Мутації повинні записувати намір аудиту до набуття чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити перевірене визначення зі збереженням його ідентифікатора та історії запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Перелічити всі зареєстровані визначення |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраної робочої області. Визначення використовують свої поточні цілі, а запуски — цілі, зафіксовані під час приймання (admission). |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Прийняти перевірений запит один раз або відновити його наявну квитанцію (receipt) |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити перевірену контрольну точку (checkpoint), зберігаючи завершену роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без надсилання команд (dispatch), зберігаючи стан узгодження цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ідентифікатора запуску |
| `cancelRun({runId})` | Запитати скасування та дочекатися завершення підконтрольного виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кожному кроку та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містять виводу кроків і параметрів |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити репетицію фізичного відновлення PostgreSQL та зафіксовані докази |

Див. [автоматизацію Xec](./automation.md), щоб дізнатися про обмеження виконання, перевірку ревізій, скасування та відновлення після збоїв. Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та відносну до пакета скомпільовану точку входу. Перевірений резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережувані дані про встановлення та докази власника окремо від збереженого визначення. Див. [кроки із закріпленим релізом](./automation.md#execute-a-pinned-release). Дочірній процес не є пісочницею (sandbox) для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступна лише адміністратору: вона фіксує оголошення початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок.
Метод повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Запити перегляду `getTopology` і `getTopologyWorkspace` повідомляють джерело оголошення, час фіксації та попередження про покриття без імпортування коду початкового завантаження. Див.
[покриття оголошень](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція для ролі перегляду. Вона порівнює збережені хеші архівів і кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає як користувачів-читачів, так і автентифіковані сервісні ідентичності кластера. Обидві операції працюють лише на читання, є обмеженими та відсутні в опитуванні стану. Див. [докази релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція для ролі перегляду. Вона повертає
перевірки передумов із позначками часу, заплановані зміни та явне неперевірене покриття без
розгортання ресурсів або імпортування коду початкового завантаження застосунків. Імпортовані імена конфігурації
визначають ту саму область виконання, що й Start; у звіті зберігаються публічні імена проєкту
та стеку. Одночасні запити на читання спільно використовують поточну перевірку, що вже виконується. Див.
[готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, керування власністю інфраструктури та квитанції життєвого циклу для кожного вузла.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки проєкту й топологія | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Власність інфраструктури | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стеку | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення на вузлі-отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передача на вузлі-отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` і `migrateRelease` (лише для адміністратора) переглядають і виконують підготовлені локальні міграції релізу на збережених прив'язках PostgreSQL із журналами обліку для кожної програми (відхиляються методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (лише для адміністратора) прив'язує одноразові лічильники спроб контролера для відновлюваної відправки релізу, а `checkRelease`/`deployReviewedRelease` приймають `applicationChange` (`{ add }` або `{ returnOf }`) за умови `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступна лише адміністратору. Без `review` вона виконує попередній перегляд перезавантаження шлюзу локального робочого дерева
для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git
відносно змонтованого чекаута і збереженого контейнера (`operation: 'reload'` або
`'adopt'`). Передавання `retainedStop` (UUID v4 у нижньому регістрі поточного
завершеного зупинення з `--keep-infrastructure` на вимкненому локальному стеку) перевіряє холодний
шлюз чекаута без запуску застосунків (`savedStart: null`,
`launch: 'separate-review-required'`). Передавання повернутого 64-символьного дайджесту SHA-256
`review` застосовує саме цей перехід і записує подію аудиту
`project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо його вказано)
без фіксації локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидві доступні лише адміністратору)
координують перевірене відновлення після відхиленого прямого завантаження на шлюз.
`reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий
селектор, активне покоління обслуговування та докази відмови під орендою хоста, повертаючи
`{ gatewayReview }`. Передавання `gatewayReview` до `retryPublishedApplications`
виконує одну повторну спробу лише для статичних ресурсів без повторного встановлення застосунків, зміни
селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи
назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочого простору.
Базове ім'я каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перед
переміщенням проєкту до іншого каталогу релізу. Конфігурація перезавантажується з
нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін.
Використовуйте незмінний каталог релізу для оновлень; інакше змінне символічне посилання `current`
може спричинити розбіжність між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають ролі
`viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — ролі `operator`; CRUD-операції з проєктами
(`addProject`, `updateProject`, `removeProject`) та стеками
(`createStack`, `deleteStack`) — ролі `admin`. Мутації цільової топології (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) також вимагають ролі `admin`. Вони зберігають цільовий намір,
а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і
`stopStack({ project, stack, review?, keepInfrastructure? })` використовують один і той самий суворий
логічний режим. Якщо параметр опущено або задано `false`, контейнери стеку видаляються після зупинки
застосунків; `true` зберігає їх та їхню власність. Рядки, числа й `null` є
неприпустимими. Цей режим входить до дайджесту перевірки, плану вузла та підписаного кластерного
дозволу; його зміна робить перевірку недійсною. Підтверджена квитанція збереження фіксує
`keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`.
Публічне поле `stopOperation.keepInfrastructure` передає вибраний режим між перезавантаженнями сторінки
та бекенда. Збереження інфраструктури залишає вибір релізу, але вимикає автоматичний
запуск застосунків, як і повна зупинка. Воно не додає шляху виконання лише для адміністратора
і не надає ролі перегляду дозволу на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції для зашифрованих секретів.

| Method | Дія |
| ------ | --- |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелічити ключі (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати та зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди вимагає ролі `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна, використовується в
кластерному режимі).

| Метод | Дія |
| ----- | --- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати очікувані дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу позначений тестовий інцидент на воркері для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для початкового тікета. Обидва методи навчальної перевірки вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити те, що викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; ідентичність адміністратора або сервісу |
| `acknowledgeReconciliation({proofs})` | Узгодити збережені докази з прив'язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають запити від адміністраторів та автентифікованих машин. Лише `service_role` може підтверджувати вивантажений пакет або узгоджувати історичні докази. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. За замовчуванням виконується перевірка. Передайте `restore: true` для відновлення. Контролер прив'язує кожен пакет до його автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Продакшн-реплікація використовує автентифіковане mesh-з'єднання головного вузла (master) для отримання
пакетів `drainBuffer` із кожного підлеглого вузла (slave). Головний вузол приймає пакет перед викликом
`ackDrained`; очікувані записи залишаються доступними для повторної спроби до підтвердження.
Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи реєструються в журналі як
помилки та підтверджуються явно.

Під час діагностики реплікації перевірте очікувані записи, останнє
підтвердження, доступність вузлів і журнали mesh-мережі.
Недоступне значення показника означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Дія |
| ----- | --- |
| `getSnapshot({ fresh?, section? }?)` | ЦП хоста, пам'ять, монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже зчитування очікує на один спільний збір, коли кешований знімок застарів; передайте `{ fresh: true, section: 'disks' }` для легкого `DiskSnapshot`. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Дія |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляції для авторизованих читачів і машинних вузлів на майстрі |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID підтвердження перегляду, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного підтвердження перегляду, очищення вибраних таблиць і фіксація аудиторського підтвердження `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик; контролер підтверджує зафіксовані дані (див. [підтвердження реплікації](./cluster.md)).

Операції скидання вимагають контролера PostgreSQL з увімкненим сховищем аудиту (воркери/слейви та демони лише на SQLite відхиляють їх). Кожне підтвердження перегляду прив'язане до `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) та ідентифікатора бази даних/таблиці (`oid` і `pg_relation_filenode`) того, хто викликає, спливає через 120 секунд і споживається до початку виконання в базі даних.

Спільні DTO та перевірки типів часу виконання експортуються з `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` та `isTelemetryResetResult`. Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) і [Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду (lease) PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження (authority), причина, тривала епоха (durable epoch), актуальність оренди, спостережуваний лідер і кількість вузлів-учасників |
| `stepDown()` | Локальне пониження (demote) та звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання потребують ролі `viewer`/`operator`/`admin` або сервісної ідентичності площини керування. Пониження потребує прав адміністратора. Колишні анонімні методи голосування та heartbeat були видалені. Спостереження оренди не є бар'єром (fence) для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Збирання та запити розподілених трасувань.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати пакет |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрація за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Підсумок ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспектування лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл + масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, вимкнення, секрети, зміна ролей |
| анонімна    | будь-хто з доступом до сокета      | `ping` та публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть відрізнятися за ролями:
- `OmnitronAuth.signIn` є анонімним; `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого абонента (`@Public({ auth: true })`), працюючи з власною ідентичністю абонента — без обмеження роллю `admin`.
- `OmnitronProject.listProjects` має роль `viewer`; `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack` — `admin`.

## Виконання запитів до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює з віддаленим демоном після заміни URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні допоміжні утиліти площини керування, зокрема `isLostRpcAcknowledgement` (яка розрізняє неоднозначну втрату транспорту та підтверджене відхилення RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` та `projectStarterOptions`.

### Оголошення початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли ізольований артефакт початкового завантаження має приймати запити на зміщеному порту, водночас відкладаючи фонові завдання з побічними ефектами до явної верифікації, експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Воно відфільтровує суто фонові модулі без портів прослуховування або відкритої топології, застосовує `spec.portOffset` і блокує хуки життєвого циклу, щоб читачі метаданих та звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик мутуючих методів через публічну площину TCP без RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення резервної копії) можуть тривати хвилинами — надавайте перевагу патернам «запустив і забув» (запустити виконання; опитувати статус) замість тривалого утримання RPC.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своєму outbox. Відстежуйте доставку через зареєстрований вузол та його підтвердження збереження (persistence receipts).
- **Ставлення до `OmnitronSync` як до публічного API.** Це внутрішній механізм взаємодії між демонами. Його формат може змінюватися між випусками без попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та `deployments`. Оператори можуть використовувати `previewTests`, щоб переглянути вибірку тестів для запитаної ревізії проєкту перед початком збірки. `prune` (лише для `admin`) приймає необов'язкову область `project`, захищає активні вибори стеків (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` і докази воркерів або споживачів) разом з історією аудиту, відхиляє застаріле `apply: true` та вимагає 64-символьний шістнадцятковий дайджест `review`, повернений під час попереднього перегляду, перед видаленням артефактів. Виконання збірки та стан артефактів відокремлені від історії розгортань. Опис робочого процесу див. у [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає `available` і `list`, обидва обмежені правами адміністратора. Перевіряйте доступність перед тим, як інтерпретувати порожній результат як доказ того, що жодна операція не виконувалася. Журнал аудиту фіксує, хто запитував зміни площини керування та які були їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до Console](./access.md) щодо транзакцій, аудиту та відкликання сесій.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння, верифікації хоста та обмеженого бінарного вводу-виводу. Обидва сервіси зареєстровані на майстрі; вони не є API керування користувачами застосунків.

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

| Файл | Ідентифікатор сервісу | Методи | Обмеження ролі |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | `admin` + активна людська сесія / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована сервісна ідентичність mesh |

`OmnitronFiles` — це API адміністратора лише для майстра: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode.invoke` працює на кожному вузлі й приймає типізований файловий протокол v1 лише для автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватне проміжне збереження (staging) та надійні підтвердження запису (durable write receipts). Це не проксі-сервер RPC для браузера чи застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані. `stopStack` і `resumeInstalledStack` координують їх від імені оператора. Вузли перевіряють володіння та допуск (admission) перед застосуванням ефекту. Їхні надійні підтвердження доступні контролеру після транспортного збою.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегуючи ізоляцію записувача (writer fencing) і надійне збереження результату незалежному локальному сервісу `OmnitronPreservedDataOwner` на Unix-сокеті отримувача (`serveMigrationDataOwner` з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково надає `markNotificationsRead` (і `inboxFor` у `notifications`) поряд з `OmnitronAlerts.markNotificationsRead` для синхронізації підтверджень прочитання приватної поштової скриньки через Netron (`daemon.inbox_changed`). Мутації контейнерів у `OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб застаріла дія не могла вплинути на перестворений контейнер. Див. [Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Дивіться також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` + модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з методів тут
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
