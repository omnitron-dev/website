---
sidebar_position: 4
id: "ru/auth/rls-bridge"
slug: "/ru/docs/auth/rls-bridge"
title: "Мост RLS"
description: "Архитектурное предложение по передаче разрешений приложения в политику безопасности на уровне строк PostgreSQL."
locale: "ru"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# Мост RLS {#rls-bridge}

:::caution{title="Поставляемые примитивы и архитектура приложения"}
Низкоуровневые примитивы моста RLS **уже поставляются** в
`@omnitron-dev/titan/netron/auth` и `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, а также декораторы-защитники
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` и `RlsGuardError`
(обратите внимание: `@RequireRlsContext({ permissions })` проверяет **ЛЮБОЕ ИЗ** разрешений через
`.some(...)`, в отличие от `@Auth({ permissions })` в Netron, который проверяет **ВСЕ** разрешения).
Высокоуровневая обёртка уровня приложения (`createRlsInvocationWrapper`, контроль
`permVer` в Redis и сервис сброса `touchUserActivity`), показанная ниже, представляет собой
эталонную архитектуру, которую вы собираете в собственном пакете аутентификации вашего приложения.
:::

Слой аутентификации выше ограничивает доступ к **вызовам**. `@kysera/rls` ограничивает доступ к
**строкам**. Они используют одну и ту же сущность — `AuthContext`
пользователя — передаваемую из обёртки вызова Netron
в область видимости `AsyncLocalStorage` для `@kysera/rls`.

На этой странице рассматриваются обёртка, структура написания политик и
проверка версии разрешений (`permVer`) для каждого запроса, которая
разделяет горячий путь этой обёртки.

## Общая обёртка {#the-shared-wrapper}

Каждый бэкенд в кластере (например, `main`, `accounting`, `storage`,
`messaging`, `analytics`) подключает ОДНУ И ТУ ЖЕ функцию
`createRlsInvocationWrapper` из `@yourorg/auth-utils`. Эта
обёртка выполняет **четыре** действия при каждом аутентифицированном RPC:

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
базовый клиент выступает одновременно и для поиска `permVer`, и как
приёмник для отметки активности.

### Активность пользователей {#user-activity}

Вспомогательная функция `touchUserActivity` выполняет атомарную операцию
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — не более
одной записи в Redis на пользователя за 60 секунд, независимо от объёма
запросов ко всем пяти бэкендам. Выделенный сервис
`UserActivityFlusherService` в `main` запускается с интервалом в 30 секунд,
чтобы просканировать (`SCAN`) пространство имён с «грязными» записями, пакетно обновить
`users.last_active_at` с помощью `UPDATE FROM VALUES`, ограниченного функцией `GREATEST()`
(монотонно и идемпотентно), а затем удалить ключи через `UNLINK`.

Задержка в худшем случае от момента «пользователь что-то сделал» до обновления
`users.last_active_at` составляет `windowSeconds + flushIntervalMs` ≈ 90 секунд.
Никакого дополнительного межбэкендного RPC-трафика — каждый бэкенд пишет в
общее пространство имён Redis; читает только `main`.

## Политики RLS {#rls-policies}

Политика — это правило allow/deny/filter для каждой таблицы, выполняемое внутри
плагина ПЕРЕД каждым SELECT / INSERT / UPDATE / DELETE. Построители
`defineRLSSchema`, `allow`, `deny`, `filter` — это
реальный API `@kysera/rls`, реэкспортируемый из
`@omnitron-dev/titan-database/rls`. Функция условия
получает `PolicyEvaluationContext`: `ctx.auth` для идентификации и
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

`ctx.auth` (`RLSAuthContext`) содержит `userId`, `roles`,
`permissions`, `tenantId`, `attributes` и `isSystem` — мост
заполняет его из `AuthContext` приложения, чтобы
уровень БД видел ту же сущность, которую проверяют шлюзы на стороне вызовов.

## Уровни плагина STRICT и PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Единственный экземпляр плагина с `allowUnfilteredQueries: true`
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

| Уровень | Таблицы | Поведение |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Запросы без контекста аутентификации → 0 строк / отказ. Аварийный обход `'system'`. |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Анонимное публичное чтение работает. Политики применяются к аутентифицированным вызывающим сторонам. |

Обход `skipFor` для `'system'` встроен в каждую политику как легитимное
исключение для миграций, фоновых обработчиков и явных
транзакций сервисного уровня.

## Счётчик permVer {#permver-counter}

Ключ Redis `perm-v:{userId}` увеличивается в любом участке кода,
который изменяет эффективный набор разрешений пользователя:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Места увеличения счётчика (в продакшене):

| Изменение | Вызывающий код |
|---------------------------------------------------|---------------------------------------------------|
| Изменение роли на платформе (`adminUpdateRole`) | `UsersService.adminUpdateRole` |
| Назначение / отзыв индивидуального переопределения на платформе | `UserPermissionService.{grant,revoke,replaceAll}` |
| Назначение / отзыв индивидуального переопределения сотрудника в организации | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Принудительная передача владения организацией | `OrganizationsService.forceTransferOwnership` |

JWT содержит снимок в поле `pv`. Обёртка вызова каждого бэкенда
обращается к актуальному счётчику при каждом вызове —
несовпадение ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ обновление на клиенте
выпускает новый JWT с актуальным набором разрешений.

## Режим fail-open для Redis {#redis-fail-open}

Проверка `permVer` работает по принципу best-effort: сбой Redis при GET переходит
в режим fail-open с тегом лога `auth.permver.fail_open`, аналогично
`auth.session.fail_open` (MED-2). Путь отзыва сессии на стороне БД
остаётся авторитетным аварийным выключателем.

## Смотрите также {#see-also}

- [Индивидуальные переопределения](./overrides.md) — что вызывает увеличение счётчика.
- [Журнал аудита](./audit-trail.md) — каждое увеличение счётчика фиксируется в журнале аудита
  вместе с изменением, которое его вызвало.
- Официальная документация `@kysera/rls` — подробности написания схем,
  выходящие за рамки описанного выше моста.
