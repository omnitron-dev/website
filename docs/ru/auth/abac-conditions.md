---
sidebar_position: 3
id: "ru/auth/abac-conditions"
slug: "/ru/docs/auth/abac-conditions"
title: "Условия ABAC"
description: "Вычисляйте контекстные политики доступа (временные окна, правила IP, ограничения частоты запросов, флаги функций и пользовательские предикаты) с помощью PolicyEngine и @Auth."
locale: "ru"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# Условия ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` и `@Auth({ policies })`
реализованы и применяются в `@omnitron-dev/titan/netron/auth`. Когда проверки ролей
и прав недостаточно — когда доступ также зависит от того, **когда**,
**откуда** или **как давно прошёл аутентификацию** вызывающий абонент, — зарегистрируйте
встроенную или пользовательскую ABAC-политику в `PolicyEngine`.

`PolicyDefinition` — это именованная асинхронная функция без побочных эффектов,
которая принимает `ExecutionContext` запроса и возвращает
`PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Встроенные политики {#built-in-policies}

`BuiltInPolicies` предоставляет типовые варианты:

| Фабрика                                          | Генерируемое имя политики / назначение                         |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Отклонение анонимных вызовов                                   |
| `requireRole(role)`                              | Требуется одна роль                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбинирование нескольких ролей                                |
| `requirePermission(perm)`                        | Требуется одно право (с поддержкой подстановочных знаков)      |
| `requireAnyPermission([…])`                      | Любое из указанных прав                                        |
| `requirePermissionPattern(pattern)`              | Сопоставление прав вызывающего с glob- или regex-шаблоном      |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Окно времени суток (`cacheable: false`)                        |
| `requireBusinessHours(config)`                   | Окно рабочих дней и часов (`cacheable: false`)                 |
| `requireIP([…])` / `blockIP([…])`                | Списки разрешённых (`ip:whitelist:...`) / заблокированных (`ip:blacklist:...`) IP-адресов |
| `requireIPRange(cidr)`                           | Разрешение вызовов из блока CIDR                               |
| `requireAttribute(path, value)`                  | Проверка произвольного пути с точками в `ExecutionContext` (например, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Область действия (scope) OAuth2/OIDC                           |
| `rateLimit(maxRequests, windowMs)`               | Ограничение частоты запросов в памяти на вызывающего (`cacheable: false`) |
| `requireRateLimit(logger, config)`               | Настраиваемое ограничение частоты запросов с логгером (`cacheable: false`) |
| `requireTenantIsolation()`                       | Инвариант мультитенантности: тенант субъекта === тенант ресурса |
| `requireEnvironment(env)`                        | Разрешение только в определённой среде развёртывания           |
| `requireFeatureFlag(flag, enabled?)`             | Ограничение за флагом функции (`feature:<flag>:<enabled>`)     |

## Пользовательские политики {#custom-policies}

Пользовательская политика — это обычный объект: зарегистрируйте её в
PolicyEngine и сошлитесь на неё по имени из `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

class Transfers {
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Композиция {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy (e.g. deny in production)
@Auth({ policies: { not: 'env:production' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Задавайте `cacheable: false` для пользовательских политик, чувствительных ко времени и частоте запросов.**
> По умолчанию `PolicyEngine` кэширует решения политик на 60 секунд, если
> не указано `policy.cacheable === false`. Встроенные фабрики временных окон и ограничений частоты запросов
> устанавливают `cacheable: false` автоматически; если пропустить этот параметр в пользовательской политике для пошаговой MFA или
> политике с ограничением по времени, истёкшая проверка сможет продолжать проходить до 60 секунд.

`or` / `evaluateAny` выполняются последовательно с коротким замыканием, как только одна из ветвей разрешает доступ;
`and` / `evaluateAll` запускают все ветви параллельно через `Promise.all` (короткое замыкание **не**
применяется).

## Семантика отказа {#failure-semantics}

`enforceMethodAuthorization` создаёт ошибку `TitanError` (`ErrorCode.FORBIDDEN`),
чьё свойство `message` равно `PolicyDecision.reason || 'Access denied by policy'`, и
HTTP-транспорт сериализует это сообщение напрямую в JSON-ответ HTTP `403`.
Делайте `PolicyDecision.reason` обобщённым и безопасным для вызывающих клиентов — никогда не помещайте в
`reason` внутреннюю диагностику, временные метки, секретные пороговые значения или состояние учётной записи.
Подробности для операторов размещайте в `PolicyDecision.metadata` и в вашем
журнале аудита (см. [Журнал аудита](./audit-trail.md)).

## Настройка для отдельных вызовов {#per-call-configuration}

Некоторые встроенные политики принимают параметры, специфичные для конкретной точки проверки.
`@Auth({ policies })` разрешает **строковые имена политик** по реестру
`PolicyEngine` — он не принимает встроенные объекты политик, —
поэтому зарегистрируйте параметризованную фабрику один раз при запуске,
а затем ссылайтесь на неё по имени, которое генерирует фабрика:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Каждая фабрика детерминированно формирует свойство `name` на основе переданных
аргументов (см. исходный код `BuiltInPolicies`), благодаря чему зарегистрированный
экземпляр и имя, передаваемое в `@Auth`, совпадают.

## См. также {#see-also}

- [Права доступа](./permissions.md) — более простая проверка только по правам,
  покрывающая около 80% сценариев.
- [Переопределения для пользователей](./overrides.md) — дополнительные разрешения
  поверх прав, полученных из ролей.
- [Журнал аудита](./audit-trail.md) — каждое решение политики
  записывается в журнал аудита вместе с причиной отказа.
