---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном — имена, методы, роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификаторы сервисов и количество публичных методов для [проиндексированного исходного кода](../reference/api-index.mdx). То, какие вызовы может выполнять клиент, зависит от ролей, транспортных ограничений и включённых модулей. Локальный администратор и зарегистрированный пир используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Перепроверьте эту страницу из корня репозитория веб-сайта, заменив путь
в примере на путь к вашей отдельно полученной копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки состояния Titan, а затем сравнивает их с таблицей. См.
[инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | ID сервиса (Netron) | Методы | Ограничение по ролям (типичное) |
| ---- | ------------------- | ------- | ------------------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение плоскости управления (статус); локальный Unix-администратор (адрес управления и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие разрешения) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (чтение + собственные отметки о прочтении) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанное (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Чтение для viewer и изменение инвентаря для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Операторы просматривают графы и отправляют предложения комнат. Администраторы управляют активациями, доставками и отметками о прочтении. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет подтверждение принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентификация сервиса и допуск передачи для проверки и подтверждения пира. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Инвентарь для viewer, управление контейнерами для operator, ограниченные действия на хосте и шлюзе |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов логов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Инвентарь для viewer, операции с бандлами для operator, восстановление, учения и системные переходы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированную идентификацию, подпись или специфическое для церемонии доказательство. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активная пользовательская сессия / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Чтение и проверка для viewer, запуск/остановка для operator, администратор управляет регистрациями, локальной перезагрузкой шлюза, проверенными аддитивными миграциями PostgreSQL и протоколом получателя машинных учётных данных |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, логи, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия оператора в комнате, инструменты уровня хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение плоскости управления, ограниченное восстановление и только машинные операции учений |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Статистика ретрансляции с аутентификацией |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется на контроллерах, воркерах и автономных демонах:

| Файл | ID сервиса (Netron) | Методы | Ограничение по ролям |
| ---- | ------------------- | ------- | -------------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | чтение с аутентификацией и добровольная передача лидерства (step-down) администратором |

Плюс основной супервизор:

| Файл | ID сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | -------------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанное — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой фасад метрик, защищённый ролями, и импортирует сервис проверки состояния Titan:

| Файл | ID сервиса | Методы | Ограничение по ролям |
| ---- | ---------- | ------- | -------------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer и плоскости управления (включая `getStorageStatus`); `flush` для operator и плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступ на чтение к плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Он сообщает о выявленном открытом интерфейсе как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют форму PascalCase вида `Omnitron<Subsystem>` без
суффикса версии. `Health@1.0.0` — исключение, и его не планируется
переименовывать: этот идентификатор представляет собой собственную версионированную форму Netron, объявленную в
`@omnitron-dev/titan-health` для каждого приложения, которое импортирует данный
модуль, поэтому он не подлежит изменению со стороны omnitron. Запрашивайте его с указанием
суффикса.

## Что содержит `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в лог имеющиеся у него идентификаторы.
Этот список является **надмножеством** данной страницы: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не доказывает, что это сервис демона, а его отсутствие
на этой странице не означает пробел в документации.

Запрашивайте сервисы через стандартный механизм интерфейсов Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI и веб-приложение делают под капотом именно это. Типизированные клиентские
интерфейсы публикуются из подпути `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); остальные сервисы можно запрашивать
без типизации через `queryInterface(serviceId)`.

## Сводка по каждому сервису {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в `src/services/<name>.rpc-service.ts`
и в импортируемых там типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений для заданных оператором порогов (значение
метрики превышает предел, приложение упало N раз и т. д.).

| Метод | Действие |
| ----- | -------- |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, expectedRevision?, ...})` | Обновить правило (необязательный параметр `expectedRevision` защищает от одновременных правок) |
| `deleteRule({id, expectedRevision?})` | Удалить правило (`AlertRuleTarget` с необязательным `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | События срабатывания оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts({limit?, inboxFor?})` | Сработавшие в данный момент, неразрешённые оповещения (передайте `inboxFor` для проекции состояния прочтения по пользователю) |
| `markNotificationsRead({inboxFor, ids})` | Сохранить отметки о прочтении во входящих оповещениях пользователя (`viewer`+) |
| `getSummary()` | Агрегированные счётчики (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сессиями, выпуск JWT.

| Метод | Действие |
| ----- | -------- |
| `signIn(credentials)` | Начать сессию; возвращает JWT + идентификатор сессии |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сессии |
| `refreshSession({sessionId})` | Продлить срок действия сессии |
| `signOut({sessionId})` | Завершить сессию |
| `getActiveSessions()` | Вывести список собственных активных сессий вызывающего |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

`signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` имеют атрибут `allowAnonymous` (идентификатор сессии или токен сам является
учётными данными). `getActiveSessions` и `changePassword` имеют
`@Public({ auth: true })` — доступны любому аутентифицированному вызывающему и работают с его
собственной учётной записью (не ограничены ролью admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование по расписанию.

| Метод | Действие |
| ----- | -------- |
| `createBackup({database, compress?, operationId?})` | Разовое резервное копирование одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Сделать снимок `storage-objects` (явный бакет) или `tor-keys` одного стека |
| `createAllBackups(...)` | Сделать резервную копию каждой зарегистрированной базы данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Вывести список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить регулярное резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие подтверждения операции резервного копирования и восстановления, включая проверенные резервные копии с неизвестным исходом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точно проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не повторяет эффект |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование с сохранением неизвестного исхода и ограничения на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роль
`viewer`; любое изменение требует роль `admin`.

Идентификатор операции определяет одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Прочитайте последнюю квитанцию
перед отменой или сверкой: изменённая ревизия отклоняется. Отмена
может вернуть `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые в ходе восстановления. Сверка изучает
зафиксированный ресурс выполнения; она не может вывести факт успеха из отсутствующего процесса или
повторно выполнить неподтверждённую операцию. Проверка администратором фиксирует аутентифицированного субъекта
и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. См.
[проверку неизвестных резервных копий](./cli.md#backup-unknown-review) для ознакомления с допуском в онлайн/офлайн-режимах
и требованием совместимой среды выполнения.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Совместимый доступ к устаревшим записям операций на уровне отдельных приложений.

| Метод | Эффект |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релиза / стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением наличия артефактов |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как подтверждение выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей, управляемых Omnitron, через Docker и SSH.

| Метод | Эффект |
| ------ | ------ |
| `discoverContainers()` | Сканирование локального Docker |
| `discoverNodes({hosts})` | Сканирование указанных хостов по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь для
получения обновлений интерфейса в реальном времени.

| Метод | Эффект |
| ------ | ------ |
| `subscribe({channels, ...})` | Зарегистрировать подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удалить подписку, принадлежащую текущему подключению |
| `getStats()` | Количество подписчиков |

Все три метода доступны наблюдателям. Публикация событий осуществляется внутри демона.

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

Межузловые операции с парком машин: регистрация узлов, вывод из эксплуатации (drain), назначение ролей.

| Метод | Эффект |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Просмотр сведений об одном узле |
| `getSummary()` | Сводка состояния и количественные показатели |
| `registerNode(registration)` | Добавить узел в парк |
| `removeNode({nodeId})` | Удалить узел |
| `setRole({nodeId, role})` | Повысить / понизить роль узла |
| `drainNode({nodeId})` | Вывести рабочие нагрузки с узла |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
мутации (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
роль `operator`. Планировщик фиксирует локальную активность (liveness) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — выполняет HTTP / TCP / DB-проверки по запросу.

| Метод | Эффект |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверить одно приложение |
| `checkApps()` | Проверить все приложения |
| `checkInfrastructure()` | Проверить Postgres / Redis и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентаризация развёрнутой инфраструктуры, управление контейнерами и хостовым ingress.

| Метод | Эффект |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, окружение, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Вычисленные хост / порт / учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Получить последние строки журналов одного контейнера |
| `startContainer({container})` | Запустить управляемый контейнер |
| `stopContainer({container})` | Остановить управляемый контейнер |
| `removeContainer({container})` | Удалить управляемый контейнер |
| `reviewStack` | Проверить существующую инфраструктуру стека для сохранения без её согласования (reconcile) |
| `provisionStack` / `inspectHostServices` | Согласовать или проинспектировать инфраструктуру на выполняющем хосте |
| `observeHostStartup` | Опросить выбранные юниты хоста без чтения командных строк, журналов и учётных данных |
| `selectGatewayModule` | Проверить и выбрать проверенный Lua-модуль на сохранённом шлюзе в рамках остановки получателя |
| `configureHostIngress` / `getHostIngress` | Настроить владение ingress или прочитать настроенное / наблюдаемое состояние |
| `checkHostIngress` / `validateHostIngress` | Проверить предлагаемое изменение и провалидировать входные данные публикации |
| `applyHostIngress` / `removeHostIngress` | Опубликовать или удалить ingress владельца с проверками поколения |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановить владельца или откатить перехват управления с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановить прерванную публикацию ingress |

Наблюдатели могут читать инвентаризацию и журналы. Запуск, остановка и удаление контейнеров
требуют прав оператора или администратора. Получение сведений о подключении, развёртывание инфраструктуры,
инспекция хоста и выбор шлюза допускают операторов, администраторов и аутентифицированные
машины. Настройка ingress, откат перехвата и восстановление требуют `admin`
или `service_role`. Сервисные учётные данные предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Эффект |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удалить под |
| `getPodLogs({name, namespace?, tail?})` | Получить последние строки журналов |
| `listDeployments({namespace?})` | Список деплойментов |
| `scaleDeployment({name, replicas, namespace?})` | Масштабировать |
| `restartDeployment({name, namespace?})` | Постепенный перезапуск (rolling restart) |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнить команду в поде |

Управляется через `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковая выдача журналов.

| Метод | Эффект |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация журналов |
| `getLogStats()` | Статистика размера и ротации журналов по приложениям |
| `getIngestionStats()` | Итоговые показатели принятых / отброшенных записей и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей, от старых к новым (по умолчанию 100) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
параметр полнотекстового поиска называется `search`, а не `grep`, и `streamLogs` работает
по принципу опроса — он возвращает страницу записей вплоть до текущего момента и не
удерживает открытую подписку.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, просмотра истории её состояния или управления её программным обеспечением. Порядок операций описан в разделе [Доставка и восстановление на Linux](./cluster.md#linux-system-delivery).

| Категория методов | Методы |
| --------------- | ------- |
| Инвентаризация | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Проверки | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| История | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Прочее | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Удалённый демон | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh и телеметрия | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Восстановление истории (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Операции с бандлами | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Учение по доставке оповещений](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Восстановление пассивной стадии | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Системная доставка и активация | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Выкат управляемого бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизм шкалы доступности (uptime-bar), который веб-приложение использует для отрисовки
зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell-скриптов, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый отказоустойчивый (durable) контракт выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Мутации должны фиксировать намерение аудита до вступления в силу.

| Метод | Эффект |
| ------ | ------ |
| `createPipeline(definition)` | Определить конвейер (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Условно заменить проверенное определение, сохранив его ID и историю запусков |
| `getPipeline({id})` | Прочитать один конвейер, его ревизию и возможность условного обновления |
| `listPipelines()` | Получить список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Вернуть определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при допуске (admission). |
| `deletePipeline({id})` | Удалить конвейер |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранить стабильный запрос без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Захватить проверенный запрос ровно один раз или восстановить существующую квитанцию (receipt) |
| `resumeRun({runId, expectedDigest, params?})` | Продолжить выполнение с проверенной контрольной точки, сохраняя завершённую работу и блокируя неопределённые эффекты |
| `reconcileRun({runId})` | Проверить удалённые квитанции запуска без отправки новых задач, сохраняя сходимость цели или статус неизвестного результата |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовить и запустить через тот же контракт стабильного run-ID |
| `cancelRun({runId})` | Запросить отмену и дождаться завершения контролируемого выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным по объёму выводом по шагам и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключают вывод шагов и параметры |

Ограничения выполнения, проверка ревизий, отмена и восстановление после сбоев описаны в разделе [Автоматизация Xec](./automation.md). Шаг с `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор порождающего артефакта и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. Подробнее см. [шаги с закреплённым релизом](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агентов.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администраторам: он собирает декларации начальной загрузки в ограниченных дочерних процессах и сохраняет последний успешный снимок. Метод возвращает `refreshed` и список `failures` по каждому приложению, сохраняя предыдущие метаданные при сбое. Методы `getTopology` и `getTopologyWorkspace`, доступные наблюдателю, сообщают источник деклараций, время сбора и предупреждения о покрытии без импорта кода начальной загрузки. См. [покрытие деклараций](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явная операция для наблюдателя. Она сравнивает сохранённые хеши архивов и размеры в байтах с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её аналог на узле, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, принимает канонические ключи инвентаря владельца и допускает пользователей с правами чтения и аутентифицированные сервисные идентификаторы кластера. Обе операции работают только на чтение, ограничены по ресурсам и отсутствуют в опросе статуса. См. [свидетельства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операция для наблюдателя. Она возвращает проверки предварительных условий с временными метками, планируемые изменения и явное указание непроверенного покрытия без выделения ресурсов или импорта кода начальной загрузки приложений. Импортированные имена конфигураций разрешаются в ту же область выполнения, что и при запуске; отчёт сохраняет публичные имена проекта и стека. Параллельные читатели используют единую выполняющуюся в данный момент проверку. См. [готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, управление владением инфраструктурой и квитанции жизненного цикла для каждого узла.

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
| Подготовка релизов | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
доступен только администраторам. Без параметра `review` он формирует предварительный просмотр локальной перезагрузки шлюза в рабочем дереве для одного изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git относительно смонтированной копии репозитория и сохранённого контейнера (`operation: 'reload'` или `'adopt'`). Передача возвращённого 64-символьного дайджеста SHA-256 `review` применяет именно этот переход и записывает событие аудита `project.infrastructure.reload-gateway` без сохранения локальных путей, содержимого файлов или наблюдений воркера.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только администраторам)
координируют проверенное восстановление после отклонённой прямой загрузки на шлюз.
`reviewGatewayPreparation` под защитой аренды хоста проверяет оба дерева установленных
приложений, прямой селектор, обслуживающее поколение и свидетельство отказа, возвращая
`{ gatewayReview }`. Передача `gatewayReview` в `retryPublishedApplications`
выполняет одну повторную попытку только для статики без переустановки приложений,
изменения селектора или перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение, сохраняя
имя проекта, историю регистрации, настройки включённых стеков и пространство имён
рабочей области. Базовое имя каталога не является запросом на переименование.
Остановите запущенные или запускающиеся стеки перед переносом проекта в другой каталог
релиза. Конфигурация перезагружается по новому пути при следующем запуске. При отклонённом
пути регистрация остаётся без изменений. Используйте для обновлений неизменяемый каталог
релиза; в противном случае изменяемая символическая ссылка `current` может привести к
расхождению между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют
`viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`; CRUD-операции над проектами
(`addProject`, `updateProject`, `removeProject`) и стеками
(`createStack`, `deleteStack`) — `admin`. Целевые мутации (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) также требуют `admin`. Они сохраняют целевое намерение,
а не исполняемую конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и
`stopStack({ project, stack, review?, keepInfrastructure? })` используют один и тот же
строгий логический режим. Если параметр опущен или равен `false`, контейнеры стека
удаляются после остановки приложений; значение `true` сохраняет их вместе с правами
владения. Строки, числа и `null` недопустимы. Этот режим входит в дайджест проверки,
план узла и подписанное разрешение кластера; его переключение аннулирует проверку.
Подтверждённая квитанция о сохранении фиксирует `keepInfrastructure: true`, `keptContainers`
и пустой список `removedContainers`. Публичное поле `stopOperation.keepInfrastructure`
переносит выбранный режим через перезагрузки страницы и бэкенда. Сохранение инфраструктуры
сберегает выбор релиза, но отключает автоматический запуск приложений — точно так же, как
полная остановка. Оно не добавляет отдельный путь выполнения только для администраторов
и не даёт наблюдателю прав на изменение состояния.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операции над зашифрованными секретами.

| Метод | Эффект |
| ----- | ------ |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Список ключей (значения скрыты) |

Всегда требует роль `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (сервис-сервис, используется в
режиме кластера).

| Метод | Эффект |
| ----- | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Забрать ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь помеченный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера для исходного тикета. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, которые вызывающая сторона надёжно приняла |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; администратор или сервисный идентификатор |
| `acknowledgeReconciliation({proofs})` | Сверить сохранённые свидетельства с привязанными к полезной нагрузке доказательствами базы данных (только сервисный идентификатор) |

`drainBuffer` и `readUnverifiedMetrics` принимают администраторов и аутентифицированные машины. Только `service_role` может подтвердить выгруженный пакет или сверить исторические свидетельства. Администраторы проверяют и восстанавливают записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется проверка. Передайте `restore: true` для восстановления. Контроллер привязывает каждый пакет к своему аутентифицированному соединению узла. Все роли чтения Console и аутентифицированная машина могут вызывать `getSyncStatus`.

Репликация в продакшене использует аутентифицированное mesh-соединение мастера для получения
пакетов `drainBuffer` с каждого подчинённого узла. Мастер сохраняет пакет до вызова
`ackDrained`; ожидающие записи остаются доступными для повторной попытки до подтверждения.
Отклонённые записи остаются в ожидании. Окончательно отброшенные записи записываются в
журнал как ошибки и подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее
подтверждение, доступность узла и журналы mesh-сети.
Недоступное показание означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентаризация хоста.

| Метод | Эффект |
| ----- | ------ |
| `getSnapshot({ fresh? }?)` | ЦП хоста, память, точки монтирования, внешние интерфейсы, контейнеры и работающий демон. Актуальное чтение ожидает завершения одного общего сбора данных, если кэшированный снимок устарел. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` возвращает статистику ретрансляции авторизованным читателям и машинным узлам на мастере. Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик. Контроллер подтверждает зафиксированные данные. См. [свидетельства репликации](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии. Зарегистрированный контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Эффект |
| ----- | ------ |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, актуальность аренды, наблюдаемый лидер и число узлов |
| `stepDown()` | Локально понизить статус и освободить эпоху этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую актуальную аренду |

Все операции чтения требуют роль viewer/operator/admin или сервисный идентификатор плоскости управления.
Понижение статуса требует прав администратора. Прежние
анонимные методы голосования и пульса (heartbeat) удалены. Наблюдение аренды
не является барьером изоляции (fencing) для удалённых эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запрос распределённых трассировок.

| Метод | Эффект |
| ----- | ------ |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить несколько |
| `getTrace({traceId})` | Одна трассировка |
| `queryTraces(filter)` | Фильтрация по сервису / длительности / статусу / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Краткий обзор ролей авторизации {#auth-role-recap}

| Роль        | Участники                          | Типичные возможности |
| ----------- | ---------------------------------- | -------------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Инспекция только на чтение |
| `operator`  | `operator`, `admin`                | Жизненный цикл и масштабирование |
| `admin`     | только `admin`                     | Произвольное выполнение, автоматизация, SSH, завершение работы, секреты, изменение ролей |
| анонимный   | любой с доступом к сокету          | `ping` и публичные конечные точки входа и сеансов |

Методы одного и того же сервиса могут различаться по требуемым ролям:
- `OmnitronAuth.signIn` является анонимным;
  `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего
  (`@Public({ auth: true })`), работая с собственной идентичностью вызывающего
  — без ограничения ролью администратора.
- `OmnitronProject.listProjects` доступен наблюдателю;
  `OmnitronProject.startStack` — оператору; `OmnitronProject.deleteStack`
  — администратору.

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

Тот же код работает и с удалённым демоном, если заменить URL (`tcp://server:9700`).

### Декларации начальной загрузки только для запросов — `defineRequestOnly` {#define-request-only}

Когда запечатанный артефакт начальной загрузки должен принимать запросы со смещением
порта и откладывать фоновые задачи с побочными эффектами до явной проверки,
экспортируйте его определение с помощью `defineRequestOnly(input, spec)` из
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Эта функция
отфильтровывает исключительно фоновые модули без портов прослушивания или открытой
топологии, применяет `spec.portOffset` и запечатывает хуки жизненного цикла, чтобы
читатели метаданных и обычные владельцы процессов не могли случайно запустить
отложенные воркеры.

## Антипаттерны {#anti-patterns}

- **Вызов мутирующих методов через публичную плоскость TCP без RBAC.** Методы
  уровня оператора изменяют состояние приложения — открывайте к ним доступ только
  с надлежащей аутентификацией.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из
  резервной копии) могут выполняться несколько минут — отдавайте предпочтение
  паттерну «запустил и забыл» (запуск выполнения и последующий опрос статуса), а
  не долгому удержанию RPC-соединения.
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры
  сохраняют записи репликации в своём исходящем буфере (outbox). Отслеживайте
  доставку через зарегистрированный узел и его квитанции сохранения.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм
  взаимодействия между демонами. Его структура может меняться от релиза к релизу
  без предварительного уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests`, чтобы просмотреть выборку
тестов для запрашиваемой ревизии проекта перед запуском сборки. Выполнение сборки и
состояние артефактов отделены от истории развёртываний. Подробное описание рабочего
процесса см. в разделе [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только
администраторам. Проверяйте доступность аудита перед тем, как интерпретировать пустой
результат как доказательство отсутствия операций. Журнал аудита фиксирует, кто
запрашивал изменения плоскости управления и к каким результатам они привели.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Сведения о транзакциях, аудите и отзыве доступа см. в разделе [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении сессиями, проверке хостов и ограниченном двоичном вводе-выводе см. в разделе [Рабочее пространство SSH](./terminal.md). Оба сервиса регистрируются на главном узле (master) и не являются API для управления пользователями приложений.


## Сервисы файлового рабочего пространства {#file-workspace-services}

| Файл | Идентификатор сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активная сессия человека / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — это административный API, доступный только на главном узле: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия человека; для операций изменения и чтения содержимого требуется намерение аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол версии v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ на уровне ОС, приватную подготовку (staging) и надёжные квитанции записи. Он не является RPC-прокси для браузера или приложений. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на принимающей стороне в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют владение и допуск перед применением изменений. Их надёжные
квитанции доступны контроллеру после разрыва транспортного соединения.

`OmnitronProject` также координирует проверяемые аддитивные миграции PostgreSQL
с помощью шести методов (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), делегируя блокировку
записывающих процессов (writer fencing) и надёжное сохранение результатов
независимому локальному сервису Unix-сокета `OmnitronPreservedDataOwner` на
принимающей стороне (`serveMigrationDataOwner` из
`@omnitron-dev/omnitron/recovery-review`). Дополнительно `OmnitronFlows`
предоставляет `markNotificationsRead` (и `inboxFor` в `notifications`) наряду с
`OmnitronAlerts.markNotificationsRead` для синхронизации квитанций о прочтении
приватных входящих уведомлений через Netron (`daemon.inbox_changed`). Операции
изменения контейнеров в `OmnitronInfra` принимают `ManagedContainerTarget`
(`expectedContainerId`), чтобы устаревшее действие не могло быть применено к
пересозданному контейнеру. См.
[Проверяемые аддитивные миграции PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Смотрите также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель аутентификации
- [Архитектура](./architecture.md) — где размещаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из описанных здесь методов
- [Console](./console.md) — веб-приложение использует те же сервисы
