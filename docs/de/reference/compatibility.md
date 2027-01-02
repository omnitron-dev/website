---
id: "de/reference/compatibility"
slug: "/de/docs/reference/compatibility"
title: "Kompatibilität und Status"
description: "Runtime-Anforderungen, Paketgrenzen, Versionierung sowie die Abgrenzung zwischen implementierten APIs und Design-Entwürfen."
locale: "de"
canonicalId: "reference/compatibility"
canonicalSha256: "197194b997575c7c"
---

# Kompatibilität und Status {#compatibility-and-status}

Der [API-Index](./api-index.mdx) erfasst einen Git-Snapshot der öffentlichen Exporte. Gleichen Sie den dort angegebenen Commit mit dem von Ihnen verwendeten Build ab. Prüfen Sie bei einer Installation aus der Registry die mitgelieferten Deklarationen und das Tag Ihrer exakten Paketversion. Die [Versionshinweise](../community/changelog.md) verlinken auf die ausgelieferten Funktionen und die zugehörigen Leitfäden.

| Bereich | Anforderung oder Grenze |
| --- | --- |
| Titan | Node.js 22 oder neuer (Bun `>=1.2.0` optional), ESM |
| Lumen, `titan-lumen`, `netron-react` und `testing` | Node.js 22.12 oder neuer (`>=22.12.0`) |
| Omnitron CLI und Daemon | Node.js 22.14+ unter 22.x, 23.6+ unter 23.x oder 24+ ([Installationsvoraussetzungen](../getting-started/installation.md#prerequisites)) |
| Storage-Job-Journal (`openStorageJournal`) | POSIX-Host und Node.js `node:sqlite` mit `enableDefensive` sowie `StatementSync.prototype.iterate` (getestete Baseline: Node.js 24.13.0) |
| Quell-Workspace | pnpm 12.31.0; verwenden Sie die Version aus dem Feld `packageManager` im Stammverzeichnis |
| TypeScript-Anwendungen | Legacy-Decorators und Decorator-Metadaten; siehe die [Schnellstartanleitung](../getting-started/quickstart.md) |
| Browser-RPC | `netron-browser`; HTTP und WebSocket, unabhängig vom UI-Framework |
| React-Integration | `netron-react` und Prism; beachten Sie deren `peerDependencies` für React- und UI-Abhängigkeiten |
| Andere Runtimes | [Runtime-übergreifende Tests](../testing/cross-runtime.md) decken ausgewählte Pakete ab; sie begründen keine Daemon-Unterstützung unter Bun oder Deno |
| Daemon-IPC | Unix-Sockets; validieren Sie Ihr Betriebssystem und Ihr Deployment-Ziel, bevor Sie den Daemon einsetzen |
| Infrastruktur-Provisionierung | Docker für containerbasierte Infrastruktur; für [Bare-Metal](../deployment/bare-metal.md) gelten gesonderte Anforderungen |
| Dokumentations-Website | Ein separater Lumen-Consumer mit eigenem Manifest und eigener TypeScript-Version; verwenden Sie die kanonische SDK-Bridge für unveröffentlichte Quellen und ein Registry-Lock für veröffentlichte Pakete |

## Implementierte API im Vergleich zum Design {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) und [Event-Flows](../omnitron/flows.md) enthalten Workflows, die seit 0.4.15 verfügbar sind (aktuelles Release: `0.4.49`). Seiten mit der Kennzeichnung **Design proposal** oder **Design RFC** beschreiben zusätzliche Garantien oder Verhalten auf Anwendungsebene. Der
[Autorisierungsbereich](../auth/index.md) enthält solche Entwürfe; er ist kein
Schalter, mit dem ein vollständiges Berechtigungssystem installiert wird.

Der Daemon definiert die Operator-Rollen `admin`, `operator` und `viewer`. Der Zugriff wird
anhand der expliziten Rollenliste jeder Methode geprüft. Control-Plane-Zugangsdaten
verwenden eine separate Service-Identität. Siehe [Auth & RBAC](../omnitron/auth-rbac.md)
für die genauen Grenzen; Anwendungen definieren ihre eigenen Endbenutzer-Rollen.

## Versionierung {#versioning}

Omnitron befindet sich vor Version 1.0. Ein Minor-Release kann einen öffentlichen Vertrag ändern.
Vor einem Upgrade:

1. Lesen Sie das [Changelog](../community/changelog.md) und den entsprechenden Migrationsleitfaden.
2. Committen Sie das Paket-Lockfile und bauen Sie exakt auf Grundlage dieses Abhängigkeitsgraphen.
3. Kompilieren Sie sowohl Server als auch Client gegen den vorgesehenen Vertrag.
4. Testen Sie einen echten RPC-Aufruf, die Authentifizierung und Ihr Wiederherstellungsverfahren.
5. Bewahren Sie das vorherige Anwendungsartefakt sowie einen Plan zur Datenbankwiederherstellung auf.

Ein gemeinsam genutzter Typ erkennt inkompatiblen Code bereits während der Kompilierung. Er kann jedoch nicht
verhindern, dass ein älterer, bereits deployter Client einen neueren Server aufruft.
Planen Sie für diesen Fall Abwärtskompatibilität oder ein koordiniertes Rollout ein.

## Ein Kompatibilitätsproblem melden {#reporting-a-compatibility-problem}

Geben Sie die Paketversion, Node.js-Version, das Betriebssystem, den Transport,
die Compiler-Konfiguration sowie eine kleine Reproduktion in einem
[Issue](https://github.com/omnitron-dev/omni/issues) an.
