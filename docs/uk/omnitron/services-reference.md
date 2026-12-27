---
sidebar_position: 6
id: "uk/omnitron/services-reference"
slug: "/uk/docs/omnitron/services-reference"
title: "Довідник сервісів"
description: "Усі RPC-сервіси, які надає демон: назви, методи та ролі."
locale: "uk"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Довідник сервісів {#services-reference}

Нижче наведено ідентифікатори сервісів і кількість публічних методів для [проіндексованого вихідного коду](../reference/api-index.mdx). Ролі, транспортні обмеження та увімкнені модулі визначають, які виклики може виконувати клієнт. Локальний адміністратор і зареєстрований вузол використовують різні сервіси для перегляду передачі потоку. [Автентифікація демона](./daemon.md#auth-flow)

Повторно перевірте цю сторінку з кореня репозиторію вебсайту, замінивши зразковий шлях
на вашу окремо отриману робочу копію вихідного коду Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Перевірка зчитує кожен клас сервісу та його власні методи `@Public` із демона й імпортованого сервісу стану Titan, а потім порівнює їх із таблицею. Див.
[інструкції щодо отримання вихідного коду](../community/contributing.md#work-on-the-documentation).

## Швидкий покажчик {#quick-index}

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю (типове) |
| ---- | ------------------------------ | ------ | --------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | читання площини керування (статус); локальний адміністратор Unix (адреса керування та публікація Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (ефективні дозволи) + admin (облікові записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активна сесія людини / довірений локальний CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (читання) + operator (зміни) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | змішане (5 allowAnonymous; 2 з автентифікацією) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (читання) + admin (зміни) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (історія) + operator (розгортання/відкат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (підписка, скасування підписки, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Читання для viewer та зміни інвентарю для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Оператори переглядають графи та надсилають пропозиції кімнат. Адміністратори керують активаціями та доставками. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Адміністратор готує, запрошує, відкликає, доставляє та перевіряє квитанцію контролера-отримувача. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зареєстрована ідентичність сервісу та допуск передачі для перевірки вузла й квитанції. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Інвентар для viewer, керування контейнерами для operator, обмежені дії з хостом і шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запитів журналів і статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Інвентар для viewer, операції з пакетами для operator, відновлення для admin, навчання та системні переходи |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Кожна операція перевіряє свою зареєстровану ідентичність, підпис або доказ, специфічний для церемонії. [Відновлення власника](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активна сесія людини / довірений локальний CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Читання та перегляд для viewer, запуск/зупинка для operator, керування реєстраціями, перезавантаження локального шлюзу та протокол отримувача машинних облікових даних для адміністратора |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Інвентар для viewer, тестовий перегляд, журнали, збірка й атестація для operator, очищення та перевизначення для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Адміністратор інстансу через приватний локальний Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Дії кімнати для operator, інструменти в межах кроку та локально підключені адаптери. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Читання площини керування, обмежене відновлення та операції навчань лише для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Автентифікована статистика ретрансляції |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (читання); operator/admin (приймання даних) |

Участь у кластері доступна на контролерах, воркерах і автономних демонах:

| Файл | Ідентифікатор сервісу (Netron) | Методи | Обмеження за роллю |
| ---- | ------------------------------ | ------ | ------------------ |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | автентифіковане читання та зняття повноважень адміністратором |

А також основний супервізор:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | --------------------- | ------ | ------------------ |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | змішане — див. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон відкриває свій захищений ролями фасад метрик та імпортує сервіс стану Titan:

| Файл | Ідентифікатор сервісу | Методи | Обмеження за роллю |
| ---- | --------------------- | ------ | ------------------ |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Читання для viewer/площини керування (зокрема `getStorageStatus`); `flush` для operator/площини керування; `cleanup` та `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публічні `live` і `ready`, 5 детальних методів потребують доступу на читання до площини керування |

`OmnitronMetrics` вимагає авторизації для кожного методу. Використовуйте `omnitron doctor`, щоб перевірити, які діагностичні методи конкретний демон відкриває для неавтентифікованого з'єднання. Він звітує про виявлену доступність як `auth.anonymous-surface`.

## Правила іменування {#naming-convention}

Більшість ідентифікаторів сервісів використовують форму PascalCase `Omnitron<Subsystem>` без
суфікса версії. `Health@1.0.0` є винятком, і його не планується
перейменовувати: цей ідентифікатор є власною версіонованою формою Netron, оголошеною в
`@omnitron-dev/titan-health` для кожного застосунку, який імпортує цей
модуль, тому omnitron не може його змінювати. Надсилайте запити до нього разом із суфіксом.

## Що містить список `availableServices` {#what-availableservices-lists}

Коли виклик `query_interface` завершується помилкою, демон записує в журнал ідентифікатори, які він має.
Цей список є **надмножиною** цієї сторінки: керовані застосунки реєструють
власні сервіси в тому самому реєстрі Netron. Застосунок може
зареєструвати `TransformWorker` поряд із власними сервісами демона.
Наявність назви в цьому списку не свідчить про те, що це сервіс демона, а її відсутність
на цій сторінці не означає прогалину.

Надсилайте запити до сервісів через стандартний механізм інтерфейсів Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI та вебзастосунок роблять саме це під капотом. Типізовані клієнтські
інтерфейси публікуються з підшляху `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); до інших сервісів можна звертатися
без типізації через `queryInterface(serviceId)`.

## Огляд за сервісами {#per-service-summary}

У кожному підрозділі наведено методи, які ви можете викликати безпосередньо. Повні
типи параметрів і значень, що повертаються, дивіться у `src/services/<name>.rpc-service.ts`
та типах `src/shared/dto/`, які він імпортує.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила сповіщень і доставка для визначених оператором порогів (метрика
перевищує значення, застосунок аварійно завершився N разів тощо).

| Метод | Дія |
| ----- | --- |
| `getRules()` | Усі правила сповіщень |
| `createRule(...)` | Визначити нове правило |
| `updateRule({id, updates})` | Оновити правило |
| `deleteRule({id})` | Видалити правило |
| `getEvents({ruleId?, status?, limit?})` | Події спрацювання сповіщень |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Позначити як підтверджене |
| `getActiveAlerts()` | Поточні активні, нерозв'язані сповіщення |
| `getSummary()` | Зведена кількість (відкриті / підтверджені / розв'язані) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Автентифікація користувачів, керування сесіями, видача JWT.

| Метод | Дія |
| ----- | --- |
| `signIn(credentials)` | Розпочати сесію; повертає JWT + ідентифікатор сесії |
| `validateToken({token})` | Перевірити JWT; повертає твердження (claims) |
| `validateSession({sessionId})` | Перевірити ідентифікатор сесії |
| `refreshSession({sessionId})` | Оновити термін дії сесії |
| `signOut({sessionId})` | Завершити сесію |
| `getActiveSessions()` | Перелічити власні активні сесії викликача |
| `changePassword({oldPassword, newPassword})` | Самостійна зміна пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` та
`signOut` усі мають прапорець `allowAnonymous` (ідентифікатор сесії / токен є
обліковими даними). `getActiveSessions` і `changePassword` мають декоратор
`@Public({ auth: true })` — будь-який автентифікований викликач працює зі
своєю власною ідентичністю (без обмеження роллю admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервне копіювання баз даних, відновлення, планування за розкладом.

| Метод | Дія |
| ----- | --- |
| `createBackup({database, compress?, operationId?})` | Одноразове резервне копіювання однієї бази даних |
| `createArtifactBackup({project, stack, kind, bucket?})` | Зберегти `storage-objects` (явно вказаний бакет) або `tor-keys` одного стеку |
| `createAllBackups(...)` | Створити резервні копії кожної зареєстрованої бази даних |
| `createFullBackup(...)` | Повне резервне копіювання, включно зі станом поза базами даних |
| `listBackups({database?})` | Перелічити доступні резервні копії |
| `restoreBackup({backupId, operationId?})` | Відновити з резервної копії |
| `deleteBackup({backupId})` | Видалити файл резервної копії |
| `setSchedule({database, cron})` | Налаштувати періодичне резервне копіювання |
| `getSchedule({database})` | Прочитати поточний розклад |
| `listSchedules()` | Усі налаштовані розклади |
| `getBackupStatus()` | Ефективний бюджет передачі баз даних, результати розкладів, наступні запуски та покриття стеків |
| `removeSchedule({database})` | Видалити розклад |
| `listOperations()` | Квитанції незавершених операцій резервного копіювання та відновлення, включно з переглянутими резервними копіями з невідомим статусом |
| `getOperation({id})` | Прочитати збережену квитанцію операції або `null`, якщо її немає |
| `cancelOperation({id, revision})` | Надіслати запит на скасування точної переглянутої ревізії операції |
| `reconcileOperation({id, revision})` | Перевірити збережені свідчення виконання після втрати володіння бекендом; ніколи не повторює ефект |
| `acknowledgeUnknownBackup({id, revision, reason})` | Записати рішення адміністратора дозволити нове резервне копіювання, зберігаючи невідомий результат і обмеження на відновлення; доступно з 0.4.13 |

Керується командами `omnitron backup`. Операції читання (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) обмежені роллю
`viewer`; кожна зміна потребує ролі `admin`.

Ідентифікатор операції позначає одну спробу;
його повторне використання не запускає резервне копіювання або відновлення знову. Прочитайте останню квитанцію
перед скасуванням або звіркою: змінена ревізія буде відхилена. Скасування
може повернути `cancelling` або `unknown`, доки завершення не підтверджено, і не
скасовує записи до бази даних, уже застосовані відновленням. Звірка спостерігає за
зафіксованим ресурсом виконання; вона не може зробити висновок про успіх за відсутнім процесом або
повторно відтворити непідтверджену операцію. Адміністративний розгляд фіксує автентифікованого суб'єкта
та точну ревізію; він не сертифікує архів і не зупиняє виконавця. Див.
[розгляд невідомої резервної копії](./cli.md#backup-unknown-review), щоб дізнатися про допуск у режимах онлайн/офлайн
та вимогу сумісного середовища виконання.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для сумісності до застарілих записів операцій на рівні окремих застосунків.

| Метод | Дія |
| ----- | --- |
| `deployApp({app, version, strategy?, deployedBy?})` | Відхиляє запит: використовуйте робочий процес розгортання релізу/стека |
| `rollback({app, deployedBy?})` | Відхиляє запит до будь-якої зміни стану; виберіть попередній реліз через робочий процес стека |
| `getHistory({app?, limit?})` | Збережені застарілі записи операцій; мітки не є підтвердженням наявності артефактів |
| `listDeployableApps()` | Порожній список: виконавець артефактів на рівні окремих застосунків не встановлений |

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

Міжпроцесна шина подій поверх Netron. Вебзастосунок підписується тут на
оновлення інтерфейсу в реальному часі.

| Метод | Дія |
| ----- | --- |
| `subscribe({channels, ...})` | Зареєструвати підписника; повертає `subscriberId` |
| `unsubscribe()` | Скасувати підписку, яка належить поточному з’єднанню |
| `getStats()` | Кількість підписників |

Усі три методи доступні спостерігачам. Публікація відбувається всередині демона.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Міжвузлові операції з флотом: реєстрація вузлів, виведення навантажень, призначення ролей.

| Метод | Дія |
| ----- | --- |
| `listNodes()` | Усі зареєстровані вузли |
| `getNode({nodeId})` | Перевірити один вузол |
| `getSummary()` | Агрегований стан здоров’я / лічильники |
| `registerNode(registration)` | Додати вузол до флоту |
| `removeNode({nodeId})` | Видалити |
| `setRole({nodeId, role})` | Підвищити / понизити роль вузла |
| `drainNode({nodeId})` | Вивести робочі навантаження з вузла |

Операції читання (`listNodes`, `getNode`, `getSummary`) вимагають ролі `viewer`;
операції зміни (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
ролі `operator`. Планувальник фіксує локальну активність у межах власної реєстрації.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активні перевірки справності — виконує HTTP / TCP / БД-перевірки на вимогу.

| Метод | Дія |
| ----- | --- |
| `checkApp({appName, port?})` | Перевірити один застосунок |
| `checkApps()` | Перевірити кожен застосунок |
| `checkInfrastructure()` | Перевірити Postgres / Redis тощо |
| `checkAll()` | Повний звіт про стан платформи |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Інвентаризація розгорнутої інфраструктури, керування контейнерами та вхідним трафіком (ingress), яким володіє хост.

| Метод | Дія |
| ----- | --- |
| `getState()` | Повний стан інфраструктури (контейнери, змінні середовища, мережі) |
| `listContainers()` | Усі керовані контейнери |
| `getConnectionInfo({service})` | Визначені хост / порт / облікові дані для логічного сервісу |
| `getContainerLogs({container, tail?})` | Отримати останні рядки журналів одного контейнера |
| `startContainer({container})` | Запустити керований контейнер |
| `stopContainer({container})` | Зупинити керований контейнер |
| `removeContainer({container})` | Видалити керований контейнер |
| `reviewStack` | Перевірити наявну інфраструктуру стека для збереження без її узгодження |
| `provisionStack` / `inspectHostServices` | Узгодити або перевірити інфраструктуру на хості, що виконує операцію |
| `observeHostStartup` | Опитувати вибрані системні одиниці хоста без читання командних рядків, журналів або облікових даних |
| `selectGatewayModule` | Перевірити та вибрати переглянутий Lua-модуль на збереженому шлюзі під час зупинки отримувача |
| `configureHostIngress` / `getHostIngress` | Налаштувати право власності на ingress або прочитати налаштований/спостережуваний стан |
| `checkHostIngress` / `validateHostIngress` | Перевірити запропоновану зміну та провалідувати вхідні дані для публікації |
| `applyHostIngress` / `removeHostIngress` | Опублікувати або видалити ingress власника з перевірками покоління |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Відновити власника або відкотити перехоплення керування за очікуваним поколінням |
| `recoverHostIngress` | Відновити перервану публікацію ingress |

Спостерігачі можуть читати інвентар і журнали. Для запуску, зупинки та видалення
контейнерів потрібен оператор або адміністратор. Доступ до деталей підключення,
розгортання інфраструктури, інспектування хоста та вибору шлюзу надається операторам,
адміністраторам та автентифікованим машинам. Налаштування ingress, відкат
перехоплення керування та відновлення вимагають ролі `admin` або `service_role`.
Сервісні облікові дані надають доступ лише до тих методів, які їх допускають.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Інтеграція з Kubernetes.

| Метод | Дія |
| ----- | --- |
| `listPods({namespace?, labelSelector?})` | Отримати список подів |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Видалити под |
| `getPodLogs({name, namespace?, tail?})` | Отримати останні рядки журналів |
| `listDeployments({namespace?})` | Отримати список розгортань |
| `scaleDeployment({name, replicas, namespace?})` | Масштабувати |
| `restartDeployment({name, namespace?})` | Поступовий перезапуск |
| `listServices({namespace?})` | Отримати список сервісів |
| `execInPod({pod, command, namespace?})` | Виконати команду в поді |

Керується через `omnitron k8s ...`. Кожен метод вимагає ролі `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запити та потокове передавання журналів.

| Метод | Дія |
| ----- | --- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фільтрувати журнали |
| `getLogStats()` | Статистика розміру та ротації журналів на рівні окремих застосунків |
| `getIngestionStats()` | Загальна кількість прийнятих / відкинутих записів і глибина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Останні `tail` записів, від найстаріших до найновіших (типово 100) |

Команда `omnitron logs` викликає `queryLogs` або `streamLogs`. Зверніть увагу, що
для повнотекстового фільтра використовується параметр `search`, а не `grep`, і `streamLogs`
працює за принципом опитування — він повертає сторінку записів до поточного моменту,
а не утримує відкриту підписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Використовуйте `OmnitronNodes`, щоб перевіряти зареєстровану машину, переглядати історію її справності або керувати її програмним забезпеченням. Порядок операцій наведено в розділі [Доставка та відновлення для Linux](./cluster.md#linux-system-delivery).

| Категорія методів | Методи |
| ----------------- | ------ |
| Інвентаризація | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Перевірки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Історія | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Різне | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Віддалений демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-мережа та телеметрія | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Історичне відновлення (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операції з бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Навчальне тестування доставки сповіщень](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Відновлення пасивного етапу | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка й активація системи | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Оновлення | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Кероване розгортання бекенду | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Містить механізм формування шкали безвідмовної роботи, який вебзастосунок використовує
для відображення зелених/жовтих/червоних індикаторів доступності.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизація на базі Xec і shell, спільна для Console, CLI та локального MCP. Починаючи з Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` і стабільні ідентифікатори запусків, згенеровані стороною виклику, використовують єдиний надійний контракт виконання. Усі методи вимагають ролі `admin`; сесія людини повторно перевіряється на межі сервісу. Операції зміни стану мають зафіксувати аудиторський намір перед набуттям чинності.

| Метод | Дія |
| ----- | --- |
| `createPipeline(definition)` | Визначити конвеєр |
| `updatePipeline({id, definition, expectedRevision})` | Умовно замінити переглянуте визначення, зберігаючи його ID та історію запусків |
| `getPipeline({id})` | Прочитати один конвеєр, його ревізію та можливість умовного оновлення |
| `listPipelines()` | Отримати список усіх зареєстрованих визначень |
| `listWorkspace({project, stack?, limit?})` | Повернути визначення та зведення історичних запусків для вибраного робочого простору. Визначення використовують свої поточні цілі, а запуски — цілі, зафіксовані під час прийняття. |
| `deletePipeline({id})` | Видалити конвеєр |
| `prepareRun({runId, id, expectedRevision, params?})` | Зберегти стабільний запит без його виконання |
| `startRun({runId, expectedDigest, params?})` | Захопити переглянутий запит один раз або відновити його наявну квитанцію |
| `resumeRun({runId, expectedDigest, params?})` | Продовжити виконання з переглянутої контрольної точки, зберігаючи завершену роботу та блокуючи невизначені ефекти |
| `reconcileRun({runId})` | Перевірити віддалені квитанції запуску без відправлення команд, зберігаючи збіжність цілі або невизначений результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Підготувати й запустити через той самий контракт зі стабільним ідентифікатором запуску |
| `cancelRun({runId})` | Надіслати запит на скасування та дочекатися завершення підконтрольного виконання |
| `getRunStatus({runId})` | Інформація про один запуск з обмеженим виводом по кроках і діагностикою |
| `listRuns({pipelineId?, limit?})` | Обмежені зведення історії; не включають вивід кроків і параметри |

Докладніше про обмеження виконання, перегляд ревізій, скасування та відновлення після збоїв дивіться в розділі [Автоматизація Xec](./automation.md). Крок `kind: "release"` містить об’єкт `PipelineReleaseTarget`: зареєстрований проєкт, стек, застосунок, ідентифікатор артефакту-виробника та скомпільовану точку входу відносно пакета. Верифікований резидентний власник надає виконуваний файл. Записи `PipelineReleaseExecution` для кожної спроби зберігають спостережувані дані про встановлення та власника окремо від збереженого визначення. Дивіться [закріплені кроки релізу](./automation.md#execute-a-pinned-release). Дочірній процес не є ізольованим середовищем для недовіреного коду агентів.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступний лише адміністраторам: він фіксує декларації початкового завантаження в обмежених дочірніх процесах і зберігає останній успішний знімок. Метод повертає `refreshed` і помилки для кожного застосунку (`failures`), зберігаючи попередні метадані в разі збою. Операції з роллю `viewer` — `getTopology` і `getTopologyWorkspace` — повідомляють джерело декларацій, час фіксації та попередження щодо покриття без імпорту коду початкового завантаження. Див. [покриття декларацій](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — це явна операція з роллю `viewer`. Вона порівнює збережені хеші архівів і кількість байтів із каталогом релізів, повідомляє про змінені встановлені точки входу та метадані збірки фреймворку й ніколи не створює квитанцій запуску. Її відповідник на вузлі, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, приймає канонічні ключі інвентарю власника та допускає читачів-людей і автентифіковані сервісні ідентичності кластера. Обидві операції працюють лише для читання, є обмеженими та відсутні в опитуванні стану. Див. [дані про реліз](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — це операція з роллю `viewer`. Вона повертає перевірки передумов із позначками часу, заплановані зміни та явне неперевірене покриття без розгортання інфраструктури чи імпорту початкового завантаження застосунків. Імпортовані імена конфігурацій розв’язуються в ту саму область виконання, що й Start; звіт зберігає публічні назви проєкту та стека. Одночасні читачі спільно використовують перевірку, що вже виконується. Див. [готовність перед запуском](./console.md#stacks).

Реєстр проєктів і стеків надає перевірки релізів, операції з обліковими записами, володіння інфраструктурою та квитанції життєвого циклу на рівні вузла.

| Категорія методів | Методи |
| --------------- | ------- |
| Проєкти | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Застосунки й топологія проєкту | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Цільовий робочий простір | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Інвентар стеків | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Життєвий цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Володіння інфраструктурою | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфігурація хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Облікові записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Зупинка та відновлення на вузлі-отримувачі | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизація та передача на вузлі-отримувачі | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Розміщення | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Підготовка релізу | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Міграція та відновлення | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Розгортання | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` доступний лише адміністраторам. Без параметра `review` він здійснює попередній перегляд перезавантаження шлюзу локального робочого дерева для єдиної зміни `lua/*.lua` між двома різними 40-символьними комітами Git відносно змонтованої робочої копії та збереженого контейнера (`operation: 'reload'` або `'adopt'`). Передавання поверненого 64-символьного дайджесту SHA-256 `review` застосовує саме цей перехід і реєструє подію аудиту `project.infrastructure.reload-gateway` без запису локальних шляхів, вмісту файлів чи спостережень за воркером.

`reviewGatewayPreparation` і `retryPublishedApplications` (обидва доступні лише адміністраторам) координують перевірене відновлення після відхиленого прямого завантаження шлюзу. `reviewGatewayPreparation` перевіряє обидва встановлені дерева застосунків, прямий селектор, покоління обслуговування та свідчення відмови під орендою хоста, повертаючи `{ gatewayReview }`. Передавання `gatewayReview` до `retryPublishedApplications` виконує єдину повторну спробу лише для статичних файлів без перевстановлення застосунків, зміни селектора або перезавантаження шлюзу.

`updateProject({ name, path })` змінює зареєстроване розташування, зберігаючи назву проєкту, історію реєстрації, налаштування увімкнених стеків і простір імен робочого простору. Базова назва каталогу не є запитом на перейменування. Зупиніть стеки, що працюють або запускаються, перед переміщенням проєкту в інший каталог релізу. Конфігурація перезавантажується з нового шляху під час наступного запуску. Відхилений шлях залишає реєстрацію без змін. Використовуйте для оновлень незмінний каталог релізу; інакше змінне символічне посилання `current` може призвести до розбіжності між визначеннями процесів та ідентичностями встановлених пакетів.

Ролі: усі операції читання (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) вимагають роль `viewer`; `startStack`, `stopStack` і `resumeInstalledStack` — `operator`; операції CRUD для проєктів (`addProject`, `updateProject`, `removeProject`) і стеків (`createStack`, `deleteStack`) — `admin`. Зміни цільового стану (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) також вимагають роль `admin`. Вони зберігають цільовий намір, а не виконувану конфігурацію розгортання. Див. [контракт робочого простору](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` і `stopStack({ project, stack, review?, keepInfrastructure? })` використовують однаковий строгий булевий режим. Якщо значення не передано або передано `false`, контейнери стека видаляються після зупинки застосунків; значення `true` зберігає їх і право власності на них. Рядки, числа та `null` є неприпустимими. Цей режим є частиною дайджесту перевірки, плану вузла та підписаного дозволу кластера; його зміна робить перевірку недійсною. Підтверджена квитанція збереження фіксує `keepInfrastructure: true`, `keptContainers` і порожній список `removedContainers`. Публічне поле `stopOperation.keepInfrastructure` переносить вибраний режим між перезавантаженнями сторінки та бекенду. Збереження інфраструктури зберігає вибір релізу, але вимикає автоматичний запуск застосунків, так само як і повна зупинка. Воно не додає шляху виконання лише для адміністратора й не надає ролі `viewer` дозволу на внесення змін.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Операції CRUD для зашифрованих секретів.

| Метод | Дія |
| ------ | ------ |
| `get({key})` | Розшифрувати та прочитати один |
| `set({key, value})` | Зашифрувати та зберегти |
| `delete({key})` | Видалити |
| `list()` | Перелік ключів (значення приховані) |

Завжди обмежено роллю `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Міждемонна синхронізація стану (міжсервісна взаємодія, використовується в кластерному режимі).

| Метод | Дія |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Отримати дані, що очікують на синхронізацію |
| `issueAlertDrill()` | Поставити в чергу на воркері позначений тестовий інцидент для автентифікованого контролера |
| `inspectAlertDrill(ticket)` | Прочитати свідчення воркера щодо початкового тікета. Обидва методи навчальної тривоги вимагають `service_role`. |
| `ackDrained({ids})` | Підтвердити дані, які викликач надійно прийняв |
| `getSyncStatus()` | Поточний стан синхронізації |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитати обмежену сторінку збережених історичних метрик; роль адміністратора або сервісна ідентичність |
| `acknowledgeReconciliation({proofs})` | Врегулювати збережені свідчення за прив’язаними до корисного навантаження доказами бази даних (лише сервісна ідентичність) |

`drainBuffer` і `readUnverifiedMetrics` приймають адміністраторів та автентифіковані машини. Лише `service_role` може підтверджувати вивантажений пакет або врегульовувати історичні свідчення. Адміністратори перевіряють і виправляють записи через `OmnitronNodes.reconcileNodeMetrics` на контролері. За замовчуванням виконується перевірка. Для виправлення передайте `restore: true`. Контролер прив’язує кожен пакет до свого автентифікованого з’єднання вузла. Усі ролі читання Console та автентифікована машина можуть викликати `getSyncStatus`.

У продуктивній реплікації використовується автентифіковане mesh-з’єднання майстра для отримання пакетів `drainBuffer` від кожного підлеглого вузла. Майстер поглинає пакет перед викликом `ackDrained`; записи в очікуванні залишаються доступними для повторної спроби до підтвердження. Відхилені записи залишаються в очікуванні. Остаточно відкинуті записи реєструються як помилки та підтверджуються явно.

Під час діагностики реплікації перевіряйте записи в очікуванні, останнє підтвердження, доступність вузлів і логи mesh-мережі. Недоступне значення означає невідомий стан, а не порожню чергу.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Інвентаризація хоста.

| Метод | Дія |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | ЦП, пам’ять, точки монтування, зовнішні інтерфейси, контейнери хоста та запущений демон. Свіже читання очікує на один спільний збір даних, коли кешований знімок застарів. |

Вебзастосунок використовує це для картки інформації про хост.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` повертає статистику ретрансляції авторизованим читачам і машинним вузлам на майстрі. Воркери використовують автентифікований протокол `OmnitronSync` для реплікації логів і метрик. Контролер підтверджує зафіксовані дані. Див. [підтвердження реплікації](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контролери, воркери та автономні демони повідомляють про свою участь. Зареєстрований контролер додатково повідомляє про свою оренду PostgreSQL.

| Метод | Дія |
| --- | --- |
| `getClusterState()` | Повноваження, причина, надійна епоха, актуальність оренди, спостережуваний лідер і кількість вузлів |
| `stepDown()` | Локально скласти повноваження та звільнити епоху цього контролера |
| `isLeader()` | Чи утримує цей вузол підтверджену актуальну оренду |

Усі операції читання вимагають ролі viewer/operator/admin або сервісної ідентичності площини керування. Складання повноважень вимагає адміністратора. Попередні анонімні методи голосування та пульсу видалено. Спостереження оренди не є бар’єром для віддалених ефектів; див. [координація кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Прийом і запит розподілених трасувань.

| Метод | Дія |
| ------ | ------ |
| `ingestSpan(span)` | Надіслати один спан |
| `ingestBatch({spans})` | Надіслати багато спанів |
| `getTrace({traceId})` | Одне трасування |
| `queryTraces(filter)` | Фільтрувати за сервісом / тривалістю / статусом / часовим діапазоном |
| `getServiceMap()` | Похідна топологія викликів сервісів |

## Підсумок ролей автентифікації {#auth-role-recap}

| Роль        | Учасники                           | Типові можливості |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Інспекція лише для читання |
| `operator`  | `operator`, `admin`                | Життєвий цикл + масштабування |
| `admin`     | лише `admin`                       | Довільне виконання, автоматизація, SSH, завершення роботи, секрети, зміна ролей |
| анонімний   | будь-хто з доступом до сокета      | `ping` і публічні кінцеві точки входу/сеансів |

Методи одного й того ж сервісу можуть різнитися за ролями:
- `OmnitronAuth.signIn` є анонімним; `OmnitronAuth.getActiveSessions` вимагає будь-якого автентифікованого викликача (`@Public({ auth: true })`), працюючи з власною ідентичністю викликача — без обмеження роллю `admin`.
- `OmnitronProject.listProjects` вимагає роль `viewer`; `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack` — `admin`.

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

Той самий код працює з віддаленим демоном, якщо замінити URL
(`tcp://server:9700`).

## Антипатерни {#anti-patterns}

- **Виклик методів змінення стану через публічну площину TCP без
  RBAC.** Методи рівня оператора змінюють стан застосунку — відкривайте доступ
  лише за належної автентифікації.
- **Тривалі виклики через RPC.** Деякі методи (розгортання, відновлення
  з резервної копії) можуть виконуватися хвилинами — віддавайте перевагу патернам fire-and-forget
  (запуск виконання та опитування статусу) замість тривалого утримання RPC-з'єднання.
- **Надсилання неавтентифікованої телеметрії до демона.** Керовані воркери зберігають записи реплікації у своїй черзі вихідних повідомлень (outbox). Відстежуйте доставлення через зареєстрований вузол та його квитанції збереження.
- **Використання `OmnitronSync` як публічного API.** Це внутрішній механізм
  взаємодії між демонами. Його структура може змінюватися між релізами без
  попередження.

## Сервіси релізів та аудиту {#release-and-audit-services}

`OmnitronRelease` надає методи `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` та
`deployments`. Оператори можуть використовувати `previewTests`, щоб переглянути вибірку тестів для
запитаної ревізії проєкту перед запуском збірки. Виконання збірки та стан артефактів відокремлені від історії
розгортань. Докладніше про робочий процес дивіться в розділі [Релізи та верифікація](./releases.md).

`OmnitronAudit` надає методи `available` і `list`, обидва доступні лише адміністраторам.
Перевіряйте доступність перед тим, як трактувати порожній результат як доказ того, що жодних
операцій не відбувалося. Журнал аудиту фіксує, хто запитував зміни в площині керування
та їхні результати.

## Адміністрування Console та SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Про транзакції, аудит і відкликання сесій дивіться в розділі [Доступ до Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Про володіння, перевірку хоста та обмежений бінарний ввід/вивід дивіться в розділі [Робочий простір SSH](./terminal.md). Обидва сервіси зареєстровані на головному вузлі (master); вони не є API для керування користувачами застосунку.


## Сервіси файлового робочого простору {#file-workspace-services}

| Файл | Ідентифікатор сервісу | Методи | Обмеження ролей |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | адміністратор + активна сесія людини / довірений локальний CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | автентифікована ідентичність сервісу mesh-мережі |

`OmnitronFiles` — це API адміністратора, доступний лише на головному вузлі (master): `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Кожен виклик повторно перевіряє повноваження людини; операції зміни стану та читання вмісту вимагають зазначення мети аудиту.

`OmnitronFileNode.invoke` виконується на кожному вузлі та приймає типізований файловий протокол v1 лише від автентифікованих сервісних вузлів площини керування. Він реалізує доступ до ОС, приватне проміжне зберігання (staging) та надійні квитанції запису. Це не RPC-проксі для браузера чи застосунку. Дивіться [Файловий робочий простір](./files.md).


Операції зупинки, відновлення, маршрутизації та передавання керування на боці отримувача в `OmnitronProject` приймають лише автентифіковані машинні облікові дані.
`stopStack` і `resumeInstalledStack` координують їх від імені оператора.
Вузли перевіряють право власності та допуск перед застосуванням ефекту. Їхні надійні
квитанції доступні контролеру після переривання транспорту.

## Дивіться також {#see-also}

- [Демон](./daemon.md) — сервіс `OmnitronDaemon` і модель автентифікації
- [Архітектура](./architecture.md) — де розташовані ці сервіси
- [CLI](./cli.md) — більшість команд безпосередньо відповідають одному з наведених тут методів
- [Console](./console.md) — вебзастосунок використовує ті самі сервіси
