---
id: "de/omnitron/terminal"
slug: "/de/docs/omnitron/terminal"
title: "SSH-Arbeitsbereich"
description: "Mehrere SSH-Tabs über Xec mit gepinnten Host-Schlüsseln, Live-Autorisierung und begrenzten Sitzungen, die mit der CLI geteilt werden."
locale: "de"
canonicalId: "omnitron/terminal"
canonicalSha256: "5e15ac964274292d"
---

# SSH-Arbeitsbereich {#ssh-workspace}

Öffnen Sie in der Seitenleiste **SSH-Arbeitsbereich** oder auf einem registrierten Knoten **SSH**. Jeder Tab erstellt eine unabhängige interaktive Shell mit der für diesen Knoten konfigurierten SSH-Identität. Der Arbeitsbereich unterstützt eine geteilte Ansicht, die Terminalsuche, Schriftgrößensteuerung, das Kopieren der Auswahl, einen lokalen Schreibschutzmodus sowie eine Überprüfung vor dem Einfügen von Zeilenumbrüchen oder Steuerzeichen.

Der Dienst läuft auf einem Master mit PostgreSQL-gestützter Authentifizierung und Audit-Protokollierung. Der Daemon verwaltet die SSH-Verbindung; Anmeldeinformationen verbleiben auf dem Server. Der Browser rendert das Terminal über verzögert geladenes xterm.js; die CLI verwendet denselben `OmnitronTerminal`-RPC-Dienst. Xec übernimmt SSH-Authentifizierung, Protokolltransport und Kanal-Lebenszyklus.

## Integrationsgrenze {#integration-boundary}

Die veröffentlichte Omnitron-CLI verwendet `SSHClient` von Xec aus `@xec-sh/ssh`. [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/package.json) deklariert `^0.13.10` sowohl für das SSH- als auch für das Core-Xec-Paket. Die [Release-Checkliste](./release-readiness.md) erläutert, wie ein Runtime-Update qualifiziert wird, bevor es auf einem Controller aktiviert wird.

Der Terminal-Treiber nutzt die Host-Schlüssel-Prüfung sowie die APIs `connect` und `requestShell` des gemeinsamen Clients. Seine Verbindungsreferenz stellt Lebenszyklus-Ereignisse bereit; die direkte Transportausführung bleibt privat. SSH-Kanal- und SFTP-Verträge gehören zu `@xec-sh/ssh`. Omnitron verwaltet Sitzungsautorisierung, Zielauswahl, PTY-Größe, Eingabesequenzierung und Ausgabepufferung. Es fügt keinen zweiten Protokoll-Client hinzu und dupliziert weder die Authentifizierung noch den Anforderungslebenszyklus von Xec.

Automatisierte Befehle und Uploads verwenden den Execution-Adapter von Xec Core. Massen-Uploads nutzen eine eigene Engine, damit das Beenden eines Transfers keine Steuerungsverbindungen schließt. Mesh-Tunnel halten Leases im Pool des SSH-Pakets: Leerlauf- oder Laufzeitlimits können eine Verbindung mit aktivem Lease nicht schließen. Sobald der letzte Tunnel geschlossen ist, wird die normale Freigabe fortgesetzt. Ein fehlgeschlagenes Schließen eines Tunnels wird an seinen Eigentümer zurückgemeldet und nicht als erfolgreiche Bereinigung gewertet. Interaktive Terminalsitzungen behalten ihre eigenen Sitzungslimits unten bei, anstatt die Leerlauf-Richtlinie eines Automatisierungspools zu erben.

## Arbeiten mit Tabs {#working-with-tabs}

Der Breadcrumb-Pfad identifiziert den Arbeitsbereich ohne doppelten Seitentitel. Die Knotenauswahl und **Neuer SSH-Tab** bleiben sichtbar; **Arbeitsbereich-Aktionen** enthält die Host-Schlüssel-Verifizierung, den entsprechenden CLI-Befehl und das Audit-Protokoll.

Die Layout-Steuerung steht standardmäßig auf **1 Bereich**: Nur der ausgewählte Tab wird angezeigt. Durch Auswahl von **2 Bereiche** wird die geteilte Ansicht explizit aktiviert, sodass der ausgewählte Tab und eine weitere offene Sitzung angezeigt werden. Jeder Bereich ist mit seinem stabilen Tab-Namen beschriftet. Der Arbeitsbereich teilt den verfügbaren Platz zwischen den beiden Sitzungen auf: nebeneinander, wenn der Inhaltsbereich mindestens 960 px breit ist, andernfalls untereinander. Beide Bereiche bleiben innerhalb des Fensters. Wird auf einen einzigen Tab reduziert, setzt sich das Layout auf einen Bereich zurück. Der Scrollback-Verlauf scrollt innerhalb jedes Terminals, und beim Ändern der Fenster- oder Seitenleistengröße werden die Remote-PTY-Abmessungen aktualisiert. Tabs bleiben verbunden, wenn Sie der Navigation in der Console folgen, einschließlich der Breadcrumbs.

Jeder Bereich bietet einen Eingabemodus, eine Suche und ein Menü **Terminal-Aktionen**. **READ** deaktiviert lokale Tastatur- und Einfüge-Eingaben; die Berechtigungen des Remote-Kontos werden dadurch nicht geändert. Die Suche wird über das Lupensymbol oder **Strg/⌘ + Umschalt + F** geöffnet. Verwenden Sie **Eingabe** für den nächsten Treffer, **Umschalt + Eingabe** für den vorherigen Treffer und **Escape**, um zur Shell zurückzukehren. Das Aktionsmenü bietet das Kopieren der Auswahl sowie Textgrößen von 10 bis 24 px mit einer Zurücksetzung auf 14 px. Jeder Tab hat eine eigene Schließen-Schaltfläche. **Entf** auf einem fokussierten Tab löst dieselbe Aktion aus. Eine laufende Sitzung erfordert eine Bestätigung unter Nennung ihres Ziels, auch wenn ihr Tab inaktiv ist. Eine bereits als geschlossen gemeldete Sitzung wird lokal ohne weitere Bestätigung oder RPC-Aufruf entfernt. Wenn die Shell beendet wird, während die Bestätigung geöffnet ist, wird die ausstehende Aktion zu einer lokalen Tab-Bereinigung. Beim Schließen des aktiven Tabs wird sein Nachbar ausgewählt; beim Schließen des letzten Tabs kehrt der Fokus zu **Neuer SSH-Tab** zurück. Tab-Nummern bleiben stabil, wenn ein anderer Tab entfernt wird.

## Verbindungs- und Schließungsrückmeldung {#connection-and-closure-feedback}

**Neuer SSH-Tab** erstellt sofort einen ausstehenden Tab. Er nennt den Knoten und die SSH-Identität, zeigt die verstrichene Wartezeit an und bleibt reaktionsfähig, während der Daemon die Shell öffnet. Es gibt keine erfundenen Prozentangaben oder Handshake-Phasen. Wenn Sie zu einem anderen Tab wechseln, bleibt diese Auswahl erhalten, sobald die neue Verbindung abgeschlossen ist. Doppelte Öffnungsanfragen werden blockiert, bis der Versuch zurückkehrt.

Eine abgelehnte Verbindung zeigt den Grund in ihrem Tab an und bietet **Verbindung erneut versuchen**. Eine Transport-Zeitüberschreitung wird stattdessen als **unbestätigt** angezeigt: Der Remote-Vorgang könnte dennoch stattgefunden haben. Nicht verbundene Shells unterliegen dem Timeout des Daemons für getrennte Clients; eine fehlgeschlagene Browser-Anfrage ist kein Beleg für das Schließen. Eine fehlgeschlagene Knoten- oder Richtlinienermittlung verfügt über einen eigenen Wiederholungsversuch und hinterlässt keinen dauerhaften Ladezustand.

Geschlossene Bereiche behalten ihren Scrollback-Verlauf sowie, sofern verfügbar, den Beendigungsgrund und Exit-Code bei. Nach einem Lese-/Schreibfehler stoppt die Eingabe sofort und die Console fordert das Schließen an. Die Sitzung wird als **Status unbekannt** angezeigt, bis das Schließen bestätigt ist. Bei einem fehlgeschlagenen manuellen Schließen bleiben der Tab und der Bestätigungsdialog mit einem sichtbaren Grund und einer Wiederholungsoption erhalten. Ein erfolgreiches Schließen entfernt den Tab. Der schreibgeschützte Eingabemodus setzt weder eine geschlossene Sitzung noch eine nicht verfügbare Verbindung außer Kraft.

## Host vor dem Verbinden verifizieren {#verify-the-host-before-connecting}

1. Registrieren Sie einen Knoten mit seinem SSH-Hostnamen, Port, Benutzer und den Anmeldeinformationen mithilfe der [Knotenbefehle](./cli.md#nodes-infrastructure-machines).
2. Öffnen Sie **Arbeitsbereich-Aktionen** (das Auslassungszeichen neben der Knotenauswahl) und wählen Sie **Host-Schlüssel verifizieren**. Der Daemon liest den Schlüssel des Servers in einem Handshake ohne Authentifizierung aus.
3. Vergleichen Sie den SHA256-Fingerabdruck mit einer unabhängig vertrauenswürdigen Quelle, etwa der Bereitstellungskonsole des Hosts. Auf einem OpenSSH-Host kann ein Administrator Folgendes ausführen:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Geben Sie den verifizierten Fingerabdruck ein, um die Vertrauensstellung zu speichern, und wählen Sie anschließend **Neuer SSH-Tab**.

Ein beobachteter Fingerabdruck ist kein Nachweis der Host-Identität. Die Verifizierung darf nicht darin bestehen, einen Schlüssel aus derselben nicht vertrauenswürdigen Netzwerkverbindung zu kopieren. Das Ersetzen eines Pins verwendet den vorherigen Pin als Compare-and-Swap-Bedingung und schließt die Sitzungen für diesen Knoten. Ein Pin gilt für den registrierten Host, Port und Benutzernamen; eine Änderung dieses Ziels erfordert eine erneute Verifizierung.

Derselbe registrierte Fingerabdruck schützt automatisierte Befehle, Datei-Uploads und Mesh-Tunneling. Für ein nicht gepinntes Automatisierungsziel kann Xec einen vorhandenen vertrauenswürdigen `known_hosts`-Eintrag auf dem Controller verwenden. Interaktive Sitzungen erfordern einen verifizierten Registrierungs-Pin. Ein Stack, der ein anderes SSH-Konto oder einen anderen Port auswählt, muss eigene Anmeldeinformationen bereitstellen.

Wenn Sie einen registrierten Host, SSH-Port oder ein Konto ersetzen, geben Sie dessen Anmeldeinformationen in derselben Aktualisierung an oder löschen Sie sie explizit. Schlägt das Speichern der neuen Anmeldeinformationen fehl, bleibt die Ersatzregistrierung ohne aktive Anmeldeinformationen bestehen. Wiederholen Sie die Aktualisierung für diese Registrierung und verifizieren Sie den Host-Fingerabdruck vor der Verwendung. Ein bereits abgesetzter Remote-Befehl kann nach einer Änderung der Vertrauensstellung noch zu Ende laufen.

Pins werden im SQLite-Zustandsspeicher des Daemons gespeichert. Das Öffnen eines Terminals erfordert vor der Authentifizierung eine exakte Pin-Übereinstimmung. Die Host-Schlüssel-Prüfung und das Öffnen von Terminals verwenden den begrenzten Verbindungs- und Shell-Anforderungs-Lebenszyklus von Xec. SSH-Adapter-Pools halten unterschiedliche Host-Schlüssel-Richtlinien getrennt und bewahren sie bei erneuter Verbindung auf.

## Entsprechender CLI-Workflow {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Die Knotenauswahl akzeptiert einen registrierten Namen oder eine ID. `Ctrl+]` schließt das CLI-Terminal und stellt die lokalen Terminaleinstellungen wieder her. **CLI-Befehl kopieren** in der Console erzeugt denselben Knotenbefehl.

Das Auflisten und Schließen von Terminals ist auf die Eigentümer-Identität des Aufrufers beschränkt. Lokale CLI-Sitzungen gehören der vom Betriebssystem autorisierten lokalen Daemon-Identität; Browser-Sitzungen gehören dem menschlichen Konto und seiner spezifischen authentifizierten Sitzung. Eine andere Browser-Anmeldung, selbst für dasselbe Konto, kann ein bestehendes Terminal weder lesen noch steuern.

## Sitzungslaufzeit und Limits {#session-lifetime-and-limits}

| Einstellung | Standardwert |
| --- | --- |
| Aktiviert | `true` auf einem Master |
| Aktive Sitzungen im gesamten Daemon | 32 |
| Aktive Sitzungen pro Eigentümer | 8 |
| Leerlauf ohne Eingabe | 15 Minuten |
| Absolute Laufzeit | 8 Stunden |
| Keine Ausgabe-Lesevorgänge vom Client | 90 Sekunden |
| Gespeicherte Server-Ausgabe pro Sitzung | 256 KiB |
| Maximaler Ausgabe-Lesevorgang | 64 KiB |
| Maximale Eingabe pro RPC | 8 KiB |
| Aufbewahrung geschlossener Sitzungen | 60 Sekunden |

Konfigurieren Sie die Richtlinie in der Daemon-Konfiguration:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

Zahlenwerte müssen positive ganze Zahlen sein; die unterstützten Obergrenzen sind 128 daemon-weit und 32 pro Eigentümer. `enabled: false` deaktiviert die Erstellung von Terminals. Bauen Sie den Daemon neu und starten Sie ihn neu, um neuen Backend-Code oder eine geänderte Startkonfiguration anzuwenden; ein reiner Frontend-Rebuild registriert keine neuen RPC-Dienste.

Ausgaben werden als Base64-Bytes mit einem absoluten Byte-Cursor übertragen, wodurch UTF-8-Grenzen und Terminalprotokolle erhalten bleiben. Ein langsamer Leser erhält eine explizite Anzahl verworfener Bytes. `hasMore` ermöglicht es dem Client, gespeicherte Ausgaben nach dem Schließen einer Shell vollständig abzurufen. Eingaben werden sequenziert und dedupliziert; ein mehrdeutiger Schreibfehler schließt die Sitzung, anstatt einen Befehl erneut auszuführen.

Das Schließen einer Sitzung ist idempotent, nachdem ihr gespeicherter Serverzustand abgelaufen ist, sodass ein alter Tab weiterhin entfernt werden kann. Dieser Vorgang erfordert weiterhin aktuelle Administratorrechte. Eine aktive Sitzung einer anderen Anmeldung bleibt unzugänglich.

## Autorisierung und Audit {#authorization-and-audit}

SSH erfordert die Administratorrolle und eine aktuelle menschliche Sitzung oder die vertrauenswürdige lokale Unix-Socket-Identität. Eine Maschinen-`service_role` kann kein interaktives Terminal öffnen. Der Daemon prüft Autorisierung und Eigentümerschaft bei jeder Methode erneut; sein Zwei-Sekunden-Sweep schließt außerdem widerrufene Sitzungen, entfernte Ziele und abgelaufene Shells.

Host-Vertrauensstellungen und das Öffnen von Terminals erfordern vor dem Fortfahren einen Audit-Eintrag. Das Audit protokolliert Zielidentität, Eigentümerschaft und Lebenszyklus-Ereignisse. Es zeichnet bewusst keine Befehle, Terminalausgaben, Passwörter oder Schlüsselmaterial auf. Verwenden Sie **Audit** oder `omnitron audit --resource terminal`. Ein Audit der Sitzungslaufzeit ist kein Shell-Transkript.

Verwenden Sie außerhalb von Loopback HTTPS. xterm.js läuft ohne automatisches Öffnen von URLs oder OSC-52-Zwischenablageschreibvorgänge. Das Einfügen mehrerer Zeilen oder von Steuerzeichen erfordert eine Überprüfung. **Nur Lesen** deaktiviert die Eingabe für diesen Bereich; es ist eine lokale Bedienhilfe, keine separate Serverberechtigung. Die Remote-Shell besitzt weiterhin die vollständigen Betriebssystemrechte des registrierten SSH-Benutzers.

## Was erhalten bleibt {#what-persists}

Tabs und ihre Ausgaben bleiben bei der Navigation innerhalb der aktuellen Console erhalten. Sie überstehen weder ein Neuladen des Browsers noch einen Neustart des Daemons. Das Schließen des Browsers beendet die Sitzung nach dem Verbindungsabbruch-Timeout. Es werden weder Befehle automatisch wiederholt noch Shells automatisch wiederverbunden. Verwenden Sie einen Remote-Terminal-Multiplexer, wenn der Workload selbst eine Verbindung überdauern muss.

Dieser Arbeitsbereich stellt interaktive PTY-Shells bereit. Dateiübertragung, Jump-Host-Konfiguration, SSH-Agent-Weiterleitung, geteilte Sitzungen und dauerhafte Sitzungsaufzeichnung werden hier nicht bereitgestellt. Sie erfordern vor einer Einführung ein separates Berechtigungs- und Lebenszykluskonzept.

Siehe [Console-Zugriff](./access.md), [Xterm-Sicherheitsleitfaden](https://xtermjs.org/docs/guides/security/) und [OpenSSH-Fingerabdruckprüfung](https://man.openbsd.org/ssh-keygen.1).
