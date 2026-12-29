---
sidebar_position: 3
id: "de/auth/abac-conditions"
slug: "/de/docs/auth/abac-conditions"
title: "ABAC-Bedingungen"
description: "Werten Sie kontextbezogene Zugriffsrichtlinien (Zeitfenster, IP-Regeln, Rate-Limits, Feature-Flags und benutzerdefinierte Prädikate) mit PolicyEngine und @Auth aus."
locale: "de"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# ABAC-Bedingungen {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` und `@Auth({ policies })`
werden in `@omnitron-dev/titan/netron/auth` implementiert und durchgesetzt. Wenn eine
Rollen- und Berechtigungsprüfung nicht ausreicht – wenn der Zugriff also auch davon abhängt,
**wann**, **wo** oder **wie kürzlich** sich der Aufrufer authentifiziert hat –, registrieren Sie eine
integrierte oder benutzerdefinierte ABAC-Richtlinie in der `PolicyEngine`.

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

`BuiltInPolicies` liefert die gängigen Muster mit:

| Factory                                          | Generierter Richtlinienname / Zweck                            |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Anonyme Aufrufer ablehnen                                      |
| `requireRole(role)`                              | Einzelne Rolle erforderlich                                    |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Mehrere Rollen kombinieren                                     |
| `requirePermission(perm)`                        | Einzelne Berechtigung erforderlich (Wildcard-fähig)            |
| `requireAnyPermission([…])`                      | Mindestens eine erforderlich (Any-of)                          |
| `requirePermissionPattern(pattern)`              | Berechtigungen des Aufrufers gegen ein Glob-/Regex-Muster abgleichen |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Tageszeitfenster (`cacheable: false`)                          |
| `requireBusinessHours(config)`                   | Werktags- und Geschäftszeitenfenster (`cacheable: false`)      |
| `requireIP([…])` / `blockIP([…])`                | IP-Zulassungs- (`ip:whitelist:...`) / IP-Sperrlisten (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                           | Aufrufer innerhalb eines CIDR-Blocks zulassen                  |
| `requireAttribute(path, value)`                  | Beliebiger Abgleich per Punktnotation gegen den `ExecutionContext` (z. B. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | OAuth2/OIDC-Scope                                              |
| `rateLimit(maxRequests, windowMs)`               | In-Memory-Rate-Limit pro Aufrufer (`cacheable: false`)         |
| `requireRateLimit(logger, config)`               | Logger-gestütztes konfigurierbares Rate-Limit (`cacheable: false`) |
| `requireTenantIsolation()`                       | Mandanten-Invariante: Mandant des Akteurs === Mandant der Ressource |
| `requireEnvironment(env)`                        | Nur in einer bestimmten Deployment-Umgebung zulassen           |
| `requireFeatureFlag(flag, enabled?)`             | Durch ein Feature-Flag absichern (`feature:<flag>:<enabled>`)  |

## Benutzerdefinierte Richtlinien {#custom-policies}

Eine benutzerdefinierte Richtlinie ist ein einfaches Objekt – registrieren Sie es in der
PolicyEngine und referenzieren Sie es über seinen Namen in `@Auth`:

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

## Komposition {#composition}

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

> **Setzen Sie `cacheable: false` bei zeit- und ratensensitiven benutzerdefinierten Richtlinien.**
> `PolicyEngine` speichert Richtlinienentscheidungen standardmäßig 60 Sekunden lang im Cache, sofern
> nicht `policy.cacheable === false` gesetzt ist. Integrierte Factories für Zeitfenster und Rate-Limits
> setzen `cacheable: false` automatisch; wenn Sie dies bei einer benutzerdefinierten Step-up-MFA- oder
> zeitgebundenen Richtlinie weglassen, könnte eine abgelaufene Prüfung bis zu 60 Sekunden lang weiterhin erfolgreich bleiben.

Die Engine wendet beim ersten entscheidenden Zweig Short-Circuiting an – AND
schlägt fehl, sobald ein Blatt den Zugriff verweigert, und OR ist erfolgreich, sobald ein Blatt
ihn erlaubt.

## Fehlersemantik {#failure-semantics}

`enforceMethodAuthorization` erstellt einen `TitanError` (`ErrorCode.FORBIDDEN`),
dessen `message` dem Wert `PolicyDecision.reason || 'Access denied by policy'` entspricht, und
der HTTP-Transport serialisiert diese Meldung direkt in die HTTP-`403`-JSON-Antwort.
Halten Sie `PolicyDecision.reason` allgemein und sicher für Aufrufer – fügen Sie niemals
interne Diagnosedaten, Zeitstempel, geheime Schwellenwerte oder den Kontostatus in
`reason` ein. Hinterlegen Sie Details, die nur für Betreiber bestimmt sind, in `PolicyDecision.metadata` und Ihrem
Audit-Log (siehe [Audit-Trail](./audit-trail.md)).

## Konfiguration pro Aufruf {#per-call-configuration}

Einige der integrierten Richtlinien akzeptieren Parameter, die spezifisch für den jeweiligen Gate-Punkt sind.
`@Auth({ policies })` löst **Richtliniennamen-Strings** gegen die
`PolicyEngine`-Registry auf – Inline-Richtlinienobjekte werden nicht akzeptiert –,
registrieren Sie die parametrisierte Factory daher einmalig beim Bootstrap und
referenzieren Sie sie anschließend über den Namen, den die Factory generiert:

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

Jede Factory leitet ihr `name`-Feld deterministisch aus ihren
Argumenten ab (siehe den Quellcode von `BuiltInPolicies`), sodass die registrierte
Instanz und die `@Auth`-Referenz synchron bleiben.

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) – das einfachere, rein berechtigungsbasierte
  Gate, das rund 80 % aller Anwendungsfälle abdeckt.
- [Benutzerspezifische Überschreibungen](./overrides.md) – additive Berechtigungen
  zusätzlich zu rollenbasierten Berechtigungen.
- [Audit-Trail](./audit-trail.md) – jede Richtlinienentscheidung wird
  zusammen mit dem Ablehnungsgrund im Audit-Log protokolliert.
