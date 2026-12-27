---
sidebar_position: 4
id: "ru/auth/rls-bridge"
slug: "/ru/docs/auth/rls-bridge"
title: "Мост RLS"
description: "Проектное предложение по передаче разрешений приложения в политику безопасности уровня строк PostgreSQL."
locale: "ru"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Мост RLS {#rls-bridge}

:::caution{title="Проектный RFC"}
Описанный здесь стек моста RLS (обёртка, проверка `permVer`, общая проекция политик) — это планируемая архитектура, а не то, что Omnitron поставляет сегодня. Рассматривайте приведённые фрагменты кода как эталонные структуры, которые вы можете реализовать в собственном пакете auth-utils.
:::

Вышестоящий слой авторизации ограничивает **вызовы**. `@kysera/rls` ограничивает
**строки**. Они используют одну и ту же сущность — пользовательский
`AuthContext`, — передаваемую из обёртки вызова Netron
в область видимости AsyncLocalStorage библиотеки @kysera RLS.

На этой странице рассматриваются обёртка, формат описания политик и
проверка версии разрешений (`permVer`) на каждом запросе, которая
разделяет горячий путь обёртки.

## Общая обёртка {#the-shared-wrapper}

Каждый бэкенд в системе (например, `main`, `accounting`, `storage`,
`messaging`, `analytics`) подключает ОДНУ И ТУ ЖЕ функцию
`createRlsInvocationWrapper` из `@yourorg/auth-utils`. Эта
обёртка выполняет **четыре** действия при каждом аутентифицированном RPC-вызове:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

В `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

Ссылка `deferredPermVerRedis` заполняется в `afterCreate`,
как только Redis становится доступен из DI-контейнера; один и тот же
базовый клиент используется как для проверки permVer, так и для
записи отметки активности.

### Активность пользователя {#user-activity}

Вспомогательная функция `touchUserActivity` выполняет атомарную команду
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — не более
одной записи в Redis на пользователя раз в 60 секунд, независимо от объёма
запросов во всех пяти бэкендах. Выделенный сервис
`UserActivityFlusherService` в `main` запускается с интервалом 30 секунд,
выполняет SCAN пространства имён dirty-ключей, пакетно обновляет
`users.last_active_at` с помощью UPDATE FROM VALUES с ограничением `GREATEST()`
(монотонно и идемпотентно), а затем выполняет UNLINK этих ключей.

Максимальная задержка от момента «пользователь совершил действие» до обновления
`users.last_active_at` составляет `windowSeconds + flushIntervalMs` ≈ 90 секунд.
Дополнительного межбэкендового RPC-трафика нет — каждый бэкенд пишет в
общее пространство имён Redis, а читает только `main`.

## Политики RLS {#rls-policies}

Политика — это правило allow/deny/filter для конкретной таблицы, которое выполняется внутри
плагина ПЕРЕД каждым SELECT / INSERT / UPDATE / DELETE. Построители
`defineRLSSchema`, `allow`, `deny`, `filter` представляют собой
реальный API `@kysera/rls`, реэкспортированный из
`@omnitron-dev/titan-database/rls`. Функция условия
получает `PolicyEvaluationContext`: `ctx.auth` для идентификационных данных и
`ctx.row` (чтение/обновление/удаление) или `ctx.data` (создание) для
проверяемой записи:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth` (типа `RLSAuthContext`) содержит `userId`, `roles`,
`permissions`, `tenantId`, `attributes` и `isSystem` — мост
заполняет его из `AuthContext` приложения, благодаря чему
слой БД видит те же идентификационные данные, что и проверки на стороне вызова.

## Уровни плагинов STRICT и PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Один экземпляр плагина с `allowUnfilteredQueries: true`
исторически сводит RLS к рекомендательной подсказке. Схема
разделена на два уровня с помощью двух экземпляров плагина:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Уровень     | Таблицы                                                                    | Поведение                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Запросы без контекста авторизации → 0 строк / отказ. Механизм обхода `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Анонимное публичное чтение работает. Политики применяются к аутентифицированным вызывающим сторонам. |

Исключение `skipFor` для `'system'` встроено в каждую политику как легитимный
механизм обхода для миграций, фоновых обработчиков и явных
транзакций сервисного слоя.

## Счётчик permVer {#permver-counter}

Ключ Redis `perm-v:{userId}` увеличивается в любой ветке кода,
которая изменяет действующий набор разрешений пользователя:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Места инкремента (production):

| Изменение                                         | Вызывающий код                                    |
|---------------------------------------------------|---------------------------------------------------|
| Смена роли на платформе (`adminUpdateRole`)       | `UsersService.adminUpdateRole`                    |
| Выдача / отзыв индивидуального переопределения на платформе | `UserPermissionService.{grant,revoke,replaceAll}` |
| Выдача / отзыв индивидуального переопределения сотрудника в организации | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Принудительная передача владения организацией     | `OrganizationsService.forceTransferOwnership`     |

JWT содержит снимок значения в утверждении (claim) `pv`. Обёртка вызова каждого бэкенда
обращается к актуальному счётчику при каждом вызове —
несовпадение ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ обновление токена на клиенте
выпускает новый JWT с актуальным набором разрешений.

## Режим fail-open для Redis {#redis-fail-open}

Проверка permVer выполняется по принципу best-effort: при недоступности Redis на операции GET срабатывает
переход в режим fail-open с тегом журнала `auth.permver.fail_open`, аналогично
`auth.session.fail_open` (MED-2). Путь отзыва сессии на стороне БД
остаётся авторитетным механизмом экстренной блокировки.

## Смотрите также {#see-also}

- [Индивидуальные переопределения](./overrides.md) — что вызывает инкремент счётчика.
- [Журнал аудита](./audit-trail.md) — каждый инкремент фиксируется в журнале аудита
  вместе с изменением, которое его вызвало.
- Официальная документация `@kysera/rls` — подробности описания схем
  за рамками описанного выше моста.
