---
sidebar_position: 2
id: "de/comparison"
slug: "/de/docs/comparison"
title: "Im Vergleich zu Alternativen"
description: "Bewerten Sie die Omnitron-Architektur anhand der Anforderungen einer bestehenden Anwendung."
locale: "de"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# Im Vergleich zu Alternativen {#vs-alternatives}

Nutzen Sie die Anforderungen Ihrer Anwendung, um Stacks miteinander zu vergleichen.
Die nachfolgenden Verträge beschreiben Omnitron selbst; sie begründen weder die
Herkunft seines Designs noch eine historische Beziehung zu einem anderen Projekt.
Ähnliche APIs sind kein Beleg für eine Ableitung.

Wenn Sie von einer dieser Alternativen migrieren, decken die
[Migrationsleitfäden](./titan/migrations) die technischen Details ab.
Auf dieser Seite geht es um die **Passung**.

## Das Gesamtbild {#the-big-picture}

Omnitron ist nach klar getrennten Zuständigkeiten organisiert:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan komponiert Provider und Anwendungs-Lifecycle-Hooks. Netron stellt
Service-Methoden über konfigurierte Transports bereit. Omnitron verwaltet
Anwendungsprozesse und bietet operative APIs. Eine Titan-Anwendung kann auch
ohne den Omnitron-Daemon laufen. Siehe [Architektur](./foundations/architecture.md)
für die Paketgrenzen.

## Im Vergleich zu NestJS {#vs-nestjs}

Wenn Sie eine Anwendung evaluieren, die NestJS verwendet, ordnen Sie deren
Verträge explizit Titan zu, statt davon auszugehen, dass ähnlich benannte
Decorators kompatibel sind.

| Aspekt | Omnitron-Vertrag | Migrationsprüfung |
| --- | --- | --- |
| Injection | Nexus-Tokens, Provider und Scopes | Sichtbarkeit von Providern und Request-Kontext |
| Anwendungskomposition | Titan-Module und dynamische Factories | Initialisierungs- und Shutdown-Reihenfolge |
| Service-Bereitstellung | Netron-Services und öffentliche Methoden | Client-Vertrag, Transport und Authentifizierung |
| Validierung | Titan-Validierungs-Decorators und -Schemas | Eingabe-/Ausgabevalidierung und Fehlerübersetzung |
| Infrastruktur | Explizit aktivierbare [Titan-Module](./titan/modules) | Tatsächliche Optionen, Adapter und Eigentümerschaft von Verbindungen |
| Betrieb | Optionaler Omnitron-Daemon | Prozesskonfiguration und Deployment-Anforderungen |

Es wird keine Aussage über Ressourcenbedarf oder Durchsatz getroffen. Messen Sie
denselben Workload mit den Abhängigkeiten, Transports und Produktionseinstellungen,
die Ihre Anwendung tatsächlich nutzen wird.

### Wählen Sie NestJS, wenn… {#pick-nestjs-when}

Eine bestehende NestJS-Anwendung beizubehalten kann eine Migration vermeiden,
wenn ihr aktuelles Verhalten die Anforderungen bereits erfüllt. Inventarisieren
Sie ihre Integrationen und Betriebsabläufe, bevor Sie den Aufwand für einen
Ersatz abschätzen.

### Wählen Sie Omnitron, wenn… {#pick-omnitron-when}

Evaluieren Sie Titan, wenn die Anwendung dessen Modul-/DI-Verträge, das
Netron-Servicemodell oder die Prozesssteuerung von Omnitron benötigt. Testen Sie
einen repräsentativen Endpunkt sowie dessen Start- und Shutdown-Pfad, bevor Sie
den Rest migrieren.

→ Migration: [von NestJS](./titan/migrations/from-nestjs.md)

## Im Vergleich zu tRPC {#vs-trpc}

Vergleichen Sie bei einem Projekt mit tRPC den Service-Vertrag und die
Client-Anforderungen. Netron-Clients nutzen gemeinsame TypeScript-Service-Interfaces;
Transportkonfiguration, Authentifizierung und Serialisierung bleiben explizite
Bestandteile der Anwendung.

| Aspekt | Zu evaluierender Netron-/Titan-Pfad |
| --- | --- |
| Vertrag | Gemeinsame Service-Interfaces und öffentliche Methoden |
| Transports | HTTP-, WebSocket-, TCP- und Unix-Implementierungen; prüfen Sie das benötigte Feature für den gewählten Transport |
| Streaming | Unterstützte Streaming-Aufrufe und Abbruchverhalten |
| Authentifizierung | Konfigurierte Netron-Authentifizierung plus Anwendungsautorisierung |
| React-Clients | `netron-react`-Provider, -Hooks und -Query-Cache |
| Server-Komposition | Eigenständiges Netron oder von Titan verwaltete Services |

Siehe [Netron](./titan/netron.md) und [React-Integration](./frontend/netron/react.md).
Dies sind Architekturentscheidungen, keine Zusagen über Kompatibilität mit tRPC-APIs.

### Wählen Sie tRPC, wenn… {#pick-trpc-when}

Prüfen Sie bei einer bestehenden tRPC-Anwendung, ob ein Wechsel der RPC-Grenze
eine konkrete Anforderung löst. Beziehen Sie Client-Hooks, Middleware, Fehlerverträge
und Subscriptions in die Migrationskosten ein.

### Wählen Sie Omnitron, wenn… {#pick-omnitron-when-1}

Evaluieren Sie Netron, wenn dessen Servicemodell oder der benötigte Transport
zur Anwendung passt. Ergänzen Sie Titan für DI und Lifecycle-Management und wählen
Sie Infrastrukturmodule anhand des Verhaltens aus, das sie implementieren. Der
Omnitron-Daemon ist eine separate operative Entscheidung.

## Im Vergleich zu Fastify / Express / Hono {#vs-fastify--express--hono}

Vergleichen Sie den HTTP-Vertrag, den die Anwendung benötigt, mit dem
Service-Methoden-Vertrag von Netron. Eine pfadorientierte API und ein
RPC-Methoden-Interface stellen unterschiedliche Anforderungen an Client,
Authentifizierung und Fehlerbehandlung.

Omnitron beansprucht gegenüber diesen Projekten keinen Vorteil bei Durchsatz
oder Bundle-Größe. Führen Sie einen reproduzierbaren Benchmark mit identischem
Routing, identischer Validierung, Serialisierung und identischen Verbindungseinstellungen
durch, bevor Sie eine Aussage zur Performance treffen.

### Wählen Sie den HTTP-Server, wenn… {#pick-the-http-server-when}

Behalten Sie die aktuelle HTTP-Grenze bei, wenn ihre Routen und Middleware den
benötigten Vertrag bereits implementieren. Berücksichtigen Sie externe Clients,
die auf Pfade, Statuscodes, Header und Body-Formate angewiesen sind.

### Wählen Sie Omnitron, wenn… {#pick-omnitron-when-2}

Evaluieren Sie eine Netron-Service-Grenze, wenn Clients typisierte RPC-Methoden
konsumieren können. Titan kann die Provider und den Lifecycle des Service verwalten.
Testen Sie benutzerdefiniertes HTTP-Verhalten separat dort, wo die Anwendung es
weiterhin benötigt.

## Im Vergleich zu PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

Omnitron bietet Prozessüberwachung und operative RPC-APIs. Seine Konfiguration,
der Anwendungs-Lifecycle und die Zugriffskontrollen müssen gegen den bestehenden
Deployment-Manager bewertet werden; ähnliche Aufgaben im Prozessmanagement
implizieren keinen gemeinsamen Design-Ursprung.

Prüfen Sie Neustartrichtlinien, Shutdown-Fristen, Bereitstellung von
Umgebungsvariablen, Log-Verarbeitung, Ressourcenlimits, Persistenz und
Fehlerwiederherstellung auf dem tatsächlichen Deployment-Pfad. Das bloße
Vorhandensein einer Option in einem Typ beweist noch nicht deren Durchsetzung
zur Runtime.

### Wählen Sie PM2, wenn… {#pick-pm2-when}

Wenn ein Deployment derzeit PM2 verwendet, inventarisieren Sie dessen
Prozessdefinitionen und Neustartverhalten, bevor Sie sie ersetzen. Stellen Sie
sicher, dass ein Omnitron-Deployment genau die operativen Garantien bewahrt, auf
die sich die Anwendung verlässt.

### Wählen Sie systemd, wenn… {#pick-systemd-when}

Berücksichtigen Sie bei systemd-verwalteten Deployments Service-Reihenfolge,
Zugangsdaten, Berechtigungen und Host-Richtlinien. Anwendungsüberwachung und
OS-Service-Management sind getrennte Zuständigkeiten, die nebeneinander bestehen
können.

### Wählen Sie Docker Compose / k8s, wenn… {#pick-docker-compose--k8s-when}

Halten Sie bei containerbasierten Deployments Container-Netzwerk, Volumes und
Orchestrierungsanforderungen explizit. Überprüfen Sie, wie der
Omnitron-Prozesseigentümer und der Container-Orchestrator beim Start, Neustart
und Shutdown zusammenwirken.

### Wählen Sie Omnitron, wenn… {#pick-omnitron-when-3}

Evaluieren Sie Omnitron, wenn Anwendungen dessen Registrierung, Prozesssteuerung,
Inspektion und operative APIs benötigen. Durchlaufen Sie den regulären Deployment-
und Wiederherstellungspfad; ein einzelner erfolgreicher direkter RPC-Aufruf
allein validiert noch keine Prozessüberwachung.

## Im Vergleich zum typischen „modernen TypeScript-Stack“ {#vs-the-typical-modern-typescript-stack}

Ordnen Sie jede Anwendungszuständigkeit unabhängig zu:

| Zuständigkeit | Paket oder anwendungseigene Integration |
| --- | --- |
| DI und Lifecycle | Nexus und Titan |
| Service-RPC | Netron |
| React-Client-State | `netron-react` |
| UI-Komponenten | Prism |
| Datenbankintegration | `titan-database`, Kysely und Kysera |
| JWT-Verifizierung/Ressourcen-Tokens | `titan-auth`; Login-, Session- und OAuth-Flows erfordern Anwendungscode |
| Infrastruktur | Ausgewählte Titan-Module und ihre konfigurierten Adapter |
| Prozessbetrieb | Omnitron-Daemon und Clients |

Die Paketzusammenstellung verdrahtet Authentifizierung, Cache-Invalidierung,
Health-Endpunkte oder externe Telemetrie-Backends nicht automatisch. Prüfen Sie
jede Integrationsgrenze in der [Modulübersicht](./titan/modules/module-map.mdx).

## Ehrliche Kompromisse {#honest-tradeoffs}

Der Einsatz dieser Pakete führt Verträge ein, für die die Anwendung selbst
verantwortlich ist: Service-Interfaces, DI-Sichtbarkeit, Transportverhalten und
Lifecycle-Bereinigung. Für bestehende Datenbanken, Benachrichtigungsanbieter oder
Telemetrie-Ziele können Adapter erforderlich sein.

Prüfen Sie die Modulseiten auf implementiertes Verhalten und bekannte Lücken. Es
gibt keine pauschale Garantie, dass jede deklarierte Option aktiv ist, jedes
Backend persistent arbeitet oder jeder Decorator automatisch verdrahtet wird.
Performance, Ressourcenbedarf und Deployment-Eignung erfordern Nachweise anhand
der vorgesehenen Anwendung.

## Siehe auch {#see-also}

- [Migration / von NestJS](./titan/migrations/from-nestjs.md)
- [Migration / von Express](./titan/migrations/from-express.md)
- [Migration / von prom-client](./titan/migrations/from-prom-client.md)
- [Prinzipien](./foundations/principles.md) — warum dieser Stack so aufgebaut ist
- [Architektur](./foundations/architecture.md) — die Schichtkomposition
