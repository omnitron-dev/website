---
sidebar_position: 0
id: "de/auth/index"
slug: "/de/docs/auth"
title: "Authentifizierung & Autorisierung"
description: "Finden Sie die implementierten Zugriffs- und Token-APIs und erkunden Sie anschließend das vorgeschlagene Anwendungsautorisierungsmodell."
locale: "de"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# Authentifizierung & Autorisierung {#authentication-authorisation}

:::info{title="Implementierungsstatus"}
Die [gemeinsame Zugriffsrichtlinie](./access-policy.md), Titan JWT-/Session-Adapter und Netron-Autorisierungs-Gates sind bereits implementiert. Seiten, die ausdrücklich als Design-RFC gekennzeichnet sind, beschreiben ergänzende Anwendungsarchitektur. Der aktuelle Omnitron-Daemon enthält die JWT-Ausstellung, den Session-Lebenszyklus sowie die Rollen `admin`, `operator` und `viewer` (siehe `OmnitronAuth` unter [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Diese Seiten beschreiben das umfassendere Design für die Anwendungsautorisierung. Informationen zu den implementierten Daemon-Rollenprüfungen finden Sie unter [Operator-Authentifizierung](../omnitron/auth-rbac.md).
:::

Die Auth-Oberfläche von Titan/Omnitron ist in vier Schichten unterteilt. Jede
Schicht lässt sich unabhängig kombinieren; welche Seite Sie als Nächstes lesen,
richtet sich danach, was Sie umsetzen möchten.

| Wenn Sie … möchten                                                       | Starten Sie hier                          |
|--------------------------------------------------------------------------|-------------------------------------------|
| Rollen und Berechtigungen zwischen Server und UI teilen                  | [Gemeinsame Zugriffsrichtlinie](./access-policy.md) |
| Ein JWT verifizieren und einen Benutzer auflösen                         | [`@titan-auth` JWT-Primitive](../titan/modules/auth.mdx) (sowie `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` abgesichert über `service_role` + `sessions.resolve` — und `./owner-recovery` für Offline-Code-/Passkey-Wiederherstellung) |
| Eine RPC-Methode über Rolle / Berechtigung / Richtlinie absichern        | [`@Auth`-Dekorator & PolicyEngine](../titan/netron/authentication.md) |
| Einen Berechtigungs-String erstellen (Grammatik, Platzhalter, Hierarchie) | [Berechtigungen](./permissions.md)       |
| Einem einzelnen Benutzer zusätzlich zu seiner Rolle eine Berechtigung gewähren | [Benutzerspezifische Überschreibungen](./overrides.md) |
| Attributbasierte Bedingungen anwenden (Zeitfenster, MFA, IP)             | [ABAC-Bedingungen](./abac-conditions.md)  |
| Den Auth-Kontext auf eine `@kysera/rls`-Richtlinie abbilden              | [RLS-Bridge](./rls-bridge.md)             |
| Jede Autorisierungsentscheidung für Audits erfassen                      | [Audit-Trail](./audit-trail.md)           |
| Tokens an den Client ausliefern — Cookies oder Bearer sowie CSRF         | [Token-Ausstellung & Transporte](./token-issuance.md) |
| Verstehen, wie die vier Schichten zusammenspielen                        | [Mentales Modell](./mental-model.md)      |
| Von `@RequireRole(...)` auf Berechtigungs-Strings migrieren              | [Migration: Auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Lesereihenfolge für die Ersteinbindung {#reading-order-for-first-time-integrators}

1. **[Mentales Modell](./mental-model.md)** — eine Seite, ein Diagramm,
   wie Rollen / Berechtigungen / Bedingungen / RLS zusammenspielen.
2. **[Berechtigungen](./permissions.md)** — Grammatik, Platzhalter,
   hierarchische Präfix-Vergabe. Einmal lesen, dauerhaft nachschlagen.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — den JWT-Verifier
   und den `@Auth`-Dekorator einrichten.
4. **[ABAC-Bedingungen](./abac-conditions.md)**, wenn Sie Prüfungen
   über Rollen und Berechtigungen hinaus benötigen (Tageszeit, erhöhtes
   MFA-Niveau, Anfrage-IP, Feature-Flag).
5. **[RLS-Bridge](./rls-bridge.md)**, wenn Ihre Zugriffsregeln auch
   auf Datenbankebene greifen müssen.
6. **[Audit-Trail](./audit-trail.md)**, wenn Sie im Nachhinein nachweisen
   müssen, dass eine Entscheidung genau so getroffen wurde.

Jede Seite verweist zurück auf die ausführbaren Beispiele unter
[`recipes/api-service`](../titan/recipes/api-service.md) und
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
