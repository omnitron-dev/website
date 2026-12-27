---
id: "de/auth/access-policy"
slug: "/de/docs/auth/access-policy"
title: "Gemeinsame Zugriffsrichtlinie"
description: "Kleine, portable Rollen und Berechtigungen, die von Ausstellern, Servern und Schnittstellen gemeinsam genutzt werden."
locale: "de"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Gemeinsame Zugriffsrichtlinie {#shared-access-policy}

`@omnitron-dev/access` ist der implementierte, abhängigkeitsfreie Policy-Kern. Er
läuft in Browsern, auf Servern und in Workern. Nutzen Sie Ihr eigenes
Rollenvokabular und Ihren eigenen Berechtigungskatalog oder importieren Sie das
optionale Plattform-Preset. Authentifizierung, Persistenz, Ressourceneigentum
und Infrastruktur bleiben separate Entscheidungen.

Dieser Leitfaden bezieht sich auf den aktuellen Source-Workspace. Für ein
Registry-Release, das das Paket enthält, installieren Sie es wie gewohnt:

```bash
pnpm add @omnitron-dev/access
```

Vor diesem Release bauen und packen Sie es aus dem Framework-Workspace, fügen
anschließend das resultierende Archiv zu Ihrer Anwendung hinzu und committen
deren Lockfile:

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Für einen reproduzierbaren Checkout kopieren Sie das Archiv in das Verzeichnis
`vendor/` der Anwendung und verwenden eine relative `file:vendor/...tgz`-Abhängigkeit.
Der Framework-Workspace und die installierte Registry-Version können voneinander
abweichen; prüfen Sie die `exports` des installierten Pakets, bevor Sie einen
neuen Einstiegspunkt übernehmen.

## Genau das auswählen, was Sie benötigen {#choose-exactly-what-you-need}

| Einstiegspunkt | Enthält |
| --- | --- |
| `@omnitron-dev/access` | Rollen-Factory und Berechtigungs-Primitive |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Matching, kompilierte Prüfungen, Katalog-Hilfsfunktionen und Typen |
| `@omnitron-dev/access/platform` | Optionales Preset `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Kompatibilitätsfassade für den Kern und das Plattform-Preset |

Das Paket liefert ESM und Deklarationen mit `sideEffects: false` aus. Es
importiert weder Node-Built-ins noch eine JWT-Bibliothek, den Titan-Container,
React oder einen Netzwerk-Client. Sowohl gezielte Subpfad-Imports als auch ein
benannter Import aus dem Root unterstützen Tree-Shaking. Der Import von
Berechtigungs-Hilfsfunktionen erzeugt nicht die Plattform-Hierarchie.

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

Rang und Vererbung beantworten unterschiedliche Fragen. `level` ordnet
Sichtbarkeit, Moderation und Zuweisung. `inherits` fügt explizit Fähigkeiten
hinzu. Ein Reviewer hat einen höheren Rang als ein Autor, erbt aber nicht die
Autorenschaft. Ranggleiche Research- und Customer-Rollen können unabhängig
voneinander bleiben. Die Vererbung muss azyklisch sein; unbekannte übergeordnete
Rollen, ungültige Ränge und leere Definitionen schlagen bereits bei der
Erstellung fehl.

Definitionen werden kopiert und Erweiterungen vorberechnet. Zurückgegebene
Arrays können die Richtlinie nicht verändern. Unabhängige Anwendungen können
Rollennamen ohne globale Konfiguration oder gemeinsamen Zustand wiederverwenden.

| Operation | Vertrag |
| --- | --- |
| `rolePriority(role)` | Bekannter Rang; `-1` bei unbekannt, null oder undefined |
| `effectiveLevel(roles)` | Höchster erkannter Rang; `-1`, wenn keiner vorhanden ist |
| `canSeeRole(actorRoles, targetRole)` | Bekanntes Ziel auf oder unter dem Rang des Akteurs |
| `canModerateRole(actorRoles, targetRole)` | Bekanntes Ziel strikt unter dem Rang des Akteurs |
| `visibleRolesFor(actorRoles, candidates)` | Filtert Kandidaten anhand der Sichtbarkeit |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Bekannte, zuweisbare Kandidaten innerhalb des Rangs; schließt die angegebene aktuelle Rolle aus |
| `expandRoles(role)` / `expandRoleSet(roles)` | Stabile, deduplizierte Vererbungserweiterung |
| `priorities` | Eingefrorenes, prototypfreies Lookup für Adapter wie etwa die SQL-Generierung |

Unbekannte Rollen werden niemals zu Sichtbarkeits-, Moderations- oder
Zuweisungszielen. Die Erweiterung behält unbekannte Claims für Anwendungen mit
unabhängigen Rollen bei; das Beibehalten eines Strings begründet jedoch keine
Berechtigung. Authentifizieren Sie den Principal, bevor Sie die Richtlinie
aufrufen, und validieren Sie persistierte Grants gegen Ihren Katalog.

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
`domain`, `category`, `label`, `description` und `risk` unterstützen
administrative Oberflächen; sie verändern das Matching nicht. Schränken Sie den
Katalog auf den jeweiligen Scope ein, bevor Sie einen neuen Grant validieren.
`*` wird vom Validator akzeptiert, legen Sie daher separat fest, wer diesen
delegieren darf.

## Matching-Semantik explizit auswählen {#select-matching-semantics-explicitly}

| Grant → erforderlich | `explicit` | `hierarchical` (Standard) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, Transportkompatibilität | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → beliebiger Schlüssel | true | true |

Punkte definieren die Hierarchie; Doppelpunkte sind literale Zeichen. Es gibt
keine allgemeine Glob- oder Regex-Sprache. Nur ein vollständiges `*` und das
Suffix `.*` haben Wildcard-Bedeutung. Bevorzugen Sie validierte, nicht leere
konkrete Schlüssel im Katalog einer Anwendung.

`permissionGrants` vergleicht einen einzelnen Grant. `hasPermission` durchsucht
eine Liste nach einem erforderlichen Schlüssel. `createPermissionChecker` erstellt
einmalig einen Snapshot der Grants, nutzt exaktes Set-Lookup und prüft die
Punktgrenzen des erforderlichen Schlüssels. Wiederholte Prüfungen durchlaufen
daher nicht jedes Mal alle Grants. Erstellen Sie den Checker nach einer
Änderung von Principal oder Grants neu; halten Sie keinen globalen Checker über
mehrere Requests hinweg vor.

`hasAllPermissions` und `hasAnyPermission` kompilieren einmal pro Aufruf. Leere
Anforderungen erfüllen „all-of“ und schlagen bei „any-of“ fehl.
`resolvePermissions` gibt erkannte effektive Schlüssel in Katalogreihenfolge
zurück. `expandWildcards` ist eine Kompatibilitäts-Hilfsfunktion: Sie erweitert
Wildcards, behält aber konkrete Grants wortgetreu bei, einschließlich nicht
registrierter Grants.

## Authentifizierung und Durchsetzung kombinieren {#compose-authentication-and-enforcement}

- Bei opaken Sessions laden Sie das Konto und die Grants aus Ihrem
  Session-Adapter und werten anschließend die reine Richtlinie aus. JWT und
  Titan Auth sind dafür nicht erforderlich.
- Beim [Shared-Session-Preset](../titan/modules/shared-session.md) übergeben
  Sie `roleExpander: rolePolicy.expandRoleSet`. Verwenden Sie bei der
  Token-Ausstellung und -Verifizierung dieselbe Definition. Belassen Sie
  Aussteller, Session-Namespace und Widerrufsrichtlinie im
  Authentifizierungs-Adapter.
- Beim `@Auth`-Gate von Netron bleibt das Berechtigungs-Matching **explicit**.
  Dessen bestehende Hilfsfunktionen delegieren nun an diesen Kern, ohne diesen
  Transportvertrag zu ändern.
- Verwenden Sie in einer UI denselben Katalog und denselben Matcher, um zu
  entscheiden, welche Aktionen angezeigt werden. Jede Mutation erfordert dennoch
  eine serverseitige Entscheidung gegen die aktuelle Berechtigungslage.

Prüfen Sie vor der Zuweisung einer Rolle, ob der Akteur die aktuelle Rolle des
Ziels moderieren darf, validieren Sie die angeforderte Rolle gegen die
zulässigen Auswahlmöglichkeiten und setzen Sie Regeln für Selbstbearbeitung sowie
Mandanten durch. Die Auswahlmöglichkeiten eines Dropdowns allein sind kein
Zugriffsschutz. Lehnen Sie bei der SQL-Filterung unbekannte Zielränge vor dem
Vergleich der Stufen ab: `-1 <= 3` allein würde unbekannte Rollen
fälschlicherweise offenlegen. Verweigern Sie bei einem Fehler beim
Richtlinien-Lookup den Zugriff; eine leere Ausschlussliste entspricht einem
uneingeschränkten Grant.

Service-Identitäten sind vom Rollenrang menschlicher Benutzer getrennt. Ein
Claim namens `service_role` authentifiziert für sich genommen weder eine Maschine
noch umgeht er die Ressourcenrichtlinie. Nur eine vertrauenswürdige
Authentifizierungsgrenze kann diese Identität feststellen.

## Optionales Plattform-Preset und Migration {#optional-platform-preset-and-migration}

Das Preset exportiert `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` und `expandRoleSet`.

Seine Ränge sind `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Security erbt nur `user`; Admin kombiniert Moderation und
Security. Der ausgemusterte Claim `boss` wird aus Kompatibilitätsgründen zu
`user` erweitert, besitzt aber keinen eigenständigen Rang und ist nicht
zuweisbar. Unbekannte Claims durchlaufen die Erweiterung, ohne zu zuweisbaren
Plattformrollen zu werden.

Bestehende `titan-auth/access`-Imports werden weiterhin unterstützt. Neue
gemeinsame UI-/Server-Richtlinien sollten direkt `access/permissions` und
entweder `access/roles` oder `access/platform` importieren. Die wesentliche
Verschärfung besteht darin, dass unbekannte Zielrollen abgelehnt werden.
Bestehende gültige Plattformrollen und Berechtigungsmuster behalten ihr
Verhalten bei. Behalten Sie bei der Migration den expliziten Modus von Netron
und den hierarchischen Modus der Anwendung bewusst bei.

## Verifizierung und Build-Budget {#verification-and-build-budget}

Führen Sie `pnpm --filter @omnitron-dev/access test` und
`pnpm --filter @omnitron-dev/access check:bundle` im Source-Workspace aus. Die
Bundle-Prüfung kompiliert Browser-ESM, lehnt externe Runtime-Module sowie
unerwünschte Rollen-Presets ab und erzwingt ein Budget von 8 KiB minifiziert pro
geprüftem Einstiegspunkt. Mit esbuild 0.28.2 beträgt die
Permission-Checker-Fixture 328 Bytes minifiziert / 242 Bytes gzip; die
Role-Factory-Fixture beträgt 1.651 / 797 Bytes. Dabei handelt es sich um
isolierte Fixtures, nicht um Anwendungs-Bundle-Größen oder Latenzmessungen.

Die Regressionssuite deckt unabhängige Hierarchien, Zyklen, prototypförmige
Namen, unbekannte Rollen, unveränderliche Snapshots sowie die vollständige
Übereinstimmung zwischen kompiliertem Matching und Einzel-Grant-Matching in
beiden Modi ab. Tests auf Verbraucherseite müssen zusätzlich Mandanteneigentum,
Token-/Session-Widerruf und Datenbank-Durchsetzung abdecken.
