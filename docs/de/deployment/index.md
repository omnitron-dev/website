---
sidebar_position: 1
id: "de/deployment/index"
slug: "/de/docs/deployment"
title: "Bereitstellung"
description: "Prüfen Sie eine Stack-Änderung vorab, verifizieren Sie das Release auf jedem Prozess und planen Sie eine Rückkehr, bei der neue Schreibvorgänge erhalten bleiben."
locale: "de"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Ein Release bereitstellen {#deploy-a-release}

Ermitteln Sie bei einem bestehenden Omnitron-Stack das installierte Release und erstellen Sie eine Vorschau des nächsten Releases, bevor Sie etwas stoppen. Für eine Erstinstallation [wählen Sie ein Ziel](#choose-your-path) und [registrieren Sie das Projekt und den Stack](../omnitron/projects.md).

## Einen bestehenden Stack inspizieren {#inspect-a-stack}

In diesen Beispielen ist `example` das Projekt und `test` der Stack. Ersetzen Sie diese durch die auf Ihrem Controller registrierten Namen. Diese Befehle lesen ausschließlich den Zustand.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Nachweis | Was er Ihnen sagt | Nächste Prüfung |
| --- | --- | --- |
| Release-Katalog | Welche Builds verfügbar sind | Öffnen Sie das Manifest mit `omnitron release show` und der Release-ID |
| Ausgewähltes Release | Welchen Build der Controller ausführen möchte | Vergleichen Sie die Node-, Manifest- und tatsächlichen Anwendungsgenerationen |
| Prozesszustand | Welche Abhängigkeiten aktuell antworten | Testen Sie die benutzerseitige Route über das reguläre Gateway |

Ein unvollständiger `release status` beendet sich mit dem Code `2`. Beheben Sie fehlende Nachweise, bevor Sie das Ergebnis in der Automatisierung verwenden. Die [CLI-Referenz](../omnitron/cli.md#releases) behandelt außerdem die Inspektion installierter Archive.

## Vorschau der Änderung {#preview-the-change}

Wählen Sie ein [qualifiziertes Release](../omnitron/releases.md#deploy-a-qualified-release). Setzen Sie `RELEASE_ID` in Ihrer Shell auf dessen exakte Katalog-ID. Ein Git-Commit allein kann die Ziel-Runtime, das Manifest oder erfolgreiche Build-Prüfungen nicht eindeutig identifizieren.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Wenn der Controller ein Archiv abrufen muss, verwenden Sie **Fetch and verify** in der Console oder `omnitron stack prepare-release` mit demselben Projekt, Stack und derselben Release-ID. Die Vorbereitung kann in den Katalog schreiben. Wiederholen Sie die Prüfungen nach Abschluss.

Überprüfen Sie den Empfänger, das Release, die Infrastruktur, die Migrationshistorie und den Rückkehrpfad. Sofern ein Deployment-Review erforderlich ist, verwenden Sie genau die vom Controller zurückgegebene Aktion. Prüfen Sie eine geänderte Auswahl oder ein abgelaufenes Review erneut, bevor Sie es anwenden. Siehe [Start- und Stoppregeln](../omnitron/cli.md#stack-management).

## Den Start verfolgen {#follow-the-launch}

Öffnen Sie die Ansicht **Deployments** des Projekts in der Console und wählen Sie den Ziel-Stack aus. Lassen Sie dieselbe Aktivität über Wiederholungsversuche hinweg geöffnet. Inspizieren Sie in einem Terminal die Übertragung und die laufenden Anwendungen getrennt voneinander.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Falls die Verbindung abbricht, [prüfen Sie die Nachweise des Empfängers](../omnitron/releases.md#remote-start-evidence), bevor Sie es erneut versuchen. Wenn jede vorgesehene Generation läuft, verifizieren Sie die Release-ID, das Manifest und die Bereitschaft auf dem Empfänger. Testen Sie anschließend eine echte Anfrage über das Gateway. Eine abgeschlossene Übertragung allein bestätigt lediglich die Auslieferung.

## Ihren Pfad wählen {#choose-your-path}

| Ziel | Hier starten |
| --- | --- |
| Ein Linux-Host oder eine VM | [Mit systemd ausführen](./bare-metal.md) |
| Ein Container auf einem einzelnen Host | [Docker Compose](./docker.md) |
| Ein Cluster mit externem Scheduler | [Kubernetes](./kubernetes.md) |
| Eine verwaltete Anwendungsplattform | [PaaS](./paas.md) |

Wählen Sie für jeden Prozess genau einen Eigentümer. Wenn die externe Plattform einen Dienst direkt überwacht, verwenden Sie für diesen Dienst deren Rollout- und Rollback-Steuerungen.

## Betriebliche Checkliste {#cross-cutting-concerns}

### Was Sie ausliefern {#what-you-ship}

Halten Sie die qualifizierten Archive, das Manifest, die Projektdeklarationen und statische Assets zusammen. Dokumentieren Sie den Quell-Commit, die Plattform und die Runtime. [Verifizieren Sie das Build-Ziel](../omnitron/releases.md#match-the-execution-target), bevor Sie das Release verschieben.

### Was das Ziel bereitstellt {#what-you-provide-at-the-target}

Prüfen Sie die [Node.js-Version](../getting-started/installation.md#prerequisites), den Speicherplatz sowie den Zugriff auf jede deklarierte Datenbank, jeden Cache und jeden Objektspeicher. Notieren Sie die Identitäten persistenter Volumes, bevor Sie einen Container ersetzen.

### Umgebungsvariablen {#environment-variables--the-canonical-set}

| Einstellung | Geltungsbereich |
| --- | --- |
| `OMNITRON_HOME` | Instanzzustand. Verwenden Sie dasselbe Verzeichnis für den Dienst und seine CLI. |
| `OMNITRON_RELEASES_DIR` | Vorhandenes absolutes [Release-Speicherverzeichnis](../omnitron/releases.md#choose-build-storage) |
| Anwendungsvariablen | Definiert durch die Konfigurationsquellen und das Umgebungspräfix des jeweiligen Dienstes |

### Protokolle und Metriken {#logs-and-metrics}

Verwenden Sie den [Node-Status](../omnitron/cli.md#check-a-running-node), um Rollen-Builds, Prozesse und Beobachtungsalter abzugleichen. Vergleichen Sie die Anwendungsprotokolle mit der fehlgeschlagenen Phase und derselben Generation. Ein gesunder Management-Endpunkt allein bestätigt noch nicht die Bereitschaft der Anwendung.

### Secrets {#secrets}

Halten Sie Zugangsdaten aus Release-Quellen, Protokollen und Deployment-Beispielen heraus. Konfigurieren Sie den Secret-Provider des Ziels und überprüfen Sie den Zugriff unter dem Dienstkonto.

### Migrationen {#migrations}

Vergleichen Sie die [Migrationshistorie](../omnitron/releases.md#inspect-migration-provenance) mit dem Live-Schema. Proben Sie eine Unterbrechung und eine Rückkehr nach neuen Schreibvorgängen. Ein Start mit `--infrastructure preserve` überspringt Einrichtung und Migrationen. Verwenden Sie einen geprüften Abgleichsplan, wenn das Release eines von beiden erfordert.

### Backups {#backups}

Prüfen Sie `omnitron backup list` und `omnitron backup schedules`. Dokumentieren Sie Datenbank, Eigentümer, Zeitstempel und ein getestetes Wiederherstellungsziel. Ohne Datenbankargument zielt `omnitron backup create` auf alle lokal bereitgestellten Stack-Datenbanken ab. Siehe [Backup-Umfänge und Wiederherstellungsprüfungen](../omnitron/cli.md#backups).

### Verfügbarkeit während eines Releases {#zero-downtime-deploys}

Ein Worker-Reload und ein Stack-Deployment haben unterschiedliche Auswirkungen. Erstellen Sie eine Vorschau des Stopps mit `omnitron stack stop example test --dry-run`, wenn ein Stopp erforderlich ist. Prüfen Sie alle betroffenen Anwendungen und Container. Planen Sie Zeit für Datenbankwiederherstellung, Cache-Laden und Abhängigkeitsprüfungen ein, bevor Sie das Wartungsfenster festlegen.

### Multi-Region {#multi-region}

Beginnen Sie mit einem Ziel. Verifizieren Sie dessen Release und den regulären Anfragepfad, bevor Sie eine andere Region ändern. Dokumentieren Sie, wie die Regionen Daten teilen und welche Kopie Schreibvorgänge annimmt.

### Observability-Checkliste {#observability-checklist}

- Vergleichen Sie ausgewählte und laufende Releases für jede Anwendung.
- Bestätigen Sie stabile Prozessgenerationen und Neustartzähler über mehrere Prüfungen hinweg.
- Verifizieren Sie Abhängigkeiten und eine Benutzeranfrage über den regulären Ingress.

### Sicherheits-Checkliste {#security-checklist-deploy-time}

- Bestätigen Sie die Empfängeridentität und den Zugriffsumfang für den Vorgang.
- Belassen Sie administrative Schnittstellen im vorgesehenen Management-Netzwerk.
- Prüfen Sie den Release-Digest und die Quelle der Wiederherstellungsartefakte.

### Rollback {#rollback}

Wählen Sie das letzte qualifizierte Release, das das **aktuelle** Schema und neue Datensätze lesen kann. Wiederholen Sie [die Vorschau](#preview-the-change) mit dieser Release-ID und dem aktuellen Empfänger. Wenn dadurch Schreibvorgänge verworfen würden, verwenden Sie das getestete kompatible Wiederherstellungs-Release oder stoppen Sie und überprüfen Sie den Datenwiederherstellungsplan.

Wenden Sie die geprüfte Aktion an und wiederholen Sie die [Startverifizierung](#follow-the-launch). Die veralteten anwendungsbezogenen Befehle verweigern Deployment und Rollback. [Siehe das CLI-Verhalten](../omnitron/cli.md#stack-deployment-and-rollback).

## Diese Leitfäden griffbereit halten {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) behandelt Dienstaktualisierungen.
[Kubernetes](./kubernetes.md#topology) zeigt, welcher Controller Eigentümer welches Prozesses ist.

## Siehe auch {#see-also}

- [Ein Release erstellen und inspizieren](../omnitron/releases.md#build-and-inspect)
- [Node- und Flottenarchitektur](../omnitron/architecture.md)
- [Projekt- und Stack-Betrieb](../omnitron/projects.md)
