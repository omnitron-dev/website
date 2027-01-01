---
sidebar_position: 4
id: "ru/auth/rls-bridge"
slug: "/ru/docs/auth/rls-bridge"
title: "Мост RLS"
description: "Проектное предложение по передаче разрешений приложения в политику безопасности уровня строк PostgreSQL."
locale: "ru"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# Мост RLS {#rls-bridge}

:::caution{title="Готовые примитивы и архитектура приложения"}
Низкоуровневые примитивы моста RLS **уже поставляются** в
`@omnitron-dev/titan/netron/auth` и `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, а также `getCurrentRLSAuthContext` (экспортируется только из
`@omnitron-dev/titan/netron/auth`) и декораторы-защитники
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` и `RlsGuardError`
(обратите внимание: `@RequireRlsContext({ permissions })` проверяет наличие **хотя бы одного** разрешения через
`.some(...)`, в отличие от Netron `@Auth({ permissions })`, который проверяет наличие **всех** указанных разрешений).
Приведённая ниже прикладная обёртка более высокого уровня (`createRlsInvocationWrapper`, проверка
`permVer` через Redis и сброс буфера `touchUserActivity`) представляет собой
эталонную архитектуру, которую вы собираете в собственном пакете аутентификации вашего приложения.
:::

Описанный выше слой аутентификации контролирует доступ к **вызовам**. `@kysera/rls` контролирует доступ к
**строкам**. Они используют одну и ту же сущность идентификации — `AuthContext`
пользователя, — передаваемую через мост из обёртки вызова Netron
в область видимости @kysera RLS AsyncLocalStorage.

На этой странице рассмотрены сама обёртка, структура описания политик и
проверка версии разрешений (`permVer`) на каждом запросе, которая
выполняется на том же горячем пути обёртки.

## Общая обёртка {#the-shared-wrapper}

Каждый бэкенд в кластере (например, `main`, `accounting`, `storage`,
`messaging`, `analytics`) подключает ОДНУ И ТУ ЖЕ обёртку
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
базовый клиент используется как для чтения permVer, так и для
отправки отметок об активности.

### Активность пользователей {#user-activity}

Вспомогательная функция `touchUserActivity` выполняет атомарную операцию
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — не более
одной записи в Redis на пользователя за 60 секунд, независимо от объёма
запросов на всех пяти бэкендах. Выделенный сервис
`UserActivityFlusherService` в `main` запускается с интервалом в 30 секунд,
выполняет SCAN по пространству имён «грязных» ключей, пакетно обновляет
`users.last_active_at` с помощью UPDATE FROM VALUES с ограничением `GREATEST()`
(монотонно и идемпотентно), а затем выполняет UNLINK этих ключей.

Максимальная задержка от момента «пользователь совершил действие» до «значение `users.last_active_at`
обновилось» составляет `windowSeconds + flushIntervalMs` ≈ 90 секунд.
Дополнительный межсервисный RPC-трафик между бэкендами не создаётся — каждый бэкенд пишет в
общее пространство имён Redis, а читает из него только `main`.

## Политики RLS {#rls-policies}

Политика представляет собой правило allow/deny/filter для конкретной таблицы, которое выполняется внутри
плагина ПЕРЕД каждым SELECT / INSERT / UPDATE / DELETE. Построители
`defineRLSSchema`, `allow`, `deny`, `filter` являются
реальным API `@kysera/rls`, реэкспортируемым из
`@omnitron-dev/titan-database/rls`. Функция условия
получает `PolicyEvaluationContext`: `ctx.auth` для данных об идентификации и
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

`ctx.auth` (объект типа `RLSAuthContext`) содержит `userId`, `roles`,
`permissions`, `tenantId`, `attributes` и `isSystem` — мост
заполняет его из `AuthContext` приложения, благодаря чему
слой БД видит ту же самую идентификационную информацию, которую проверяют шлюзы на уровне вызовов.

## Уровни плагина STRICT и PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Единый экземпляр плагина с параметром `allowUnfilteredQueries: true`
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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Запросы без контекста аутентификации → 0 строк / отказ. Аварийный обход `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Анонимное публичное чтение работает. Политики применяются к аутентифицированным вызывающим сторонам. |

Правило skipFor для `'system'` встроено в каждую политику в качестве легитимного
механизма обхода для миграций, фоновых воркеров и явных
транзакций сервисного слоя.

## Счётчик permVer {#permver-counter}

Ключ Redis `perm-v:{userId}` увеличивается в любой ветке кода,
которая изменяет действующий набор разрешений пользователя:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Места инкремента (production):

| Изменение                                         | Вызывающий метод                                  |
|---------------------------------------------------|---------------------------------------------------|
| Смена роли платформы (`adminUpdateRole`)          | `UsersService.adminUpdateRole`                    |
| Выдача / отзыв индивидуального переопределения на уровне платформы | `UserPermissionService.{grant,revoke,replaceAll}` |
| Выдача / отзыв переопределения для сотрудника организации | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Принудительная передача владения организацией     | `OrganizationsService.forceTransferOwnership`     |

JWT содержит снимок этого значения в утверждении `pv`. Обёртка
вызова каждого бэкенда обращается к актуальному счётчику при каждом запросе —
несовпадение ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ обновление токена на клиенте
выпускает новый JWT с актуальным набором разрешений.

## Режим fail-open для Redis {#redis-fail-open}

Проверка permVer выполняется по принципу best-effort: при сбое Redis на операции GET
доступ открывается (fail-open) с тегом журнала `auth.permver.fail_open`, аналогично
`auth.session.fail_open` (MED-2). Механизм отзыва сессии на стороне БД
остаётся авторитетным аварийным выключателем.

## Смотрите также {#see-also}

- [Пользовательские переопределения](./overrides.md) — что вызывает увеличение счётчика.
- [Журнал аудита](./audit-trail.md) — каждое увеличение счётчика записывается в журнал аудита
  вместе с вызвавшим его изменением.
- Внешняя документация `@kysera/rls` — подробности описания схем,
  выходящие за рамки рассмотренного выше моста.
