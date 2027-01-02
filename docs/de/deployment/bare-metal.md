---
sidebar_position: 5
id: "de/deployment/bare-metal"
slug: "/de/docs/deployment/bare-metal"
title: "Linux mit systemd"
description: "Bestimmen Sie den Service-Scope, bereiten Sie die Prozessüberwachung vor und verifizieren Sie ein Release auf einem Linux-Host oder einer VM."
locale: "de"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Omnitron unter Linux mit systemd betreiben {#run-omnitron-on-linux-with-systemd}

Beginnen Sie mit dem Service-Konto und seinem Instanzverzeichnis. Prüfen Sie auf
einem bestehenden Host die aktuelle Installation, bevor Sie Units, die Runtime
oder die Anwendungsauswahl ändern. Bewahren Sie die aktuellen Rollen-Builds und
Anwendungs-Release-IDs für eine Wiederherstellung auf.

## Topologie {#topology}

Im [Resident-Modus](../omnitron/architecture.md#component-map) überwacht systemd
den Owner und den Guardian. Der Guardian überwacht das Backend. Der Owner führt
Anwendungsprozesse aus, die eine kompatible Backend-Übergabe überstehen können.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Prüfen Sie den tatsächlichen Modus mit `omnitron status`. Ein Standalone-Daemon
kann über einen einzelnen Dienst verfügen. Nutzen Sie die von Ihrer Installation
gemeldeten Rolleninformationen.

## Voraussetzungen {#prerequisites}

- Prüfen Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites)
  für die CLI und die Anwendungen.
- Wählen Sie ein Konto und ein persistentes Instanzverzeichnis. Verwenden Sie
  dasselbe `OMNITRON_HOME`, wenn Sie diese Instanz untersuchen.
- Prüfen Sie den Speicherplatz für die neue Runtime, das aufbewahrte Release und
  Wiederherstellungsdaten. Vergewissern Sie sich, dass das Service-Konto die
  Anwendungskonfiguration lesen kann.

```bash
node --version
omnitron --version
omnitron service status
```

## Build ausliefern {#ship-the-build}

Erstellen und qualifizieren Sie die Anwendung auf einem kompatiblen Zielsystem.
[Bereiten Sie das Release vor](../omnitron/releases.md#deploy-a-qualified-release)
auf dem Controller und verifizieren Sie dessen Empfänger. Ein Anwendungs-Release
und die Omnitron-Runtime besitzen separate Identitäten und Update-Verfahren.

## Service-Scope auswählen {#systemd-unit}

| Scope | Unit-Verzeichnis | Betriebliche Grenze |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Verwaltet durch den User-Manager des Service-Kontos |
| `system` | `/etc/systemd/system/` | Host-weite Installation mit administrativer Prüfung |

Bereiten Sie für eine bestehende Resident-Installation mit einer ausgewählten
versiegelten Runtime die vorgeschlagenen Service-Definitionen unter dem
vorgesehenen Scope vor. Dieses Beispiel verwendet den User-Manager. Die
Vorbereitung schreibt einen Plan und lässt laufende Prozesse unberührt.

```bash
omnitron service install --scope user --prepare
```

Prüfen Sie die Runtime-Hashes, den Scope und die Instanzidentität. Ein
unabhängig ausgewählter Owner muss die Anforderungen des Backends erfüllen. Für
einen leeren Linux-Host, der als dedizierter Resident-System-Slave in Betrieb
genommen wird, initialisieren Sie ausschließlich die Resident-Slave-Richtlinie
(`omnitron service initialize-system-slave --check` und anschließend
`<review>`), führen `omnitron service install --scope system --prepare` aus,
veröffentlichen den ersten privaten Überwachungsdatensatz (`omnitron service publish-initial-system-plan
--check` und anschließend `<review>`) und lassen den Root-Administrator das
gestoppte `/etc/systemd/system`-Unit-Paar mit `omnitron service
system-pair-initial review|install|observe --publication <base64url>` in einer
sauberen Umgebung prüfen und installieren. Siehe [Service-Vorbereitung und
System-Paare](../omnitron/cli.md#omnitron-service-installuninstallstatus) sowie
[Linux-Systemauslieferung](../omnitron/cluster.md#linux-system-delivery) für das
dedizierte Linux-Konto und die Schritte für Administratoren.

## Aktivieren und verifizieren {#enable--start}

Für den oben genannten User-Scope erfolgt die Installation mit
`omnitron service install --scope user`. Installieren Sie erst nach Prüfung des
Plans und Abschluss eines eventuell erforderlichen Herunterfahrens. Falls Sie bei
der Vorbereitung einen Owner-Hash angegeben haben, übergeben Sie bei der
Installation denselben Hash. Halten Sie den vorherigen Plan und die vorherige
Runtime bis zur Abnahme verfügbar.

Lesen Sie das Ergebnis unter demselben Konto zurück.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Untersuchen Sie für den System-Scope den System-Manager ohne `--user`. Gleichen
Sie die Commits von Owner, Guardian und Backend mit dem Plan ab. Untersuchen
Sie jede fehlende oder veraltete Owner-Beobachtung, bevor Sie Anwendungen
ändern.

## Datenbank-Setup {#database-setup}

Identifizieren Sie die von jedem Dienst verwendete Datenbank und das zugehörige
Volume. Vergleichen Sie das Live-Schema mit der
[Migrationshistorie](../omnitron/releases.md#inspect-migration-provenance).
Testen Sie die Wiederherstellung anhand einer isolierten Kopie, bevor Sie eine
Schema-Änderung akzeptieren.

## Reverse-Proxy {#reverse-proxy-nginx}

Leiten Sie den öffentlichen Hostnamen an das vorgesehene Anwendungs-Gateway
weiter. Halten Sie den Management-Listener privat. Verifizieren Sie eine normale
Benutzeranfrage über die öffentliche Route sowie eine separate
Readiness-Prüfung für jede Abhängigkeit.

## TLS-Zertifikate {#tls-via-lets-encrypt}

Verwenden Sie den für Ihren Ingress konfigurierten Zertifikatsanbieter.
Bestätigen Sie nach einer Proxy-Änderung den Hostnamen, die Zertifikatskette und
den Erneuerungspfad von außerhalb des Hosts.

## Aktualisierung {#updating}

| Änderung | Vorgehensweise |
| --- | --- |
| Anwendungscode | [Release prüfen und starten](./index.md#preview-the-change) |
| Nur Backend | Prüfen Sie [Rollenidentität und Übergabe](../omnitron/architecture.md#component-map) und verifizieren Sie, dass Anwendungsgenerationen bestehen bleiben |
| Owner oder Guardian | Prüfen Sie Service-Definitionen, Ausfallzeiten, aufbewahrte Daten und den Rückkehrplan, bevor Sie die Rollen ersetzen |

Falls die Management-Verbindung abbricht,
[untersuchen Sie den bestehenden Versuch](../omnitron/releases.md#remote-start-evidence),
bevor Sie eine zweite Änderung auslösen. Ein neuer Owner muss unter Umständen
die ausgewählten Anwendungsartefakte verifizieren oder neu installieren.
Bestätigen Sie das Deployment auf dem Empfänger.

## Backups {#backups}

Prüfen Sie den [Zeitplan und die tatsächlichen Backup-Ergebnisse](../omnitron/cli.md#backups)
auf dem für die jeweilige Datenbank zuständigen Daemon. Nehmen Sie externe
Volumes in den Wiederherstellungsplan auf. Ein Release-Wechsel allein kann
keine Datenbankinhalte wiederherstellen.

## Multi-Server-Flotte {#multi-server-fleet}

Führen Sie für jeden Host die
[Remote-Statusprüfungen](../omnitron/cli.md#check-a-running-node) aus und
notieren Sie die aktuellen Rollen. Verwenden Sie den
[Flotten-Workflow](../omnitron/cli.md#fleet-operations) für Runtime-Änderungen
über registrierte Nodes hinweg.

## Monitoring {#monitoring}

Vergleichen Sie den Dienststatus mit `omnitron stack status example test` für das
registrierte Projekt und den Stack. Untersuchen Sie denselben Zeitraum in den
Anwendungs-Logs und im Journal. Führen Sie für User-Services folgenden Befehl
aus.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Erfassen Sie die tatsächlichen Listener und zulässigen Clients auf diesem Host.
Verifizieren Sie, dass nur der vorgesehene Ingress öffentlich erreichbar ist und
dass die Management-Route vom Controller aus funktioniert.

## Checkliste zur Härtung {#hardening-checklist}

- Prüfen Sie die Service-Identität und die Berechtigungen auf deren Zustands- und Zugangsdatendateien.
- Halten Sie Secrets aus Anwendungsarchiven und Logs heraus.
- Verifizieren Sie, dass die aufbewahrte Runtime und das vorherige Release weiterhin verfügbar sind.
- Testen Sie eine Wiederherstellung mit den Daten, die Benutzer nach dem Deployment geschrieben hätten.

## Wann ein Linux-Host die richtige Wahl ist {#when-bare-metal-beats-dockerk8s}

Wählen Sie dieses Modell, wenn Ihr Team den Host, den Speicher, den Ingress und
die Wiederherstellung selbst verwaltet. Falls ein Scheduler bereits
Anwendungsreplikate besitzt, nutzen Sie dessen Lebenszyklus- und
Health-Steuerungen für diese Workloads.

## Siehe auch {#see-also}

- [Deployment-Checkliste](./index.md)
- [Projekt- und Stack-Operationen](../omnitron/projects.md)
- [Backups und Datenwiederherstellung](../omnitron/cli.md#backups)
