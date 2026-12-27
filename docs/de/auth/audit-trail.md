---
sidebar_position: 5
id: "de/auth/audit-trail"
slug: "/de/docs/auth/audit-trail"
title: "Audit-Protokoll"
description: "Designvorschlag zur Protokollierung, wer eine Anwendungsaktion autorisiert hat, und zur Nachverfolgung bis zu einem Audit-Eintrag."
locale: "de"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Audit-Protokoll {#audit-trail}

:::caution{title="Entwurfs-RFC"}
Die hier beschriebene strukturierte Disziplin aus `audit_logs` und Actor-Ermittlung aus dem JWT ist Teil des geplanten Auth-Stacks. Derzeit schreibt Omnitron Operator-Aktivitäten nur in das Daemon-Log; die typisierte Audit-Tabelle und die folgenden Hilfsfunktionen sind Referenzentwürfe.
:::

Jede autorisierungsrelevante Mutation landet in der Tabelle `audit_logs` der Plattform. Dieses Protokoll bildet die Nachvollziehbarkeitsgrundlage der Plattform — ohne sie wäre eine Rekonstruktion nach einem Sicherheitsvorfall auf einer geschlossenen, anonymen Plattform unmöglich.

## Struktur {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Zwei Invarianten schützt die Plattform mechanisch:

1. **`actorId` wird immer aus dem verifizierten JWT entnommen**
   (Hilfsfunktion `actorId()` in `@yourorg/auth-utils`). Sie wird NIEMALS
   aus einem Request-DTO gelesen. Das schließt die Fehlerklasse des Actor-Spoofings aus
   (DTO fälschen, um eine eigene Aktion unter einem fremden Namen auszuführen).
2. **Die Tabelle `audit_logs` befindet sich in der RLS-Stufe STRICT**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Ein rohes `sql\`SELECT …\`` ohne authentifizierten Kontext
   verweigert die Rückgabe von Zeilen — die einzigen legitimen Schreiber sind
   Service-Layer-Codepfade, die unter einem echten JWT laufen, oder der
   `'system'`-Escape-Hatch (Migrationen, Worker).

## Was protokolliert wird {#what-gets-logged}

| Bereich                                                   | Aktionspräfix                            |
|-----------------------------------------------------------|------------------------------------------|
| Benutzer sperren / bannen / Rolle ändern                  | `admin.user.statusChanged`, `admin.user.roleChanged` |
| Rollen-CRUD (Plattform)                                   | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Benutzerbezogene Plattform-Berechtigungsüberschreibungen  | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Mitarbeiterbezogene Organisations-Berechtigungsüberschreibungen | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Organisations-Eigentümerschaft zwangsübertragen (Admin-Wiederherstellung) | `admin.org.ownership.forceTransferred` |
| Organisations-Lebenszyklus (genehmigen / sperren / bannen / verifizieren) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Shop-Moderation                                           | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Streitfälle                                               | `dispute.moderatorAssigned`, `dispute.resolved` |
| Auth (privilegierte Aktionen an einem Benutzer)           | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Jede adminseitige RPC-Methode, die eine privilegierte Ressource mutiert,
schreibt entweder direkt über `AuditLogRepository.log()` oder delegiert an
einen Service, der dies übernimmt (die berechtigungsbezogenen Services in
[Benutzerbezogene Überschreibungen](./overrides.md) dienen dabei als kanonische
Vorlage).

## Invariante für Wiederherstellung + Actor-Erfassung {#recovery--actor-capture-invariant}

Die Admin-Wiederherstellungsschnittstelle
(`OrganizationsService.forceTransferOwnership`) verlangt vom Operator die
Angabe eines `reason` (mindestens 8 Zeichen) und erfasst diesen zusammen mit
der ID des wiederherstellenden Administrators im Audit-Protokoll:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

Dasselbe Muster gilt für andere Aktionen im Wiederherstellungsstil; der Grund
wird bereits auf Ebene des RPC-Zod-Schemas erzwungen, sodass er niemals per
Konvention optional wird.

## Lesezugriff {#read-surface}

Die Admin-UI liest über den `Audit`-RPC-Service:

- `/admin/audit` — globaler Feed, filterbar nach `action`,
  `targetType`, `targetId` und Datumsbereich.
- Benutzer- bzw. organisationsbezogene Audit-Tabs — dieselbe Abfrage,
  eingeschränkt auf die jeweilige Entität.

Der Lesepfad selbst ist durch `admin.audit.view` geschützt und durch die
STRICT-RLS-Policy auf `audit_logs` doppelt abgesichert:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`deny(op, condition)` von `@kysera/rls` blockiert, wenn die Bedingung wahr ist;
ohne Bedingung aufgerufen, verweigert es den Zugriff **immer**. In Kombination
mit `skipFor: ['system']` werden Schreiboperationen für jede Rolle außer
`'system'` abgelehnt, sodass Audit-Einträge ausschließlich über den
autorisierten Service-Layer-Pfad geschrieben werden können — niemals über ein
direkt vom Client abgesetztes INSERT.

## Schwärzung {#redaction}

Freiform-`details`-Blobs werden unverändert geschrieben. Zwei Regeln:

1. **Niemals Passwörter, Secrets oder Tokens einschließen.** Die
   konventionelle Struktur ist `{ field: 'password', changed: true }`
   — protokolliert wird, dass sich das Feld geändert hat, nicht sein Wert.
2. **Bei Freiform-Textfeldern** (z. B. `reason`) bleibt der Wert so erhalten,
   wie ihn der Operator eingegeben hat. Das Audit-Protokoll ist intern für
   die Administratoren der Plattform bestimmt.

Ein Schwärzungsdurchlauf über historische Einträge ist ein separater Batch-Job
— das Verfahren ist in der Sicherheits-Checkliste beschrieben.

## Siehe auch {#see-also}

- [Berechtigungen](./permissions.md) — `admin.audit.view` und die Registry,
  in der es definiert ist.
- [RLS-Brücke](./rls-bridge.md) — STRICT-Tier-Garantien für `audit_logs`.
- [Mentales Modell](./mental-model.md) — wie das Audit-Protokoll die vier
  Schichten miteinander verbindet.
