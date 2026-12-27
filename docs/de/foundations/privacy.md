---
id: "de/foundations/privacy"
slug: "/de/docs/foundations/privacy"
title: "Datenschutz und Systemhoheit"
description: "Eine selbst gehostete Full-Stack-Plattform: Wo Ihr Code, Ihre Betriebsdaten, Zugangsdaten und die Control Plane liegen und welche Verbindungen Sie wählen."
locale: "de"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Ihr System. Ihre Systemgrenze. {#your-system-your-boundary}

Omnitron richtet sich an alle, die ein vollständiges System entwickeln und
betreiben möchten, ohne dessen Control Plane oder Betriebsdaten an einen
Softwareanbieter abzugeben. Sie bestimmen die Maschinen, den Speicher, das
Netzwerk und die Personen, die es administrieren dürfen. Die Control Plane
läuft auf Ihrer eigenen Infrastruktur. Bei der Installation des SDK sendet Ihr
Paketmanager Paketanfragen an die [Omnitron-Registry](../getting-started/package-registry.md).
Downloads sind öffentlich. Halten Sie Zugangsdaten für die Veröffentlichung
getrennt von Installations- und Runtime-Umgebungen.

Genau das ist der Grund für den vollständigen Stack. **Titan** führt die
Anwendungslogik aus, **Netron** verbindet sie, **Prism** erstellt die
Benutzeroberfläche, **Lumen** veröffentlicht die Dokumentation und der
**Omnitron-Supervisor** betreibt Prozesse und Infrastruktur. Dasselbe System
lässt sich auf einem Entwicklungsrechner, auf privaten Servern oder auf
Cloud-Maschinen ausführen, die Sie selbst verwalten. Die Wahl des Hostings
bleibt bei Ihnen.

## Datenschutz ist eine Architekturgrenze {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

Die integrierte Betriebstelemetrie ist für **Ihre Betreiber** gedacht:
Anwendungslogs, Prozessmesswerte und Deployment-Verlauf. Das lokale Relay
schreibt in den konfigurierten Omnitron-Log-Collector. Die Flotten-Replikation
sendet Datensätze an Ihren konfigurierten Controller. Diese Pfade erfordern
weder ein Produkt-Analytics-Konto noch einen von Omnitron betriebenen
Erfassungs-Endpunkt.

Self-Hosting macht diese Grenze überprüfbar; es hält nicht automatisch jede
Anwendung privat. Ihr Anwendungscode, Ihre Integrationen, Ihr Hosting-Anbieter
und Ihre Netzwerkrichtlinien bestimmen die übrigen Datenflüsse.

## Wissen, wohin jede Art von Daten fließt {#know-where-each-kind-of-data-goes}

| Daten | Eigentümer und Ziel | Was Sie entscheiden |
| --- | --- | --- |
| Anwendungsdatensätze und Medien | Datenbank und Objektspeicher Ihrer Anwendung | Zugriff, Aufbewahrung, Verschlüsselung und Backups |
| Anwendungs-stdout, -stderr und Lifecycle-Events | Lokales Zustellungsjournal, konfigurierter Log-Speicher und optionale Flotten-Replikation | Was die Anwendung ausgibt, wer es lesen darf und wie lange es aufbewahrt wird |
| Prozessmetriken und Steuerungsverlauf | Node-Speicher und konfigurierte Controller-Datenbank | Flottenzugehörigkeit, Zugriff und Aufbewahrung |
| Quellcode- und Release-Artefakte | Arbeitsverzeichnisse, installierte Runtime-Verzeichnisse und konfigurierter Release-Speicher | Registry, Build-Maschinen, Artefaktzugriff und Release-Auswahl |
| Backups | Das in Ihrer Backup-Konfiguration gewählte Ziel | Zeitplan, Aufbewahrung, Wiederherstellungszugriff und Löschung |
| Zugangsdaten | Der konfigurierte Secret-Provider und die von autorisierten Prozessen benötigten Zugangsdaten | Anbieter, Schlüssel, Rotation und Prozesszugriff |
| Dokumentationssuche | Der statische Suchindex im Browser der Lesenden | Welche Inhalte veröffentlicht werden; private Inhalte müssen vor der Veröffentlichung ausgeschlossen werden |

Betriebsdatensätze können sensible Daten enthalten. Ein privates Ziel macht das
Protokollieren eines Passworts nicht sicher. Begrenzen Sie die Erfassung bereits
an der Quelle und gewähren Sie Diagnosezugriff gezielt. Siehe
[Observability](../omnitron/observability.md),
[Secrets](../omnitron/cli.md#secrets-encrypted-at-rest) und
[Backups](../omnitron/cli.md#backups).

## Verbindungen sind Teil des Designs {#connections-are-part-of-the-design}

Der Betrieb der Control Plane erfordert keinen Kontakt zu einer
Omnitron-Cloud. Andere Verbindungen erfüllen spezifische Zwecke:

- **Installation und Provisioning** können Pakete, Node.js, Quellcode oder
  Container-Images aus den konfigurierten Registries und vorgelagerten
  Distributionsdiensten herunterladen. Eine selbst gehostete Runtime ist nicht
  dasselbe wie ein Offline-Installer.
- **Remote-Administration** verbindet sich mit Nodes, die Sie registrieren.
  SSH-Host-Identität und RPC-Berechtigung sind getrennte Prüfungen. Ein
  erfolgreicher SSH-Login allein autorisiert nicht jede Operation in der
  Console.
- **Flotten-Observability** verbindet Nodes mit dem Controller und dem Speicher,
  die Sie konfigurieren. Ein Controller kann eine Workstation oder ein Server
  in einem Verwaltungsnetzwerk sein; sein Standort wird nicht vom
  Softwareanbieter vorgeschrieben.
- **Optionale Integrationen** können bei entsprechender Konfiguration externe
  Mail-, Speicher-, Monitoring- oder Anwendungsdienste kontaktieren. Prüfen Sie
  deren Ziele im Rahmen Ihres eigenen Deployments.

Dieses Handbuch liefert seine Schriftarten und den Suchindex direkt mit der
Website aus. Die Suche läuft lokal. Wenn Sie einem externen Quell-Link folgen,
verlassen Sie die Website, und das Öffnen eines Kartenbeispiels kann den in
diesem Beispiel gewählten Tile-Anbieter kontaktieren. Statisches Hosting
besitzt zudem seine eigene Richtlinie für Zugriffsprotokolle.

## Kontrolle muss nachvollziehbar bleiben {#control-must-remain-accountable}

Datenschutz, Sicherheit und Zuverlässigkeit adressieren unterschiedliche Fragen:

| Frage | Mechanismus |
| --- | --- |
| Wer erhält die Daten? | Explizite Speicher- und Netzwerkziele unter Ihrer Kontrolle |
| Wer darf das System ändern? | Authentifiziertes RPC, Betreiberrollen, private lokale Sockets und vertrauenswürdige Node-Identitäten |
| Was hat eine Operation tatsächlich geändert? | Abgegrenzte Pläne, protokollierte Revisionen, Release-Identitäten und Operationsquittungen |
| Was übersteht eine Unterbrechung der Control Plane? | Im Resident-Modus: unabhängige Anwendungseigentümerschaft, dauerhafte Journale und überwachte Backend-Wiederherstellung |
| Wie stellen wir den Zustand nach einem Update wieder her? | Aufbewahrte Artefakte, geprüfter Rollback und überwachte Betriebsbereitschaft; Anwendungsdaten-Migrationen benötigen einen eigenen Wiederherstellungsplan |

CLI, Console und Agenten-Integrationen nutzen dieselben Backend-Dienste. Ein
Agent darf nur die Berechtigungen erhalten, die seiner Aufgabe entsprechen.
Das Verbinden eines Agenten oder die Verwendung von typisiertem RPC macht seine
Anweisungen weder vertrauenswürdig noch seine Aktionen unfehlbar. Das
[Zugriffsmodell](../omnitron/auth-rbac.md) und die
[Operationsbereiche](../omnitron/projects.md) definieren die konkreten Grenzen.

## Vollständiger Stack, ohne Zwang zur Übernahme jeder Schicht {#full-stack-without-mandatory-adoption-of-every-layer}

Nutzen Sie die vollständige Plattform, wenn Sie einen durchgängigen Weg vom
Anwendungscode bis zum Betrieb wünschen. Verwenden Sie einzelne Pakete, wenn
sie ein enger begrenztes Problem lösen: Ein Titan-Dienst kann direkt unter
Node.js laufen, und ein Lumen-Handbuch lässt sich als statische Dateien
ausliefern. Der Supervisor ist für diese Anwendungsfälle optional.

Die Plattform nutzt Open-Source-Abhängigkeiten und Systemfunktionen; sie erhebt
nicht den Anspruch, die Software-Lieferkette oder die Notwendigkeit zur
Absicherung des Hosts zu beseitigen. Ihre Aufgabe ist es, die eigenen Grenzen
explizit und überprüfbar zu machen. Die
[Full-Stack-Übersicht](./architecture.md) zeigt, wie die Pakete
zusammenspielen; [Aufbau eines Nodes](../omnitron/architecture.md) zeigt, wo
Steuerung und Ausführung liegen.
