---
sidebar_position: 3
id: "uk/auth/abac-conditions"
slug: "/uk/docs/auth/abac-conditions"
title: "Умови ABAC"
description: "Обчислення контекстних політик доступу (часових вікон, IP-правил, обмежень частоти запитів, прапорців функціоналу та власних предикатів) за допомогою PolicyEngine і @Auth."
locale: "uk"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Умови ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` і `BuiltInPolicies` реалізовані в
`@omnitron-dev/titan/netron/auth`, тоді як декоратори `@Auth`, `@Public` і `@Service`
надаються пакетом `@omnitron-dev/titan/decorators`. Коли перевірки ролі та
дозволу недостатньо — коли доступ також залежить від того, **коли**,
**звідки** або **як давно пройшов автентифікацію** ініціатор виклику — зареєструйте
вбудовану або власну політику ABAC у `PolicyEngine`.

`PolicyDefinition` — це іменована асинхронна функція без побічних ефектів,
яка приймає `ExecutionContext` запиту та повертає `PolicyDecision`.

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

## Вбудовані політики {#built-in-policies}

`BuiltInPolicies` постачається з найпоширенішими шаблонами:

| Фабрика                                          | Згенерована назва політики / призначення                       |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Відхилити анонімні виклики                                     |
| `requireRole(role)`                              | Потрібна одна конкретна роль                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Комбінування кількох ролей                                     |
| `requirePermission(perm)`                        | Потрібен один конкретний дозвіл (із підтримкою символів підстановки) |
| `requireAnyPermission([…])`                      | Будь-який із перелічених                                       |
| `requirePermissionPattern(pattern)`              | Зіставлення дозволів ініціатора виклику за шаблоном із сегментними символами підстановки `*`, розділеними двокрапкою (`[^:]*`, максимум 5 символів підстановки; метасимволи регулярних виразів екрануються) |
| `requireResourceOwner()`                         | `auth.userId === resource.owner` (лише для ручного `ExecutionContext` через `policyEngine.evaluate()` — Netron RPC не заповнює `context.resource`) |
| `requireTimeWindow(start, end, tz?)`             | Часове вікно протягом доби (`cacheable: false`)                |
| `requireBusinessHours(config)`                   | Вікно робочих днів і годин (`cacheable: false`)                |
| `requireIP([…])` / `blockIP([…])`                | Списки дозволених (`ip:whitelist:...`) / заблокованих (`ip:blacklist:...`) IP-адрес |
| `requireIPRange(cidr)`                           | Дозволити виклики в межах блока CIDR                           |
| `requireAttribute(path, value)`                  | Зіставлення довільного шляху через крапку в `ExecutionContext` (наприклад, `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Область дії (scope) OAuth2/OIDC                                |
| `rateLimit(maxRequests, windowMs)`               | Обмеження частоти запитів у пам'яті на ініціатора виклику (`cacheable: false`) |
| `requireRateLimit(logger, config)`               | Налаштовуване обмеження частоти запитів із журналюванням через logger (`cacheable: false`) |
| `requireTenantIsolation()`                       | Інваріант мультитенантності: орендар актора === орендар ресурсу (лише для ручного `ExecutionContext` через `policyEngine.evaluate()` — Netron RPC не заповнює `context.resource`) |
| `requireEnvironment(env)`                        | Дозвіл лише в конкретному середовищі розгортання (лише для ручного `ExecutionContext` через `policyEngine.evaluate()` — Netron RPC не заповнює `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`             | Обмеження доступу за прапорцем функціоналу (`feature:<flag>:<enabled>`) |

## Власні політики {#custom-policies}

Власна політика — це звичайний об'єкт: зареєструйте її в
PolicyEngine і посилайтеся на неї за назвою з `@Auth`:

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

## Композиція {#composition}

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

> **Встановлюйте `cacheable: false` для власних політик, чутливих до часу та частоти запитів.**
> `PolicyEngine` за замовчуванням кешує рішення політик на 60 секунд, якщо
> не задано `policy.cacheable === false`. Вбудовані фабрики часових вікон і обмеження частоти
> встановлюють `cacheable: false` автоматично; якщо пропустити це значення у власній політиці підвищеної MFA-перевірки або
> обмеженій у часі політиці, прострочена перевірка продовжить проходити до 60 с.

`or` / `evaluateAny` виконується послідовно з передчасним завершенням, щойно одна з гілок надає дозвіл;
`and` / `evaluateAll` запускає всі гілки паралельно через `Promise.all` (вона **не** використовує передчасне завершення).

## Семантика відмов {#failure-semantics}

`enforceMethodAuthorization` формує `TitanError` (`ErrorCode.FORBIDDEN`),
у якому `message` дорівнює `PolicyDecision.reason || 'Access denied by policy'`, а
HTTP-транспорт серіалізує це повідомлення безпосередньо в JSON-відповідь HTTP `403`.
Залишайте `PolicyDecision.reason` узагальненим і безпечним для клієнтів — ніколи не додавайте
внутрішню діагностику, часові мітки, секретні порогові значення чи стан облікового запису в
`reason`. Деталі лише для операторів розміщуйте в `PolicyDecision.metadata` та у вашому
журналі аудиту (див. [Журнал аудиту](./audit-trail.md)).

## Налаштування для окремого виклику {#per-call-configuration}

Деякі з вбудованих політик приймають параметри, специфічні для конкретного обмеження доступу.
`@Auth({ policies })` розв'язує **рядки з назвами політик** за реєстром
`PolicyEngine` — він не приймає вбудовані об'єкти політик — тож зареєструйте
параметризовану фабрику один раз під час ініціалізації,
а потім посилайтеся на неї за назвою, яку генерує фабрика:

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

Кожна фабрика детерміновано формує своє поле `name` з переданих
аргументів (див. вихідний код `BuiltInPolicies`), тому зареєстрований
екземпляр і посилання в `@Auth` залишаються узгодженими.

## Дивіться також {#see-also}

- [Дозволи](./permissions.md) — простіший механізм перевірки лише за дозволами,
  який покриває ~80% випадків.
- [Індивідуальні перевизначення для користувачів](./overrides.md) — додаткові права
  поверх дозволів, успадкованих від ролей.
- [Журнал аудиту](./audit-trail.md) — рішення політик записуються в журнал аудиту
  через `auditLogger.logAuth(...)` (включно з причиною відмови),
  коли екземпляр `AuditLogger` передано до `PolicyEngine`.
