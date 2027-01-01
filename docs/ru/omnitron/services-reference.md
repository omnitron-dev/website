---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник по сервисам"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Справочник по сервисам {#services-reference}

Ниже можно посмотреть идентификатор сервиса и количество публичных методов для [индексированного исходного кода](../reference/api-index.mdx). Роли, транспортные ограничения и включённые модули определяют, какие вызовы может выполнять клиент. Локальный администратор и зарегистрированный узел-участник используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Выполните повторную проверку этой страницы из корня репозитория веб-сайта, заменив пример пути на отдельно полученную рабочую копию исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки работоспособности Titan, а затем сравнивает их с таблицей. См. [инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Быстрый указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ролевой допуск (типовой) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение плоскости управления (статус); локальный администратор Unix (управляющий адрес и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие разрешения) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отметки о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | чтение для viewer, инвентарь и блокировки размещения (`drainNode`/`resumeNode`) для operator, автономный выпуск для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают графы и отправляют предложения комнат. Администраторы управляют активациями, доставками и уведомлениями о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет подтверждение принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентификация сервиса и допуск передачи для проверки узлом-участником и подтверждения получения. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Инвентарь и наблюдения за хранилищем для viewer, управление контейнерами для operator, допуск хранилища плоскости управления, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Инвентарь для viewer, операции с бандлами для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированную идентификацию, подпись или специфичное для церемонии доказательство. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Чтение и проверки для viewer, запуск/остановка для operator, управление регистрациями, локальными перезагрузками шлюза, подготовленными миграциями релизов, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных для администратора |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, журналы, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты в рамках хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере доступно на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ролевой допуск |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и передача полномочий администратором |

А также базовый супервизор:

| Файл | Идентификатор сервиса | Методы | Ролевой допуск |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанный — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой защищённый ролями фасад метрик и импортирует сервис проверки работоспособности Titan:

| Файл | Идентификатор сервиса | Методы | Ролевой допуск |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer / плоскости управления (включая `getStorageStatus`); `flush` для operator / плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение к плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Он сообщает о выявленном открытом интерфейсе как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют форму `Omnitron<Subsystem>` в PascalCase без суффикса версии. `Health@1.0.0` — исключение, и переименовываться он не будет: этот идентификатор является собственной версионированной формой Netron, объявленной в `@omnitron-dev/titan-health` для каждого приложения, импортирующего данный модуль, поэтому omnitron не может его изменить. При обращении указывайте суффикс.

## Что выводит `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в журнал имеющиеся у него идентификаторы. Этот список является **надмножеством** перечня на данной странице: управляемые приложения регистрируют свои собственные сервисы в том же реестре Netron. Приложение может зарегистрировать `TransformWorker` наряду с собственными сервисами демона. Наличие имени в этом списке не означает, что это сервис демона, а его отсутствие на этой странице не указывает на пропуск.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI и веб-приложение делают именно это под капотом. Типизированные клиентские интерфейсы публикуются из подпути `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); остальные сервисы можно запрашивать без типизации через `queryInterface(serviceId)`.

## Краткий обзор по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts` и в импортируемых оттуда типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для пороговых значений, заданных оператором (метрика превысила значение, приложение аварийно завершилось N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Определить новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный `expectedRevision` защищает от одновременных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts({limit?, inboxFor?})` | Активные в данный момент, неразрешённые оповещения (передайте `inboxFor` для отображения состояния прочтения по пользователю) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении уведомлений во входящих пользователя (`viewer`+) |
| `getSummary()` | Агрегированные счётчики (открыто / подтверждено / разрешено) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT и идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Получить список собственных активных сессий вызывающей стороны |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` и `signOut` помечены как `allowAnonymous` (учётными данными служит идентификатор сессии или токен). `getActiveSessions` и `changePassword` имеют декоратор `@Public({ auth: true })` — доступны любому аутентифицированному вызывающему клиенту при работе с его собственной учётной записью (без ограничения по роли admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Снять резервную копию `storage-objects` (явный бакет) или `tor-keys` одного стека |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Получить список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующая квота передачи баз данных, результаты расписаний, следующие запуски и охват стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Незавершённые квитанции операций резервного копирования и восстановления, включая проверенные резервные копии с неизвестным исходом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точно указанной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Изучить сохранённые свидетельства выполнения после потери владения со стороны бэкенда; никогда не воспроизводит эффект повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование с сохранением неизвестного исхода и ограничения на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роли `viewer`; любая операция изменения требует роли `admin`.

Идентификатор операции определяет одну попытку; его повторное использование не запускает резервное копирование или восстановление заново. Перед отменой или сверкой прочитайте актуальную квитанцию: изменённая ревизия будет отклонена. Отмена может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не откатывает записи в базу данных, уже применённые в ходе восстановления. Сверка проверяет зафиксированный ресурс выполнения; она не может сделать вывод об успехе по отсутствию процесса или повторно воспроизвести неподтверждённую операцию. Административная проверка фиксирует аутентифицированного субъекта и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. См. [проверку неизвестной резервной копии](./cli.md#backup-unknown-review) для сведений об онлайн/офлайн-допуске и требовании совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций для отдельных приложений.

| Метод | Эффект |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте процесс развёртывания релиза / стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до каких-либо изменений; выберите предыдущий релиз через процесс работы со стеком |
| `getHistory({app?, limit?})` | Сохранённые записи устаревших операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как подтверждение выполненного развёртывания.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron через Docker и SSH.

| Метод | Эффект |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Сканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь для получения обновлений интерфейса в реальном времени.

| Метод | Эффект |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удалить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны наблюдателям. Публикация является внутренней операцией демона.

Типизированные константы каналов и полезные нагрузки событий экспортируются из `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — включая `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, а также типы `DaemonEvent<T>` и `EventChannel`):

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

Межузловые операции с флотом: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Эффект |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Инспектировать один узел |
| `getSummary()` | Сводное состояние / счётчики |
| `registerNode(registration)` | Добавить узел во флот |
| `removeNode({nodeId})` | Удалить |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Установить блокировку размещения конечных точек (`{ success, drainRevision }`); запущенные процессы продолжают работать |
| `resumeNode({nodeId, drainRevision})` | Снять блокировку размещения, если у узла есть свежий heartbeat (`<= 30s`) и совпадающий `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Снять блокировку размещения с автономного узла и пометить его как офлайн (`admin`) |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`; обновления инвентаря и блокировки размещения (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`) — роль `operator`; `releaseOfflineNode` требует `admin`. Планировщик фиксирует локальную активность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки состояния — запускают проверки HTTP / TCP / БД по запросу.

| Метод | Эффект |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis и т. п. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и входящий трафик (ingress) под управлением хоста.

| Метод | Эффект |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, env, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённые хост / порт / учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Вывести последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека для её сохранения без согласования (reconciliation) |
| `provisionStack` / `inspectHostServices` | Согласовать (reconcile) или инспектировать инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опрашивать выбранные юниты хоста без чтения командных строк, логов и учётных данных |
| `selectGatewayModule` | Проверить и выбрать рассмотренный модуль Lua на сохранённом шлюзе при остановке получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное / наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверкой поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват (takeover) с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |
| `observeStorage` / `storageActivity` | Прочитать локальные запасы хранилища, лимиты монтирования и активные/приостановленные резервирования пакетов хранилища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Инспектировать, резервировать, отправлять и завершать ограниченные тикеты пакетов хранилища контроллера (`CONTROL_PLANE_ROLES`) |

Наблюдатели могут читать инвентарь и логи. Для запуска, остановки и удаления контейнеров требуется роль оператора или администратора. Сведения о подключении, подготовка инфраструктуры (provisioning), инспекция хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным машинам. Настройка ingress, откат перехвата и восстановление требуют `admin` или `service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Эффект |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Получить последние строки логов |
| `listDeployments({namespace?})` | Список Deployment |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Скользящий перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется командами `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковая выдача логов.

| Метод | Эффект |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтровать логи |
| `getLogStats()` | Статистика размера и ротации логов по приложениям |
| `getIngestionStats()` | Общее количество принятых / отброшенных записей и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей от старых к новым (по умолчанию 100) |
| `readLocalLaunchLogs({app, ...})` | Прочитать локальные файлы stdout/stderr запуска (`service_role`) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что параметр полнотекстового фильтра называется `search`, а не `grep`, и `streamLogs` работает через опрос — он возвращает страницу, заканчивающуюся текущим моментом, а не удерживает открытую подписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, просмотра истории её состояния или управления её программным обеспечением. Порядок операций описан в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентарь | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Восстановление истории (`admin`) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная тревога доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемое развёртывание бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы доступности (uptime-bar), который веб-приложение использует для отрисовки зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Изменения должны фиксировать аудиторское намерение (audit intent) до вступления в силу.

| Метод | Эффект |
| ------ | ------ |
| `createPipeline(definition)` | Определить конвейер (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить рассмотренное определение, сохранив его ID и историю запусков |
| `getPipeline({id})` | Прочитать один конвейер, его ревизию и возможность условного обновления |
| `listPipelines()` | Список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при приёме. |
| `deletePipeline({id})` | Удалить конвейер |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Захватить рассмотренный запрос один раз или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить с рассмотренной контрольной точки, сохранив выполненную работу и заблокировав неопределённые эффекты |
| `reconcileRun({runId})` | Проверить квитанции удалённого запуска без отправки новых задач, сохранив сходимость цели или неизвестный результат |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт со стабильным ID запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным по объёму выводом по шагам и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; не включают вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Проверить репетицию физического восстановления PostgreSQL и её зафиксированные подтверждения |

Ограничения выполнения, проверку ревизий, отмену и восстановление после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Исполняемый файл предоставляет проверенный резидентный владелец. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые подтверждения установки и владельца отдельно от сохранённого определения. См. [закреплённые шаги релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агентов.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Метод `refreshTopologyMetadata({ project, stack? })` доступен только администраторам: он собирает декларации начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Он возвращает `refreshed` и ошибки `failures` по каждому приложению, сохраняя предыдущие метаданные при сбое. Операции уровня `viewer` — `getTopology` и `getTopologyWorkspace` — сообщают источник декларации, время захвата и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие деклараций](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — это явная операция уровня `viewer`. Она сравнивает сохранённые хеши архивов и количество байтов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её аналог на узле, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаря владельца и допускает читателей-людей, а также аутентифицированные сервисные идентификаторы кластера. Обе операции работают только на чтение, ограничены по ресурсам и отсутствуют в опросе состояния. См. [свидетельства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — это операция уровня `viewer`. Она возвращает проверки предварительных условий с временными метками, запланированные изменения и явное неподтверждённое покрытие без подготовки инфраструктуры или импорта кода начальной загрузки приложений. Импортированные имена конфигураций разрешаются в ту же область среды выполнения, что и при запуске (Start); отчёт сохраняет публичные имена проекта и стека. Одновременно обращающиеся читатели разделяют текущую выполняющуюся проверку. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и квитанции жизненного цикла по каждому узлу.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения и топология проекта | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевая рабочая область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на узле-получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача управления на узле-получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Методы `reviewReleaseMigrations` и `migrateRelease` (только для администраторов) проверяют и запускают подготовленные локальные миграции релиза для сохранённых привязок PostgreSQL с покомпонентными журналами (отклоняются методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (только для администраторов) привязывает одноразовые счётчики попыток контроллера для возобновляемой отправки релиза, а `checkRelease`/`deployReviewedRelease` принимают `applicationChange` (`{ add }` или `{ returnOf }`) при `infrastructure: 'preserve'`.

Метод `reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступен только администраторам. Без параметра `review` он предварительно просматривает перезагрузку шлюза локального рабочего дерева для единственного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированной копии репозитория и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки с флагом `--keep-infrastructure` на отключённом локальном стеке) проверяет шлюз «холодной» копии без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного SHA-256 дайджеста `review` применяет именно этот переход и записывает событие аудита `project.infrastructure.reload-gateway` (включая `retainedStop`, если он присутствует) без сохранения локальных путей, содержимого файлов или наблюдений воркера.

Методы `reviewGatewayPreparation` и `retryPublishedApplications` (оба только для администраторов) координируют проверенное восстановление после отклонённой прямой загрузки шлюза. `reviewGatewayPreparation` проверяет оба установленных дерева приложений, прямой селектор, обслуживаемое поколение и свидетельство отказа под арендой хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет одну повторную попытку только для статических файлов без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочей области. Базовое имя каталога не является запросом на переименование. Остановите запущенные или запускающиеся стеки перед переносом проекта в другой каталог релиза. Конфигурация повторно загружается из нового пути при следующем запуске. Отклонённый путь оставляет регистрацию без изменений. Для обновлений используйте неизменяемый каталог релиза; в противном случае изменяемая символическая ссылка `current` может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; операции CRUD для проектов (`addProject`, `updateProject`, `removeProject`) и стеков (`createStack`, `deleteStack`) — `admin`. Изменения целевой топологии (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют роль `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий логический режим. Если параметр не указан или равен `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет их и право владения ими. Строки, числа и `null` недопустимы. Этот режим входит в дайджест проверки, план узла и подписанное разрешение кластера; его переключение аннулирует проверку. Подтверждённая квитанция о сохранении фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` сохраняет выбранный режим при перезагрузке страницы и бэкенда. Сохранение инфраструктуры удерживает выбор релиза, но отключает автоматический запуск приложений — точно так же, как и полная остановка. Это не добавляет путь выполнения только для администраторов и не даёт пользователю с ролью `viewer` прав на внесение изменений.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операции с зашифрованными секретами.

| Метод | Действие |
| ----- | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет без возврата его открытого текста |
| `copy({from, to})` | Скопировать секрет между ключами хранилища без раскрытия его открытого текста |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (межсервисная, используется в кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Получить ожидающие синхронизации данные |
| `issueAlertDrill()` | Поставить в очередь помеченный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельство воркера для исходного тикета. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, надёжно принятые вызывающей стороной |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; доступно администратору или сервисному идентификатору |
| `acknowledgeReconciliation({proofs})` | Урегулировать сохранённые свидетельства по привязанным к полезной нагрузке доказательствам базы данных (только сервисный идентификатор) |

`drainBuffer` и `readUnverifiedMetrics` принимают вызовы от администраторов и аутентифицированных машин. Только `service_role` может подтвердить выгруженный пакет или урегулировать исторические свидетельства. Администраторы проверяют и восстанавливают записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Для восстановления передайте `restore: true`. Контроллер привязывает каждый пакет к его аутентифицированному подключению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Рабочая репликация использует аутентифицированное mesh-подключение мастера для получения пакетов `drainBuffer` от каждого ведомого узла. Мастер принимает и записывает пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи журналируются как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узлов и журналы mesh-сети. Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентаризация хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh?, section? }?)` | ЦП, память, точки монтирования, внешние интерфейсы, контейнеры хоста и запущенный демон. Свежее чтение ожидает одного общего сбора данных, когда кэшированный снимок устарел; передайте `{ fresh: true, section: 'disks' }` для облегчённого `DiskSnapshot`. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Действие |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляции для авторизованных читателей и машинных узлов на мастере |
| `previewReset({ scope })` | `admin` | Предпросмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выпуск одноразового UUID проверки, действующего 2 минуты |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения, очистка выбранных таблиц и фиксация квитанции аудита `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного результата `TelemetryResetResult` (или `null`) после потери ответа с подтверждением |

Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик; контроллер подтверждает зафиксированные данные (см. [подтверждения репликации](./cluster.md)).

Операции сброса требуют контроллера PostgreSQL с включённым хранилищем аудита (воркеры/ведомые узлы и демоны только на SQLite отклоняют их). Каждое подтверждение привязано к `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающего субъекта и идентификаторам базы данных и таблицы (`oid` и `pg_relation_filenode`), истекает через 120 секунд и расходуется до начала выполнения операций в базе данных.

Общие DTO и защитники типов времени выполнения экспортируются из `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`. См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и [Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии в кластере. Зарегистрированный контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Действие |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, актуальность аренды, наблюдаемый лидер и число узлов |
| `stepDown()` | Локальное понижение статуса и освобождение эпохи этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Для всех операций чтения требуется роль viewer/operator/admin или сервисная учётная сущность плоскости управления. Для понижения статуса требуются права администратора. Прежние анонимные методы голосования и пульсации удалены. Наблюдение за арендой не является изоляцией для удалённых эффектов; см. [координация кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Распределённый приём и запрос трассировок.

| Метод | Действие |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтровать по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Сводка по ролям аутентификации {#auth-role-recap}

| Роль | Участники | Типовые возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Инспектирование в режиме только для чтения |
| `operator` | `operator`, `admin` | Жизненный цикл и масштабирование |
| `admin` | только `admin` | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| анонимный | любой субъект с доступом к сокету | `ping` и публичные конечные точки входа и сеансов |

Методы одного и того же сервиса могут различаться по требуемой роли:
- `OmnitronAuth.signIn` доступен анонимно; `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего (`@Public({ auth: true })`) и работает с собственной учётной записью вызывающего — не ограничивается ролью администратора.
- `OmnitronProject.listProjects` требует `viewer`; `OmnitronProject.startStack` требует `operator`; `OmnitronProject.deleteStack` требует `admin`.

## Вызов сервиса из вашего кода {#querying-a-service-from-your-code}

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

Этот же код работает с удалённым демоном при замене URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` также экспортирует общие вспомогательные средства плоскости управления, включая `isLostRpcAcknowledgement` (отличает неоднозначную потерю на транспортном уровне от подтверждённого отказа RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` и `projectStarterOptions`.

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки должен принимать запросы со смещённым портом и при этом откладывать фоновые задачи с побочными эффектами до явной верификации, экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Она отфильтровывает модули, предназначенные исключительно для фоновой работы без слушающих портов и открытой топологии, применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и обычные владельцы процессов не могли случайно запустить отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих состояние методов по публичной плоскости TCP без RBAC.** Методы уровня оператора изменяют состояние приложения — открывайте к ним доступ только за надлежащей аутентификацией.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из резервной копии) могут выполняться минутами — предпочитайте шаблон «запустил и забыл» (запуск операции и опрос статуса) длительному удержанию RPC-вызова.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своём буфере исходящих сообщений. Отслеживайте доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм взаимодействия между демонами. Его формат может меняться между релизами без предупреждения.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и `deployments`. Операторы могут использовать `previewTests` для просмотра выборки тестов на запрошенной ревизии проекта перед запуском сборки. `prune` (только для администраторов) принимает необязательную область `project`, защищает активные выборы стеков (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а также свидетельства воркеров или потребителей) наряду с историей аудита, отклоняет устаревший параметр `apply: true` и перед удалением артефактов требует 64-символьный шестнадцатеричный дайджест `review`, возвращённый его предпросмотром. Выполнение сборки и состояние артефактов отделены от истории развёртываний. Рабочий процесс см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет `available` и `list`, оба ограничены ролью администратора. Проверяйте доступность перед тем, как интерпретировать пустой результат как доказательство того, что ни одна операция не выполнялась. Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления и каковы были их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. См. [Доступ к Console](./access.md) для сведений о транзакциях, аудите и отзыве.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. См. [Рабочее пространство SSH](./terminal.md) для сведений о владении, проверке хоста и ограниченном двоичном вводе-выводе. Оба сервиса зарегистрированы на мастере; они не являются API управления пользователями приложений.

## Дополнительные методы сервисов демона {#additional-daemon-service-methods}

| Сервис | Публичные методы |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Сервисы файлового рабочего пространства {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активный сеанс человека / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная сущность mesh-сети |

`OmnitronFiles` — административный API только на мастере: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; изменения и чтение содержимого требуют указания намерения аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ к ОС, приватную промежуточную область и устойчивые квитанции записи. Он не является прокси-сервером RPC для браузера или приложения. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на стороне получателя в `OmnitronProject` принимают только аутентифицированные машинные учётные данные. `stopStack` и `resumeInstalledStack` координируют их от имени оператора. Узлы проверяют владение и допуск перед применением эффекта. Их устойчивые квитанции доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует проверяемые аддитивные миграции PostgreSQL с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию писателя и устойчивое сохранение результатов независимому локальному сервису `OmnitronPreservedDataOwner` на Unix-сокете на стороне получателя (`serveMigrationDataOwner` из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с `OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении из приватных входящих по Netron (`daemon.inbox_changed`). Изменения контейнеров в `OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы устаревшее действие не могло сработать на пересозданном контейнере. См. [Проверяемые аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель аутентификации
- [Архитектура](./architecture.md) — где располагаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из методов здесь
- [Console](./console.md) — веб-приложение использует те же сервисы
