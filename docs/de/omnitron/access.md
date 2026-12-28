---
id: "de/omnitron/access"
slug: "/de/docs/omnitron/access"
title: "Console-Zugriff"
description: "Menschliche Rollen, effektive RPC-Berechtigungen, Kontoverwaltung und Sitzungswiderruf – gemeinsam genutzt von Console und CLI."
locale: "de"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Console-Zugriff {#console-access}

Die Seite **Access** (`/access`) zeigt die Berechtigungen des aktuellen Kontos an. Administratoren können Konten erstellen, Rollen ändern und Sitzungen widerrufen. `omnitron access` ruft denselben `OmnitronAccess`-Dienst auf. Der Dienst läuft auf einem Master mit PostgreSQL und einem Audit-Dienst.

## Eine Richtlinie über alle Schnittstellen hinweg {#one-policy-across-interfaces}

Der Daemon veröffentlicht Methoden mit Titan-Metadaten `@Public({ auth: … })`. `OmnitronAccess.describe()` liest diese Metadaten aus den tatsächlich in Netron registrierten Diensten aus und wertet sie mit dem Access-Validator und Authorization-Manager von Titan aus. Der Browser erhält einen Katalog von `service.method`-Funktionen; er pflegt keine zweite Matrix zur Zuordnung von Rollen zu Aktionen.

| Rolle | Verwendungszweck | Beispiele |
| --- | --- | --- |
| `viewer` | Infrastruktur beobachten | Status, Logs, Metriken, Health und Deployment-Verlauf |
| `operator` | Anwendungen betreiben | Leserechte von Viewer sowie Lebenszyklus-, Deployment- und zulässige Node-Operationen |
| `admin` | Control Plane verwalten | Aktionen von Operator sowie Konten, Konfiguration, Secrets, SSH-Terminals und Automatisierung mit beliebigem Code |

Trace-Lesevorgänge (`getTrace`, `queryTraces`, `getServiceMap`) sind für Viewer zulässig.
Die Trace-Erfassung (`ingestSpan`, `ingestBatch`) schreibt Monitoring-Daten und erfordert
`operator` oder `admin`; der Viewer-Zugriff umfasst nicht das Übermitteln von Telemetrie.
Diese RPC-Methoden gewähren Maschinenidentitäten keinen impliziten Zugriff.

Dies sind die vorhandenen Daemon-Rollen, definiert über `@omnitron-dev/access/roles`. Die genauen Berechtigungen stammen von der jeweiligen RPC-Methode, nicht aus dieser Zusammenfassung. `service_role` ist eine separate Maschinenidentität und kann keinem menschlichen Konto zugewiesen werden.

Der schlanke Einstiegspunkt `@omnitron-dev/prism/auth` von Prism stellt Guards bereit, ohne Authentifizierungsformulare oder Layouts zu importieren. Console steuert Navigation, Seitenaufrufe, Änderungselemente und Dialoge anhand des Katalogs. Solange sie sichtbar ist, erfolgt alle 15 Sekunden eine Aktualisierung; eine fehlgeschlagene Aktualisierung löscht die effektiven Berechtigungen, bis die Überprüfung erfolgreich ist. Eine Rollenänderung wird vom Server unabhängig von diesem Aktualisierungsintervall durchgesetzt.

Eine Katalogberechtigung beschreibt eine Regel auf Methodenebene. Ressourceneigentümerschaft, aktive Sitzungen und weitere Prüfungen gelten beim Aufruf weiterhin. Dynamische Richtlinien, die Aufrufargumente benötigen, sind als **Conditional** markiert, und die UI gewährt sie nicht spekulativ. Ein ausgeblendetes Steuerelement ersetzt niemals die serverseitige Autorisierung.

## Konten verwalten {#manage-accounts}

Erstellen Sie unter **Access → Console accounts** ein benanntes Konto mit der am wenigsten privilegierten geeigneten Rolle. Standardmäßig wird bei der Erstellung die Rolle Viewer zugewiesen. Benutzernamen erlauben 1–128 Buchstaben, Ziffern sowie `. _ @ + -` und müssen mit einem Buchstaben oder einer Ziffer beginnen. Für das initiale Passwort und spätere Passwortänderungen gilt dieselbe Validierung: mindestens 15 Unicode-Zeichen und höchstens 256 UTF-8-Bytes. Secrets werden niemals in Kontolisten oder Audit-Details aufgenommen.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

In einem Terminal öffnet `--password-stdin` eine verdeckte Eingabeaufforderung. Eine Pipe wird bis zum EOF gelesen. Geben Sie Passwörter nicht in Shell-Argumenten oder eingecheckten Skripten an. Die Kontoerstellung im Browser erfordert HTTPS, mit einer Loopback-Ausnahme für die lokale Entwicklung.

Kontolisten enthalten höchstens 100 Einträge und einen Fortsetzungs-Cursor. Verwenden Sie `omnitron access users --after <id>` für die nächste Seite. Das globale Flag `--json` wird unterstützt.

### Gleichzeitige Anmeldungen {#concurrent-sign-ins}

Fehlgeschlagene Passwortprüfungen für dasselbe Konto werden in PostgreSQL auch dann kumuliert, wenn mehrere Anfragen gleichzeitig eintreffen. Sobald das Konto gesperrt ist, lehnt es neue Anmeldungen bis zum gespeicherten Ablaufzeitpunkt ab. Eine erfolgreiche Anmeldung prüft erneut den aktuellen Passwortdatensatz, eine etwaige Sperre sowie die Rolle, erstellt dann die Sitzung und setzt den Zähler in einer einzigen Transaktion zurück. Ein Datenbankfehler macht beide Schreibvorgänge rückgängig. Dieselbe Richtlinie gilt, wenn eine Console-Anfrage den Dienst über HTTP oder WebSocket erreicht.

## Rollen ändern und Sitzungen widerrufen {#change-roles-and-revoke-sessions}

Prüfen Sie zuerst die aktuelle Rolle und übergeben Sie diese dann als erwarteten vorherigen Wert:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Rollenänderungen werden in PostgreSQL serialisiert und validieren den Akteur innerhalb der Transaktion erneut. Eine veraltete erwartete Rolle schlägt fehl, anstatt die Änderung eines anderen Administrators zu überschreiben. Der letzte Administrator kann nicht herabgestuft werden. Ein menschlicher Administrator kann seine eigene Rolle nicht ändern; ziehen Sie dafür einen anderen Administrator hinzu. Die lokale CLI, die nur dem Eigentümer zur Verfügung steht, behält ihren vom Betriebssystem autorisierten Wiederherstellungspfad.

Das Ändern einer Rolle löscht die Sitzungen dieses Kontos und protokolliert `account.role.change` in derselben Transaktion. Das Erstellen eines Kontos protokolliert `account.create`; ein expliziter Widerruf protokolliert `account.sessions.revoke`. Schlägt das Einfügen des Audit-Eintrags fehl, wird die Transaktion zurückgerollt. Lesen Sie die Ereignisse unter **Audit** oder mit `omnitron audit --resource account`.

Der Audit-Trail unterscheidet zwischen einem menschlichen oder lokalen CLI-Aufrufer (`user`), einem Control-Plane-Peer (`service`) und autonomen Daemon-Aufgaben (`system`). Ein Dienst behält seine authentifizierte Subjekt-ID; eine ID macht ihn nicht zu einem Menschen. Console und CLI zeigen neben dieser ID die Dienstart an. Bestehende Audit-Zeilen behalten ihre ursprünglichen Nachweise und werden nicht rückwirkend umbenannt.

Nach dem Commit macht der Daemon zwischengespeicherte Tokens ungültig und entzieht zugelassenen persistenten Peers die Berechtigung. Eine bereits laufende Validierung kann nach einem Widerruf keine zwischengespeicherte Berechtigung wiederherstellen. SSH prüft die aktive Sitzung bei jeder Operation sowie während seines zweisekündigen Lebenszyklus-Checks. Das Konto muss sich erneut anmelden, um seine neue Rolle zu erhalten.

Jeder authentifizierte HTTP-, WebSocket- und TCP-Aufruf prüft ebenfalls seine zugelassene Identität. Menschliche JWTs erfordern eine aktive Master-Sitzung (`sid`); eine signierte Rolle ohne Sitzung reicht nicht aus. Eine Rollenänderung weist einen bestehenden Peer ab, anstatt dessen Berechtigungen nach der Methodenprüfung zu ändern. Ein abgelaufenes JWT muss erneuert werden, auch wenn sein Socket verbunden bleibt. Ein Ausfall des Session-Stores gibt `503 SESSION_STORE_UNAVAILABLE` zurück, keinen fälschlichen Widerruf.

Event-Abonnements prüfen die Berechtigung vor jeder Zustellung erneut. Jeder Peer hat einen laufenden Sendevorgang, höchstens 256 eingereihte Ereignisse und 1 MiB eingereihte Nutzlast; ein einzelnes Ereignis ist auf 256 KiB begrenzt. Ein Autorisierungsfehler, ein Zustell-Timeout oder ein Überlauf schließt den Stream, sodass Console wieder auf Polling zurückgreift. Dies ist ein Live-Benachrichtigungsstream, kein erneut abspielbares Ereignisjournal; beim erneuten Verbinden wird der maßgebliche Zustand aktualisiert.

Ein Widerruf beendet Sitzungen; er deaktiviert kein Konto und ändert nicht dessen Passwort. Der Eigentümer kann sich erneut anmelden. Das Ändern des eigenen Passworts behält die Sitzung des Aufrufers bei und widerruft die übrigen. Eine Abmeldung macht ebenfalls zwischengespeicherte Berechtigungen für die betroffene Sitzung ungültig.

## Geltungsbereich und Erweiterungspunkte {#scope-and-extension-points}

Console-Rollen regeln die Infrastrukturverwaltung. Anwendungsbenutzer, Organisationsmitgliedschaften und mandantenspezifische Richtlinien gehören zur Zugriffsschicht der Anwendung; siehe [Authentifizierung und Autorisierung](../auth/index.md). Die Auswahl eines Projekts in Console filtert den Arbeitsbereich und stellt **keine** Mandanten-Sicherheitsgrenze dar.

Diese Version verwaltet die drei festen Daemon-Rollen. Sie enthält keine Bearbeitung benutzerdefinierter Rollen, keine projektbezogenen Berechtigungen, keine Einladungen, keine Kontosperrung, kein SSO, keine allgemeinen Passkeys für die Console-Benutzeranmeldung und keine MFA-Registrierung (die Wiederherstellung durch den Installationseigentümer nutzt eine separate, in Betrieb genommene Passkey-Zeremonie unter `/auth/owner-recovery/enroll`; siehe [Wiederherstellung durch den Installationseigentümer](./auth-rbac.md#installation-owner-recovery)). Die Zweitfaktor-Felder der Datenbank allein aktivieren diese Abläufe nicht. Fügen Sie solche Funktionen über die gemeinsame Zugriffsrichtlinie und die serverseitige Autorisierung hinzu, bevor Sie Steuerelemente in Console bereitstellen.

## Aktivierung {#activation}

Aktualisieren Sie das Master-Backend und Console gemeinsam als ein Release. Prüfen Sie vor dem
Umschalten des ausgelieferten Frontends `omnitron access show` gegen den neu gestarteten Master.
Ein älterer Daemon ohne `OmnitronAccess` kann den Berechtigungskatalog nicht bereitstellen;
die neue UI verweigert dann den Zugriff, anstatt Berechtigungen zu erfinden. Informationen zum
Bereitstellen von Validierungs-Assets ohne Ersetzen eines laufenden Frontends finden Sie im
[Console-Build-Workflow](./console.md#production-build).

## Implementierung und Validierung {#implementation-and-validation}

Die Implementierung befindet sich in `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` und `webapp/src/auth/access.tsx`. Neue öffentliche Methoden erscheinen automatisch im Katalog; neue UI-Aktionen müssen ihre typisierte RPC-Berechtigung verwenden.

Integrationstests prüfen echte PostgreSQL-Transaktionen und HTTP-Autorisierung: Rollengrenzen, veraltete Änderungen, Schutz des letzten Administrators, Rollback bei Audit-Fehlern und Widerruf zwischengespeicherter Tokens. Ein separater HTTP-Regressionstest stellt sicher, dass Viewer Traces lesen können, aber keine
Spans oder Batches einspeisen können und dass abgelehnte Aufrufe den Collector niemals erreichen.
Browser-Tests decken ausstehende Berechtigungen, fehlgeschlagene Aktualisierungen, Kontoänderungen und die Isolierung von Viewern ab. Terminalspezifische Eigentümerschaft und Limits finden Sie unter [SSH-Arbeitsbereich](./terminal.md).

## Automatisierung und zukünftige Agents {#automation-and-future-agents}

Xec-Pipeline-Methoden erfordern `admin`, einschließlich des Lesens von Definitionen und Ausführungsverläufen. Eine Ausführung validiert die menschliche Sitzung erneut und erfordert einen dauerhaften Audit-Intent sowie die geprüfte Definitionsrevision. Die Anwendungs-Lebenszyklusrechte eines Operators gewähren keine beliebige Shell-Ausführung. Siehe [Xec-Automatisierung](./automation.md).

Release-Builds folgen derselben Grenze: Operatoren bauen registrierten Projektcode
mit seinen deklarierten Einstellungen. Eine explizite SDK-Quelle oder eine nicht leere
Überschreibung von Umgebungsvariablen erfordert vor der Ausführung einen erneut
validierten Administrator sowie einen dauerhaften Audit-Intent. Beides kann ändern,
welchen Code Werkzeuge ausführen. Audit-Datensätze enthalten nur die Namen der
Umgebungsvariablen, nicht deren Werte; ein Widerruf während des Schreibens des
Audit-Eintrags verhindert den Start des Builds.

Der lokale MCP-Server nutzt den administrativen Unix-Socket des Daemon-Eigentümers. Die Tool-Auswahl in einem Agent-Client schränkt diese zugrunde liegende Berechtigung nicht ein. Es handelt sich dabei nicht um eine delegierte Identität. Eingebettete Agents erfordern einen Broker, isolierte Worker und ressourcenbezogene Berechtigungen, die von derselben Zugriffsschicht ausgewertet werden; das [Agent-Design](./agents.md) beschreibt diese Grenze und die Abnahmetests. Dieser delegierte Pfad ist noch nicht aktiviert.
