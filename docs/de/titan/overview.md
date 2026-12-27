---
sidebar_position: 1
id: "de/titan/overview"
slug: "/de/docs/titan/overview"
title: "Das Titan-Framework"
description: "Ein zusammensetzbares TypeScript-Backend-Framework – DI, Lifecycle, Validierung und eine transportagnostische RPC-Ebene."
locale: "de"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Das Titan-Framework {#titan-framework}

Titan ist **das Backend-Framework**. Es läuft innerhalb Ihrer Node.js-Anwendung
und lässt sich direkt mit `node dist/main.js` starten. Installieren Sie die
Runtime-Abhängigkeiten und stellen Sie die Konfiguration und Infrastruktur
bereit, die Ihre gewählten Module erfordern. Ein Produktiv-Deployment benötigt
zudem eigene Verfahren der Anwendung für Readiness, Sicherheit, Datenmigration
und Wiederherstellung; siehe
[Produktionsreife](../deployment/production-readiness.md).

> **Titan ist eigenständig.** [Omnitron](../omnitron/overview.md)
> ist eine separate Opt-in-Schicht darüber – nützlich für Multi-App-Flotten,
> Web-Konsole, deklarative Infrastruktur-Provisionierung und MCP-Server für
> KI-Agenten. Für einen einzelnen Backend-Service benötigen Sie es nicht. Siehe
> [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md) für die genaue
> Abgrenzung.

Es ist bewusst klein im Kern und umfangreich an der Oberfläche – ein
fokussierter Anwendungskern plus ein umfassender Katalog aus Opt-in-Modulen.

## Was Titan ist {#what-titan-is}

Ein Backend-Framework bietet Ihnen vier Dinge, die Sie sonst von Hand bauen
müssten:

1. **Eine Möglichkeit, Struktur zu deklarieren** – welche Services existieren,
   wie sie voneinander abhängen und wann sie starten und stoppen.
2. **Eine Möglichkeit, sie bereitzustellen** – über das Netzwerk, hinter einer
   Authentifizierung und mit integrierter Observability.
3. **Eine Möglichkeit für den Betrieb** – Konfiguration, Logging,
   Health-Checks, Metriken, Traces und geplante Aufgaben.
4. **Eine Möglichkeit zur Wiederherstellung** – typisierte Fehler, Graceful
   Shutdown, Retries, Circuit Breaker und Locks.

Titan stellt alle vier mit einem bewusst minimalen Kern (der `Application`, dem
`Container` und dem `Lifecycle`) sowie einer Bibliothek aus Modulen bereit, die
sich zu genau der Runtime zusammensetzen lassen, die Sie tatsächlich benötigen.

## Was Titan nicht ist {#what-titan-is-not}

- **Keine „Alles-in-einem“-Runtime.** Module sind separat installierbare
  Workspace-Pakete. Sie können eine Titan-App bereits mit einem einzigen davon
  betreiben.
- **Nicht meinungsfrei.** Titan vertritt klare Prinzipien in Bezug auf
  Explizitheit: deklarierte Provider und explizite Lifecycle-Zuständigkeit. Der
  Request-Kontext nutzt AsyncLocalStorage dort, wo die Transport- und
  Authentifizierungs-APIs es erfordern.
- **Keine austauschbare Decorator-API.** Nexus stellt die Dependency Injection
  von Titan bereit; Titan und Netron definieren ihre eigenen Modul-, Lifecycle-
  und Service-Verträge. Prüfen Sie diese Grenzen bei der Migration einer
  bestehenden Anwendung. Der
  [NestJS-Migrationsleitfaden](./migrations/from-nestjs.md) ordnet die APIs
  einander zu; Ähnlichkeiten begründen jedoch keine gemeinsame Design-Herkunft.
  Informationen zur Runtime-Unterstützung finden Sie unter
  [Kompatibilität](../reference/compatibility.md).

## Das mentale Modell {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Der Application-Kernel verwaltet den Container, den Lifecycle und den Event-Bus.
Module registrieren Provider im Container. Services sind Provider, die sich
zusätzlich bei Netron registrieren. Netron stellt sie über Transportschichten
bereit. Middleware umschließt jeden Aufruf.

Das ist alles. Alles Weitere – die optionalen Ökosystem-Module, die
Validierungs-Decorators, die Resilienz-Helfer – baut auf diesen vier
Grundbausteinen auf.

## Was dieser Abschnitt abdeckt {#what-this-section-covers}

Dies ist der Referenzbereich für Titan selbst. Er ist kompakt, technisch und
setzt voraus, dass Sie die [Einführung](../intro.md) gelesen und den
[Schnellstart](../getting-started/quickstart.md) durchgearbeitet haben.

| Bereich                                                       | Wann Sie ihn lesen sollten                                     |
| ------------------------------------------------------------- | -------------------------------------------------------------- |
| [Konzepte](./concepts/design-principles.md)                   | Bevor Sie ein neues Titan-basiertes System entwerfen           |
| [Application](./application/bootstrap.md)                     | Wenn Sie eine App starten, stoppen oder überwachen             |
| [Module](./modules-system/defining-modules.md)                | Wenn Sie Services in wiederverwendbare Einheiten gliedern      |
| [Dependency Injection](./di/overview.md)                      | Wenn Sie steuern müssen, wie Komponenten konstruiert werden    |
| [Decorators](./decorators/index.md)                           | Referenz für jeden vom Framework mitgelieferten Decorator      |
| [Validierung](./validation/overview.md)                       | Wenn Eingaben eine Vertrauensgrenze überschreiten              |
| [Fehler](./errors/overview.md)                                | Wenn Sie typisierte, klassifizierbare Fehler benötigen         |
| [Netron RPC](./netron.md)                                     | Wenn Sie Services über das Netzwerk bereitstellen              |
| [Konfiguration](./configuration/overview.md)                  | Wenn die Runtime Einstellungen einlesen muss                   |
| [Logging](./logging/overview.md)                              | Wenn Sie strukturierte, kontextbewusste Logs benötigen         |
| [Tracing](./tracing.md)                                       | Wenn Sie Abläufe über mehrere Services hinweg korrelieren      |
| [Resilienz](./resilience/overview.md)                         | Wenn Sie sich gegen Teilausfälle absichern möchten            |
| [Testing](./testing/overview.md)                              | Wenn Sie schnelle, deterministische Tests schreiben            |
| [Best Practices](./best-practices/structuring-services.md)    | Wenn sich das Team auf einheitliche Konventionen einigen soll  |
| [Modulkatalog](./modules/index.mdx)                           | Öffentliche Module und ihre Integrationen                      |

## Versionierung und öffentliche Grenzen {#versioning-and-public-boundaries}

Titan befindet sich vor Version 1.0. Verwenden Sie deklarierte
Paket-Einstiegspunkte, fixieren Sie Versionen und prüfen Sie Upgrades gegen die
von Ihrer Anwendung genutzten Verträge. Ein Minor-Release kann einen
öffentlichen Vertrag ändern. Siehe
[Kompatibilität](../reference/compatibility.md).

Der [API-Index](../reference/api-index.mdx) leitet Importpfade aus
Paket-Manifesten und Symbole aus TypeScript-Exports ab. Quelldateien, die über
diese Einstiegspunkte nicht erreichbar sind, sind Implementierungsdetails. Eine
Quellcode-Annotation allein macht einen beliebigen Deep-Import noch nicht
unterstützt.

Weiterlesen: [Designprinzipien](./concepts/design-principles.md).
