---
sidebar_position: 3
id: "pl/auth/abac-conditions"
slug: "/pl/docs/auth/abac-conditions"
title: "Warunki ABAC"
description: "Oceniaj kontekstowe polityki dostępu (okna czasowe, reguły IP, limity żądań, flagi funkcji i niestandardowe predykaty) za pomocą PolicyEngine oraz @Auth."
locale: "pl"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Warunki ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` oraz `@Auth({ policies })`
są zaimplementowane i egzekwowane w `@omnitron-dev/titan/netron/auth`. Gdy samo sprawdzenie
roli i uprawnień nie wystarcza — gdy dostęp zależy również od tego, **kiedy**,
**skąd** lub **jak dawno uwierzytelniony** został wywołujący — zarejestruj
wbudowaną lub niestandardową politykę ABAC w `PolicyEngine`.

`PolicyDefinition` to nazwana, asynchroniczna i wolna od efektów ubocznych
funkcja, która przyjmuje `ExecutionContext` żądania i zwraca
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

## Polityki wbudowane {#built-in-policies}

`BuiltInPolicies` dostarcza typowe warianty:

| Fabryka                                          | Generowana nazwa polityki / przeznaczenie                      |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Odrzucanie anonimowych wywołujących                            |
| `requireRole(role)`                               | Wymagana pojedyncza rola                                       |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Łączenie wielu ról                                             |
| `requirePermission(perm)`                         | Wymagane pojedyncze uprawnienie (z obsługą symboli wieloznacznych) |
| `requireAnyPermission([…])`                       | Dowolne z podanych uprawnień                                   |
| `requirePermissionPattern(pattern)`               | Dopasowanie uprawnień wywołującego do wzorca glob/regex        |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Okno godzinowe w ciągu dnia (`cacheable: false`)               |
| `requireBusinessHours(config)`                    | Okno dni i godzin roboczych (`cacheable: false`)               |
| `requireIP([…])` / `blockIP([…])`                 | Listy dozwolonych (`ip:whitelist:...`) i blokowanych (`ip:blacklist:...`) adresów IP |
| `requireIPRange(cidr)`                            | Zezwalanie wywołującym z określonego bloku CIDR                |
| `requireAttribute(path, value)`                   | Dopasowanie dowolnej ścieżki kropkowej w `ExecutionContext` (np. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Zakres OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`                | Limit żądań w pamięci na wywołującego (`cacheable: false`)     |
| `requireRateLimit(logger, config)`                | Konfigurowalny limit żądań oparty na loggerze (`cacheable: false`) |
| `requireTenantIsolation()`                        | Niezmiennik wielodostępności: tenant aktora === tenant zasobu  |
| `requireEnvironment(env)`                         | Zezwalanie na dostęp wyłącznie w konkretnym środowisku wdrożeniowym |
| `requireFeatureFlag(flag, enabled?)`              | Bramkowanie za pomocą flagi funkcji (`feature:<flag>:<enabled>`) |

## Polityki niestandardowe {#custom-policies}

Polityka niestandardowa to zwykły obiekt — zarejestruj ją w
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
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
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

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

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

> **Ustaw `cacheable: false` dla niestandardowych polityk wrażliwych na czas i liczbę żądań.**
> `PolicyEngine` domyślnie buforuje decyzje polityk przez 60 sekund, chyba że
> `policy.cacheable === false`. Wbudowane fabryki okien czasowych i limitów żądań
> automatycznie ustawiają `cacheable: false`; pominięcie tej opcji w niestandardowej polityce
> uwierzytelniania wieloskładnikowego (step-up MFA) lub polityce ograniczonej czasowo mogłoby sprawić,
> że wygasłe sprawdzenie nadal będzie przechodzić pozytywnie nawet przez 60 s.

Silnik przerywa ewaluację (short-circuit) na pierwszej rozstrzygającej gałęzi — AND
kończy się niepowodzeniem, gdy tylko jeden liść odmówi dostępu, a OR kończy się sukcesem,
gdy tylko jeden liść na niego zezwoli.

## Semantyka błędów {#failure-semantics}

`PolicyDecision.reason` jest zapisywane w dzienniku audytu obok
decyzji `false`, dzięki czemu operator widzi, która bramka odmówiła dostępu
i dlaczego. Udostępniaj ten powód administratorom za pośrednictwem interfejsu dziennika audytu
(zob. [Ślad audytu](./audit-trail.md)); nigdy nie zwracaj go wywołującemu —
stanowi to wyciek informacji.

## Konfiguracja dla pojedynczego wywołania {#per-call-configuration}

Kilka polityk wbudowanych przyjmuje parametry specyficzne dla danej bramki.
`@Auth({ policies })` rozwiązuje **ciągi znaków z nazwami polityk** w rejestrze
`PolicyEngine` i nie akceptuje obiektów polityk przekazywanych bezpośrednio.
Należy więc jednokrotnie zarejestrować sparametryzowaną fabrykę podczas uruchamiania aplikacji,
a następnie odwoływać się do niej po nazwie wygenerowanej przez tę fabrykę:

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

Każda fabryka wyprowadza swoje `name` deterministycznie ze swoich
argumentów (zob. kod źródłowy `BuiltInPolicies`), dzięki czemu zarejestrowana
instancja i odwołanie w `@Auth` pozostają spójne.

## Zobacz także {#see-also}

- [Uprawnienia](./permissions.md) — prostsza bramka oparta wyłącznie na uprawnieniach,
  pokrywająca ok. 80% przypadków.
- [Nadpisania dla użytkowników](./overrides.md) — dodatkowe nadania uprawnień
  ponad te wynikające z ról.
- [Ślad audytu](./audit-trail.md) — każda decyzja polityki jest
  rejestrowana w audycie wraz z powodem odmowy.
