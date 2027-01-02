---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном: имена, методы и роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификаторы сервисов и количество публичных методов для [индексированного исходного кода](../reference/api-index.mdx). Набор вызовов, доступных клиенту, определяется ролями, ограничениями транспорта и включёнными модулями. Локальный администратор и зарегистрированный узел-пир используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Проверьте эту страницу повторно из корня репозитория веб-сайта, заменив пример пути
на путь к отдельно полученной рабочей копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки состояния Titan, после чего сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям (типичное) |
| ---- | ------------------------------ | ------ | ------------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение уровня управления (статус); локальный администратор Unix (управляющий адрес и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие права) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отметки о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный доступ (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Чтение для viewer, инвентаризация и блокировки размещения (`drainNode`/`resumeNode`) для operator, освобождение офлайн-узлов для admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают предварительные графы и отправляют предложения комнат. Администраторы управляют активациями, доставками и отметками о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентификация сервиса и допуск передачи для проверки пира и квитанции. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Инвентаризация и наблюдения за хранилищем для viewer, управление контейнерами для operator, допуск хранилища уровня управления, ограниченные действия на хосте и шлюзе |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | Инвентаризация для viewer, операции с пакетами для operator, восстановление, учения, системные переходы и обновления пар Linux user-manager для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет свою зарегистрированную идентификацию, подпись или специфическое для церемонии подтверждение. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Чтение и проверки остановки для viewer; жизненный цикл, проверки запуска и проверки релизов для operator; администратор управляет регистрациями, проверками хоста/миграции/размещения, перезагрузками локального шлюза, подготовленными миграциями релизов, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентаризация для viewer, предварительный просмотр тестов, журналы, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный сокет Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты в рамках хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение уровня управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------------------ | ------ | -------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и отказ от лидерства администратором |

А также основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | --------------------- | ------ | -------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанное — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой защищённый ролями фасад метрик и импортирует сервис проверки состояния Titan:

| Файл | Идентификатор сервиса | Методы | Ограничение по ролям |
| ---- | --------------------- | ------ | -------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer / уровня управления (включая `getStorageStatus`); `flush` для operator / уровня управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступа на чтение уровня управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон предоставляет неаутентифицированному подключению. Наблюдаемая доступность отображается в отчёте как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют форму `Omnitron<Subsystem>` в стиле PascalCase без
суффикса версии. `Health@1.0.0` — исключение, и он не будет
переименован: этот идентификатор представляет собой собственную версионированную форму Netron, объявленную в
`@omnitron-dev/titan-health` для каждого приложения, которое импортирует этот
модуль, поэтому он не принадлежит Omnitron и не подлежит изменению с его стороны. Запрашивайте его с указанием
суффикса.

## Что содержит список `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в журнал имеющиеся у него идентификаторы.
Этот список является **надмножеством** данной страницы: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не является свидетельством того, что это сервис демона, а его отсутствие
на этой странице не означает пробела в документации.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Именно так работают CLI и веб-приложение под капотом. Типизированные клиентские
интерфейсы для сервисов демона публикуются из
`@omnitron-dev/omnitron/dto/services` (включая `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
и другие); приватные внутренние IPC-сервисы демона и guardian на выделенных локальных
сокетах Unix (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) не публикуются на публичной шине демона.

## Сводка по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений приведены в `src/services/<name>.rpc-service.ts`
и импортируемых там типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и их доставка для заданных оператором пороговых значений (метрика
превышает значение, приложение завершилось сбоем N раз и т. д.).

| Метод | Действие |
| ------ | -------- |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Определить новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный `expectedRevision` защищает от одновременных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId})` | Отметить как подтверждённое (подтвердивший пользователь определяется из аутентифицированной сессии) |
| `getActiveAlerts({limit?, inboxFor?})` | Текущие срабатывающие, неразрешённые оповещения (передайте `inboxFor`, чтобы спроецировать состояние прочтения для конкретного пользователя) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении уведомлений во входящих для конкретного пользователя (`viewer`+) |
| `getSummary()` | Агрегированные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | -------- |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Список собственных активных сессий вызывающей стороны |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` помечены как `allowAnonymous` (учётными данными выступает идентификатор
сессии или токен). Методы `getActiveSessions` и `changePassword` используют
`@Public({ auth: true })` — они доступны любому аутентифицированному вызывающему субъекту
и работают только с его собственной учётной записью (без требования прав администратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление и планирование по расписанию.

| Метод | Действие |
| ------ | -------- |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Снять резервную копию `storage-objects` (с явным указанием бакета) или `tor-keys` для одного стека |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование по расписанию |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие квитанции операций резервного копирования и восстановления, включая проверенные неизвестные резервные копии |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену конкретной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения со стороны бэкенда; никогда не повторяет эффект операции |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование с сохранением неизвестного исхода и ограничения на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роль
`viewer`; любая операция изменения требует роль `admin`.

Идентификатор операции обозначает одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Перед отменой
или сверкой прочитайте актуальную квитанцию: при изменении ревизии запрос будет отклонён. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
откатывает записи в базу данных, уже применённые при восстановлении. Сверка анализирует
зафиксированный ресурс выполнения; она не может вывести успешность из отсутствия процесса или
повторно воспроизвести неподтверждённую операцию. Административная проверка фиксирует аутентифицированного субъекта
и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. См.
[проверка неизвестной резервной копии](./cli.md#backup-unknown-review) для подробностей о допуске в онлайн/офлайн-режиме
и требовании совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций на уровне отдельных приложений.

| Метод | Действие |
| ------ | -------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релиза/стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до любых изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются свидетельством существования артефакта |
| `listDeployableApps()` | Пустой список: исполнитель артефактов на уровне отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство фактически выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение управляемых Omnitron целей в Docker и по SSH.

| Метод | Действие |
| ------ | -------- |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Сканировать указанные хосты по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается на неё для
получения обновлений интерфейса в реальном времени.

| Метод | Действие |
| ------ | -------- |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удалить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода допускают наблюдателей. Публикация событий является внутренней функцией демона.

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

Межузловые операции с флотом: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Действие |
| ------ | -------- |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Информация об одном узле |
| `getSummary()` | Агрегированное состояние здоровья и счётчики |
| `registerNode(registration)` | Добавить узел во флот |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Установить блокировку размещения конечных точек (`{ success, drainRevision }`); запущенные процессы продолжают работу |
| `resumeNode({nodeId, drainRevision})` | Снять блокировку размещения, когда у узла есть актуальный heartbeat (`<= 30s`) и совпадающий `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Снять блокировку размещения на офлайн-узле и отметить его как офлайн (`admin`) |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
обновления инвентаря и блокировки размещения (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
требуют роль `operator`; `releaseOfflineNode` требует роль `admin`. Планировщик фиксирует локальную активность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняют проверки HTTP / TCP / БД по запросу.

| Метод | Действие |
| ------ | -------- |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis и т. д. |
| `checkAll()` | Полный отчёт о работоспособности платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и управляемый хостом ingress.

| Метод | Действие |
| ------ | -------- |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers({owner?}?)` | Все управляемые контейнеры (необязательный фильтр `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Получить последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека для сохранения без её согласования |
| `provisionStack` / `inspectHostServices` | Согласовать или проинспектировать инфраструктуру на исполняющем хосте |
| `observeHostStartup` | Опрашивать выбранные юниты хоста без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверить и выбрать проверенный Lua-модуль на сохранённом шлюзе при остановке получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное/наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверками поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |
| `observeStorage` / `storageActivity` | Прочитать локальные запасы хранилища, лимиты монтирования (`readyDecline?`) и активные/приостановленные резервирования пакетов хранилища (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Инспектировать, резервировать, отправлять и завершать ограниченные билеты пакетов хранилища контроллера (`CONTROL_PLANE_ROLES`); поддерживает `observedSettlement: true`, привязку `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), свежее завершение после записи `settleStorage({ ticket, outcome, snapshot?, recovery? })` и невостребованный отзыв через `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Наблюдатели могут читать инвентарь и логи. Для запуска, остановки и удаления контейнеров
требуется оператор или администратор. Данные подключения, развёртывание инфраструктуры, инспектирование
хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным
машинам. Настройка ingress, откат перехвата и восстановление требуют роль `admin`
или `service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удаление пода |
| `getPodLogs({name, namespace?, tail?})` | Последние строки логов |
| `listDeployments({namespace?})` | Список развёртываний |
| `scaleDeployment({name, replicas, namespace?})` | Масштабирование |
| `restartDeployment({name, namespace?})` | Последовательный перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнение команды в поде |

Управляется командой `omnitron k8s ...`. Каждый метод требует прав `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запросы к логам и потоковая передача.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация логов |
| `getLogStats()` | Статистика размера и ротации логов по приложениям |
| `getIngestionStats()` | Суммарное число принятых / отброшенных записей и глубина буфера |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Последние `tail` записей, от старых к новым (по умолчанию 100) |
| `readLocalLaunchLogs({handles, ...})` | Постраничное чтение локальных для получателя строк таблицы `logs` (`nodeId IS NULL`) для подтверждённых дескрипторов и окна запуска (`service_role`) |

`omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
полнотекстовый фильтр называется `search`, а не `grep`, и `streamLogs` работает
в режиме опроса — он возвращает страницу данных до текущего момента, не удерживая
подписку открытой.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, просмотра истории её состояния или управления её программным обеспечением. Порядок операций описан в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Разное | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-сеть и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Исправление исторических данных (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивной стадии | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка и активация системы | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Обновления пары user-manager (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемое развёртывание бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (раскрывает `preflightSelectionRevision` в `KernelRolloutTarget`) |

Включает механизм шкалы времени безотказной работы, который веб-приложение использует
для отрисовки зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый контракт надёжного выполнения. Все методы требуют прав `admin`; сессия пользователя проходит повторную валидацию на границе сервиса. Изменяющие операции должны зафиксировать намерение в журнале аудита до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определение конвейера |
| `updatePipeline({id, definition, expectedRevision})` | Условная замена проверенного определения с сохранением его ID и истории запусков |
| `getPipeline({id, workspace?})` | Чтение одного конвейера, его ревизии и возможности условного обновления |
| `listPipelines(query?)` | Список зарегистрированных определений (с опциональным запросом пагинации/фильтрации) |
| `listWorkspace({project, stack?, limit?})` | Возвращает определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют текущие цели, а запуски — цели, зафиксированные при допуске. |
| `deletePipeline({id})` | Удаление конвейера |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранение стабильного запроса без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Однократный захват проверенного запроса или восстановление существующей квитанции |
| `resumeRun({runId, expectedDigest, params?})` | Продолжение с проверенной контрольной точки с сохранением выполненной работы и блокировкой неопределённых эффектов |
| `reconcileRun({runId})` | Проверка удалённых квитанций запуска без отправки, с сохранением сходимости цели или неизвестного результата |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовка и запуск по тому же контракту со стабильным идентификатором запуска |
| `cancelRun({runId})` | Запрос отмены и ожидание завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным по объёму выводом по шагам и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; без вывода шагов и параметров |
| `inspectPhysicalRestore({project, stack, ...})` | Проверка репетиции физического восстановления PostgreSQL и зафиксированных подтверждений |

Ограничения выполнения, проверку ревизий, отмену и восстановление после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг вида `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые сведения об установке и владельце отдельно от сохранённого определения. См. [шаги с закреплённым релизом](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только для роли `admin`: он захватывает объявления bootstrap в ограниченных дочерних процессах и сохраняет последний успешный снимок. Метод возвращает `refreshed` и ошибки по отдельным приложениям (`failures`), сохраняя предыдущие метаданные при сбое. Операции чтения для роли `viewer` — `getTopology` и `getTopologyWorkspace` — возвращают источник объявления, время захвата и предупреждения о покрытии без импорта кода bootstrap. См. [покрытие объявлений](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явная операция для роли `viewer`. Она сравнивает хэши и количество байтов сохранённых архивов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её аналог на узле — `OmnitronDaemon.inspectInstalledArtifacts({ names })` — принимает канонические ключи инвентаризации владельца и допускает читателей-людей, а также аутентифицированные сервисные идентификаторы кластера. Обе операции работают только на чтение, ограничены по ресурсам и отсутствуют в опросе состояния. См. [сведения о релизах](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операция для роли `viewer`. Она возвращает проверки предварительных условий с временны́ми метками, планируемые изменения и явное указание неподтверждённого покрытия без выделения ресурсов и импорта bootstrap-модулей приложений. Импортированные имена конфигураций разрешаются в ту же область среды выполнения, что и при запуске (`Start`); отчёт сохраняет публичные имена проекта и стека. Одновременные читатели разделяют выполняемую в данный момент проверку. См. [проверка готовности перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, управление владением инфраструктурой и квитанции жизненного цикла по каждому узлу.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения и топология проекта | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевая рабочая область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентаризация стеков | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` и `migrateRelease` (только для `admin`) проверяют и запускают подготовленные миграции локального релиза в отношении сохранённых привязок PostgreSQL с покомпонентными журналами по каждой программе (отклоняются методами `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (только для `admin`) привязывает одноразовые счётчики попыток контроллера для возобновляемой диспетчеризации релиза, `checkRelease`/`deployReviewedRelease` принимают `applicationChange` (`{ add }` или `{ returnOf }`) в режиме `infrastructure: 'preserve'`, а `stackMaintenance` дополнительно поддерживает проверенные действия обслуживания пользовательских пар `'review' | 'hold' | 'verify' | 'release'` с параметром `userHold` (возвращая `UserMaintenanceReceipt` и `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` доступен только для `admin`. Без параметра `review` он формирует предварительный просмотр перезагрузки шлюза локального рабочего дерева для одного изменения `lua/*.lua` между двумя разными 40-символьными коммитами Git относительно смонтированного checkout и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки с `--keep-infrastructure` на отключённом локальном стеке) проверяет шлюз холодного checkout без запуска приложений (`savedStart: null`, `launch: 'separate-review-required'`). Передача возвращённого 64-символьного SHA-256 дайджеста `review` применяет именно этот переход и записывает в аудит событие `project.infrastructure.reload-gateway` (включая `retainedStop`, если он присутствует) без сохранения локальных путей, содержимого файлов или наблюдений воркера.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба только для `admin`) координируют проверенное восстановление после отклонённой прямой загрузки шлюза. `reviewGatewayPreparation` проверяет оба установленных дерева приложений, прямой селектор, обслуживаемое поколение и свидетельства отказа под арендой хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications` выполняет единственную повторную попытку только для статики без переустановки приложений, изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя имя проекта, историю регистрации, настройки включённых стеков и пространство имён рабочей области. Базовое имя каталога не является запросом на переименование. Остановите работающие или запускающиеся стеки перед перемещением проекта в другой каталог релиза. Конфигурация перечитывается по новому пути при следующем запуске. Отклонённый путь оставляет регистрацию без изменений. Для обновлений используйте неизменяемый каталог релиза; изменяемая символическая ссылка `current` может привести к расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; CRUD-операции над проектами (`addProject`, `updateProject`, `removeProject`) и CRUD-операции над стеками (`createStack`, `deleteStack`) — `admin`. Мутации целевой топологии (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют `admin`. Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и `stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же строгий булев режим. Если параметр опущен или равен `false`, контейнеры стека удаляются после остановки приложений; значение `true` сохраняет их и владение ими. Строки, числа и `null` недопустимы. Режим является частью дайджеста проверки, плана узла и подписанного разрешения кластера; его переключение делает проверку недействительной. Подтверждённая квитанция сохранения фиксирует `keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим через перезагрузки страницы и бэкенда. Сохранение инфраструктуры сохраняет выбор релиза, но отключает автоматический запуск приложений, как и полная остановка. Оно не добавляет путь выполнения только для администратора и не даёт роли `viewer` прав на изменение состояния.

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

Междемонная синхронизация состояния (межсервисное взаимодействие, используется в кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Извлечь ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь помеченный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать данные воркера по исходному тикету. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids, receipt?})` | Подтвердить данные, надёжно принятые вызывающей стороной |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; доступно для `admin` или сервисного идентификатора |
| `acknowledgeReconciliation({proofs})` | Закрыть сохранённые свидетельства по привязанным к полезной нагрузке доказательствам базы данных (только сервисный идентификатор) |

`drainBuffer` и `readUnverifiedMetrics` допускают администраторов и аутентифицированные машины. Только `service_role` может подтвердить вычитанный пакет или закрыть исторические свидетельства. Администраторы проверяют и исправляют записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Передайте `restore: true` для исправления. Контроллер привязывает каждый пакет к своему аутентифицированному соединению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Репликация в production использует аутентифицированное mesh-соединение master-узла для извлечения пакетов `drainBuffer` с каждого slave-узла. Master принимает пакет до вызова `ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения. Отклонённые записи остаются в ожидании. Окончательно отброшенные записи регистрируются как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение, доступность узлов и журналы mesh. Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентаризация хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh?, section? }?)` | ЦП, память, точки монтирования, внешние интерфейсы, контейнеры и работающий демон хоста. Свежее чтение ожидает одного общего сбора данных, если кэшированный снимок устарел; передайте `{ fresh: true, section: 'disks' }` для облегчённого `DiskSnapshot`. |

Веб-приложение использует это для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Действие |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретрансляции для авторизованных читателей и машинных пиров на мастер-узле |
| `previewReset({ scope })` | `admin` | Предварительный просмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выдача одноразового UUID ревью, действительного в течение 2 минут |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного ревью, очистка выбранных таблиц и фиксация квитанции аудита `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного результата `TelemetryResetResult` (или `null`) после потери ответа с подтверждением |

Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации
журналов и метрик; контроллер подтверждает зафиксированные данные (см.
[подтверждение репликации](./cluster.md)).

Операции сброса требуют наличия контроллера PostgreSQL со включённым
хранилищем аудита (воркеры, подчинённые узлы и демоны, работающие только с
SQLite, отклоняют их). Каждое ревью привязывается к `userId`, `sessionId` и
`scope` (`'metrics' | 'logs' | 'both'`) вызывающей стороны, а также к
идентификаторам базы данных и таблицы (`oid` и `pg_relation_filenode`), истекает
через 120 секунд и расходуется до начала выполнения операций в базе данных.

Общие DTO и тайпгарды времени выполнения экспортируются из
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

Все операции чтения требуют роли наблюдателя, оператора, администратора или
сервисной идентичности плоскости управления. Для понижения статуса требуются
права администратора. Прежние анонимные методы голосования и пульса (heartbeat)
удалены. Наблюдение за арендой не является барьером (fence) для удалённых
эффектов; см. [координация кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запросы распределённых трассировок.

| Метод | Действие |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан (span) |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль | Участники | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Инспекция только для чтения |
| `operator` | `operator`, `admin` | Управление жизненным циклом и масштабированием |
| `admin` | только `admin` | Произвольное выполнение, автоматизация, SSH, выключение, секреты, изменение ролей |
| анонимный доступ | любой клиент с доступом к сокету | `ping` и публичные эндпоинты входа/сессий |

Методы одного и того же сервиса могут требовать разные роли:
- `OmnitronAuth.signIn` доступен анонимно;
  `OmnitronAuth.getActiveSessions` требует любого аутентифицированного
  вызывающего (`@Public({ auth: true })`) и работает с собственной идентичностью
  вызывающего — доступ не ограничен администраторами.
- `OmnitronProject.listProjects` требует роли наблюдателя;
  `OmnitronProject.startStack` — оператора; `OmnitronProject.deleteStack` —
  администратора.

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

Тот же код работает и с удалённым демоном — достаточно заменить URL
(`tcp://server:9700`). Пакет `@omnitron-dev/omnitron/dto/services` также
экспортирует общие вспомогательные средства плоскости управления, включая
`isLostRpcAcknowledgement` (позволяет отличать неоднозначную потерю на
транспортном уровне от подтверждённого отклонения RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` и
`projectStarterOptions`.

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки должен принимать запросы со
смещением порта, откладывая фоновые задачи с побочными эффектами до явной
проверки, экспортируйте его определение с помощью
`defineRequestOnly(input, spec)` из `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Функция отфильтровывает
исключительно фоновые модули без прослушиваемых портов или экспортируемой
топологии, применяет `spec.portOffset` и запечатывает хуки жизненного цикла,
чтобы читатели метаданных и обычные владельцы процессов не могли случайно
запустить отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов мутирующих методов через публичную плоскость TCP без
  RBAC.** Методы уровня оператора изменяют состояние приложения — открывайте к
  ним доступ только за надлежащей аутентификацией.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление
  из резервной копии) могут выполняться минутами — предпочитайте шаблон
  «запустил и забыл» (запуск операции и опрос статуса) долгому удержанию
  RPC-соединения.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры хранят записи репликации в своём исходящем буфере (outbox). Отслеживайте доставку через зарегистрированный узел и его квитанции о сохранении.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм
  взаимодействия между демонами. Его формат может измениться между релизами
  без предупреждения.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`,
`builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`,
`attestOnNode` и `deployments`. Операторы могут использовать `previewTests` для
просмотра выборки тестов на запрошенной ревизии проекта перед запуском сборки.
Метод `prune` (только для администратора) принимает необязательную область
`project`, защищает активные выбранные релизы стеков (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, а также
свидетельства воркеров или потребителей) наряду с историей аудита, отклоняет
устаревший параметр `apply: true` и перед удалением артефактов требует
64-символьный шестнадцатеричный дайджест `review`, возвращённый при
предварительном просмотре. Выполнение сборок и состояние артефактов отделены от
истории развёртываний. Подробнее о рабочем процессе см. в разделе
[Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только
администраторам. Проверяйте доступность аудита, прежде чем интерпретировать
пустой результат как доказательство того, что никакие операции не выполнялись.
Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления, а
также их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробнее о транзакциях, аудите и отзыве доступа см. в разделе [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении сессией, проверке хоста и ограниченном двоичном вводе-выводе см. в разделе [Рабочее пространство SSH](./terminal.md). Оба сервиса регистрируются на мастере и не являются API для управления пользователями приложений.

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активная сессия человека / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — это API администратора, доступный только на мастере: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; мутации и чтение содержимого требуют указания цели для аудита.

`OmnitronFileNode.invoke` работает на каждом узле и принимает типизированный файловый протокол версии v1 только от аутентифицированных сервисных пиров плоскости управления. Он реализует доступ к ОС, приватную промежуточную область (staging) и надёжные квитанции записи. Это не RPC-прокси для браузера или приложений. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления (handoff) на принимающем узле в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют владение и допуск перед применением изменения. Их надёжные
квитанции доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует рецензируемые аддитивные миграции PostgreSQL
с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегируя изоляцию
пишущих процессов (writer fencing) и надёжное сохранение результата
независимому локальному сервису принимающего узла `OmnitronPreservedDataOwner`
на Unix-сокете (`serveMigrationDataOwner` из
`@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно
предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с
`OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении
приватных входящих уведомлений через Netron (`daemon.inbox_changed`). Мутации
контейнеров в `OmnitronInfra` принимают `ManagedContainerTarget`
(`expectedContainerId`), чтобы устаревшее действие не могло затронуть
пересозданный контейнер. См.
[Рецензируемые аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель авторизации
- [Архитектура](./architecture.md) — где расположены эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из описанных здесь методов
- [Console](./console.md) — веб-приложение использует те же сервисы
