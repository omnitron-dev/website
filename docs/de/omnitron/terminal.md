---
id: "de/omnitron/terminal"
slug: "/de/docs/omnitron/terminal"
title: "SSH-Workspace"
description: "Mehrere SSH-Tabs über Xec mit gepinnten Host-Keys, Live-Autorisierung und begrenzten Sitzungen, die mit der CLI geteilt werden."
locale: "de"
canonicalId: "omnitron/terminal"
canonicalSha256: "704306056661b673"
---

# SSH-Workspace {#ssh-workspace}

Öffnen Sie **SSH-Workspace** über die Seitenleiste oder **SSH** auf einem registrierten Node. Jeder Tab erstellt eine unabhängige interaktive Shell mit der für diesen Node konfigurierten SSH-Identität. Der Workspace unterstützt eine geteilte Ansicht (Split-View), Terminalsuche, Schriftgrößensteuerung, das Kopieren der Auswahl, einen lokalen schreibgeschützten Modus sowie eine Überprüfung vor dem Einfügen von Zeilenumbrüchen oder Steuerzeichen.

Der Dienst läuft auf einem Master mit PostgreSQL-gestützter Authentifizierung und Auditierung. Der Daemon verwaltet die SSH-Verbindung. Zugangsdaten verbleiben auf dem Server. Der Browser rendert das Terminal über verzögert geladenes (lazy-loaded) xterm.js; die CLI nutzt denselben `OmnitronTerminal`-RPC-Dienst. Xec übernimmt SSH-Authentifizierung, Protokolltransport und Kanal-Lebenszyklus.

## Integrationsgrenze {#integration-boundary}

Die veröffentlichte Omnitron-CLI verwendet Xecs `SSHClient` aus `@xec-sh/ssh`. [Omnitron 0.4.41](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/package.json) deklariert `^0.13.10` sowohl für das SSH- als auch für das Core-Paket von Xec. Die [Release-Checkliste](./release-readiness.md) erläutert, wie Sie ein Runtime-Update qualifizieren, bevor Sie es auf einem Controller aktivieren.

Der Terminal-Treiber nutzt die Host-Key-Prüfung sowie die `connect`- und `requestShell`-APIs des gemeinsamen Clients. Seine Verbindungsreferenz stellt Lebenszyklus-Ereignisse bereit; die rohe Transportausführung bleibt privat. SSH-Kanal- und SFTP-Verträge gehören zu `@xec-sh/ssh`. Omnitron verwaltet Sitzungsautorisierung, Zielauswahl, PTY-Größe, Eingabe-Sequenzierung und Ausgabespeicherung. Es fügt keinen zweiten Protokoll-Client hinzu und dupliziert weder die Authentifizierung noch den Request-Lebenszyklus von Xec.

Automatisierte Befehle und Uploads nutzen den Ausführungsadapter von Xec Core. Massen-Uploads besitzen eine eigene Engine, sodass das Beenden eines Transfers keine Steuerungsverbindungen schließen kann. Mesh-Tunnel halten Leases im Pool des SSH-Pakets: Leerlauf- oder Laufzeitlimits können eine Verbindung mit aktivem Lease nicht schließen. Sobald der letzte Tunnel geschlossen wird, setzt die reguläre Freigabe wieder ein. Ein fehlgeschlagenes Schließen eines Tunnels wird an seinen Eigentümer zurückgemeldet und nicht als erfolgreiche Bereinigung gewertet. Interaktive Terminalsitzungen behalten ihre eigenen, unten aufgeführten Sitzungslimits bei, statt die Leerlauf-Richtlinie eines Automatisierungspools zu erben.

## Mit Tabs arbeiten {#working-with-tabs}

Die Breadcrumb-Navigation kennzeichnet den Workspace ohne doppelten Seitentitel. Die Node-Auswahl und **Neuer SSH-Tab** bleiben sichtbar; **Workspace-Aktionen** enthält die Host-Key-Verifizierung, den äquivalenten CLI-Befehl sowie das Audit-Protokoll.

Die Layout-Steuerung steht standardmäßig auf **1 Bereich**: Es wird nur der ausgewählte Tab angezeigt. Die Auswahl von **2 Bereiche** aktiviert explizit die geteilte Ansicht (Split-View) und zeigt den ausgewählten Tab sowie seine gekoppelte Partner-Sitzung an. Das Wechseln zwischen den beiden sichtbaren Bereichen tauscht die aktive Auswahl innerhalb dieses Paars, ohne einen dritten Tab hineinzuziehen; das Fokussieren des sekundären Bereichs aktiviert diesen sauber, während nur der primäre oder einzelne Bereich beim Einhängen (Mount) oder bei einer Layout-Änderung automatisch den Tastaturfokus beansprucht. Jeder Bereich ist mit seinem stabilen Tab-Namen beschriftet. Der Workspace teilt den verfügbaren Platz zwischen beiden Sitzungen auf: nebeneinander, wenn der Inhaltsbereich mindestens 960 px breit ist, andernfalls übereinander. Beide Bereiche bleiben innerhalb des Fensters. Wird bis auf einen Tab geschlossen, setzt dies das Layout auf einen Bereich zurück. Der Scrollback scrollt innerhalb jedes Terminals, und eine Größenänderung des Fensters oder der Seitenleiste aktualisiert die Remote-PTY-Abmessungen. Tabs bleiben verbunden, wenn Sie der Navigation in der Console – einschließlich der Breadcrumbs – folgen.

Jeder Bereich stellt den Eingabemodus, eine Suche und ein Menü für **Terminal-Aktionen** bereit. **READ** deaktiviert lokale Tastatur- und Einfüge-Eingaben; die Berechtigungen des Remote-Kontos werden dadurch nicht geändert. Die Suche öffnet sich über das Lupensymbol oder **Strg/⌘ + Umschalt + F**. Verwenden Sie **Eingabe** für den nächsten Treffer, **Umschalt + Eingabe** für den vorherigen Treffer und **Escape**, um zur Shell zurückzukehren. Das Aktionsmenü bietet das Kopieren der Auswahl sowie Schriftgrößen von 10 bis 24 px mit einer Zurücksetzung auf 14 px. Jeder Tab verfügt über eine eigene Schaltfläche zum Schließen. **Entf** auf einem fokussierten Tab löst dieselbe Aktion aus. Eine laufende Sitzung erfordert eine Bestätigung unter Angabe des Ziels – auch dann, wenn ihr Tab inaktiv ist. Eine bereits als geschlossen gemeldete Sitzung wird lokal ohne weitere Bestätigung oder RPC-Aufruf entfernt. Beendet sich die Shell, während der Bestätigungsdialog geöffnet ist, wird die ausstehende Aktion zu einer lokalen Tab-Bereinigung. Das Schließen des aktiven Tabs wählt seinen Nachbar-Tab aus; das Schließen des letzten Tabs gibt den Fokus an **Neuer SSH-Tab** zurück. Tab-Nummern bleiben stabil, wenn ein anderer Tab entfernt wird.

## Rückmeldung zu Verbindung und Schließung {#connection-and-closure-feedback}

**Neuer SSH-Tab** erstellt sofort einen ausstehenden Tab. Er nennt den Node und die SSH-Identität, zeigt die verstrichene Wartezeit an und bleibt reaktionsfähig, während der Daemon die Shell öffnet. Es gibt keine erfundenen Prozentangaben oder Handshake-Phasen. Wenn Sie zu einem anderen Tab wechseln, bleibt diese Auswahl erhalten, sobald die neue Verbindung abgeschlossen ist. Doppelte Öffnungsanfragen werden blockiert, bis der Versuch zurückkehrt.

Eine abgelehnte Verbindung zeigt den Grund in ihrem Tab an und bietet **Verbindung erneut versuchen**. Eine Transport-Zeitüberschreitung lautet stattdessen **unbestätigt**: Der Remote-Vorgang kann dennoch stattgefunden haben. Nicht verbundene Shells unterliegen dem Client-Trennungs-Timeout des Daemons; eine fehlgeschlagene Browser-Anfrage ist kein Beweis für eine Schließung. Eine fehlgeschlagene Node-/Policy-Erkennung besitzt einen separaten Wiederholungsversuch und hinterlässt keinen dauerhaften Ladezustand.

Geschlossene Bereiche behalten ihren Scrollback, den Beendigungsgrund und den Exit-Code bei, sofern verfügbar. Nach einem Lese-/Schreibfehler stoppt die Eingabe sofort und die Console fordert die Schließung an. Die Sitzung wird als **Status unbekannt** angezeigt, bis diese Schließung bestätigt wurde. Ein fehlgeschlagenes manuelles Schließen behält den Tab und den Bestätigungsdialog mit sichtbarem Grund und Wiederholungsoption bei. Eine erfolgreiche Schließung entfernt den Tab. Der schreibgeschützte Eingabemodus setzt weder eine geschlossene Sitzung noch eine nicht verfügbare Verbindung außer Kraft.

## Host vor dem Verbinden verifizieren {#verify-the-host-before-connecting}

1. Registrieren Sie einen Node mit seinem SSH-Hostnamen, Port, Benutzer und seinen Zugangsdaten über die [Node-Befehle](./cli.md#nodes-infrastructure-machines).
2. Öffnen Sie **Workspace-Aktionen** (das Auslassungszeichen neben der Node-Auswahl) und wählen Sie **Host-Key verifizieren**. Der Daemon erfasst den Schlüssel des Servers in einem Handshake, der keine Authentifizierung durchführt.
3. Vergleichen Sie den SHA256-Fingerprint mit einer unabhängig vertrauenswürdigen Quelle, etwa der Provisioning-Konsole des Hosts. Auf einem OpenSSH-Host kann ein Administrator Folgendes ausführen:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Geben Sie den verifizierten Fingerprint ein, um die Vertrauensstellung zu speichern, und wählen Sie anschließend **Neuer SSH-Tab**.

Ein beobachteter Fingerprint ist kein Beweis für die Host-Identität. Die Verifizierung darf nicht darin bestehen, einen Schlüssel über dieselbe nicht vertrauenswürdige Netzwerkverbindung zu kopieren. Das Ersetzen eines Pins verwendet den vorherigen Pin als Compare-and-Swap-Bedingung und schließt die Sitzungen für diesen Node. Ein Pin gilt für den registrierten Host, Port und Benutzernamen; eine Änderung dieses Ziels erfordert eine erneute Verifizierung.

Derselbe registrierte Fingerprint schützt automatisierte Befehle, Datei-Uploads und Mesh-Tunneling. Für ein nicht gepinntes Automatisierungsziel kann Xec einen vorhandenen vertrauenswürdigen `known_hosts`-Eintrag auf dem Controller verwenden. Interaktive Sitzungen erfordern einen verifizierten Registrierungs-Pin. Ein Stack, der ein anderes SSH-Konto oder einen anderen Port auswählt, muss eigene Zugangsdaten bereitstellen.

Wenn Sie einen registrierten Host, SSH-Port oder ein Konto ersetzen, geben Sie dessen Zugangsdaten im selben Update an oder löschen Sie diese explizit. Schlägt das Speichern der neuen Zugangsdaten fehl, verbleibt die Ersatzregistrierung ohne aktive Zugangsdaten. Wiederholen Sie das Update für diese Registrierung und verifizieren Sie vor der Nutzung ihren Host-Fingerprint. Ein bereits abgesetzter Remote-Befehl kann nach einer Änderung der Vertrauensstellung noch abgeschlossen werden.

Pins werden im SQLite-State-Store des Daemons gespeichert. Das Öffnen eines Terminals erfordert vor der Authentifizierung eine exakte Übereinstimmung des Pins. Host-Key-Prüfung und Terminalöffnung nutzen den begrenzten Verbindungs- und Shell-Request-Lebenszyklus von Xec. SSH-Adapter-Pools halten unterschiedliche Host-Key-Richtlinien getrennt und bewahren sie bei einem Reconnect.

## Äquivalenter CLI-Workflow {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Die Node-Auswahl akzeptiert einen registrierten Namen oder eine ID. `Ctrl+]` schließt das CLI-Terminal und stellt die lokalen Terminaleinstellungen wieder her. **CLI-Befehl kopieren** in der Console erzeugt denselben Node-Befehl.

Das Auflisten und Schließen von Terminals ist auf die Eigentümeridentität des Aufrufers beschränkt. Lokale CLI-Sitzungen gehören zur vom Betriebssystem autorisierten lokalen Daemon-Identität; Browser-Sitzungen gehören zum menschlichen Konto und seiner spezifischen authentifizierten Sitzung. Eine weitere Browser-Anmeldung – selbst für dasselbe Konto – kann ein bestehendes Terminal weder lesen noch steuern.

## Sitzungslaufzeit und Limits {#session-lifetime-and-limits}

| Einstellung | Standardwert |
| --- | --- |
| Aktiviert | `true` auf einem Master |
| Aktive Sitzungen im gesamten Daemon | 32 |
| Aktive Sitzungen pro Eigentümer | 8 |
| Leerlauf ohne Eingabe | 15 Minuten |
| Absolute Laufzeit | 8 Stunden |
| Keine Ausgabe-Lesevorgänge vom Client | 90 Sekunden |
| Vorgehaltene Server-Ausgabe pro Sitzung | 256 KiB |
| Maximale Ausgabe pro Lesevorgang | 64 KiB |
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

Anzahlen müssen positive Ganzzahlen sein; die unterstützten Obergrenzen betragen 128 daemonweit und 32 pro Eigentümer. `enabled: false` deaktiviert die Terminalerstellung. Erstellen Sie den Daemon neu und starten Sie ihn neu, um neuen Backend-Code oder eine geänderte Startkonfiguration anzuwenden; ein reiner Frontend-Rebuild registriert keine neuen RPC-Dienste.

Die Ausgabe wird als Base64-Bytes mit einem absoluten Byte-Cursor übertragen, wodurch UTF-8-Grenzen und Terminalprotokolle erhalten bleiben. Ein langsamer Leser erhält eine explizite Anzahl verworfener Bytes. `hasMore` ermöglicht es dem Client, die vorgehaltene Ausgabe nach dem Schließen einer Shell vollständig abzurufen. Eingaben werden sequenziert und dedupliziert; ein mehrdeutiger Schreibfehler schließt die Sitzung, anstatt einen Befehl erneut abzuspielen.

Das Schließen einer Sitzung ist idempotent, nachdem ihr vorgehaltener Server-Zustand abgelaufen ist, sodass ein alter Tab weiterhin entfernt werden kann. Dieser Vorgang erfordert weiterhin aktuelle Administratorrechte. Eine aktive Sitzung, die einer anderen Anmeldung gehört, bleibt unzugänglich.

## Autorisierung und Audit {#authorization-and-audit}

SSH erfordert die Administratorrolle und eine aktuelle menschliche Sitzung oder die vertrauenswürdige lokale Unix-Socket-Identität. Eine maschinelle `service_role` kann kein interaktives Terminal öffnen. Der Daemon prüft Autorisierung und Eigentümerschaft bei jeder Methode erneut; sein Zwei-Sekunden-Sweep schließt zudem widerrufene Sitzungen, entfernte Ziele und abgelaufene Shells.

Host-Vertrauen und Terminalöffnung erfordern vor der Fortsetzung einen Audit-Schreibvorgang. Das Audit protokolliert Zielidentität, Eigentümerschaft und Lebenszyklus-Ereignisse. Es zeichnet bewusst keine Befehle, Terminalausgaben, Passwörter oder Schlüsselmaterial auf. Verwenden Sie **Audit** oder `omnitron audit --resource terminal`. Ein Audit der Sitzungslaufzeit ist kein Shell-Transkript.

Verwenden Sie außerhalb von Loopback HTTPS. xterm.js läuft ohne automatisches Öffnen von URLs oder OSC-52-Schreibzugriffe auf die Zwischenablage. Das Einfügen mehrzeiliger Inhalte oder von Steuerzeichen erfordert eine Überprüfung. **Schreibgeschützt** deaktiviert die Eingabe für diesen Bereich; es handelt sich um eine lokale Bedienungssteuerung, nicht um eine separate Server-Berechtigung. Die Remote-Shell besitzt weiterhin die vollen Betriebssystemrechte des registrierten SSH-Benutzers.

## Was bestehen bleibt {#what-persists}

Tabs und ihre Ausgabe überdauern die Navigation innerhalb der aktuellen Console. Sie überstehen jedoch weder ein Neuladen des Browsers noch einen Daemon-Neustart. Das Schließen des Browsers beendet die Sitzung nach dem Trennungs-Timeout. Es werden keine Befehle automatisch erneut ausgeführt und keine Shell automatisch wieder angehängt. Verwenden Sie einen Remote-Terminal-Multiplexer, wenn der Workload selbst eine Verbindung überdauern muss.

Dieser Workspace stellt interaktive PTY-Shells bereit. Dateiübertragung, Jump-Host-Konfiguration, SSH-Agent-Forwarding, geteilte Sitzungen und eine dauerhafte Sitzungsaufzeichnung sind hier nicht verfügbar. Sie erfordern vor einer Ergänzung ein separates Berechtigungs- und Lebenszyklus-Design.

Siehe [Console-Zugriff](./access.md), [Xterm-Sicherheitshinweise](https://xtermjs.org/docs/guides/security/) und [OpenSSH-Fingerprint-Prüfung](https://man.openbsd.org/ssh-keygen.1).
