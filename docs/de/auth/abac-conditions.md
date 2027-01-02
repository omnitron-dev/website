---
sidebar_position: 3
id: "de/auth/abac-conditions"
slug: "/de/docs/auth/abac-conditions"
title: "ABAC-Bedingungen"
description: "Kontextabhängige Zugriffsrichtlinien (Zeitfenster, IP-Regeln, Rate-Limits, Feature-Flags und benutzerdefinierte Prädikate) mit PolicyEngine und @Auth auswerten."
locale: "de"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# ABAC-Bedingungen {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` und `BuiltInPolicies` sind in
`@omnitron-dev/titan/netron/auth` implementiert, während die Dekoratoren `@Auth`,
`@Public` und `@Service` aus `@omnitron-dev/titan/decorators` stammen. Wenn eine
Überprüfung von Rolle + Berechtigung nicht ausreicht — wenn der Zugriff also auch
davon abhängt, **wann**, **wo** oder **wie kürzlich** sich der Aufrufer
authentifiziert hat —, registrieren Sie eine integrierte oder benutzerdefinierte
ABAC-Richtlinie in der `PolicyEngine`.

Eine `PolicyDefinition` ist eine benannte, asynchrone, seiteneffektfreie
Funktion, die den `ExecutionContext` der Anfrage entgegennimmt und eine
`PolicyDecision` zurückgibt.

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

## Integrierte Richtlinien {#built-in-policies}

`BuiltInPolicies` stellt die gängigen Varianten bereit:

| Factory                                          | Generierter Richtlinienname / Zweck                                |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Anonyme Aufrufer ablehnen                                       |
| `requireRole(role)`                               | Einzelne Rolle erforderlich                                            |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Mehrere Rollen kombinieren                                          |
| `requirePermission(perm)`                         | Einzelne Berechtigung erforderlich (Wildcard-fähig)                     |
| `requireAnyPermission([…])`                       | Mindestens eine der angegebenen Berechtigungen (Any-of)                 |
| `requirePermissionPattern(pattern)`               | Berechtigungen des Aufrufers gegen durch Doppelpunkte getrennte `*`-Segment-Wildcards abgleichen (`[^:]*`, max. 5 Wildcards; Regex-Metazeichen werden maskiert) |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (nur manueller `ExecutionContext` über `policyEngine.evaluate()` — Netron RPC befüllt `context.resource` nicht) |
| `requireTimeWindow(start, end, tz?)`              | Tageszeitfenster (`cacheable: false`)                         |
| `requireBusinessHours(config)`                    | Geschäftszeiten- und Werktagsfenster (`cacheable: false`)               |
| `requireIP([…])` / `blockIP([…])`                 | IP-Zulassungslisten (`ip:whitelist:...`) / IP-Sperrlisten (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Aufrufer innerhalb eines CIDR-Blocks zulassen                               |
| `requireAttribute(path, value)`                   | Beliebiger Punkt-Pfad-Abgleich gegen den `ExecutionContext` (z. B. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC-Scope                                                |
| `rateLimit(maxRequests, windowMs)`                | In-Memory-Rate-Limit pro Aufrufer (`cacheable: false`)            |
| `requireRateLimit(logger, config)`                | Logger-gestütztes, konfigurierbares Rate-Limit (`cacheable: false`)      |
| `requireTenantIsolation()`                        | Mandanten-Invariante: Mandant des Akteurs === Mandant der Ressource (nur manueller `ExecutionContext` über `policyEngine.evaluate()` — Netron RPC befüllt `context.resource` nicht) |
| `requireEnvironment(env)`                         | Nur in einer bestimmten Deployment-Umgebung zulassen (nur manueller `ExecutionContext` über `policyEngine.evaluate()` — Netron RPC befüllt `context.environment.env` nicht) |
| `requireFeatureFlag(flag, enabled?)`              | Zugriff hinter einem Feature-Flag absichern (`feature:<flag>:<enabled>`)         |

## Benutzerdefinierte Richtlinien {#custom-policies}

Eine benutzerdefinierte Richtlinie ist ein einfaches Objekt — registrieren Sie
sie in der PolicyEngine und referenzieren Sie sie über ihren Namen in `@Auth`:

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

## Komposition {#composition}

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

> **Setzen Sie `cacheable: false` bei zeit- und ratensensitiven benutzerdefinierten Richtlinien.**
> `PolicyEngine` speichert Richtlinienentscheidungen standardmäßig 60 Sekunden lang im Cache,
> sofern nicht `policy.cacheable === false` gesetzt ist. Integrierte Zeitfenster- und
> Rate-Limit-Factories setzen `cacheable: false` automatisch; wenn Sie dies bei einer
> benutzerdefinierten Step-up-MFA- oder zeitlich begrenzten Richtlinie weglassen, würde eine
> abgelaufene Prüfung bis zu 60s lang weiterhin erfolgreich durchlaufen.

`or` / `evaluateAny` bricht sequenziell ab (Short-Circuit), sobald ein Zweig den Zugriff erlaubt;
`and` / `evaluateAll` führt alle Zweige gleichzeitig über `Promise.all` aus (hier erfolgt
**kein** Short-Circuit).

## Fehlersemantik {#failure-semantics}

`enforceMethodAuthorization` erstellt einen `TitanError` (`ErrorCode.FORBIDDEN`),
dessen `message` gleich `PolicyDecision.reason || 'Access denied by policy'` ist, und
der HTTP-Transport serialisiert diese Meldung direkt in die JSON-Antwort mit dem
HTTP-Status `403`. Halten Sie `PolicyDecision.reason` generisch und sicher für Aufrufer —
schreiben Sie niemals interne Diagnosedaten, Zeitstempel, geheime Schwellenwerte oder
Kontostatus in `reason`. Legen Sie Details, die nur für Betreiber bestimmt sind, in
`PolicyDecision.metadata` und in Ihrem Audit-Log ab (siehe [Audit-Trail](./audit-trail.md)).

## Konfiguration pro Aufruf {#per-call-configuration}

Einige der integrierten Richtlinien nehmen Parameter entgegen, die spezifisch für
das jeweilige Gate sind. `@Auth({ policies })` löst **Richtliniennamen-Strings**
gegen die Registry der `PolicyEngine` auf — es akzeptiert keine
Inline-Richtlinienobjekte — registrieren Sie die parametrisierte Factory daher
einmal beim Bootstrap und referenzieren Sie sie anschließend über den Namen, den
die Factory generiert:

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

Jede Factory leitet ihren `name` deterministisch aus ihren Argumenten ab (siehe den
Quellcode von `BuiltInPolicies`), sodass die registrierte Instanz und die
`@Auth`-Referenz synchron bleiben.

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) — die einfachere, rein berechtigungsbasierte
  Prüfung, die etwa 80 % der Anwendungsfälle abdeckt.
- [Benutzerspezifische Überschreibungen](./overrides.md) — additive Freigaben
  zusätzlich zu den aus Rollen abgeleiteten Berechtigungen.
- [Audit-Trail](./audit-trail.md) — Richtlinienentscheidungen werden über
  `auditLogger.logAuth(...)` protokolliert (einschließlich des Ablehnungsgrundes),
  wenn der `PolicyEngine` eine `AuditLogger`-Instanz übergeben wird.
