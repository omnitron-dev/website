---
id: "de/auth/access-policy"
slug: "/de/docs/auth/access-policy"
title: "Gemeinsame Zugriffsrichtlinie"
description: "Kleine, portable Rollen und Berechtigungen, die von Ausstellern, Servern und Schnittstellen gemeinsam genutzt werden."
locale: "de"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Gemeinsame Zugriffsrichtlinie {#shared-access-policy}

`@omnitron-dev/access` ist der implementierte, abhängigkeitsfreie Policy-Kern. Er läuft
in Browsern, auf Servern und in Workern. Nutzen Sie Ihr eigenes Rollenvokabular und Ihren eigenen Berechtigungskatalog
oder importieren Sie das optionale Plattform-Preset. Authentifizierung, Persistenz,
Ressourceneigentümerschaft und Infrastruktur bleiben davon unabhängige Entscheidungen.

Installieren Sie das Paket aus der [Omnitron-Paketregistry](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Genau das auswählen, was Sie benötigen {#choose-exactly-what-you-need}

| Einstiegspunkt | Enthält |
| --- | --- |
| `@omnitron-dev/access` | Rollen-Factory und Berechtigungsprimitive |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Abgleich, kompilierte Prüfungen, Katalog-Hilfsfunktionen und Typen |
| `@omnitron-dev/access/platform` | Optionales Preset `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Kompatibilitätsfassade für den Kern und das Plattform-Preset |

Das Paket liefert ESM und Typdeklarationen mit `sideEffects: false`. Es importiert keine
Node-Built-ins, keine JWT-Bibliothek, keinen Titan-Container, kein React und keinen Netzwerk-Client. Sowohl spezifische
Subpath-Importe als auch ein benannter Import aus dem Root unterstützen Tree Shaking. Der Import von
Berechtigungs-Hilfsfunktionen konstruiert die Plattformhierarchie nicht.

## Eine Rollenrichtlinie definieren {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Rang und Vererbung beantworten unterschiedliche Fragen. `level` ordnet Sichtbarkeit,
Moderation und Zuweisung. `inherits` fügt explizit Fähigkeiten hinzu. Ein Reviewer
hat einen höheren Rang als ein Author, erbt jedoch nicht die Autorenschaft. Gleichrangige
Research- und Customer-Rollen können unabhängig voneinander bleiben. Die Vererbung muss azyklisch sein;
unbekannte Elternrollen, ungültige Ränge und leere Definitionen schlagen bereits bei der Konstruktion fehl.

Definitionen werden kopiert und Erweiterungen vorberechnet. Zurückgegebene Arrays können
die Richtlinie nicht verändern. Unabhängige Anwendungen können Rollennamen ohne globale
Konfiguration oder gemeinsamen Zustand wiederverwenden.

| Operation | Vertrag |
| --- | --- |
| `rolePriority(role)` | Bekannter Rang; `-1` für unbekannt, null oder undefined |
| `effectiveLevel(roles)` | Höchster erkannter Rang; `-1`, wenn keiner existiert |
| `canSeeRole(actorRoles, targetRole)` | Bekannte Zielrolle auf oder unter dem Rang des Akteurs |
| `canModerateRole(actorRoles, targetRole)` | Bekannte Zielrolle strikt unter dem Rang des Akteurs |
| `visibleRolesFor(actorRoles, candidates)` | Filtert Kandidaten anhand der Sichtbarkeit |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Bekannte, zuweisbare Kandidaten innerhalb des Rangs; schließt die übergebene aktuelle Rolle aus |
| `expandRoles(role)` / `expandRoleSet(roles)` | Stabile, deduplizierte Vererbungserweiterung |
| `priorities` | Eingefrorenes, prototypfreies Lookup für Adapter wie etwa die SQL-Generierung |

Unbekannte Rollen werden niemals zu Sichtbarkeits-, Moderations- oder Zuweisungszielen.
Die Erweiterung bewahrt unbekannte Claims für Anwendungen mit unabhängigen Rollen;
das Beibehalten eines Strings begründet jedoch keine Berechtigung. Authentifizieren Sie den Principal,
bevor Sie die Richtlinie aufrufen, und validieren Sie persistierte Berechtigungszuweisungen gegen Ihren Katalog.

## Einen Berechtigungskatalog teilen {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` bewahrt das Scope-Vokabular einer Anwendung.
`domain`, `category`, `label`, `description` und `risk` unterstützen administrative
Oberflächen; sie verändern den Abgleich nicht. Schränken Sie den Katalog vor der Validierung
einer neuen Berechtigungszuweisung auf den relevanten Scope ein. `*` wird vom Validator akzeptiert;
setzen Sie daher separat durch, wer diesen Wildcard delegieren darf.

## Abgleichsemantik explizit auswählen {#select-matching-semantics-explicitly}

| Gewährt → erforderlich | `explicit` | `hierarchical` (Standard) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, Transportkompatibilität | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → beliebiger Schlüssel | true | true |

Punkte definieren die Hierarchie; Doppelpunkte sind literale Zeichen. Es gibt keine allgemeine Glob-
oder Regex-Sprache. Nur ein vollständiges `*` und das Suffix `.*` besitzen Wildcard-Bedeutung.
Bevorzugen Sie validierte, nicht leere konkrete Schlüssel im Katalog einer Anwendung.

`permissionGrants` vergleicht eine einzelne Zuweisung. `hasPermission` durchsucht eine Liste nach einem
erforderlichen Schlüssel. `createPermissionChecker` erstellt einmalig einen Snapshot der Zuweisungen, verwendet einen exakten Set-Abgleich
und prüft die Punktgrenzen des erforderlichen Schlüssels. Wiederholte Prüfungen
durchlaufen daher nicht jede Zuweisung erneut. Erstellen Sie den Checker nach Änderungen am Principal oder an den Zuweisungen neu;
halten Sie keinen globalen Checker über Requests hinweg vor.

`hasAllPermissions` und `hasAnyPermission` kompilieren einmal pro Aufruf. Leere Anforderungen
erfüllen All-of-Prüfungen und schlagen bei Any-of-Prüfungen fehl. `resolvePermissions` gibt erkannte effektive
Schlüssel in Katalogreihenfolge zurück. `expandWildcards` ist eine Kompatibilitäts-Hilfsfunktion: Sie erweitert
Wildcards, behält aber konkrete Zuweisungen unverändert bei, einschließlich nicht registrierter Schlüssel.

## Authentifizierung und Durchsetzung kombinieren {#compose-authentication-and-enforcement}

- Laden Sie bei opaken Sitzungen das Konto und die Berechtigungszuweisungen aus Ihrem Session-Adapter
  und werten Sie anschließend die reine Richtlinie aus. JWT und Titan Auth sind nicht erforderlich.
- Übergeben Sie beim [Shared-Session-Preset](../titan/modules/shared-session.md)
  `roleExpander: rolePolicy.expandRoleSet`. Verwenden Sie bei Token-Ausstellung und -Verifizierung dieselbe Definition.
  Belassen Sie Aussteller, Session-Namespace und Widerrufsrichtlinie im Authentifizierungs-Adapter.
- Beim `@Auth`-Gate von Netron bleibt der Berechtigungsabgleich **explicit**. Die vorhandenen
  Hilfsfunktionen delegieren nun an diesen Kern, ohne diesen Transportvertrag zu ändern.
- Verwenden Sie in einer UI denselben Katalog und Matcher, um zu entscheiden, welche Aktionen angezeigt werden.
  Jede Mutation erfordert weiterhin eine serverseitige Entscheidung gegen die aktuelle Autorität.

Prüfen Sie vor der Zuweisung einer Rolle, ob der Akteur die aktuelle Rolle des Ziels moderieren darf,
validieren Sie die angeforderte Rolle gegen die zulässigen Optionen und setzen Sie
Regeln für Selbstbearbeitung und Mandantentrennung durch. Die Auswahlmöglichkeiten eines Dropdowns allein sind kein Zugriffsschutz.
Lehnen Sie bei der SQL-Filterung unbekannte Zielränge vor dem Level-Vergleich ab: `-1 <= 3`
allein würde fälschlicherweise unbekannte Rollen preisgeben. Verweigern Sie bei einem Fehler beim Richtlinien-Lookup den
Zugriff; eine leere Ausschlussliste wirkt wie eine uneingeschränkte Freigabe.

Dienstidentitäten sind vom Rang menschlicher Rollen getrennt. Ein Claim namens
`service_role` authentifiziert für sich genommen keine Maschine und umgeht keine Ressourcenrichtlinie.
Nur eine vertrauenswürdige Authentifizierungsgrenze kann diese Identität feststellen.

## Bedingungen der Sitzungsrichtlinie auswerten {#evaluate-session-policy}

Verwenden Sie `@omnitron-dev/access/session-policy`, um transport- und
speicherunabhängige Einschränkungen für eine bereits authentifizierte Sitzung durchzusetzen:

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` verhält sich fail-closed bei unbekannten Schlüsseln, ungültigen Zeitdauern,
fehlerhaften Zeitfenstern (bis zu 64 Zeitfenster, gültige IANA-Zeitzonennamen) oder
in der Zukunft liegenden `createdAt`-Zeitstempeln. Zeitfenster über Nacht (`startHour > endHour`) erstrecken sich
von `startHour` an jedem aufgeführten Tag bis `endHour` am darauffolgenden Tag in der Zeitzone
dieses Zeitfensters. Die Übergabe von `null` erlaubt die Sitzung explizit ohne zusätzliche
Einschränkungen.

## Optionales Plattform-Preset und Migration {#optional-platform-preset-and-migration}

Das Preset exportiert `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` und `expandRoleSet`.

Die Ränge lauten `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security erbt nur von user; admin kombiniert Moderation und
Sicherheit. Der ausgemusterte `boss`-Claim wird aus Kompatibilitätsgründen auf `user` erweitert, besitzt aber
keinen eigenständigen Rang und keine Zuweisbarkeit. Unbekannte Claims durchlaufen die Erweiterung,
ohne zu zuweisbaren Plattformrollen zu werden.

Bestehende `titan-auth/access`-Importe werden weiterhin unterstützt. Neue gemeinsame UI-/Server-Richtlinien
sollten `access/permissions` sowie direkt entweder `access/roles` oder
`access/platform` importieren. Die wesentliche Verschärfung besteht darin, dass unbekannte Zielrollen
abgelehnt werden. Bestehende gültige Plattformrollen und Berechtigungsmuster behalten
ihr Verhalten bei. Trennen Sie bei der Migration den expliziten Modus von Netron und den hierarchischen Modus der Anwendung bewusst.

## Verifizierung und Build-Budget {#verification-and-build-budget}

Führen Sie `pnpm --filter @omnitron-dev/access test` und
`pnpm --filter @omnitron-dev/access check:bundle` im Quell-Workspace aus.
Die Bundle-Prüfung kompiliert Browser-ESM, lehnt externe Runtime-Module sowie
unerwünschte Rollen-Presets ab und erzwingt ein Budget von 8 KiB (minifiziert) pro getestetem Einstiegspunkt.
Mit esbuild 0.28.2 ist die Permission-Checker-Fixture 328 Bytes minifiziert / 242
Bytes gzip; die Role-Factory-Fixture beträgt 1.651 / 797 Bytes. Dabei handelt es sich um isolierte
Fixtures, nicht um Anwendungs-Bundle-Größen oder Latenzmessungen.

Die Regressions-Suite deckt unabhängige Hierarchien, Zyklen, prototypförmige
Namen, unbekannte Rollen, unveränderliche Snapshots sowie die vollständige Übereinstimmung zwischen
kompiliertem Abgleich und Einzelzuweisungs-Abgleich in beiden Modi ab. Tests auf Konsumentenseite müssen außerdem
Mandanteneigentümerschaft, Token-/Session-Widerruf und Datenbankdurchsetzung abdecken.
