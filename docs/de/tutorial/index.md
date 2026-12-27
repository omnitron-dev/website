---
sidebar_position: 1
id: "de/tutorial/index"
slug: "/de/docs/tutorial"
title: "Übersicht"
description: "Ein 6-stufiges Tutorial — vom leeren Ordner bis zur produktiven App."
locale: "de"
canonicalId: "tutorial/index"
canonicalSha256: "3999df39280a68aa"
---

# Tutorial — von Null bis zum Deployment {#tutorial-from-zero-to-deployed}

Bauen Sie auf dem [ersten HTTP-Aufruf](../getting-started/quickstart.md#inside-the-call) auf. Jeder Schritt fügt eine Ebene hinzu und enthält eine Überprüfung, bevor Sie fortfahren. Verwenden Sie im gesamten Workspace dieselbe Omnitron-SDK-Version. Diese Beispiele richten sich nach Version 0.4.40.

Am Ende haben Sie:
- Ein Titan-Backend mit Authentifizierung + Datenbank.
- Ein Frontend mit React + Prism + netron-react.
- Tests über Unit- / Integrations- / E2E-Ebenen hinweg.
- Ein Single-Host-Deployment mit Docker Compose.

## Die Schritte {#the-steps}

| Schritt | Was Sie erstellen | Zeit |
| ------- | ----------------- | ---- |
| [1. Grundgerüst](./01-scaffold.md) | Leeres Monorepo → erste Titan-App mit Grußausgabe | 10 Min. |
| [2. Service](./02-service.md) | Ein typisierter RPC-Service mit einer echten Datenbank | 20 Min. |
| [3. Auth](./03-auth.md) | JWT-Anmeldung, Sitzungen, rollengesteuerte Methoden | 25 Min. |
| [4. Frontend](./04-frontend.md) | React + Prism + netron-react UI für den Aufruf Ihres Service | 30 Min. |
| [5. Tests](./05-tests.md) | Abdeckung durch Unit- / Modul- / Integrations- / E2E-Tests | 25 Min. |
| [6. Deploy](./06-deploy.md) | Docker-Compose-Stack auf einem Server | 30 Min. |

Gesamt: ca. 2,5 Stunden ab Kaltstart.

## Konventionen {#conventions}

- Beginnen Sie jeden Schritt im Workspace-Stammverzeichnis. Erstellen Sie die übergeordneten Verzeichnisse für die gezeigten Dateien und ersetzen Sie alle mit `<wie hier>` markierten Platzhalter.
- Jeder Schritt knüpft genau dort an, wo der vorherige geendet hat.
- Der fertige Code liegt unter `apps/api/` + `apps/web/` in Ihrem Monorepo.

## Voraussetzungen {#prerequisites}

- [Node.js für den Service und den Supervisor](../getting-started/installation.md#prerequisites)
- pnpm 12 mit [Projekt-Registry-Routing](../getting-started/package-registry.md#pnpm)
- Docker für lokales PostgreSQL und den Deployment-Schritt
- Der `psql`-Client für die SQL-Dateien in den Schritten 2 und 3
- Ein Code-Editor (VS Code wird für TypeScript empfohlen)

## Was dieses Tutorial voraussetzt {#what-this-tutorial-assumes-you-know}

- TypeScript auf dem Niveau „Ich habe bereits eine echte App ausgeliefert“.
- React auf dem Niveau von „useState + useEffect“.
- Etwas SQL.
- Git-Grundlagen.

Was Sie **nicht** benötigen:

- DI-Erfahrung (wir führen sie bei Bedarf ein).
- RPC-Frameworks (Netron erklärt sich von selbst).
- Decorators (auf TypeScript-Niveau, leicht anhand der Beispiele nachzuvollziehen).

## Nach Abschluss {#when-youre-done}

Sie wissen dann, wie Sie:
- Einen Titan-Service definieren und über Netron bereitstellen.
- Den DI-Container effektiv nutzen.
- Authentifizierung + RLS einrichten.
- Eine React-UI mit durchgängiger Typisierung entwickeln.
- Auf jeder Ebene testen.
- In die Produktion ausliefern.

Vertiefen Sie Ihr Wissen anschließend mit der [Referenzdokumentation](../intro.md) — jedes Modul, jede API, jedes Rezept.
