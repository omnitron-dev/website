---
id: "de/auth/access-policy"
slug: "/de/docs/auth/access-policy"
title: "Gemeinsame Zugriffsrichtlinie"
description: "Kompakte, portable Rollen und Berechtigungen, die von Ausstellern, Servern und Oberflächen gemeinsam genutzt werden."
locale: "de"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# Gemeinsame Zugriffsrichtlinie {#shared-access-policy}

`@omnitron-dev/access` ist der implementierte, abhängigkeitsfreie Richtlinienkern. Er läuft
in Browsern, auf Servern und in Workern. Verwenden Sie Ihr eigenes Rollenvokabular und Ihren
eigenen Berechtigungskatalog, oder importieren Sie die optionale Plattform-Voreinstellung.
Authentifizierung, Persistenz, Ressourceneigentum und Infrastruktur bleiben eigenständige
Entscheidungen.

Installieren Sie das Paket über die [Omnitron-Paketregistrierung](../getting-started/package-registry.md):

```bash
pnpm add @omnitron-dev/access
```

## Genau das auswählen, was Sie benötigen {#choose-exactly-what-you-need}

| Einstiegspunkt | Enthält |
| --- | --- |
| `@omnitron-dev/access` | Rollen-Factory und Berechtigungsprimitive |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Abgleich, kompilierte Prüfungen, Katalog-Hilfsfunktionen und Typen |
| `@omnitron-dev/access/platform` | Optionale Voreinstellung `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Kompatibilitätsfassade für den Kern und die Plattform-Voreinstellung |

Das Paket wird als ESM samt Typdeklarationen mit `sideEffects: false` ausgeliefert. Es
importiert weder Node-Built-ins noch eine JWT-Bibliothek, den Titan-Container, React oder
einen Netzwerk-Client. Sowohl gezielte Subpfad-Importe als auch ein benannter Import vom
Paketstamm unterstützen Tree-Shaking. Der Import von Berechtigungs-Hilfsfunktionen
konstruiert nicht die Plattform-Hierarchie.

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
hat einen höheren Rang als ein Autor, erbt aber nicht die Autorenschaft. Ranggleiche
Forschungs- und Kundenrollen können unabhängig bleiben. Die Vererbung muss azyklisch sein;
unbekannte übergeordnete Rollen, ungültige Ränge und leere Definitionen schlagen bereits
bei der Konstruktion fehl.

Definitionen werden kopiert und Expansionen vorab berechnet. Zurückgegebene Arrays können
die Richtlinie nicht verändern. Unabhängige Anwendungen können Rollennamen ohne globale
Konfiguration oder gemeinsamen Zustand wiederverwenden.

| Operation | Vertrag |
| --- | --- |
| `rolePriority(role)` | Bekannter Rang; `-1` für unbekannt, null oder undefined |
| `effectiveLevel(roles)` | Höchster erkannter Rang; `-1`, wenn keiner existiert |
| `canSeeRole(actorRoles, targetRole)` | Bekanntes Ziel auf oder unter dem Rang des Akteurs |
| `canModerateRole(actorRoles, targetRole)` | Bekanntes Ziel strikt unter dem Rang des Akteurs |
| `visibleRolesFor(actorRoles, candidates)` | Filtert Kandidaten anhand der Sichtbarkeit |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Bekannte, zuweisbare Kandidaten innerhalb des Rangs; schließt die übergebene aktuelle Rolle aus |
| `expandRoles(role)` / `expandRoleSet(roles)` | Stabile, deduplizierte Vererbungsexpansion |
| `priorities` | Eingefrorene, prototypfreie Nachschlagetabelle für Adapter wie die SQL-Generierung |

Unbekannte Rollen werden niemals zu Sichtbarkeits-, Moderations- oder Zuweisungszielen.
Die Expansion behält unbekannte Claims für Anwendungen mit unabhängigen Rollen bei;
das Beibehalten einer Zeichenkette begründet jedoch keine Berechtigung. Authentifizieren
Sie den Principal vor dem Aufruf der Richtlinie und validieren Sie persistierte Zuweisungen
gegen Ihren Katalog.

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
Oberflächen; sie verändern den Abgleich nicht. Schränken Sie den Katalog vor der
Validierung einer neuen Zuweisung auf den jeweiligen Scope ein. `*` wird vom Validator
akzeptiert; legen Sie daher separat fest, wer diesen Wildcard-Wert delegieren darf.

## Abgleichsemantik explizit wählen {#select-matching-semantics-explicitly}

| Zuweisung → erforderlich | `explicit` | `hierarchical` (Standard) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, Transportkompatibilität | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → beliebiger Schlüssel | true | true |

Punkte definieren die Hierarchie; Doppelpunkte sind literale Zeichen. Es gibt keine
allgemeine Glob- oder Regex-Sprache. Nur ein vollständiges `*` und das Suffix `.*` haben
Wildcard-Bedeutung. Bevorzugen Sie validierte, nicht-leere konkrete Schlüssel im Katalog
einer Anwendung.

`permissionGrants` vergleicht eine einzelne Zuweisung. `hasPermission` durchsucht eine
Liste nach einem erforderlichen Schlüssel. `createPermissionChecker` erstellt einmalig einen
Snapshot der Zuweisungen, verwendet exakte Set-Lookups und prüft die Punktgrenzen des
erforderlichen Schlüssels. Wiederholte Prüfungen durchsuchen daher nicht jedes Mal alle
Zuweisungen. Erstellen Sie den Checker nach einer Änderung von Principal oder Zuweisungen
neu; halten Sie keinen globalen Checker über Requests hinweg vor.

`hasAllPermissions` und `hasAnyPermission` kompilieren einmal pro Aufruf. Leere
Anforderungen erfüllen All-of-Prüfungen und scheitern bei Any-of-Prüfungen.
`resolvePermissions` liefert erkannte effektive Schlüssel in Katalogreihenfolge.
`expandWildcards` ist eine Kompatibilitäts-Hilfsfunktion: Sie expandiert Wildcards, behält
aber konkrete Zuweisungen wortgetreu bei, einschließlich nicht registrierter Schlüssel.

## Authentifizierung und Durchsetzung kombinieren {#compose-authentication-and-enforcement}

- Bei opaken Sessions laden Sie Konto und Zuweisungen aus Ihrem Session-Adapter und
  werten anschließend die reine Richtlinie aus. JWT und Titan Auth sind nicht erforderlich.
- Bei der [Shared-Session-Voreinstellung](../titan/modules/shared-session.md) übergeben Sie
  `roleExpander: rolePolicy.expandRoleSet`. Verwenden Sie bei Token-Ausstellung und
  -Verifizierung dieselbe Definition. Belassen Sie Aussteller, Session-Namespace und
  Widerrufsrichtlinie im Authentifizierungsadapter.
- Beim `@Auth`-Gate von Netron bleibt der Berechtigungsabgleich **explicit**. Seine
  bestehenden Hilfsfunktionen delegieren nun an diesen Kern, ohne diesen Transportvertrag
  zu verändern.
- Verwenden Sie in einer UI denselben Katalog und Matcher, um zu entscheiden, welche
  Aktionen angezeigt werden. Jede Mutation erfordert dennoch eine serverseitige Entscheidung
  gegen die aktuelle Berechtigung.

Prüfen Sie vor der Zuweisung einer Rolle, ob der Akteur die aktuelle Rolle des Ziels
moderieren darf, validieren Sie die angeforderte Rolle gegen die zulässigen Optionen und
setzen Sie Regeln für Selbstbearbeitung und Mandanten durch. Die Auswahlmöglichkeiten eines
Dropdowns allein sind kein Zugriffsschutz. Lehnen Sie beim SQL-Filtern unbekannte
Zielränge vor dem Vergleich der Stufen ab: `-1 <= 3` allein würde unbekannte Rollen
fälschlicherweise offenlegen. Verweigern Sie bei einem Fehler beim Nachschlagen der
Richtlinie den Zugriff; eine leere Ausschlussliste entspricht einer uneingeschränkten
Freigabe.

Dienstidentitäten sind vom menschlichen Rollenrang getrennt. Ein Claim namens
`service_role` authentifiziert für sich genommen weder eine Maschine noch umgeht er die
Ressourcenrichtlinie. Nur eine vertrauenswürdige Authentifizierungsgrenze kann diese
Identität etablieren.

## Einschränkungen von Session-Richtlinien auswerten {#evaluate-session-policy}

Verwenden Sie `@omnitron-dev/access/session-policy`, um transport- und
speicherunabhängige Einschränkungen für eine bereits authentifizierte Session
durchzusetzen:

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

`evaluateSessionPolicy` schlägt bei unbekannten Schlüsseln, ungültigen Zeitdauern,
fehlerhaften Zeitfenstern (bis zu 64 Zeitfenster, gültige IANA-Zeitzonennamen) oder
in der Zukunft liegenden `createdAt`-Zeitstempeln (geprüft, sobald `maxSessionDuration`
gesetzt ist) sicher geschlossen fehl (Fail-Closed). Zeitfenster über Nacht
(`startHour > endHour`) erstrecken sich von `startHour` an jedem aufgeführten Tag bis
`endHour` am darauffolgenden Tag in der Zeitzone des jeweiligen Zeitfensters. Die Übergabe
von `null` erlaubt die Session explizit ohne zusätzliche Einschränkungen.

## Optionale Plattform-Voreinstellung und Migration {#optional-platform-preset-and-migration}

Die Voreinstellung exportiert `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` und `expandRoleSet`.

Ihre Ränge sind `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security erbt nur von user; admin kombiniert Moderation und Sicherheit.
Der ausgemusterte Claim `boss` wird aus Kompatibilitätsgründen zu `user` expandiert, hat
aber keinen eigenständigen Rang und keine Zuweisbarkeit. Unbekannte Claims durchlaufen die
Expansion unverändert, ohne zu zuweisbaren Plattformrollen zu werden.

Bestehende `titan-auth/access`-Importe bleiben weiterhin unterstützt. Neue gemeinsame
UI-/Server-Richtlinien sollten `access/permissions` sowie entweder `access/roles` oder
`access/platform` direkt importieren. Die wesentliche Verschärfung besteht darin, dass
unbekannte Zielrollen abgelehnt werden. Bestehende gültige Plattformrollen und
Berechtigungsmuster behalten ihr Verhalten bei. Behalten Sie bei der Migration den
expliziten Modus von Netron und den hierarchischen Modus der Anwendung bewusst bei.

## Verifizierung und Build-Budget {#verification-and-build-budget}

Führen Sie `pnpm --filter @omnitron-dev/access test` und
`pnpm --filter @omnitron-dev/access check:bundle` im Quell-Workspace aus.
Die Bundle-Prüfung kompiliert Browser-ESM, lehnt externe Runtime-Module sowie
unerwünschte Rollen-Voreinstellungen ab und erzwingt ein Budget von 8 KiB minifiziert pro
geprüftem Einstiegspunkt. Mit esbuild 0.28.2 umfasst die Permission-Checker-Fixture
328 Bytes minifiziert / 242 Bytes gzip; die Role-Factory-Fixture umfasst 1.651 / 797 Bytes.
Dies sind isolierte Fixtures und keine Anwendungs-Bundle-Größen oder Latenzmessungen.

Die Regressionssuite deckt unabhängige Hierarchien, Zyklen, prototypförmige Namen,
unbekannte Rollen, unveränderliche Snapshots sowie die erschöpfende Übereinstimmung
zwischen kompiliertem Abgleich und Einzelzuweisungsabgleich in beiden Modi ab.
Consumer-Tests müssen außerdem Mandanteneigentum, Token-/Session-Widerruf und die
Durchsetzung in der Datenbank abdecken.
