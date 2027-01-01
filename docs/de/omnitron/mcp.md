---
sidebar_position: 15
id: "de/omnitron/mcp"
slug: "/de/docs/omnitron/mcp"
title: "MCP + Wissensdatenbank"
description: "KI-Agenten-Integration über das Model Context Protocol — Wissensdatenbank und Management-Tools."
locale: "de"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + Wissensdatenbank {#mcp-knowledge-base}

Omnitron stellt einen Model-Context-Protocol-Server bereit, der KI-Agenten (Claude, IDE-Assistenten, CI-Bots, Code-Review-Agenten) **zwei Schnittstellen** zur Verfügung stellt:

1. **Wissensdatenbank (Knowledge Base)** — semantische + Volltextsuche über die gesamte Codebasis sowie strukturierter Zugriff auf API-Oberflächen, Module, Patterns und Fallstricke (Gotchas).
2. **Management Plane** — Apps, Infrastruktur, Monitoring, Secrets, Backups, Deployments und Pipelines über den implementierten MCP-Tool-Katalog. Reine CLI-Operationen bleiben auf die CLI beschränkt.

Verifiziert gegen `apps/omnitron/src/mcp/` und
`apps/omnitron/src/commands/kb.ts`.

Der aktuelle stdio-Management-Server verbindet sich über den administrativen Unix-Socket des Daemon-Eigentümers. Er ist nur für einen vertrauenswürdigen lokalen Agent-Host geeignet. Das Filtern sichtbarer Tools in diesem Host stellt keine serverseitige Delegation dar. Lesen Sie [Agenten und delegierte Operationen](./agents.md), bevor Sie einen Agenten in eine Multi-User-Console einbetten.

## Server starten {#starting-the-server}

```bash
omnitron kb mcp
```

Das war es schon. Der Server läuft über stdio (das MCP-Übertragungsformat) und bleibt aktiv, bis der Client den Stream schließt. Die Konfiguration im Agent-Host bindet ihn typischerweise wie folgt ein:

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

Die genaue Konfiguration variiert je nach Host (Claude Desktop, IDE-Plugins, eigene Agenten).

## Was der Agent sieht {#what-the-agent-sees}

Zwei Schnittstellen, die bedingt anhand dessen registriert werden, was verfügbar ist:

| Tool-Gruppe | Voraussetzung | Wenn nicht verfügbar |
| ---------- | -------- | ---------------- |
| `kb.*` | KB indexiert (`omnitron kb index`) | „Führen Sie zuerst `omnitron kb index` aus“ |
| `apps.*` | Daemon läuft | „Führen Sie `omnitron up` aus, um den Daemon zu starten“ |
| `infra.*` | Daemon läuft | (ebenso) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon läuft | (ebenso) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon läuft | (ebenso) |

Wenn eine Abhängigkeit nicht verfügbar ist, bleiben die entsprechenden Tool-Namen als **UNAVAILABLE**-Stubs sichtbar. Ein Aufruf gibt einen Fehler zurück, der erklärt, wie der Daemon gestartet oder die KB indexiert werden kann. Fehlende Daten werden nicht als erfolgreiches leeres Ergebnis dargestellt.

## KB-Tools {#kb-tools}

| Tool | Zweck |
| ---- | ------- |
| `kb.query` | Semantische + Volltext-Hybridsuche über das Code-Wissen. Offene Fragestellungen. |
| `kb.get_api` | API-Oberfläche einer Klasse / eines Interface / eines Typs — Signaturen, Dekoratoren, Member, Vererbung |
| `kb.get_module` | Modulinformationen: Übersicht, Spezifikationen, Abhängigkeiten, abhängige Module, Fallstricke |
| `kb.repo_map` | Komprimierte Architekturkarte (2–5K Tokens). **Starten Sie hier zur Orientierung.** |
| `kb.get_pattern` | Ein benanntes Entwicklungs-Pattern mit Code |
| `kb.list_patterns` | Alle verfügbaren Patterns |
| `kb.get_gotchas` | Bekannte Fallstricke und kritische Warnungen (unverzichtbar vor Änderungen an unbekanntem Code) |
| `kb.search_symbols` | Suche nach Klassen / Interfaces / Typen anhand von Name oder Art |
| `kb.dependencies` | Abhängigkeitsgraph für ein Modul — Abhängigkeiten + abhängige Module |
| `kb.index` | Eine (inkrementelle oder vollständige) Neuindexierung vom Agenten aus anstoßen |
| `kb.status` | Index-Zustand und Anzahl der Einträge |

Agenten beginnen typischerweise mit `kb.repo_map` (Orientierung), nutzen dann `kb.query` (Finden) und anschließend `kb.get_api` (Signatur prüfen), bevor sie Änderungen vornehmen.

## Management-Tools — Apps {#management-tools--apps}

| Tool | Wirkung |
| ---- | ------ |
| `apps.list` | Bestandsliste der verwalteten Apps |
| `apps.start` | Eine App anhand des Namens starten |
| `apps.stop` | Eine App stoppen (graceful + optional force) |
| `apps.restart` | Stoppen + Starten |
| `apps.status` | Daemon-weite Übersicht |
| `apps.logs` | Logs verfolgen (Zeilen + Level + grep) |
| `apps.scale` | Den expliziten `process`-Pool in `name` bis zum Neustart auf `count` Instanzen skalieren |
| `apps.inspect` | Tiefgehende Diagnose für eine App |

`apps.scale` erfordert alle drei Felder: `name`, `process` und eine positive Ganzzahl `count`. Es ändert nur einen bestehenden, deklarierten Pool; klassische Anwendungen und Singletons lehnen dies ab. Das zurückgegebene `ProcessInfoDto.processes` enthält die beobachtete Größe des ausgewählten Pools. Die Konfiguration bleibt unverändert, ein Neustart stellt die ursprüngliche Größe wieder her, und automatisches Skalieren kann sie anschließend anpassen. Der aktuelle Owner muss `processPoolResize@1` unterstützen; ein reines Backend-Update aktualisiert diesen Owner nicht. Wenn das Ergebnis eines RPC-Aufrufs unbekannt ist, inspizieren Sie den Prozess vor einem erneuten Versuch.

## Management-Tools — Infrastruktur {#management-tools--infra}

| Tool | Wirkung |
| ---- | ------ |
| `infra.status` | Vollständiger Infrastrukturzustand: Container, Images, Ports, Health |
| `infra.containers` | Inventar der verwalteten Container |
| `infra.connection` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `infra.start` / `infra.stop` | Einen verwalteten Container starten oder stoppen |
| `infra.logs` | Logs eines Containers verfolgen |
| `infra.log_stats` | Zähler für die Log-Erfassung (gespeichert, verworfen, gepuffert) |

> Es gibt kein `infra.psql` und kein `infra.redis`. Beide waren hier aufgeführt und beide riefen RPCs auf, die nicht existieren; es gibt keinen Dienst, der beliebige SQL-Anweisungen oder Redis-Befehle ausführt, und einen solchen Dienst für jeden erreichbar hinzuzufügen, mit dem der Agent spricht, ist eine Entscheidung für Betreiberinnen und Betreiber und keine zu füllende Lücke. Verwenden Sie `omnitron infra psql` auf dem Host, wo der Wirkungsbereich auf die Person beschränkt ist, die den Befehl eingibt.
>
> Provisioning (`infra.up` / `infra.down`) ist ebenfalls ausschließlich über die CLI verfügbar: Es startet und stoppt Container für einen gesamten Stack, was man einem Agenten standardmäßig nicht überlassen sollte.

## Management-Tools — Monitoring {#management-tools--monitoring}

| Tool | Wirkung |
| ---- | ------ |
| `monitoring.snapshot` | Begrenzte Metriken, Alert-Zusammenfassung und Nachweise zu Erfassungsverlusten; partielle Quellen werden explizit ausgewiesen |
| `metrics.series` | Explizite App-/Metriknamen und ein begrenztes historisches Zeitfenster |
| `alerts.active` | Bis zu 100 aktive Alerts auslesen, ohne sie zu quittieren |
| `health.check` | Aktive Probes für eine App oder die gesamte Plattform, wenn `app` weggelassen wird |
| `metrics.get` | Aggregierter Metrik-Snapshot |
| `metrics.app` | Metriken pro App |
| `logs.query` | Gespeicherte Logs. Der Volltextfilter ist `search`; Seitennavigation über `limit` / `offset` |
| `logs.tail` | Die neuesten Einträge, älteste zuerst — per Polling für nahezu Echtzeit abrufbar |
| `logs.stats` | Exakte Anzahl gespeicherter Datensätze; kann ein großes Archiv scannen, daher häufiges Polling vermeiden |

## Management-Tools — Control Plane {#management-tools--control-plane}

| Tool | Wirkung |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack-Lebenszyklus |
| `project.list` / `project.scan` / `project.apps` | Projekt-Registry |
| `secret.list` / `secret.get` / `secret.set` | Secret-Verwaltung |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Datenbank-Backup |
| `deploy.history` | Aufbewahrte Legacy-Einträge zu App-Operationen; deployen Sie über `stack.start` mit einem expliziten `release` |
| `fleet.status` / `fleet.summary` | Fleet-Nodes und -Anzahlen |
| `k8s.pods` / `k8s.scale` | Kubernetes-Pods + Skalierung |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Administrator-Xec-Automatisierung; `pipeline.run` und `pipeline.prepare` erfordern `expectedRevision` aus der geprüften Definition |

Bewusst nicht angeboten werden: `stack.create` (die Stack-Erstellung erfolgt über `omnitron stack create`, und Fehler dabei hinterlassen verwaiste Infrastruktur), `deploy.build`, `cluster.status`, `fleet.health` sowie die beiden `webapp.*`-Tools — die Console wird durch einen CLI-Befehl verwaltet, der Docker lokal ausführt, ohne dass ein Dienst dahintersteht.

Verwenden Sie die registrierte `tools/list`-Antwort als Live-Katalog. Sie hängt von den Daemon- und KB-Diensten ab, die diesem Prozess zur Verfügung stehen. Die typisierten Handler rufen bestehende RPC-Methoden auf, statt anzunehmen, dass jeder CLI-Befehl über einen Service-Endpunkt verfügt.

Informationen zu Limits, Berechtigungen und Abbruchverhalten finden Sie unter [begrenzte Monitoring-Nachweise](./observability.md#bounded-queries-and-agent-evidence) und [Xec-Automatisierung](./automation.md).

## Lebenszyklus des KB-Index {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

Der Index liegt unter `~/.omnitron/kb.db` (SurrealKV). Schema:

- **Symbols** — Klassen, Interfaces, Typen, Funktionen, Enums
- **Modules** — Pakete mit Übersicht, Abhängigkeiten und Fallstricken
- **Patterns** — kanonische Entwicklungsrezepte
- **Gotchas** — bekannte Fallstricke pro Modul
- **Docs** — ausführliche Markdown-Dokumente, die zusammen mit Symbolen indexiert werden

Die Hybridsuche kombiniert:
- Volltext-BM25 über Namen + Dokumente
- Semantische Embeddings (sofern verfügbar) für offene Fragestellungen

Beide Indizes werden bei `omnitron kb index` aktualisiert.

## Indexierungsstrategie für ein Monorepo {#indexing-strategy-for-a-monorepo}

Die Neuindexierung erfolgt standardmäßig inkrementell (über ein Manifest gecacht), sodass ein einfaches `omnitron kb index` nach einer Reihe von Änderungen günstig ist — binden Sie es in einen Pre-Commit-Hook ein oder führen Sie es manuell aus, sobald Sie öffentliche Schnittstellen geändert haben. Für CI- oder Produktionslesevorgänge:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Die vollständige Neuindexierung ist idempotent und zeitlich begrenzt — selbst bei großen Codebasen dauert sie typischerweise nur Minuten.

Die Umgebungsvariable `OMNITRON_ROOT` wählt das indexierte Wurzelverzeichnis aus (Standard: `cwd`). Das ist nützlich, wenn der MCP-Server von außerhalb des Projektverzeichnisses gestartet wird.

## Eigene Tools erstellen (MCP erweitern) {#tool-authoring-extend-mcp}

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

Registrieren Sie die Gruppe im Befehl `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Das Tool-Definitions-Interface ist `IMcpToolDef` (in `apps/omnitron/src/mcp/types.ts`); die bestehenden Gruppen-Factories (`createKbTools`, `createAppsTools`, …) nehmen alle den jeweiligen Client oder Dienst als lose typisiertes `any` entgegen. Handler geben ein rohes Objekt oder einen String zurück — `McpBridge` serialisiert dies per `JSON.stringify` und verpackt es in den `{ content: [...] }`-Envelope; bauen Sie diesen Envelope nicht selbst, sonst wird doppelt kodiert.

Das Feld `description` ist **das, was der Agent liest, um zu entscheiden, ob er das Tool aufruft**. Formulieren Sie es präzise.

## Best Practices für von Agenten aufrufbare Tools {#best-practices-for-agent-callable-tools}

- **Atomare Operationen.** Ein Tool, ein Ergebnis — bündeln Sie nicht „Deploy + Skalierung + Neustart“ in einem einzigen Tool.
- **Wo möglich idempotent.** Agenten wiederholen Aufrufe bei vorübergehenden Fehlern; nicht-idempotente Tools führen zu Mehrfachausführungsfehlern.
- **Strikte Eingabe-Schemas.** JSON-Schema mit `required`- und `enum`-Einschränkungen — grenzt die möglichen Fehlerfälle des Agenten ein.
- **Aussagekräftige Fehlermeldungen.** Wenn ein Tool fehlschlägt, geben Sie eine klare Meldung zurück, damit der Agent sich erholen kann (z. B. „App not found. Available: api, worker, scheduler.“).
- **Read-then-Write-Muster.** Stellen Sie für jedes `do` ein `list` / `status` bereit — Agenten prüfen den Zustand vor dem Handeln.
- **Gefährliche Seiteneffekte absichern.** Tools, die persistente Daten verändern oder überschreiben (`backup.restore`, `stack.stop`), sollten explizite Bestätigungs-Flags oder geprüfte Digests verlangen.

## Authentifizierungsmodell {#auth-model}

Der MCP-Server **erbt das lokale Unix-Socket-Vertrauen**. Der Befehl `kb mcp` akzeptiert keine Verbindungs-Flags — er erstellt immer einen lokalen Daemon-Client (`createDaemonClient()`), der mit `~/.omnitron/daemon.sock` kommuniziert. Wenn der Agentenprozess diesen Socket erreichen kann, läuft er mit Administratorrechten (dasselbe Modell wie die CLI). Ein anderer Prozess unter einem anderen OS-Benutzer → anderer Daemon → anderer Berechtigungsbereich.

> **Derzeit gibt es keinen Remote-/TCP-MCP-Transport.** `kb mcp` besitzt keine Option `--daemon-url` oder `--token`; der Server kann nicht auf einen entfernten Daemon zeigen. Um einen entfernten Host zu steuern, führen Sie den MCP-Server **auf diesem Host** aus (über eine SSH-Sitzung oder innerhalb seines Containers), sodass er dort den lokalen Socket erreicht, und schränken Sie den OS-Zugriff des Agenten entsprechend ein.

Passen Sie die Befugnisse des Agenten an seinen erwarteten Wirkungsbereich an. Da der Zugriff über den lokalen Socket faktisch Administratorrechten entspricht, liegt die wirksamste Kontrolle darin, *wo* Sie den MCP-Server ausführen und den Daemon *welches* Hosts er erreichen kann.

## Häufige Agent-Workflows {#common-agent-workflows}

### „Was macht X?“ {#what-does-x-do}

1. `kb.repo_map` → orientieren
2. `kb.query "X"` → relevante Einträge finden
3. `kb.get_api "X"` oder `kb.get_module "X"` → Details
4. Der Agent antwortet auf Basis der Ergebnisse

### „Ist die Plattform gesund?“ {#is-the-platform-healthy}

1. `apps.status` → Daemon-Übersicht
2. `health.check` → kombinierter Health-Check
3. `metrics.get` → CPU-/Speicher-Aggregate
4. `apps.logs` → Filter für aktuelle Fehler
5. Der Agent fasst zusammen

### „Dieses fehlgeschlagene Deployment beheben“ {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (und `stack.status` für den Live-Stack-Status) → was fehlgeschlagen ist
2. `apps.logs <appName> --level error --grep deploy` → Kontext
3. `kb.get_gotchas <appName>` → bekannte Probleme
4. `apps.inspect <appName>` → Live-Zustand
5. Der Agent schlägt eine Korrektur vor; der Operator bestätigt

### „Grundgerüst für eine neue App erstellen“ {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonisches Grundgerüst
2. `kb.get_module "<related-app>"` → ähnliches Beispiel
3. Der Agent generiert Dateien; der Operator prüft

## Kosten und Latenz {#cost-and-latency}

- **Tool-Aufrufe** an den Daemon sind praktisch kostenlos (Unix-Socket-RPC).
- **KB-Abfragen** mit semantischer Suche laden Embedding-Modelle – ein Kaltstart dauert 1–2 s zusätzlich; nachfolgende Abfragen liegen im Subsekundenbereich.
- **Der MCP-Server selbst** ist leichtgewichtig (~50–100 MB resident).

Betreiben Sie ihn als langlebigen Begleitprozess für Ihre Agent-Sitzung; ein Neustart bei jedem Prompt verursacht spürbare Latenz.

## Anti-Patterns {#anti-patterns}

- **Den MCP-Server unbedacht neben einem Produktions-Daemon-Socket ausführen.** Der Zugriff über den lokalen Socket entspricht Admin-Rechten – belassen Sie den Server auf Dev-/Staging-Hosts oder sichern Sie destruktive Tools über eine Operator-Bestätigung ab, da es für die MCP-Schnittstelle derzeit kein tokenbasiertes Rollen-Scoping gibt.
- **Das Auslassen von `kb index`** in der CI vor einem MCP-basierten Code-Review. Eine veraltete Knowledge Base führt dazu, dass Agenten selbstbewusst falsche Antworten liefern.
- **Tools, die mehrere Aktionen atomar ausführen.** Der Agent kann Teilerfolge nicht erneut versuchen; der Daemon verbleibt in einem halb angewendeten Zustand.
- **Tools, die Änderungen vornehmen, ohne vorher aufzulisten.** Agenten arbeiten zuverlässiger, wenn sie den aktuellen Zustand vor dem Handeln sehen können.
- **Generische „execute SQL“- / „run command“-Tools.** Großer Schadensradius, schwer zu auditieren, für den Agenten schwer korrekt einzusetzen. Eng abgegrenzte, domänenspezifische Tools sind überlegen.

## Siehe auch {#see-also}

- [CLI / Knowledge Base](./cli.md#knowledge-base-mcp)
- [Konfiguration](./configuration.md) — Daemon-Konfiguration
- [Daemon / Authentifizierungsfluss](./daemon.md#auth-flow) — lokales Unix-Socket-Vertrauensmodell
- [Best Practices](./best-practices.md)
