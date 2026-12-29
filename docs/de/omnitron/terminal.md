---
id: "de/omnitron/terminal"
slug: "/de/docs/omnitron/terminal"
title: "SSH-Arbeitsbereich"
description: "Mehrere SSH-Tabs über Xec, mit gepinnten Host-Schlüsseln, Live-Autorisierung und begrenzten Sitzungen, die mit der CLI geteilt werden."
locale: "de"
canonicalId: "omnitron/terminal"
canonicalSha256: "b8b51bb734dc0e6f"
---

# SSH-Arbeitsbereich {#ssh-workspace}

Öffnen Sie **SSH-Arbeitsbereich** über die Seitenleiste oder **SSH** bei einem registrierten Node. Jeder Tab erstellt eine unabhängige interaktive Shell mit der für diesen Node konfigurierten SSH-Identität. Der Arbeitsbereich unterstützt eine geteilte Ansicht, Terminalsuche, Schriftgrößensteuerung, Kopieren der Auswahl, einen lokalen Schreibschutzmodus sowie eine Überprüfung vor dem Einfügen von Zeilenumbrüchen oder Steuerzeichen.

Der Dienst läuft auf einem Master mit PostgreSQL-gestützter Authentifizierung und Auditierung. Der Daemon verwaltet die SSH-Verbindung. Zugangsdaten bleiben auf dem Server. Der Browser rendert das Terminal über nachgeladenes xterm.js; die CLI nutzt denselben `OmnitronTerminal`-RPC-Dienst. Xec übernimmt die SSH-Authentifizierung, den Protokolltransport und den Kanal-Lebenszyklus.

## Integrationsgrenze {#integration-boundary}

Die veröffentlichte Omnitron-CLI verwendet den `SSHClient` von Xec aus `@xec-sh/ssh`. [Omnitron 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/package.json) deklariert `^0.13.10` sowohl für das SSH- als auch für das Core-Paket von Xec. Die [Release-Checkliste](./release-readiness.md) erläutert, wie ein Runtime-Update qualifiziert wird, bevor es auf einem Controller aktiviert wird.

Der Terminaltreiber nutzt die Host-Key-Probe sowie die APIs `connect` und `requestShell` des gemeinsamen Clients. Seine Verbindungsreferenz stellt Lebenszyklus-Ereignisse bereit; die rohe Transportausführung bleibt privat. SSH-Kanal- und SFTP-Verträge gehören zu `@xec-sh/ssh`. Omnitron ist für Sitzungsautorisierung, Zielauswahl, PTY-Größe, Eingabesequenzierung und Ausgabespeicherung zuständig. Es fügt keinen zweiten Protokoll-Client hinzu und dupliziert weder die Authentifizierung noch den Request-Lebenszyklus von Xec.

Automatisierte Befehle und Uploads verwenden den Ausführungsadapter von Xec Core. Massenuploads verfügen über eine eigene Engine, sodass das Beenden eines Transfers keine Steuerverbindungen schließen kann. Mesh-Tunnel halten Leases im Pool des SSH-Pakets: Leerlauf- oder Laufzeitlimits können eine Verbindung mit aktivem Lease nicht schließen. Sobald der letzte Tunnel geschlossen wird, setzt die normale Freigabe wieder ein. Ein fehlgeschlagenes Schließen eines Tunnels wird an seinen Eigentümer zurückgemeldet; es wird nicht als erfolgreiche Bereinigung gemeldet. Interaktive Terminalsitzungen behalten ihre eigenen, unten aufgeführten Sitzungslimits bei, anstatt die Leerlauf-Richtlinie eines Automatisierungspools zu übernehmen.

## Arbeiten mit Tabs {#working-with-tabs}

Die Breadcrumb-Navigation kennzeichnet den Arbeitsbereich ohne doppelten Seitentitel. Die Node-Auswahl und **Neuer SSH-Tab** bleiben sichtbar; **Arbeitsbereichsaktionen** enthält die Host-Schlüssel-Verifizierung, den äquivalenten CLI-Befehl und das Audit-Protokoll.

Die Layout-Steuerung steht standardmäßig auf **1 Bereich**: Es wird nur der ausgewählte Tab angezeigt. Die Auswahl von **2 Bereiche** aktiviert explizit die geteilte Ansicht und zeigt den ausgewählten Tab zusammen mit seiner gekoppelten Partner-Sitzung an. Der Wechsel zwischen den beiden sichtbaren Bereichen tauscht die aktive Auswahl innerhalb dieses Paars, ohne einen dritten Tab hinzuzuziehen; das Fokussieren des sekundären Bereichs aktiviert diesen sauber, während beim Mounten oder bei einer Layout-Änderung nur der primäre oder einzelne Bereich automatisch den Tastaturfokus übernimmt. Jeder Bereich ist mit seinem stabilen Tab-Namen beschriftet. Der Arbeitsbereich teilt den verfügbaren Platz zwischen den beiden Sitzungen auf: nebeneinander, wenn der Inhaltsbereich mindestens 960 px breit ist, andernfalls übereinander. Beide Bereiche bleiben innerhalb des Fensters. Wird bis auf einen Tab geschlossen, wird das Layout wieder auf einen Bereich zurückgesetzt. Der Scrollback-Puffer scrollt innerhalb jedes Terminals, und eine Größenänderung des Fensters oder der Seitenleiste aktualisiert die Remote-PTY-Abmessungen. Tabs bleiben verbunden, wenn Sie der Console-Navigation einschließlich Breadcrumbs folgen.

Jeder Bereich bietet einen Eingabemodus, eine Suche und ein Menü **Terminal-Aktionen**. **NUR LESEN** deaktiviert lokale Tastatur- und Einfüge-Eingaben; die Berechtigungen des Remote-Kontos werden dadurch nicht geändert. Die Suche öffnet sich über die Lupe oder **Strg/⌘ + Umschalt + F**. Verwenden Sie **Enter** für den nächsten Treffer, **Umschalt + Enter** für den vorherigen Treffer und **Escape**, um zur Shell zurückzukehren. Das Aktionsmenü bietet das Kopieren der Auswahl sowie Textgrößen von 10 bis 24 px mit einem Reset auf 14 px. Jeder Tab verfügt über eine eigene Schaltfläche zum Schließen. **Entf** auf einem fokussierten Tab löst dieselbe Aktion aus. Eine laufende Sitzung erfordert eine Bestätigung unter Nennung ihres Ziels, auch wenn der zugehörige Tab inaktiv ist. Eine bereits als geschlossen gemeldete Sitzung wird lokal ohne weitere Bestätigung oder RPC-Aufruf entfernt. Wenn die Shell beendet wird, während der Bestätigungsdialog geöffnet ist, wird die ausstehende Aktion zu einer lokalen Tab-Bereinigung. Beim Schließen des aktiven Tabs wird der benachbarte Tab ausgewählt; beim Schließen des letzten Tabs kehrt der Fokus zu **Neuer SSH-Tab** zurück. Tab-Nummern bleiben stabil, wenn ein anderer Tab entfernt wird.

## Verbindungs- und Schließfeedback {#connection-and-closure-feedback}

**Neuer SSH-Tab** erstellt sofort einen ausstehenden Tab. Er nennt den Node und die SSH-Identität, zeigt die verstrichene Wartezeit an und bleibt reaktionsfähig, während der Daemon die Shell öffnet. Es gibt keine erfundenen Prozentangaben oder Handshake-Phasen. Wenn Sie zu einem anderen Tab wechseln, bleibt diese Auswahl erhalten, sobald die neue Verbindung hergestellt ist. Doppelte Öffnungsanfragen werden blockiert, bis der aktuelle Versuch abgeschlossen ist.

Eine abgelehnte Verbindung zeigt den Grund im jeweiligen Tab an und bietet **Verbindung erneut versuchen** an. Bei einer Überschreitung des Transport-Zeitlimits wird stattdessen **unbestätigt** angezeigt: Der Remote-Vorgang kann dennoch stattgefunden haben. Nicht verbundene Shells unterliegen dem Timeout des Daemons für Client-Verbindungsabbrüche; eine fehlgeschlagene Browser-Anfrage ist kein Beleg für das Schließen. Eine fehlgeschlagene Node-/Policy-Erkennung besitzt eine eigene Wiederholungsoption und hinterlässt keinen dauerhaften Ladezustand.

Geschlossene Bereiche behalten ihren Scrollback-Puffer sowie – sofern verfügbar – den Beendigungsgrund und den Exit-Code. Nach einem Lese-/Schreibfehler stoppt die Eingabe sofort und Console fordert das Schließen an. Die Sitzung wird als **Status unbekannt** angezeigt, bis dieses Schließen bestätigt wurde. Bei einem fehlgeschlagenen manuellen Schließen bleiben der Tab und der Bestätigungsdialog mit einer sichtbaren Begründung und einer Wiederholungsoption erhalten. Ein erfolgreiches Schließen entfernt den Tab. Der schreibgeschützte Eingabemodus setzt weder eine geschlossene Sitzung noch eine nicht verfügbare Verbindung außer Kraft.

## Host vor dem Verbinden verifizieren {#verify-the-host-before-connecting}

1. Registrieren Sie einen Node mit seinem SSH-Hostnamen, Port, Benutzer und seinen Zugangsdaten mithilfe der [Node-Befehle](./cli.md#nodes-infrastructure-machines).
2. Öffnen Sie **Arbeitsbereichsaktionen** (das Auslassungszeichen neben der Node-Auswahl) und wählen Sie **Host-Schlüssel verifizieren**. Der Daemon liest den Schlüssel des Servers in einem Handshake ohne Authentifizierung aus.
3. Vergleichen Sie den SHA256-Fingerabdruck mit einer unabhängig vertrauenswürdigen Quelle, etwa der Bereitstellungskonsole des Hosts. Bei einem OpenSSH-Host kann ein Administrator folgenden Befehl ausführen:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Geben Sie den verifizierten Fingerabdruck ein, um das Vertrauen zu speichern, und wählen Sie anschließend **Neuer SSH-Tab**.

Ein ausgelesener Fingerabdruck ist kein Beweis für die Host-Identität. Die Verifizierung darf nicht darin bestehen, einen Schlüssel aus derselben nicht vertrauenswürdigen Netzwerkverbindung zu kopieren. Das Ersetzen eines Pins verwendet den vorherigen Pin als Compare-and-Swap-Bedingung und schließt die Sitzungen für diesen Node. Ein Pin gilt für den registrierten Host, Port und Benutzernamen; eine Änderung dieses Ziels erfordert eine erneute Verifizierung.

Derselbe registrierte Fingerabdruck schützt automatisierte Befehle, Datei-Uploads und Mesh-Tunneling. Für ein nicht gepinntes Automatisierungsziel kann Xec einen vorhandenen vertrauenswürdigen `known_hosts`-Eintrag auf dem Controller verwenden. Interaktive Sitzungen erfordern einen verifizierten Registrierungs-Pin. Ein Stack, der ein anderes SSH-Konto oder einen anderen Port auswählt, muss eigene Zugangsdaten bereitstellen.

Wenn Sie einen registrierten Host, SSH-Port oder ein Konto ersetzen, geben Sie in derselben Aktualisierung dessen Zugangsdaten an oder löschen Sie sie explizit. Wenn das Speichern der neuen Zugangsdaten fehlschlägt, bleibt die Ersatzregistrierung ohne aktive Zugangsdaten bestehen. Wiederholen Sie die Aktualisierung für diese Registrierung und verifizieren Sie den Host-Fingerabdruck vor der Verwendung. Ein bereits abgesetzter Remote-Befehl kann nach einer Vertrauensänderung noch abgeschlossen werden.

Pins werden im SQLite-State-Store des Daemons gespeichert. Das Öffnen eines Terminals erfordert vor der Authentifizierung eine exakte Übereinstimmung des Pins. Host-Key-Probing und das Öffnen von Terminals nutzen den begrenzten Verbindungs- und Shell-Request-Lebenszyklus von Xec. SSH-Adapter-Pools halten unterschiedliche Host-Key-Policies getrennt und bewahren sie bei einem erneuten Verbindungsaufbau.

## Äquivalenter CLI-Workflow {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Die Node-Auswahl akzeptiert einen registrierten Namen oder eine ID. `Ctrl+]` schließt das CLI-Terminal und stellt die lokalen Terminaleinstellungen wieder her. **CLI-Befehl kopieren** in Console erzeugt denselben Node-Befehl.

Das Auflisten und Schließen von Terminals ist auf die Eigentümer-Identität des Aufrufers beschränkt. Lokale CLI-Sitzungen gehören zur vom Betriebssystem autorisierten lokalen Daemon-Identität; Browser-Sitzungen gehören zum menschlichen Konto und seiner jeweiligen authentifizierten Sitzung. Eine andere Browser-Anmeldung kann ein bestehendes Terminal nicht lesen oder steuern, selbst wenn sie für dasselbe Konto erfolgt.

## Sitzungslaufzeit und Limits {#session-lifetime-and-limits}

| Einstellung | Standard |
| --- | --- |
| Aktiviert | `true` auf einem Master |
| Aktive Sitzungen über den gesamten Daemon | 32 |
| Aktive Sitzungen pro Eigentümer | 8 |
| Leerlauf ohne Eingabe | 15 Minuten |
| Maximale Gesamtlaufzeit | 8 Stunden |
| Keine Ausgabe-Lesevorgänge durch den Client | 90 Sekunden |
| Auf dem Server vorgehaltene Ausgabe pro Sitzung | 256 KiB |
| Maximale Ausgabelesegröße | 64 KiB |
| Maximale Eingabe pro RPC | 8 KiB |
| Aufbewahrung geschlossener Sitzungen | 60 Sekunden |

Passen Sie `TerminalPolicy` programmgesteuert über `IDaemonConfig.terminal` an (beispielsweise in `DaemonStartOptions`; `terminal` wird nicht aus `omnitron.config.ts` oder `~/.omnitron/config.json` gelesen):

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

Anzahlen müssen positive Ganzzahlen sein; die unterstützten Obergrenzen liegen bei 128 daemonweit und 32 pro Eigentümer. `enabled: false` deaktiviert die Erstellung von Terminals. Erstellen Sie den Daemon neu und starten Sie ihn neu, um neuen Backend-Code oder eine geänderte Startkonfiguration anzuwenden; ein alleiniger Frontend-Rebuild registriert keine neuen RPC-Dienste.

Die Ausgabe wird als Base64-Bytes mit einem absoluten Byte-Cursor übertragen, wodurch UTF-8-Grenzen und Terminalprotokolle erhalten bleiben. Ein langsamer Leser erhält eine explizite Anzahl verworfener Bytes. `hasMore` ermöglicht es dem Client, vorgehaltene Ausgaben nach dem Schließen einer Shell vollständig abzurufen. Eingaben werden sequenziert und dedupliziert; ein mehrdeutiger Schreibfehler schließt die Sitzung, anstatt einen Befehl erneut auszuführen.

Das Schließen einer Sitzung ist idempotent, nachdem ihr auf dem Server vorgehaltener Zustand abgelaufen ist, sodass ein alter Tab weiterhin entfernt werden kann. Dieser Vorgang erfordert weiterhin aktuelle Administratorrechte. Eine aktive Sitzung, die einer anderen Anmeldung gehört, bleibt unzugänglich.

## Autorisierung und Audit {#authorization-and-audit}

SSH erfordert die Administratorrolle und eine aktuelle menschliche Sitzung oder die vertrauenswürdige lokale Unix-Socket-Identität. Eine maschinelle `service_role` kann kein interaktives Terminal öffnen. Der Daemon überprüft Autorisierung und Eigentümerschaft bei jeder Methode erneut; sein Zwei-Sekunden-Durchlauf schließt außerdem widerrufene Sitzungen, entfernte Ziele und abgelaufene Shells.

Host-Vertrauen und das Öffnen eines Terminals erfordern vor dem Fortfahren einen Audit-Eintrag. Das Audit erfasst Zielidentität, Eigentümerschaft und Lebenszyklus-Ereignisse. Es protokolliert bewusst keine Befehle, Terminalausgaben, Passwörter oder Schlüsselmaterial. Verwenden Sie **Audit** oder `omnitron audit --resource terminal`. Ein Audit der Sitzungslaufzeit ist kein Shell-Transkript.

Verwenden Sie außerhalb von Loopback HTTPS. xterm.js läuft ohne automatisches Öffnen von URLs und ohne OSC-52-Zwischenablageschreibvorgänge. Das Einfügen mehrzeiliger Inhalte oder von Steuerzeichen erfordert eine Überprüfung. **Schreibgeschützt** deaktiviert die Eingabe für diesen Bereich; es handelt sich um eine lokale Bedienungsfunktion, nicht um eine separate Serverberechtigung. Die Remote-Shell behält weiterhin die vollständigen Betriebssystemrechte des registrierten SSH-Benutzers.

## Was erhalten bleibt {#what-persists}

Tabs und ihre Ausgaben bleiben bei der Navigation innerhalb der aktuellen Console erhalten. Sie überstehen jedoch kein Neuladen des Browsers und keinen Daemon-Neustart. Das Schließen des Browsers beendet die Sitzung nach dem Timeout für Verbindungsabbrüche. Es werden keine Befehle automatisch erneut ausgeführt und keine Shells automatisch wieder angehängt. Verwenden Sie einen Remote-Terminal-Multiplexer, wenn der Workload selbst eine Verbindung überdauern muss.

Dieser Arbeitsbereich stellt interaktive PTY-Shells bereit. Dateiübertragungen, Jump-Host-Konfiguration, SSH-Agent-Forwarding, geteilte Sitzungen und dauerhafte Sitzungsaufzeichnungen sind hier nicht verfügbar. Sie erfordern vor einer Integration ein eigenes Berechtigungs- und Lebenszykluskonzept.

Siehe [Console-Zugriff](./access.md), [Sicherheitshinweise zu Xterm](https://xtermjs.org/docs/guides/security/) und [OpenSSH-Fingerabdruckprüfung](https://man.openbsd.org/ssh-keygen.1).
