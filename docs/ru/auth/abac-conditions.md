---
sidebar_position: 3
id: "ru/auth/abac-conditions"
slug: "/ru/docs/auth/abac-conditions"
title: "Условия ABAC"
description: "Оценка контекстных политик доступа (временных окон, правил IP, ограничений частоты запросов, фича-флагов и пользовательских предикатов) с помощью PolicyEngine и @Auth."
locale: "ru"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Условия ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` и `BuiltInPolicies` реализованы в
`@omnitron-dev/titan/netron/auth`, а декораторы `@Auth`, `@Public` и `@Service`
предоставляются модулем `@omnitron-dev/titan/decorators`. Когда проверки роли
и разрешений недостаточно — например, если доступ также зависит от того,
**когда**, **откуда** или **как давно прошёл аутентификацию** вызывающий
клиент, — зарегистрируйте встроенную или пользовательскую политику ABAC в
`PolicyEngine`.

`PolicyDefinition` — это именованная асинхронная функция без побочных эффектов,
которая принимает `ExecutionContext` запроса и возвращает `PolicyDecision`.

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

`BuiltInPolicies` содержит распространённые готовые шаблоны:

| Фабрика                                          | Формируемое имя политики / назначение                          |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Отклонять анонимных вызывающих клиентов                        |
| `requireRole(role)`                              | Требуется одна указанная роль                                  |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбинирование нескольких ролей                                |
| `requirePermission(perm)`                        | Требуется одно разрешение (с поддержкой масок)                 |
| `requireAnyPermission([…])`                      | Хотя бы одно из разрешений                                     |
| `requirePermissionPattern(pattern)`              | Сопоставление разрешений вызывающего клиента с шаблонами сегментов с маской `*`, разделёнными двоеточием (`[^:]*`, максимум 5 масок; спецсимволы регулярных выражений экранируются) |
| `requireResourceOwner()`                         | `auth.userId === resource.owner` (только при ручной передаче `ExecutionContext` через `policyEngine.evaluate()` — Netron RPC не заполняет `context.resource`) |
| `requireTimeWindow(start, end, tz?)`             | Временное окно в течение суток (`cacheable: false`)            |
| `requireBusinessHours(config)`                   | Рабочие дни и часы (`cacheable: false`)                        |
| `requireIP([…])` / `blockIP([…])`                | Списки разрешённых (`ip:whitelist:...`) и заблокированных (`ip:blacklist:...`) IP-адресов |
| `requireIPRange(cidr)`                           | Разрешать запросы из указанного диапазона CIDR                 |
| `requireAttribute(path, value)`                  | Проверка произвольного пути с разделителями-точками в `ExecutionContext` (например, `auth.metadata.tier`) на равенство `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Область действия (scope) OAuth2/OIDC                           |
| `rateLimit(maxRequests, windowMs)`               | Ограничение частоты запросов в памяти на каждого вызывающего клиента (`cacheable: false`) |
| `requireRateLimit(logger, config)`               | Настраиваемое ограничение частоты запросов с поддержкой логгера (`cacheable: false`) |
| `requireTenantIsolation()`                       | Инвариант мультитенантности: тенант субъекта === тенанту ресурса (только при ручной передаче `ExecutionContext` через `policyEngine.evaluate()` — Netron RPC не заполняет `context.resource`) |
| `requireEnvironment(env)`                        | Разрешать доступ только в определённой среде развёртывания (только при ручной передаче `ExecutionContext` через `policyEngine.evaluate()` — Netron RPC не заполняет `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`             | Ограничение доступа с помощью фича-флага (`feature:<flag>:<enabled>`) |

## Пользовательские политики {#custom-policies}

Пользовательская политика представляет собой обычный объект — зарегистрируйте
её в PolicyEngine и укажите по имени в `@Auth`:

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

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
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

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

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

> **Устанавливайте `cacheable: false` для пользовательских политик, чувствительных ко времени и частоте запросов.**
> По умолчанию `PolicyEngine` кэширует решения политик на 60 секунд, если
> только не задано `policy.cacheable === false`. Встроенные фабрики временных
> окон и ограничений частоты запросов устанавливают `cacheable: false`
> автоматически; если опустить этот параметр в пользовательской политике
> пошаговой MFA или политике с ограничением по времени, истёкшая проверка
> сможет продолжать проходить в течение до 60 секунд.

`or` / `evaluateAny` выполняются последовательно с коротким замыканием, как
только одна из ветвей разрешает доступ; `and` / `evaluateAll` запускают все
ветви параллельно через `Promise.all` (короткое замыкание **не** применяется).

## Семантика отказов {#failure-semantics}

`enforceMethodAuthorization` создаёт ошибку `TitanError` (`ErrorCode.FORBIDDEN`),
в которой `message` равно `PolicyDecision.reason || 'Access denied by policy'`, а
HTTP-транспорт сериализует это сообщение непосредственно в JSON-ответ HTTP `403`.
Оставляйте `PolicyDecision.reason` общим и безопасным для вызывающих клиентов —
никогда не помещайте в `reason` внутреннюю диагностику, временные метки,
секретные пороговые значения или состояние учётной записи. Подробности,
предназначенные только для операторов, записывайте в `PolicyDecision.metadata`
и в журнал аудита (см. [Журнал аудита](./audit-trail.md)).

## Настройка на уровне отдельного вызова {#per-call-configuration}

Некоторые встроенные фабрики принимают параметры, специфичные для конкретной
проверки доступа. `@Auth({ policies })` разрешает **строки с именами политик**
по реестру `PolicyEngine` — встроенные объекты политик напрямую не
принимаются — поэтому зарегистрируйте параметризованную фабрику один раз при
запуске приложения, а затем используйте имя, которое формирует эта фабрика:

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

Каждая фабрика детерминированно вычисляет своё `name` из переданных
аргументов (подробнее см. исходный код `BuiltInPolicies`), поэтому
зарегистрированный экземпляр политики и её имя в декораторе `@Auth`
всегда согласованы.

## См. также {#see-also}

- [Разрешения](./permissions.md) — более простая проверка только по
  разрешениям, покрывающая ~80% сценариев.
- [Индивидуальные переопределения для пользователей](./overrides.md) —
  дополнительные права поверх разрешений, унаследованных от ролей.
- [Журнал аудита](./audit-trail.md) — решения политик фиксируются в журнале
  аудита через `auditLogger.logAuth(...)` (включая причину отказа), когда в
  `PolicyEngine` передан экземпляр `AuditLogger`.
