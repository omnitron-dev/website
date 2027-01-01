---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном — имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификаторы сервисов и количество публичных методов для [индексированного исходного кода](../reference/api-index.mdx). Роли, транспортные ограничения и включённые модули определяют, какие вызовы может выполнять клиент. Локальный администратор и зарегистрированный узел (peer) используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Перепроверьте эту страницу из корня репозитория веб-сайта, заменив путь из примера
на вашу отдельно полученную копию исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки состояния Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям (типовое) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение уровня управления (статус); локальный Unix-администратор (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие разрешения) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отметки о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Чтение для viewer, инвентарь и блокировки размещения (`drainNode`/`resumeNode`) для operator, автономный выпуск для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают графы и отправляют предложения в комнаты. Администраторы управляют активациями, доставками и уведомлениями о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированный идентификатор сервиса и допуск передачи для проверки узла (peer probe) и квитанции. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Наблюдение за инвентарём и хранилищем для viewer, управление контейнерами для operator, допуск хранилища на уровне управления, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Инвентарь для viewer, операции с пакетами для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет свой зарегистрированный идентификатор, подпись или доказательство конкретной церемонии. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Чтение и ревью для viewer, запуск/остановка для operator, администратор управляет регистрациями, перезагрузками локального шлюза, подготовленными миграциями релизов, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, журналы, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия оператора в комнате, инструменты в рамках хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение уровня управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | аутентифицированное чтение и сложение полномочий администратором |

А также основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанный — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет защищённый ролями фасад метрик и импортирует сервис проверки состояния Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer / уровня управления (включая `getStorageStatus`); `flush` для operator / уровня управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение уровня управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Наблюдаемая открытость отображается в отчёте как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат PascalCase `Omnitron<Subsystem>` без
суффикса версии. `Health@1.0.0` является исключением и не подлежит
переименованию: это собственная версионированная форма Netron, объявляемая пакетом
`@omnitron-dev/titan-health` для каждого приложения, которое импортирует этот
модуль, поэтому omnitron не может её изменить. Запрашивайте её вместе
с суффиксом.

## Что содержит список `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в журнал имеющиеся у него идентификаторы.
Этот список является **надмножеством** представленного на этой странице: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не означает, что это сервис демона, а его отсутствие
на этой странице не свидетельствует о пробеле.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI и веб-приложение под капотом делают именно это. Типизированные клиентские
интерфейсы публикуются из подпути `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); к остальным сервисам можно обращаться
без типизации через `queryInterface(serviceId)`.

## Сводка по каждому сервису {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts`
и в импортируемых там типах `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для пороговых значений, заданных оператором (метрика
превышает значение, приложение аварийно завершилось N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный `expectedRevision` защищает от параллельных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts({limit?, inboxFor?})` | Активные в данный момент, неразрешённые оповещения (передайте `inboxFor`, чтобы спроецировать состояние прочтения для конкретного пользователя) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении во входящих оповещениях пользователя (`viewer`+) |
| `getSummary()` | Агрегированные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Вывести список собственных активных сессий вызывающей стороны |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` имеют пометку `allowAnonymous` (идентификатор сессии или токен сам по себе является
учётными данными). `getActiveSessions` и `changePassword` имеют декоратор
`@Public({ auth: true })` — доступны любому аутентифицированному вызывающему субъекту для работы
с собственной учётной записью (без ограничения по роли admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Сохранить `storage-objects` (явно указанный бакет) или `tor-keys` одного стека |
| `createAllBackups(...)` | Выполнить резервное копирование каждой зарегистрированной базы данных |
| `createFullBackup(...)` | Полное резервное копирование, включая состояние вне баз данных |
| `listBackups({database?})` | Вывести список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи данных для БД, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Незавершённые квитанции резервного копирования и восстановления, включая проверенные неизвестные резервные копии |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точно указанной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не воспроизводить эффект повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Записать решение администратора разрешить новую резервную копию с сохранением неизвестного исхода и ограничения на восстановление; доступно начиная с 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) ограничены ролью
`viewer`; каждое изменение требует роли `admin`.

Идентификатор операции определяет одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте последнюю квитанцию
перед отменой или сверкой: изменённая ревизия будет отклонена. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые восстановлением. Сверка (reconciliation) проверяет
зафиксированный ресурс выполнения; она не может сделать вывод об успехе по отсутствующему процессу или
повторно воспроизвести неподтверждённую операцию. Административная проверка фиксирует аутентифицированного субъекта
и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. См.
[проверку неизвестной резервной копии](./cli.md#backup-unknown-review) для правил онлайн/офлайн-допуска
и требования совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для совместимости к устаревшим записям операций на уровне отдельных приложений.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релиза или стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до внесения каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов на уровне отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство реализованного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron через Docker и SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканирование локального Docker |
| `discoverNodes({hosts})` | SSH-сканирование указанных хостов |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь на
обновления пользовательского интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Регистрирует подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удаляет подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода допускают роль `viewer` (наблюдателей). Публикация происходит внутри демона.

Типизированные константы каналов и полезные нагрузки событий экспортируются из
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — включая `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, а также типы `DaemonEvent<T>` и `EventChannel`):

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

Межузловые операции парка машин: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Информация об одном узле |
| `getSummary()` | Агрегированное состояние работоспособности и счётчики |
| `registerNode(registration)` | Добавляет узел в парк |
| `removeNode({nodeId})` | Удаляет узел |
| `setRole({nodeId, role})` | Повышает или понижает роль узла |
| `drainNode({nodeId})` | Устанавливает запрет на размещение конечных точек (`{ success, drainRevision }`); запущенные процессы продолжают работать |
| `resumeNode({nodeId, drainRevision})` | Снимает запрет на размещение, если узел имеет свежий heartbeat (`<= 30s`) и совпадающий `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Снимает запрет на размещение с отключённого узла и помечает его как offline (`admin`) |

Чтение (`listNodes`, `getNode`, `getSummary`) доступно с ролью `viewer`;
обновление инвентаря и запреты на размещение (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
требуют `operator`; `releaseOfflineNode` требует `admin`. Планировщик фиксирует локальную активность по собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняет HTTP-, TCP- и DB-проверки по запросу.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверка одного приложения |
| `checkApps()` | Проверка каждого приложения |
| `checkInfrastructure()` | Проверка Postgres, Redis и т. д. |
| `checkAll()` | Полный отчёт о работоспособности платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и входящий трафик (ingress) под управлением хоста.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Получение последних строк логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запуск управляемого контейнера (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Остановка управляемого контейнера (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удаление управляемого контейнера (`ManagedContainerTarget`) |
| `reviewStack` | Инспекция существующей инфраструктуры стека для её сохранения без приведения к целевому состоянию |
| `provisionStack` / `inspectHostServices` | Развёртывание или инспекция инфраструктуры на выполняющем хосте |
| `observeHostStartup` | Опрос выбранных системных модулей хоста без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверка и выбор проверенного Lua-модуля на сохраняемом шлюзе при остановленном получателе |
| `configureHostIngress` / `getHostIngress` | Настройка владения входящим трафиком (ingress) или чтение настроенного и наблюдаемого состояния |
| `checkHostIngress` / `validateHostIngress` | Проверка предлагаемого изменения и валидация входных данных публикации |
| `applyHostIngress` / `removeHostIngress` | Публикация или удаление правил входящего трафика владельца с проверкой поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановление владельца или откат перехвата с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановление прерванной публикации входящего трафика |
| `observeStorage` / `storageActivity` | Чтение локальных запасов хранилища, ограничений точек монтирования и активных/приостановленных пакетных резервирований хранилища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Инспекция, резервирование, отправка и завершение расчёта ограниченных пакетных тикетов хранилища контроллера (`CONTROL_PLANE_ROLES`); поддерживает `observedSettlement: true` в `StorageBatch`/`StorageReservation` и актуальное завершение расчёта после записи через `settleStorage({ ticket, outcome, snapshot? })` |

Наблюдатели (`viewer`) могут читать инвентарь и логи. Запуск, остановка и удаление контейнеров
требуют роли оператора или администратора. Данные подключения, развёртывание инфраструктуры, инспекция хоста
и выбор шлюза допускают операторов, администраторов и аутентифицированные
машины. Настройка входящего трафика, откат перехвата и восстановление требуют `admin`
или `service_role`. Учётные данные сервиса предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удаление пода |
| `getPodLogs({name, namespace?, tail?})` | Получение последних строк логов |
| `listDeployments({namespace?})` | Список развёртываний (Deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Масштабирование |
| `restartDeployment({name, namespace?})` | Последовательный перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнение команды в поде |

Управляется через `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковое чтение логов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация логов |
| `getLogStats()` | Статистика размера и ротации логов по каждому приложению |
| `getIngestionStats()` | Итоговое количество принятых и отброшенных записей, а также глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей, начиная со старых (по умолчанию 100) |
| `readLocalLaunchLogs({app, ...})` | Чтение локальных файлов запуска stdout/stderr (`service_role`) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
полнотекстовый фильтр называется `search`, а не `grep`, и `streamLogs` работает
по принципу опроса — он возвращает страницу записей по текущий момент и не удерживает
подписку открытой.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes`, чтобы проверить зарегистрированную машину, изучить историю её работоспособности или управлять её программным обеспечением. Порядок операций см. в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентарь | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Восстановление истории (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивной стадии | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка и активация системы | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Выкат управляемого бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизмы шкалы доступности (uptime-bar), которые веб-приложение использует для отрисовки
зелёных, жёлтых и красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, совместно используемая Console, CLI и локальным MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, разделяют единый надёжный контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно валидируется на границе сервиса. Мутации должны фиксировать намерение аудита до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определение пайплайна |
| `updatePipeline({id, definition, expectedRevision})` | Условная замена проверенного определения с сохранением его ID и истории запусков |
| `getPipeline({id})` | Чтение одного пайплайна, его ревизии и возможности условного обновления |
| `listPipelines()` | Список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Возвращает определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при приёме. |
| `deletePipeline({id})` | Удаление пайплайна |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранение стабильного запроса без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Однократный захват проверенного запроса или восстановление существующей квитанции |
| `resumeRun({runId, expectedDigest, params?})` | Продолжение с проверенной контрольной точки с сохранением завершённой работы и блокировкой неясных эффектов |
| `reconcileRun({runId})` | Инспекция удалённых квитанций запуска без отправки команд с сохранением сходимости к цели или неизвестного исхода |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовка и запуск по тому же контракту стабильного ID запуска |
| `cancelRun({runId})` | Запрос отмены и ожидание принадлежащего ему выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным пошаговым выводом и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключают вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Инспекция репетиции физического восстановления PostgreSQL и её зафиксированных свидетельств |

Ограничения выполнения, проверку ревизий, отмену и восстановление после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг с `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Верифицированный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` на каждую попытку хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [закреплённые шаги релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только для `admin`: он захватывает объявления начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Метод возвращает `refreshed` и ошибки `failures` по каждому приложению, сохраняя предыдущие метаданные при сбое. Операции уровня viewer `getTopology` и `getTopologyWorkspace` сообщают источник объявления, время захвата и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие объявлений](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — это явная операция уровня viewer. Она сравнивает сохранённые хеши архивов и размеры в байтах с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её аналог на узле, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаря владельца и допускает как пользователей с правом чтения, так и аутентифицированные сервисные идентификаторы кластера. Обе операции работают только на чтение, ограничены по ресурсам и не выполняются при опросе состояния. См. [подтверждения релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — это операция уровня viewer. Она возвращает проверки предварительных условий с отметками времени, планируемые изменения и явный перечень непроверенного покрытия без выделения ресурсов и импорта кода начальной загрузки приложений. Импортированные имена конфигураций разрешаются в ту же область среды выполнения, что и при запуске (Start); в отчёте сохраняются публичные имена проекта и стека. Одновременно обращающиеся читатели разделяют одну выполняемую в данный момент проверку. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, управление владением инфраструктурой и квитанции жизненного цикла для каждого узла.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения и топология проекта | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевое рабочее пространство | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на принимающем узле | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача управления на принимающем узле | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` и `migrateRelease` (только для `admin`) проверяют и запускают подготовленные локальные миграции релизов на сохранённых привязках PostgreSQL с отдельными журналами для каждой программы (отклоняется методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (только для `admin`) привязывает одноразовые счётчики попыток контроллера для возобновляемой отправки релиза, а `checkRelease`/`deployReviewedRelease` принимают `applicationChange` (`{ add }` или `{ returnOf }`) при `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступен только для `admin`. Без параметра `review` он формирует предпросмотр локальной перезагрузки шлюза из рабочего дерева для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированной рабочей копии и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки с `--keep-infrastructure` на отключённом локальном стеке) проверяет шлюз холодной рабочей копии без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного SHA-256 дайджеста `review` применяет именно этот переход и записывает в аудит событие `project.infrastructure.reload-gateway` (включая `retainedStop`, если он передан) без сохранения локальных путей, содержимого файлов или наблюдений воркера.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба только для `admin`) координируют проверенное восстановление после отклонённой прямой загрузки на шлюз. `reviewGatewayPreparation` проверяет оба дерева установленных приложений, прямой селектор, обслуживающее поколение и свидетельства отказа под арендой хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет одну повторную попытку только со статикой без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочего пространства. Базовое имя каталога не является запросом на переименование. Остановите запущенные или запускающиеся стеки перед переносом проекта в другой каталог релиза. Конфигурация будет перезагружена по новому пути при следующем запуске. При отклонении пути регистрация остаётся неизменной. Используйте для обновлений неизменяемый каталог релиза; в противном случае изменяемая символическая ссылка `current` может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — роль `operator`; операции CRUD для проектов (`addProject`, `updateProject`, `removeProject`) и CRUD для стеков (`createStack`, `deleteStack`) — роль `admin`. Целевые изменения (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют роль `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочего пространства](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий логический режим. Если значение не указано или равно `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет их и их владение. Строки, числа и `null` недопустимы. Этот режим входит в дайджест проверки, план узла и подписанное разрешение кластера; его переключение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` сохраняет выбранный режим между перезагрузками страницы и бэкенда. Сохранение инфраструктуры оставляет выбор релиза, но отключает автоматический запуск приложений — так же, как и полная остановка. Оно не добавляет путь выполнения только для администратора и не даёт наблюдателю прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Операции CRUD для зашифрованных секретов.

| Метод | Действие |
| ----- | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Вывести список ключей (значения скрыты) |
| `generate({key, bytes?, encoding?})` | Сгенерировать и сохранить случайный секрет, не возвращая его открытый текст |
| `copy({from, to})` | Скопировать секрет между ключами хранилища без раскрытия его открытого текста |

Всегда требует роль `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Синхронизация состояния между демонами (межсервисное взаимодействие, используется в кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Забрать ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь на воркере маркированный тестовый инцидент для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера по исходному тикету. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, которые вызывающая сторона надёжно приняла на хранение |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; доступно для администратора или сервисного идентификатора |
| `acknowledgeReconciliation({proofs})` | Зафиксировать сверку сохранённых свидетельств по привязанным к полезной нагрузке доказательствам базы данных (только для сервисного идентификатора) |

`drainBuffer` и `readUnverifiedMetrics` доступны администраторам и аутентифицированным машинам. Только `service_role` может подтверждать выгруженный пакет или закрывать сверку исторических свидетельств. Администраторы проверяют и восстанавливают записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Для восстановления передайте `restore: true`. Контроллер привязывает каждый пакет к аутентифицированному соединению соответствующего узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

В промышленной репликации мастер использует аутентифицированное mesh-соединение, чтобы забирать пакеты `drainBuffer` с каждого подчинённого узла. Мастер принимает и сохраняет пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения. Отклонённые записи остаются в очереди ожидания. Окончательно отброшенные записи регистрируются в журнале как ошибки и подтверждаются явным образом.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узла и журналы mesh-сети. Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентарь хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh?, section? }?)` | CPU, память, точки монтирования, внешние интерфейсы, контейнеры и запущенный демон хоста. Свежее чтение ожидает завершения одного общего сбора данных, если кешированный снимок устарел; передайте `{ fresh: true, section: 'disks' }` для получения облегчённого `DiskSnapshot`. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Эффект |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретранслятора для авторизованных читателей и машинных узлов на мастере |
| `previewReset({ scope })` | `admin` | Предварительный просмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выдача одноразового UUID подтверждения, действительного в течение 2 минут |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения, очистка выбранных таблиц и фиксация аудиторской квитанции `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного результата `TelemetryResetResult` (или `null`) после потери ответа с подтверждением |

Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации
журналов и метрик; контроллер подтверждает фиксацию данных (см.
[подтверждения репликации](./cluster.md)).

Операции сброса требуют контроллера PostgreSQL с включённым хранилищем аудита
(воркеры/подчинённые узлы и демоны, использующие только SQLite, отклоняют их). Каждое подтверждение привязано к
`userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающей стороны и
идентификаторам базы данных и таблиц (`oid` и `pg_relation_filenode`), истекает через 120
секунд и расходуется до начала выполнения операций в базе данных.

Общие DTO и проверки типов во время выполнения экспортируются из
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`.
См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и
[Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии в кластере. Зарегистрированный контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Эффект |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, актуальность аренды, наблюдаемый лидер и число узлов-участников |
| `stepDown()` | Локальное понижение роли и освобождение эпохи этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Все операции чтения требуют роли viewer/operator/admin или служебного удостоверения плоскости управления.
Понижение роли требует прав администратора. Прежние
анонимные методы голосования и heartbeat были удалены. Наблюдение за арендой не
является изоляцией (fence) для удалённых эффектов; см. [координация кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запрос распределённых трассировок.

| Метод | Эффект |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типовые возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспекция только для чтения |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| анонимный   | любой с доступом к сокету          | `ping` и публичные конечные точки входа и сессии |

Методы одного и того же сервиса могут требовать разных ролей:
- `OmnitronAuth.signIn` — анонимный;
  `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего
  (`@Public({ auth: true })`) и работает с собственной идентификацией вызывающего
  — без ограничения правами администратора.
- `OmnitronProject.listProjects` — viewer;
  `OmnitronProject.startStack` — operator; `OmnitronProject.deleteStack`
  — admin.

## Запрос к сервису из вашего кода {#querying-a-service-from-your-code}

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

Тот же код работает с удалённым демоном — достаточно заменить URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` также экспортирует общие
вспомогательные функции плоскости управления, включая `isLostRpcAcknowledgement` (отличающую
неоднозначную потерю транспортного соединения от подтверждённого отклонения RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` и
`projectStarterOptions`.

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда изолированный артефакт начальной загрузки должен принимать запросы со смещённым сдвигом портов,
откладывая фоновые задачи с побочными эффектами до явной проверки,
экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция
отфильтровывает модули только для фоновой работы без портов прослушивания или открытой топологии,
применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и
обычные владельцы процессов не могли случайно запустить отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих методов через публичную плоскость TCP без
  RBAC.** Методы уровня оператора изменяют состояние приложения — открывайте их
  только при наличии надлежащей авторизации.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из резервной копии)
  могут выполняться минутами — предпочитайте асинхронные паттерны запуска
  (запустить выполнение; опрашивать статус) длительному удержанию RPC-соединения.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своей исходящей очереди. Отслеживайте доставку через зарегистрированный узел и его квитанции о сохранении.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм
  взаимодействия между демонами. Его формат может меняться между релизами без
  предварительного уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests` для просмотра выборки тестов для
запрашиваемой ревизии проекта перед запуском сборки. `prune` (только для администраторов) принимает
необязательную область `project`, защищает активные выборы стека (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а также подтверждения воркеров или
потребителей) наряду с историей аудита, отклоняет устаревший параметр `apply: true` и требует
64-символьный шестнадцатеричный дайджест `review`, возвращённый предварительным просмотром, перед удалением артефактов. Выполнение сборки и состояние артефактов отделены от истории развёртываний. См. [Релизы и проверка](./releases.md) для описания рабочего процесса.

`OmnitronAudit` предоставляет `available` и `list`, оба доступны только администраторам.
Проверяйте доступность перед тем, как интерпретировать пустой результат как доказательство того, что
операции не выполнялись. Журнал аудита фиксирует, кто запрашивал изменения плоскости управления
и какими были их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. См. [Доступ к Console](./access.md) для подробностей о транзакциях, аудите и отзыве сессий.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. См. [Рабочее пространство SSH](./terminal.md) для информации о владении сессиями, проверке хостов и ограниченном двоичном вводе-выводе. Оба сервиса регистрируются на мастере; они не являются API управления пользователями приложений.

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

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активная пользовательская сессия / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированное служебное удостоверение mesh-сети |

`OmnitronFiles` — это API администратора, доступный только на мастере: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; изменяющие операции и чтение содержимого требуют указания цели для аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол версии v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ на уровне ОС, приватную промежуточную область (staging) и надёжные квитанции записи. Он не является RPC-прокси для браузера или приложения. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на узле-получателе в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют права владения и допуск перед применением эффекта. Их надёжные
квитанции доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует проверяемые аддитивные миграции PostgreSQL
с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию писателя
и надёжное сохранение результата независимому локальному
сервису на Unix-сокете `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно
предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с
`OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении приватных уведомлений
через Netron (`daemon.inbox_changed`). Изменяющие операции с контейнерами в
`OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы
устаревшее действие не могло затронуть пересозданный контейнер. См.
[Проверяемые аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель авторизации
- [Архитектура](./architecture.md) — где размещаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из описанных здесь методов
- [Console](./console.md) — веб-приложение использует те же сервисы
