---
id: "de/reference/compatibility"
slug: "/de/docs/reference/compatibility"
title: "Kompatibilität und Status"
description: "Runtime-Anforderungen, Package-Grenzen, Versionierung und die Unterscheidung zwischen implementierten APIs und Design-Vorschlägen."
locale: "de"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Kompatibilität und Status {#compatibility-and-status}

Der [API-Index](./api-index.mdx) erfasst einen Git-Snapshot der öffentlichen Exporte. Vergleichen Sie den dort angezeigten Commit mit dem von Ihnen verwendeten Build. Bei einer Installation aus der Registry prüfen Sie die ausgelieferten Deklarationen und das Tag für Ihre genaue Package-Version. Die [Release Notes](../community/changelog.md) verlinken auf die ausgelieferten Funktionen und ihre Leitfäden.

| Bereich | Anforderung oder Abgrenzung |
| --- | --- |
| Titan | Node.js 22 oder neuer, ESM |
| Omnitron CLI und Daemon | Node.js 22.14+ unter 22.x, 23.6+ unter 23.x oder 24+ ([Installationsvoraussetzungen](../getting-started/installation.md#prerequisites)) |
| Source-Workspace | pnpm 12.16.1; verwenden Sie die Version aus dem Root-Feld `packageManager` |
| TypeScript-Anwendungen | Legacy-Decorators und Decorator-Metadaten; siehe [Schnellstart](../getting-started/quickstart.md) |
| Browser-RPC | `netron-browser`; HTTP und WebSocket, unabhängig vom UI-Framework |
| React-Integration | `netron-react` und Prism; beachten Sie deren `peerDependencies` für React- und UI-Abhängigkeiten |
| Andere Runtimes | [Cross-Runtime-Tests](../testing/cross-runtime.md) decken ausgewählte Packages ab; sie begründen keine Daemon-Unterstützung auf Bun oder Deno |
| Daemon-IPC | Unix-Sockets; validieren Sie Ihr Betriebssystem und Deployment-Ziel vor dem Einsatz des Daemons |
| Infrastruktur-Bereitstellung | Docker für containerbasierte Infrastruktur; [Bare-Metal](../deployment/bare-metal.md) hat eigene Anforderungen |
| Dokumentations-Website | Ein separater Lumen-Consumer mit eigenem Manifest und eigener TypeScript-Version; verwenden Sie die kanonische SDK-Bridge für unveröffentlichten Quellcode und einen Registry-Lock für veröffentlichte Packages |

## Implementierte API im Vergleich zum Design {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) und [Event-Flows](../omnitron/flows.md) enthalten Workflows, die Sie in 0.4.15 verwenden können. Seiten mit der Kennzeichnung **Design proposal** oder **Design RFC** beschreiben zusätzliche Garantien oder Verhalten auf Anwendungsebene. Der [Abschnitt zur Autorisierung](../auth/index.md) enthält solche Entwürfe; er ist kein Schalter, der ein vollständiges Berechtigungssystem installiert.

Der Daemon definiert die Operator-Rollen `admin`, `operator` und `viewer`. Der Zugriff wird anhand der expliziten Rollenliste jeder Methode geprüft. Zugangsdaten der Control Plane verwenden eine separate Service-Identität. Siehe [Auth & RBAC](../omnitron/auth-rbac.md) für die Abgrenzungen; Anwendungen definieren ihre eigenen Endbenutzer-Rollen.

## Versionierung {#versioning}

Omnitron befindet sich vor Version 1.0. Ein Minor-Release kann einen öffentlichen Contract ändern.
Vor einem Upgrade:

1. Lesen Sie das [Changelog](../community/changelog.md) und den entsprechenden Migrationsleitfaden.
2. Committen Sie das Package-Lockfile und erstellen Sie den Build exakt aus diesem Abhängigkeitsgraphen.
3. Kompilieren Sie sowohl Server als auch Client gegen den vorgesehenen Contract.
4. Testen Sie einen echten RPC-Aufruf, die Authentifizierung und Ihr Wiederherstellungsverfahren.
5. Bewahren Sie das vorherige Anwendungsartefakt und einen Plan zur Datenbankwiederherstellung auf.

Ein gemeinsam genutzter Typ fängt inkompatiblen Code während der Kompilierung ab. Er kann jedoch nicht
verhindern, dass ein älterer, bereits deployter Client einen neueren Server aufruft.
Planen Sie für diesen Fall Abwärtskompatibilität oder ein koordiniertes Rollout ein.

## Ein Kompatibilitätsproblem melden {#reporting-a-compatibility-problem}

Geben Sie die Package-Version, die Node.js-Version, das Betriebssystem, den Transport,
die Compiler-Konfiguration und ein kleines Reproduktionsbeispiel in einem
[Issue](https://github.com/omnitron-dev/omni/issues) an.
