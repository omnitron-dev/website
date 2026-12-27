---
sidebar_position: 6
id: "de/auth/mental-model"
slug: "/de/docs/auth/mental-model"
title: "Mentales Modell"
description: "Verfolgen Sie eine geplante Zugriffsentscheidung einer Anwendung von einem authentifizierten Akteur bis zu einer Berechtigung und Ressource."
locale: "de"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Mentales Modell {#mental-model}

:::caution{title="Design-RFC"}
Diese Seite beschreibt das angestrebte Autorisierungsmodell. Omnitron liefert heute nur die grundlegende Auth-Oberfläche aus; die unten dargestellte Schichtung aus Rollen, Berechtigungen, Bedingungen und RLS ist eine Design-Referenz.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Vier Ebenen. Sie teilen sich **eine** Identität (den über JWT aufgelösten
`AuthContext`), **einen** Berechtigungs-Matcher (`permissionMatches` /
`hasPermission` in `netron/auth/utils.ts`), **einen** Zähler
(`perm-v:{userId}`) und **eine** Audit-Senke (`audit_logs`).

## Ebene 1 — Rollen {#layer-1--roles}

Ein Benutzer hat eine oder mehrere Rollen. Jede Rolle benennt ein
Standard-Berechtigungsset. Rollen sind grobkörnig — weniger als zehn
plattformweit und eine Handvoll pro Organisation. Stufenprädikate
(`canModerateUserWithRole`) liegen in `@yourorg/auth-utils/role-hierarchy`
und sind der einzige Konsument von Rollen-Prioritätsnummern; Gates, die
spezifische Fähigkeiten prüfen, überprüfen **Berechtigungen**, nicht
Rollen.

## Ebene 2 — Berechtigungen {#layer-2--permissions}

Zeichenketten in der kanonischen Registry, die von `permissionMatches` abgeglichen
und bei der Erstellung in das JWT eingebettet werden. Der Wildcard `.*` wird auf
die Menge der Schlüssel unterhalb seines Präfixes erweitert (ein reines Präfix ohne
Stern ist *keine* hierarchische Gewährung — es passt nur auf den exakten Schlüssel).
Der Matcher ist die **Single Source of Truth** für die Frage „Autorisiert dieses
gewährte Set diese erforderliche Berechtigung?“ — er wird unverändert sowohl im
Plattform- als auch im Organisations-Scope, im serverseitigen `@Auth`-Decorator,
im @kysera/rls-Policy-ctx und im Frontend bei
`<PermissionGuard>` / `usePermission()` verwendet.

## Ebene 3 — ABAC-Bedingungen {#layer-3--abac-conditions}

Wenn Rolle + Berechtigung nicht ausreichen, fügt eine `PolicyDefinition`
einen Attributtest hinzu: Zeitfenster, kürzliche Step-up-MFA,
Anfrage-IP, Feature-Flag, Rate-Limit. Integrierte Factories decken
die gängigen Muster ab; benutzerdefinierte Policies sind einfache Objekte,
die in der `PolicyEngine` registriert werden. Die Komposition erfolgt über `{and|or|not}`.

## Ebene 4 — RLS {#layer-4--rls}

@kysera/rls-Policies greifen bei jeder Datenbankabfrage und nutzen
DENSELBEN `AuthContext`, den auch die anwendungsseitigen Gates sehen. Die
STRICT-Stufe (`audit_logs`, `platform_roles`, `users`,
`user_sessions`, `organization_roles`) schlägt bei fehlendem
Auth-Kontext sicher fehl (Fail-Closed) — rohes SQL ohne Kontext kann nicht
durchsickern. Andere Tabellen laufen für anonyme Lesezugriffe permissiv.

## Live-Propagierung {#live-propagation}

Jede Änderung am effektiven Berechtigungsset eines Benutzers erhöht
`perm-v:{userId}`. Der Aufruf-Wrapper vergleicht den
`pv`-Snapshot des JWT bei jedem Aufruf mit dem Live-Zähler;
Abweichung ⇒ Refresh-Token-Flow ⇒ neues JWT mit dem aktualisierten Set.
Das Propagierungsfenster ist durch einen einzigen RPC-Roundtrip begrenzt —
keine erneute Anmeldung erforderlich.

## Warum ein einheitliches mentales Modell? {#why-one-mental-model}

Vor der Vereinheitlichung:

- Der Plattform-Scope-Matcher (`shared/permissions.ts`) akzeptierte
  nur `.*`-Wildcards.
- Der Organisations-Scope-Matcher (`dynamic-policy.service.ts`) durchlief
  Segment-Wildcards UND berücksichtigte hierarchische Präfix-Gewährungen.
- Zwei Registries (`shared/permissions.ts` + org-roles-JSON)
  konnten voneinander abweichen.
- Drei Frontend-Kopien von `ADMIN_ROLES = ['admin','superadmin']`
  drifteten auseinander.
- `audit_logs` hatte eine Pass-through-RLS-Policy.
- Die Route `/admin` prüfte gegen ein hartcodiertes Rollen-Set, das
  Moderator- und Sicherheitsstufen stillschweigend ausschloss.

Jeder dieser Punkte war ein echter Fehler. Die obige Architektur schließt
diese Lücken, indem alle Ebenen auf derselben Grundlage aufbauen — es gibt
genau eine Stelle, an der man nachsehen muss, wenn etwas unerwartet
autorisiert (oder nicht autorisiert).

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) — Grammatik, Matcher, Registry.
- [Benutzerspezifische Überschreibungen](./overrides.md) — additive Gewährungen und
  Live-Propagierung.
- [ABAC-Bedingungen](./abac-conditions.md) — berechtigungsunabhängige Gates.
- [RLS-Brücke](./rls-bridge.md) — Durchsetzung auf Datenbankebene +
  permVer-Verdrahtung.
- [Audit-Trail](./audit-trail.md) — Nachvollziehbarkeitsebene.
