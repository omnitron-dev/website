---
sidebar_position: 0
id: "de/auth/index"
slug: "/de/docs/auth"
title: "Authentifizierung & Autorisierung"
description: "Finden Sie die implementierten Zugriffs- und Token-APIs und erkunden Sie anschließend das vorgeschlagene Anwendungs-Autorisierungsmodell."
locale: "de"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# Authentifizierung & Autorisierung {#authentication-authorisation}

:::info{title="Implementierungsstatus"}
Die [gemeinsame Zugriffsrichtlinie](./access-policy.md), Titan-JWT-/Session-Adapter und Netron-Autorisierungs-Gates sind implementiert. Ausdrücklich als Design RFC gekennzeichnete Seiten beschreiben zusätzliche Anwendungsarchitektur. Der aktuelle Omnitron-Daemon liefert die JWT-Ausstellung, den Session-Lebenszyklus sowie die Rollen `admin`, `operator` und `viewer` (siehe `OmnitronAuth` in der [Service-Referenz](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Diese Seiten beschreiben das umfassendere Anwendungs-Autorisierungsdesign. Weitere Informationen zu den implementierten Daemon-Rollenprüfungen finden Sie unter [Operator-Authentifizierung](../omnitron/auth-rbac.md).
:::

Die Authentifizierungs- und Autorisierungsschicht von Titan/Omnitron gliedert sich in vier Ebenen. Jede Ebene lässt sich unabhängig zusammensetzen; welche Seite Sie als Nächstes lesen, richtet sich nach Ihrem konkreten Vorhaben.

| Wenn Sie …                                                     | Starten Sie hier                          |
|----------------------------------------------------------------|-------------------------------------------|
| Rollen und Berechtigungen zwischen Server und UI teilen möchten | [Gemeinsame Zugriffsrichtlinie](./access-policy.md) |
| ein JWT verifizieren und einen Benutzer auflösen möchten       | [`@titan-auth`-JWT-Primitive](../titan/modules/auth.mdx) |
| eine RPC-Methode über Rolle / Berechtigung / Richtlinie absichern möchten | [`@Auth`-Decorator & PolicyEngine](../titan/netron/authentication.md) |
| einen Berechtigungs-String zusammensetzen möchten (Grammatik, Wildcards, Hierarchie) | [Berechtigungen](./permissions.md) |
| einem einzelnen Benutzer zusätzlich zu seiner Rolle eine Berechtigung gewähren möchten | [Benutzerspezifische Überschreibungen](./overrides.md) |
| attributbasierte Bedingungen anwenden möchten (Zeitfenster, MFA, IP) | [ABAC-Bedingungen](./abac-conditions.md) |
| den Auth-Kontext auf eine `@kysera/rls`-Richtlinie projizieren möchten | [RLS-Bridge](./rls-bridge.md) |
| jede Autorisierungsentscheidung für das Audit erfassen möchten | [Audit-Trail](./audit-trail.md) |
| Tokens an den Client übertragen möchten – Cookies oder Bearer sowie CSRF | [Token-Ausstellung & Transporte](./token-issuance.md) |
| verstehen möchten, wie die vier Ebenen zusammenspielen         | [Mentales Modell](./mental-model.md) |
| von `@RequireRole(...)` zu Berechtigungs-Strings migrieren möchten | [Migration: Auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Lesereihenfolge für die Ersteinrichtung {#reading-order-for-first-time-integrators}

1. **[Mentales Modell](./mental-model.md)** – eine Seite, ein Diagramm dazu,
   wie Rollen, Berechtigungen, Bedingungen und RLS zusammenwirken.
2. **[Berechtigungen](./permissions.md)** – Grammatik, Wildcards,
   hierarchische Präfix-Vergabe. Einmal lesen, dauerhaft nachschlagen.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** – richten Sie den
   JWT-Verifier und den `@Auth`-Decorator ein.
4. **[ABAC-Bedingungen](./abac-conditions.md)**, wenn Sie
   Prüfungen über Rollen und Berechtigungen hinaus benötigen (Tageszeit,
   hochgestufte MFA, Anfrage-IP, Feature-Flag).
5. **[RLS-Bridge](./rls-bridge.md)**, wenn Ihre Prüfungen auch
   auf Datenbankebene greifen sollen.
6. **[Audit-Trail](./audit-trail.md)**, wenn Sie im Nachhinein
   belegen müssen, warum eine Entscheidung genau so getroffen wurde.

Jede Seite verweist zurück auf die ausführbaren Beispiele in
[`recipes/api-service`](../titan/recipes/api-service.md) und
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
