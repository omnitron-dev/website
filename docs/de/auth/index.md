---
sidebar_position: 0
id: "de/auth/index"
slug: "/de/docs/auth"
title: "Authentifizierung und Autorisierung"
description: "Finden Sie die implementierten Zugriffs- und Token-APIs und erkunden Sie anschließend das vorgeschlagene Anwendungsautorisierungsmodell."
locale: "de"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# Authentifizierung und Autorisierung {#authentication-authorisation}

:::info{title="Implementierungsstatus"}
Die [gemeinsame Zugriffsrichtlinie](./access-policy.md), die Titan-JWT-/Session-Adapter und die Netron-Autorisierungs-Gates sind implementiert. Seiten, die ausdrücklich als Design-RFC gekennzeichnet sind, beschreiben weitere Anwendungsarchitektur. Der aktuelle Omnitron-Daemon liefert die JWT-Ausstellung, den Session-Lebenszyklus sowie die Rollen `admin`, `operator` und `viewer` (siehe `OmnitronAuth` in der [Service-Referenz](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Diese Seiten beschreiben das umfassendere Design der Anwendungsautorisierung. Informationen zu den implementierten Daemon-Rollenprüfungen finden Sie unter [Operator-Authentifizierung](../omnitron/auth-rbac.md).
:::

Die Authentifizierungs- und Autorisierungsschicht von Titan/Omnitron ist in vier Ebenen unterteilt. Jede Ebene ist unabhängig zusammensetzbar; wählen Sie die nächste Seite danach aus, was Sie umsetzen möchten.

| Wenn Sie … möchten                                             | Starten Sie hier                          |
|----------------------------------------------------------------|-------------------------------------------|
| Rollen und Berechtigungen zwischen Server und UI teilen | [Gemeinsame Zugriffsrichtlinie](./access-policy.md) |
| Ein JWT verifizieren und einen Benutzer auflösen               | [`@titan-auth`-JWT-Primitive](../titan/modules/auth.mdx) (sowie `./preset/shared-session`, `./preset/session-authority` und `./owner-recovery`) |
| Eine RPC-Methode über eine Rolle / Berechtigung / Richtlinie absichern | [`@Auth`-Decorator & PolicyEngine](../titan/netron/authentication.md) |
| Einen Berechtigungs-String zusammensetzen (Grammatik, Wildcards, Hierarchie) | [Berechtigungen](./permissions.md) |
| Einem einzelnen Benutzer zusätzlich zu seiner Rolle eine Berechtigung gewähren | [Benutzerspezifische Überschreibungen](./overrides.md) |
| Attributbasierte Bedingungen anwenden (Zeitfenster, MFA, IP)   | [ABAC-Bedingungen](./abac-conditions.md) |
| Den Auth-Kontext auf eine `@kysera/rls`-Richtlinie projizieren | [RLS-Brücke](./rls-bridge.md) |
| Jede Autorisierungsentscheidung für Audits protokollieren      | [Audit-Trail](./audit-trail.md) |
| Tokens an den Client übertragen – Cookies oder Bearer sowie CSRF | [Token-Ausstellung & Transporte](./token-issuance.md) |
| Verstehen, wie die vier Ebenen zusammenspielen                 | [Mentales Modell](./mental-model.md) |
| Von `@RequireRole(...)` auf Berechtigungs-Strings migrieren    | [Migration: Auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Lesereihenfolge für die erste Integration {#reading-order-for-first-time-integrators}

1. **[Mentales Modell](./mental-model.md)** – eine Seite, ein Diagramm dazu,
   wie Rollen, Berechtigungen, Bedingungen und RLS zusammenwirken.
2. **[Berechtigungen](./permissions.md)** – Grammatik, Wildcards,
   hierarchische Präfix-Vergabe. Einmal lesen, immer wieder nachschlagen.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** – den JWT-Verifier
   und den `@Auth`-Decorator einrichten.
4. **[ABAC-Bedingungen](./abac-conditions.md)**, wenn Sie Prüfungen
   über Rollen/Berechtigungen hinaus benötigen (Tageszeit, MFA-Step-up,
   Request-IP, Feature-Flag).
5. **[RLS-Brücke](./rls-bridge.md)**, wenn Ihre Prüfungen auch auf
   Datenbankebene greifen sollen.
6. **[Audit-Trail](./audit-trail.md)**, wenn Sie nachträglich nachweisen
   müssen, warum eine Entscheidung genau so getroffen wurde.

Jede Seite verweist zurück auf die lauffähigen Beispiele in
[`recipes/api-service`](../titan/recipes/api-service.md) und
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
