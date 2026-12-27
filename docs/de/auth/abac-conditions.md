---
sidebar_position: 3
id: "de/auth/abac-conditions"
slug: "/de/docs/auth/abac-conditions"
title: "ABAC-Bedingungen"
description: "Entwurfsvorschlag für die Auswertung kontextbezogener Zugriffsregeln wie Zeitfenster, Netzwerkbedingungen und kürzlich erfolgter Authentifizierung."
locale: "de"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# ABAC-Bedingungen {#abac-conditions}

:::caution{title="Design-RFC"}
ABAC-Bedingungen (Tageszeit-, IP- und Fresh-MFA-Prüfungen) sind Teil des geplanten Autorisierungs-Stacks. In der aktuellen Version wertet Omnitron noch keine Prädikate auf Anfrageattributen aus; die unten dargestellten Policy-Strukturen beschreiben das Zieldesign.
:::

Wenn eine Prüfung auf Rolle + Berechtigung nicht ausreicht – wenn der Zugriff also auch davon abhängt, **wann**, **wo** oder **wie aktuell authentifiziert** der Aufrufer ist –, schreiben Sie eine ABAC-Policy.

Eine `PolicyDefinition` ist eine benannte, asynchrone, seiteneffektfreie Funktion, die den `ExecutionContext` der Anfrage entgegennimmt und eine `PolicyDecision` zurückgibt.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Integrierte Policies {#built-in-policies}

`BuiltInPolicies` liefert die gängigen Strukturen mit:

| Factory                                          | Zweck                                                          |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Anonyme Aufrufer ablehnen                                      |
| `requireRole(role)`                               | Einzelne Rolle erforderlich                                    |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Mehrere Rollen kombinieren                                     |
| `requirePermission(perm)`                         | Einzelne Berechtigung erforderlich (mit Wildcard-Unterstützung) |
| `requireAnyPermission([…])`                       | Mindestens eine der Berechtigungen                             |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Tageszeitfenster                                               |
| `requireIP([…])` / `blockIP([…])`                 | IP-Zulassungs- / -Sperrlisten                                  |
| `requireAttribute(path, value)`                   | Beliebiger Punktpfad-Abgleich gegen den `ExecutionContext` (z. B. `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC-Scope                                              |
| `rateLimit(maxRequests, windowMs)`                | Ratenlimit pro Aufrufer (Policy verweigert den Zugriff bei Überschreitung des Budgets) |
| `requireTenantIsolation()`                        | Multi-Tenant-Invariante: Tenant des Akteurs === Tenant der Ressource |
| `requireEnvironment(env)`                         | Nur in einer bestimmten Deployment-Umgebung zulassen           |
| `requireFeatureFlag(flag, enabled?)`              | Hinter einem Feature-Flag absichern                            |

## Benutzerdefinierte Policies {#custom-policies}

Eine benutzerdefinierte Policy ist ein einfaches Objekt – registrieren Sie es an der PolicyEngine und referenzieren Sie es über seinen Namen in `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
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

## Komposition {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

Die Engine bricht beim ersten entscheidenden Zweig per Short-Circuit ab – AND schlägt fehl, sobald ein Blatt den Zugriff verweigert, OR ist erfolgreich, sobald ein Blatt ihn erlaubt.

## Fehlersemantik {#failure-semantics}

`PolicyDecision.reason` wird zusammen mit der `false`-Entscheidung im Audit-Log erfasst, damit Betreiber sehen, welche Prüfung den Zugriff verweigert hat und warum. Stellen Sie den Grund für Admins über dieselbe Audit-Log-UI bereit (siehe [Audit-Trail](./audit-trail.md)); geben Sie ihn niemals an den Aufrufer zurück – das wäre ein Informationsleck.

## Konfiguration pro Aufruf {#per-call-configuration}

Einige der integrierten Policies erwarten prüfungsspezifische Parameter. `@Auth({ policies })` löst **Policy-Namensstrings** gegen die Registry der `PolicyEngine` auf – Inline-Policy-Objekte werden nicht akzeptiert. Registrieren Sie die parametrisierte Factory daher einmalig beim Bootstrap und referenzieren Sie sie anschließend über den von der Factory erzeugten Namen:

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

Jede Factory leitet ihren `name` deterministisch aus ihren Argumenten ab (siehe den Quellcode von `BuiltInPolicies`), sodass die registrierte Instanz und die `@Auth`-Referenz synchron bleiben.

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) – die einfachere, rein berechtigungsbasierte Prüfung, die etwa 80 % der Anwendungsfälle abdeckt.
- [Benutzerspezifische Überschreibungen](./overrides.md) – additive Freigaben zusätzlich zu den aus Rollen abgeleiteten Berechtigungen.
- [Audit-Trail](./audit-trail.md) – jede Policy-Entscheidung wird zusammen mit dem Ablehnungsgrund im Audit-Log protokolliert.
