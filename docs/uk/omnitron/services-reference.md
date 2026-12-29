---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, що надаються демоном: назви, методи та ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Довідник сервісів {#services-reference}

Нижче наведено ідентифікатори сервісів і кількість публічних методів для [проіндексованого вихідного коду](../reference/api-index.mdx). Ролі, транспортні обмеження та ввімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол (peer) використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях на окремо отриману локальну копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу перевірки стану Titan, а потім порівнює їх із таблицею. Дивіться [інструкції щодо отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю (типове) |
| ---- | ------------------------------ | ------ | --------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | зчитування рівня керування (статус); локальний Unix-адміністратор (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (діючі права) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + живий сеанс користувача / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (читання + власні квитанції про прочитання) + operator (зміни) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 автентифіковані) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміни) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Читання з роллю viewer та зміни інвентарю з роллю operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Оператори переглядають графи та подають пропозиції для кімнат. Адміністратори керують активаціями, доставками та квитанціями про прочитання. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє квитанцію контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для зондування вузлом і квитанції. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Інвентар для viewer, керування контейнерами для operator, обмежені дії на хості та шлюзі |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів до журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Інвентар для viewer, операції з пакетами для operator, відновлення, тренування та системні переходи для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або доказ конкретної церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + живий сеанс користувача / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Читання та перегляд для viewer, запуск/зупинка для operator, керування реєстраціями, локальними перезавантаженнями шлюзу, перевіреними адитивними міграціями PostgreSQL і протоколом отримувача машинних облікових даних для адміністратора |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентар для viewer, попередній перегляд тестів, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор екземпляра через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії в кімнаті для operator, інструменти з областю дії кроку (turn-scoped) та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання рівня керування, обмежене відновлення та тренувальні операції лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері надається на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю |
| ---- | ------------------------------ | ------ | ------------------ |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та складання повноважень адміністратором |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | --------------------- | ------ | ------------------ |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон надає захищений ролями фасад метрик та імпортує сервіс перевірки стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | --------------------- | ------ | ------------------ |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer/рівня керування (включно з `getStorageStatus`); `flush` для operator/рівня керування; `cleanup` і `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` і `ready`, 5 детальних методів вимагають доступу на читання рівня керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він звітує про виявлену доступність як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують форму `Omnitron<Subsystem>` у стилі PascalCase без суфікса версії. `Health@1.0.0` є винятком, і його не перейменовуватимуть: цей ідентифікатор є власною версіонованою формою Netron, оголошеною в `@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей модуль, тому Omnitron не може його змінювати. Виконуйте запити до нього із зазначеним суфіксом.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується невдачею, демон записує до журналу ідентифікатори, які він має. Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють власні сервіси в тому самому реєстрі Netron. Застосунок може зареєструвати `TransformWorker` поряд із власними сервісами демона. Наявність імені в цьому списку не означає, що це сервіс демона, а його відсутність на цій сторінці не свідчить про прогалину.

Виконуйте запити до сервісів через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок роблять під капотом саме це. Типізовані клієнтські інтерфейси публікуються з підшляху `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); до інших сервісів можна звертатися без типізації через `queryInterface(serviceId)`.

## Короткий огляд за сервісами {#per-service-summary}

У кожному підрозділі наведено методи, які можна викликати напряму. Повні типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts` та в типах `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для визначених оператором порогів (метрика перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ----- | --- |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Створити нове правило |
| `updateRule({id, expectedRevision?, ...})` | Оновити правило (необов'язковий `expectedRevision` захищає від одночасних змін) |
| `deleteRule({id, expectedRevision?})` | Видалити правило (`AlertRuleTarget` із необов'язковим `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Події спрацьованих сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts({limit?, inboxFor?})` | Активні, невирішені сповіщення (передайте `inboxFor`, щоб проєктувати стан прочитання для конкретного користувача) |
| `markNotificationsRead({inboxFor, ids})` | Зберегти квитанції про прочитання вхідних сповіщень користувача (`viewer`+) |
| `getSummary()` | Агреговані лічильники (відкриті / підтверджені / вирішені) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сеансами, видача JWT.

| Метод | Дія |
| ----- | --- |
| `signIn(credentials)` | Почати сеанс; повертає JWT + ідентифікатор сеансу |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сеансу |
| `refreshSession({sessionId})` | Подовжити термін дії сеансу |
| `signOut({sessionId})` | Завершити сеанс |
| `getActiveSessions()` | Перелік власних активних сеансів викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` та `signOut` усі мають прапорець `allowAnonymous` (обліковими даними виступає ідентифікатор сеансу / токен). `getActiveSessions` і `changePassword` мають позначку `@Public({ auth: true })` — доступні будь-якому автентифікованому викликачу для дій із власною ідентичністю (без вимоги ролі `admin`).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ----- | --- |
| `createBackup({database, compress?, operationId?})` | Разова резервна копія однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зберегти `storage-objects` (явний бакет) або `tor-keys` одного стека |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повна резервна копія включно зі станом поза базами даних |
| `listBackups({database?})` | Перелік доступних резервних копій |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Зчитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Ефективний бюджет передачі баз даних, результати розкладів, наступні запуски та покриття стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Очікувані квитанції резервного копіювання та відновлення, включно з переглянутими невідомими резервними копіями |
| `getOperation({id})` | Зчитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені докази виконання після втрати володіння з боку бекенду; ніколи не повторює дію |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафіксувати рішення адміністратора дозволити нову резервну копію зі збереженням невідомого результату та обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) вимагають ролі `viewer`; кожна операція зміни вимагає ролі `admin`.

Ідентифікатор операції позначає одну спробу; його повторне використання не запускає резервне копіювання або відновлення знову. Перед скасуванням або звіркою прочитайте останню квитанцію: змінену ревізію буде відхилено. Скасування може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не скасовує записи в базу даних, уже застосовані під час відновлення. Звірка аналізує зафіксований ресурс виконання; вона не може зробити висновок про успіх лише через відсутність процесу або повторно запустити непідтверджену операцію. Адміністративний перегляд фіксує автентифікованого суб'єкта та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Дивіться [перегляд невідомих резервних копій](./cli.md#backup-unknown-review) щодо допуску в режимах онлайн/офлайн і вимоги сумісності середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ сумісності до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє запит: використовуйте робочий процес розгортання релізу або стеку |
| `rollback({app, deployedBy?})` | Відхиляє запит до будь-якої мутації; виберіть попередній реліз через робочий процес стеку |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням наявності артефакту |
| `listDeployableApps()` | Порожній список: виконавець артефактів для окремих застосунків не встановлений |

Історичні мітки стратегій зберігаються як зафіксовані запити, а не як доказ виконаного розгортання.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Виявлення цілей під керуванням Omnitron через Docker та SSH.

| Метод | Дія |
| ------ | ------ |
| `discoverContainers()` | Сканувати локальний Docker |
| `discoverNodes({hosts})` | Просканувати вказані хости через SSH |
| `scanAll()` | Комбіноване сканування |

Використовується командою `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується сюди для отримання
оновлень інтерфейсу в реальному часі.

| Метод | Дія |
| ------ | ------ |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, що належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи доступні для переглядачів. Публікація є внутрішньою функцією демона.

Типізовані константи каналів та корисні навантаження подій експортуються з
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — включно з `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, а також типи `DaemonEvent<T>` і `EventChannel`):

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
| `getNode({nodeId})` | Інспектувати один вузол |
| `getSummary()` | Зведений стан здоров’я та лічильники |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити або понизити роль вузла |
| `drainNode({nodeId})` | Вивести робочі навантаження з вузла |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
операції зміни стану (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
ролі `operator`. Планувальник фіксує локальну активність для власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки стану — виконують HTTP / TCP / DB-перевірки на вимогу.

| Метод | Дія |
| ------ | ------ |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентар підготовленої інфраструктури, керування контейнерами та вхідний трафік під керуванням хоста.

| Метод | Дія |
| ------ | ------ |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначені хост, порт та облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Останні рядки журналів одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустити керований контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Зупинити керований контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Видалити керований контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Перевірити наявну інфраструктуру стеку для збереження без її приведення до цільового стану |
| `provisionStack` / `inspectHostServices` | Привести до цільового стану або інспектувати інфраструктуру на хості виконання |
| `observeHostStartup` | Опитувати вибрані юніти хоста без читання командних рядків, журналів чи облікових даних |
| `selectGatewayModule` | Перевірити та вибрати переглянутий Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на ingress або прочитати налаштований і спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевіркою покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення за очікуваним поколінням |
| `recoverHostIngress` | Відновити перервану публікацію ingress |

Переглядачі можуть читати інвентар і журнали. Запуск, зупинка та видалення контейнерів
вимагають ролі оператора або адміністратора. Деталі підключення, підготовка інфраструктури,
інспекція хоста та вибір шлюзу допускають операторів, адміністраторів та автентифіковані
машини. Налаштування ingress, відкат перехоплення та відновлення вимагають `admin`
або `service_role`. Сервісний обліковий запис надає доступ лише до тих методів, які його допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Останні рядки журналів |
| `listDeployments({namespace?})` | Список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Послідовний перезапуск |
| `listServices({namespace?})` | Список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується командою `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити до журналів та потокове читання.

| Метод | Дія |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати журнали |
| `getLogStats()` | Статистика розміру та ротації журналів за кожним застосунком |
| `getIngestionStats()` | Загальна кількість прийнятих і відкинутих записів та глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів від найстаріших до новіших (за замовчуванням 100) |
| `readLocalLaunchLogs({app, ...})` | Читати локальні файли запуску stdout/stderr (`service_role`) |

`omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
повнотекстовий фільтр називається `search`, а не `grep`, і `streamLogs` працює
через опитування — він повертає сторінку станом на поточний момент, а не утримує
відкриту підписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевіряти зареєстровану машину, переглядати історію її стану або керувати її програмним забезпеченням. Порядок операцій див. у розділі [Доставка та відновлення Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| --------------- | ------- |
| Інвентар | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh і телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Відновлення історії (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчання з доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка та активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм смуги безвідмовної роботи, який вебзастосунок використовує для відображення
зелених, жовтих і червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація Xec та shell, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні ідентифікатори запусків, згенеровані клієнтом, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Мутації мають записувати аудиторський намір до набуття чинності.

| Метод | Дія |
| ------ | ------ |
| `createPipeline(definition)` | Визначити пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити переглянуте визначення зі збереженням його ID та історії запусків |
| `getPipeline({id})` | Прочитати один пайплайн, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Отримати список усіх зареєстрованих визначень |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують поточні цілі, а запуски — цілі, зафіксовані під час прийняття. |
| `deletePipeline({id})` | Видалити пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Одноразово взяти в роботу переглянутий запит або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити з переглянутої контрольної точки, зберігаючи виконану роботу та блокуючи невизначені побічні ефекти |
| `reconcileRun({runId})` | Перевірити квитанції віддаленого запуску без диспетчеризації, зберігаючи сходження до цільового стану або невідомий результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати та запустити через той самий контракт стабільного ідентифікатора запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення керованого виконання |
| `getRunStatus({runId})` | Один запуск з обмеженим виводом по кожному кроку та діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не включають вивід кроків і параметри |
| `inspectPhysicalRestore({project, stack, ...})` | Перевірити репетицію фізичного відновлення PostgreSQL та зафіксовані для неї свідчення |

Див. [автоматизація Xec](./automation.md) щодо лімітів виконання, перегляду ревізій, скасування та відновлення після збоїв. Крок типу `kind: "release"` містить `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Верифікований резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають свідчення про спостережувану інсталяцію та власника окремо від збереженого визначення. Див. [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованою пісочницею для недовіреного коду агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступна лише адміністраторам: вона фіксує декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Операція повертає `refreshed` і `failures` для кожного застосунку, зберігаючи попередні метадані в разі збою. Операції переглядача `getTopology` і `getTopologyWorkspace` повідомляють джерело декларацій, час фіксації та попередження щодо покриття без імпортування коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція переглядача. Вона порівнює збережені хеші архівів і кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її вузловий аналог, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає як користувачів-читачів, так і автентифіковані сервісні ідентичності кластера. Обидві операції працюють лише на читання, є обмеженими та відсутні в опитуванні стану. Див. [докази релізу](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція переглядача. Вона повертає перевірки передумов із позначками часу, заплановані зміни та явне неперевірене покриття без розгортання інфраструктури чи імпортування коду початкового завантаження застосунків. Імпортовані імена конфігурації розв'язуються в ту саму область виконання, що й Start; звіт зберігає публічні імена проєкту та стека. Одночасні читачі спільно використовують поточну інспекцію, що виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу для кожного вузла.

| Категорія методів | Методи |
| ----------------- | ------ |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки й топологія проєкту | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільова робоча область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка й відновлення на вузлі-отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація й передача на вузлі-отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступна лише адміністраторам. Без `review` вона формує попередній перегляд перезавантаження шлюзу локального робочого дерева для однієї зміни `lua/*.lua` між двома різними 40-символьними комітами Git відносно змонтованого чекауту та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передача `retainedStop` (UUID v4 у нижньому регістрі поточної завершеної зупинки `--keep-infrastructure` для вимкненого локального стека) переглядає холодний шлюз чекауту без запуску застосунків (`savedStart: null`, `launch: 'separate-review-required'`). Передача повернутого 64-символьного дайджесту SHA-256 `review` застосовує саме цей перехід і фіксує в аудиті `project.infrastructure.reload-gateway` (включно з `retainedStop`, якщо він присутній) без запису локальних шляхів, вмісту файлів або спостережень воркера.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидві доступні лише адміністраторам) координують перевірене відновлення після відхиленого прямого завантаження шлюзу. `reviewGatewayPreparation` перевіряє обидва дерева встановлених застосунків, прямий селектор, поточне покоління обслуговування та докази відхилення під орендою хоста, повертаючи `{ gatewayReview }`. Передача `gatewayReview` у `retryPublishedApplications` виконує одну повторну спробу лише для статичних ресурсів без перевстановлення застосунків, зміни селектора чи перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування ввімкнених стеків і простір імен робочої області. Базова назва каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перш ніж переносити проєкт до іншого каталогу релізу. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Використовуйте незмінний каталог релізу для оновлень; інакше змінне символічне посилання `current` може призвести до розбіжності між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають роль `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; CRUD-операції проєкту (`addProject`, `updateProject`, `removeProject`) та CRUD-операції стека (`createStack`, `deleteStack`) — `admin`. Цільові мутації (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають роль `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочої області](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і `stopStack({ project, stack, review?, keepInfrastructure? })` використовують однаковий строгий булевий режим. Якщо параметр опущено або передано `false`, контейнери стека видаляються після зупинки застосунків; `true` зберігає їх та їхнє володіння. Рядки, числа та `null` є недійсними. Режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його перемикання робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` переносить вибраний режим через перезавантаження сторінки та бекенду. Збереження інфраструктури зберігає вибір релізу, але вимикає автоматичний запуск застосунків — так само, як і повна зупинка. Воно не додає шлях виконання лише для адміністраторів і не надає переглядачеві дозволу на зміни.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операції для зашифрованих секретів.

| Метод | Ефект |
| ----- | ----- |
| `get({key})` | Розшифрувати та прочитати один секрет |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелік ключів (значення приховані) |
| `generate({key, bytes?, encoding?})` | Згенерувати та зберегти випадковий секрет без повернення його відкритого тексту |
| `copy({from, to})` | Скопіювати секрет між ключами сховища без розкриття його відкритого тексту |

Завжди захищено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна взаємодія, використовується в кластерному режимі).

| Метод | Ефект |
| ----- | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати дані синхронізації, що очікують обробки |
| `issueAlertDrill()` | Поставити в чергу маркований тестовий інцидент на воркері для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати докази воркера для початкового тікета. Обидва методи навчальної тривоги вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; ідентичність адміністратора або сервісу |
| `acknowledgeReconciliation({proofs})` | Врегулювати збережені докази відносно прив'язаних до корисного навантаження доказів бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтверджувати вивантажений пакет або врегульовувати історичні докази. Адміністратори перевіряють і відновлюють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. Інспекція виконується за замовчуванням. Передайте `restore: true` для відновлення. Контролер прив'язує кожен пакет до його автентифікованого з'єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

Виробнича реплікація використовує автентифіковане mesh-з'єднання майстра для отримання пакетів `drainBuffer` від кожного підлеглого вузла. Майстер завантажує пакет перед викликом `ackDrained`; очікувані записи залишаються доступними для повторної спроби до підтвердження. Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи журналюються як помилки та підтверджуються явно.

Під час діагностики реплікації перевіряйте очікувані записи, останнє підтвердження, доступність вузлів і журнали mesh-мережі. Недоступний показник означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентаризація хоста.

| Метод | Ефект |
| ----- | ----- |
| `getSnapshot({ fresh? }?)` | ЦП хоста, пам'ять, точки монтування, зовнішні інтерфейси, контейнери та запущений демон. Свіже читання очікує на один спільний збір даних, коли кешований знімок застарів. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Дія |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретранслятора для авторизованих читачів і машинних вузлів на майстрі |
| `previewReset({ scope })` | `admin` | Попередній перегляд розмірів зачеплених таблиць (`TelemetryResetPreview`) і видача одноразового UUID перевірки, дійсного протягом 2 хвилин |
| `resetHistory({ scope, review })` | `admin` | Перевірка прив'язаного запиту на перевірку, очищення вибраних таблиць і фіксація квитанції аудиту `telemetry.reset` в одній транзакції (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Пошук зафіксованого `TelemetryResetResult` (або `null`) після втраченої відповіді підтвердження |

Воркери використовують автентифікований протокол `OmnitronSync` для реплікації журналів і метрик; контролер підтверджує зафіксовані дані (див. [докази реплікації](./cluster.md)).

Операції скидання вимагають контролера PostgreSQL із увімкненим сховищем аудиту (воркери/підлеглі вузли та демони лише на SQLite відхиляють їх). Кожна перевірка прив'язана до `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) викликача та ідентифікатора бази даних/таблиці (`oid` і `pg_relation_filenode`), спливає через 120 секунд і витрачається до початку виконання в базі даних.

Спільні DTO та перевірки типів під час виконання експортуються з `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` і `isTelemetryResetResult`. Див. [`omnitron telemetry reset`](./cli.md#telemetry-reset) та [Скидання історії телеметрії](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, довговічна епоха, актуальність оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локальне пониження статусу та звільнення епохи цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або сервісного ідентифікатора площини керування. Пониження статусу вимагає прав адміністратора. Колишні анонімні методи голосування та heartbeat видалено. Спостереження оренди не є бар'єром для віддалених ефектів; див. [координацію кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приймання та запити до розподілених трасувань.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати пакет спанів |
| `getTrace({traceId})` | Отримати одне трасування |
| `queryTraces(filter)` | Фільтрація за сервісом / операцією / тривалістю / тегами / часовим діапазоном |
| `getServiceMap()` | Побудована топологія викликів сервісів |

## Огляд ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспектування лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл і масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, вимкнення, секрети, зміна ролей |
| анонімна    | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сесій |

Методи одного й того самого сервісу можуть відрізнятися за роллю:
- `OmnitronAuth.signIn` є анонімним;
  `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача
  (`@Public({ auth: true })`), працюючи з власним ідентифікатором викликача
  — без обмеження лише для адміністратора.
- `OmnitronProject.listProjects` має роль viewer;
  `OmnitronProject.startStack` — operator; `OmnitronProject.deleteStack`
  — admin.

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

Той самий код працює з віддаленим демоном, якщо замінити URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` також експортує спільні допоміжні утиліти площини керування, зокрема `isLostRpcAcknowledgement` (розрізняє неоднозначну втрату на рівні транспорту та підтверджене відхилення RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` і `projectStarterOptions`.

### Декларації початкового завантаження лише для запитів — `defineRequestOnly` {#define-request-only}

Коли ізольований артефакт початкового завантаження повинен приймати запити зі зміщенням порту, відкладаючи фонові завдання з побічними ефектами до явної перевірки, експортуйте його визначення за допомогою `defineRequestOnly(input, spec)` з `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Вона відфільтровує суто фонові модулі без портів прослуховування або відкритої топології, застосовує `spec.portOffset` та блокує хуки життєвого циклу, щоб читачі метаданих і звичайні власники процесів не могли випадково запустити відкладених воркерів.

## Антипатерни {#anti-patterns}

- **Виклик методів змінювання стану через публічну площину TCP без RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте їх лише за належною автентифікацією.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення з резервної копії) можуть виконуватися хвилинами — віддавайте перевагу патерну fire-and-forget (запустити операцію та опитувати статус) замість тривалого утримання RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своєму буфері вихідних повідомлень. Відстежуйте доставку через зареєстрований вузол і його квитанції збереження.
- **Сприйняття `OmnitronSync` як публічного API.** Це внутрішній механізм взаємодії між демонами. Його структура може змінюватися між релізами без попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` і `deployments`. Оператори можуть використовувати `previewTests` для перевірки вибірки тестів на запитаній ревізії проєкту перед запуском збірки. Виконання збірки та стан артефактів відокремлені від історії розгортань. Процес описано в [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає `available` і `list`; обидва методи доступні лише адміністраторам. Перевіряйте доступність, перш ніж інтерпретувати порожній результат як доказ того, що жодна операція не виконувалася. Журнал аудиту фіксує, хто запитував зміни площини керування та їхні результати.

## Адміністрування консолі та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Див. [Доступ до консолі](./access.md) щодо транзакцій, аудиту та відкликання.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Див. [Робочий простір SSH](./terminal.md) щодо володіння, верифікації хоста та обмеженого бінарного вводу/виводу. Обидва сервіси зареєстровані на майстрі; вони не є API керування користувачами застосунків.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікований ідентифікатор сервісу в mesh-мережі |

`OmnitronFiles` — це API адміністратора лише на майстрі: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; мутації та читання вмісту вимагають наміру аудиту.

`OmnitronFileNode.invoke` працює на кожному вузлі та приймає типізований файловий протокол v1 лише від автентифікованих сервісних вузлів площини керування. Він реалізує доступ на рівні ОС, приватне проміжне розміщення та довговічні квитанції запису. Це не проксі-сервер RPC для браузера або застосунку. Див. [Файловий робочий простір](./files.md).


Операції зупинки, відновлення роботи, маршрутизації та передавання керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані. `stopStack` і `resumeInstalledStack` координують їх від імені оператора. Вузли перевіряють володіння та допуск перед застосуванням ефекту. Їхні довговічні квитанції доступні контролеру після переривання транспорту.

`OmnitronProject` також координує перевірені адитивні міграції PostgreSQL за допомогою шести методів (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегуючи блокування записувачів і довговічне збереження результатів незалежному локальному сервісу `OmnitronPreservedDataOwner` на Unix-сокеті отримувача (`serveMigrationDataOwner` з `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` додатково надає `markNotificationsRead` (і `inboxFor` у `notifications`) разом з `OmnitronAlerts.markNotificationsRead` для синхронізації квитанцій прочитання приватних вхідних повідомлень через Netron (`daemon.inbox_changed`). Мутації контейнерів в `OmnitronInfra` приймають `ManagedContainerTarget` (`expectedContainerId`), щоб застаріла дія не могла вплинути на перестворений контейнер. Див. [Перевірені адитивні міграції PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Див. також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному методу тут
- [Консоль](./console.md) — вебзастосунок використовує ті самі сервіси
