---
sidebar_position: 15
id: "de/omnitron/mcp"
slug: "/de/docs/omnitron/mcp"
title: "MCP + Wissensdatenbank"
description: "KI-Agenten-Integration über das Model Context Protocol — Wissensdatenbank- und Management-Tools."
locale: "de"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + Wissensdatenbank {#mcp-knowledge-base}

Omnitron liefert einen Model-Context-Protocol-Server mit, der KI-Agenten (Claude, IDE-Assistenten, CI-Bots, Code-Review-Agenten) **zwei Oberflächen** bereitstellt:

1. **Wissensdatenbank (KB)** — semantische und Volltextsuche über die gesamte Codebasis sowie strukturierter Zugriff auf API-Oberflächen, Module, Patterns und Fallstricke (Gotchas).
2. **Management-Ebene** — Apps, Infrastruktur, Monitoring, Secrets, Backups, Deployments und Pipelines über den implementierten MCP-Tool-Katalog. Reine CLI-Operationen bleiben auf die CLI beschränkt.

Verifiziert gegen `apps/omnitron/src/mcp/` und
`apps/omnitron/src/commands/kb.ts`.

Der aktuelle stdio-Management-Server verbindet sich über den administrativen Unix-Socket des Daemon-Eigentümers. Er eignet sich ausschließlich für einen vertrauenswürdigen lokalen Agenten-Host. Das Filtern sichtbarer Tools auf diesem Host stellt keine serverseitige Delegation dar. Lesen Sie [Agenten und delegierte Operationen](./agents.md), bevor Sie einen Agenten in eine Multi-User-Console einbetten.

## Server starten {#starting-the-server}

```bash
omnitron kb mcp
```

Das ist alles. Der Server läuft über stdio (das MCP-Wire-Format) und bleibt aktiv, bis der Client den Stream schließt. Die Konfiguration des Agenten-Hosts bindet ihn typischerweise wie folgt ein:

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

Zwei Oberflächen, die abhängig von der Verfügbarkeit bedingt registriert werden:

| Tool-Gruppe | Voraussetzung | Wenn nicht verfügbar |
| ---------- | -------- | ---------------- |
| `kb.*` | KB indiziert (`omnitron kb index`) | „Führen Sie zuerst `omnitron kb index` aus“ |
| `apps.*` | Daemon läuft | „Führen Sie `omnitron up` aus, um den Daemon zu starten“ |
| `infra.*` | Daemon läuft | (identisch) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon läuft | (identisch) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon läuft | (identisch) |

Wenn eine Abhängigkeit nicht verfügbar ist, bleiben die entsprechenden Tool-Namen als **UNAVAILABLE**-Stubs sichtbar. Ein Aufruf gibt einen Fehler zurück, der erklärt, wie der Daemon gestartet oder die KB indiziert wird. Fehlende Daten werden nicht als erfolgreiches leeres Ergebnis dargestellt.

## KB-Tools {#kb-tools}

| Tool | Zweck |
| ---- | ------- |
| `kb.query` | Semantische und Volltext-Hybridsuche über Code-Wissen. Offene Fragestellungen. |
| `kb.get_api` | API-Oberfläche einer Klasse / eines Interface / eines Typs — Signaturen, Dekoratoren, Member, Vererbung |
| `kb.get_module` | Modulinformationen: Übersicht, Spezifikationen, Abhängigkeiten, abhängige Module, Fallstricke |
| `kb.repo_map` | Komprimierte Architekturkarte (2–5K Tokens). **Beginnen Sie hier zur Orientierung.** |
| `kb.get_pattern` | Ein benanntes Entwicklungs-Pattern mit Code |
| `kb.list_patterns` | Alle verfügbaren Patterns |
| `kb.get_gotchas` | Bekannte Fallstricke und kritische Warnungen (unverzichtbar vor Änderungen an unbekanntem Code) |
| `kb.search_symbols` | Suche nach Klassen / Interfaces / Typen nach Name oder Art |
| `kb.dependencies` | Abhängigkeitsgraph für ein Modul — `depends-on` + abhängige Module |
| `kb.index` | Inkrementelle oder vollständige Neuindizierung vom Agenten aus auslösen |
| `kb.status` | Index-Zustand, Anzahl der Einträge, Zeitstempel der letzten Indizierung |

Agenten starten typischerweise mit `kb.repo_map` (Orientierung), nutzen dann `kb.query` (Finden) und anschließend `kb.get_api` (Signatur prüfen), bevor sie Änderungen vornehmen.

## Management-Tools — Apps {#management-tools--apps}

| Tool | Wirkung |
| ---- | ------ |
| `apps.list` | Inventar der verwalteten Apps |
| `apps.start` | Eine App anhand ihres Namens starten |
| `apps.stop` | Eine App stoppen (Graceful Shutdown + optionales Force) |
| `apps.restart` | Stoppen + Starten |
| `apps.status` | Daemon-weite Übersicht |
| `apps.logs` | Logs verfolgen (`lines` + `level` + `grep`) |
| `apps.scale` | Den expliziten `process`-Pool in `name` bis zum Neustart auf `count` Instanzen skalieren |
| `apps.inspect` | Tiefgehende Diagnosen für eine App |

`apps.scale` erfordert alle drei Felder: `name`, `process` und eine positive Ganzzahl `count`. Es ändert ausschließlich einen bestehenden deklarierten Pool; klassische Anwendungen und Singletons lehnen den Vorgang ab. Das zurückgegebene `ProcessInfoDto.processes` enthält die beobachtete Größe des ausgewählten Pools. Die Konfiguration bleibt unverändert, ein Neustart stellt die ursprüngliche Größe wieder her, und die automatische Skalierung kann sie anschließend anpassen. Der aktuelle Owner muss `processPoolResize@1` unterstützen; ein reines Backend-Update aktualisiert diesen Owner nicht. Ist das Ergebnis eines RPC-Aufrufs unbekannt, inspizieren Sie den Prozess vor einem erneuten Versuch.

## Management-Tools — Infrastruktur {#management-tools--infra}

| Tool | Wirkung |
| ---- | ------ |
| `infra.status` | Vollständiger Infrastrukturstatus: Container, Images, Ports, Health |
| `infra.containers` | Inventar der verwalteten Container |
| `infra.connection` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Service |
| `infra.start` / `infra.stop` | Einen verwalteten Container starten oder stoppen |
| `infra.logs` | Logs eines Containers verfolgen |
| `infra.log_stats` | Zähler für die Log-Erfassung (gespeichert, verworfen, gepuffert) |

> Es gibt kein `infra.psql` oder `infra.redis`. Beide waren hier aufgeführt und riefen jeweils RPCs auf, die nicht existieren; es gibt keinen Service, der ein beliebiges SQL-Statement oder einen Redis-Befehl ausführt, und einen solchen Dienst für jeden erreichbar zu machen, mit dem der Agent kommuniziert, ist eine Betreiberentscheidung und keine zu füllende Lücke. Verwenden Sie `omnitron infra psql` auf dem Host, wo sich der Wirkungsbereich auf die Person beschränkt, die den Befehl eingibt.
>
> Die Provisionierung (`infra.up` / `infra.down`) ist ebenfalls auf die CLI beschränkt: Sie startet und stoppt Container für einen gesamten Stack, was man einem Agenten nicht standardmäßig überlassen sollte.

## Management-Tools — Monitoring {#management-tools--monitoring}

| Tool | Wirkung |
| ---- | ------ |
| `monitoring.snapshot` | Begrenzte Metriken, Alert-Zusammenfassung und Nachweise zu Erfassungsverlusten; unvollständige Quellen werden explizit ausgewiesen |
| `metrics.series` | Explizite Apps-/Metriknamen und ein begrenztes historisches Zeitfenster |
| `alerts.active` | Bis zu 100 aktive Alerts lesen, ohne sie zu quittieren |
| `health.check` | Aktive Probes für eine App oder für die gesamte Plattform, wenn `app` weggelassen wird |
| `metrics.get` | Aggregierter Metrik-Snapshot |
| `metrics.app` | Metriken pro App |
| `logs.query` | Gespeicherte Logs. Volltextfilter ist `search`; Paginierung über `limit` / `offset` |
| `logs.tail` | Die neuesten Einträge, älteste zuerst — Polling für nahezu Echtzeit |
| `logs.stats` | Exakte Anzahl gespeicherter Datensätze; kann ein großes Archiv durchsuchen, vermeiden Sie daher häufiges Polling |

## Management-Tools — Control Plane {#management-tools--control-plane}

| Tool | Wirkung |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack-Lebenszyklus |
| `project.list` / `project.scan` / `project.apps` | Projekt-Registry |
| `secret.list` / `secret.get` / `secret.set` | Secret-Verwaltung |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Datenbank-Backup |
| `deploy.history` | Aufbewahrte Legacy-Einträge zu App-Operationen; Deployments erfolgen über `stack.start` mit einem expliziten `release` |
| `fleet.status` / `fleet.summary` | Fleet-Nodes und Anzahlen |
| `k8s.pods` / `k8s.scale` | Kubernetes-Pods + Skalierung |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Xec-Automatisierung für Administratoren; `pipeline.run` und `pipeline.prepare` erfordern `expectedRevision` aus der geprüften Definition |

Bewusst nicht angeboten werden: `stack.create` (die Stack-Erstellung erfolgt über `omnitron stack create`, da Fehler hierbei verwaiste Infrastruktur hinterlassen), `deploy.build`, `cluster.status`, `fleet.health` sowie die beiden `webapp.*`-Tools — die Console wird über einen CLI-Befehl verwaltet, der Docker lokal ausführt, ohne dass ein Service dahintersteht.

Nutzen Sie die registrierte `tools/list`-Antwort als Live-Katalog. Dieser hängt von den Daemon- und KB-Services ab, die diesem Prozess zur Verfügung stehen. Die typisierten Handler rufen bestehende RPC-Methoden auf, anstatt vorauszusetzen, dass jeder CLI-Befehl einen Service-Endpunkt besitzt.

Siehe [begrenzte Monitoring-Nachweise](./observability.md#bounded-queries-and-agent-evidence) und [Xec-Automatisierung](./automation.md) für Limits, Berechtigungen und Abbruchverhalten.

## Lebenszyklus des KB-Index {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Der Index liegt unter `~/.omnitron/kb.db` (SurrealKV). Schema:

- **Symbole** — Klassen, Interfaces, Typen, Funktionen, Enums
- **Module** — Pakete mit Übersicht, Abhängigkeiten, Fallstricken
- **Patterns** — kanonische Entwicklungsrezepte
- **Fallstricke (Gotchas)** — bekannte Stolpersteine pro Modul
- **Dokumente** — ausführliches Markdown, das zusammen mit Symbolen indiziert wird

Die Hybridsuche kombiniert:
- Volltext-BM25 über Namen + Dokumente
- Semantische Embeddings (sofern verfügbar) für Anfragen vom Typ „offene Fragestellung“

Beide Indizes werden bei `omnitron kb index` aktualisiert.

## Indizierungsstrategie für ein Monorepo {#indexing-strategy-for-a-monorepo}

Die Neuindizierung ist standardmäßig inkrementell (Manifest-gecacht), sodass ein einfaches `omnitron kb index` nach einer Reihe von Änderungen sehr schnell ist — binden Sie es in einen Pre-Commit-Hook ein oder führen Sie es manuell aus, wenn Sie öffentliche Schnittstellen geändert haben. Für CI / Lesezugriffe in der Produktion:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Die vollständige Neuindizierung ist idempotent und zeitlich begrenzt — selbst bei großen Codebasen dauert sie typischerweise nur Minuten.

Die Umgebungsvariable `OMNITRON_ROOT` legt das indizierte Stammverzeichnis fest (Standard: `cwd`). Das ist nützlich, wenn der MCP-Server außerhalb des Projektverzeichnisses ausgeführt wird.

## Tools entwickeln (MCP erweitern) {#tool-authoring-extend-mcp}

Tools befinden sich unter `apps/omnitron/src/mcp/tool-groups/`. Jede Gruppe exportiert eine Factory:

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

Registrieren Sie sie im Befehl `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Das Interface für Tool-Definitionen ist `IMcpToolDef` (in `apps/omnitron/src/mcp/types.ts`); die bestehenden Gruppen-Factories (`createKbTools`, `createAppsTools`, …) nehmen jeweils den entsprechenden Client bzw. Service als lose typisiertes `any` entgegen. Handler geben ein rohes Objekt oder einen String zurück — `McpBridge` serialisiert den Rückgabewert mit `JSON.stringify` und verpackt ihn in den `{ content: [...] }`-Envelope; erstellen Sie diesen Envelope nicht selbst, da die Ausgabe sonst doppelt kodiert wird.

Das Feld `description` ist **das, was der Agent liest, um zu entscheiden, ob er das Tool aufruft**. Formulieren Sie es präzise.

## Best Practices für durch Agenten aufrufbare Tools {#best-practices-for-agent-callable-tools}

- **Atomare Operationen.** Ein Tool, ein Ergebnis — bündeln Sie nicht „Deploy + Skalieren + Neustart“ in einem einzigen Tool.
- **Wo möglich idempotent.** Agenten wiederholen Aufrufe bei vorübergehenden Fehlern; nicht-idempotente Tools verursachen Double-Spend-Fehler.
- **Strikte Eingabeschemas.** JSON-Schema mit `required`- und `enum`-Einschränkungen — grenzt die Fehlerquellen des Agenten ein.
- **Aussagekräftige Fehlermeldungen.** Wenn ein Tool fehlschlägt, geben Sie eine klare Meldung zurück, damit der Agent sich erholen kann (z. B. „App not found. Available: api, worker, scheduler.“).
- **Read-then-write-Muster.** Stellen Sie für jedes `do` ein `list` / `status` bereit — Agenten prüfen vor dem Handeln.
- **Gefährliche Nebeneffekte begrenzen.** Tools, die persistente Daten verändern oder überschreiben (`backup.restore`, `stack.stop`), sollten explizite Bestätigungs-Flags oder geprüfte Digests erfordern.

## Authentifizierungsmodell {#auth-model}

Der MCP-Server **erbt das Vertrauen des lokalen Unix-Sockets**. Der Befehl `kb mcp` akzeptiert keine Verbindungs-Flags — er erstellt immer einen lokalen Daemon-Client (`createDaemonClient()`), der mit `~/.omnitron/daemon.sock` kommuniziert. Wenn der Agenten-Prozess diesen Socket erreichen kann, läuft er mit Admin-Rechten (dasselbe Modell wie die CLI). Ein anderer Prozess unter einem anderen OS-Benutzer → ein anderer Daemon → ein anderer Berechtigungsbereich.

> **Derzeit gibt es keinen Remote-/TCP-MCP-Transport.** `kb mcp` hat keine Option `--daemon-url` oder `--token`; der Server kann nicht auf einen entfernten Daemon verweisen. Um einen Remote-Host zu steuern, führen Sie den MCP-Server **auf diesem Host** aus (über eine SSH-Sitzung oder innerhalb seines Containers), sodass er dort den lokalen Socket erreicht, und schränken Sie den OS-seitigen Zugriff des Agenten entsprechend ein.

Passen Sie die Berechtigungen des Agenten an seinen erwarteten Wirkungsbereich an. Da der Zugriff auf den lokalen Socket faktisch Admin-Rechten entspricht, besteht die wirksamste Kontrolle darin, *wo* Sie den MCP-Server ausführen und den Daemon *welches* Hosts er erreichen kann.

## Häufige Agent-Workflows {#common-agent-workflows}

### „Was macht X?“ {#what-does-x-do}

1. `kb.repo_map` → orientieren
2. `kb.query "X"` → relevante Einträge finden
3. `kb.get_api "X"` oder `kb.get_module "X"` → Details
4. Der Agent antwortet anhand der Ergebnisse

### „Ist die Plattform gesund?“ {#is-the-platform-healthy}

1. `apps.status` → Daemon-Übersicht
2. `health.check` → zusammengesetzter Health-Status
3. `metrics.get` → aggregierte CPU-/Speicherwerte
4. `apps.logs` → Filter auf aktuelle Fehler
5. Der Agent fasst zusammen

### „Dieses fehlgeschlagene Deployment beheben“ {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (und `stack.status` für den Live-Stack-Status) → was fehlgeschlagen ist
2. `apps.logs <appName> --level error --grep deploy` → Kontext
3. `kb.get_gotchas <appName>` → bekannte Probleme
4. `apps.inspect <appName>` → Live-Status
5. Der Agent schlägt eine Behebung vor; der Operator bestätigt

### „Grundgerüst für eine neue App erstellen“ {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonisches Grundgerüst
2. `kb.get_module "<related-app>"` → ähnliches Beispiel
3. Der Agent generiert Dateien; der Operator prüft sie

## Kosten und Latenz {#cost-and-latency}

- **Tool-Aufrufe** an den Daemon sind praktisch kostenlos (Unix-Socket-RPC).
- **KB-Abfragen** mit semantischer Suche laden Embedding-Modelle – ein Kaltstart dauert 1–2 s zusätzlich; nachfolgende Abfragen liegen im Subsekundenbereich.
- **Der MCP-Server selbst** ist leichtgewichtig (~50–100 MB im Arbeitsspeicher).

Betreiben Sie ihn als langlebigen Begleiter Ihrer Agent-Sitzung; ein Neustart bei jedem Prompt verursacht spürbare Latenz.

## Anti-Patterns {#anti-patterns}

- **Den MCP-Server unbedacht neben einem Produktions-Daemon-Socket ausführen.** Der Zugriff über den lokalen Socket erfolgt mit Admin-Rechten – belassen Sie den Server auf Dev-/Staging-Hosts oder sichern Sie destruktive Tools durch eine Operator-Bestätigung ab, da es für die MCP-Schnittstelle derzeit kein Rollen-Scoping pro Token gibt.
- **`kb index` in der CI vor einem MCP-basierten Code-Review überspringen.** Eine veraltete Knowledge Base führt dazu, dass Agenten selbstsicher falsche Antworten geben.
- **Tools, die mehrere Aktionen atomar ausführen.** Der Agent kann Teilerfolge nicht erneut versuchen; der Daemon endet in einem halb angewendeten Zustand.
- **Tools, die Änderungen vornehmen, ohne vorher aufzulisten.** Agenten arbeiten zuverlässiger, wenn sie vor dem Handeln den aktuellen Zustand sehen können.
- **Generische „Execute SQL“- / „Run Command“-Tools.** Großer Schadensradius, schwer zu auditieren und für den Agenten schwer korrekt zu verwenden. Eng gefasste, domänenspezifische Tools sind überlegen.

## Siehe auch {#see-also}

- [CLI / Knowledge Base](./cli.md#knowledge-base-mcp)
- [Konfiguration](./configuration.md) — Daemon-Konfiguration
- [Daemon / Auth-Flow](./daemon.md#auth-flow) — lokales Vertrauensmodell über Unix-Sockets
- [Best Practices](./best-practices.md)
