---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, що надаються демоном — імена, методи, ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# Довідник сервісів {#services-reference}

Знайдіть ідентифікатор сервісу та кількість публічних методів для [індексованого вихідного коду](../reference/api-index.mdx) нижче. Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол (peer) використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Перевірте цю сторінку повторно з кореня репозиторію вебсайту, замінивши зразковий шлях
на ваш окремо отриманий вихідний код Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції з отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю (типове) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання control-plane (статус); локальний Unix-адміністратор (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (фактичні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія людини / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні підтвердження прочитання) + operator (зміни) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 з автентифікацією) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміни) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, відписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Читання для viewer і зміни інвентарю для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графи та надсилають пропозиції для кімнат. Адміністратори керують активаціями, доставками та підтвердженнями прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє підтвердження від контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для перевірки (probe) й підтвердження вузла (peer). |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Інвентар для viewer, керування контейнерами для operator, обмежені дії хоста та шлюзу |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Інвентар для viewer, операції з бандлами для operator, відновлення, навчання (drills) і системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або специфічний для церемонії доказ. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія людини / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Читання та перевірка для viewer, запуск/зупинка для operator, адміністратор керує реєстраціями, локальним перезавантаженням шлюзу, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентар для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії в кімнаті для operator, інструменти в межах ходу (turn-scoped) та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання control-plane, обмежене відновлення та операції навчань (drill) лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Автентифікована статистика ретрансляції |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері надається на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень адміністратором (step-down) |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає захищений ролями фасад метрик та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання viewer/control-plane (включно з `getStorageStatus`); `flush` для operator/control-plane; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` та `ready`, 5 детальних методів вимагають доступу на читання рівня control-plane |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Виявлену доступність він повідомляє як `auth.anonymous-surface`.

## Угода про іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують форму `Omnitron<Subsystem>` у стилі PascalCase без
суфікса версії. `Health@1.0.0` є винятком, і його не збираються
перейменовувати: цей ідентифікатор є власною версіонованою формою Netron, оголошеною
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тому omnitron не може його змінювати. Надсилайте запити до нього разом із суфіксом.

## Що перелічує `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується невдачею, демон записує в журнал ідентифікатори, які в нього є.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність імені в цьому списку не є свідченням того, що це сервіс демона, а його відсутність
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

## Огляд кожного сервісу {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Щоб дізнатися повні
типи параметрів і значень, що повертаються, зверніться до `src/services/<name>.rpc-service.ts`
та типів із `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для визначених оператором порогів (метрика
перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ------ | ------ |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило частково (необов'язковий `expectedRevision` захищає від одночасних змін) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` з необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts({limit?, inboxFor?})` | Активні зараз, невирішені сповіщення (передайте `inboxFor`, щоб проєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти підтвердження прочитання сповіщень у вхідних для конкретного користувача (`viewer`+) |
| `getSummary()` | Зведені лічильники (відкриті / підтверджені / вирішені) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ------ | ------ |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Подовжити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Перелічити власні активні сесії викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` і
`signOut` мають позначку `allowAnonymous` (обліковими даними є ідентифікатор сесії / токен). `getActiveSessions` і `changePassword` мають
`@Public({ auth: true })` — для будь-якого автентифікованого викликача, який працює зі
своєю власною ідентичністю (без вимоги прав адміністратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зробити знімок `storage-objects` (явно вказаний бакет) або `tor-keys` одного стеку |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія, включно зі станом поза базами даних |
| `listBackups({database?})` | Перелічити доступні резервні копії |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Кожен налаштований розклад |
| `getBackupStatus()` | Фактичний бюджет передачі баз даних, результати розкладів, наступні запуски та охоплення стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Очікувані квитанції (receipts) резервного копіювання та відновлення, включно з перевіреними невідомими резервними копіями |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені докази виконання після втрати володіння бекендом; ніколи не повторювати дію (replay) |
| `acknowledgeUnknownBackup({id, revision, reason})` | Записати рішення адміністратора дозволити нову резервну копію, зберігаючи невідомий результат і обмеження на відновлення; доступно з версії 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі
`viewer`; кожна зміна потребує ролі `admin`.

Ідентифікатор операції визначає одну спробу;
його повторне використання не запускає резервне копіювання або відновлення знову. Прочитайте останню квитанцію
перед скасуванням або узгодженням (reconciliation): змінену ревізію буде відхилено. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
скасовує записи в базу даних, уже застосовані під час відновлення. Узгодження спостерігає за
зафіксованим ресурсом виконання; воно не може зробити висновок про успіх через відсутність процесу або
повторно виконати непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого актора
та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див.
[перегляд невідомих резервних копій](./cli.md#backup-unknown-review) щодо допуску онлайн/офлайн
та вимоги сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Сумісний доступ до застарілих записів операцій для окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє виконання: використовуйте процес розгортання релізу або стека |
| `rollback({app, deployedBy?})` | Відхиляє виконання до внесення будь-яких змін; виберіть попередній реліз через процес керування стеком |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є свідченням наявності артефакту |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються лише як зафіксовані запити, а не як доказ виконаного розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron у Docker та через SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Сканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується на неї для отримання оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи доступні спостерігачам. Публікація є внутрішньою для демона.

Типізовані константи каналів та корисні навантаження подій експортуються з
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

Міжвузлові операції з парком вузлів: реєстрація вузлів, виведення з експлуатації (drain), призначення ролей.

| Метод | Дія |
| ------ | ------ |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Зведений стан працездатності та статистика кількості |
| `registerNode(registration)` | Додати вузол до парку |
| `removeNode({nodeId})` | Видалити вузол |
| `setRole({nodeId, role})` | Підвищити або понизити роль вузла |
| `drainNode({nodeId})` | Вивести робочі навантаження з вузла |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
операції зміни (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
ролі `operator`. Планувальник фіксує локальну активність відповідно до власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки працездатності — виконують перевірки HTTP / TCP / БД на вимогу.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis / тощо |
| `checkAll()` | Повний звіт про працездатність платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар підготовленої інфраструктури, керування контейнерами та вхідним трафіком (ingress), що належить хосту.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container})` | Запустити керований контейнер |
| `stopContainer({container})` | Зупинити керований контейнер |
| `removeContainer({container})` | Видалити керований контейнер |
| `reviewStack` | Перевірити наявну інфраструктуру стека для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості виконання |
| `observeHostStartup` | Опитати вибрані юніти хоста без читання командних рядків, журналів чи облікових даних |
| `selectGatewayModule` | Перевірити й вибрати перевірений Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на ingress або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевіркою покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення за очікуваним поколінням |
| `recoverHostIngress` | Відновити перервану публікацію ingress |

Спостерігачі можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів
вимагають ролі оператора або адміністратора. Дані підключення, розгортання інфраструктури,
інспектування хоста та вибір шлюзу доступні операторам, адміністраторам та автентифікованим
машинам. Налаштування ingress, відкат перехоплення та відновлення вимагають ролі `admin`
або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки журналів |
| `listDeployments({namespace?})` | Список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується через `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запит і потокове читання журналів.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрація журналів |
| `getLogStats()` | Розмір журналів і статистика ротації для кожного застосунку |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів, від найстаріших до новіших (типово 100) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
повнотекстовим фільтром є `search`, а не `grep`, і що `streamLogs` працює
за принципом опитування — він повертає сторінку даних станом на поточний момент і не тримає
підписку відкритою.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes` для перевірки зареєстрованої машини, перегляду історії її працездатності або керування її програмним забезпеченням. Порядок операцій наведено в розділі [Доставка та відновлення для Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Інше | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Відновлення історії (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчальне доставлення сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм смуг доступності, який вебзастосунок використовує для відображення
зелених/жовтих/червоних індикаторів безвідмовної роботи.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та оболонки (shell), спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні ідентифікатори запусків, згенеровані стороною виклику, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Операції зміни повинні фіксувати намір в аудиті перед набуттям чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити перевірене визначення зі збереженням його ID та історії запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Перелічити всі зареєстровані визначення |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують поточні цілі, а запуски — цілі, зафіксовані під час допуску. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Захопити перевірений запит один раз або відновити наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити перевірену контрольну точку, зберігаючи виконану роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без відправлення, зберігаючи конвергенцію цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ідентифікатора запуску |
| `cancelRun({runId})` | Надіслати запит на скасування й дочекатися завершення підконтрольного виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим за розміром виводом для кожного кроку та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не містять виводу кроків і параметрів |

Дивіться [Автоматизація Xec](./automation.md), щоб дізнатися про обмеження виконання, перевірку ревізій, скасування та відновлення після збоїв. Крок `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентичність артефакту-виробника та скомпільовану точку входу відносно пакета. Перевірений резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережені докази встановлення та власника окремо від збереженого визначення. Дивіться [кроки із закріпленим релізом](./automation.md#execute-a-pinned-release). Дочірній процес не є пісочницею для ненадійного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступний лише для адміністратора: він захоплює декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Він повертає `refreshed` та `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Операції перегляду `getTopology` і `getTopologyWorkspace` повідомляють про джерело декларації, час захоплення та попередження щодо покриття без імпортування коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція для рівня перегляду. Вона порівнює збережені хеші архівів і кількість байтів із каталогом релізів, звітує про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її відповідник на вузлі, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає читачів-людей і автентифіковані сервісні ідентичності кластера. Обидві операції доступні лише для читання, обмежені й відсутні в опитуванні статусу. Див. [докази релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція для рівня перегляду. Вона повертає перевірки передумов із позначками часу, заплановані зміни та явне неперевірене покриття без розгортання ресурсів чи імпортування початкових завантажень застосунків. Імпортовані імена конфігурацій розв'язуються в ту саму область виконання, що й Start; звіт зберігає публічні імена проєкту та стека. Одночасні читачі спільно використовують поточну інспекцію, що вже виконується. Див. [готовність перед запуском](./console.md#stacks).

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
| Маршрутизація та передача керування отримувачу | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
доступний лише для адміністраторів. Без `review` він формує попередній перегляд перезавантаження шлюзу з локального робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git відносно змонтованої робочої копії та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передавання поверненого 64-символьного дайджесту SHA-256 `review` застосовує саме цей перехід і фіксує подію аудиту `project.infrastructure.reload-gateway` без запису локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидва лише для адміністраторів) координують перевірене відновлення після відхиленого прямого завантаження на шлюз. `reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий селектор, поточне обслуговуване покоління та докази відмови під блокуванням оренди хоста, повертаючи `{ gatewayReview }`. Передавання `gatewayReview` до `retryPublishedApplications` виконує одну повторну спробу лише для статики без повторного встановлення застосунків, зміни селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочого простору. Базове ім'я каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перед переміщенням проєкту до іншого каталогу релізу. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Для оновлень використовуйте незмінний каталог релізу; інакше змінне символічне посилання `current` може спричинити розбіжність між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають ролі `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — ролі `operator`; CRUD-операції з проєктами (`addProject`, `updateProject`, `removeProject`) та стеками (`createStack`, `deleteStack`) — ролі `admin`. Цільові мутації (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають ролі `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` та `stopStack({ project, stack, review?, keepInfrastructure? })` використовують один і той самий суворий булевий режим. Якщо параметр опущено або передано `false`, контейнери стека видаляються після зупинки застосунків; `true` зберігає їх та їхнє володіння. Рядки, числа та `null` є недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його зміна робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` зберігає вибраний режим між перезавантаженнями сторінки та бекенду. Збереження залишає вибір релізу незмінним, але вимикає автоматичний запуск застосунків, так само як і повна зупинка. Це не додає шляху виконання лише для адміністратора та не надає ролі `viewer` дозволу на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD для зашифрованих секретів.

| Метод | Ефект |
| ----- | ----- |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Показати список ключів (значення приховані) |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна, використовується в кластерному режимі).

| Метод | Ефект |
| ----- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Забрати очікувані дані синхронізації |
| `issueAlertDrill()` | Поставити в чергу на воркері позначений тестовий інцидент для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для вихідного тікета. Обидва методи навчальної тривоги вимагають ролі `service_role`. |
| `ackDrained({ids})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; адміністратор або сервісна ідентичність |
| `acknowledgeReconciliation({proofs})` | Узгодити збережені докази з прив'язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтверджувати вивантажений пакет або узгоджувати історичні докази. Адміністратори інспектують і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Інспекція є поведінкою за замовчуванням. Передайте `restore: true` для відновлення. Контролер прив'язує кожен пакет до свого автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Промислова реплікація використовує автентифіковане mesh-з'єднання майстра для витягування пакетів `drainBuffer` із кожного підлеглого вузла (slave). Майстер поглинає пакет перед викликом `ackDrained`; очікувані записи залишаються доступними для повторної спроби до підтвердження. Відхилені записи залишаються в очікуванні. Назавжди відкинуті записи журналюються як помилки й підтверджуються явно.

Під час діагностики реплікації перевіряйте очікувані записи, останнє підтвердження, доступність вузла та журнали mesh. Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентар хоста.

| Метод | Ефект |
| ----- | ----- |
| `getSnapshot({ fresh? }?)` | Процесор хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує одного спільного збору, коли кешований знімок застарів. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` повертає статистику ретранслятора авторизованим читачам і машинним вузлам на майстрі. Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик. Контролер підтверджує зафіксовані дані. Див. [докази реплікації](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду PostgreSQL.

| Метод | Ефект |
| --- | --- |
| `getClusterState()` | Повноваження, причина, тривала епоха, свіжість оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локально понизити статус і звільнити епоху цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену свіжу оренду |

Усі операції читання вимагають ролі viewer/operator/admin або сервісної ідентичності площини керування. Пониження вимагає адміністратора. Колишні анонімні методи голосування та пульсу видалено. Спостереження оренди не є бар'єром для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити розподілених трасувань.

| Метод | Ефект |
| ----- | ----- |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати кілька |
| `getTrace({traceId})` | Одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / тривалістю / статусом / часовим діапазоном |
| `getServiceMap()` | Похідна топологія сервісних викликів |

## Підсумок ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ----------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспекція лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл + масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, вимкнення, секрети, зміна ролей |
| anonymous   | будь-хто з доступом до сокета      | `ping` та публічні кінцеві точки входу/сесії |

Методи одного й того самого сервісу можуть відрізнятися за роллю:
- `OmnitronAuth.signIn` є анонімним; `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача (`@Public({ auth: true })`), працюючи з власною ідентичністю викликача — без обмеження роллю адміністратора.
- `OmnitronProject.listProjects` доступний для `viewer`; `OmnitronProject.startStack` — для `operator`; `OmnitronProject.deleteStack` — для `admin`.

## Запити до сервісу з вашого коду {#querying-a-service-from-your-code}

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

Той самий код працює й з віддаленим демоном — достатньо змінити URL
(`tcp://server:9700`).

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли ізольований артефакт початкового завантаження має приймати запити зі зміщеним діапазоном портів
і водночас відкладати фонові завдання з побічними ефектами до явної верифікації,
експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Функція
відфільтровує суто фонові модулі без портів прослуховування або відкритої топології,
застосовує `spec.portOffset` та ізолює хуки життєвого циклу, щоб читачі метаданих і
звичайні власники процесів не могли випадково запустити відкладені воркери.

## Антипатерни {#anti-patterns}

- **Виклик методів змінення стану через публічну площину TCP без
  RBAC.** Методи операторського рівня змінюють стан застосунку — відкривайте їх
  лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з
  резервної копії) можуть виконуватися хвилинами — замість тривалого утримання RPC
  використовуйте патерн fire-and-forget (запустіть виконання і опитуйте статус).
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своєму outbox. Відстежуйте доставку через зареєстрований вузол і його квитанції збереження.
- **Використання `OmnitronSync` як публічного API.** Це внутрішній механізм
  взаємодії між демонами. Його структура може змінюватися між релізами без
  попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає методи `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та
`deployments`. Оператори можуть використовувати `previewTests` для перегляду вибірки тестів для
запитаної ревізії проєкту перед запуском збірки. Виконання збірки та стан артефактів відокремлені від історії
розгортань. Опис робочого процесу дивіться в розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає методи `available` і `list`, обидва доступні лише адміністраторам.
Перевірте доступність, перш ніж інтерпретувати порожній результат як доказ того, що жодних
операцій не відбувалося. Журнал аудиту фіксує, хто запитував зміни на площині керування
та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Про транзакції, аудит і відкликання доступу дивіться в розділі [Доступ до Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Про право власності, перевірку хостів та обмежений двійковий ввід-вивід дивіться в розділі [Робоча область SSH](./terminal.md). Обидва сервіси реєструються на головному вузлі (master); вони не є API для керування користувачами застосунку.


## Сервіси файлової робочої області {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Обмеження ролі |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адміністратор + жива сесія користувача / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована ідентичність сервісу в mesh-мережі |

`OmnitronFiles` — це адміністраторський API, доступний лише на головному вузлі (master): `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження користувача; зміни та читання вмісту вимагають зазначення наміру для аудиту.

`OmnitronFileNode.invoke` виконується на кожному вузлі та приймає типізований файловий протокол v1 лише від автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватну підготовку файлів (staging) і надійні квитанції запису. Це не проксі-сервер RPC для браузера чи застосунку. Дивіться [Файлова робоча область](./files.md).


Операції зупинки, відновлення, маршрутизації та передачі керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють право власності та допуск перед застосуванням змін. Їхні надійні
квитанції стають доступними контролеру після переривання з'єднання.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL
за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегуючи блокування запису (writer fencing)
і надійне збереження результатів незалежному локальному сервісу
`OmnitronPreservedDataOwner` на Unix-сокеті отримувача (`serveMigrationDataOwner`
з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково
надає `markNotificationsRead` (і `inboxFor` на `notifications`) поряд із
`OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій про прочитання приватних вхідних
повідомлень через Netron (`daemon.inbox_changed`). Операції змінення контейнерів в
`OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб
застаріла дія не могла вплинути на перестворений контейнер. Дивіться
[Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Дивіться також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` та модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
