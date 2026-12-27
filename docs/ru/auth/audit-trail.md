---
sidebar_position: 5
id: "ru/auth/audit-trail"
slug: "/ru/docs/auth/audit-trail"
title: "Журнал аудита"
description: "Проектное предложение по регистрации того, кто авторизовал действие в приложении, и отслеживанию его до записи в журнале аудита."
locale: "ru"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Журнал аудита {#audit-trail}

:::caution{title="Проектный RFC"}
Описанная здесь дисциплина структурированной таблицы `audit_logs` и извлечения идентификатора субъекта из JWT является частью планируемого стека аутентификации и авторизации. В текущей версии Omnitron активность операторов выводится только в журнал демона; типизированная таблица аудита и приведённые ниже вспомогательные функции представляют собой эталонный проект.
:::

Каждая значимая для авторизации мутация попадает в таблицу `audit_logs` платформы. Журнал аудита служит основой подотчётности платформы — без него реконструкция событий после инцидента на закрытой анонимной платформе невозможна.

## Структура {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Платформа механически защищает два инварианта:

1. **`actorId` всегда берётся из проверенного JWT**
   (вспомогательная функция `actorId()` в `@yourorg/auth-utils`). Он НИКОГДА
   не считывается из DTO запроса. Это полностью исключает класс ошибок,
   связанных с подменой субъекта (подделать DTO, чтобы записать действие под чужим именем).
2. **Таблица `audit_logs` относится к уровню STRICT RLS**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Прямой запрос `sql\`SELECT …\`` без аутентифицированного контекста
   откажется возвращать строки — единственными легитимными источниками записи являются
   пути кода сервисного уровня, выполняющиеся с настоящим JWT, или
   исключение `'system'` (миграции, воркеры).

## Что журналируется {#what-gets-logged}

| Область                                       | Префикс действия                         |
|-----------------------------------------------|------------------------------------------|
| Блокировка / бан / смена роли пользователя    | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD ролей (платформа)                        | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Переопределения платформенных прав пользователя | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Переопределения прав сотрудника организации   | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Принудительная передача владения организацией (восстановление администратором) | `admin.org.ownership.forceTransferred` |
| Жизненный цикл организации (одобрение / блокировка / бан / верификация) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Модерация магазинов                           | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Споры                                         | `dispute.moderatorAssigned`, `dispute.resolved` |
| Аутентификация (привилегированные действия над пользователем) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Каждый административный RPC-метод, изменяющий привилегированный ресурс,
либо выполняет запись напрямую через `AuditLogRepository.log()`, либо
делегирует её сервису, который это делает (сервисы управления отдельными правами
в разделе [Переопределения на уровне пользователя](./overrides.md) служат каноническим
шаблоном).

## Инвариант восстановления и фиксации субъекта {#recovery--actor-capture-invariant}

Интерфейс административного восстановления
(`OrganizationsService.forceTransferOwnership`) требует от оператора
указать причину `reason` (минимум 8 символов) и
фиксирует её в журнале аудита вместе с идентификатором
администратора, выполнившего восстановление:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Тот же шаблон применяется к другим действиям восстановления;
поле причины проверяется на уровне RPC-схемы Zod, чтобы оно никогда
не становилось необязательным по негласному соглашению.

## Интерфейс чтения {#read-surface}

Интерфейс администратора читает данные через RPC-сервис `Audit`:

- `/admin/audit` — общая лента с фильтрацией по `action`,
  `targetType`, `targetId` и диапазону дат.
- Вкладки аудита на уровне пользователя или организации — тот же запрос, ограниченный конкретной
  сущностью.

Сам путь чтения защищён правом `admin.audit.view` и
дополнительно защищён политикой STRICT RLS для таблицы `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

Вызов `deny(op, condition)` из `@kysera/rls` блокирует операцию, когда условие
истинно; при вызове без условия он **всегда** запрещает доступ. В сочетании
с `skipFor: ['system']` операции записи отклоняются для всех ролей,
кроме `'system'`, поэтому записи аудита могут создаваться только через
авторизованный путь сервисного уровня — и никогда через прямой клиентский INSERT.

## Редактирование и сокрытие данных {#redaction}

Произвольные объекты `details` записываются как есть. Действуют два правила:

1. **Никогда не включайте пароли, секреты или токены.**
   Принятый формат — `{ field: 'password', changed: true }`:
   фиксируйте сам факт изменения поля, а не его значение.
2. **Для текстовых полей свободного формата** (например, `reason`) значение
   сохраняется в том виде, в каком его ввёл оператор. Журнал аудита предназначен для внутреннего
   использования администраторами платформы.

Зачистка и сокрытие чувствительных данных в исторических записях выполняются отдельной
пакетной задачей — процедуру см. в чек-листе безопасности.

## См. также {#see-also}

- [Права доступа](./permissions.md) — право `admin.audit.view` и
  реестр, в котором оно зарегистрировано.
- [Мост RLS](./rls-bridge.md) — гарантии уровня STRICT для таблицы
  `audit_logs`.
- [Ментальная модель](./mental-model.md) — как аудит связывает все четыре
  слоя воедино.
