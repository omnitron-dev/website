---
sidebar_position: 3
id: "pl/auth/abac-conditions"
slug: "/pl/docs/auth/abac-conditions"
title: "Warunki ABAC"
description: "Oceniaj kontekstowe polityki dostępu (okna czasowe, reguły IP, limity żądań, flagi funkcji i własne predykaty) za pomocą PolicyEngine i @Auth."
locale: "pl"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Warunki ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` oraz `BuiltInPolicies` są zaimplementowane w
`@omnitron-dev/titan/netron/auth`, natomiast dekoratory `@Auth`, `@Public` i
`@Service` pochodzą z `@omnitron-dev/titan/decorators`. Gdy samo sprawdzanie
ról i uprawnień nie wystarcza — gdy dostęp zależy również od tego, **kiedy**,
**skąd** lub **jak niedawno** wywołujący się uwierzytelnił — dodaj wbudowaną
lub niestandardową politykę ABAC do `PolicyEngine`.

`PolicyDefinition` to nazwana, asynchroniczna i pozbawiona efektów ubocznych
funkcja, która przyjmuje `ExecutionContext` żądania i zwraca `PolicyDecision`.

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

## Wbudowane polityki {#built-in-policies}

`BuiltInPolicies` udostępnia najpopularniejsze wzorce:

| Funkcja wytwórcza                                | Generowana nazwa polityki / przeznaczenie                      |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Odrzucaj anonimowych wywołujących                              |
| `requireRole(role)`                              | Wymagana pojedyncza rola                                       |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Łączenie wielu ról                                             |
| `requirePermission(perm)`                        | Wymagane pojedyncze uprawnienie (z obsługą symboli wieloznacznych) |
| `requireAnyPermission([…])`                      | Dowolne z podanych uprawnień                                   |
| `requirePermissionPattern(pattern)`              | Dopasowanie uprawnień wywołującego do segmentów oddzielonych dwukropkiem z symbolem wieloznacznym `*` (`[^:]*`, maks. 5 symboli wieloznacznych; metaznaki wyrażeń regularnych są poprzedzane znakiem ucieczki) |
| `requireResourceOwner()`                         | `auth.userId === resource.owner` (wyłącznie dla ręcznie utworzonego `ExecutionContext` przez `policyEngine.evaluate()` — Netron RPC nie wypełnia `context.resource`) |
| `requireTimeWindow(start, end, tz?)`             | Okno pory dnia (`cacheable: false`)                            |
| `requireBusinessHours(config)`                   | Okno dni i godzin roboczych (`cacheable: false`)               |
| `requireIP([…])` / `blockIP([…])`                | Listy dozwolonych (`ip:whitelist:...`) i blokowanych (`ip:blacklist:...`) adresów IP |
| `requireIPRange(cidr)`                           | Zezwalanie wywołującym z zakresu CIDR                          |
| `requireAttribute(path, value)`                  | Dopasowanie dowolnej ścieżki z kropkami względem `ExecutionContext` (np. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Zakres OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`               | Limit żądań w pamięci dla pojedynczego wywołującego (`cacheable: false`) |
| `requireRateLimit(logger, config)`               | Konfigurowalny limit żądań z obsługą loggera (`cacheable: false`) |
| `requireTenantIsolation()`                       | Niezmiennik wielodostępności (multi-tenant): najemca podmiotu === najemca zasobu (wyłącznie dla ręcznie utworzonego `ExecutionContext` przez `policyEngine.evaluate()` — Netron RPC nie wypełnia `context.resource`) |
| `requireEnvironment(env)`                        | Zezwalanie wyłącznie w określonym środowisku wdrożeniowym (wyłącznie dla ręcznie utworzonego `ExecutionContext` przez `policyEngine.evaluate()` — Netron RPC nie wypełnia `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`             | Ograniczenie dostępu flagą funkcji (`feature:<flag>:<enabled>`) |

## Polityki niestandardowe {#custom-policies}

Polityka niestandardowa to zwykły obiekt — dodaj ją do rejestru PolicyEngine
i odwołuj się do niej po nazwie z poziomu `@Auth`:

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

## Kompozycja {#composition}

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

> **Ustawiaj `cacheable: false` w niestandardowych politykach wrażliwych na czas i liczbę żądań.**
> `PolicyEngine` domyślnie buforuje decyzje polityk przez 60 sekund, chyba że
> `policy.cacheable === false`. Wbudowane funkcje wytwórcze okien czasowych
> i limitów żądań ustawiają `cacheable: false` automatycznie; pominięcie tej
> opcji we własnej polityce podniesionego uwierzytelniania (step-up MFA) lub
> polityce ograniczonej czasowo sprawiłoby, że wygasła weryfikacja przechodziłaby
> jeszcze nawet przez 60 s.

`or` / `evaluateAny` działa sekwencyjnie z leniwym wyliczaniem (short-circuit)
i kończy się natychmiast, gdy dowolna gałąź zezwoli na dostęp; `and` /
`evaluateAll` uruchamia wszystkie gałęzie równolegle przez `Promise.all` (**nie**
przerywa działania przy pierwszym wyniku).

## Semantyka błędów {#failure-semantics}

`enforceMethodAuthorization` tworzy wyjątek `TitanError` (`ErrorCode.FORBIDDEN`),
którego pole `message` ma wartość
`PolicyDecision.reason || 'Access denied by policy'`, a warstwa transportu HTTP
serializuje ten komunikat wprost do odpowiedzi JSON HTTP `403`. Utrzymuj wartość
`PolicyDecision.reason` ogólną i bezpieczną dla wywołujących — nigdy nie
umieszczaj w polu `reason` wewnętrznej diagnostyki, znaczników czasu, tajnych
progów ani stanu konta. Szczegóły przeznaczone wyłącznie dla operatorów
umieszczaj w `PolicyDecision.metadata` oraz w dzienniku audytu (zobacz
[Dziennik audytu](./audit-trail.md)).

## Konfiguracja dla poszczególnych wywołań {#per-call-configuration}

Kilka wbudowanych polityk przyjmuje parametry specyficzne dla danej bramki.
`@Auth({ policies })` wyszukuje **ciągi znaków z nazwami polityk** w rejestrze
`PolicyEngine` — nie przyjmuje obiektów polityk przekazywanych w miejscu użycia.
Z tego względu umieść sparametryzowaną funkcję wytwórczą w rejestrze raz podczas
uruchamiania aplikacji, a następnie odwołuj się do niej po generowanej przez nią
nazwie:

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

Każda funkcja wytwórcza wyznacza pole `name` deterministycznie na podstawie
swoich argumentów (zobacz kod źródłowy `BuiltInPolicies`), dzięki czemu wpis w
rejestrze i odwołanie w `@Auth` pozostają ze sobą zsynchronizowane.

## Zobacz też {#see-also}

- [Uprawnienia](./permissions.md) — prostsza bramka oparta wyłącznie na
  uprawnieniach, która pokrywa ~80% przypadków.
- [Nadpisania dla użytkowników](./overrides.md) — dodatkowe nadania ponad
  uprawnieniami wynikającymi z ról.
- [Dziennik audytu](./audit-trail.md) — decyzje polityk są zapisywane w
  dzienniku audytu za pomocą `auditLogger.logAuth(...)` (włącznie z powodem
  odmowy), gdy do `PolicyEngine` zostanie przekazana instancja `AuditLogger`.
