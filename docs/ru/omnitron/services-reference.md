---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы и роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Справочник сервисов {#services-reference}

Ниже вы можете найти идентификатор сервиса и количество публичных методов для [индексированного исходного кода](../reference/api-index.mdx). Роли, транспортные ограничения и включённые модули определяют, какие вызовы может выполнять клиент. Локальный администратор и зарегистрированный узел используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Повторно проверьте эту страницу из корня репозитория веб-сайта, заменив пример пути на путь к вашей отдельно полученной рабочей копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Эта проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки работоспособности Titan, а затем сравнивает их с таблицей. См. [инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Быстрый указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по роли (типичное) |
| ---- | ------------------------------ | ------ | ------------------------------ |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение control-plane (статус); локальный администратор через Unix-сокет (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие разрешения) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная сессия пользователя / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные квитанции о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Чтение для viewer, инвентарь и удержания размещения (`drainNode`/`resumeNode`) для operator, автономное освобождение для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают графы и отправляют предложения комнат. Администраторы управляют активациями, доставками и квитанциями о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию о получении от принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Идентичность зарегистрированного сервиса и допуск передачи для проверки пира и квитанции о получении. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Инвентарь и наблюдения за хранилищем для viewer, управление контейнерами для operator, допуск хранилища на уровне control-plane, проверки отклонения/восстановления и подтверждения фиксации, ограниченные действия на хосте и шлюзе |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов логов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Инвентарь для viewer, операции с бандлами для operator, восстановление, учения, чистая начальная установка Linux, системные переходы, повторная валидация подготовки и обновления пар user-manager Linux для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет свою зарегистрированную идентичность, подпись или специфическое для церемонии доказательство. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная сессия пользователя / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Чтение и проверки остановки для viewer; жизненный цикл, проверки запуска и проверки релизов для operator; администратор управляет регистрациями, проверками хостов/миграций/размещения, перезагрузками локального шлюза, подготовленными миграциями релизов, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, логи, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты в рамках хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение на уровне control-plane, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере доступно на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по роли |
| ---- | ------------------------------ | ------ | ------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и понижение роли администратора |

А также основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| ---- | --------------------- | ------ | ------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанный — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет фасад метрик с защитой по ролям и импортирует сервис проверки работоспособности Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| ---- | --------------------- | ------ | ------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer / control-plane (включая `getStorageStatus`); `flush` для operator / control-plane; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 детальных методов требуют доступа на чтение control-plane |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Обнаруженная доступность отображается как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат `Omnitron<Subsystem>` в стиле PascalCase без суффикса версии. `Health@1.0.0` — исключение, и переименовывать его не планируется: этот идентификатор представляет собой собственную версионированную форму Netron, объявленную в `@omnitron-dev/titan-health` для каждого приложения, импортирующего этот модуль, поэтому он не подлежит изменению со стороны omnitron. При запросах указывайте его вместе с суффиксом.

## Что содержит список `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается с ошибкой, демон записывает в журнал имеющиеся у него идентификаторы. Этот список является **надмножеством** перечня на этой странице: управляемые приложения регистрируют свои собственные сервисы в том же реестре Netron. Приложение может зарегистрировать `TransformWorker` наряду с собственными сервисами демона. Наличие имени в этом списке не означает, что это сервис демона, а его отсутствие на данной странице не указывает на пропуск в документации.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Именно так «под капотом» работают CLI и веб-приложение. Типизированные клиентские интерфейсы для сервисов демона публикуются из `@omnitron-dev/omnitron/dto/services` (включая `IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` и другие); приватные внутренние IPC-сервисы демона и guardian на выделенных локальных Unix-сокетах (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) не публикуются на публичной шине демона.

## Сводка по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts` и импортируемых оттуда типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для пороговых значений, заданных оператором (метрика превысила значение, приложение упало N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный `expectedRevision` защищает от одновременных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId})` | Отметить как подтверждённое (подтверждающий определяется из аутентифицированной сессии) |
| `getActiveAlerts({limit?, inboxFor?})` | Текущие активные, неразрешённые оповещения (передайте `inboxFor` для проекции состояния прочтения по пользователю) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении во входящих оповещениях пользователя (`viewer`+) |
| `getSummary()` | Сводные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT и идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Список собственных активных сессий вызывающего |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и `signOut` имеют пометку `allowAnonymous` (учётными данными служит идентификатор сессии или токен). Методы `getActiveSessions` и `changePassword` помечены `@Public({ auth: true })` — они доступны любому аутентифицированному вызывающему для работы со своей собственной учётной записью (без ограничения по роли администратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование по расписанию.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Однократное резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Снимок `storage-objects` (явно указанный бакет) или `tor-keys` одного стека |
| `createAllBackups(...)` | Резервное копирование каждой зарегистрированной базы данных |
| `createFullBackup(...)` | Полное резервное копирование, включая состояние вне баз данных |
| `listBackups({database?})` | Список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановление из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить периодическое резервное копирование |
| `getSchedule({database})` | Получить текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Эффективный бюджет передачи баз данных, результаты расписаний, следующие запуски и охват стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Незавершённые квитанции операций резервного копирования и восстановления, включая проверенные неизвестные резервные копии |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения со стороны бэкенда; никогда не повторяет действие |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование с сохранением неизвестного исхода и ограничения на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роль
`viewer`; любая мутация требует роль `admin`.

Идентификатор операции определяет одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Перед отменой или сверкой прочитайте последнюю квитанцию: при изменившейся ревизии запрос будет отклонён. Отмена может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не откатывает записи в базу данных, уже применённые в ходе восстановления. Сверка проверяет зафиксированный ресурс выполнения; она не может сделать вывод об успехе по отсутствующему процессу или повторно выполнить неподтверждённую операцию. Проверка администратором фиксирует аутентифицированного субъекта и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. Подробнее об онлайн/офлайн-допуске и требовании совместимой среды выполнения см. в разделе [проверка неизвестной резервной копии](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций на уровне отдельных приложений.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет вызов: используйте процесс развёртывания через релиз и стек |
| `rollback({app, deployedBy?})` | Отклоняет вызов до любых изменений; выберите предыдущий релиз через процесс работы со стеком |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство фактически выполненного раскатывания.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron через Docker и SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Просканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается на неё для получения обновлений интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удалить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны роли `viewer`. Публикация событий является внутренней функцией демона.

Типизированные константы каналов и полезной нагрузки событий экспортируются из `@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`, `ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`, `NODE_EVENTS`, `DAEMON_EVENTS` — включая `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` = `'omnitron:event'`, а также типы `DaemonEvent<T>` и `EventChannel`):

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

Операции с флотом узлов: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Проверить один узел |
| `getSummary()` | Сводное состояние / счётчики |
| `registerNode(registration)` | Добавить узел во флот |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Установить блокировку размещения для конечной точки (`{ success, drainRevision }`); запущенные процессы продолжают работу |
| `resumeNode({nodeId, drainRevision})` | Снять блокировку размещения, если у узла есть свежий heartbeat (`<= 30s`) и совпадает `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Снять блокировку размещения на офлайн-узле и отметить его как offline (`admin`) |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
обновления инвентаря и блокировки размещения (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
— роль `operator`; метод `releaseOfflineNode` требует роль `admin`. Планировщик фиксирует локальную активность для своей собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняют проверки HTTP / TCP / БД по запросу.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis / и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и хостовый ingress.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, окружение, сети) |
| `listContainers({owner?}?)` | Все управляемые контейнеры (необязательный фильтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Разрешённый хост / порт / учётные данные для логического сервиса |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Вывести последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека для сохранения без её пересоздания (reconciliation) |
| `provisionStack` / `inspectHostServices` | Согласовать (reconcile) или проинспектировать инфраструктуру на исполняющем хосте |
| `observeHostStartup` | Опросить выбранные юниты хоста без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверить и выбрать рассмотренный Lua-модуль на сохранённом шлюзе в условиях остановки получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное/наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверкой поколения (generation) |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват (takeover) с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |
| `observeStorage` / `storageActivity` | Прочитать локальные запасы хранилища, лимиты монтирования (`readyDecline?`, `commitReceipts?`) и активные/приостановленные пакетные резервирования хранилища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Проверить, защитить от неутверждённых отказов или эксклюзивных сессий восстановления, зарезервировать, отправить, урегулировать и подтвердить сохранённые квитанции фиксации для ограниченных пакетных тикетов хранилища контроллера (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` принимает необязательные `declineId`, `headroom`, `commitKey` и `commitSuccessor` (`StorageStatusRequest`) и возвращает `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` и `commitReceipt`; `guardStorageDecline` предотвращает принятие устаревшим контроллером второй записи после неутверждённого отказа; `guardStorageRecovery` / `readStorageRecovery` назначают и освобождают одну сессию восстановления преемника на область видимости (`scope`); `acknowledgeStorageCommit` освобождает сохранённый слот урегулирования `retainCommit: true` после локального подтверждения; поддерживает `observedSettlement: true`, привязку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свежую пост-записную операцию `settleStorage({ ticket, outcome, snapshot?, recovery? })` и невостребованный отзыв через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Пользователи с ролью `viewer` могут читать инвентарь и логи. Запуск, остановка и удаление контейнеров требуют роль `operator` или `admin`. Данные подключения, развёртывание инфраструктуры, инспекция хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным машинам. Настройка ingress, откат перехвата и восстановление требуют роль `admin` или `service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ----- | -------- |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Последние строки журналов |
| `listDeployments({namespace?})` | Список развёртываний |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Последовательный перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется командой `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковое чтение журналов.

| Метод | Действие |
| ----- | -------- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация журналов |
| `getLogStats()` | Размер журналов и статистика ротации по приложениям |
| `getIngestionStats()` | Суммарное число принятых и отброшенных записей, глубина буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Последние `tail` записей, от старых к новым (по умолчанию 100) |
| `readLocalLaunchLogs({handles, ...})` | Постраничное чтение локальных для получателя строк таблицы `logs` (`nodeId IS NULL`) по подтверждённым дескрипторам и окну запуска (`service_role`) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание,
что фильтр полнотекстового поиска называется `search`, а не `grep`, и `streamLogs`
работает как опрос — он возвращает страницу записей вплоть до текущего момента
и не удерживает открытую подписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes`, чтобы проверить зарегистрированную машину, просмотреть историю её состояния или управлять установленным на ней ПО. Порядок операций см. в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| ----------------- | ------ |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Восстановление исторических данных (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Тренировка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Начальная установка Linux (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; требует чистой сборки контроллера и записывает событие аудита `node.initial.<phase>`) |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Обновления пары user-manager (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемая выкатка бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (предоставляет `preflightSelectionRevision` в `KernelRolloutTarget`) |

Включает механизм шкалы доступности, который веб-приложение использует
для отрисовки зелёных/жёлтых/красных полос аптайма.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell-сценариев, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Мутации должны зафиксировать намерение в журнале аудита до вступления в силу.

| Метод | Действие |
| ----- | -------- |
| `createPipeline(definition)` | Определить пайплайн |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его ID и историю запусков |
| `getPipeline({id, workspace?})` | Прочитать один пайплайн, его ревизию и возможность условного обновления |
| `listPipelines(query?)` | Получить список зарегистрированных определений (необязательный запрос пагинации/фильтрации) |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при приёме к выполнению. |
| `deletePipeline({id})` | Удалить пайплайн |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Захватить проверенный запрос однократно или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить проверенную контрольную точку, сохраняя выполненную работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить удалённые квитанции запуска без отправки команд, сохраняя сходимость цели или неизвестный исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт со стабильным ID запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться принадлежащего процесса выполнения, вернув `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Один запуск с ограниченным по объёму выводом каждого шага, `remoteOutcome?: 'completed' \| 'unconfirmed'` и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключает вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Проверить репетицию физического восстановления PostgreSQL и зафиксированные свидетельства |

Сведения об ограничениях выполнения, проверке ревизий, отмене и восстановлении после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [шаги закреплённого релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администраторам (`admin`): он собирает объявления начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Он возвращает `refreshed` и ошибки `failures` по каждому приложению, сохраняя предыдущие метаданные при сбое. Операции уровня `viewer` `getTopology` и `getTopologyWorkspace` сообщают источник объявлений, время захвата и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие объявлений](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — это явная операция уровня `viewer`. Она сравнивает сохранённые хэши архивов и количество байтов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанции запуска. Её аналог на узле — `OmnitronDaemon.inspectInstalledArtifacts({ names })` — принимает канонические ключи инвентаря владельца и допускает читателей-людей, а также аутентифицированные сервисные идентичности кластера. Обе операции доступны только для чтения, ограничены по ресурсам и отсутствуют в опросе статуса. См. [подтверждение релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — это операция уровня `viewer`. Она возвращает проверки предварительных условий с отметками времени, планируемые изменения и явное неподтверждённое покрытие без выделения ресурсов или импорта модулей начальной загрузки приложений. Импортированные имена конфигурации разрешаются в ту же область среды выполнения, что и при запуске (`Start`); отчёт сохраняет публичные имена проекта и стека. Параллельные читатели используют общую выполняемую в данный момент проверку. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и квитанции жизненного цикла на каждом узле.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения проекта и топология | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевая рабочая область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача управления на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` и `migrateRelease` (только для `admin`) проверяют и выполняют подготовленные локальные миграции релиза для сохранённых привязок PostgreSQL с журналами для каждой программы (отклоняются методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (только для `admin`) привязывает одноразовые счётчики попыток контроллера для возобновляемой отправки релиза, `checkRelease`/`deployReviewedRelease` принимают `applicationChange` (`{ add }` или `{ returnOf }`) при `infrastructure: 'preserve'`, а `stackMaintenance` дополнительно поддерживает проверенные действия обслуживания пары пользователей `'review' | 'hold' | 'verify' | 'release'` с параметром `userHold` (возвращая `UserMaintenanceReceipt` и `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступен только администраторам (`admin`). Без `review` он формирует предпросмотр локальной перезагрузки шлюза рабочего дерева для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированной рабочей копии и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID версии v4 в нижнем регистре текущей завершённой остановки `--keep-infrastructure` на отключённом локальном стеке) проверяет холодный шлюз рабочей копии без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного дайджеста SHA-256 `review` применяет именно этот переход и записывает в журнал аудита `project.infrastructure.reload-gateway` (включая `retainedStop`, если он указан) без сохранения локальных путей, содержимого файлов или наблюдений воркера.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба только для `admin`)
координируют проверенное восстановление после отклонённой прямой загрузки шлюза.
`reviewGatewayPreparation` проверяет оба дерева установленных приложений, прямой селектор, обслуживаемое поколение и доказательства отказа в рамках аренды хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет единичную повторную попытку только для статики без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочей области. Базовое имя каталога не является запросом на переименование. Остановите работающие или запускающиеся стеки перед перемещением проекта в другой каталог релиза. Конфигурация перезагружается из нового пути при следующем запуске. Отклонённый путь оставляет регистрацию без изменений. Используйте неизменяемый каталог релиза для обновлений; в противном случае изменяемая символическая ссылка `current` может привести к расхождению между определениями процессов и идентичностями установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; операции CRUD над проектами (`addProject`, `updateProject`, `removeProject`) и CRUD над стеками (`createStack`, `deleteStack`) — `admin`. Изменения целевого состояния (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и
`stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий логический режим. Если параметр не указан или равен `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет их и право владения ими. Строки, числа и `null` недопустимы. Режим является частью дайджеста проверки, плана узла и подписанного разрешения кластера; его изменение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` сохраняет выбранный режим между перезагрузками страницы и бэкенда. Сохранение инфраструктуры сохраняет выбор релиза, но отключает автоматический запуск приложений, так же как и полная остановка. Оно не добавляет путь выполнения только для администратора и не предоставляет наблюдателю (`viewer`) права на внесение изменений.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD для зашифрованных секретов.

| Метод | Действие |
| ----- | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет без возврата открытого текста |
| `copy({from, to})` | Скопировать секрет между ключами хранилища без раскрытия открытого текста |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (взаимодействие сервис-сервис, используемое в кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Забрать ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь помеченный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать доказательства воркера для исходного тикета. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids, receipt?})` | Подтвердить данные, которые вызывающая сторона надёжно приняла |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; доступно для администратора или сервисной идентичности |
| `acknowledgeReconciliation({proofs})` | Зафиксировать урегулирование сохранённых доказательств на основании привязанных к полезной нагрузке подтверждений базы данных (только сервисная идентичность) |

`drainBuffer` и `readUnverifiedMetrics` принимают администраторов и аутентифицированные машины. Только `service_role` может подтвердить выгруженный пакет или урегулировать исторические доказательства. Администраторы проверяют и исправляют записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Передайте `restore: true` для восстановления. Контроллер привязывает каждый пакет к его аутентифицированному соединению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Репликация в продакшене использует аутентифицированное mesh-соединение мастера для получения пакетов `drainBuffer` с каждого ведомого узла. Мастер принимает пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до получения подтверждения. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи записываются в журнал как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узла и логи mesh-сети. Недоступное значение означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентарь хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh?, section? }?)` | Процессор хоста, память, точки монтирования, внешние интерфейсы, контейнеры и работающий демон. Запрос свежего чтения ожидает одного общего сбора данных, если кэшированный снимок устарел; передайте `{ fresh: true, section: 'disks' }` для получения лёгкого снимка `DiskSnapshot`. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Действие |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляции для авторизованных читателей и машинных пиров на master-узле |
| `previewReset({ scope })` | `admin` | Предпросмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выпуск одноразового UUID проверки, действительного в течение 2 минут |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения (`review`), очистка выбранных таблиц и фиксация квитанции аудита `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного `TelemetryResetResult` (или `null`) после потери ответа с подтверждением |

Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и
метрик; контроллер подтверждает зафиксированные данные (см.
[свидетельства репликации](./cluster.md)).

Операции сброса требуют контроллер на базе PostgreSQL с включённым хранилищем аудита
(воркеры/slave-узлы и демоны только с SQLite их отклоняют). Каждая проверка привязывается к
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающей стороны и
идентификаторам базы данных/таблицы (`oid` и `pg_relation_filenode`), истекает через 120
секунд и расходуется до начала выполнения операций с базой данных.

Общие DTO и runtime-защитники типов экспортируются из
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`.
См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и
[Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии в кластере. Зарегистрированный контроллер дополнительно сообщает о своей аренде (lease) в PostgreSQL.

| Метод | Действие |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха (durable epoch), актуальность аренды, наблюдаемый лидер и число пиров |
| `stepDown()` | Локальное понижение статуса и освобождение эпохи этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Для всех операций чтения требуется роль viewer/operator/admin или сервисная идентичность плоскости управления.
Понижение статуса требует прав администратора. Прежние
анонимные методы голосования и пульса (heartbeat) удалены. Наблюдение аренды
не является барьером изоляции (fence) для удалённых эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запросы распределённых трассировок.

| Метод | Действие |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспекция только для чтения |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| анонимный   | любой клиент с доступом к сокету   | `ping` и публичные конечные точки входа и сеансов |

Методы одного и того же сервиса могут различаться по требуемой роли:
- `OmnitronAuth.signIn` является анонимным;
  `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего клиента
  (`@Public({ auth: true })`) и выполняется над собственной идентичностью вызывающего
  — без ограничения только для администратора.
- `OmnitronProject.listProjects` доступен роли viewer;
  `OmnitronProject.startStack` — роли operator; `OmnitronProject.deleteStack`
  — только admin.

## Запрос к сервису из вашего кода {#querying-a-service-from-your-code}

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

Этот же код работает с удалённым демоном при замене URL
(`tcp://server:9700`). Модуль `@omnitron-dev/omnitron/dto/services` также экспортирует общие
вспомогательные средства плоскости управления, включая `isLostRpcAcknowledgement` (отличает
неоднозначную потерю на транспортном уровне от подтверждённого отклонения RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` и
`projectStarterOptions`.

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки должен принимать запросы со смещением порта,
откладывая фоновые задачи с побочными эффектами до явной верификации,
экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция
отфильтровывает исключительно фоновые модули без прослушиваемых портов или экспонированной топологии,
применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и
обычные владельцы процессов не могли случайно запустить отложенных воркеров.

## Антипаттерны {#anti-patterns}

- **Вызов мутирующих методов через публичную TCP-плоскость без
  RBAC.** Методы уровня operator изменяют состояние приложения — открывайте их только
  при наличии надлежащей аутентификации и авторизации.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из
  резервной копии) могут выполняться минутами — предпочитайте паттерн fire-and-forget
  (запустите задачу; опрашивайте статус) долгому удержанию RPC-соединения.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своей исходящей очереди (outbox). Отслеживайте доставку через зарегистрированный узел и его квитанции сохранения.
- **Восприятие `OmnitronSync` как публичного API.** Это внутренний транспортный механизм
  между демонами. Его структура может меняться между релизами без
  предварительного уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests` для просмотра выборки тестов на
запрошенной ревизии проекта перед запуском сборки; оба параметра `projectCommit` и
`testBase` принимают полные 40-символьные SHA-1 или 64-символьные SHA-256 Git
OID в нижнем регистре и должны использовать один и тот же формат объектов. Метод `prune` (только для администраторов) принимает
необязательную область видимости `project`, защищает активные выбранные релизы стеков (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а также свидетельства воркеров или
потребителей) наряду с историей аудита, отклоняет устаревший флаг `apply: true` и перед удалением артефактов требует
64-символьный шестнадцатеричный дайджест `review`, возвращённый при предпросмотре.
В приватном хранилище релизов контроллера по умолчанию (когда переменная `OMNITRON_RELEASES_DIR` не задана
и нет активных или ожидающих в очереди сборок) подтверждённые развёртывания приложений также
автоматически выводят из эксплуатации неиспользуемые устаревшие архивы приложений, сохраняя
цели отката, шлюзовые пути `statics/`, идентификатор манифеста и журналы подготовки
(фиксируя в аудите записи `release.retention.archived` или `release.retention.deferred`).
Выполнение сборок и состояние артефактов отделены от истории развёртываний.
Описание рабочего процесса см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам.
Проверяйте доступность аудита, прежде чем интерпретировать пустой результат как доказательство того, что
никакие операции не выполнялись. Журнал аудита фиксирует, кто запрашивал изменения
в плоскости управления, и их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробности о транзакциях, аудите и отзыве доступа см. в разделе [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробности о владении сеансом, проверке хоста и ограниченном двоичном вводе-выводе см. в разделе [Рабочее пространство SSH](./terminal.md). Оба сервиса регистрируются на master-узле; они не являются API для управления пользователями приложений.

## Дополнительные методы сервисов демона {#additional-daemon-service-methods}

| Сервис | Публичные методы |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Сервисы файлового рабочего пространства {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + активный пользовательский сеанс / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — это административный API только для master-узла: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; мутации и чтение содержимого требуют указания цели аудита.

`OmnitronFileNode` работает на каждом узле и предоставляет методы `invoke` (типизированный файловый протокол v1 для доступа к ОС, приватного стейджинга и устойчивых квитанций записи) и `confirmArchiveRetirement` (уведомление получателя только для slave-узлов, подтверждающее вывод из эксплуатации архивов передачи после подтверждённого продвижения релиза) исключительно для аутентифицированных сервисных пиров плоскости управления (`service_role`). Он не является RPC-прокси для браузера или приложения. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на стороне получателя в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
Методы `stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют владение и допуск перед применением эффекта. Их устойчивые
квитанции доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует проверенные аддитивные миграции PostgreSQL
с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию
писателей и устойчивое сохранение результатов независимому локальному сервису получателя
на Unix-сокете `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно
предоставляет `markNotificationsRead` (и параметр `inboxFor` в `notifications`) наряду с
`OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении приватных входящих сообщений
через Netron (`daemon.inbox_changed`). Операции изменения контейнеров в
`OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы
устаревшее действие не могло повлиять на пересозданный контейнер. См.
[Проверенные аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель авторизации
- [Архитектура](./architecture.md) — где располагаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из перечисленных здесь методов
- [Console](./console.md) — веб-приложение использует те же сервисы
