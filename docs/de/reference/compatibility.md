---
id: "de/reference/compatibility"
slug: "/de/docs/reference/compatibility"
title: "Kompatibilität und Status"
description: "Runtime-Anforderungen, Paketgrenzen, Versionierung sowie die Unterscheidung zwischen implementierten APIs und Designvorschlägen."
locale: "de"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# Kompatibilität und Status {#compatibility-and-status}

Der [API-Index](./api-index.mdx) dokumentiert einen Git-Snapshot der öffentlichen Exporte. Vergleichen Sie den dort angezeigten Commit mit dem von Ihnen verwendeten Build. Konsultieren Sie bei einer Registry-Installation die mitgelieferten Deklarationen sowie das Tag Ihrer genauen Paketversion. Die [Versionshinweise](../community/changelog.md) verlinken auf die ausgelieferten Funktionen und die zugehörigen Anleitungen.

| Bereich | Anforderung oder Grenze |
| --- | --- |
| Titan | Node.js 22 oder neuer (Bun `>=1.2.0` optional), ESM |
| Lumen, `titan-lumen`, `netron-react` und `testing` | Node.js 22.12 oder neuer (`>=22.12.0`) |
| Omnitron-CLI und Daemon | Node.js 22.14+ unter 22.x, 23.6+ unter 23.x oder 24+ ([Installationsvoraussetzungen](../getting-started/installation.md#prerequisites)) |
| Quellcode-Workspace | pnpm 12.16.1; verwenden Sie die im `packageManager`-Feld im Root angegebene Version |
| TypeScript-Anwendungen | Legacy-Dekoratoren und Decorator-Metadaten; siehe [Schnellstart](../getting-started/quickstart.md) |
| Browser-RPC | `netron-browser`; HTTP und WebSocket, unabhängig vom UI-Framework |
| React-Integration | `netron-react` und Prism; prüfen Sie deren `peerDependencies` für React- und UI-Abhängigkeiten |
| Weitere Runtimes | [Laufzeitübergreifende Tests](../testing/cross-runtime.md) decken ausgewählte Pakete ab; sie belegen keine Daemon-Unterstützung auf Bun oder Deno |
| Daemon-IPC | Unix-Sockets; validieren Sie Ihr Betriebssystem und Ihr Deployment-Ziel, bevor Sie den Daemon einsetzen |
| Infrastruktur-Provisionierung | Docker für containerbasierte Infrastruktur; [Bare-Metal](../deployment/bare-metal.md) hat eigene Anforderungen |
| Dokumentationswebsite | Ein separater Lumen-Consumer mit eigenem Manifest und eigener TypeScript-Version; verwenden Sie die kanonische SDK-Bridge für unveröffentlichten Quellcode und ein Registry-Lock für veröffentlichte Pakete |

## Implementierte API vs. Design {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) und [Event-Flows](../omnitron/flows.md) enthalten Workflows, die seit 0.4.15 verfügbar sind (aktuelles Release: `0.4.43`). Seiten, die mit **Design proposal** oder **Design RFC** gekennzeichnet sind, beschreiben zusätzliche Garantien oder Verhalten auf Anwendungsebene. Der
[Abschnitt zur Autorisierung](../auth/index.md) enthält solche Entwürfe; er ist kein
Schalter, der ein vollständiges Berechtigungssystem installiert.

Der Daemon definiert die Operator-Rollen `admin`, `operator` und `viewer`. Der Zugriff wird
gegen die explizite Rollenliste jeder Methode geprüft. Anmeldeinformationen der Control Plane
verwenden eine separate Service-Identität. Siehe [Auth & RBAC](../omnitron/auth-rbac.md)
für die genauen Abgrenzungen; Anwendungen definieren ihre eigenen Endbenutzer-Rollen.

## Versionierung {#versioning}

Omnitron befindet sich vor Version 1.0. Ein Minor-Release kann einen öffentlichen Vertrag ändern.
Vor einem Upgrade:

1. Lesen Sie das [Changelog](../community/changelog.md) und den entsprechenden Migrationsleitfaden.
2. Committen Sie das Paket-Lockfile und erstellen Sie den Build aus genau diesem Abhängigkeitsgraphen.
3. Kompilieren Sie sowohl Server als auch Client gegen den vorgesehenen Vertrag.
4. Testen Sie einen echten RPC-Aufruf, die Authentifizierung sowie Ihr Wiederherstellungsverfahren.
5. Bewahren Sie das vorherige Anwendungsartefakt und einen Plan zur Datenbankwiederherstellung auf.

Ein gemeinsamer Typ erkennt inkompatiblen Code bereits während der Kompilierung. Er kann nicht
verhindern, dass ein älterer, bereits bereitgestellter Client einen neueren Server aufruft.
Planen Sie für diesen Fall Abwärtskompatibilität oder ein koordiniertes Rollout ein.

## Kompatibilitätsproblem melden {#reporting-a-compatibility-problem}

Geben Sie die Paketversion, die Node.js-Version, das Betriebssystem, das Transportprotokoll,
die Compiler-Konfiguration sowie eine kleine Reproduktion in einem
[Issue](https://github.com/omnitron-dev/omni/issues) an.
