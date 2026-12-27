---
sidebar_position: 6
id: "ru/omnitron/services-reference"
slug: "/ru/docs/omnitron/services-reference"
title: "Справочник сервисов"
description: "Все RPC-сервисы, предоставляемые демоном — имена, методы и роли."
locale: "ru"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Справочник сервисов {#services-reference}

Ниже приведены идентификаторы сервисов и количество публичных методов для [проиндексированного исходного кода](../reference/api-index.mdx). Набор вызовов, доступных клиенту, определяется ролями, транспортными ограничениями и включёнными модулями. Локальный администратор и зарегистрированный узел используют разные сервисы для проверки передачи потока. [Аутентификация демона](./daemon.md#auth-flow)

Вы можете повторно проверить эту страницу из корня репозитория веб-сайта, заменив путь из примера
на путь к отдельно полученной копии исходного кода Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Проверка считывает каждый класс сервиса и его собственные методы `@Public` из демона и импортированного сервиса проверки работоспособности Titan, а затем сравнивает их с таблицей. Подробнее см. [инструкции по получению исходного кода](../community/contributing.md#work-on-the-documentation).

## Краткий указатель {#quick-index}

| Файл | Идентификатор сервиса (Netron) | Методы | Ролевое ограничение (типичное) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | чтение на уровне плоскости управления (статус); локальный Unix-администратор (управляющий адрес и публикация Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (действующие права) + admin (учётные записи) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + активный интерактивный сеанс человека / доверенный локальный CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (чтение) + operator (изменение) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | смешанный (5 allowAnonymous; 2 с аутентификацией) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (чтение) + admin (изменение) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (история) + operator (развёртывание/откат) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (подписка, отписка, статистика) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Чтение для viewer и изменение инвентаря для operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Операторы выполняют предпросмотр графов и отправляют предложения в комнату. Администраторы управляют активациями и доставками. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Администратор подготавливает, приглашает, отзывает, доставляет и проверяет квитанцию принимающего контроллера. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Зарегистрированная идентификация сервиса и допуск передачи для проверки (probe) и квитанции узла. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Инвентарь для viewer, управление контейнерами для operator, ограниченные действия с хостом и шлюзом |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer для запросов журналов и статистики, `service_role` для `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Инвентарь для viewer, операции с бандлами для operator, восстановление, учения и переходы системы для admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Каждая операция проверяет зарегистрированную идентификацию, подпись или специфическое для церемонии подтверждение. [Восстановление владельца](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + активный интерактивный сеанс человека / доверенный локальный CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Чтение и ревью для viewer, запуск/остановка для operator, управление регистрациями, локальными перезагрузками шлюза и протоколом получателя машинных учётных данных для администратора |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Инвентарь для viewer, предпросмотр тестов, журналы, сборка и аттестация для operator, очистка и переопределения для admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Администратор экземпляра через приватный локальный Unix-сокет. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Действия в комнате для operator, инструменты с областью действия хода и локально подключённые адаптеры. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Чтение на уровне плоскости управления, ограниченное восстановление и операции учений только для машин |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Аутентифицированная статистика ретрансляции |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (чтение); operator/admin (приём данных) |

Участие в кластере предоставляется контроллерами, воркерами и автономными демонами:

| Файл | Идентификатор сервиса (Netron) | Методы | Ролевое ограничение |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | аутентифицированное чтение и передача полномочий администратором |

А также основной супервизор:

| Файл | Идентификатор сервиса | Методы | Ролевое ограничение |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | смешанное — см. [Демон](./daemon.md#rpc-surface--omnitrondaemon-service) |

Демон предоставляет свой защищённый ролями фасад метрик и импортирует сервис проверки работоспособности Titan:

| Файл | Идентификатор сервиса | Методы | Ролевое ограничение |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Чтение для viewer/плоскости управления (включая `getStorageStatus`); `flush` для operator/плоскости управления; `cleanup` и `evictApp` для admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | публичные `live` и `ready`, 5 подробных методов требуют доступ на чтение плоскости управления |

`OmnitronMetrics` требует авторизации для каждого метода. Используйте `omnitron doctor`, чтобы проверить, какие диагностические методы конкретный демон открывает для неаутентифицированного подключения. Обнаруженная доступность отображается в отчёте как `auth.anonymous-surface`.

## Соглашение об именовании {#naming-convention}

Большинство идентификаторов сервисов используют формат `Omnitron<Subsystem>` в стиле PascalCase
без суффикса версии. `Health@1.0.0` является исключением и не будет
переименован: это собственный версионированный формат идентификатора Netron, объявленный
пакетом `@omnitron-dev/titan-health` для каждого приложения, импортирующего этот
модуль, поэтому Omnitron не вправе его менять. При обращении к нему обязательно
указывайте суффикс.

## Что содержит список `availableServices` {#what-availableservices-lists}

Когда вызов `query_interface` завершается ошибкой, демон записывает в журнал имеющиеся у него идентификаторы.
Этот список является **надмножеством** перечня на данной странице: управляемые приложения регистрируют
собственные сервисы в том же реестре Netron. Приложение может
зарегистрировать `TransformWorker` наряду с собственными сервисами демона.
Наличие имени в этом списке не означает, что это сервис демона, а его отсутствие
на этой странице не указывает на пробел в документации.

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
`IOmnitronLogsService`, `IInfraService`); к остальным сервисам можно обращаться
без типизации через `queryInterface(serviceId)`.

## Сводка по каждому сервису {#per-service-summary}

В каждом подразделе перечислены методы, которые вы можете вызывать напрямую. Полные
типы параметров и возвращаемых значений смотрите в файлах `src/services/<name>.rpc-service.ts`
и импортируемых ими типах из `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Правила оповещений и доставка уведомлений при достижении заданных оператором порогов (превышение значения метрики, аварийное завершение приложения N раз и т. д.).

| Метод | Действие |
| ------ | ------ |
| `getRules()` | Все правила оповещений |
| `createRule(...)` | Создать новое правило |
| `updateRule({id, updates})` | Изменить правило |
| `deleteRule({id})` | Удалить правило |
| `getEvents({ruleId?, status?, limit?})` | Сработавшие события оповещений |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Отметить как подтверждённое |
| `getActiveAlerts()` | Активные в данный момент, неразрешённые оповещения |
| `getSummary()` | Сводная статистика (открытые / подтверждённые / разрешённые) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Аутентификация пользователей, управление сеансами, выпуск JWT.

| Метод | Действие |
| ------ | ------ |
| `signIn(credentials)` | Начать сеанс; возвращает JWT и идентификатор сеанса |
| `validateToken({token})` | Проверить JWT; возвращает утверждения (claims) |
| `validateSession({sessionId})` | Проверить идентификатор сеанса |
| `refreshSession({sessionId})` | Продлить срок действия сеанса |
| `signOut({sessionId})` | Завершить сеанс |
| `getActiveSessions()` | Вывести список собственных активных сеансов вызывающей стороны |
| `changePassword({oldPassword, newPassword})` | Самостоятельная смена пароля |

Методы `signIn`, `validateToken`, `validateSession`, `refreshSession` и
`signOut` помечены как `allowAnonymous` (учётными данными служит идентификатор сеанса или
токен). Методы `getActiveSessions` и `changePassword` используют
`@Public({ auth: true })` — доступны любой аутентифицированной вызывающей стороне для работы с
собственной учётной записью (не ограничены ролью admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Резервное копирование баз данных, восстановление, планирование по расписанию.

| Метод | Действие |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Разовая резервная копия одной базы данных |
| `createArtifactBackup({project, stack, kind, bucket?})` | Сохранить снимок `storage-objects` (с явным указанием бакета) или `tor-keys` одного стека |
| `createAllBackups(...)` | Создать резервные копии всех зарегистрированных баз данных |
| `createFullBackup(...)` | Полная резервная копия, включая состояние вне баз данных |
| `listBackups({database?})` | Список доступных резервных копий |
| `restoreBackup({backupId, operationId?})` | Восстановить из резервной копии |
| `deleteBackup({backupId})` | Удалить файл резервной копии |
| `setSchedule({database, cron})` | Настроить периодическое резервное копирование |
| `getSchedule({database})` | Прочитать текущее расписание |
| `listSchedules()` | Все настроенные расписания |
| `getBackupStatus()` | Действующий бюджет передачи баз данных, результаты расписаний, следующие запуски и покрытие стеков |
| `removeSchedule({database})` | Удалить расписание |
| `listOperations()` | Ожидающие квитанции операций резервного копирования и восстановления, включая проверенные резервные копии с неизвестным исходом |
| `getOperation({id})` | Прочитать сохранённую квитанцию операции или `null`, если она отсутствует |
| `cancelOperation({id, revision})` | Запросить отмену точно указанной проверенной ревизии операции |
| `reconcileOperation({id, revision})` | Проверить сохранённые свидетельства выполнения после потери владения бэкендом; никогда не воспроизводит эффект повторно |
| `acknowledgeUnknownBackup({id, revision, reason})` | Зафиксировать решение администратора разрешить новое резервное копирование при сохранении неизвестного исхода и ограничения на восстановление; доступно с версии 0.4.13 |

Управляется командами `omnitron backup`. Операции чтения (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) требуют роль
`viewer`; любое изменение требует роль `admin`.

Идентификатор операции обозначает одну попытку;
его повторное использование не запускает резервное копирование или восстановление заново. Перед отменой
или сверкой прочитайте актуальную квитанцию: при изменившейся ревизии запрос отклоняется. Отмена
может вернуть статус `cancelling` или `unknown`, пока завершение не подтверждено, и не
отменяет записи в базу данных, уже применённые восстановлением. Сверка проверяет
зафиксированный ресурс выполнения; она не может сделать вывод об успешности по отсутствующему процессу или
повторно воспроизвести неподтверждённую операцию. Административная проверка фиксирует аутентифицированного исполнителя
и точную ревизию; она не сертифицирует архив и не останавливает исполнитель. Подробнее о допуске
в режимах онлайн/офлайн и требовании совместимой среды выполнения см. в разделе [проверка резервных копий с неизвестным исходом](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Доступ для совместимости к устаревшим записям операций по отдельным приложениям.

| Метод | Действие |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Отклоняет запрос: используйте рабочий процесс развёртывания релиза / стека |
| `rollback({app, deployedBy?})` | Отклоняет запрос до каких-либо изменений; выберите предыдущий релиз через рабочий процесс стека |
| `getHistory({app?, limit?})` | Сохранённые устаревшие записи операций; метки не являются подтверждением артефакта |
| `listDeployableApps()` | Пустой список: исполнитель артефактов для отдельных приложений не установлен |

Исторические метки стратегий сохраняются как зафиксированные запросы, а не как свидетельство выполненного выката.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Обнаружение целей, управляемых Omnitron, в Docker и по SSH.

| Метод | Действие |
| ------ | ------ |
| `discoverContainers()` | Сканирование локального Docker |
| `discoverNodes({hosts})` | Сканирование указанных хостов по SSH |
| `scanAll()` | Комбинированное сканирование |

Используется командой `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Межпроцессная шина событий поверх Netron. Веб-приложение подписывается здесь для
получения обновлений интерфейса в реальном времени.

| Метод | Действие |
| ------ | ------ |
| `subscribe({channels, ...})` | Регистрирует подписчика; возвращает `subscriberId` |
| `unsubscribe()` | Удаляет подписку, принадлежащую вызывающему соединению |
| `getStats()` | Количество подписчиков |

Все три метода доступны наблюдателям (`viewer`). Публикация является внутренней функцией демона.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Межузловые операции с флотом: регистрация узлов, вывод из эксплуатации (`drain`), назначение ролей.

| Метод | Действие |
| ------ | ------ |
| `listNodes()` | Все зарегистрированные узлы |
| `getNode({nodeId})` | Инспекция одного узла |
| `getSummary()` | Сводное состояние / количество узлов |
| `registerNode(registration)` | Добавление узла во флот |
| `removeNode({nodeId})` | Удаление |
| `setRole({nodeId, role})` | Повышение / понижение роли узла |
| `drainNode({nodeId})` | Вывод рабочих нагрузок с узла |

Операции чтения (`listNodes`, `getNode`, `getSummary`) требуют роль `viewer`;
операции изменения (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
роль `operator`. Планировщик фиксирует локальную готовность (`liveness`) относительно собственной регистрации.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Активные проверки работоспособности — запускает проверки HTTP / TCP / БД по требованию.

| Метод | Действие |
| ------ | ------ |
| `checkApp({appName, port?})` | Проверка одного приложения |
| `checkApps()` | Проверка каждого приложения |
| `checkInfrastructure()` | Проверка Postgres / Redis и т. д. |
| `checkAll()` | Полный отчёт о состоянии платформы |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Инвентарь развёрнутой инфраструктуры, управление контейнерами и входящий трафик (`ingress`), принадлежащий хосту.

| Метод | Действие |
| ------ | ------ |
| `getState()` | Полное состояние инфраструктуры (контейнеры, окружение, сети) |
| `listContainers()` | Все управляемые контейнеры |
| `getConnectionInfo({service})` | Разрешённые хост / порт / учётные данные для логического сервиса |
| `getContainerLogs({container, tail?})` | Вывод последних строк логов одного контейнера |
| `startContainer({container})` | Запуск управляемого контейнера |
| `stopContainer({container})` | Остановка управляемого контейнера |
| `removeContainer({container})` | Удаление управляемого контейнера |
| `reviewStack` | Инспекция существующей инфраструктуры стека для сохранения без её сверки |
| `provisionStack` / `inspectHostServices` | Сверка или инспекция инфраструктуры на выполняющем хосте |
| `observeHostStartup` | Опрос выбранных юнитов хоста без чтения командных строк, логов или учётных данных |
| `selectGatewayModule` | Проверка и выбор проверенного Lua-модуля на сохраняемом шлюзе при остановке получателя |
| `configureHostIngress` / `getHostIngress` | Настройка владения входящим трафиком или чтение настроенного/наблюдаемого состояния |
| `checkHostIngress` / `validateHostIngress` | Инспекция предлагаемого изменения и валидация входных данных публикации |
| `applyHostIngress` / `removeHostIngress` | Публикация или удаление входящего трафика владельца с проверкой поколений |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Восстановление владельца или откат перехвата управления с использованием ожидаемого поколения |
| `recoverHostIngress` | Восстановление прерванной публикации входящего трафика |

Наблюдатели (`viewer`) могут читать инвентарь и логи. Для запуска, остановки и удаления контейнеров
требуется оператор или администратор. Сведения о подключении, развёртывание инфраструктуры, инспекция
хоста и выбор шлюза допускают операторов, администраторов и аутентифицированные
машины. Настройка входящего трафика, откат перехвата управления и восстановление требуют `admin`
или `service_role`. Учётные данные сервиса предоставляют доступ только к тем методам, которые их допускают.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Интеграция с Kubernetes.

| Метод | Действие |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Список подов |
| `getPod({name, namespace?})` | Один под |
| `deletePod({name, namespace?})` | Удаление пода |
| `getPodLogs({name, namespace?, tail?})` | Вывод последних строк логов |
| `listDeployments({namespace?})` | Список деплойментов |
| `scaleDeployment({name, replicas, namespace?})` | Масштабирование |
| `restartDeployment({name, namespace?})` | Последовательный перезапуск |
| `listServices({namespace?})` | Список сервисов |
| `execInPod({pod, command, namespace?})` | Выполнение команды в поде |

Управляется через `omnitron k8s ...`. Каждый метод требует роль `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Запрос и потоковая передача логов.

| Метод | Действие |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Фильтрация логов |
| `getLogStats()` | Статистика размера логов и ротации по приложениям |
| `getIngestionStats()` | Итоговые данные о принятых / отброшенных записях и глубина буфера |
| `streamLogs({app?, level?, search?, tail?, since?})` | Последние `tail` записей, начиная с самых старых (по умолчанию 100) |

Команда `omnitron logs` вызывает `queryLogs` или `streamLogs`. Обратите внимание, что
полнотекстовый фильтр называется `search`, а не `grep`, а `streamLogs` работает в режиме
опроса — он возвращает страницу до текущего момента и не держит
подписку открытой.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Используйте `OmnitronNodes` для проверки зарегистрированной машины, изучения истории её состояния или управления её программным обеспечением. Порядок операций см. в разделе [Доставка и восстановление на Linux](./cluster.md#linux-system-delivery).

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
| Восстановление пассивного этапа | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Доставка и активация системы | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Обновления | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Управляемый выкат бэкенда | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Включает механизмы шкалы времени безотказной работы (`uptime-bar`), которые веб-приложение использует для отрисовки
зелёных/жёлтых/красных полос доступности.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Автоматизация Xec и shell, общая для Console, CLI и локального MCP. Начиная с Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` и стабильные идентификаторы запусков, генерируемые вызывающей стороной, используют единый контракт надёжного выполнения. Все методы требуют роль `admin`; пользовательская сессия повторно проверяется на границе сервиса. Операции изменения должны записывать намерение аудита до вступления в силу.

| Метод | Действие |
| ------ | ------ |
| `createPipeline(definition)` | Определение конвейера |
| `updatePipeline({id, definition, expectedRevision})` | Условная замена проверенного определения с сохранением его ID и истории запусков |
| `getPipeline({id})` | Чтение одного конвейера, его ревизии и возможности условного обновления |
| `listPipelines()` | Список всех зарегистрированных определений |
| `listWorkspace({project, stack?, limit?})` | Возвращает определения и сводки исторических запусков для выбранного рабочего пространства. Определения используют свои текущие цели, а запуски — цели, зафиксированные при приёме. |
| `deletePipeline({id})` | Удаление конвейера |
| `prepareRun({runId, id, expectedRevision, params?})` | Сохранение стабильного запроса без его выполнения |
| `startRun({runId, expectedDigest, params?})` | Однократный захват проверенного запроса или восстановление его существующей квитанции |
| `resumeRun({runId, expectedDigest, params?})` | Продолжение с проверенной контрольной точки с сохранением завершённой работы и блокировкой неопределённых эффектов |
| `reconcileRun({runId})` | Инспекция удалённых квитанций запуска без диспетчеризации, с сохранением сходимости целей или неизвестного исхода |
| `executePipeline({runId, id, expectedRevision, params?})` | Подготовка и запуск через тот же контракт со стабильным ID запуска |
| `cancelRun({runId})` | Запрос отмены и ожидание завершения принадлежащего выполнения |
| `getRunStatus({runId})` | Один запуск с ограниченным выводом по каждому шагу и диагностикой |
| `listRuns({pipelineId?, limit?})` | Ограниченные сводки истории; исключает вывод шагов и параметры |

Сведения об ограничениях выполнения, проверке ревизий, отмене и восстановлении после сбоев см. в разделе [Автоматизация Xec](./automation.md). Шаг `kind: "release"` содержит `PipelineReleaseTarget`: зарегистрированный проект, стек, приложение, идентификатор артефакта-производителя и скомпилированную точку входа относительно пакета. Проверенный резидентный владелец предоставляет исполняемый файл. Записи `PipelineReleaseExecution` для каждой попытки хранят наблюдаемые свидетельства установки и владельца отдельно от сохранённого определения. См. [закреплённые шаги релиза](./automation.md#execute-a-pinned-release). Дочерний процесс не является песочницей для недоверенного кода агента.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` доступен только администраторам: он
захватывает bootstrap-объявления в ограниченных дочерних процессах и сохраняет
последний успешный снимок. Метод возвращает `refreshed` и сведения о сбоях
`failures` по каждому приложению, сохраняя предыдущие метаданные при ошибке.
Методы для наблюдателей `getTopology` и `getTopologyWorkspace` сообщают источник
объявления, время захвата и предупреждения о покрытии без импорта bootstrap-кода.
См. [покрытие объявлений](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` — явная операция для наблюдателей. Она сравнивает сохранённые хеши архивов и размеры в байтах с каталогом релизов, сообщает об изменённых установленных точках входа и метаданных сборки фреймворка и никогда не создаёт квитанций запуска. Её аналог на узле — `OmnitronDaemon.inspectInstalledArtifacts({ names })` — принимает канонические ключи инвентаря владельца и допускает как пользователей с правами чтения, так и аутентифицированные сервисные идентичности кластера. Обе операции работают только на чтение, ограничены по ресурсам и не выполняются при опросе состояния. См. [свидетельства релиза](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` — операция для наблюдателей. Она возвращает
проверки предварительных условий с отметками времени, планируемые изменения и
явное указание непроверенного покрытия без развёртывания ресурсов и импорта
bootstrap-модулей приложений. Импортированные имена конфигураций разрешаются в
ту же область среды выполнения, что и операция запуска (Start); в отчёте
сохраняются публичные имена проекта и стека. Одновременные читатели совместно
используют уже выполняемую инспекцию. См.
[готовность перед запуском](./console.md#stacks).

Реестр проектов и стеков предоставляет проверки релизов, операции с учётными записями, управление владением инфраструктурой и квитанции жизненного цикла для каждого узла.

| Категория методов | Методы |
| ----------------- | ------ |
| Проекты | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Приложения проекта и топология | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Целевая рабочая область | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Инвентарь стека | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Жизненный цикл | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Владение инфраструктурой | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Конфигурация хоста | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Учётные записи стека | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Остановка и возобновление на получателе | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Маршрутизация и передача управления на получателе | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Размещение | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Подготовка релиза | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Миграция и восстановление | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Развёртывание | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
доступен только администраторам. Без параметра `review` он формирует
предпросмотр локальной перезагрузки шлюза из рабочего дерева для одного
изменения `lua/*.lua` между двумя различными 40-символьными коммитами Git
относительно смонтированного чекаута и сохранённого контейнера
(`operation: 'reload'` или `'adopt'`). Передача возвращённого 64-символьного
SHA-256-дайджеста `review` применяет именно этот переход и записывает событие
аудита `project.infrastructure.reload-gateway` без сохранения локальных путей,
содержимого файлов или наблюдений воркеров.

`reviewGatewayPreparation` и `retryPublishedApplications` (оба доступны только
администраторам) координируют проверенное восстановление после отклонённой прямой
загрузки на шлюз. `reviewGatewayPreparation` проверяет оба дерева установленных
приложений, прямой селектор, обслуживаемое поколение и свидетельство отказа в
рамках аренды хоста, возвращая `{ gatewayReview }`. Передача `gatewayReview` в
`retryPublishedApplications` выполняет единичную повторную попытку только для
статических файлов без переустановки приложений, изменения селектора или
перезагрузки шлюза.

`updateProject({ name, path })` изменяет зарегистрированное расположение,
сохраняя имя проекта, историю регистрации, настройки включённых стеков и
пространство имён рабочей области. Базовое имя каталога не является запросом на
переименование. Остановите запущенные или запускаемые стеки перед перемещением
проекта в другой каталог релиза. При следующем запуске конфигурация
перечитывается по новому пути. Отклонённый путь оставляет регистрацию без
изменений. Для обновлений используйте неизменяемый каталог релиза; в противном
случае изменяемая символическая ссылка `current` может привести к расхождению
между определениями процессов и идентификаторами установленных пакетов.

Роли: все операции чтения (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) требуют
роль `viewer`; `startStack`, `stopStack` и `resumeInstalledStack` — `operator`;
CRUD-операции над проектами (`addProject`, `updateProject`, `removeProject`) и
CRUD-операции над стеками (`createStack`, `deleteStack`) — `admin`. Мутации
целевого состояния (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`)
также требуют `admin`. Они сохраняют целевое намерение, а не исполняемую
конфигурацию развёртывания. См. [контракт рабочей области](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` и
`stopStack({ project, stack, review?, keepInfrastructure? })` используют один и
тот же строгий логический режим. Если значение не задано или равно `false`,
контейнеры стека удаляются после остановки приложений; `true` сохраняет
контейнеры и владение ими. Строки, числа и `null` недопустимы. Режим входит в
дайджест проверки, план узла и подписанное разрешение кластера; его
переключение аннулирует проверку. Подтверждённая квитанция сохранения фиксирует
`keepInfrastructure: true`, `keptContainers` и пустой список `removedContainers`.
Публичное поле `stopOperation.keepInfrastructure` переносит выбранный режим
через перезагрузки страницы и бэкенда. Сохранение инфраструктуры сохраняет
выбор релиза, но отключает автоматический запуск приложений, как и полная
остановка. Оно не добавляет путь выполнения только для администраторов и не даёт
наблюдателю прав на изменение.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD-операции с шифрованными секретами.

| Метод | Действие |
| ------ | -------- |
| `get({key})` | Расшифровать и прочитать один секрет |
| `set({key, value})` | Зашифровать и сохранить |
| `delete({key})` | Удалить |
| `list()` | Перечислить ключи (значения скрыты) |

Всегда ограничено ролью `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Междемонная синхронизация состояния (межсервисная, используется в кластерном
режиме).

| Метод | Действие |
| ------ | -------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Забрать ожидающие данные синхронизации |
| `issueAlertDrill()` | Поставить в очередь отмеченный тестовый инцидент на воркере для аутентифицированного контроллера |
| `inspectAlertDrill(ticket)` | Прочитать свидетельства воркера по исходному тикету. Оба метода учебной тревоги требуют `service_role`. |
| `ackDrained({ids})` | Подтвердить данные, надёжно принятые вызывающей стороной |
| `getSyncStatus()` | Текущее состояние синхронизации |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Прочитать ограниченную страницу сохранённых исторических метрик; доступно для `admin` или сервисной идентичности |
| `acknowledgeReconciliation({proofs})` | Зафиксировать урегулирование сохранённых свидетельств по доказательствам базы данных, привязанным к полезной нагрузке (только сервисная идентичность) |

`drainBuffer` и `readUnverifiedMetrics` принимают администраторов и аутентифицированные машины. Только `service_role` может подтвердить выгруженный пакет или урегулировать исторические свидетельства. Администраторы инспектируют и восстанавливают записи через `OmnitronNodes.reconcileNodeMetrics` на контроллере. По умолчанию выполняется инспекция. Передайте `restore: true` для восстановления. Контроллер привязывает каждый пакет к своему аутентифицированному подключению узла. Все роли чтения Консоли и аутентифицированная машина могут вызывать `getSyncStatus`.

Продакшн-репликация использует аутентифицированное mesh-подключение мастера для
вытягивания пакетов `drainBuffer` с каждого ведомого узла. Мастер принимает
пакет перед вызовом `ackDrained`; ожидающие записи остаются доступными для
повторной попытки до подтверждения. Отклонённые записи остаются в ожидании.
Окончательно отброшенные записи записываются в журнал как ошибки и
подтверждаются явно.

При диагностике репликации проверяйте ожидающие записи, последнее
подтверждение, доступность узлов и журналы mesh-сети. Недоступное показание
означает неизвестное состояние, а не пустую очередь.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Инвентаризация хоста.

| Метод | Действие |
| ------ | -------- |
| `getSnapshot({ fresh? }?)` | ЦП хоста, память, точки монтирования, внешние интерфейсы, контейнеры и запущенный демон. Запрос свежего снимка ожидает одного общего сбора данных, если кэшированный снимок устарел. |

Веб-приложение использует этот метод для карточки информации о хосте.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` возвращает статистику ретрансляции авторизованным читателям и машинным узлам на мастере. Воркеры используют аутентифицированный протокол `OmnitronSync` для репликации журналов и метрик. Контроллер подтверждает зафиксированные данные. См. [свидетельства репликации](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Контроллеры, воркеры и автономные демоны сообщают о своём участии. Включённый в кластер контроллер дополнительно сообщает о своей аренде PostgreSQL.

| Метод | Действие |
| --- | --- |
| `getClusterState()` | Полномочия, причина, устойчивая эпоха, свежесть аренды, наблюдаемый лидер и число пиров |
| `stepDown()` | Понизить локальный статус и освободить эпоху этого контроллера |
| `isLeader()` | Удерживает ли этот узел подтверждённую свежую аренду |

Все операции чтения требуют роли viewer/operator/admin или сервисную
идентичность плоскости управления. Понижение статуса требует прав
администратора. Прежние анонимные методы голосования и пульса (heartbeat)
удалены. Наблюдение аренды не является барьером изоляции (fencing) для
удалённых эффектов; см. [координацию кластера](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Приём и запросы распределённых трассировок.

| Метод | Действие |
| ------ | -------- |
| `ingestSpan(span)` | Отправить один спан |
| `ingestBatch({spans})` | Отправить пакет спанов |
| `getTrace({traceId})` | Одна трассировка |
| `queryTraces(filter)` | Фильтрация по сервису / длительности / статусу / временному диапазону |
| `getServiceMap()` | Выведенная топология вызовов сервисов |

## Сводка по ролям авторизации {#auth-role-recap}

| Роль | Участники | Типичные возможности |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | Инспекция только на чтение |
| `operator` | `operator`, `admin` | Жизненный цикл и масштабирование |
| `admin` | только `admin` | Произвольное выполнение, автоматизация, SSH, выключение, секреты, смена ролей |
| анонимный | любой пользователь с доступом к сокету | `ping` и публичные конечные точки входа и сеансов |

Методы одного и того же сервиса могут требовать разные роли:
- `OmnitronAuth.signIn` является анонимным;
  `OmnitronAuth.getActiveSessions` требует любого аутентифицированного вызывающего
  (`@Public({ auth: true })`), работая с собственной идентичностью вызывающего
  — доступ не ограничен администраторами.
- `OmnitronProject.listProjects` требует `viewer`;
  `OmnitronProject.startStack` — `operator`; `OmnitronProject.deleteStack`
  — `admin`.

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

Тот же самый код работает и с удалённым демоном — достаточно заменить URL
(`tcp://server:9700`).

## Антипаттерны {#anti-patterns}

- **Вызов мутирующих методов через публичную плоскость TCP без
  RBAC.** Методы операторского уровня изменяют состояние приложения — открывайте к ним доступ только
  после надлежащей аутентификации.
- **Длительные вызовы по RPC.** Некоторые методы (развёртывание, восстановление из
  резервной копии) могут выполняться несколько минут — вместо длительного удержания RPC-соединения
  используйте паттерн «запустить и забыть» (запустите выполнение и опрашивайте статус).
- **Отправка неаутентифицированной телеметрии демону.** Управляемые воркеры сохраняют записи репликации в своём исходящем буфере (outbox). Отслеживайте доставку через зарегистрированный узел и его квитанции о сохранении.
- **Использование `OmnitronSync` как публичного API.** Это внутренний механизм взаимодействия между
  демонами. Его структура может меняться между релизами без
  предварительного уведомления.

## Сервисы релизов и аудита {#release-and-audit-services}

`OmnitronRelease` предоставляет методы `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` и
`deployments`. Операторы могут использовать `previewTests`, чтобы просмотреть выборку тестов для
запрашиваемой ревизии проекта перед запуском сборки. Выполнение сборки и состояние артефактов отделены от истории
развёртываний. Подробнее о рабочем процессе см. [Релизы и верификация](./releases.md).

`OmnitronAudit` предоставляет методы `available` и `list`, оба доступны только администраторам.
Проверяйте доступность аудита, прежде чем интерпретировать пустой результат как доказательство того, что
операций не было. Журнал аудита фиксирует, кто запрашивал изменения в плоскости управления,
и их результаты.

## Администрирование Console и SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Подробнее о транзакциях, аудите и отзыве доступа см. [Доступ к Console](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Подробнее о владении сессией, проверке хоста и ограниченном двоичном вводе-выводе см. [Рабочее пространство SSH](./terminal.md). Оба сервиса регистрируются на мастер-узле; они не являются API для управления пользователями приложений.


## Сервисы файлового рабочего пространства {#file-workspace-services}

| Файл | ID сервиса | Методы | Ограничение по роли |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | администратор + активная пользовательская сессия / доверенный локальный CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | аутентифицированная сервисная идентичность mesh-сети |

`OmnitronFiles` — это администраторский API, работающий только на мастер-узле: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Каждый вызов повторно проверяет полномочия пользователя; мутации и чтение содержимого требуют указания цели для аудита.

`OmnitronFileNode.invoke` выполняется на каждом узле и принимает типизированный файловый протокол v1 только от аутентифицированных сервисных узлов плоскости управления. Он реализует доступ на уровне ОС, приватную промежуточную область (staging) и надёжные квитанции о записи. Это не RPC-прокси для браузера или приложений. См. [Файловое рабочее пространство](./files.md).


Операции остановки, возобновления, маршрутизации и передачи управления на стороне получателя в `OmnitronProject` принимают только аутентифицированные машинные учётные данные.
`stopStack` и `resumeInstalledStack` координируют их от имени оператора.
Узлы проверяют владение и допуск перед применением изменений. Их надёжные
квитанции доступны контроллеру после разрыва транспортного соединения.

## См. также {#see-also}

- [Демон](./daemon.md) — сервис `OmnitronDaemon` и модель аутентификации
- [Архитектура](./architecture.md) — где располагаются эти сервисы
- [CLI](./cli.md) — большинство команд напрямую соответствуют одному из описанных здесь методов
- [Console](./console.md) — веб-приложение использует те же самые сервисы
