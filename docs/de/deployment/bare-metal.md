---
sidebar_position: 5
id: "de/deployment/bare-metal"
slug: "/de/docs/deployment/bare-metal"
title: "Linux mit systemd"
description: "Service-Scope bestimmen, die Überwachung vorbereiten und ein Release auf einem Linux-Host oder einer VM verifizieren."
locale: "de"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Omnitron unter Linux mit systemd ausführen {#run-omnitron-on-linux-with-systemd}

Beginnen Sie mit dem Servicekonto und dessen Instanzverzeichnis. Prüfen Sie
auf einem bestehenden Host die aktuelle Installation, bevor Sie Units, die
Runtime oder die Anwendungsauswahl ändern. Bewahren Sie die aktuellen
Rollen-Builds und Anwendungs-Release-IDs für eine eventuelle
Wiederherstellung auf.

## Topologie {#topology}

Im [Resident-Modus](../omnitron/architecture.md#component-map) überwacht systemd
den Owner und den Guardian. Der Guardian überwacht das Backend. Der Owner
führt die Anwendungsprozesse aus, die eine kompatible Backend-Übergabe
überstehen können.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Prüfen Sie den tatsächlichen Modus mit `omnitron status`. Ein eigenständiger
Daemon kann aus einem einzelnen Service bestehen. Verwenden Sie die von Ihrer
Installation gemeldeten Rolleninformationen.

## Voraussetzungen {#prerequisites}

- Prüfen Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites)
  für die CLI und die Anwendungen.
- Wählen Sie ein Konto und ein persistentes Instanzverzeichnis. Verwenden Sie
  dasselbe `OMNITRON_HOME`, wenn Sie diese Instanz untersuchen.
- Prüfen Sie den Speicherplatz für die neue Runtime, das aufbewahrte Release
  und die Wiederherstellungsdaten. Stellen Sie sicher, dass das Servicekonto
  die Anwendungskonfiguration lesen kann.

```bash
node --version
omnitron --version
omnitron service status
```

## Build ausliefern {#ship-the-build}

Erstellen und qualifizieren Sie die Anwendung auf einem kompatiblen Zielsystem.
[Bereiten Sie das Release](../omnitron/releases.md#deploy-a-qualified-release)
auf dem Controller vor und verifizieren Sie den Empfänger. Ein
Anwendungs-Release und die Omnitron-Runtime haben getrennte Identitäten und
Update-Verfahren.

## Service-Scope wählen {#systemd-unit}

| Scope | Unit-Verzeichnis | Betriebsgrenze |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Vom User-Manager des Servicekontos verwaltet |
| `system` | `/etc/systemd/system/` | Host-weite Installation mit administrativer Prüfung |

Bereiten Sie für eine bestehende Resident-Installation mit einer ausgewählten
versiegelten Runtime die vorgeschlagenen Service-Definitionen unter dem
vorgesehenen Scope vor. Dieses Beispiel verwendet den User-Manager. Die
Vorbereitung schreibt einen Plan und lässt laufende Prozesse unberührt.

```bash
omnitron service install --scope user --prepare
```

Prüfen Sie die Runtime-Hashes, den Scope und die Instanzidentität. Ein
unabhängig ausgewählter Owner muss die Anforderungen des Backends erfüllen.
Informationen zum dedizierten Linux-Konto und den Administrator-Schritten
finden Sie unter [Service-Vorbereitung und
System-Paare](../omnitron/cli.md#omnitron-service-installuninstallstatus).

## Aktivieren und verifizieren {#enable--start}

Für den oben genannten User-Scope erfolgt die Installation mit
`omnitron service install --scope user`. Installieren Sie erst, nachdem Sie den
Plan geprüft und gegebenenfalls erforderliche Stopps abgeschlossen haben. Falls
Sie bei der Vorbereitung einen Owner-Hash angegeben haben, übergeben Sie bei der
Installation denselben Hash. Halten Sie den vorherigen Plan und die vorherige
Runtime bis zur Abnahme verfügbar.

Lesen Sie das Ergebnis unter demselben Konto wieder aus.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Prüfen Sie beim System-Scope den System-Manager ohne `--user`. Gleichen Sie
die Commits von Owner, Guardian und Backend mit dem Plan ab. Untersuchen Sie
fehlende oder veraltete Owner-Beobachtungen, bevor Sie Anwendungen ändern.

## Datenbankeinrichtung {#database-setup}

Ermitteln Sie die Datenbank und das Volume, die von jedem Service verwendet
werden. Vergleichen Sie das Live-Schema mit der
[Migrationshistorie](../omnitron/releases.md#inspect-migration-provenance).
Testen Sie die Wiederherstellung an einer isolierten Kopie, bevor Sie eine
Schemaänderung annehmen.

## Reverse Proxy {#reverse-proxy-nginx}

Leiten Sie den öffentlichen Hostnamen an das vorgesehene Anwendungs-Gateway
weiter. Halten Sie den Management-Listener privat. Verifizieren Sie eine normale
Benutzeranfrage über die öffentliche Route sowie eine separate
Readiness-Prüfung für jede Abhängigkeit.

## TLS-Zertifikate {#tls-via-lets-encrypt}

Verwenden Sie den für Ihren Ingress konfigurierten Zertifikatsanbieter.
Bestätigen Sie nach einer Proxy-Änderung den Hostnamen, die Zertifikatskette
und den Erneuerungspfad von außerhalb des Hosts.

## Aktualisierung {#updating}

| Änderung | Verfahren |
| --- | --- |
| Anwendungscode | [Release prüfen und starten](./index.md#preview-the-change) |
| Nur Backend | [Rollenidentität und Übergabe](../omnitron/architecture.md#component-map) prüfen und sicherstellen, dass Anwendungsgenerationen erhalten bleiben |
| Owner oder Guardian | Service-Definitionen, Ausfallzeiten, aufbewahrte Daten und den Rückkehrplan prüfen, bevor die Rollen ersetzt werden |

Wenn die Management-Verbindung abbricht, [untersuchen Sie den bestehenden
Versuch](../omnitron/releases.md#remote-start-evidence), bevor Sie eine zweite
Änderung anstoßen. Ein neuer Owner muss möglicherweise die ausgewählten
Anwendungsartefakte verifizieren oder neu installieren. Bestätigen Sie das
Deployment auf dem Empfänger.

## Backups {#backups}

Prüfen Sie den [Zeitplan und die tatsächlichen
Backup-Ergebnisse](../omnitron/cli.md#backups) auf dem für die jeweilige
Datenbank zuständigen Daemon. Beziehen Sie externe Volumes in den
Wiederherstellungsplan ein. Ein Release-Wechsel allein kann Datenbankinhalte
nicht wiederherstellen.

## Multi-Server-Fleet {#multi-server-fleet}

Führen Sie für jeden Host die
[Remote-Statusprüfungen](../omnitron/cli.md#check-a-running-node) aus und
dokumentieren Sie die aktuellen Rollen. Verwenden Sie den
[Fleet-Workflow](../omnitron/cli.md#fleet-operations) für Runtime-Änderungen
über registrierte Nodes hinweg.

## Monitoring {#monitoring}

Vergleichen Sie den Service-Status mit `omnitron stack status example test` für
das registrierte Projekt und den Stack. Prüfen Sie denselben Zeitraum in den
Anwendungslogs und im Journal. Führen Sie für User-Services den folgenden Befehl
aus.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Inventarisieren Sie die tatsächlichen Listener und zugelassenen Clients auf
diesem Host. Stellen Sie sicher, dass nur der vorgesehene Ingress öffentlich
erreichbar ist und die Management-Route vom Controller aus funktioniert.

## Härtungs-Checkliste {#hardening-checklist}

- Prüfen Sie die Service-Identität und die Berechtigungen für deren Status- und
  Zugangsdatendateien.
- Halten Sie Secrets aus Anwendungsarchiven und Logs fern.
- Stellen Sie sicher, dass die aufbewahrte Runtime und das vorherige Release
  weiterhin verfügbar sind.
- Testen Sie eine Wiederherstellung mit Daten, wie sie Benutzer nach dem
  Deployment geschrieben hätten.

## Wann Sie sich für einen Linux-Host entscheiden sollten {#when-bare-metal-beats-dockerk8s}

Wählen Sie dieses Modell, wenn Ihr Team Host, Storage, Ingress und
Wiederherstellung selbst verwaltet. Wenn bereits ein Scheduler die
Anwendungs-Replikate verwaltet, nutzen Sie dessen Lebenszyklus- und
Health-Kontrollen für diese Workloads.

## Siehe auch {#see-also}

- [Deployment-Checkliste](./index.md)
- [Projekt- und Stack-Operationen](../omnitron/projects.md)
- [Backups und Datenwiederherstellung](../omnitron/cli.md#backups)
