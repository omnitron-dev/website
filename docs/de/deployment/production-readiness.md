---
id: "de/deployment/production-readiness"
slug: "/de/docs/deployment/production-readiness"
title: "Produktionsreife"
description: "Eine praxisnahe Abnahme-Checkliste für Deployment, Observability, Zugriffskontrolle und Wiederherstellung."
locale: "de"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Produktionsreife {#production-readiness}

Ein Prozess, der startet, ist nur die erste Prüfung. Bevor Sie Produktiv-Traffic zulassen, prüfen Sie den Anwendungsvertrag, seine Abhängigkeiten, das Deployment-Artefakt und den Wiederherstellungspfad.

## Definieren, was einsatzbereit ist {#define-what-is-ready}

| Prüfpunkt | Zu erbringender Nachweis | Referenz |
| --- | --- | --- |
| Build | Ein reproduzierbares Artefakt aus einem bekannten Commit und einem Lockfile | [Deployment](./index.md) |
| Konfiguration | Erforderliche Werte validiert; Secrets werden zur Laufzeit bereitgestellt | [Konfiguration](../omnitron/configuration.md) |
| Daten | Migrationen abgeschlossen und Anmeldeinformationen der Anwendung getestet | [Datenbank](../titan/modules/database.mdx) |
| Anwendung | Ein echter RPC-Aufruf mit der vorgesehenen Identität ist erfolgreich | [Netron](../titan/netron.md) |
| Readiness | Erforderliche Abhängigkeiten sind erreichbar; Ausfälle entziehen die Readiness | [Health](../titan/modules/health.mdx) |
| Observability | Fehler, Sättigung und Ausfälle von Abhängigkeiten sind sichtbar | [Observability](../omnitron/observability.md) |
| Wiederherstellung | Ein vorheriges Artefakt und ein getestetes Verfahren zur Datenwiederherstellung sind vorhanden | [CLI-Referenz](../omnitron/cli.md) |

Betrachten Sie diese Punkte als Abnahmekriterien für Ihren eigenen Workload. Die bloße Präsenz eines Moduls belegt noch keinen einzigen Prüfpunkt.

## Zugriffsgrenzen festlegen {#set-the-access-boundary}

Binden Sie lokale Steuerungs-Endpunkte an Loopback oder ein eingeschränktes Netzwerk. Terminieren Sie TLS gegebenenfalls an einem vertrauenswürdigen Proxy. Konfigurieren Sie Authentifizierung und Autorisierung auf Methodenebene, bevor Sie RPC-Endpunkte veröffentlichen.

Testen Sie zulässige und verweigerte Operationen mit getrennten Identitäten. Stellen Sie sicher, dass Logs und für Clients sichtbare Fehlermeldungen keine Anmeldeinformationen oder Infrastrukturdetails preisgeben. Trennen Sie die Browser-Origin-Richtlinie von der Authentifizierung: CORS steuert das Browserverhalten, nicht den Server-zu-Server-Zugriff.

Siehe [Modulsicherheit](../titan/modules/security-checklist.mdx) und [Operator-Authentifizierung](../omnitron/auth-rbac.md).

## Die richtigen Signale beobachten {#observe-the-right-signals}

Erfassen Sie Request-Fehler, Latenz, Prozessneustarts, Ressourcensättigung sowie die von jeder Anwendung benötigten Abhängigkeiten. Weisen Sie jedem Alert eine verantwortliche Person und eine konkrete Handlungsanweisung zu.

Der Metrik-Listener des Daemons stellt `/metrics` und `/healthz` bereit. Das Health-Modul von Titan stellt den Anwendungszustand über RPC bereit; der Import fügt Ihrer Anwendung keine HTTP-Health-Routen hinzu. Konfigurieren Sie Ihren Ingress oder Ihre Plattform-Probe für einen Endpunkt, den Sie tatsächlich implementiert haben.

Ein Liveness-Check beantwortet die Frage, ob der Prozess neu gestartet werden soll. Ein Readiness-Check beantwortet, ob er Traffic erhalten soll. Der Ausfall einer Abhängigkeit darf nicht automatisch zu einer endlosen Neustartschleife führen.

## Ein Release durchspielen {#rehearse-a-release}

1. Erstellen Sie den Build aus einem sauberen Checkout und bewahren Sie die Quell-Revision sowie das Artefakt auf.
2. Führen Sie Datenbankmigrationen mit den vorgesehenen Anmeldeinformationen und der vorgesehenen Locking-Policy aus.
3. Stellen Sie das Artefakt in einer Staging-Umgebung mit repräsentativer Konfiguration bereit.
4. Führen Sie einen authentifizierten RPC-Aufruf sowie die wichtigsten Endnutzer-Abläufe aus.
5. Unterbrechen Sie eine Abhängigkeit und prüfen Sie Timeouts, Alerts und die Wiederherstellung.
6. Senden Sie unter Last ein SIGTERM-Signal und überprüfen Sie das zeitlich begrenzte Herunterfahren.
7. Stellen Sie das vorherige Artefakt wieder her und prüfen Sie dessen Kompatibilität mit dem Schema.

Wenn Sie den Supervisor verwenden, folgen Sie den Hinweisen zum [Orchestrator](../omnitron/orchestrator.md) und den [Betriebspraktiken](../omnitron/best-practices.md). Wenn Sie Titan direkt betreiben, ist Ihr Prozessmanager für die Neustart- und Rollout-Richtlinie verantwortlich.

## Unabhängig überwachte Prozesse koordinieren {#coordinate-independently-supervised-processes}

Erfassen Sie die Artefakte für Backend, Guardian und Execution-Owner getrennt, zusammen mit dem Anwendungsinventar, den aktivierten Stacks, dem Watch-Status und den nativen Service-Definitionen. Eine Controller-Übergabe sollte die Owner-Identität und die Anwendungsprozesse bewahren; prüfen Sie anschließend die RPC-Wiederverbindung sowie die dauerhafte Log-/Outbox-Zustellung. Eine geänderte Controller-PID ist zu erwarten, während ein Neustart der Anwendung eine Erklärung erfordert.

Falls der Owner ersetzt werden muss, bereiten Sie vor dem Stoppen ein begrenztes Wartungsfenster und die vorherigen Artefakte vor. Verlangen Sie eine Bestätigung für das saubere Herunterfahren des Owners und vergewissern Sie sich, dass seine Kindprozesse beendet wurden, bevor Sie einen Ersatz starten. Löschen Sie keinen Ownership-Checkpoint, um ein unklar abgeschlossenes Herunterfahren zu umgehen. Stellen Sie aktivierte Stacks und das Watching anhand der deklarierten Zielvorgabe (Intent) wieder her und prüfen Sie sowohl die Domain-Readiness als auch die Prozesspräsenz, bevor Sie zum nächsten Host übergehen.

Belassen Sie private Backup- und Konfigurationsinhalte nach Möglichkeit auf dem jeweiligen Host; ein Prüfplan kann Pfade, Prüfsummen und Verifizierungsergebnisse enthalten. Validieren Sie Online-SQLite-Backups über die Backup-API und die Integritätsprüfungen von SQLite. Das erfolgreiche Lesen eines Datenbank-Dumps beweist lediglich die Lesbarkeit des Archivs, nicht aber eine erfolgreiche Wiederherstellung der Datenbank; dokumentieren Sie, welche Prüfung tatsächlich durchgeführt wurde.

## Rollback und Wiederherstellung trennen {#keep-rollback-and-restore-separate}

Ein Rollback des Codes macht keine Schema- oder Datenänderung rückgängig. Bevorzugen Sie additive Migrationen, wenn alte und neue Versionen koexistieren müssen. Erstellen Sie zu Ihrem Datenspeicher passende Backups und testen Sie eine Wiederherstellung in einer isolierten Umgebung.

Dokumentieren Sie den tolerierbaren Recovery Point sowie die Zeit, die eine Wiederherstellung tatsächlich benötigt. Bewahren Sie Backup-Anmeldeinformationen getrennt von den Anmeldeinformationen der Anwendung auf. Vermeiden Sie es, erst während eines Vorfalls festzustellen, dass das Backup von demselben ausgefallenen Host abhängt.

## Fehler diagnostizieren {#diagnose-a-failure}

| Symptom | Erste Prüfungen |
| --- | --- |
| Listener lehnt Verbindungen ab | Prozessstatus, gebundene Adresse, Port und Proxy-Ziel |
| RPC-Service fehlt | Exakte Service-ID, Provider-Registrierung und Exposure-Logs |
| Authentifizierung erfolgreich, aber Aufrufe schlagen fehl | Methoden-Rollenliste, Token-Audience und Aufrufer-Identität |
| Ein gestoppter Container erscheint erneut | [Infrastruktur-Abgleich](../omnitron/infrastructure.md); deklarierten Zustand über den Supervisor ändern |
| Ein Release startet, aber Traffic schlägt fehl | Migrationen, Runtime-Konfiguration, Konnektivität zu Abhängigkeiten und Readiness |
| Herunterfahren überschreitet das Zeitbudget | Offene Requests, geöffnete Ressourcen und Fristen von Lifecycle-Hooks |

Führen Sie Vorfallnotizen mit der Anwendungsrevision, Konfigurationsänderungen, dem Zeitverlauf und den beobachteten Nachweisen. Fahren Sie mit der [Fehlerbehebung](../troubleshooting.md) für paketspezifische Symptome fort.
