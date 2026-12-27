---
sidebar_position: 1
id: "de/intro"
slug: "/de/docs/intro"
title: "Einführung"
description: "Wählen Sie ein Tutorial, inspizieren Sie einen laufenden Node, verfolgen Sie ein Deployment oder finden Sie eine öffentliche API."
locale: "de"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Erste Schritte mit Omnitron {#get-started-with-omnitron}

Erstellen Sie einen TypeScript-Service, verbinden Sie einen Client oder betreiben Sie Services auf Ihren eigenen Maschinen.
Beginnen Sie mit dem [Schnellstart](./getting-started/quickstart.md), um zu sehen, wie ein Client
`signals.read()` über HTTP aufruft. Führen Sie das Beispiel auf Ihrem eigenen Rechner mit Node.js
und npm aus. Es sind weder ein Konto noch eine Datenbank, Docker oder ein Daemon erforderlich.

## Einstiegspunkt wählen {#choose-a-starting-point}

| Ich möchte… | Starten Sie hier | Ergebnis prüfen |
| --- | --- | --- |
| Ein Package installieren | [Package-Registry](./getting-started/package-registry.md) | Eine bestimmte Titan-Version ohne Anmeldung auslesen |
| Durch Bauen lernen | [Anwendungs-Tutorial](./tutorial/index.md) | Einen Service von einem React-Client aus aufrufen |
| Einen laufenden Node prüfen | [CLI-Status](./omnitron/cli.md#check-a-running-node) | Owner, Build und Kindprozesse abgleichen |
| Einen einzelnen Stack untersuchen | [Einen Read-only-Befehl erstellen](./omnitron/cli.md#inspect-one-stack) | Anwendungszustand mit der Infrastruktur-Bereitschaft vergleichen |
| Ein Release verfolgen | [Deployment-Prüfungen](./omnitron/cli.md#trace-a-deployment) | Ausgewähltes Release und jede laufende Generation verifizieren |
| Ein Package oder Symbol finden | [API-Index](./reference/api-index.mdx) | Importpfad und Quellcode mit Ihrem Build vergleichen |
| Entscheiden, wo das System läuft | [Datenschutz und Eigentümerschaft](./foundations/privacy.md) | Jeden Datenspeicher und jede externe Verbindung identifizieren |

## Der Stack {#the-stack}

[Titan](./titan/overview.md) führt Ihren Service aus. [Netron](./titan/netron.md) verbindet ihn über HTTP oder WebSocket mit einem
Browser-Client.
[Prism](./frontend/prism/index.md) stellt React-Komponenten bereit.
[Lumen](./lumen/overview.md) veröffentlicht Dokumentation.

Der [Omnitron-Supervisor](./omnitron/overview.md) ist optional. Er verwaltet
Prozesse und Infrastruktur über die CLI und die Console.
[Erkunden Sie einen Node](./omnitron/architecture.md), um einen Befehl durch Backend,
Owner und Guardian zu verfolgen.

## Contracts über das Netzwerk {#contracts-across-the-wire}

Das Teilen eines TypeScript-Typs fängt Fehler ab, wenn beide Seiten gegen denselben
Contract kompilieren. Zur Runtime [validieren Sie Eingaben](./titan/validation/overview.md),
[authentifizieren Sie Aufrufer](./titan/netron/authentication.md) und
[versionieren Sie Services](./titan/netron/services.md), die unabhängig voneinander deployt werden.

## Funktionen gezielt hinzufügen {#add-capabilities-deliberately}

Wählen Sie die nächste Aufgabe aus der [Entwickler-Übersicht](./getting-started/developer-map.md).
Sie kombiniert jeden Leitfaden mit einer konkreten Prüfung. Für Lifecycle-Anforderungen und die Konfiguration
einzelner Packages nutzen Sie die [Titan-Modulübersicht](./titan/modules/module-map.mdx).

## Implementierungsstatus vor der Übernahme eines Designs prüfen {#read-implementation-status-before-adopting-a-design}

Ein **Design-RFC** beschreibt einen Entwurfsvorschlag. Beispielsweise deckt das
[Autorisierungsdesign](./auth/index.md) mehr ab als die [Operator-Rollen](./omnitron/auth-rbac.md)
des Supervisors. Prüfen Sie [Kompatibilität](./reference/compatibility.md)
und [Release Notes](./community/changelog.md) für die von Ihnen eingesetzte Version.

## Mit dem Quellcode arbeiten {#work-from-source}

Die [Plattform](https://github.com/omnitron-dev/omni) und die
[Dokumentation](https://github.com/omnitron-dev/website) haben getrennte Repositories.
Der [Leitfaden für Beiträge](./community/contributing.md) erklärt, wie Sie beide verifizieren.
