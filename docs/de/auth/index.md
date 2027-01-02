---
sidebar_position: 0
id: "de/auth/index"
slug: "/de/docs/auth"
title: "Authentifizierung & Autorisierung"
description: "Finden Sie die implementierten Zugriffs- und Token-APIs und erkunden Sie anschließend das vorgeschlagene Anwendungsautorisierungsmodell."
locale: "de"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# Authentifizierung & Autorisierung {#authentication-authorisation}

:::info{title="Implementierungsstatus"}
Die [gemeinsame Zugriffsrichtlinie](./access-policy.md), Titan-JWT/Session-Adapter und Netron-Autorisierungs-Gates sind bereits implementiert. Seiten, die ausdrücklich als Design-RFC gekennzeichnet sind, beschreiben ergänzende Anwendungsarchitektur. Der aktuelle Omnitron-Daemon enthält JWT-Ausstellung, Session-Lebenszyklus sowie die Rollen `admin`, `operator` und `viewer` (siehe `OmnitronAuth` in der [Services-Referenz](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Diese Seiten beschreiben das umfassendere Anwendungsautorisierungs-Design. Informationen zu den implementierten Daemon-Rollenprüfungen finden Sie unter [Operator-Authentifizierung](../omnitron/auth-rbac.md).
:::

Die Titan/Omnitron-Auth-Oberfläche ist in vier Schichten unterteilt. Jede
Schicht lässt sich unabhängig kombinieren; welche Seite Sie als Nächstes
lesen sollten, richtet sich nach Ihrem Vorhaben.

| Wenn Sie … möchten                                               | Starten Sie hier                          |
|------------------------------------------------------------------|-------------------------------------------|
| Rollen und Berechtigungen zwischen Server und UI teilen          | [Gemeinsame Zugriffsrichtlinie](./access-policy.md) |
| Ein JWT verifizieren und einen Benutzer auflösen                 | [`@titan-auth` JWT-Primitive](../titan/modules/auth.mdx) (sowie `./preset/shared-session`, `./preset/session-authority` – `SessionAuthorityService` abgesichert über `service_role` + `sessions.resolve` –, `./preset/service-token` für S2S-Tokens mit beschränktem Scope über `ServiceTokenPolicy` und `./owner-recovery` für die Wiederherstellung per Offline-Code oder Passkey) |
| Eine RPC-Methode über Rolle / Berechtigung / Richtlinie absichern | [`@Auth`-Decorator & PolicyEngine](../titan/netron/authentication.md) |
| Einen Berechtigungs-String zusammensetzen (Grammatik, Platzhalter, Hierarchie) | [Berechtigungen](./permissions.md) |
| Einem einzelnen Benutzer zusätzlich zu seiner Rolle eine Berechtigung erteilen | [Benutzerbezogene Überschreibungen](./overrides.md) |
| Attributbasierte Bedingungen anwenden (Zeitfenster, MFA, IP)     | [ABAC-Bedingungen](./abac-conditions.md) |
| Den Auth-Kontext auf eine `@kysera/rls`-Richtlinie projizieren    | [RLS-Brücke](./rls-bridge.md) |
| Jede Autorisierungsentscheidung für Audits protokollieren        | [Audit-Trail](./audit-trail.md) |
| Tokens an den Client ausliefern – Cookies oder Bearer sowie CSRF | [Token-Ausstellung & Transporte](./token-issuance.md) |
| Verstehen, wie die vier Schichten zusammenwirken                | [Mentales Modell](./mental-model.md) |
| Von `@RequireRole(...)` auf Berechtigungs-Strings migrieren      | [Migration: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Empfohlene Lesereihenfolge für die Erstintegration {#reading-order-for-first-time-integrators}

1. **[Mentales Modell](./mental-model.md)** — eine Seite, ein Diagramm,
   wie Rollen, Berechtigungen, Bedingungen und RLS zusammenspielen.
2. **[Berechtigungen](./permissions.md)** — Grammatik, Platzhalter,
   hierarchische Präfix-Vergabe. Einmal lesen, dauerhaft nachschlagen.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — Einrichtung des
   JWT-Verifiers und des `@Auth`-Decorators.
4. **[ABAC-Bedingungen](./abac-conditions.md)**, wenn Sie Prüfungen
   über Rollen und Berechtigungen hinaus benötigen (Tageszeit,
   Step-up-MFA, Request-IP, Feature-Flag).
5. **[RLS-Brücke](./rls-bridge.md)**, wenn Ihre Prüfungen auch auf
   der Datenbankebene greifen müssen.
6. **[Audit-Trail](./audit-trail.md)**, wenn Sie im Nachhinein
   nachweisen müssen, warum eine Entscheidung genau so getroffen wurde.

Jede Seite verweist zurück auf die ausführbaren Beispiele in
[`recipes/api-service`](../titan/recipes/api-service.md) und
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
