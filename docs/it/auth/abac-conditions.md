---
sidebar_position: 3
id: "it/auth/abac-conditions"
slug: "/it/docs/auth/abac-conditions"
title: "Condizioni ABAC"
description: "Valuta policy di accesso contestuali (finestre temporali, regole IP, rate limit, feature flag e predicati personalizzati) con PolicyEngine e @Auth."
locale: "it"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Condizioni ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` e `BuiltInPolicies` sono implementati in
`@omnitron-dev/titan/netron/auth`, mentre i decoratori `@Auth`, `@Public` e `@Service`
provengono da `@omnitron-dev/titan/decorators`. Quando un controllo su ruolo
+ permesso non è sufficiente — ovvero quando l'accesso dipende anche da **quando**,
**dove** o **quanto recentemente** il chiamante si è autenticato — registra una
policy ABAC integrata o personalizzata su `PolicyEngine`.

Una `PolicyDefinition` è una funzione asincrona con nome, priva di effetti collaterali,
che riceve l'`ExecutionContext` della richiesta e restituisce
una `PolicyDecision`.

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

`BuiltInPolicies` fornisce le varianti più comuni:

| Factory                                          | Nome della policy generata / scopo                             |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rifiuta chiamanti anonimi                                      |
| `requireRole(role)`                               | Richiede un singolo ruolo                                      |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combina più ruoli                                              |
| `requirePermission(perm)`                         | Richiede un singolo permesso (supporta i caratteri jolly)      |
| `requireAnyPermission([…])`                       | Almeno uno tra quelli indicati                                 |
| `requirePermissionPattern(pattern)`               | Confronta i permessi del chiamante con caratteri jolly `*` per segmento delimitati da due punti (`[^:]*`, massimo 5 caratteri jolly; i metacaratteri regex vengono sottoposti a escape) |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (solo con `ExecutionContext` manuale tramite `policyEngine.evaluate()` — Netron RPC non popola `context.resource`) |
| `requireTimeWindow(start, end, tz?)`              | Finestra oraria giornaliera (`cacheable: false`)                |
| `requireBusinessHours(config)`                    | Finestra di giorni e orari lavorativi (`cacheable: false`)     |
| `requireIP([…])` / `blockIP([…])`                 | Liste IP consentiti (`ip:whitelist:...`) / bloccati (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Consente i chiamanti all'interno di un blocco CIDR             |
| `requireAttribute(path, value)`                   | Confronto su percorso puntato arbitrario nell'`ExecutionContext` (ad es. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Scope OAuth2/OIDC                                              |
| `rateLimit(maxRequests, windowMs)`                | Rate limit in memoria per chiamante (`cacheable: false`)       |
| `requireRateLimit(logger, config)`                | Rate limit configurabile supportato da logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invariante multi-tenant: tenant dell'attore === tenant della risorsa (solo con `ExecutionContext` manuale tramite `policyEngine.evaluate()` — Netron RPC non popola `context.resource`) |
| `requireEnvironment(env)`                         | Consente l'accesso solo in uno specifico ambiente di deploy (solo con `ExecutionContext` manuale tramite `policyEngine.evaluate()` — Netron RPC non popola `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`              | Abilitazione subordinata a un feature flag (`feature:<flag>:<enabled>`) |

## Policy personalizzate {#custom-policies}

Una policy personalizzata è un semplice oggetto — registrala su
PolicyEngine e riferisciti ad essa per nome da `@Auth`:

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

## Composizione {#composition}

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

> **Imposta `cacheable: false` sulle policy personalizzate sensibili al tempo e alla frequenza.**
> `PolicyEngine` memorizza in cache le decisioni delle policy per 60 secondi per impostazione predefinita, a meno che
> `policy.cacheable === false`. Le factory integrate per finestre temporali e rate limit
> impostano automaticamente `cacheable: false`; ometterlo su una policy personalizzata di step-up MFA o
> vincolata al tempo consentirebbe a una verifica scaduta di continuare a essere superata fino a 60 secondi.

`or` / `evaluateAny` esegue la valutazione in sequenza con short-circuit appena un ramo consente l'accesso;
`and` / `evaluateAll` esegue tutti i rami in parallelo tramite `Promise.all` (**non** esegue
short-circuit).

## Semantica dei fallimenti {#failure-semantics}

`enforceMethodAuthorization` costruisce un `TitanError` (`ErrorCode.FORBIDDEN`)
il cui `message` è `PolicyDecision.reason || 'Access denied by policy'`, e
il trasporto HTTP serializza tale messaggio direttamente nella risposta JSON
HTTP `403`. Mantieni `PolicyDecision.reason` generico e sicuro per i chiamanti — non inserire mai
diagnostica interna, timestamp, soglie segrete o stato dell'account in
`reason`. Inserisci i dettagli riservati agli operatori in `PolicyDecision.metadata` e nel tuo
audit log (vedi [Registro di audit](./audit-trail.md)).

## Configurazione per chiamata {#per-call-configuration}

Alcune factory integrate accettano parametri specifici per il controllo.
`@Auth({ policies })` risolve **stringhe con i nomi delle policy** rispetto al
registro di `PolicyEngine` — non accetta oggetti policy inline — quindi registra la factory parametrizzata una sola volta al bootstrap,
poi fai riferimento ad essa tramite il nome generato dalla factory:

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

Ogni factory deriva il proprio `name` in modo deterministico dai suoi
argomenti (vedi il sorgente di `BuiltInPolicies`), in modo che l'istanza
registrata e il riferimento in `@Auth` restino sincronizzati.

## Vedi anche {#see-also}

- [Permessi](./permissions.md) — il controllo più semplice basato solo sui
  permessi che copre circa l'80% dei casi.
- [Override per utente](./overrides.md) — concessioni aggiuntive in
  aggiunta ai permessi derivati dai ruoli.
- [Registro di audit](./audit-trail.md) — le decisioni delle policy vengono
  registrate nell'audit log tramite `auditLogger.logAuth(...)` (incluso il motivo
  del rifiuto) quando viene fornita un'istanza di `AuditLogger` a
  `PolicyEngine`.
