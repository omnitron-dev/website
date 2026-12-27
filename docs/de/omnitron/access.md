---
id: "de/omnitron/access"
slug: "/de/docs/omnitron/access"
title: "Console-Zugriff"
description: "Rollen für menschliche Benutzer, effektive RPC-Berechtigungen, Kontoverwaltung und Widerruf, gemeinsam genutzt von Console und CLI."
locale: "de"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Console-Zugriff {#console-access}

Die Seite **Access** (`/access`) zeigt die Berechtigungen des aktuellen Kontos an. Administratoren können Konten anlegen, Rollen ändern und Sitzungen widerrufen. `omnitron access` ruft denselben `OmnitronAccess`-Dienst auf. Der Dienst läuft auf einem Master mit PostgreSQL und einem Audit-Dienst.

## Eine Richtlinie über alle Schnittstellen hinweg {#one-policy-across-interfaces}

Der Daemon veröffentlicht Methoden mit Titan-Metadaten `@Public({ auth: … })`. `OmnitronAccess.describe()` liest diese Metadaten aus den tatsächlich in Netron registrierten Diensten aus und wertet sie mit dem Access Validator und dem Authorization Manager von Titan aus. Der Browser erhält einen Katalog von `service.method`-Fähigkeiten; er pflegt keine zweite Matrix zur Zuordnung von Rollen zu Aktionen.

| Rolle | Vorgesehener Zweck | Beispiele |
| --- | --- | --- |
| `viewer` | Infrastruktur beobachten | Status, Logs, Metriken, Health-Status und Deployment-Verlauf |
| `operator` | Anwendungen betreiben | Viewer-Lesezugriffe sowie Lebenszyklus-, Deployment- und zulässige Node-Operationen |
| `admin` | Control Plane administrieren | Operator-Aktionen sowie Konten, Konfiguration, Secrets, SSH-Terminals und Automatisierung beliebigen Codes |

Lesezugriffe auf Traces (`getTrace`, `queryTraces`, `getServiceMap`) sind für Viewer zulässig.
Das Einspielen von Traces (`ingestSpan`, `ingestBatch`) schreibt Monitoring-Daten und erfordert
`operator` oder `admin`; der Viewer-Zugriff berechtigt nicht zum Übermitteln von Telemetrie.
Diese RPC-Methoden gewähren Maschinenidentitäten keinen impliziten Zugriff.

Dies sind die vorhandenen Daemon-Rollen, definiert über `@omnitron-dev/access/roles`. Die exakten Berechtigungen stammen aus der jeweiligen RPC-Methode, nicht aus dieser Übersicht. `service_role` ist eine eigenständige Maschinenidentität und kann keinem menschlichen Konto zugewiesen werden.

Der schlanke Einstiegspunkt `@omnitron-dev/prism/auth` von Prism stellt Guards bereit, ohne Authentifizierungsformulare oder Layouts zu importieren. Die Console steuert Navigation, Seitenzugang, Änderungselemente und Dialoge anhand des Katalogs. Sie aktualisiert sich alle 15 Sekunden, solange sie sichtbar ist; eine fehlgeschlagene Aktualisierung löscht die effektiven Berechtigungen, bis die Verifizierung wieder gelingt. Eine Rollenänderung wird unabhängig von diesem Aktualisierungsintervall serverseitig durchgesetzt.

Eine Katalogberechtigung beschreibt eine Regel auf Methodenebene. Ressourcenbesitz, aktive Sitzungen und weitere Prüfungen gelten beim Aufruf weiterhin. Dynamische Richtlinien, die Aufrufargumente benötigen, sind als **Conditional** markiert, und die UI gewährt sie nicht spekulativ. Ein ausgeblendetes Steuerelement ersetzt niemals die serverseitige Autorisierung.

## Konten verwalten {#manage-accounts}

Unter **Access → Console accounts** legen Sie ein benanntes Konto mit der geringstmöglichen geeigneten Rolle an. Standardmäßig wird bei der Erstellung die Rolle Viewer zugewiesen. Benutzernamen erlauben 1–128 Buchstaben, Ziffern sowie `. _ @ + -` und müssen mit einem Buchstaben oder einer Ziffer beginnen. Das initiale Passwort und spätere Passwortänderungen verwenden dieselbe Validierung: mindestens 15 Unicode-Zeichen und höchstens 256 UTF-8-Bytes. Secrets sind niemals in Kontoauflistungen oder Audit-Details enthalten.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

In einem Terminal öffnet `--password-stdin` eine verdeckte Eingabeaufforderung. Eine Pipe wird bis EOF gelesen. Geben Sie niemals ein Passwort in Shell-Argumenten oder eingecheckten Skripten an. Die Kontoerstellung im Browser erfordert HTTPS, mit einer Loopback-Ausnahme für die lokale Entwicklung.

Kontoauflistungen enthalten höchstens 100 Einträge sowie einen Fortsetzungs-Cursor. Verwenden Sie `omnitron access users --after <id>` für die nächste Seite. Das globale Flag `--json` wird unterstützt.

### Gleichzeitige Anmeldungen {#concurrent-sign-ins}

Fehlgeschlagene Passwortprüfungen für dasselbe Konto werden in PostgreSQL auch dann kumuliert, wenn mehrere Anfragen gleichzeitig eintreffen. Nach einer Sperrung weist das Konto neue Anmeldungen bis zum hinterlegten Ablaufzeitpunkt ab. Eine erfolgreiche Anmeldung prüft den aktuellen Passwortdatensatz, die Sperre und die Rolle erneut, legt dann die Sitzung an und setzt den Zähler in einer einzigen Transaktion zurück. Ein Datenbankfehler macht beide Schreibvorgänge rückgängig. Dieselbe Richtlinie gilt, wenn eine Console-Anfrage den Dienst über HTTP oder WebSocket erreicht.

## Rollen ändern und Sitzungen widerrufen {#change-roles-and-revoke-sessions}

Prüfen Sie zuerst die aktuelle Rolle und übermitteln Sie diese anschließend als erwarteten vorherigen Wert:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Rollenänderungen werden in PostgreSQL serialisiert und validieren den Akteur innerhalb der Transaktion erneut. Eine veraltete erwartete Rolle schlägt fehl, statt die Änderung eines anderen Administrators zu überschreiben. Der letzte Administrator kann nicht herabgestuft werden. Ein menschlicher Administrator kann seine eigene Rolle nicht ändern; ziehen Sie hierfür einen anderen Administrator hinzu. Die lokale CLI nur für den Eigentümer behält ihren vom Betriebssystem autorisierten Wiederherstellungspfad.

Eine Rollenänderung löscht die Sitzungen dieses Kontos und protokolliert `account.role.change` in derselben Transaktion. Das Erstellen eines Kontos protokolliert `account.create`; ein expliziter Widerruf protokolliert `account.sessions.revoke`. Schlägt der Audit-Eintrag fehl, wird die Transaktion zurückgerollt. Sie können die Ereignisse unter **Audit** oder mit `omnitron audit --resource account` einsehen.

Das Audit-Protokoll unterscheidet zwischen einem menschlichen oder lokalen CLI-Aufrufer (`user`), einem Control-Plane-Peer (`service`) und autonomen Daemon-Aufgaben (`system`). Ein Dienst behält seine authentifizierte Subject-ID; eine ID macht ihn nicht zu einem menschlichen Benutzer. Console und CLI zeigen den Diensttyp neben dieser ID an. Bestehende Audit-Zeilen behalten ihre ursprünglichen Nachweise und werden nicht nachträglich umetikettiert.

Nach dem Commit invalidiert der Daemon zwischengespeicherte Tokens und entzieht zugelassenen persistenten Peers die Berechtigung. Eine bereits laufende Validierung kann eine zwischengespeicherte Berechtigung nach dem Widerruf nicht wiederherstellen. SSH prüft die aktive Sitzung bei jeder Operation sowie während seines zweisekündigen Lebenszyklus-Sweeps. Das Konto meldet sich erneut an, um seine neue Rolle zu erhalten.

Jeder authentifizierte HTTP-, WebSocket- und TCP-Aufruf prüft ebenfalls seine zugelassene Identität. Menschliche JWTs erfordern eine aktive Master-Sitzung (`sid`); eine signierte Rolle ohne Sitzung reicht nicht aus. Eine Rollenänderung weist einen bestehenden Peer ab, anstatt seine Berechtigungen nach der Methodenprüfung anzupassen. Ein abgelaufenes JWT muss erneuert werden, selbst wenn sein Socket verbunden bleibt. Ein Ausfall des Session-Stores liefert `503 SESSION_STORE_UNAVAILABLE` zurück, keinen fälschlichen Widerruf.

Ereignisabonnements prüfen die Berechtigung vor jeder Zustellung erneut. Jeder Peer hat einen laufenden Sendevorgang, höchstens 256 eingereihte Ereignisse und 1 MiB eingereihte Nutzlast; ein einzelnes Ereignis ist auf 256 KiB begrenzt. Ein Autorisierungsfehler, ein Zustellungs-Timeout oder ein Überlauf schließt den Stream, sodass die Console wieder auf Polling umschaltet. Dies ist ein Live-Benachrichtigungs-Stream und kein erneut abspielbares Ereignisjournal; beim erneuten Verbinden wird der maßgebliche Zustand aktualisiert.

Ein Widerruf beendet Sitzungen; er deaktiviert kein Konto und ändert auch nicht dessen Passwort. Der Kontoinhaber kann sich erneut anmelden. Eine Änderung des eigenen Passworts behält die Sitzung des Aufrufers bei und widerruft die übrigen. Eine Abmeldung invalidiert ebenfalls die zwischengespeicherte Berechtigung für die betroffene Sitzung.

## Geltungsbereich und Erweiterungspunkte {#scope-and-extension-points}

Console-Rollen regeln die Infrastrukturadministration. Anwendungsbenutzer, Organisationsmitgliedschaften und mandantenspezifische Richtlinien gehören zur Zugriffsschicht der Anwendung; siehe [Authentifizierung und Autorisierung](../auth/index.md). Die Auswahl eines Projekts in der Console filtert den Arbeitsbereich und stellt **keine** Mandanten-Sicherheitsgrenze dar.

Dieses Release verwaltet die drei festen Daemon-Rollen. Es fügt keine Bearbeitung benutzerdefinierter Rollen, projektbezogene Berechtigungen, Einladungen, Kontosperrungen, SSO, Passkeys oder MFA-Registrierung hinzu. Die Felder für den zweiten Faktor in der Datenbank allein aktivieren diese Abläufe nicht. Fügen Sie solche Funktionen über die gemeinsame Zugriffsrichtlinie und die serverseitige Autorisierung hinzu, bevor Sie Steuerelemente in der Console bereitstellen.

## Aktivierung {#activation}

Aktualisieren Sie das Master-Backend und die Console als ein gemeinsames Release. Prüfen Sie vor dem Umschalten des
ausgelieferten Frontends `omnitron access show` gegen den neu gestarteten Master.
Ein älterer Daemon ohne `OmnitronAccess` kann den Berechtigungskatalog nicht bereitstellen;
die neue UI verweigert dann den Zugriff, anstatt Berechtigungen zu erfinden. Informationen zum Bereitstellen von Validierungs-Assets
ohne Ersetzen eines laufenden Frontends finden Sie im [Console-Build-Workflow](./console.md#production-build).

## Implementierung und Validierung {#implementation-and-validation}

Die Implementierung befindet sich in `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` und `webapp/src/auth/access.tsx`. Neue öffentliche Methoden erscheinen automatisch im Katalog; neue UI-Aktionen müssen ihre typisierte RPC-Berechtigung verwenden.

Integrationstests testen echte PostgreSQL-Transaktionen und HTTP-Autorisierung: Rollengrenzen, veraltete Bearbeitungen, Schutz des letzten Administrators, Rollback bei Audit-Fehlern und Widerruf zwischengespeicherter Tokens. Ein separater HTTP-Regressionstest stellt sicher, dass Viewer Traces lesen, aber keine
Spans oder Batches einspielen können und dass abgewiesene Aufrufe den Collector niemals erreichen.
Browser-Tests decken ausstehende Berechtigungen, fehlgeschlagene Aktualisierungen, Kontoänderungen und Viewer-Isolation ab. Siehe [SSH-Arbeitsbereich](./terminal.md) für terminalspezifische Besitzverhältnisse und Grenzwerte.

## Automatisierung und zukünftige Agenten {#automation-and-future-agents}

Xec-Pipeline-Methoden erfordern `admin`, einschließlich des Lesens von Definitionen und Ausführungsverläufen. Eine Ausführung revalidiert die menschliche Sitzung und erfordert einen dauerhaften Audit-Intent sowie die geprüfte Definitionsrevision. Die Anwendungs-Lebenszyklusrechte eines Operators gewähren keine beliebige Shell-Ausführung. Siehe [Xec-Automatisierung](./automation.md).

Release-Builds folgen derselben Grenze: Operatoren bauen registrierten Projektcode
mit seinen deklarierten Einstellungen. Eine explizite SDK-Quelle oder eine nicht-leere Umgebungsüberschreibung
erfordert vor der Ausführung einen revalidierten Administrator und einen dauerhaften Audit-Intent.
Beides kann verändern, welchen Code Tools ausführen. Audit-Datensätze enthalten nur
die Namen der Umgebungsvariablen, nicht deren Werte; ein Widerruf während des Audit-Schreibvorgangs
verhindert den Start des Builds.

Der lokale MCP-Server verwendet den administrativen Unix-Socket des Daemon-Eigentümers. Die Tool-Auswahl in einem Agenten-Client schränkt diese zugrunde liegende Berechtigung nicht ein. Es handelt sich nicht um eine delegierte Identität. Eingebettete Agenten erfordern einen Broker, isolierte Worker und ressourcenbezogene Berechtigungen, die von derselben Zugriffsschicht ausgewertet werden; das [Agenten-Design](./agents.md) beschreibt die Grenzen und Akzeptanztests. Dieser delegierte Pfad ist noch nicht aktiviert.
