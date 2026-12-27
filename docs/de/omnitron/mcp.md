---
sidebar_position: 15
id: "de/omnitron/mcp"
slug: "/de/docs/omnitron/mcp"
title: "MCP + Wissensdatenbank"
description: "Integration von KI-Agenten über das Model Context Protocol – KB- und Management-Tools."
locale: "de"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + Wissensdatenbank {#mcp-knowledge-base}

Omnitron wird mit einem Model-Context-Protocol-Server ausgeliefert, der KI-Agenten (Claude, IDE-Assistenten, CI-Bots, Code-Review-Agenten) **zwei Oberflächen** bereitstellt:

1. **Wissensdatenbank (Knowledge Base)** – semantische und Volltextsuche über die gesamte Codebasis sowie strukturierter Zugriff auf API-Oberflächen, Module, Patterns und Fallstricke (Gotchas).
2. **Management-Ebene** – Apps, Infrastruktur, Monitoring, Secrets, Backups, Deployments und Pipelines über den implementierten MCP-Tool-Katalog. Reine CLI-Operationen bleiben auf die CLI beschränkt.

Verifiziert gegen `apps/omnitron/src/mcp/` und
`apps/omnitron/src/commands/kb.ts`.

Der aktuelle stdio-Management-Server verbindet sich über den administrativen Unix-Socket des Daemon-Eigentümers. Er eignet sich nur für einen vertrauenswürdigen lokalen Agent-Host. Das Filtern sichtbarer Tools in diesem Host ist keine serverseitige Delegation. Lesen Sie [Agenten und delegierte Operationen](./agents.md), bevor Sie einen Agenten in eine Multi-User-Console einbetten.

## Server starten {#starting-the-server}

```bash
omnitron kb mcp
```

Das war’s. Der Server läuft über stdio (das MCP-Wire-Format) und bleibt aktiv, bis der Client den Stream schließt. Die Konfiguration des Agent-Hosts bindet ihn typischerweise wie folgt ein:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

Die genaue Konfiguration variiert je nach Host (Claude Desktop, IDE-Plugins, benutzerdefinierte Agenten).

## Was der Agent sieht {#what-the-agent-sees}

Zwei Oberflächen, die je nach Verfügbarkeit bedingt registriert werden:

| Tool-Gruppe | Voraussetzung | Wenn nicht verfügbar |
| ---------- | -------- | ---------------- |
| `kb.*` | KB indexiert (`omnitron kb index`) | „Führen Sie zuerst `omnitron kb index` aus“ |
| `apps.*` | Daemon läuft | „Führen Sie `omnitron up` aus, um den Daemon zu starten“ |
| `infra.*` | Daemon läuft | (ebenso) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon läuft | (ebenso) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon läuft | (ebenso) |

Wenn eine Abhängigkeit nicht verfügbar ist, bleiben die entsprechenden Tool-Namen als **UNAVAILABLE**-Stubs sichtbar. Ein Aufruf gibt eine Fehlermeldung zurück, die erklärt, wie der Daemon gestartet oder die KB indexiert wird. Fehlende Daten werden nicht als erfolgreiches leeres Ergebnis dargestellt.

## KB-Tools {#kb-tools}

| Tool | Zweck |
| ---- | ------- |
| `kb.query` | Semantische und Volltext-Hybridsuche über Code-Wissen. Offene Fragestellungen. |
| `kb.get_api` | API-Oberfläche einer Klasse / eines Interfaces / eines Typs – Signaturen, Dekoratoren, Member, Vererbung |
| `kb.get_module` | Modulinformationen: Übersicht, Spezifikationen, Abhängigkeiten, abhängige Module, Fallstricke |
| `kb.repo_map` | Komprimierte Architekturkarte (2–5K Tokens). **Beginnen Sie hier zur Orientierung.** |
| `kb.get_pattern` | Ein benanntes Entwicklungsmuster mit Code |
| `kb.list_patterns` | Alle verfügbaren Muster |
| `kb.get_gotchas` | Bekannte Fallstricke und kritische Warnungen (unverzichtbar vor Änderungen an unbekanntem Code) |
| `kb.search_symbols` | Suche nach Klassen / Interfaces / Typen anhand von Name oder Art |
| `kb.dependencies` | Abhängigkeitsgraph für ein Modul – Abhängigkeiten + abhängige Module |
| `kb.index` | Eine (inkrementelle oder vollständige) Neuindexierung vom Agenten aus auslösen |
| `kb.status` | Index-Zustand, Anzahl der Einträge, Zeitstempel der letzten Indexierung |

Agenten beginnen typischerweise mit `kb.repo_map` (Orientierung), nutzen dann `kb.query` (Finden) und anschließend `kb.get_api` (Signatur prüfen), bevor sie Änderungen vornehmen.

## Management-Tools — Apps {#management-tools--apps}

| Tool | Wirkung |
| ---- | ------ |
| `apps.list` | Inventar der verwalteten Apps |
| `apps.start` | Eine App anhand ihres Namens starten |
| `apps.stop` | Eine App stoppen (Graceful + optional Force) |
| `apps.restart` | Stopp + Start |
| `apps.status` | Daemon-weite Übersicht |
| `apps.logs` | Logs verfolgen (Zeilenanzahl + Level + Grep) |
| `apps.scale` | Den expliziten `process`-Pool in `name` bis zum Neustart auf `count` Instanzen skalieren |
| `apps.inspect` | Tiefgehende Diagnose für eine App |

`apps.scale` erfordert alle drei Felder: `name`, `process` und eine positive Ganzzahl `count`. Es ändert nur einen bestehenden deklarierten Pool; klassische Anwendungen und Singletons lehnen den Aufruf ab. Das zurückgegebene `ProcessInfoDto.processes` enthält die beobachtete Größe des ausgewählten Pools. Die Konfiguration bleibt unverändert, ein Neustart stellt die ursprüngliche Größe wieder her, und die automatische Skalierung kann sie anschließend anpassen. Der aktuelle Owner muss `processPoolResize@1` unterstützen; ein reines Backend-Update aktualisiert diesen Owner nicht. Ist das Ergebnis eines RPC-Aufrufs unbekannt, prüfen Sie den Prozess vor einem erneuten Versuch.

## Management-Tools — Infrastruktur {#management-tools--infra}

| Tool | Wirkung |
| ---- | ------ |
| `infra.status` | Vollständiger Infrastrukturstatus: Container, Images, Ports, Health |
| `infra.containers` | Inventar der verwalteten Container |
| `infra.connection` | Aufgelöste Host- / Port- / Zugangsdaten für einen logischen Dienst |
| `infra.start` / `infra.stop` | Einen verwalteten Container starten oder stoppen |
| `infra.logs` | Logs eines Containers verfolgen |
| `infra.log_stats` | Zähler für die Log-Erfassung (gespeichert, verworfen, gepuffert) |

> Es gibt kein `infra.psql` oder `infra.redis`. Beide waren hier aufgelistet und beide riefen RPCs auf, die nicht existieren; es gibt keinen Dienst, der beliebige SQL-Anweisungen oder Redis-Befehle ausführt, und einen solchen Dienst für jeden erreichbar hinzuzufügen, mit dem der Agent kommuniziert, ist eine Entscheidung für den Betreiber und keine zu schließende Lücke. Verwenden Sie `omnitron infra psql` auf dem Host, wo sich der Wirkungsbereich auf die Person beschränkt, die den Befehl eintippt.
>
> Provisioning (`infra.up` / `infra.down`) ist ebenfalls CLI-exklusiv: Es startet und stoppt Container für einen gesamten Stack, was man einem Agenten standardmäßig nicht überlassen sollte.

## Management-Tools — Monitoring {#management-tools--monitoring}

| Tool | Wirkung |
| ---- | ------ |
| `monitoring.snapshot` | Begrenzte Metriken, Alert-Zusammenfassung und Nachweise zu Erfassungsverlusten; partielle Quellen werden explizit ausgewiesen |
| `metrics.series` | Explizite App-/Metriknamen und ein begrenztes historisches Zeitfenster |
| `alerts.active` | Bis zu 100 aktive Alerts lesen, ohne sie zu quittieren |
| `health.check` | Aktive Probes für eine App oder für die gesamte Plattform, wenn `app` weggelassen wird |
| `metrics.get` | Aggregierter Metrik-Snapshot |
| `metrics.app` | Metriken pro App |
| `logs.query` | Gespeicherte Logs. Volltextfilter ist `search`; Seitennummerierung mit `limit` / `offset` |
| `logs.tail` | Die neuesten Einträge, älteste zuerst – für nahezu Echtzeit abfragen (Polling) |
| `logs.stats` | Exakte Anzahl gespeicherter Datensätze; kann ein großes Archiv durchsuchen, daher häufiges Polling vermeiden |

## Management-Tools — Control Plane {#management-tools--control-plane}

| Tool | Wirkung |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack-Lebenszyklus |
| `project.list` / `project.scan` / `project.apps` | Projekt-Registry |
| `secret.list` / `secret.get` / `secret.set` | Secret-Verwaltung |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Datenbank-Backup |
| `deploy.history` | Aufbewahrte Legacy-App-Operationsdatensätze; Deployments erfolgen über `stack.start` mit einem expliziten `release` |
| `fleet.status` / `fleet.summary` | Fleet-Nodes und Anzahlen |
| `k8s.pods` / `k8s.scale` | Kubernetes-Pods + Skalierung |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | Administrator-Xec-Automatisierung; `run` erfordert `expectedRevision` aus der geprüften Definition |

Bewusst nicht angeboten werden: `stack.create` (die Stack-Erstellung erfolgt über `omnitron stack create`, und Fehler dabei hinterlassen verwaiste Infrastruktur), `deploy.build`, `cluster.status`, `fleet.health` sowie die beiden `webapp.*`-Tools – die Console wird von einem CLI-Befehl verwaltet, der Docker lokal ohne dahinterliegenden Dienst ausführt.

Verwenden Sie die registrierte `tools/list`-Antwort als Live-Katalog. Sie hängt von den für diesen Prozess verfügbaren Daemon- und KB-Diensten ab. Die typisierten Handler rufen bestehende RPC-Methoden auf, anstatt vorauszusetzen, dass jeder CLI-Befehl über einen Service-Endpunkt verfügt.

Informationen zu Limits, Berechtigungen und Abbruchverhalten finden Sie unter [begrenzte Monitoring-Nachweise](./observability.md#bounded-queries-and-agent-evidence) und [Xec-Automatisierung](./automation.md).

## Lebenszyklus des KB-Index {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Der Index liegt unter `~/.omnitron/kb.db` (SurrealKV). Schema:

- **Symbole (Symbols)** – Klassen, Interfaces, Typen, Funktionen, Enums
- **Module (Modules)** – Pakete mit Übersicht, Abhängigkeiten, Fallstricken
- **Muster (Patterns)** – kanonische Entwicklungsrezepte
- **Fallstricke (Gotchas)** – bekannte Stolpersteine pro Modul
- **Dokumente (Docs)** – ausführliche Markdown-Dokumentation, gemeinsam mit Symbolen indexiert

Die Hybridsuche kombiniert:
- Volltext-BM25 auf Namen + Dokumenten
- Semantische Embeddings (sofern verfügbar) für „offene Fragestellungen“

Beide Indizes werden bei `omnitron kb index` aktualisiert.

## Indexierungsstrategie für ein Monorepo {#indexing-strategy-for-a-monorepo}

Die Neuindexierung ist standardmäßig inkrementell (Manifest-gecacht), sodass ein einfaches `omnitron kb index` nach einer Reihe von Änderungen günstig ist – binden Sie es in einen Pre-Commit-Hook ein oder führen Sie es manuell aus, wenn Sie öffentliche Schnittstellen geändert haben. Für CI- / Produktions-Lesezugriffe:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Die vollständige Neuindexierung ist idempotent und begrenzt – selbst bei großen Codebasen dauert sie typischerweise nur Minuten.

Die Umgebungsvariable `OMNITRON_ROOT` wählt das indexierte Wurzelverzeichnis aus (Standard: `cwd`). Nützlich, wenn der MCP-Server von außerhalb des Projektverzeichnisses gestartet wird.

## Tools erstellen (MCP erweitern) {#tool-authoring-extend-mcp}

Tools liegen unter `apps/omnitron/src/mcp/tool-groups/`. Jede Gruppe exportiert eine Factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

Registrierung im Befehl `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Das Tool-Definitions-Interface ist `IMcpToolDef` (in `apps/omnitron/src/mcp/types.ts`); die bestehenden Gruppen-Factories (`createKbTools`, `createAppsTools`, …) nehmen jeweils den entsprechenden Client/Service als lose typisiertes `any` entgegen. Handler geben ein rohes Objekt oder einen String zurück – `McpBridge` wendet `JSON.stringify` darauf an und verpackt es in den `{ content: [...] }`-Envelope; bauen Sie diesen Envelope nicht selbst, sonst erfolgt eine doppelte Kodierung.

Das Feld `description` ist **das, was der Agent liest, um zu entscheiden, ob er das Tool aufruft**. Formulieren Sie es präzise.

## Best Practices für von Agenten aufrufbare Tools {#best-practices-for-agent-callable-tools}

- **Atomare Operationen.** Ein Tool, ein Ergebnis – bündeln Sie nicht „deploy + scale + restart“ in einem einzigen Tool.
- **Wo möglich idempotent.** Agenten wiederholen Aufrufe bei vorübergehenden Fehlern; nicht-idempotente Tools verursachen Double-Spend-Fehler.
- **Strikte Eingabe-Schemas.** JSON-Schema mit `required`- und `enum`-Einschränkungen – grenzt die Fehlermöglichkeiten des Agenten ein.
- **Aussagekräftige Fehlermeldungen.** Wenn ein Tool fehlschlägt, geben Sie eine klare Meldung zurück, damit der Agent sich erholen kann (z. B. „App not found. Available: api, worker, scheduler.“).
- **Read-then-Write-Muster.** Stellen Sie für jedes `do` ein `list` / `status` bereit – Agenten prüfen vor dem Handeln.
- **Gefährliche Seiteneffekte begrenzen.** Tools, die Daten zerstören (`infra.down --volumes`, `backup.restore`), sollten explizite Bestätigungs-Flags erfordern.

## Authentifizierungsmodell {#auth-model}

Der MCP-Server **erbt das Vertrauen des lokalen Unix-Sockets**. Der Befehl `kb mcp` akzeptiert keine Verbindungs-Flags – er erstellt immer einen lokalen Daemon-Client (`createDaemonClient()`), der mit `~/.omnitron/daemon.sock` kommuniziert. Wenn der Agent-Prozess diesen Socket erreichen kann, läuft er als Admin (dasselbe Modell wie die CLI). Ein anderer Prozess, der unter einem anderen OS-Benutzer läuft → anderer Daemon → anderer Geltungsbereich.

> **Es gibt derzeit keinen Remote-/TCP-MCP-Transport.** `kb mcp` hat keine Option `--daemon-url` oder `--token`; der Server kann nicht auf einen Remote-Daemon zeigen. Um einen Remote-Host zu steuern, führen Sie den MCP-Server **auf diesem Host** aus (über eine SSH-Sitzung oder innerhalb seines Containers), sodass er den dortigen lokalen Socket erreicht, und grenzen Sie den OS-seitigen Zugriff des Agenten entsprechend ein.

Stimmen Sie die Befugnisse des Agenten auf seinen vorgesehenen Geltungsbereich ab. Da der Zugriff über den lokalen Socket faktisch Admin-Rechte bedeutet, besteht die stärkste Kontrolle darin, *wo* Sie den MCP-Server ausführen und den Daemon *welches* Hosts er erreichen kann.

## Häufige Agenten-Workflows {#common-agent-workflows}

### „Was macht X?“ {#what-does-x-do}

1. `kb.repo_map` → orientieren
2. `kb.query "X"` → relevante Einträge finden
3. `kb.get_api "X"` oder `kb.get_module "X"` → Details
4. Agent antwortet anhand der Ergebnisse

### „Ist die Plattform gesund?“ {#is-the-platform-healthy}

1. `apps.status` → Daemon-Übersicht
2. `health.check` → zusammengesetzter Health-Status
3. `metrics.get` → CPU-/Speicher-Aggregat
4. `apps.logs` → Filter auf aktuelle Fehler
5. Agent fasst zusammen

### „Dieses fehlgeschlagene Deployment beheben“ {#fix-this-failing-deploy}

1. `deploy.status <runId>` → was ist fehlgeschlagen
2. `apps.logs <appName> --level error --grep deploy` → Kontext
3. `kb.get_gotchas <appName>` → bekannte Probleme
4. `apps.inspect <appName>` → Live-Zustand
5. Agent schlägt Korrektur vor; Betreiber bestätigt

### „Grundgerüst für eine neue App erstellen“ {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonisches Grundgerüst
2. `kb.get_module "<related-app>"` → ähnliches Beispiel
3. Agent generiert Dateien; Betreiber prüft

## Kosten und Latenz {#cost-and-latency}

- **Tool-Aufrufe** an den Daemon sind praktisch kostenlos (Unix-Socket-RPC).
- **KB-Abfragen** mit semantischer Suche laden Embedding-Modelle –
  der Kaltstart dauert 1–2 s zusätzlich; nachfolgende Abfragen liegen im Sub-Sekunden-Bereich.
- **Der MCP-Server selbst** ist leichtgewichtig (~50–100 MB im Arbeitsspeicher).

Betreiben Sie ihn als langlebigen Begleiter Ihrer Agenten-Sitzung;
ein Neustart bei jedem Prompt verursacht spürbare Latenz.

## Anti-Patterns {#anti-patterns}

- **Den MCP-Server unbedacht neben einem Produktions-Daemon-Socket ausführen.**
  Der Zugriff über den lokalen Socket entspricht Admin-Rechten –
  betreiben Sie den Server auf Dev-/Staging-Hosts oder sichern Sie destruktive Tools
  durch eine Bestätigung durch den Operator ab, da es für die MCP-Oberfläche
  derzeit kein Token-basiertes Rollen-Scoping gibt.
- **`kb index` in der CI vor einem MCP-basierten Code-Review überspringen.**
  Eine veraltete KB führt dazu, dass Agenten mit voller Überzeugung falsche Aussagen treffen.
- **Tools, die mehrere Aktionen atomar ausführen.** Der Agent
  kann Teilerfolge nicht erneut versuchen; der Daemon verbleibt in einem
  halb angewendeten Zustand.
- **Tools, die Änderungen vornehmen, ohne vorher aufzulisten.** Agenten arbeiten besser,
  wenn sie den aktuellen Zustand sehen können, bevor sie handeln.
- **Generische „SQL ausführen“- / „Befehl ausführen“-Tools.** Großer Schadensradius,
  schwer zu prüfen und für den Agenten schwer korrekt zu verwenden.
  Eng gefasste, domänenspezifische Tools sind überlegen.

## Siehe auch {#see-also}

- [CLI / Knowledge Base](./cli.md#knowledge-base-mcp)
- [Konfiguration](./configuration.md) – Daemon-Konfiguration
- [Daemon / Auth-Flow](./daemon.md#auth-flow) – lokales Unix-Socket-Vertrauensmodell
- [Best Practices](./best-practices.md)
