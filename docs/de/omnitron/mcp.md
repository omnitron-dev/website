---
sidebar_position: 15
id: "de/omnitron/mcp"
slug: "/de/docs/omnitron/mcp"
title: "MCP + Wissensbasis"
description: "KI-Agenten-Integration über das Model Context Protocol – Wissensbasis- und Management-Tools."
locale: "de"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + Wissensbasis {#mcp-knowledge-base}

Omnitron wird mit einem Model-Context-Protocol-Server ausgeliefert, der
KI-Agenten (Claude, IDE-Assistenten, CI-Bots, Code-Review-Agenten)
**zwei Oberflächen** bereitstellt:

1. **Wissensbasis** — semantische Suche + Volltextsuche über die
   gesamte Codebasis sowie strukturierter Zugriff auf API-Oberflächen, Module,
   Patterns und Fallstricke (Gotchas).
2. **Management-Plane** — Apps, Infrastruktur, Monitoring, Secrets,
   Backups, Deploys und Pipelines über den implementierten MCP-Tool-Katalog. Reine CLI-Operationen bleiben weiterhin CLI-exklusiv.

Verifiziert gegen `apps/omnitron/src/mcp/` und
`apps/omnitron/src/commands/kb.ts`.

Der aktuelle stdio-Management-Server verbindet sich über den administrativen Unix-Socket des Daemon-Eigentümers. Er ist ausschließlich für einen vertrauenswürdigen lokalen Agent-Host geeignet. Das Filtern sichtbarer Tools in diesem Host stellt keine serverseitige Delegation dar. Lesen Sie [Agenten und delegierte Operationen](./agents.md), bevor Sie einen Agenten in eine Multi-User-Console einbetten.

## Server starten {#starting-the-server}

```bash
omnitron kb mcp
```

Das war es schon. Der Server läuft über stdio (das MCP-Wire-Format) und
bleibt aktiv, bis der Client den Stream schließt. Die Konfiguration des
Agent-Hosts bindet ihn typischerweise wie folgt ein:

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

Die genaue Konfiguration variiert je nach Host (Claude Desktop, IDE-Plugins,
benutzerdefinierte Agenten).

## Was der Agent sieht {#what-the-agent-sees}

Zwei Oberflächen, die abhängig von der Verfügbarkeit bedingt registriert werden:

| Tool-Gruppe | Erfordert | Wenn nicht verfügbar |
| ----------- | --------- | -------------------- |
| `kb.*` | KB indexiert (`omnitron kb index`) | „Führen Sie zuerst `omnitron kb index` aus“ |
| `apps.*` | Daemon läuft | „Führen Sie `omnitron up` aus, um den Daemon zu starten“ |
| `infra.*` | Daemon läuft | (ebenso) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon läuft | (ebenso) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon läuft | (ebenso) |

Wenn eine Abhängigkeit nicht verfügbar ist, bleiben die entsprechenden Tool-Namen als **UNAVAILABLE**-Stubs sichtbar. Ein Aufruf gibt eine Fehlermeldung zurück, die erklärt, wie der Daemon gestartet oder die KB indexiert wird. Fehlende Daten werden nicht als erfolgreiches leeres Ergebnis dargestellt.

## KB-Tools {#kb-tools}

| Tool | Zweck |
| ---- | ----- |
| `kb.query` | Semantische + Volltext-Hybridsuche über das Code-Wissen. Offene Fragestellungen. |
| `kb.get_api` | API-Oberfläche einer Klasse / eines Interface / eines Typs — Signaturen, Decorators, Member, Vererbung |
| `kb.get_module` | Modul-Informationen: Übersicht, Spezifikationen, Abhängigkeiten, abhängige Module, Gotchas |
| `kb.repo_map` | Komprimierte Architekturkarte (2–5K Tokens). **Starten Sie hier zur Orientierung.** |
| `kb.get_pattern` | Ein benanntes Entwicklungs-Pattern mit Code |
| `kb.list_patterns` | Alle verfügbaren Patterns |
| `kb.get_gotchas` | Bekannte Fallstricke und kritische Warnungen (unverzichtbar vor Änderungen an unbekanntem Code) |
| `kb.search_symbols` | Suche nach Klassen / Interfaces / Typen nach Name oder Art |
| `kb.dependencies` | Abhängigkeitsgraph eines Moduls — Abhängigkeiten + abhängige Module |
| `kb.index` | Eine (inkrementelle oder vollständige) Neuindexierung vom Agenten aus anstoßen |
| `kb.status` | Index-Zustand, Anzahl der Einträge, Zeitstempel der letzten Indexierung |

Agenten beginnen typischerweise mit `kb.repo_map` (Orientierung), nutzen dann
`kb.query` (Finden) und anschließend `kb.get_api` (Signatur prüfen), bevor
sie Änderungen vornehmen.

## Management-Tools — Apps {#management-tools--apps}

| Tool | Wirkung |
| ---- | ------- |
| `apps.list` | Inventar der verwalteten Apps |
| `apps.start` | Eine App anhand ihres Namens starten |
| `apps.stop` | Eine App stoppen (graceful + optional force) |
| `apps.restart` | Stop + Start |
| `apps.status` | Daemon-weite Übersicht |
| `apps.logs` | Logs verfolgen (Zeilenanzahl + Level + Grep) |
| `apps.scale` | Den expliziten `process`-Pool in `name` bis zum Neustart auf `count` Instanzen skalieren |
| `apps.inspect` | Tiefgehende Diagnose für eine App |

`apps.scale` erfordert alle drei Felder: `name`, `process` und eine positive ganze Zahl
`count`. Es ändert ausschließlich einen bestehenden deklarierten Pool; klassische Anwendungen und
Singletons lehnen den Aufruf ab. Das zurückgegebene `ProcessInfoDto.processes` enthält die beobachtete Größe
des ausgewählten Pools. Die Konfiguration bleibt unverändert, ein Neustart stellt die
ursprüngliche Größe wieder her, und automatisches Scaling kann sie anschließend anpassen. Der aktuelle
Eigentümer muss `processPoolResize@1` unterstützen; ein reines Backend-Update aktualisiert
diesen Eigentümer nicht. Ist ein RPC-Ergebnis unbekannt, inspizieren Sie den Prozess, bevor Sie es erneut versuchen.

## Management-Tools — Infrastruktur {#management-tools--infra}

| Tool | Wirkung |
| ---- | ------- |
| `infra.status` | Vollständiger Infrastrukturzustand: Container, Images, Ports, Health |
| `infra.containers` | Inventar der verwalteten Container |
| `infra.connection` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `infra.start` / `infra.stop` | Einen verwalteten Container starten oder stoppen |
| `infra.logs` | Logs eines Containers verfolgen |
| `infra.log_stats` | Zähler für die Log-Erfassung (gespeichert, verworfen, gepuffert) |

> Es gibt kein `infra.psql` oder `infra.redis`. Beide waren hier aufgelistet
> und beide riefen RPCs auf, die nicht existieren; es gibt keinen Dienst, der
> beliebige SQL-Anweisungen oder Redis-Befehle ausführt, und einen solchen
> für beliebige Gesprächspartner des Agenten erreichbar zu machen, ist eine
> Betreiberentscheidung und keine zu schließende Lücke. Verwenden Sie `omnitron infra psql` auf
> dem Host, wo der Wirkungsbereich auf die Person beschränkt ist, die den Befehl eingibt.
>
> Auch das Provisioning (`infra.up` / `infra.down`) ist CLI-exklusiv:
> Es startet und stoppt Container für einen gesamten Stack, was man
> einem Agenten standardmäßig nicht überlassen sollte.

## Management-Tools — Monitoring {#management-tools--monitoring}

| Tool | Wirkung |
| ---- | ------- |
| `monitoring.snapshot` | Begrenzte Metriken, Alert-Zusammenfassung und Nachweise zu Ingestion-Verlusten; partielle Quellen werden explizit ausgewiesen |
| `metrics.series` | Explizite App-/Metriknamen und ein begrenztes historisches Zeitfenster |
| `alerts.active` | Bis zu 100 aktive Alerts lesen, ohne sie zu quittieren |
| `health.check` | Aktive Probes für eine App oder für die gesamte Plattform, wenn `app` weggelassen wird |
| `metrics.get` | Aggregierter Metrik-Snapshot |
| `metrics.app` | App-bezogene Metriken |
| `logs.query` | Gespeicherte Logs. Volltextfilter ist `search`; Seitensteuerung mit `limit` / `offset` |
| `logs.tail` | Die neuesten Einträge, älteste zuerst — Polling für nahezu Echtzeit |
| `logs.stats` | Exakte Anzahl gespeicherter Datensätze; kann ein großes Archiv durchsuchen, daher häufiges Polling vermeiden |

## Management-Tools — Control Plane {#management-tools--control-plane}

| Tool | Wirkung |
| ---- | ------- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack-Lebenszyklus |
| `project.list` / `project.scan` / `project.apps` | Projekt-Registry |
| `secret.list` / `secret.get` / `secret.set` | Secret-Verwaltung |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Datenbank-Backup |
| `deploy.history` | Aufbewahrte Legacy-App-Operationsdatensätze; Deployment erfolgt über `stack.start` mit explizitem `release` |
| `fleet.status` / `fleet.summary` | Fleet-Nodes und Anzahlen |
| `k8s.pods` / `k8s.scale` | Kubernetes-Pods + Scaling |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Administrator-Xec-Automatisierung; `pipeline.run` und `pipeline.prepare` erfordern `expectedRevision` aus der geprüften Definition |

Bewusst nicht angeboten werden: `stack.create` (die Stack-Erstellung erfolgt über
`omnitron stack create`, und ein Fehler dabei hinterlässt verwaiste
Infrastruktur), `deploy.build`, `cluster.status`,
`fleet.health` sowie die beiden `webapp.*`-Tools — die Console wird
durch einen CLI-Befehl verwaltet, der Docker lokal ausführt, ohne einen
Dienst dahinter.

Verwenden Sie die registrierte `tools/list`-Antwort als Live-Katalog. Dieser hängt von den für diesen Prozess verfügbaren Daemon- und KB-Diensten ab. Die typisierten Handler rufen bestehende RPC-Methoden auf, statt davon auszugehen, dass jeder CLI-Befehl über einen Service-Endpunkt verfügt.

Informationen zu Limits, Berechtigungen und Abbruchverhalten finden Sie unter [Begrenzte Monitoring-Nachweise](./observability.md#bounded-queries-and-agent-evidence) und [Xec-Automatisierung](./automation.md).

## Lebenszyklus des KB-Index {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Der Index liegt unter `~/.omnitron/kb.db` (SurrealKV). Schema:

- **Symbole** — Klassen, Interfaces, Typen, Funktionen, Enums
- **Module** — Packages mit Übersicht, Abhängigkeiten und Gotchas
- **Patterns** — kanonische Entwicklungsrezepte
- **Gotchas** — bekannte Fallstricke pro Modul
- **Docs** — ausführliche Markdown-Dokumentation, die zusammen mit Symbolen indexiert wird

Die Hybridsuche kombiniert:
- Volltext-BM25 über Namen + Docs
- Semantische Embeddings (sofern verfügbar) für „offene
  Fragestellungen“

Beide Indizes werden bei `omnitron kb index` aktualisiert.

## Indexierungsstrategie für ein Monorepo {#indexing-strategy-for-a-monorepo}

Die Neuindexierung ist standardmäßig inkrementell (über ein Manifest gecacht), sodass ein
einfaches `omnitron kb index` nach einer Reihe von Änderungen günstig ist — binden Sie es
in einen Pre-Commit-Hook ein oder führen Sie es manuell aus, sobald Sie
öffentliche Oberflächen geändert haben. Für CI- / Produktions-Lesezugriffe:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Die vollständige Neuindexierung ist idempotent und zeitlich begrenzt — selbst bei großen
Codebasen dauert sie typischerweise nur wenige Minuten.

Die Umgebungsvariable `OMNITRON_ROOT` legt das indexierte Wurzelverzeichnis fest (Standard: `cwd`).
Das ist hilfreich, wenn der MCP-Server von außerhalb des Projektverzeichnisses
gestartet wird.

## Tool-Entwicklung (MCP erweitern) {#tool-authoring-extend-mcp}

Tools liegen unter `apps/omnitron/src/mcp/tool-groups/`. Jede
Gruppe exportiert eine Factory:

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

Das Interface für Tool-Definitionen ist `IMcpToolDef` (in
`apps/omnitron/src/mcp/types.ts`); die bestehenden Gruppen-Factories
(`createKbTools`, `createAppsTools`, …) nehmen alle den jeweiligen
Client/Dienst als lose typisiertes `any` entgegen. Handler geben ein rohes
Objekt oder einen String zurück — `McpBridge` ruft darauf `JSON.stringify` auf und verpackt es
in den `{ content: [...] }`-Umschlag; erstellen Sie diesen Umschlag nicht
selbst, sonst wird doppelt kodiert.

Das Feld `description` ist **das, was der Agent liest, um zu entscheiden,
ob er das Tool aufruft**. Formulieren Sie es präzise.

## Best Practices für agentenaufrufbare Tools {#best-practices-for-agent-callable-tools}

- **Atomare Operationen.** Ein Tool, ein Ergebnis — bündeln Sie
  nicht „deploy + scale + restart“ in einem einzigen Tool.
- **Wo möglich idempotent.** Agenten wiederholen Aufrufe bei transienten
  Fehlern; nicht-idempotente Tools verursachen Double-Spend-Bugs.
- **Strikte Eingabeschemas.** JSON-Schema mit `required`- und
  `enum`-Einschränkungen — grenzt die Fehlerquellen des Agenten ein.
- **Aussagekräftige Fehlermeldungen.** Wenn ein Tool fehlschlägt, geben Sie eine klare
  Meldung zurück, damit der Agent sich erholen kann (z. B. „App nicht gefunden.
  Verfügbar: api, worker, scheduler.“).
- **Read-then-Write-Muster.** Stellen Sie für jedes `do` ein `list` / `status`
  bereit — Agenten prüfen vor dem Handeln.
- **Gefährliche Seiteneffekte begrenzen.** Tools, die persistente Daten verändern oder
  überschreiben (`backup.restore`, `stack.stop`), sollten explizite
  Bestätigungs-Flags oder geprüfte Digests erfordern.

## Authentifizierungsmodell {#auth-model}

Der MCP-Server **erbt das Vertrauen des lokalen Unix-Sockets**. Der Befehl
`kb mcp` akzeptiert keine Verbindungs-Flags — er erstellt immer einen
lokalen Daemon-Client (`createDaemonClient()`), der mit
`~/.omnitron/daemon.sock` kommuniziert. Wenn der Agentenprozess diesen
Socket erreichen kann, läuft er mit Admin-Rechten (dasselbe Modell wie die CLI). Ein anderer
Prozess unter einem anderen OS-Benutzer → anderer Daemon →
anderer Geltungsbereich.

> **Derzeit gibt es keinen Remote-/TCP-MCP-Transport.** `kb mcp` besitzt keine
> Option `--daemon-url` oder `--token`; der Server kann nicht auf einen
> entfernten Daemon verweisen. Um einen Remote-Host zu steuern, starten Sie den MCP-Server **auf
> diesem Host** (über eine SSH-Sitzung oder innerhalb seines Containers), sodass er
> dort den lokalen Socket erreicht, und grenzen Sie den OS-Zugriff des Agenten
> entsprechend ein.

Stimmen Sie die Berechtigungen des Agenten auf seinen vorgesehenen Geltungsbereich ab. Da der Zugriff
über den lokalen Socket faktisch Admin-Rechten entspricht, ist die wirksamste Kontrolle, *wo*
Sie den MCP-Server ausführen und *welchen* Host-Daemon er erreichen kann.

## Häufige Agent-Workflows {#common-agent-workflows}

### „Was macht X?“ {#what-does-x-do}

1. `kb.repo_map` → Orientierung verschaffen
2. `kb.query "X"` → relevante Einträge finden
3. `kb.get_api "X"` oder `kb.get_module "X"` → Details abrufen
4. Der Agent antwortet auf Basis der Ergebnisse

### „Ist die Plattform gesund?“ {#is-the-platform-healthy}

1. `apps.status` → Daemon-Übersicht
2. `health.check` → kombinierter Health-Check
3. `metrics.get` → CPU-/Arbeitsspeicher-Aggregate
4. `apps.logs` → Filter für aktuelle Fehler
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
- **KB-Abfragen** mit semantischer Suche laden Embedding-Modelle —
  ein Kaltstart dauert 1–2 s länger; nachfolgende Abfragen liegen im
  Subsekundenbereich.
- **Der MCP-Server selbst** ist ressourcenschonend (~50–100 MB resident).

Betreiben Sie ihn als langlebigen Begleiter Ihrer Agent-Sitzung;
ein Neustart bei jedem Prompt verursacht spürbare Latenz.

## Anti-Patterns {#anti-patterns}

- **Den MCP-Server unbedacht neben einem Produktions-Daemon-Socket
  betreiben.** Der Zugriff über den lokalen Socket hat Admin-Rechte —
  belassen Sie den Server auf Dev-/Staging-Hosts oder sichern Sie
  destruktive Tools durch eine Bestätigung des Operators ab, da es
  derzeit kein tokenbasiertes Rollen-Scoping für die MCP-Oberfläche gibt.
- **`kb index` in der CI vor einem MCP-basierten Code-Review überspringen.**
  Eine veraltete KB führt dazu, dass Agents selbstbewusst falsche Antworten geben.
- **Tools, die mehrere Aktionen atomar ausführen.** Der Agent
  kann Teilerfolge nicht erneut versuchen; der Daemon endet in einem
  halb angewendeten Zustand.
- **Tools, die Änderungen vornehmen, ohne vorher aufzulisten.** Agents arbeiten besser,
  wenn sie vor dem Handeln den aktuellen Zustand sehen können.
- **Generische Tools für „SQL ausführen“ / „Befehl ausführen“.** Großer
  Schadensradius, schwer zu prüfen und für den Agent schwer korrekt einzusetzen.
  Eng gefasste, domänenspezifische Tools sind überlegen.

## Siehe auch {#see-also}

- [CLI / Knowledge Base](./cli.md#knowledge-base-mcp)
- [Konfiguration](./configuration.md) — Daemon-Konfiguration
- [Daemon / Auth-Flow](./daemon.md#auth-flow) — lokales Unix-Socket-Vertrauensmodell
- [Best Practices](./best-practices.md)
