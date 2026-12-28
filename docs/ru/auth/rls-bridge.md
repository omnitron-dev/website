---
sidebar_position: 4
id: "ru/auth/rls-bridge"
slug: "/ru/docs/auth/rls-bridge"
title: "Мост RLS"
description: "Проектное предложение по передаче разрешений приложения в политику безопасности уровня строк (RLS) PostgreSQL."
locale: "ru"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# Мост RLS {#rls-bridge}

:::caution{title="Готовые примитивы и архитектура приложения"}
Низкоуровневые примитивы моста RLS **уже поставляются** в
`@omnitron-dev/titan/netron/auth` и `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, а также декораторы-защитники
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` и `RlsGuardError`.
Показанная ниже обёртка уровня приложения (`createRlsInvocationWrapper`, проверка
`permVer` в Redis и сервис сброса `touchUserActivity`) представляет собой
эталонную архитектуру, которую вы собираете в собственном пакете аутентификации приложения.
:::

Уровень аутентификации выше контролирует доступ к **вызовам**. `@kysera/rls` контролирует
доступ к **строкам**. Оба уровня используют один и тот же идентификатор — объект
`AuthContext` пользователя, передаваемый из обёртки вызова Netron
в область видимости AsyncLocalStorage модуля @kysera RLS.

На этой странице рассматриваются обёртка, структура описания политик и
проверка версии разрешений (`permVer`) для каждого запроса,
использующая тот же горячий путь обёртки.

## Общая обёртка {#the-shared-wrapper}

Каждый бэкенд в системе (например, `main`, `accounting`, `storage`,
`messaging`, `analytics`) подключает ОДНУ И ТУ ЖЕ функцию
`createRlsInvocationWrapper` из `@yourorg/auth-utils`. При каждом
аутентифицированном RPC-вызове обёртка выполняет **четыре** действия:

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

В файле `bootstrap.ts`:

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
как только Redis становится доступен в DI-контейнере; один и тот же
базовый клиент используется одновременно и для проверки permVer, и для
записи отметок активности.

### Активность пользователя {#user-activity}

Вспомогательная функция `touchUserActivity` выполняет атомарную команду
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — не более
одной записи в Redis на пользователя каждые 60 секунд, независимо от объёма
запросов по всем пяти бэкендам. Выделенный сервис
`UserActivityFlusherService` в `main` запускается с интервалом 30 секунд
для сканирования (SCAN) пространства имён dirty, пакетного обновления
`users.last_active_at` с помощью UPDATE FROM
VALUES с ограничением `GREATEST()` (монотонно и идемпотентно), а затем удаления ключей командой UNLINK.

Максимальная задержка от момента «пользователь совершил действие» до «обновления
`users.last_active_at`» составляет `windowSeconds + flushIntervalMs` ≈ 90 секунд.
Дополнительный межбэкендный RPC-трафик не создаётся — каждый бэкенд пишет в
общее пространство имён Redis, а читает только `main`.

## Политики RLS {#rls-policies}

Политика — это правило allow/deny/filter для конкретной таблицы, которое выполняется внутри
плагина ПЕРЕД каждым запросом SELECT / INSERT / UPDATE / DELETE.
Конструкторы `defineRLSSchema`, `allow`, `deny`, `filter` относятся к
реальному API `@kysera/rls`, реэкспортируемому из
`@omnitron-dev/titan-database/rls`. Функция условия
получает `PolicyEvaluationContext`: `ctx.auth` для идентификации и
`ctx.row` (чтение/обновление/удаление) или `ctx.data` (создание) для проверяемой записи:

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

Объект `ctx.auth` (типа `RLSAuthContext`) содержит поля `userId`, `roles`,
`permissions`, `tenantId`, `attributes` и `isSystem` — мост
заполняет его из `AuthContext` приложения, благодаря чему
уровень БД видит ту же личность, которую проверяют фильтры доступа на стороне вызова.

## Уровни плагина STRICT и PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Единственный экземпляр плагина с параметром `allowUnfilteredQueries: true`
исторически сводил RLS к рекомендательной подсказке. Схема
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

Исключение skipFor со значением `'system'` встроено в каждую политику в качестве
легитимного обхода для миграций, фоновых обработчиков и явных
транзакций сервисного уровня.

## Счётчик permVer {#permver-counter}

Значение ключа Redis `perm-v:{userId}` увеличивается любым участком кода,
изменяющим действующий набор разрешений пользователя:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Места увеличения счётчика (в продакшене):

| Изменение                                         | Вызывающий код                                    |
|---------------------------------------------------|---------------------------------------------------|
| Изменение роли на платформе (`adminUpdateRole`)   | `UsersService.adminUpdateRole`                    |
| Назначение / отзыв индивидуального переопределения на платформе | `UserPermissionService.{grant,revoke,replaceAll}` |
| Назначение / отзыв индивидуального переопределения в организации | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Принудительная передача владения организацией     | `OrganizationsService.forceTransferOwnership`     |

JWT содержит снимок версии в утверждении (claim) `pv`. Обёртка вызова
каждого бэкенда сверяется с актуальным счётчиком при каждом вызове:
несовпадение ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ обновление токена на клиенте
выпускает новый JWT с актуальным набором разрешений.

## Отказоустойчивый режим Redis (fail-open) {#redis-fail-open}

Проверка permVer работает по принципу best-effort: при сбое Redis во время
операции GET проверка пропускает запрос (fail-open) с тегом журнала `auth.permver.fail_open`,
повторяя поведение `auth.session.fail_open` (MED-2). Механизм отзыва сессии
на стороне БД остаётся основным аварийным выключателем.

## Смотрите также {#see-also}

- [Индивидуальные переопределения пользователей](./overrides.md) — что вызывает увеличение счётчика.
- [Журнал аудита](./audit-trail.md) — каждое увеличение счётчика записывается в журнал аудита
  вместе с вызвавшим его изменением.
- Внешняя документация `@kysera/rls` — подробности описания схем,
  выходящие за рамки рассмотренного выше моста.
