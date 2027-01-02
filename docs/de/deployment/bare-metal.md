---
sidebar_position: 5
id: "de/deployment/bare-metal"
slug: "/de/docs/deployment/bare-metal"
title: "Linux mit systemd"
description: "Identifizieren Sie den Service-Scope, bereiten Sie die Überwachung vor und überprüfen Sie ein Release auf einem Linux-Host oder einer VM."
locale: "de"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Omnitron unter Linux mit systemd betreiben {#run-omnitron-on-linux-with-systemd}

Beginnen Sie mit dem Service-Account und seinem Instanzverzeichnis. Untersuchen Sie auf einem bestehenden Host die aktuelle Installation, bevor Sie Units, die Runtime oder die Anwendungsauswahl ändern. Bewahren Sie die aktuellen Rollen-Builds und Anwendungs-Release-IDs für eine Wiederherstellung auf.

## Topologie {#topology}

Im [residenten Modus](../omnitron/architecture.md#component-map) überwacht systemd den Owner und den Guardian. Der Guardian überwacht das Backend. Der Owner führt die Anwendungsprozesse aus, die ein kompatibles Backend-Handoff überstehen können.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Überprüfen Sie den tatsächlichen Modus mit `omnitron status`. Ein eigenständiger Daemon kann einen einzelnen Service besitzen. Verwenden Sie die von Ihrer Installation gemeldeten Rolleninformationen.

## Voraussetzungen {#prerequisites}

- Überprüfen Sie die [Runtime-Anforderungen](../getting-started/installation.md#prerequisites) für die CLI und die Anwendungen.
- Wählen Sie ein Konto und ein persistentes Instanzverzeichnis. Verwenden Sie dasselbe `OMNITRON_HOME`, wenn Sie diese Instanz untersuchen.
- Prüfen Sie den Speicherplatz für die neue Runtime, das aufbewahrte Release und die Wiederherstellungsdaten. Stellen Sie sicher, dass der Service-Account die Anwendungskonfiguration lesen kann.

```bash
node --version
omnitron --version
omnitron service status
```

## Build ausliefern {#ship-the-build}

Erstellen und qualifizieren Sie die Anwendung auf einem kompatiblen Zielsystem. [Bereiten Sie das Release](../omnitron/releases.md#deploy-a-qualified-release) auf dem Controller vor und überprüfen Sie den Empfänger. Ein Anwendungs-Release und die Omnitron-Runtime haben getrennte Identitäten und Update-Verfahren.

## Service-Scope auswählen {#systemd-unit}

| Scope | Unit-Verzeichnis | Betriebsgrenze |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Verwaltet durch den User-Manager des Service-Accounts |
| `system` | `/etc/systemd/system/` | Host-weite Installation mit administrativer Prüfung |

Bereiten Sie für eine bestehende residente Installation mit einer ausgewählten versiegelten Runtime die vorgeschlagenen Service-Definitionen unter dem gewünschten Scope vor. Dieses Beispiel verwendet den User-Manager. Die Vorbereitung schreibt einen Plan und lässt laufende Prozesse unangetastet.

```bash
omnitron service install --scope user --prepare
```

Überprüfen Sie die Runtime-Hashes, den Scope und die Instanzidentität. Ein unabhängig ausgewählter Owner muss die Anforderungen des Backends erfüllen. Für einen sauberen Debian- oder Ubuntu-x86-64-Host können Sie eine verifizierte Linux-x64-Distribution `v24.10.0` auf dem Controller mit `pnpm exec xec publish-initial-runtime` veröffentlichen und **Nodes → Install Omnitron** in der Console ausführen (dies erstellt das gesperrte Konto `omnitron` unter `/var/lib/omnitron-node`, installiert fehlende OS-Pakete, aktiviert systemd-Linger sowie beide `/etc/systemd/system`-Units, verifiziert alle drei Rollen und richtet verwaltete Updates ein, ohne dass Node, npm oder ein Checkout auf dem Zielsystem erforderlich sind). Alternativ können Sie einen leeren Linux-Host manuell als residenten System-Slave mit dediziertem Konto in Betrieb nehmen: Initialisieren Sie dazu nur die residente Slave-Policy (`omnitron service initialize-system-slave --check`, dann `<review>`), führen Sie `omnitron service install --scope system --prepare` aus, veröffentlichen Sie den ersten privaten Überwachungsdatensatz (`omnitron service publish-initial-system-plan --check`, dann `<review>`) und lassen Sie das gestoppte `/etc/systemd/system`-Unit-Paar vom Root-Administrator mit `omnitron service system-pair-initial review|install|observe --publication <base64url>` in einer sauberen Umgebung prüfen und installieren. Auf einem unberührten initialen System-Slave ohne Docker und ohne Workloads meldet `omnitron health` Docker als `not-required`, bis Docker oder ein Workload eingeführt wird; falls rootless Docker bereits für den Service-Account läuft, zeichnet die erste Systemvorbereitung dessen verifizierten `DOCKER_HOST`-Socket auf. Siehe [Service-Vorbereitung und System-Paare](../omnitron/cli.md#omnitron-service-installuninstallstatus) und [Linux-Systembereitstellung](../omnitron/cluster.md#linux-system-delivery) für das dedizierte Linux-Konto und die Administrator-Schritte.

## Aktivieren und überprüfen {#enable--start}

Für den obigen User-Scope verwendet die Installation `omnitron service install --scope user`. Installieren Sie erst, nachdem Sie den Plan geprüft und alle erforderlichen Abschaltungen abgeschlossen haben. Wenn Sie während der Vorbereitung einen Owner-Hash angegeben haben, geben Sie bei der Installation denselben Hash an. Halten Sie den vorherigen Plan und die vorherige Runtime bis zur Abnahme verfügbar.

Lesen Sie das Ergebnis unter demselben Konto wieder aus.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Untersuchen Sie beim System-Scope den System-Manager ohne `--user`. Gleichen Sie die Commits von Owner, Guardian und Backend mit dem Plan ab. Gehen Sie jeder fehlenden oder veralteten Owner-Beobachtung nach, bevor Sie Anwendungen ändern.

## Datenbank-Einrichtung {#database-setup}

Identifizieren Sie die Datenbank und das Volume, die von jedem Service verwendet werden. Vergleichen Sie das Live-Schema mit dem [Migrationsverlauf](../omnitron/releases.md#inspect-migration-provenance). Testen Sie die Wiederherstellung anhand einer isolierten Kopie, bevor Sie eine Schemaänderung akzeptieren.

## Reverse Proxy {#reverse-proxy-nginx}

Leiten Sie den öffentlichen Hostnamen an das vorgesehene Anwendungs-Gateway weiter. Halten Sie den Management-Listener privat. Verifizieren Sie eine normale Benutzeranfrage über die öffentliche Route sowie eine separate Readiness-Prüfung für jede Abhängigkeit.

## TLS-Zertifikate {#tls-via-lets-encrypt}

Verwenden Sie den für Ihren Ingress konfigurierten Zertifikatsanbieter. Bestätigen Sie nach einer Proxy-Änderung den Hostnamen, die Zertifikatskette und den Erneuerungspfad von außerhalb des Hosts.

## Aktualisierung {#updating}

| Änderung | Verfahren |
| --- | --- |
| Anwendungscode | [Release prüfen und starten](./index.md#preview-the-change) |
| Nur Backend | Prüfen Sie [Rollenidentität und Handoff](../omnitron/architecture.md#component-map) und verifizieren Sie, dass Anwendungsgenerationen erhalten bleiben |
| Owner oder Guardian | Prüfen Sie Service-Definitionen, Ausfallzeiten, aufbewahrte Daten und den Rückkehrplan, bevor Sie die Rollen ersetzen |

Falls die Management-Verbindung abbricht, [untersuchen Sie den bestehenden Versuch](../omnitron/releases.md#remote-start-evidence), bevor Sie eine zweite Änderung anstoßen. Ein neuer Owner muss möglicherweise die ausgewählten Anwendungsartefakte verifizieren oder neu installieren. Bestätigen Sie das Deployment auf dem Empfänger.

## Backups {#backups}

Überprüfen Sie den [Zeitplan und die tatsächlichen Backup-Ergebnisse](../omnitron/cli.md#backups) auf dem für die jeweilige Datenbank zuständigen Daemon. Beziehen Sie externe Volumes in den Wiederherstellungsplan ein. Ein Release-Wechsel allein kann keine Datenbankinhalte wiederherstellen.

## Multi-Server-Fleet {#multi-server-fleet}

Führen Sie für jeden Host die [Remote-Statusprüfungen](../omnitron/cli.md#check-a-running-node) aus und protokollieren Sie die aktuellen Rollen. Nutzen Sie den [Fleet-Workflow](../omnitron/cli.md#fleet-operations) für Runtime-Änderungen über registrierte Nodes hinweg.

## Monitoring {#monitoring}

Vergleichen Sie den Service-Status mit `omnitron stack status example test` für das registrierte Projekt und den registrierten Stack. Untersuchen Sie denselben Zeitraum in den Anwendungs-Logs und im Journal. Führen Sie für User-Services den folgenden Befehl aus.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Erfassen Sie die tatsächlichen Listener und zulässigen Clients auf diesem Host. Verifizieren Sie, dass nur der vorgesehene Ingress öffentlich erreichbar ist und dass die Management-Route vom Controller aus funktioniert.

## Checkliste zur Härtung {#hardening-checklist}

- Überprüfen Sie die Service-Identität und die Berechtigungen für ihre Zustands- und Zugangsdatendateien.
- Halten Sie Secrets aus Anwendungsarchiven und Logs fern.
- Verifizieren Sie, dass die aufbewahrte Runtime und das vorherige Release noch verfügbar sind.
- Testen Sie eine Wiederherstellung mit den Daten, die Benutzer nach dem Deployment geschrieben hätten.

## Wann ein Linux-Host die richtige Wahl ist {#when-bare-metal-beats-dockerk8s}

Wählen Sie dieses Modell, wenn Ihr Team Host, Speicher, Ingress und Wiederherstellung selbst verwaltet. Wenn bereits ein Scheduler die Anwendungsreplikate verwaltet, nutzen Sie dessen Lebenszyklus- und Health-Kontrollen für diese Workloads.

## Siehe auch {#see-also}

- [Deployment-Checkliste](./index.md)
- [Projekt- und Stack-Operationen](../omnitron/projects.md)
- [Backups und Datenwiederherstellung](../omnitron/cli.md#backups)
