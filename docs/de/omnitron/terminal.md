---
id: "de/omnitron/terminal"
slug: "/de/docs/omnitron/terminal"
title: "SSH-Arbeitsbereich"
description: "Mehrere SSH-Tabs über Xec mit gepinnten Hostschlüsseln, Live-Autorisierung und begrenzten Sitzungen, die mit der CLI geteilt werden."
locale: "de"
canonicalId: "omnitron/terminal"
canonicalSha256: "bbaa5831dc8b2087"
---

# SSH-Arbeitsbereich {#ssh-workspace}

Öffnen Sie den **SSH-Arbeitsbereich** über die Seitenleiste oder wählen Sie **SSH** auf einem registrierten Node. Jeder Tab öffnet eine unabhängige interaktive Shell mit der für diesen Node konfigurierten SSH-Identität. Der Arbeitsbereich unterstützt eine geteilte Ansicht, eine Terminalsuche, Schriftgrößensteuerung, das Kopieren von Auswahlen, einen lokalen Schreibschutzmodus sowie eine Überprüfung vor dem Einfügen von Zeilenumbrüchen oder Steuerzeichen.

Der Dienst läuft auf einem Master mit PostgreSQL-gestützter Authentifizierung und Auditierung. Der Daemon verwaltet die SSH-Verbindung, und die Zugangsdaten verbleiben auf dem Server. Der Browser rendert das Terminal über dynamisch nachgeladenes xterm.js; die CLI nutzt denselben `OmnitronTerminal`-RPC-Dienst. Xec übernimmt die SSH-Authentifizierung, den Protokolltransport sowie den Channel-Lebenszyklus.

## Integrationsgrenze {#integration-boundary}

Die veröffentlichte Omnitron CLI verwendet den `SSHClient` von Xec aus `@xec-sh/ssh`. [Omnitron 0.4.45](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/package.json) deklariert `^0.13.11` sowohl für das SSH- als auch für das Core-Paket von Xec. Die [Release-Checkliste](./release-readiness.md) erläutert, wie ein Runtime-Update qualifiziert wird, bevor es auf einem Controller aktiviert wird.

Der Terminaltreiber nutzt die Hostschlüssel-Prüfung sowie die `connect`- und `requestShell`-APIs des gemeinsamen Clients. Seine Verbindungsreferenz stellt Lebenszyklusereignisse bereit; die reine Transportausführung bleibt privat. SSH-Channel- und SFTP-Verträge gehören zu `@xec-sh/ssh`. Omnitron ist für Sitzungsautorisierung, Zielauswahl, PTY-Größe, Eingabesequenzierung und Ausgabespeicherung verantwortlich. Es fügt keinen zweiten Protokollclient hinzu und dupliziert weder die Authentifizierung noch den Request-Lebenszyklus von Xec.

Automatisierte Befehle und Uploads verwenden den Execution-Adapter von Xec Core. Massen-Uploads nutzen eine eigene Engine, sodass das Beenden eines Transfers keine Steuerverbindungen schließen kann. Mesh-Tunnel halten Leases im Pool des SSH-Pakets: Leerlauf- oder Lebensdauerlimits können eine Verbindung mit aktivem Lease nicht schließen. Sobald der letzte Tunnel geschlossen ist, wird die reguläre Freigabe wieder aufgenommen. Ein fehlgeschlagenes Schließen eines Tunnels wird an seinen Eigentümer zurückgemeldet und nicht als erfolgreiche Bereinigung gewertet. Interaktive Terminalsitzungen behalten ihre eigenen, unten aufgeführten Sitzungslimits bei, statt die Leerlauf-Policy eines Automatisierungspools zu übernehmen.

## Arbeiten mit Tabs {#working-with-tabs}

Die Brotkrumennavigation (Breadcrumb) identifiziert den Arbeitsbereich ohne einen doppelten Seitentitel. Die Node-Auswahl und **Neuer SSH-Tab** bleiben sichtbar; **Arbeitsbereichsaktionen** enthält die Hostschlüssel-Verifizierung, den entsprechenden CLI-Befehl sowie das Audit-Protokoll.

Die Layout-Steuerung steht standardmäßig auf **1 Bereich**: Es wird nur der ausgewählte Tab angezeigt. Die Auswahl von **2 Bereiche** aktiviert explizit die geteilte Ansicht und zeigt den ausgewählten Tab sowie seine gekoppelte Partner-Sitzung an. Das Wechseln zwischen den beiden sichtbaren Bereichen tauscht die aktive Auswahl innerhalb dieses Paares, ohne einen dritten Tab einzubeziehen; das Fokussieren des sekundären Bereichs aktiviert diesen sauber, während nur der primäre oder einzelne Bereich beim Laden oder bei einer Layout-Änderung automatisch den Tastaturfokus übernimmt. Jeder Bereich ist mit seinem stabilen Tab-Namen beschriftet. Der Arbeitsbereich teilt den verfügbaren Platz zwischen beiden Sitzungen auf: nebeneinander, wenn der Inhaltsbereich mindestens 960 px breit ist, andernfalls übereinander. Beide Bereiche bleiben innerhalb des Fensters. Wird bis auf einen Tab geschlossen, setzt dies das Layout auf einen Bereich zurück. Der Scrollback-Verlauf scrollt innerhalb jedes Terminals, und das Ändern der Fenster- oder Seitenleistengröße aktualisiert die Remote-PTY-Abmessungen. Tabs bleiben verbunden, wenn Sie der Navigation in der Console einschließlich der Brotkrumennavigation folgen.

Jeder Bereich bietet den Eingabemodus, eine Suche und ein Menü **Terminalaktionen**. **LESEN** deaktiviert lokale Tastatur- und Einfüge-Eingaben; die Berechtigungen des Remote-Kontos ändern sich dadurch nicht. Die Suche öffnen Sie über das Lupensymbol oder **Strg/⌘ + Umschalt + F**. Verwenden Sie **Enter** für den nächsten Treffer, **Umschalt + Enter** für den vorherigen Treffer und **Escape**, um zur Shell zurückzukehren. Das Aktionsmenü bietet das Kopieren der Auswahl sowie Schriftgrößen von 10 bis 24 px mit einer Rücksetzoption auf 14 px. Jeder Tab hat eine eigene Schaltfläche zum Schließen; **Entf** auf einem fokussierten Tab löst dieselbe Aktion aus. Eine laufende Sitzung erfordert eine Bestätigung mit Nennung des Ziels, auch wenn der Tab inaktiv ist. Eine bereits als geschlossen gemeldete Sitzung wird lokal ohne erneute Bestätigung oder RPC-Aufruf entfernt. Wenn sich die Shell beendet, während der Bestätigungsdialog geöffnet ist, wird die ausstehende Aktion zu einer lokalen Tab-Bereinigung. Das Schließen des aktiven Tabs wählt seinen Nachbar-Tab aus; das Schließen des letzten Tabs setzt den Fokus zurück auf **Neuer SSH-Tab**. Tab-Nummern bleiben stabil, wenn ein anderer Tab entfernt wird.

## Verbindungs- und Beendigungsstatus {#connection-and-closure-feedback}

**Neuer SSH-Tab** erstellt sofort einen ausstehenden Tab. Dieser nennt den Node und die SSH-Identität, zeigt die verstrichene Wartezeit an und bleibt reaktionsfähig, während der Daemon die Shell öffnet. Es werden weder erfundene Prozentwerte noch Handshake-Phasen angezeigt. Wenn Sie zu einem anderen Tab wechseln, bleibt diese Auswahl erhalten, sobald die neue Verbindung hergestellt ist. Doppelte Öffnungsanfragen werden blockiert, bis der Verbindungsversuch abgeschlossen ist.

Eine abgelehnte Verbindung zeigt den Grund im jeweiligen Tab an und bietet **Verbindung erneut versuchen**. Eine Transport-Zeitüberschreitung wird hingegen als **unbestätigt** angezeigt: Der Remote-Vorgang kann dennoch stattgefunden haben. Nicht verbundene Shells unterliegen dem Timeout des Daemons für Client-Verbindungsabbrüche; eine fehlgeschlagene Browser-Anfrage ist kein Nachweis für eine Beendigung. Eine fehlgeschlagene Node-/Policy-Erkennung verfügt über eine eigene Wiederholungsoption und hinterlässt keinen dauerhaften Ladezustand.

Geschlossene Bereiche behalten ihren Scrollback-Verlauf sowie, sofern verfügbar, den Beendigungsgrund und den Exit-Code. Nach einem Lese-/Schreibfehler stoppt die Eingabe sofort und die Console fordert die Beendigung an. Die Sitzung wird als **Status unbekannt** angezeigt, bis diese Beendigung bestätigt wurde. Bei einem fehlgeschlagenen manuellen Schließen bleiben der Tab und der Bestätigungsdialog mit sichtbarem Grund und Wiederholungsoption erhalten. Ein erfolgreiches Schließen entfernt den Tab. Der schreibgeschützte Eingabemodus überschreibt weder eine geschlossene Sitzung noch eine nicht verfügbare Verbindung.

## Host vor dem Verbinden verifizieren {#verify-the-host-before-connecting}

1. Registrieren Sie einen Node mit seinem SSH-Hostnamen, Port, Benutzer und den Zugangsdaten über die [Node-Befehle](./cli.md#nodes-infrastructure-machines).
2. Öffnen Sie **Arbeitsbereichsaktionen** (das Auslassungssymbol neben der Node-Auswahl) und wählen Sie **Hostschlüssel verifizieren**. Der Daemon liest den Schlüssel des Servers in einem Handshake ohne Authentifizierung aus.
3. Vergleichen Sie den SHA256-Fingerabdruck mit einer unabhängig vertrauenswürdigen Quelle, beispielsweise der Bereitstellungskonsole des Hosts. Auf einem OpenSSH-Host kann ein Administrator folgenden Befehl ausführen:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Geben Sie den verifizierten Fingerabdruck ein, um das Vertrauen zu speichern, und wählen Sie anschließend **Neuer SSH-Tab**.

Ein beobachteter Fingerabdruck ist noch kein Nachweis für die Identität des Hosts. Die Verifizierung darf nicht darin bestehen, einen Schlüssel einfach aus derselben nicht vertrauenswürdigen Netzwerkverbindung zu kopieren. Das Ersetzen eines Pins verwendet den vorherigen Pin als Compare-and-Swap-Bedingung und schließt bestehende Sitzungen für diesen Node. Ein Pin gilt jeweils für den registrierten Host, Port und Benutzernamen; eine Änderung dieses Ziels erfordert eine erneute Verifizierung.

Derselbe registrierte Fingerabdruck schützt auch automatisierte Befehle, Datei-Uploads und Mesh-Tunneling. Für ein nicht gepinntes Automatisierungsziel kann Xec einen vorhandenen, vertrauenswürdigen `known_hosts`-Eintrag auf dem Controller verwenden. Interaktive Sitzungen erfordern hingegen zwingend einen verifizierten Registrierungs-Pin. Ein Stack, der ein anderes SSH-Konto oder einen anderen Port wählt, muss eigene Zugangsdaten bereitstellen.

Wenn Sie einen registrierten Host, SSH-Port oder ein Konto ersetzen, geben Sie die Zugangsdaten in derselben Aktualisierung an oder löschen Sie sie explizit. Schlägt das Speichern der neuen Zugangsdaten fehl, bleibt die ersetzte Registrierung ohne aktive Zugangsdaten bestehen. Wiederholen Sie die Aktualisierung für diese Registrierung und verifizieren Sie den Host-Fingerabdruck vor der Verwendung. Ein bereits abgesetzter Remote-Befehl kann nach einer Vertrauensänderung noch zu Ende laufen.

Pins werden im SQLite-State-Store des Daemons gespeichert. Das Öffnen eines Terminals erfordert vor der Authentifizierung eine exakte Übereinstimmung des Pins. Hostschlüssel-Prüfung und Terminalöffnung nutzen den begrenzten Verbindungs- und Shell-Request-Lebenszyklus von Xec. SSH-Adapterpools halten unterschiedliche Hostschlüssel-Policies getrennt und bewahren sie bei einem erneuten Verbindungsaufbau auf.

## Entsprechender CLI-Workflow {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Verwenden Sie `--expect <fingerprint>` in nicht-interaktiven Prüfungen, um die vollständige registrierte Node-ID sowie übereinstimmende beobachtete und vertrauenswürdige SHA256-Fingerabdrücke vorauszusetzen. Die Node-Auswahl akzeptiert einen registrierten Namen oder eine ID. `Ctrl+]` schließt das CLI-Terminal und stellt die lokalen Terminaleinstellungen wieder her. **CLI-Befehl kopieren** in der Console erzeugt denselben Node-Befehl.

Das Auflisten und Schließen von Terminals ist auf die Eigentümeridentität des Aufrufers beschränkt. Lokale CLI-Sitzungen gehören zur vom Betriebssystem autorisierten lokalen Daemon-Identität; Browser-Sitzungen gehören zum menschlichen Konto und seiner spezifischen authentifizierten Sitzung. Eine andere Browser-Anmeldung, selbst mit demselben Konto, kann ein bestehendes Terminal weder auslesen noch steuern.

## Sitzungslebensdauer und Limits {#session-lifetime-and-limits}

| Einstellung | Standardwert |
| --- | --- |
| Aktiviert | `true` auf einem Master |
| Aktive Sitzungen im gesamten Daemon | 32 |
| Aktive Sitzungen pro Eigentümer | 8 |
| Leerlauf ohne Eingabe | 15 Minuten |
| Absolute Lebensdauer | 8 Stunden |
| Keine Ausgabe-Lesevorgänge vom Client | 90 Sekunden |
| Vorgehaltene Server-Ausgabe pro Sitzung | 256 KiB |
| Maximaler Ausgabe-Lesevorgang | 64 KiB |
| Maximale Eingabe pro RPC | 8 KiB |
| Aufbewahrung geschlossener Sitzungen | 60 Sekunden |

Passen Sie `TerminalPolicy` programmatisch über `IDaemonConfig.terminal` an (zum Beispiel in `DaemonStartOptions`; `terminal` wird weder aus `omnitron.config.ts` noch aus `~/.omnitron/config.json` eingelesen):

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

Anzahlswerte müssen positive Ganzzahlen sein; die unterstützten Obergrenzen liegen bei 128 daemonweit und 32 pro Eigentümer. `enabled: false` deaktiviert das Erstellen von Terminals. Bauen Sie den Daemon neu und starten Sie ihn neu, um neuen Backend-Code oder eine neue Startkonfiguration zu übernehmen; ein reiner Frontend-Rebuild registriert keine neuen RPC-Dienste.

Die Ausgabe wird als Base64-Bytes mit einem absoluten Byte-Cursor übertragen, wobei UTF-8-Grenzen und Terminalprotokolle gewahrt bleiben. Ein langsamer Leser erhält eine explizite Anzahl verworfener Bytes. `hasMore` ermöglicht es dem Client, vorgehaltene Ausgaben nach dem Schließen einer Shell vollständig abzurufen. Eingaben werden sequenziert und dedupliziert; ein mehrdeutiger Schreibfehler schließt die Sitzung, anstatt einen Befehl erneut auszuführen.

Das Schließen einer Sitzung ist idempotent, nachdem ihr vorgehaltener Serverzustand abgelaufen ist, sodass ein alter Tab weiterhin entfernt werden kann. Dieser Vorgang erfordert jedoch weiterhin aktuelle Administratorrechte. Eine aktive Sitzung, die einer anderen Anmeldung gehört, bleibt unzugänglich.

## Autorisierung und Audit {#authorization-and-audit}

SSH erfordert die Administratorrolle und eine aktuelle menschliche Sitzung oder die vertrauenswürdige lokale Unix-Socket-Identität. Eine maschinelle `service_role` kann kein interaktives Terminal öffnen. Der Daemon überprüft Autorisierung und Eigentümerschaft bei jeder Methode erneut; sein Zweisekunden-Sweep schließt zudem widerrufene Sitzungen, entfernte Ziele und abgelaufene Shells.

Sowohl das Speichern des Host-Vertrauens als auch das Öffnen eines Terminals erfordern vorab einen Audit-Eintrag. Das Audit erfasst Zielidentität, Eigentümerschaft und Lebenszyklusereignisse. Es protokolliert bewusst keine Befehle, Terminalausgaben, Passwörter oder Schlüsselmaterial. Verwenden Sie **Audit** oder `omnitron audit --resource terminal`. Ein Audit der Sitzungslebensdauer ist kein Shell-Transkript.

Verwenden Sie außerhalb von Loopback-Verbindungen HTTPS. xterm.js läuft ohne automatisches Öffnen von URLs und ohne OSC-52-Zwischenablageschreibzugriffe. Das Einfügen mehrzeiliger Inhalte oder von Steuerzeichen erfordert eine Überprüfung. **Schreibgeschützt** deaktiviert die Eingabe für diesen Bereich; es handelt sich um eine lokale Bedienungsfunktion, nicht um eine separate Serverberechtigung. Die Remote-Shell behält weiterhin die vollständigen Betriebssystemrechte des registrierten SSH-Benutzers.

## Was erhalten bleibt {#what-persists}

Tabs und ihre Ausgaben bleiben bei der Navigation innerhalb der aktuellen Console erhalten. Ein Neuladen des Browsers oder ein Neustart des Daemons überdauern sie jedoch nicht. Das Schließen des Browsers beendet die Sitzung nach Ablauf des Verbindungsabbruch-Timeouts. Es werden keine Befehle automatisch wiederholt und keine Shells automatisch wieder verbunden. Verwenden Sie einen Remote-Terminal-Multiplexer, wenn der Workload selbst eine Verbindung überdauern muss.

Dieser Arbeitsbereich stellt interaktive PTY-Shells bereit. Dateiübertragung, Jump-Host-Konfiguration, SSH-Agent-Forwarding, geteilte Sitzungen und eine dauerhafte Sitzungsaufzeichnung werden hier nicht bereitgestellt. Vor einer Aufnahme erfordern diese Funktionen jeweils ein eigenes Berechtigungs- und Lebenszyklusdesign.

Siehe [Console-Zugriff](./access.md), die [Xterm-Sicherheitsrichtlinien](https://xtermjs.org/docs/guides/security/) und die [OpenSSH-Fingerabdruckprüfung](https://man.openbsd.org/ssh-keygen.1).
