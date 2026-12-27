---
sidebar_position: 2
id: "de/foundations/architecture"
slug: "/de/docs/foundations/architecture"
title: "Full-Stack-Architektur"
description: "Wie Omnitron Backend, Kommunikation, Oberflächen, Dokumentation und Betrieb innerhalb einer von Ihnen kontrollierten Infrastruktur verbindet."
locale: "de"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Eine Plattform – von der Anwendung bis zum Betrieb {#one-platform-from-application-to-operation}

Omnitron ist ein Full-Stack mit expliziten Grenzen. Sie können eine Anwendung
entwickeln, ihre Clients anbinden, ihre Verträge dokumentieren und ihre
Prozesse betreiben – alles auf derselben Plattform. Sie entscheiden, wo sie
ausgeführt wird und wo Daten gespeichert werden. [Datenschutz und Eigentum](./privacy.md)
erklärt, warum dies der Ausgangspunkt des Designs ist.

## Die Schichten {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan läuft innerhalb einer Anwendung. Omnitron überwacht Anwendungen.**
Netron ist der Kommunikationskern, der auf beiden Ebenen mit unterschiedlichen
Diensten und Berechtigungen eingesetzt wird. Die Anwendungssitzung eines
Benutzers gewährt keinen Zugriff auf die Management-API. Lumen veröffentlicht
Wissen unabhängig; das Lesen eines statischen Handbuchs erfordert keinen
laufenden Supervisor.

Das Betriebsdiagramm zeigt eine residente Ausführung. Die detaillierte
[Knoten- und Flottenarchitektur](../omnitron/architecture.md) erläutert
Backend, Owner, Guardian, OS-Überwachung und Update-Grenzen.

## Eine Anfrage – End-to-End {#a-request-end-to-end}

1. Eine Prism-Oberfläche nutzt den Netron-Browser-Client direkt oder über React-Bindings.
2. Der Client sendet einen Service-Aufruf an den konfigurierten HTTP- oder WebSocket-Endpunkt der Anwendung.
3. Die Service-Grenze authentifiziert den Aufrufer, autorisiert die Operation und validiert Eingaben gemäß dem registrierten Anwendungsvertrag.
4. Titan löst den Service und seine Abhängigkeiten auf; der Anwendungscode führt die eigentliche Arbeit aus.
5. Netron gibt ein Ergebnis oder einen strukturierten Fehler zurück. React-Bindings aktualisieren die Oberfläche.

Ein gemeinsames TypeScript-Service-Interface liefert dem Aufrufer
Compile-Zeit-Typen. Runtime-Validierung und Autorisierung benötigen dennoch
ihre konfigurierten Schemata und Richtlinien. Typen allein validieren keine
beliebige Netzwerknachricht. Der [Schnellstart](../getting-started/quickstart.md)
bietet eine ausführbare Registrierungs- und Transporteinrichtung.

Eine Management-Anfrage folgt einem separaten Pfad: Operator → Backend → Owner
oder Infrastruktur-Provider. Diese Pfade getrennt zu halten, ermöglicht es,
Anwendungsberechtigungen und Infrastrukturberechtigungen unabhängig
voneinander weiterzuentwickeln.

## Paketverantwortlichkeiten {#where-each-package-lives-in-this-picture}

| Schicht | Paket | Zuständigkeit |
| --- | --- | --- |
| Anwendungs-Runtime | `@omnitron-dev/titan` | Module, Dependency Injection, Lebenszyklus und serverseitiges Netron |
| Browser-Kommunikation | `@omnitron-dev/netron-browser` | Browser-RPC-Transporte und Client-Verträge |
| React-Integration | `@omnitron-dev/netron-react` | Query-, Mutation- und Subscription-Bindings |
| Oberfläche | `@omnitron-dev/prism` | Gemeinsame Komponenten, Themes, Layouts und Interaktionsmuster |
| Wissen | `@omnitron-dev/lumen` und Begleitpakete | Dokumentkompilierung, Navigation, lokale Suche, interaktive Inseln und Exporte |
| Betrieb | `@omnitron-dev/omnitron` | Projekte, Stacks, Prozesse, Releases, Infrastruktur, CLI, Console und MCP |
| Fähigkeiten | `@omnitron-dev/titan-*` | Optionale Module für Datenbank, Authentifizierung, Zeitplanung, Metriken und mehr |
| Gemeinsame Primitiven | Common-, CUID-, Event-, MessagePack- und Testing-Pakete | Wiederverwendbare Bausteine, die plattformweit verwendet werden |

[Xec](https://xec.sh/) bildet die Ausführungs- und Automatisierungsgrundlage
für Omnitron-Workflows. Titans Datenbankintegration nutzt
[Kysera](https://kysera.dev/) für ihre Datenbankabstraktionen. Diese verwandten
Projekte verfügen über eigene APIs und Release-Grenzen; sie erfordern keine
gehostete Omnitron-Control-Plane.

## Übergreifende Verträge {#cross-cutting-concerns}

- **Datenschutz:** Konfigurierte Ziele bestimmen, wohin Daten fließen; der
  Betrieb der Control Plane erfordert weder Hersteller-Analytik noch ein
  Cloud-Konto.
- **Sicherheit:** Typisierte APIs, Eingabevalidierung, Authentifizierung und
  Operationsberechtigungen greifen ineinander. Ein privates Netzwerk allein ist
  noch keine Autorisierung.
- **Zuverlässigkeit:** Lebenszyklus-Zuständigkeit, Bereitschaft, dauerhafter
  Zustand und beobachtete Wiederherstellungsergebnisse haben jeweils eigene
  Verträge. Das Starten eines Prozesses ist nicht gleichbedeutend mit der
  Abnahme eines gesunden Deployments.
- **Wiederverwendung:** Client-Oberflächen, Server-Module,
  Operator-Oberflächen und Dokumentation nutzen dieselben Plattformkomponenten,
  statt unabhängige Implementierungen ihrer Verträge zu pflegen.

Nutzen Sie die [Monorepo-Übersicht](./monorepo.md), um Implementierungen zu
finden, und [Titan vs. Omnitron](./titan-vs-omnitron.md), um eine
Überwachungsgrenze zu wählen.
