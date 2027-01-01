---
sidebar_position: 3
id: "it/auth/abac-conditions"
slug: "/it/docs/auth/abac-conditions"
title: "Condizioni ABAC"
description: "Valuta le policy di accesso contestuali (finestre temporali, regole IP, rate limit, feature flag e predicati personalizzati) con PolicyEngine e @Auth."
locale: "it"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# Condizioni ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` e `@Auth({ policies })`
sono implementati e applicati in `@omnitron-dev/titan/netron/auth`. Quando un
controllo basato su ruolo e permesso non è sufficiente — ovvero quando l'accesso
dipende anche da **quando**, **dove** o **quanto di recente sia stato autenticato**
il chiamante — registra una policy ABAC integrata o personalizzata su `PolicyEngine`.

Una `PolicyDefinition` è una funzione asincrona, dotata di nome e priva di effetti
collaterali che riceve l'`ExecutionContext` della richiesta e restituisce una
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

## Policy integrate {#built-in-policies}

`BuiltInPolicies` fornisce le configurazioni più comuni:

| Factory                                          | Nome della policy generata / scopo                                |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rifiuta i chiamanti anonimi                                       |
| `requireRole(role)`                               | Singolo ruolo richiesto                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combina più ruoli                                          |
| `requirePermission(perm)`                         | Singolo permesso richiesto (con supporto wildcard)                     |
| `requireAnyPermission([…])`                       | Almeno uno tra quelli elencati                                                          |
| `requirePermissionPattern(pattern)`               | Confronta i permessi del chiamante con un pattern glob/regex           |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | Finestra oraria giornaliera (`cacheable: false`)                         |
| `requireBusinessHours(config)`                    | Finestra di giorni e orari lavorativi (`cacheable: false`)               |
| `requireIP([…])` / `blockIP([…])`                 | Elenchi IP consentiti (`ip:whitelist:...`) / bloccati (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Consente i chiamanti all'interno di un blocco CIDR                               |
| `requireAttribute(path, value)`                   | Corrispondenza arbitraria tramite percorso puntato su `ExecutionContext` (ad es. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Scope OAuth2/OIDC                                                |
| `rateLimit(maxRequests, windowMs)`                | Rate limit in memoria per chiamante (`cacheable: false`)            |
| `requireRateLimit(logger, config)`                | Rate limit configurabile basato su logger (`cacheable: false`)      |
| `requireTenantIsolation()`                        | Invariante multi-tenant: tenant dell'attore === tenant della risorsa    |
| `requireEnvironment(env)`                         | Consente l'accesso solo in uno specifico ambiente di deploy                     |
| `requireFeatureFlag(flag, enabled?)`              | Protezione tramite feature flag (`feature:<flag>:<enabled>`)         |

## Policy personalizzate {#custom-policies}

Una policy personalizzata è un semplice oggetto: registrala su
PolicyEngine e fai riferimento ad essa per nome da `@Auth`:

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

## Composizione {#composition}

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

> **Imposta `cacheable: false` sulle policy personalizzate sensibili al tempo e alla frequenza.**
> `PolicyEngine` memorizza nella cache le decisioni delle policy per 60 secondi
> per impostazione predefinita, a meno che `policy.cacheable === false`. Le factory
> integrate per le finestre temporali e il rate limit impostano automaticamente
> `cacheable: false`; ometterlo in una policy personalizzata di step-up MFA o con
> vincoli temporali consentirebbe a una verifica scaduta di continuare a essere
> superata fino a 60s.

`or` / `evaluateAny` applica lo short-circuit in modo sequenziale non appena un ramo
consente l'accesso; `and` / `evaluateAll` esegue tutti i rami in parallelo tramite
`Promise.all` (**non** applica lo short-circuit).

## Semantica dei fallimenti {#failure-semantics}

`enforceMethodAuthorization` costruisce un `TitanError` (`ErrorCode.FORBIDDEN`)
il cui `message` è `PolicyDecision.reason || 'Access denied by policy'`, e il
trasporto HTTP serializza direttamente tale messaggio nella risposta JSON HTTP `403`.
Mantieni `PolicyDecision.reason` generico e sicuro per i chiamanti: non inserire mai
informazioni diagnostiche interne, timestamp, soglie segrete o stato dell'account in
`reason`. Inserisci i dettagli riservati agli operatori in `PolicyDecision.metadata`
e nel tuo registro di audit (vedi [Registro di audit](./audit-trail.md)).

## Configurazione per singola chiamata {#per-call-configuration}

Alcune delle policy integrate accettano parametri specifici per il punto di controllo.
`@Auth({ policies })` risolve **stringhe con il nome della policy** rispetto al
registro di `PolicyEngine` — non accetta oggetti policy inline — quindi registra la
factory parametrizzata una sola volta al bootstrap, poi fai riferimento ad essa tramite
il nome generato dalla factory:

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

Ogni factory deriva il proprio `name` in modo deterministico dai suoi argomenti
(vedi il codice sorgente di `BuiltInPolicies`), in modo che l'istanza registrata e
il riferimento in `@Auth` rimangano sincronizzati.

## Vedi anche {#see-also}

- [Permessi](./permissions.md) — il controllo più semplice basato solo
  sui permessi che copre circa l'80% dei casi.
- [Override per utente](./overrides.md) — concessioni aggiuntive oltre
  ai permessi derivati dal ruolo.
- [Registro di audit](./audit-trail.md) — ogni decisione della policy viene
  registrata nel log di audit con il motivo del rifiuto.
