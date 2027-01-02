---
sidebar_position: 15
id: "de/omnitron/mcp"
slug: "/de/docs/omnitron/mcp"
title: "MCP + Wissensdatenbank"
description: "KI-Agenten-Integration über das Model Context Protocol — KB- und Management-Tools."
locale: "de"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + Wissensdatenbank {#mcp-knowledge-base}

Omnitron liefert einen Model-Context-Protocol-Server mit, der
**zwei Oberflächen** für KI-Agenten (Claude, IDE-Assistenten, CI-Bots,
Code-Review-Agenten) bereitstellt:

1. **Wissensdatenbank** — semantische Suche + Volltextsuche über die
   gesamte Codebasis sowie strukturierter Zugriff auf API-Oberflächen,
   Module, Patterns und Stolpersteine.
2. **Management-Ebene** — Apps, Infrastruktur, Monitoring, Secrets,
   Backups, Deployments und Pipelines über den implementierten MCP-Tool-Katalog. Reine CLI-Operationen bleiben reine CLI-Operationen.

Verifiziert anhand von `apps/omnitron/src/mcp/` und
`apps/omnitron/src/commands/kb.ts`.

Der aktuelle stdio-Management-Server verbindet sich über den administrativen Unix-Socket des Daemon-Eigentümers. Er eignet sich nur für einen vertrauenswürdigen lokalen Agenten-Host. Das Filtern sichtbarer Tools in diesem Host stellt keine serverseitige Delegation dar. Siehe [Agenten und delegierte Operationen](./agents.md), bevor Sie einen Agenten in eine Mehrbenutzer-Console einbetten.

## Server starten {#starting-the-server}

```bash
omnitron kb mcp
```

Das war's schon. Der Server läuft über stdio (das MCP-Übertragungsformat) und
bleibt aktiv, bis der Client den Stream schließt. Die Konfiguration des
Agenten-Hosts bindet ihn typischerweise wie folgt ein:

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
| `apps.*` | Laufender Daemon | „Führen Sie `omnitron up` aus, um den Daemon zu starten“ |
| `infra.*` | Laufender Daemon | (ebenso) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Laufender Daemon | (ebenso) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Laufender Daemon | (ebenso) |

Wenn eine Abhängigkeit nicht verfügbar ist, bleiben die entsprechenden Tool-Namen als **UNAVAILABLE**-Stubs sichtbar. Der Aufruf eines solchen Tools liefert einen Fehler zurück, der erklärt, wie der Daemon gestartet oder die KB indexiert wird. Fehlende Daten werden nicht als erfolgreiches leeres Ergebnis dargestellt.

## KB-Tools {#kb-tools}

| Tool | Zweck |
| ---- | ----- |
| `kb.query` | Hybride semantische + Volltextsuche über Code-Wissen. Offene Fragestellungen. |
| `kb.get_api` | API-Oberfläche einer Klasse / eines Interface / eines Typs — Signaturen, Dekoratoren, Member, Vererbung |
| `kb.get_module` | Modulinformationen: Überblick, Spezifikationen, Abhängigkeiten, abhängige Module, Stolpersteine |
| `kb.repo_map` | Komprimierte Architekturkarte (2–5K Token). **Beginnen Sie hier zur Orientierung.** |
| `kb.get_pattern` | Ein benanntes Entwicklungs-Pattern mit Code |
| `kb.list_patterns` | Alle verfügbaren Patterns |
| `kb.get_gotchas` | Bekannte Fallstricke und kritische Warnungen (unerlässlich vor Änderungen an unbekanntem Code) |
| `kb.search_symbols` | Suche nach Klassen / Interfaces / Typen nach Name oder Art |
| `kb.dependencies` | Abhängigkeitsgraph für ein Modul — depends-on + abhängige Module |
| `kb.index` | Löst eine (inkrementelle oder vollständige) Neuindexierung durch den Agenten aus |
| `kb.status` | Index-Zustand und Anzahl der Einträge |

Agenten beginnen typischerweise mit `kb.repo_map` (Orientierung), suchen
dann mit `kb.query` (Finden) und prüfen anschließend mit `kb.get_api`
(Signatur verifizieren), bevor sie Änderungen vornehmen.

## Management-Tools — Apps {#management-tools--apps}

| Tool | Wirkung |
| ---- | ------- |
| `apps.list` | Bestand der verwalteten Apps |
| `apps.start` | Eine App nach Namen starten |
| `apps.stop` | Eine App stoppen (Graceful + optional Force) |
| `apps.restart` | Stoppen + starten |
| `apps.status` | Daemon-weiter Überblick |
| `apps.logs` | Logs verfolgen (Zeilen + Level + Grep) |
| `apps.scale` | Den expliziten `process`-Pool in `name` bis zum Neustart auf `count` Instanzen skalieren |
| `apps.inspect` | Tiefgehende Diagnose für eine App |

`apps.scale` erfordert alle drei Felder: `name`, `process` und eine positive Ganzzahl
`count`. Es ändert nur einen vorhandenen deklarierten Pool; klassische Anwendungen und
Singletons werden abgelehnt. Das zurückgegebene `ProcessInfoDto.processes` enthält die
beobachtete Größe des ausgewählten Pools. Die Konfiguration bleibt unverändert, ein Neustart
stellt die ursprüngliche Größe wieder her, und eine automatische Skalierung kann sie anschließend
anpassen. Der aktuelle Owner muss `processPoolResize@1` unterstützen; ein reines Backend-Update
aktualisiert diesen Owner nicht. Ist das Ergebnis eines RPC-Aufrufs unbekannt, inspizieren Sie den
Prozess, bevor Sie es erneut versuchen.

## Management-Tools — Infrastruktur {#management-tools--infra}

| Tool | Wirkung |
| ---- | ------- |
| `infra.status` | Vollständiger Infrastrukturstatus: Container, Images, Ports, Health |
| `infra.containers` | Bestand verwalteter Container |
| `infra.connection` | Aufgelöster Host / Port / Zugangsdaten für einen logischen Dienst |
| `infra.start` / `infra.stop` | Einen verwalteten Container starten oder stoppen |
| `infra.logs` | Logs eines Containers verfolgen |
| `infra.log_stats` | Zähler der Log-Erfassung (gespeichert, verworfen, gepuffert) |

> Es gibt weder `infra.psql` noch `infra.redis`. Beide waren hier aufgeführt
> und beide riefen RPCs auf, die nicht existieren; es gibt keinen Dienst, der
> beliebige SQL-Anweisungen oder Redis-Befehle ausführt, und die Bereitstellung
> eines solchen Dienstes für jeden, mit dem der Agent kommuniziert, ist eine Entscheidung
> für Betreiber und keine zu schließende Lücke. Verwenden Sie `omnitron infra psql` auf
> dem Host, wo sich der Wirkungsbereich auf die Person beschränkt, die den Befehl eingibt.
>
> Die Bereitstellung (`infra.up` / `infra.down`) ist ebenfalls rein über die CLI verfügbar:
> Sie startet und stoppt Container für einen gesamten Stack, was man
> einem Agenten standardmäßig nicht überlassen sollte.

## Management-Tools — Monitoring {#management-tools--monitoring}

| Tool | Wirkung |
| ---- | ------- |
| `monitoring.snapshot` | Begrenzte Metriken, Alert-Zusammenfassung und Nachweise zu Erfassungsverlusten; unvollständige Quellen werden explizit ausgewiesen |
| `metrics.series` | Explizite App-/Metriknamen und ein begrenztes historisches Zeitfenster |
| `alerts.active` | Bis zu 100 auslösende Alerts lesen, ohne sie zu quittieren |
| `health.check` | Aktive Probes für eine App oder die gesamte Plattform, wenn `app` weggelassen wird |
| `metrics.get` | Aggregierter Metrik-Snapshot |
| `metrics.app` | Metriken pro App |
| `logs.query` | Gespeicherte Logs. Der Volltextfilter ist `search`; Paginierung mit `limit` / `offset` |
| `logs.tail` | Die neuesten Einträge, älteste zuerst — Polling für nahezu Echtzeit |
| `logs.stats` | Exakte Anzahl gespeicherter Datensätze; kann ein großes Archiv scannen, daher häufiges Polling vermeiden |

## Management-Tools — Control Plane {#management-tools--control-plane}

| Tool | Wirkung |
| ---- | ------- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack-Lebenszyklus |
| `project.list` / `project.scan` / `project.apps` | Projekt-Registry |
| `secret.list` / `secret.get` / `secret.set` | Secret-Verwaltung |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Datenbank-Backup |
| `deploy.history` | Aufbewahrte Legacy-App-Operationsdatensätze; Deployment über `stack.start` mit explizitem `release` |
| `fleet.status` / `fleet.summary` | Fleet-Knoten und Anzahlen |
| `k8s.pods` / `k8s.scale` | Kubernetes-Pods + Skalierung |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Administrator-Xec-Automatisierung; `pipeline.run` und `pipeline.prepare` erfordern `expectedRevision` aus der geprüften Definition |

Bewusst nicht angeboten werden: `stack.create` (die Stack-Erstellung erfolgt
über `omnitron stack create`, und Fehler dabei hinterlassen verwaiste
Infrastruktur), `deploy.build`, `cluster.status`,
`fleet.health` sowie die beiden `webapp.*`-Tools — die Console wird
über einen CLI-Befehl verwaltet, der Docker lokal ausführt, ohne dass ein
Dienst dahintersteht.

Verwenden Sie die registrierte `tools/list`-Antwort als Live-Katalog. Sie hängt von den für diesen Prozess verfügbaren Daemon- und KB-Diensten ab. Die typisierten Handler rufen bestehende RPC-Methoden auf, anstatt anzunehmen, dass jeder CLI-Befehl über einen Service-Endpunkt verfügt.

Siehe [begrenzte Monitoring-Nachweise](./observability.md#bounded-queries-and-agent-evidence) und [Xec-Automatisierung](./automation.md) für Limits, Berechtigungen und Abbruchverhalten.

## Lebenszyklus des KB-Index {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

Der Index liegt unter `~/.omnitron/kb.db` (SurrealKV). Schema:

- **Symbols** — Klassen, Interfaces, Typen, Funktionen, Enums
- **Modules** — Pakete mit Überblick, Abhängigkeiten, Stolpersteinen
- **Patterns** — kanonische Entwicklungsrezepte
- **Gotchas** — bekannte Fallstricke pro Modul
- **Docs** — ausführliche Markdown-Dokumentation, die zusammen mit Symbolen indexiert wird

Die hybride Suche kombiniert:
- Volltext-BM25 auf Namen + Docs
- Semantische Embeddings (sofern verfügbar) für „offene Fragestellungen“

Beide Indizes werden bei `omnitron kb index` aktualisiert.

## Indexierungsstrategie für ein Monorepo {#indexing-strategy-for-a-monorepo}

Die Neuindexierung ist standardmäßig inkrementell (Manifest-gecached), sodass
ein einfaches `omnitron kb index` nach einer Reihe von Änderungen günstig ist — binden
Sie es in einen Pre-Commit-Hook ein oder führen Sie es manuell aus, wenn Sie
öffentliche Oberflächen geändert haben. Für CI- / Produktions-Lesezugriffe:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Die vollständige Neuindexierung ist idempotent und begrenzt — selbst bei
großen Codebasen dauert sie typischerweise nur wenige Minuten.

Die Umgebungsvariable `OMNITRON_ROOT` bestimmt das indexierte Wurzelverzeichnis (Standard `cwd`).
Nützlich, wenn der MCP-Server von außerhalb des Projektverzeichnisses
gestartet wird.

## Eigene Tools erstellen (MCP erweitern) {#tool-authoring-extend-mcp}

Tools liegen unter `apps/omnitron/src/mcp/tool-groups/`. Jede
Gruppe exportiert eine Factory:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

Registrieren Sie sie im Befehl `kb mcp` (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Das Interface für Tool-Definitionen ist `IMcpToolDef` (in
`apps/omnitron/src/mcp/types.ts`). Die Daemon-Tool-Group-Factories
(`createAppsTools`, `createInfraTools`, `createMonitoringTools`,
`createManagementTools`) nehmen einen typisierten `DaemonClient` entgegen und lösen Ziel-RPC-Dienste
über `await client.service<T>(serviceName)` auf (nur `createKbTools` nimmt
ein lose typisiertes `kbService: any` entgegen). Handler geben ein rohes
Objekt oder einen String zurück — `McpBridge` serialisiert dies mit `JSON.stringify` und verpackt es
in den `{ content: [...] }`-Envelope; bauen Sie diesen Envelope nicht
selbst, da er sonst doppelt kodiert wird.

Das Feld `description` ist **das, was der Agent liest, um zu entscheiden,
ob er das Tool aufrufen soll**. Formulieren Sie es präzise.

## Best Practices für durch Agenten aufrufbare Tools {#best-practices-for-agent-callable-tools}

- **Atomare Operationen.** Ein Tool, ein Ergebnis — bündeln Sie nicht
  „deploy + scale + restart“ in einem einzigen Tool.
- **Idempotent, wo immer möglich.** Agenten wiederholen Aufrufe bei vorübergehenden
  Fehlern; nicht-idempotente Tools verursachen Double-Spend-Bugs.
- **Strikte Eingabeschemas.** JSON-Schema mit `required`- und
  `enum`-Einschränkungen — grenzt die Fehlerquellen des Agenten ein.
- **Aussagekräftige Fehlermeldungen.** Wenn ein Tool fehlschlägt, geben Sie eine klare
  Meldung zurück, damit der Agent sich erholen kann (z. B. „App not found.
  Available: api, worker, scheduler.“).
- **Read-then-write-Muster.** Stellen Sie für jedes `do` ein `list` / `status`
  bereit — Agenten prüfen vor dem Handeln.
- **Gefährliche Seiteneffekte absichern.** Tools, die persistente Daten verändern oder überschreiben
  (`backup.restore`, `stack.stop`), sollten explizite
  Bestätigungs-Flags oder geprüfte Digests erfordern.

## Authentifizierungsmodell {#auth-model}

Der MCP-Server **erbt das Vertrauen des lokalen Unix-Sockets**. Der
Befehl `kb mcp` akzeptiert keine Verbindungs-Flags — er erstellt immer einen
lokalen Daemon-Client (`createDaemonClient()`), der mit
`~/.omnitron/daemon.sock` kommuniziert. Wenn der Agentenprozess diesen
Socket erreichen kann, läuft er als Administrator (gleiches Modell wie bei der CLI). Ein anderer
Prozess unter einem anderen OS-Benutzer → anderer Daemon →
anderer Geltungsbereich.

> **Derzeit gibt es keinen Remote-/TCP-MCP-Transport.** `kb mcp` hat keine
> Option `--daemon-url` oder `--token`; der Server kann nicht auf einen
> entfernten Daemon zeigen. Um einen entfernten Host zu steuern, führen Sie den MCP-Server **auf
> diesem Host** aus (über eine SSH-Sitzung oder innerhalb seines Containers), sodass er
> dort den lokalen Socket erreicht, und grenzen Sie den OS-seitigen Zugriff des Agenten
> entsprechend ein.

Passen Sie die Berechtigungen des Agenten an seinen erwarteten Geltungsbereich an. Da der Zugriff
über den lokalen Socket faktisch Administratorrechten entspricht, besteht die wirksamste Kontrolle darin, *wo*
Sie den MCP-Server ausführen und den Daemon *welches* Hosts er erreichen kann.

## Typische Agent-Workflows {#common-agent-workflows}

### „Was macht X?“ {#what-does-x-do}

1. `kb.repo_map` → Orientierung verschaffen
2. `kb.query "X"` → relevante Einträge finden
3. `kb.get_api "X"` oder `kb.get_module "X"` → Details abrufen
4. Agent beantwortet die Frage anhand der Ergebnisse

### „Ist die Plattform gesund?“ {#is-the-platform-healthy}

1. `apps.status` → Daemon-Übersicht
2. `health.check` → Gesamtzustand (Composite Health)
3. `metrics.get` → aggregierte CPU-/Speicherwerte
4. `apps.logs` → Filter auf aktuelle Fehler
5. Agent fasst die Ergebnisse zusammen

### „Dieses fehlgeschlagene Deployment beheben“ {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (und `stack.status` für den Live-Zustand des Stacks) → Ursache des Fehlers ermitteln
2. `apps.logs <appName> --level error --grep deploy` → Kontext abrufen
3. `kb.get_gotchas <appName>` → bekannte Probleme prüfen
4. `apps.inspect <appName>` → Live-Zustand untersuchen
5. Agent schlägt eine Korrektur vor; Operator bestätigt

### „Grundgerüst für eine neue App erstellen“ {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonisches Grundgerüst
2. `kb.get_module "<related-app>"` → ähnliches Beispiel
3. Agent generiert die Dateien; Operator prüft sie

## Kosten und Latenz {#cost-and-latency}

- **Tool-Aufrufe** an den Daemon sind praktisch kostenlos (Unix-Socket-RPC).
- **KB-Abfragen** mit semantischer Suche laden Embedding-Modelle — ein Kaltstart dauert zusätzlich 1–2 s; nachfolgende Abfragen liegen im Subsekundenbereich.
- **Der MCP-Server selbst** ist ressourcenschonend (~50–100 MB im Arbeitsspeicher).

Betreiben Sie ihn als langlebigen Begleitprozess Ihrer Agent-Sitzung; ein Neustart bei jedem Prompt verursacht spürbare Latenz.

## Anti-Patterns {#anti-patterns}

- **Den MCP-Server unbedacht neben einem Produktions-Daemon-Socket ausführen.** Der Zugriff über den lokalen Socket entspricht Admin-Rechten — betreiben Sie den Server auf Dev-/Staging-Hosts oder sichern Sie destruktive Tools durch eine Bestätigung durch den Operator ab, da es für die MCP-Schnittstelle derzeit keine rollenbasierte Einschränkung pro Token gibt.
- **`kb index`** in der CI vor einem MCP-basierten Code-Review überspringen. Eine veraltete Knowledge Base führt dazu, dass Agents selbstbewusst falsche Antworten geben.
- **Tools, die mehrere Aktionen atomar ausführen.** Der Agent kann Teilerfolge nicht erneut versuchen; der Daemon verbleibt in einem halb angewendeten Zustand.
- **Tools, die Änderungen vornehmen, ohne vorher den Bestand aufzulisten.** Agents arbeiten zuverlässiger, wenn sie vor dem Handeln den aktuellen Zustand einsehen können.
- **Generische Tools wie „SQL ausführen“ / „Befehl ausführen“.** Großer Schadensradius, schwer zu auditieren und für den Agent schwer korrekt zu verwenden. Eng gefasste, domänenspezifische Tools sind deutlich überlegen.

## Siehe auch {#see-also}

- [CLI / Knowledge Base](./cli.md#knowledge-base-mcp)
- [Konfiguration](./configuration.md) — Daemon-Konfiguration
- [Daemon / Authentifizierungsablauf](./daemon.md#auth-flow) — lokales Unix-Socket-Vertrauensmodell
- [Best Practices](./best-practices.md)
