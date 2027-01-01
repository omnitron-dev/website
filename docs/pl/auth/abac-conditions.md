---
sidebar_position: 3
id: "pl/auth/abac-conditions"
slug: "/pl/docs/auth/abac-conditions"
title: "Warunki ABAC"
description: "Ewaluacja kontekstowych polityk dostępu (okna czasowe, reguły IP, limity żądań, flagi funkcji i niestandardowe predykaty) przy użyciu PolicyEngine i @Auth."
locale: "pl"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# Warunki ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` oraz `@Auth({ policies })`
są zaimplementowane i egzekwowane w `@omnitron-dev/titan/netron/auth`. Gdy samo
sprawdzenie roli i uprawnień nie wystarcza — gdy dostęp zależy również od tego,
**kiedy**, **skąd** lub **jak dawno temu uwierzytelniony** został wywołujący —
zarejestruj w `PolicyEngine` wbudowaną lub niestandardową politykę ABAC.

`PolicyDefinition` to nazwana, asynchroniczna, pozbawiona efektów ubocznych
funkcja, która przyjmuje obiekt `ExecutionContext` żądania i zwraca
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

## Wbudowane polityki {#built-in-policies}

`BuiltInPolicies` dostarcza najczęstsze warianty:

| Fabryka                                          | Generowana nazwa polityki / przeznaczenie                      |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Odrzucanie wywołań anonimowych                                 |
| `requireRole(role)`                               | Wymagana pojedyncza rola                                       |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Łączenie wielu ról                                             |
| `requirePermission(perm)`                         | Wymagane pojedyncze uprawnienie (z obsługą symboli wieloznacznych) |
| `requireAnyPermission([…])`                       | Dowolne z uprawnień                                            |
| `requirePermissionPattern(pattern)`               | Dopasowanie uprawnień wywołującego do wzorca glob/regex        |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Okno godzinowe w ciągu dnia (`cacheable: false`)               |
| `requireBusinessHours(config)`                    | Okno dni roboczych i godzin pracy (`cacheable: false`)         |
| `requireIP([…])` / `blockIP([…])`                 | Listy dozwolonych (`ip:whitelist:...`) / zablokowanych (`ip:blacklist:...`) adresów IP |
| `requireIPRange(cidr)`                            | Zezwalanie wywołującym z zakresu CIDR                          |
| `requireAttribute(path, value)`                   | Dopasowanie dowolnej ścieżki z kropkami względem `ExecutionContext` (np. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Zakres OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`                | Limit żądań w pamięci na wywołującego (`cacheable: false`)     |
| `requireRateLimit(logger, config)`                | Konfigurowalny limit żądań z obsługą loggera (`cacheable: false`) |
| `requireTenantIsolation()`                        | Niezmiennik multi-tenancy: tenant aktora === tenant zasobu     |
| `requireEnvironment(env)`                         | Zezwalanie wyłącznie w określonym środowisku wdrożeniowym      |
| `requireFeatureFlag(flag, enabled?)`              | Bramkowanie za pomocą flagi funkcji (`feature:<flag>:<enabled>`) |

## Niestandardowe polityki {#custom-policies}

Niestandardowa polityka to zwykły obiekt — zarejestruj ją w
PolicyEngine i odwołuj się do niej po nazwie z poziomu `@Auth`:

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

## Kompozycja {#composition}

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

> **Ustaw `cacheable: false` dla niestandardowych polityk wrażliwych na czas i limity żądań.**
> `PolicyEngine` domyślnie buforuje decyzje polityk przez 60 sekund, chyba że
> `policy.cacheable === false`. Wbudowane fabryki okien czasowych i limitów żądań
> ustawiają `cacheable: false` automatycznie; pominięcie tego ustawienia w niestandardowej
> polityce step-up MFA lub ograniczonej czasowo spowodowałoby, że wygasłe sprawdzenie
> nadal przechodziłoby pomyślnie nawet przez 60 s.

`or` / `evaluateAny` wykonuje ewaluację sekwencyjnie i kończy natychmiast (short-circuit), gdy tylko jedna z gałęzi zezwoli na dostęp;
`and` / `evaluateAll` uruchamia wszystkie gałęzie współbieżnie przez `Promise.all` (**nie** stosuje short-circuit).

## Semantyka błędów {#failure-semantics}

`enforceMethodAuthorization` tworzy wyjątek `TitanError` (`ErrorCode.FORBIDDEN`),
którego `message` ma wartość `PolicyDecision.reason || 'Access denied by policy'`, a
transport HTTP serializuje ten komunikat bezpośrednio do odpowiedzi JSON HTTP `403`.
Utrzymuj `PolicyDecision.reason` w formie ogólnej i bezpiecznej dla wywołujących — nigdy
nie umieszczaj w `reason` wewnętrznej diagnostyki, znaczników czasu, tajnych progów ani
stanu konta. Szczegóły przeznaczone wyłącznie dla operatorów umieszczaj w `PolicyDecision.metadata`
oraz w dzienniku audytu (zob. [Dziennik audytu](./audit-trail.md)).

## Konfiguracja dla wywołania {#per-call-configuration}

Kilka wbudowanych fabryk przyjmuje parametry specyficzne dla danej bramki.
`@Auth({ policies })` rozwiązuje **ciągi nazw polityk** w rejestrze
`PolicyEngine` — nie akceptuje obiektów polityk przekazanych bezpośrednio — więc
zarejestruj sparametryzowaną fabrykę raz podczas rozruchu aplikacji,
a następnie odwołuj się do niej po nazwie wygenerowanej przez fabrykę:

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

Każda fabryka wyprowadza swoje pole `name` deterministycznie na podstawie
argumentów (zob. kod źródłowy `BuiltInPolicies`), dzięki czemu zarejestrowana
instancja oraz odwołanie w `@Auth` pozostają zsynchronizowane.

## Zobacz także {#see-also}

- [Uprawnienia](./permissions.md) — prostsza bramka oparta wyłącznie na uprawnieniach,
  pokrywająca ~80% przypadków.
- [Nadpisania dla użytkowników](./overrides.md) — dodatkowe nadania ponad uprawnienia
  wynikające z ról.
- [Dziennik audytu](./audit-trail.md) — każda decyzja polityki jest rejestrowana
  w dzienniku audytu wraz z powodem odmowy.
