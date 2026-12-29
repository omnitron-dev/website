---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном — имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Справочник сервисов {#services-reference}

Ниже вы найдёте идентификаторы сервисов и количество публичных методов для [проиндексированного исходного кода](../reference/api-index.mdx). Роли, ограничения транспорта и включённые модули определяют, какие вызовы может выполнять клиент. Локальный администратор и зарегистрированный узел (enrolled peer) используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Вы можете перепроверить эту страницу из корня репозитория сайта, заменив путь из примера
на путь к отдельно полученной копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса работоспособности Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Порог роли (типичный) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение уровня управления (статус); локальный администратор через Unix-сокет (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | `viewer` (действующие права) + `admin` (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | `admin` + активная сессия пользователя / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | `viewer` (чтение + собственные отметки о прочтении) + `operator` (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | `admin` |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 `allowAnonymous`; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | `viewer` (чтение) + `admin` (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | `viewer` (история) + `operator` (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | `viewer` |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | `viewer` (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Чтение для `viewer` и изменение инвентаря для `operator` |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают предпросмотр графов и отправляют предложения в комнаты. Администраторы управляют активациями, доставками и квитанциями о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентификация сервиса и допуск передачи для проверки и квитанции узла. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | `viewer` |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Инвентарь для `viewer`, управление контейнерами для `operator`, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | `admin` |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | `viewer` для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Инвентарь для `viewer`, операции с пакетами для `operator`, восстановление, учения и системные переходы для `admin` |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированную идентификацию, подпись или специфичное для церемонии доказательство. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | `admin` + активная сессия пользователя / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Чтение и проверка для `viewer`, запуск/остановка для `operator`; администратор управляет регистрациями, локальной перезагрузкой шлюза, проверенными аддитивными миграциями PostgreSQL и протоколом получателей машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для `viewer`, предпросмотр тестов, журналы, сборка и аттестация для `operator`, очистка и переопределения для `admin` |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор инстанса через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для `operator`, инструменты с привязкой к ходу (turn-scoped) и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | `admin` |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение уровня управления, ограниченные операции восстановления и учения только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | `viewer` |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | `viewer` (чтение); `operator`/`admin` (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | Идентификатор сервиса (Netron) | Методы | Порог роли |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение для аутентифицированных клиентов и передача полномочий (step-down) администратором |

Кроме того, базовый супервизор:

| Файл | Идентификатор сервиса | Методы | Порог роли |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанный — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет защищённый ролями фасад метрик и импортирует сервис работоспособности Titan:

| Файл | Идентификатор сервиса | Методы | Порог роли |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для `viewer` / уровня управления (включая `getStorageStatus`); `flush` для `operator` / уровня управления; `cleanup` и `evictApp` для `admin` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 детальных методов требуют доступа на чтение к уровню управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Обнаруженная открытая поверхность выводится как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют форму PascalCase `Omnitron<Subsystem>` без
суффикса версии. `Health@1.0.0` — исключение, и переименовывать его
не планируется: это собственный версионированный формат Netron, объявленный пакетом
`@omnitron-dev/titan-health` для каждого приложения, которое импортирует этот
модуль, поэтому Omnitron не может его изменить. При обращении к нему обязательно
указывайте суффикс.

## Что перечисляет `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в журнал доступные ему идентификаторы.
Этот список является **надмножеством** данной страницы: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не означает, что это сервис демона, а его отсутствие
на этой странице не означает пробел в документации.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI и веб-приложение под капотом делают именно это. Типизированные клиентские
интерфейсы экспортируются из подпути `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); остальные сервисы можно запрашивать
без строгой типизации через `queryInterface(serviceId)`.

## Обзор по сервисам {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts`
и в импортируемых оттуда типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для заданных оператором порогов (метрика
превысила значение, приложение упало N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный параметр `expectedRevision` защищает от конкурентных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События сработавших оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts({limit?, inboxFor?})` | Активные в данный момент, неразрешённые оповещения (передайте `inboxFor`, чтобы спроецировать состояние прочтения для конкретного пользователя) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении во входящих оповещениях пользователя (`viewer`+) |
| `getSummary()` | Сводные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Получить список собственных активных сессий вызывающего |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` имеют атрибут `allowAnonymous` (идентификатор сессии или токен сами выступают
учётными данными). `getActiveSessions` и `changePassword` отмечены
`@Public({ auth: true })` — любой аутентифицированный клиент работает со своей
собственной учётной записью (без ограничения по роли администратора).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовая резервная копия одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Снять резервную копию `storage-objects` (явный бакет) или `tor-keys` одного стека |
| `createAllBackups(...)` | Сделать резервную копию каждой зарегистрированной базы данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Получить список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, результаты расписаний, следующие запуски и охват стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие квитанции резервного копирования и восстановления, включая рассмотренные резервные копии с неизвестным статусом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену именно рассмотренной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения со стороны бэкенда; никогда не повторяет действие |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование, сохраняя неизвестный результат и ограничение на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роль
`viewer`; любое изменение требует роль `admin`.

Идентификатор операции обозначает одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте актуальную квитанцию
перед отменой или сверкой: изменённая ревизия отклоняется. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые при восстановлении. Сверка анализирует
зафиксированный ресурс выполнения; она не может вывести факт успеха по отсутствующему процессу или
повторно воспроизвести неподтверждённую операцию. Административная проверка фиксирует аутентифицированного субъекта
и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. См.
[проверку неизвестных резервных копий](./cli.md#backup-unknown-review) для правил онлайн/офлайн-допуска
и требования совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для совместимости к устаревшим записям операций по отдельным приложениям.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релиза/стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей под управлением Omnitron в Docker и по SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканировать локальный Docker |
| `discoverNodes({hosts})` | Сканировать указанные узлы по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь для
получения обновлений интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Отменить подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны для наблюдателей. Публикация выполняется внутри демона.

Типизированные константы каналов и полезная нагрузка событий экспортируются из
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

Межузловые операции парка машин: регистрация узлов, вывод из эксплуатации, назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Проверить один узел |
| `getSummary()` | Сводное состояние и количество узлов |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Освободить узел от рабочих нагрузок |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
операции изменения (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
роль `operator`. Планировщик фиксирует локальную активность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняют HTTP-, TCP- и БД-проверки по запросу.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и входящий трафик (ingress) на уровне хоста.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, переменные окружения, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённые хост, порт и учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Вывести последние строки логов одного контейнера |
| `startContainer({container, expectedContainerId?})` | Запустить управляемый контейнер (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Остановить управляемый контейнер (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Удалить управляемый контейнер (`ManagedContainerTarget`) |
| `reviewStack` | Проверить существующую инфраструктуру стека для сохранения без её согласования (reconciliation) |
| `provisionStack` / `inspectHostServices` | Согласовать или проинспектировать инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опросить выбранные юниты хоста без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверить и выбрать проверенный Lua-модуль на сохранённом шлюзе при остановке получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное/наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверками поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват, используя ожидаемое поколение |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |

Наблюдатели могут читать инвентарь и логи. Для запуска, остановки и удаления контейнеров
требуется оператор или администратор. Сведения о подключении, подготовка инфраструктуры, инспекция
хоста и выбор шлюза доступны операторам, администраторам и аутентифицированным машинам.
Настройка ingress, откат перехвата и восстановление требуют роль `admin` или `service_role`.
Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Вывести последние строки логов |
| `listDeployments({namespace?})` | Список развёртываний |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Скользящий перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется через `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковая передача логов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтровать логи |
| `getLogStats()` | Статистика размера и ротации логов по приложениям |
| `getIngestionStats()` | Общее число принятых/отброшенных записей и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей от старых к новым (по умолчанию 100) |
| `readLocalLaunchLogs({app, ...})` | Прочитать локальные файлы запуска stdout/stderr (`service_role`) |

`omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
параметр полнотекстового фильтра называется `search`, а не `grep`, и `streamLogs`
работает в режиме опроса — он возвращает страницу записей по текущий момент и не удерживает
открытую подписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes`, чтобы проверить зарегистрированную машину, изучить историю её состояния или управлять установленным на ней ПО. Порядок операций см. в разделе [Доставка и восстановление Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентарь | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh-сеть и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Историческое восстановление (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учебная проверка доставки оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивной стадии | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемое развёртывание бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы доступности (uptime-bar), который веб-приложение использует для отрисовки
зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый надёжный контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно валидируется на границе сервиса. Перед вступлением изменений в силу должна быть зафиксирована запись аудита о намерении.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определить конвейер |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его идентификатор и историю запусков |
| `getPipeline({id})` | Прочитать один конвейер, его ревизию и возможность условного обновления |
| `listPipelines()` | Список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют текущие цели, а запуски — цели, зафиксированные при приёме. |
| `deletePipeline({id})` | Удалить конвейер |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Принять проверенный запрос однократно или восстановить его существующую квитанцию |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить с проверенной контрольной точки, сохраняя завершённую работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить удалённые квитанции запуска без отправки команд, сохраняя сходимость цели или неизвестный исход |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт стабильного идентификатора запуска |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения принадлежащего ему выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным выводом по шагам и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключают вывод шагов и параметры |
| `inspectPhysicalRestore({project, stack, ...})` | Проинспектировать репетицию физического восстановления PostgreSQL и зафиксированные свидетельства |

Ограничения выполнения, проверку ревизий, отмену и восстановление после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-источника и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [шаги закреплённого релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агентов.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администраторам: он
захватывает декларации начальной загрузки в ограниченных дочерних процессах и
сохраняет последний успешный снимок. Он возвращает `refreshed` и ошибки по каждому
приложению (`failures`), сохраняя предыдущие метаданные при сбое. Методы
`getTopology` и `getTopologyWorkspace` для роли `viewer` сообщают источник
деклараций, время захвата и предупреждения о покрытии без импорта кода начальной
загрузки. См. [покрытие деклараций](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — это явная операция для роли `viewer`. Она сравнивает хеши и размер в байтах сохранённых архивов с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанции запуска. Её аналог на узле, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаря владельца и допускает чтение пользователями, а также аутентифицированными сервисными идентификаторами кластера. Обе операции работают только на чтение, ограничены по ресурсам и отсутствуют в опросе статуса. См. [свидетельства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — это операция для роли `viewer`. Она возвращает
проверки предварительных условий с временными метками, запланированные изменения и
явное неподтверждённое покрытие без выделения ресурсов и импорта кода начальной
загрузки приложений. Импортированные имена конфигураций разрешаются в ту же
область среды выполнения, что и Start; отчёт сохраняет публичные имена проекта и
стека. Одновременно выполняющиеся чтения разделяют одну активную проверку. См.
[готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, владение инфраструктурой и квитанции жизненного цикла для каждого узла.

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
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
доступен только администраторам. Без параметра `review` он формирует предварительный
просмотр перезагрузки локального шлюза рабочей копии для одного изменения `lua/*.lua`
между двумя различными 40-символьными коммитами Git относительно смонтированной
рабочей копии и сохранённого контейнера (`operation: 'reload'` или `'adopt'`).
Передача `retainedStop` (UUID v4 в нижнем регистре текущей завершённой остановки с
флагом `--keep-infrastructure` на отключённом локальном стеке) проверяет шлюз
холодной рабочей копии без запуска приложений (`savedStart: null`,
`launch: 'separate-review-required'`). Передача возвращённого 64-символьного
SHA-256-дайджеста `review` применяет именно этот переход и записывает в журнал
аудита `project.infrastructure.reload-gateway` (включая `retainedStop`, если он
присутствует) без сохранения локальных путей, содержимого файлов или наблюдений
воркеров.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только
администраторам) координируют проверенное восстановление после отклонённой прямой
загрузки на шлюз. `reviewGatewayPreparation` проверяет оба установленных дерева
приложений, прямой селектор, обслуживаемое поколение и свидетельства отказа под
блокировкой (lease) хоста, возвращая `{ gatewayReview }`. Передача
`gatewayReview` в `retryPublishedApplications` выполняет одну повторную попытку
только для статических файлов без переустановки приложений, изменения селектора
или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя
имя проекта, историю регистрации, настройки включённых стеков и пространство имён
рабочей области. Базовое имя каталога не является запросом на переименование.
Остановите работающие или запускающиеся стеки перед переносом проекта в другой
каталог релиза. При следующем запуске конфигурация перезагружается по новому пути.
Отклонённый путь оставляет регистрацию без изменений. Используйте для обновлений
неизменяемый каталог релиза; в противном случае изменяемая символическая ссылка
`current` может привести к расхождению между определениями процессов и
идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют
роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; CRUD
для проектов (`addProject`, `updateProject`, `removeProject`) и CRUD для стеков
(`createStack`, `deleteStack`) — `admin`. Мутации целевого состояния
(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) также требуют роль `admin`.
Они сохраняют целевое намерение, а не исполняемую конфигурацию развёртывания. См.
[контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и
`stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же
строгий булев режим. Если параметр не передан или равен `false`, контейнеры стека
удаляются после остановки приложений; значение `true` сохраняет их и владение ими.
Строки, числа и `null` недопустимы. Режим является частью дайджеста проверки, плана
узла и подписанного разрешения кластера; его переключение делает проверку
недействительной. Подтверждённая квитанция сохранения фиксирует
`keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`.
Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим через
перезагрузки страницы и бэкенда. Сохранение инфраструктуры сберегает выбор релиза,
но отключает автоматический запуск приложений, как и полная остановка. Оно не
добавляет путь выполнения, доступный только администратору, и не даёт роли `viewer`
прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD для зашифрованных секретов.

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

Междемонная синхронизация состояния (взаимодействие сервис-сервис, используется в
кластерном режиме).

| Метод | Действие |
| ----- | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Получить ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь на воркере маркированный тестовый инцидент для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера по исходному тикету. Оба метода учебной тревоги требуют роль `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, которые вызывающая сторона надёжно приняла |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; требуется роль `admin` или сервисный идентификатор |
| `acknowledgeReconciliation({proofs})` | Урегулировать сохранённые свидетельства по доказательствам базы данных, привязанным к полезной нагрузке (только сервисный идентификатор) |

`drainBuffer` и `readUnverifiedMetrics` допускают администраторов и аутентифицированные машины. Только `service_role` может подтвердить вычитанный пакет или урегулировать исторические свидетельства. Администраторы проверяют и восстанавливают записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Передайте `restore: true` для восстановления. Контроллер привязывает каждый пакет к его аутентифицированному подключению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Репликация в продакшене использует аутентифицированное mesh-соединение мастера для
получения пакетов `drainBuffer` с каждого ведомого узла. Мастер принимает пакет перед
вызовом `ackDrained`; ожидающие записи остаются доступными для повторной попытки до
подтверждения. Отклонённые записи остаются в ожидании. Окончательно отброшенные
записи регистрируются как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее подтверждение,
доступность узлов и логи mesh-сети. Недоступное показание означает неизвестное
состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентарь хоста.

| Метод | Действие |
| ----- | -------- |
| `getSnapshot({ fresh? }?)` | ЦП, память, точки монтирования, внешние интерфейсы, контейнеры и работающий демон хоста. Свежее чтение ожидает одного общего сбора данных, если кэшированный снимок устарел. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Метод | Роль | Действие |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Статистика ретранслятора для авторизованных читателей и машинных узлов на master-узле |
| `previewReset({ scope })` | `admin` | Предварительный просмотр размеров затрагиваемых таблиц (`TelemetryResetPreview`) и выдача одноразового UUID подтверждения, действительного в течение 2 минут |
| `resetHistory({ scope, review })` | `admin` | Проверка привязанного подтверждения, очистка выбранных таблиц и фиксация аудиторской квитанции `telemetry.reset` в одной транзакции (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Поиск зафиксированного результата `TelemetryResetResult` (или `null`) после потери ответного подтверждения |

Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик; контроллер подтверждает зафиксированные данные (см. [подтверждения репликации](./cluster.md)).

Операции сброса требуют наличия контроллера PostgreSQL со включённым хранилищем аудита (воркеры/slave-узлы и демоны, работающие только с SQLite, отклоняют их). Каждое подтверждение привязано к `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) вызывающей стороны и идентификатору базы данных/таблицы (`oid` и `pg_relation_filenode`), истекает через 120 секунд и расходуется до начала выполнения операции в базе данных.

Общие DTO и runtime type guards экспортируются из `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` и `isTelemetryResetResult`. См. [`omnitron telemetry reset`](./cli.md#telemetry-reset) и [Сброс истории телеметрии](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии. Зарегистрированный контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Действие |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, актуальность аренды, наблюдаемый лидер и число узлов |
| `stepDown()` | Локальное понижение статуса и освобождение эпохи этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Все операции чтения требуют роли viewer/operator/admin или сервисного идентификатора плоскости управления. Понижение статуса требует прав администратора. Прежние анонимные методы голосования и heartbeat были удалены. Наблюдение аренды не служит барьером (fencing) для удалённых побочных эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запросы распределённых трассировок.

| Метод | Действие |
| ------ | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Получить одну трассировку |
| `queryTraces(filter)` | Фильтрация по сервису / операции / длительности / тегам / временному диапазону |
| `getServiceMap()` | Производная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспекция только для чтения |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, смена ролей |
| анонимный   | любой, у кого есть доступ к сокету | `ping` и публичные конечные точки входа/сеансов |

Методы одного и того же сервиса могут различаться по требуемым ролям:
- `OmnitronAuth.signIn` является анонимным; `OmnitronAuth.getActiveSessions` требует любой аутентифицированной вызывающей стороны (`@Public({ auth: true })`) и работает с собственной учётной записью вызывающей стороны — без ограничения правами администратора.
- `OmnitronProject.listProjects` доступен для роли viewer; `OmnitronProject.startStack` требует роли operator; `OmnitronProject.deleteStack` требует роли admin.

## Запросы к сервису из вашего кода {#querying-a-service-from-your-code}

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

Тот же код работает и с удалённым демоном при замене URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` также экспортирует общие вспомогательные функции плоскости управления, включая `isLostRpcAcknowledgement` (различает неоднозначную потерю на транспортном уровне и подтверждённый отказ RPC), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` и `projectStarterOptions`.

### Объявления bootstrap только для обработки запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт bootstrap должен принимать запросы со смещением портов, откладывая фоновые задачи с побочными эффектами до явной верификации, экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция отфильтровывает только фоновые модули без прослушиваемых портов или открытой топологии, применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы читатели метаданных и обычные владельцы процессов не могли случайно запустить отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов изменяющих методов по публичной TCP-плоскости без RBAC.** Методы уровня оператора изменяют состояние приложения — открывайте к ним доступ только за надлежащей аутентификацией.
- **Длительные вызовы через RPC.** Некоторые методы (развёртывание, восстановление из резервной копии) могут выполняться несколько минут — предпочитайте паттерны «запустил и забыл» (запуск операции и последующий опрос статуса) длительному удержанию RPC-вызова.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своей исходящей очереди (outbox). Отслеживайте доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм взаимодействия между демонами. Его формат может меняться между релизами без уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и `deployments`. Операторы могут использовать `previewTests` для просмотра выборки тестов на запрошенной ревизии проекта перед запуском сборки. Выполнение сборок и состояние артефактов отделены от истории развёртываний. Описание рабочего процесса см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам. Проверяйте доступность аудита, прежде чем трактовать пустой результат как доказательство отсутствия операций. Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления и какими были их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробнее о транзакциях, аудите и отзыве доступа см. в разделе [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении, проверке хостов и ограниченном двоичном вводе-выводе см. в разделе [Рабочая область SSH](./terminal.md). Оба сервиса регистрируются на master-узле; они не являются API управления пользователями приложений.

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


## Сервисы файловой рабочей области {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ролевой шлюз |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активный пользовательский сеанс / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированный сервисный идентификатор mesh-сети |

`OmnitronFiles` — это API администратора, доступный только на master-узле: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; изменения и чтение содержимого требуют указания цели аудита.

`OmnitronFileNode.invoke` работает на каждом узле и принимает типизированный файловый протокол версии v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ на уровне ОС, изолированную промежуточную подготовку (private staging) и устойчивые квитанции записи. Он не является RPC-прокси для браузера или приложений. См. [Файловая рабочая область](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на принимающей стороне в `OmnitronProject` принимают только аутентифицированные машинные учётные данные. Методы `stopStack` и `resumeInstalledStack` координируют их от имени оператора. Узлы проверяют владение и допуск перед применением изменений. Их устойчивые квитанции доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует проверенные аддитивные миграции PostgreSQL с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), делегируя блокировку пишущих процессов (writer fencing) и устойчивое сохранение результатов независимому локальному сервису принимающей стороны на Unix-сокете `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` из `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` дополнительно предоставляет метод `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с `OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении личных входящих уведомлений по Netron (`daemon.inbox_changed`). Операции изменения контейнеров в `OmnitronInfra` принимают `ManagedContainerTarget` (`expectedContainerId`), чтобы устаревшее действие не могло быть применено к пересозданному контейнеру. См. [Проверенные аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель авторизации
- [Архитектура](./architecture.md) — где размещаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из приведённых здесь методов
- [Console](./console.md) — веб-приложение использует те же сервисы
