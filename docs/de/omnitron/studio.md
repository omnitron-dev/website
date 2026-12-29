---
id: "de/omnitron/studio"
slug: "/de/docs/omnitron/studio"
title: "Agent Studio und Automatisierung"
description: "Erstellen Sie ein Team mit einem Lead-Modell, verbinden Sie lokale Adapter, teilen Sie Aufgaben und prüfen Sie Live-Automatisierungsvorschläge im Flow-Editor."
locale: "de"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio und Automatisierung {#agent-studio-and-automation}

:::info{title="Verfügbarkeit"}
Omnitron 0.4.15 umfasst Team-Räume, lokale Subscription-Connectors, den visuellen Flow-Editor sowie Projekt-Starter, die Sie vor dem Erstellen prüfen können. Controller-übergreifende Agenten-Delegation, native mobile Clients und Geräteoperationen sind Designziele. [Versionshinweise](../community/changelog.md)
:::

Der Einstiegspunkt `@omnitron-dev/omnitron/studio/mcp` stellt `openStudioMcp` für einen auf einen Turn begrenzten lokalen Tool-Endpunkt bereit. Der Connector liefert die Aufruffunktion und das Abbruchsignal. Der Raum und sein delegierter Turn bestimmen, welche Anfragen autorisiert sind. [API-Index](../reference/api-index.mdx)

## Mit einem Team arbeiten {#team-room}

Öffnen Sie **Agent Studio → New team** im Projekt-Workspace. Geben Sie dem Raum einen Namen. Wählen Sie ein Lead-Modell mit Unterstützung für Raum-Tools und legen Sie fest, welche anderen Provider teilnehmen dürfen. Definieren Sie eine maximale Mitgliederzahl, eine Delegationsanzahl und eine Kostenstufe. Sie können das leere Team prüfen, bevor Sie die erste Nachricht senden.

Verbinden Sie einen installierten Adapter mit `omnitron studio connect <project> --account <id> --provider <name>`. Studio zeigt den Befehl für das ausgewählte Konto und den Workspace an. Führen Sie `omnitron studio doctor` auf dem Controller aus, um deren Verfügbarkeit zu prüfen. Codex und unterstützte angemeldete Claude-Code-Installationen können einen Raum leiten. Antigravity kann eine Aufgabe über seinen strikten Headless-Adapter ausführen. Die integrierte Kimi-Prüfung meldet, ob eine Installation verfügbar ist. Für den Betrieb von Kimi in einem Raum ist ein für diese Installation qualifizierter Connector erforderlich.

Um Ihren eigenen Inferenzdienst anzubinden, betreiben Sie einen Connector auf dem Controller unter der Autorität seines Administrators. Der Connector ruft `OmnitronStudio.connectAdapter` auf und kündigt seine Modelle für ein Console-Konto und -Projekt unter einem Namen wie `example.org/research` an. Wählen Sie ihn als Lead aus, wenn er Raum-Tools bereitstellt, oder aktivieren Sie ihn unter **Team limits → Allowed adapters**, bevor Sie ihm Aufgaben zuweisen. Bestehende Teams behalten ihre genehmigten Provider bei, wenn neue Connectors hinzukommen.

| Sie möchten | Wo Sie dies tun | Was Sie überprüfen können |
| --- | --- | --- |
| Eine Frage an ein Mitglied senden | Empfänger in **Chat** auswählen | Das Journal nennt Absender, Empfänger und Provider-Ergebnis |
| Arbeit zwischen zwei Modellen aufteilen | **Members → Add member**, dann **Tasks**, oder den Lead zur Delegation auffordern | Unabhängige Aufgaben, Status und zurückgegebene Ergebnisse |
| Eine vereinbarte Einschränkung festhalten | **Memory → Add note** | Autor und Revision, einschließlich eines Konflikts, falls jemand die Notiz zuvor bearbeitet hat |
| Einen Vorschlag in eine Automatisierung umwandeln | **Flows → Open in flow editor** | Ursprünglicher Workspace, bearbeitbarer Graph, Beispiel-Event und vorgeschlagene Zustellungen |

Ein Lead kann verbundene Modellkataloge einsehen und den Controller bitten, einen qualifizierten Spezialisten hinzuzuziehen. Die Modellauswahl berücksichtigt die Provider- und Preislimits des Raums. Der angekündigte Modellname eines Connectors allein gibt keine Auskunft über Kosten oder Fähigkeiten. Sobald zugewiesene Worker abgeschlossen sind, stehen ihre Ergebnisse dem Lead für eine Synthese in seiner ursprünglichen Provider-Konversation zur Verfügung.

Teammitglieder können explizit geteilte Turns und Notizen lesen. Lokale Subscriptions, Provider-Konversationen und die Operator-Sitzung bleiben privat. Um einen Vorschlag an einen anderen Administrator zu übergeben, wählen Sie im Raum **Submit for administrator review** und kopieren Sie den Prüf-Link. Dieser öffnet den geteilten Graphen im Projekt-Workspace. Der Administrator kann dessen Parameter und Beispielauswirkungen vor der Aktivierung prüfen. [Einen Speicherplatz-Flow erstellen](./flows.md)

### Lokale Connector-CLI, Modellrichtlinie und benutzerdefinierte Adapter {#studio-cli-and-model-policy}

Prüfen Sie installierte Provider-CLIs und verbinden Sie einen lokalen Subscription-Adapter vom Controller-Host aus:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Nebenläufigkeits- und Nutzlastgrenzen:** `--jobs` akzeptiert `1–8` gleichzeitige Turns (Standard: `1` aktiv, `16` in der Warteschlange). Einzelne Nachrichten und angehängte Textausschnitte sind auf `32 KiB` begrenzt. Unterbrochene Turns bieten explizite Steuerelemente: **Stop turn**, **Retry same request** und **Withdraw request**.
- **Verantwortlichkeiten und Modellauswahlrichtlinie:** Jede Studio-Aufgabe deklariert eine Verantwortlichkeit – `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer` (`reasoning`/`code`) oder `operator` (`general`/`reasoning`). Diese bestimmen das erwartete Ergebnis (`analysis`, `patch`, `review`, `runbook`) und ersetzen niemals Omnitron RBAC. Die aus `@omnitron-dev/omnitron/dto/services` exportierten, gemeinsam genutzten Browser-sicheren Hilfsfunktionen (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`) erfordern für die automatische Auswahl eine explizite Obergrenze für `maxPrice` oder `maxCostTier`, lösen Gleichstände anhand der Modell-ID in Code-Point-Reihenfolge auf, bewahren fehlende Token- oder Kostenzähler als `null` (niemals `0`) und verweigern ein stillschweigendes Fallback bei Wiederholungsversuchen.
- **Benutzerdefinierte Provider-Adapter:** Ein lokaler Administratorprozess verbindet sich über `UnixSocketTransport`, kündigt bis zu `32` Kataloge pro Konto unter einer Provider-ID mit Namespace (wie `example.org/research`) an und führt die Schleife `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` auf `OmnitronStudio` aus, wobei auf den Turn begrenzte Tools über `openStudioMcp` → `OmnitronStudio.teamTool` bereitgestellt werden.

## Agent Studio ausprobieren {#try-agent-studio}

1. Öffnen Sie **Workspace → Agent Studio** als Operator oder Administrator. Wählen Sie Codex oder Antigravity. Kopieren Sie unter **Connection details** den Verbindungsbefehl und führen Sie ihn auf dem Daemon-Host als der Betriebssystem-Benutzer aus, dem die Subscription gehört. Lassen Sie diesen Prozess weiterlaufen.
2. Wählen Sie **Plan a project** im System-Workspace. Beschreiben Sie die Aufgabe und ein Ergebnis, das Sie beobachten könnten. Zum Beispiel: „Das Ergebnis einer lokalen Prüfung aufzeichnen, damit ich es morgen einsehen kann.“ Der Analyst fragt nach fehlenden Details, etwa ob die Prüfung bei Bedarf läuft oder einen dauerhaft aktiven Dienst benötigt.
3. Öffnen Sie **Review project starter**, sobald die Empfehlung bereitsteht. Das Formular zeigt das Workspace-Ziel, die genauen Abhängigkeiten, Befehle, Auswirkungen und Quelldateien. Sie können jede Auswahl ändern. Der Server leitet eine neue Prüfung ab, wenn sich der Plan ändert.
4. Ein Administrator kann **Create project** auswählen, um die geprüften Dateien zu schreiben und zu registrieren. Die generierte README enthält die Befehle für die Installation und den ersten Start. Dasselbe Formular ist direkt in **Projects** verfügbar.

Wählen Sie für ein bestehendes registriertes Projekt dessen Workspace aus und öffnen Sie dort eine Konversation. Der Connector ermittelt Modelle über die installierte Provider-CLI. Wählen Sie ein Modell explizit aus oder geben Sie eine qualifizierte Richtlinie für das automatische Routing nach Aufgabe und Budget an. Jeder abgeschlossene Turn erfasst die vom Provider gemeldeten Token-Zahlen. Ein privates temporäres Arbeitsverzeichnis trennt die Konversation von den Projektdateien. **Attach text** fügt ausgewählten Text zum bearbeitbaren Prompt hinzu. Der Provider erhält den übermittelten Text über das Konto des Abonnenten.

[Auswahl zwischen Xec, Kysera und einem Service](./projects.md#choose-a-project) erklärt genau, was jeder Starter ausführt.

## Einen Flow zur Prüfung an einen anderen Controller senden {#peer-flow-review}

Omnitron 0.4.15 enthält diesen Workflow. Beide Controller müssen **Flows** hosten, und der sendende Controller muss den Empfänger registriert und dessen SSH-Host-Schlüssel genehmigt haben.

Die Übertragung akzeptiert gespeicherte Graphen bis zu 64 KiB mit **Manual input**- und **Local notification**-Knoten. Sie teilt den Flow-Namen, die Knoten, den Benachrichtigungstext und die Verbindungen. Studio-Nachrichten, Memory und Provider-Zugangsdaten verbleiben auf dem Ursprungs-Controller. Verwenden Sie bei einem privaten Studio-Vorschlag zuerst **Submit for administrator review**, damit ein lokaler Administrator die gespeicherte Revision öffnen kann.

1. **Sendender Administrator.** Öffnen Sie den gespeicherten Flow in seinem Projekt und wählen Sie **Share with a controller**. Wählen Sie den empfangenden Node aus, prüfen Sie den Graphen und wählen Sie anschließend **Prepare public offer**. Übergeben Sie das öffentliche Angebot über Ihren etablierten Kanal an den empfangenden Administrator.
2. **Empfangender Administrator.** Öffnen Sie **Flows** im Projekt mit demselben Namen und wählen Sie denselben Stack aus, falls die Quelle einen verwendet. Wählen Sie **Receive a flow**, fügen Sie das Angebot ein und überprüfen Sie die Transfer-ID, die Quellregistrierung und den Graph-Digest mit dem Sender. Wählen Sie **Issue invitation** und geben Sie die öffentliche Einladung zurück. Sie ist zehn Minuten lang gültig und kann bis zum Eintreffen des Entwurfs mit **Revoke invitation** zurückgezogen werden.
3. **Sendender Administrator.** Fügen Sie die Einladung ein, überprüfen Sie die empfangende Registrierung und wählen Sie **Send reviewed graph**. Der Sender verifiziert die ausstellende Installation über die authentifizierte Netron-Verbindung, bevor der verschlüsselte Graph gesendet wird. Jede Seite prüft ihre eigene Projektregistrierung.
4. **Empfangender Administrator.** Verwenden Sie das ursprüngliche Angebot mit **Check incoming transfer** und anschließend **Open received draft**. Das Ziel speichert einen inaktiven Entwurf zusammen mit seinem Empfangsbeleg. Zeigen Sie eine Vorschau des Graphen an und genehmigen Sie die Aktivierung separat in einer lokalen Sitzung. Jeder Controller kann nun seine eigene Kopie unabhängig bearbeiten und betreiben.

Geht die Antwort verloren, öffnen Sie den ursprünglichen gespeicherten Flow erneut, wählen Sie denselben Node aus, fügen Sie die ursprüngliche Einladung ein und wählen Sie **Check receipt**. Nach der Annahme gibt eine Übertragung über Neustarts, Ablauf der Einladung und spätere Bearbeitungen hinweg ihre erste Ziel-Entwurfs-ID und -Revision zurück. Wenn die Zustellung noch unbestätigt ist, bewahren Sie die ursprüngliche Einladung für die nächste Prüfung auf. Eine widerrufene oder abgelaufene ungenutzte Einladung erfordert ein neues Angebot.

## Workflows und ihre aktuellen Grenzen {#the-everyday-experience}

| Workflow | Verfügbar in 0.4.15 | Was noch implementiert werden muss |
| --- | --- | --- |
| Ein Projekt starten | Anforderungen besprechen, Dateien und Abhängigkeiten des Starters prüfen und die Erstellung in Projects genehmigen | Agenten-Bearbeitungen in einem isolierten Checkout mit unabhängiger Abnahme |
| Ein bestehendes Projekt ändern | Den zugehörigen Studio-Raum öffnen, ausgewählten Text anhängen, einen Reviewer zuweisen und das Ergebnis aufzeichnen | Anwenden eines vom Agenten vorgeschlagenen Patches auf den Working Tree |
| Einen Vorgang automatisieren | Einen Graphen zeichnen, ein Beispiel in der Vorschau anzeigen, die Revision prüfen und Zustellbelege verfolgen | Bearbeiten und Aktivieren des Graphen eines anderen Controllers über denselben Editor |
| Ein Mesh beobachten | Einen registrierten Node und Mount auswählen, freien Speicherplatz beobachten und Lücken nach einer Wiederverbindung prüfen | Erneutes Abspielen von Samples, die vom überwachenden Controller nie empfangen wurden |
| Von einem Smartphone aus arbeiten | Die responsive Console verwenden, um Aufgaben zu verfolgen und Vorschläge zu prüfen | Native mobile Clients und autorisierte Geräteoperationen |

## Grundlagen und verbleibende Arbeiten {#implementation-baseline}

Überprüft anhand von [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
und [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
am 16. November 2026. Die Tabelle beschreibt diese historische Implementierung. Die obigen Walkthroughs beschreiben die anschließend veröffentlichten Team-Räume, turn-bezogenes MCP und die persistente Flow-Inbox.

| Bestehende Implementierung | Wiederverwendung | Lücke vor der Auslieferung dieses Designs |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) und Xec Pipeline | Graph-Validierung, Ausführung, Abbruch, Revisionsprüfungen und Run-Datensätze | Nur manuelle Trigger; ein Neustart markiert unvollendete Arbeiten als unterbrochen; keine dauerhafte Engine für beliebige Workflows |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Datenweitergabe, Abhängigkeitsreihenfolge und eigene Befehls-Scopes | Task-Zustand wird im Speicher gehalten; JavaScript-Callbacks sind nicht automatisch wiederholbar |
| Omnitron-Release- und Backup-Operationen | Scoped Plans, Artefakt-Identitäten, ausgewählte Operationsjournale und Abgleich (Reconciliation) | Kein universeller Exactly-once-Vertrag für beliebige externe Effekte |
| Netron, Titan und Access | Kommunikations-, Lifecycle-, Principal- und Policy-Primitive | Run-bezogene Agent-Delegierung und Durchsetzung an jeder Tool-Grenze |
| [MCP-Bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Bestehende lokale Operator-Tools | Protokoll-Lifecycle, Validierung, Abbruch und begrenzte Nebenläufigkeit müssen vor dem Einsatz als eingeschränkter Agent-Broker qualifiziert werden |
| Prism und Lumen | Gemeinsames UI, interaktive Dokumentation, lokale Suche und statische Veröffentlichung | Native mobile Renderer und visuelles Authoring für zusätzliche Workflow-Operationen |

Die MCP-Bridge in dieser Revision kündigt ein festes älteres Protokoll sowie eine ältere Version an, sendet die Initialisierungsbenachrichtigung selbst und ignoriert Abbruchbenachrichtigungen.
Bestehender lokaler Operator-Zugriff darf nicht als Sandbox-Agent-Identität dargestellt werden. Das [Agent-Sicherheitsdesign](./agents.md) bleibt die maßgebliche Instanz für Delegierung und Isolation; dieses Dokument ergänzt Erstellungs-, Föderations- und Workflow-Semantik, ohne ein zweites Berechtigungssystem zu definieren.

## Koordinations- und Automatisierungsreferenzen {#reference-systems}

| Referenz | Nützlicher Design-Input | Omnitron-Entscheidung |
| --- | --- | --- |
| [T3-Code-Architektur](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Servereigene Workspaces, gemeinsamer Client-Zustand, transaktionale Intents und Effekt-Behandlung | Diese Grenzen beibehalten; Netron/Titan und das bestehende Operationsmodell verwenden |
| [T3-Connection-Runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Ein Verbindungs-Lifecycle pro Umgebung; Transportzustand von Datenaktualität trennen | Gemeinsame Synchronisation im Netron-Client-Layer verorten, nicht in einzelnen Views |
| [Impeccable](https://impeccable.style/docs/) | Produktkontext, Design-System-Kontext, fokussierte Kritik und deterministische Design-Prüfungen | Integrierte versionierte Qualitätsleitlinien plus unabhängige Prüfungen; subjektive Kritik bleibt als Einschätzung gekennzeichnet |
| [Claude-Code-Teams](https://code.claude.com/docs/en/agent-teams) | Ein Lead, benannte Teammitglieder, eine Aufgabenliste und adressierte Nachrichten | Jedes Raummitglied kann einen anderen lokalen Adapter und eine eigene Provider-Konversation verwenden |
| [OpenAI-Agent-Orchestrierung](https://openai.github.io/openai-agents-python/multi_agent/) | Ein Manager kann die Verantwortung behalten, während Spezialisten arbeiten | Die Ergebnisse einer Aufgabengruppe in einem Follow-up für denselben Lead sammeln |
| [AutoGen-Selector-Teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) und [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rollenauswahl und explizite Beendigung | Teilnahme an verifizierte Kataloge binden und Kind-Arbeit pro Operator-Anfrage begrenzen |
| [Node-RED-Konzepte](https://nodered.org/docs/user-guide/concepts) | Nachrichtenbasierte Flows, wiederverwendbare Subflows und verständliche Komposition | Typisierte Ports und explizite Persistenz-, Backpressure- und Effekt-Richtlinien |
| [n8n-Queue-Modus](https://docs.n8n.io/hosting/scaling/queue-mode/) | Ingress, eingereihte Arbeit und Worker trennen | Begrenzte Projekt-Queues und explizite Zulassung (Admission); Ausführung verbleibt in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Explizite Agent-Schritte, Flow-Zustand und menschliche Entscheidungen | Agent-Schritte verwenden denselben Task-Vertrag und Verifier wie andere Einstiegspunkte |
| [Temporal-Ausführung](https://docs.temporal.io/workflow-execution) und [Restate-Aktionen](https://docs.restate.dev/foundations/actions) | Dauerhafte Zustandsübergänge und aufgezeichnete externe Ergebnisse | Explizite Dauerhaftigkeitssemantik übernehmen, ohne stillschweigend einen weiteren Ausführungsdienst hinzuzufügen |

T3 Code verfügt über echte [mobile Expo/React-Native-Clients](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
und eine [Electron-Desktop-Shell](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Dessen [Produkt-Analytics](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
und die [Dateisystemgrenze des Server-Kontos](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
sind nicht die hier vorgeschlagenen Standardwerte. Der Agent-Workspace von Omnitron muss vom Controller-Konto und anderen Projekten isoliert sein. Für dieses Design ist kein Analytics-Dienst eines Drittanbieters erforderlich.

Hierbei handelt es sich um Referenzstudien, nicht um Abhängigkeiten, die zum Kopieren ausgewählt wurden. T3 Code steht unter der [MIT-Lizenz](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
Für wiederverwendetes Material gelten die [Apache-2.0-Lizenz](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
und die Hinweise von Impeccable. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
und [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) weisen Lizenzgrenzen auf, die je nach Komponente variieren. Jede Wiederverwendung von Code erfordert eine dateispezifische Lizenzprüfung und die Beibehaltung der entsprechenden Hinweise.

## Ein Ausführungspfad {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Schicht | Einzelne Zuständigkeit |
| --- | --- |
| Netron | Typisierter Transport, authentifizierte Anfragen, Subscriptions und Backpressure; externe Protokolle werden am Edge angepasst |
| Titan und Access | Service-Lifecycle, Principal-Propagierung und gemeinsame Policy-Auswertung |
| Xec Core/Ops | Ausführungs-Scopes, Abbruch, Targets, Graph-Validierung und wiederverwendbare Workflow-Ausführungsprimitive |
| Omnitron | Projekte, Platzierung, Task-Zulassung, dauerhafte Orchestrierung, Operationsbelege und domänenspezifischer Abgleich |
| Prism | Konsistente Workbench-Steuerelemente, Graph-Bearbeitung, Review-Oberflächen, Barrierefreiheit und gemeinsame Design-Tokens |
| Lumen | Versionierte Dokumentation für Menschen und Agents, Beispiele und technische Leitlinien |
| Kysera/Titan Database | Transaktionale Repositories und Schema-Evolution; keine zweite Ad-hoc-Persistenzschicht |

Belassen Sie deterministische Graph-Operationen und portable Task-Semantik in Xec.
Omnitron stellt dieser Engine Persistenz-, Principal- und Ressourcen-Adapter zur Verfügung.
Implementieren Sie keinen eigenen Retry-Scheduler für das Canvas, einen weiteren für Agents und einen dritten für die CLI. Interpretieren Sie ein beliebiges Xec-Skript nicht als sicher wiederholbaren Workflow: Es ist eine explizite Aktivität mit deklarierten Effekten.

## Task, Run, Attempt und Effekt {#task-run-attempt-and-effect}

Ein **Task** besitzt das gewünschte Ergebnis und den Akzeptanzvertrag. Ein **Run** fixiert einen Plan, einen Source-Snapshot, eine Policy und ein Budget. Ein **Attempt** ist eine einzelne Ausführung eines Schritts. Ein **Effekt** identifiziert eine beabsichtigte externe Änderung über Retries hinweg.
Eine Provider-Konversation ist an einen Run angehängt; sie stellt nicht den maßgeblichen Run-Zustand dar.

Persistieren Sie Befehls-Deduplizierung, Prüfungen erwarteter Revisionen, Zustandsübergang und Outbox-Intent in einer einzigen Transaktion. Ein Worker beansprucht ein Outbox-Element unter einem Lease und einer Fencing-Generation. Ein doppelter Befehl mit demselben Akteur-Scope und Payload-Digest gibt seinen ursprünglichen Beleg zurück; dieselbe ID mit einer anderen Payload wird abgelehnt. Führen Sie innerhalb dieser Transaktion niemals externe I/O aus.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

Ein angeforderter Abbruch ist kein abgeschlossener Abbruch. Eine Kompensation ist eine neue, autorisierte Operation mit eigenem Ergebnis; sie löscht nicht die ursprüngliche Historie. Das Wiederherstellen von Quellcode macht keine E-Mail, keine Zahlung und keine Datenbankmigration rückgängig. Die Wiederherstellung muss den Beleg des Empfängers prüfen, bevor ein unbestätigter Effekt erneut versucht wird. Halten Sie ohne Unterstützung für Idempotenz oder Abgleich für eine Entscheidung an, anstatt eine Exactly-once-Ausführung zu versprechen.

## Dauerhafte Datensätze und Protokollgrenzen {#durable-records}

Bei den folgenden Einträgen handelt es sich um vorgeschlagene semantische Datensätze, noch nicht um exportierte SDK-Typen. Definieren Sie Runtime-Schemas einmalig und leiten Sie TypeScript-DTOs, CLI-Formulare, Console-Formulare und externe Protokoll-Adapter daraus ab.

| Datensatz | Erforderliche Identität und Bindungen |
| --- | --- |
| Task-Vertrag | Task-ID, verantwortlicher Principal, Anforderungsrevision, Akzeptanzrevision, Workspace und Datenrichtlinie |
| Run-Plan | Run-ID, Task-Revision, Source-/Artefakt-Digests, typisierte Schritte, Targets, Policy-Revision und Budgetreservierung |
| Grant | Aussteller, Subjekt, Zielgruppe (Audience), übergeordnete Delegierung, erlaubte Operationen/Ressourcen, Ablaufzeit und Widerrufsgeneration |
| Entscheidung | Plan-Digest, Akteur, Entscheidung, Ablaufzeit, Einmal-Nonce und erforderliche Funktionstrennung |
| Effekt-Intent | Run-/Schritt-/Attempt-IDs, stabile Effekt-ID, Empfänger, Eingabe-Digest und Replay-Klasse |
| Beleg | Effekt-ID, Empfängeridentität, Autoritätsgeneration, beobachtetes Ergebnis und Nachweisreferenzen |
| Event | Stream-ID, geordnete Sequenz, Schema-Version, Kausations-/Korrelations-IDs und begrenzte Payload-Referenz |
| Nachweis | Kriteriums-ID, Verifier-Identität/-Version, Artefakt-/Umgebungs-Digests, Ergebnis, Vollständigkeit und aufbewahrte Artefakt-Referenzen |

Ein Beleg kann nicht mehr beweisen, als sein Empfänger beobachtet hat. Verwenden Sie eindeutige Ergebnisse für „accepted“, „started“, „succeeded“, „failed“, „cancelled“ und „unconfirmed“. Fassen Sie ein Timeout oder eine verlorene Antwort niemals als „failed-with-no-effect“ zusammen. Serialisierte Ganzzahlen, Zeiteinheiten und fehlende/unbekannte Felder verfügen über explizite Schemas. Bewahren Sie strukturierte Fehler und begrenzte Diagnosedaten auf, ohne Secrets an den Client zu senden.

Das initiale Protokoll benötigt die Operationen Inspect, Validate, Prepare, Admit, Observe, Cancel, Reconcile und Compensate. Schreibgeschützte Methoden starten keine Arbeit. Prepare gibt die exakten Effekte und ungelösten Anforderungen zurück. Admit vergleicht den geprüften Digest atomar mit den aktuellen relevanten Revisionen. Reconcile fragt die bestehende Operation ab; es erstellt nicht heimlich einen weiteren Run.

Persistieren Sie Task-/Run-Zustand, Entscheidungen, Befehlsbelege und ausstehende Effekte über die bestehende Datenbankabstraktion. Ressourcen-Leases und Eindeutigkeitsbeschränkungen schützen die nebenläufige Zulassung. Halten Sie große Logs, Medien und Artefakte aus Hot-State-Zeilen heraus; speichern Sie kontrollierte Referenzen mit Aufbewahrungs- und Zugriffsmetadaten. Die Budgetreservierung erfolgt transaktional über den gesamten Task-Baum hinweg und wird bei bestätigtem Abschluss zurückgegeben, nicht anhand der Schätzung eines Agents. Reservieren Sie Kapazität für Wiederherstellung und Diagnose, damit überlastete Worker ihren eigenen Abbruch nicht blockieren können.

Subscriptions setzen an einer Sequenz pro Stream wieder auf und verfügen über begrenzte Puffer. Wenn die Historie kompaktiert wurde, geben Sie eine explizite Snapshot-Grenze zurück; ein Client darf ein unvollständiges Replay nicht in eine neuere Projektion zusammenführen. Datenbank-Backups, Wiederherstellung und Historien-Kompaktierung müssen aktive Grants, ausstehende Effekte und Befehls-Deduplizierung für ihren angekündigten Aufbewahrungszeitraum bewahren.

## Visuelle Programme und Quellcode sind dasselbe Artefakt {#visual-programs-and-source}

Verwenden Sie eine einzige versionierte, schemavalidierte Zwischendarstellung für die
portable Workflow-Teilmenge. Sie enthält stabile Node-IDs, typisierte Eingabe-/Ausgabe-Ports,
Abhängigkeitskanten, Effektklasse, Zielreferenzen, Timeouts, Retry- und
Kompensationsrichtlinien, Artefaktversionen sowie begrenzte Ressourcenanforderungen.
Canvas-Koordinaten sind reine Darstellungs-Metadaten, keine ausführbare Bedeutung.

Eine generierte TypeScript-Deklaration dieser Teilmenge und der visuelle Editor müssen
ohne Semantikverlust über dieselbe Darstellung im Round-Trip verarbeitbar sein. Beliebiger
TypeScript-Code bleibt eine gepinnte Code-Aktivität mit expliziten Ein- und Ausgaben;
er wird nicht stillschweigend in einen bearbeitbaren Graphen dekompiliert. Nicht unterstützte
Konstrukte werden als solche angezeigt und niemals angenähert.

Initiale Nodes: Input, typisierte Transformation, Branch, begrenztes paralleles Map, Xec-Task,
Netron-Operation, Agent-Task, Verifikation, menschliche Entscheidung, Timer und Output.
Schleifen erfordern ein Iterations- oder Zeitbudget. Die Join-Semantik unterscheidet zwischen
allen, dem ersten erfolgreichen und Quorum-Ergebnissen. Fehler- und Abbruchkanten sind
explizit. Secrets verwenden serverseitig aufgelöste Referenzen, niemals Canvas-Textfelder.

Eine Flow-Revision ist nach ihrer Zulassung unveränderlich. Eine Bearbeitung erstellt eine
neue Revision. Laufende Durchläufe behalten ihre gepinnte Definition. Das Upgrade oder die
Migration eines wartenden Durchlaufs ist eine geprüfte Operation mit Kompatibilitätsprüfungen
für das Zustandsschema. Zukünftige Cron-, Webhook- und Event-Trigger erfordern vor ihrer
Freigabe dauerhafte Cursor, Deduplizierung, Misfire-Richtlinien, Zeitzonen-/Sommerzeitverhalten
und Überlastbehandlung.

Der Editor bietet eine per Tastatur bedienbare Schrittliste, die dem Canvas gleichwertig ist,
typisierte Verbindungsfehler, Undo/Redo, lesbare Diffs und Nachweise pro Schritt.
Große Graphen laden Details bei Bedarf. Auf Mobilgeräten lassen sich Durchläufe zunächst
inspizieren und steuern; ein kleiner Bildschirm wird nicht gezwungen, einen Desktop-Canvas
nachzubilden.

Das [Design der Automation-Runtime](./workflow-runtime.md) spezifiziert Daten- und
Kontrollsemantik, Connector-Verträge, Scheduling, Debugging sowie vergleichende
Abnahmeszenarien für diese gemeinsame Darstellung.

## Agenten-Föderation folgt menschlicher Autorität {#agent-federation}

Jeder Task hat einen verantwortlichen Menschen oder einen explizit verwalteten
Service-Principal. Ein Agent kann einen untergeordneten Task nur innerhalb einer delegierbaren
Berechtigung erstellen. Der untergeordnete Task erhält die Schnittmenge aus aktueller
übergeordneter Autorität, Projektrichtlinie, erlaubten Zielen, Durchlauf-Scope, Ablaufzeitpunkt
und verbleibendem Budget. Eine Delegation kann weder Berechtigungen erweitern noch Budgets
zurücksetzen oder die Abstammungslinie verbergen.

Jede Trust-Domain validiert ihre eigene Zulassung. Signierte Nachrichten binden Absender,
Empfänger, Task-/Run-IDs, Payload-Digest, Nonce und Ablaufzeitpunkt. Die Capability-Ankündigung
eines Remote-Nodes beschreibt Kompatibilität; sie ist keine Zugangsberechtigung.
Registrierte Nodes pinnen ihre Identität und gewährleisten Replay-Schutz. Das Verhalten bei
Widerruf und Netzwerkpartitionierung ist explizit definiert: Neue Mutationen erfordern eine
aktuell gültige Autorität; bereits zugelassene Effekte erfordern eine begrenzte Eindämmung.

Nebenläufigkeit gilt pro Workspace, Stack oder anderer betroffener Ressource. Unabhängige
Projekte schreiten parallel voran. Zwei Agenten können nicht gleichzeitig widersprüchliche
Revisionen desselben Projekts promoten. Sortieren Sie Locks konsistent und verwenden Sie
beim Commit Compare-and-Set; Warteschlangenkonflikte müssen sichtbar sein. Ein hängendes
Projekt darf keinen flottenweiten Release-Lock blockieren.

MCP stellt Tools bereit, [ACP](https://agentclientprotocol.com/get-started/introduction)
bindet Coding-Agenten an und [A2A](https://a2a-protocol.org/latest/specification/)
kann externe Task-Interoperabilität bieten. Sie terminieren an einem richtlinienbewussten
Adapter. Die interne Kommunikation bleibt Netron. Provider-Tokens, Transport-Sessions
und Omnitron-Capabilities sind getrennte Anmeldeinformationen; keine davon wird als
Ersatz für eine andere durchgereicht.

## Datenschutz gehört an jede Kante {#privacy-on-each-edge}

Quellcode, Logs, Screenshots, Modellkontext und generierte Artefakte tragen einen
Eigentümer, eine Klassifizierung und erlaubte Ziele. Dieselbe Richtlinie gilt für
Modellaufrufe, Agenten-Delegation, Artefakt-Uploads, Previews und Support-Exporte.
Abgeleitete Zusammenfassungen behalten die Einschränkungen der Quelle bei, sofern nicht
eine autorisierte Schwärzungs-/Deklassifizierungsoperation eine neue erlaubte Form festlegt.

Lokale Modelle und privat gehostete Inferenz sind erstklassige Ziele. Ein Cloud-Modell
ist eine bewusste Egress-Entscheidung, bei der Provider, Endpunkt und Inhaltsumfang
angezeigt werden. Der Ausfall eines lokalen Modells exportiert dessen Task niemals
stillschweigend an einen Cloud-Provider. Modellausgaben gelten selbst bei lokaler Inferenz
als nicht vertrauenswürdig.

Agent-Worker erhalten einen eingegrenzten Workspace und vermittelte Tools – nicht den
Unix-Socket des Daemons, den Docker-Socket, das Home-Verzeichnis des Hosts oder den
geerbten Credential Store. Uneingeschränkter Shell-Zugriff als Controller-Konto unterläuft
logische Projektberechtigungen. Untersagen Sie Host-Mounts und nicht deklarierten Egress
in der tatsächlichen Worker-Umgebung; testen Sie Symlink-, Kindprozess- und
Netzwerk-Ausbruchspfade. Die Unterstützung für OS- und Container-Isolation muss pro
Plattform gemeldet werden.

## Web, Desktop und Mobilgeräte {#clients-and-devices}

Teilen Sie Protokollschemas, Synchronisation, normalisierten Domänenzustand, Command-IDs
und Fehlersemantik. Geben Sie jeder Umgebung genau einen Connection-Owner mit
begrenzten Wiederholungsversuchen und Replay-/Snapshot-Wiederherstellung. Clients zeigen
Verbindungszustand und Datenaktualität getrennt an. Ein Umgebungswechsel fällt niemals
stillschweigend auf einen anderen Node zurück.

Web und Desktop verwenden Prism/MUI. Ein nativer Mobile-Renderer muss die Tokens und
Interaktionsverträge von Prism teilen und dabei native Plattformsteuerelemente nutzen;
die DOM-Komponenten von MUI sind keine React-Native-Komponenten. Extrahieren Sie
gemeinsames Verhalten, bevor Sie einen separaten Renderer erstellen. Bewerten Sie die
Desktop-Shell anhand gemessener Startzeit-, Speicher-, Update- und Sandbox-Anforderungen,
anstatt sie aus Branding-Gründen auszuwählen.

Serverseitige Durchläufe überdauern das Schließen oder den Ruhezustand des Clients.
Offline-Clients können gekennzeichnete zwischengespeicherte Zustände lesen und Entwürfe
bearbeiten. Destruktive Befehle werden nicht stillschweigend für eine spätere Ausführung
in die Warteschlange gestellt. Eine Freigabe von einem Mobiltelefon validiert am Server
erneut den exakten Plan-Digest, die Zielrevision, die Autorität des Aufrufers und den
Ablaufzeitpunkt.

Benachrichtigungen enthalten eine opake Ereignisreferenz, keinen Quellcode und keine
Secrets. Natives Push über APNs/FCM führt Plattformdienste und eine Offenlegung von
Metadaten ein; machen Sie es optional und beschreiben Sie diese Grenze. Private Deployments
können Vordergrund-Subscriptions oder eine explizit konfigurierte private
Benachrichtigungsroute verwenden.

**Die Verwaltung eines Mobilgeräts** unterscheidet sich von **der Nutzung eines mobilen
Clients**. Registrierung und ein Geräte-Capability-Manifest definieren die erlaubten
Operationen. Respektieren Sie OS-Berechtigungen und Einwilligungen; iOS-, Android-,
Desktop- und Managed-Device-APIs bieten keine identische Steuerung. Nicht unterstützte
Geräteoperationen bleiben nicht verfügbar.

## Geschwindigkeit durch Wiederverwendung von Nachweisen {#speed-through-evidence-reuse}

Qualifikationsnachweise sind nur für exakt das Artefakt, den Abhängigkeitsabschluss,
die Verifier-Version und die relevante Ausführungsumgebung wiederverwendbar, die sie
getestet haben. Speichern Sie diese Identitäten zusammen mit dem Ergebnis und invalidieren
Sie nur den betroffenen Abhängigkeits-Teilgraphen. Ein veränderlicher Arbeitsbaum ist
niemals austauschbar mit einem versiegelten Artefakt. Prüfungen der aktuellen Zielautorität,
des ausgewählten Releases und irreversibler Effekte bleiben bei der Zulassung aktuell.

Einmal bauen; inhaltsadressierte Artefakte übertragen; verifizierte installierte Abschlüsse
wiederverwenden; wiederholte Scans und Abhängigkeitskopien vermeiden. Planen Sie
Backup-Arbeiten anhand der tatsächlichen Datenmutation und des erforderlichen
Wiederherstellungspunkts. Behalten Sie deren Aktualitäts- und Konsistenzrichtlinie bei;
deaktivieren Sie Backups nicht, um ein Latenzziel zu erreichen. Stellen Sie den Kandidaten
vor jeder Dienstunterbrechung bereit.

Vorgeschlagenes Benchmark-Profil: ein lokaler Controller, zehn unabhängige Projekte,
100 wartende Durchläufe, zehn aktive Worker, 10.000 aufbewahrte Operationsdatensätze,
lokale SSD und getrennt gemessene LAN-/WAN-Pfade. Erste Zielwerte, keine aktuellen Zusagen:

| Messung | Abnahmeziel |
| --- | --- |
| Lokal zwischengespeichertes `--help` / `--version` | p95 unter 100 ms; kein Controller- oder Paketbaum-Scan |
| Zulassung einer vorbereiteten lokalen Operation | p95 unter 250 ms, ohne explizit erforderliche menschliche Eingabe |
| UI-Reaktion auf lokale Eingabe | p95 unter 100 ms; Stream-Verarbeitung darf die Interaktion nicht blockieren |
| Wiederverbindung und Herstellung der Aktualität im LAN | p95 unter 2 s bei begrenzten Snapshot-Größen |
| Beeinflussung unabhängiger Projekte | Ein blockierter Durchlauf fügt unverwandten Zulassungen keine globale Serialisierung hinzu |
| Qualifiziertes kleines Release, vom installierten Kandidaten bis zur Node-Abnahme | Ziel 1–5 Minuten, mit separaten Zeitmessungen für Backup, Transfer und Neustart |

Geben Sie Kalt- und Warmmessungen, Payload-Größen, Hardware, Fehlschläge und Timeouts an.
Schließen Sie fehlgeschlagene Durchläufe nicht aus und verlagern Sie keine vorbereitenden
Arbeiten außerhalb des gemessenen Pfads, um eine Verbesserung vorzutäuschen.

## Fehler- und Kompatibilitätsregeln {#failure-and-compatibility}

| Situation | Erforderliches Verhalten |
| --- | --- |
| Worker verschwindet vor dem Claim | Ein anderer berechtigter Worker darf den unveränderten Intent übernehmen |
| Worker verschwindet nach dem Dispatch | Seine Lease abgrenzen (Fencing); die stabile Effekt-ID vor erneutem Dispatch abgleichen |
| Controller kann Zulassung nicht committen | Aus dieser nicht committeten Anfrage darf kein Effekt gestartet werden |
| Datenbank wird während der Arbeit nicht verfügbar | Keine neuen Mutationen zulassen; beobachtete Ergebnisse für den Abgleich aufbewahren, ohne Erfolg vorzutäuschen |
| Ein Node ist partitioniert | Bereits zugelassene Arbeit begrenzen; denselben nicht-idempotenten Effekt nicht ohne Fencing des ursprünglichen Empfängers auf einen anderen Node übertragen |
| Client oder Modell trennt die Verbindung | Serverseitige Arbeit und ihr Budget laufen gemäß Richtlinie weiter; eine erneute Transportverbindung erzeugt keinen neuen Task |
| Zwei Revisionen konkurrieren um einen Workspace | Compare-and-Set für eine Revision; die andere erhält einen Konflikt mit einer erneuten Review-Anforderung |
| Runtime oder Schema ändert sich | Unterstützte Verträge und Migrationen vor der Aktivierung prüfen; kompatible Wiederherstellungsartefakte aufbewahren |
| Orakel ändert sich während eines Durchlaufs | Die gepinnten Durchlaufkriterien beibehalten; eine neue Abnahmerichtlinie erfordert eine explizite neue Bewertung |
| Ein Callback kann nicht sicher fortgesetzt werden | Seinen Effekt als unbestätigt oder unterbrochen markieren und seinen deklarierten Abgleich verwenden; keinen beliebigen Code erneut ausführen |

Fault-Injection-Gates müssen jede Grenze zwischen dauerhaftem Intent, Dispatch,
externem Effekt und Receipt-Commit abdecken. Führen Sie sie gegen den echten Empfänger
und Worker aus, einschließlich verzögerter/umsortierter Antworten und doppelter Nachrichten.
Projektübergreifende Isolations-, Abbruch-, Widerrufs- und Budget-Tests müssen ebenfalls
unter Nebenläufigkeit laufen. Ein reiner Mock-Durchlauf reicht nicht aus.

## Implementierungsreihenfolge und Release-Gates {#implementation-order}

1. **Gemeinsame Operationsgrundlage:** MCP-Lebenszyklus und eingeschränkte Identität
   qualifizieren, Schemas und Receipts zentralisieren, dauerhaften Effektabgleich und
   bereichsbezogenes Scheduling hinzufügen. Fault-Injection-Tests gehen dem Schreibzugriff
   von Agenten voraus.
2. **Projekt-Studio:** Inspektion bestehender Projekte und eine Vorlage für neue Projekte;
   Adapter für lokale/private Modelle; isolierte Bearbeitung, Preview und unabhängige Abnahme.
   Verwenden Sie das [Verifikations-Harness](./agent-harness.md) als Ausführungsvertrag.
3. **Visuelle Automatisierung:** Denselben portablen Xec-Graphen über Prism bereitstellen;
   CLI und Canvas erzeugen identische kanonische Revisionen und Ergebnisse.
4. **Föderation:** Empfängerzulassung, Budgetreservierung, Widerruf und Reconnect-Tests
   über unabhängige Omnitron-Nodes hinweg hinzufügen. Keine uneingeschränkten Remote-Agenten.
5. **Clients:** Zuerst gemeinsamer Web-/Desktop-Zustand, danach native mobile Inspektion,
   Entscheidungen und Benachrichtigungen; Gerätesteuerung wird pro validierter Capability ausgeliefert.

Jede Stufe liefert einen vollständigen vertikalen Pfad mit Diagnose und Wiederherstellung.
Veröffentlichen Sie keine unvollständigen Schaltflächen und verbergen Sie keinen fehlenden
Serververtrag hinter einer reinen Client-Prüfung. Bestehende Anwendungsoperationen bleiben
verfügbar, während diese Fähigkeiten entwickelt werden.

## Ideen, die es zu beweisen gilt, keine Slogans zum Ausliefern {#ideas-to-prove}

- **Prüfung nach Konsequenzen:** Zeigen Sie vor einer vorgeschlagenen Änderung
  betroffene Ressourcen, Datenziele, Ausfallzeiten und irreversible Auswirkungen
  an. Vergleichen Sie dieses Modell nach der Ausführung mit dem tatsächlichen
  Operationsbeleg.
- **Selektive Neuverifizierung:** Pflegen Sie einen Abhängigkeitsgraphen von
  Anforderungen über Artefakte bis zu Nachweisen, sodass eine geänderte
  Invariante genau jene Belege invalidiert, die von ihr abhingen. Testen Sie
  den Invalidator mit absichtlich ausgelassenen Kanten.
- **Portierbare Nachweise mit privaten Inhalten:** Ein anderer Node kann die
  Artefaktidentität und Abnahmeherkunft verifizieren, ohne rohen Quellcode oder
  Logs zu erhalten. Der Zugriff auf den Inhalt des Nachweises erfordert eine
  gesonderte Berechtigung; Signaturen beweisen die Herkunft, nicht den
  Wahrheitsgehalt der Behauptung eines böswilligen Verifizierers.
- **Erworbene Autonomie innerhalb fester Grenzen:** Wiederholte erfolgreiche
  Evaluationen können ein enger gefasstes, vorab genehmigtes Playbook
  empfehlen. Dies verleiht jedoch niemals eigenständig neue Befugnisse, ändert
  das Orakel oder erhöht ein Budget.

Hierbei handelt es sich um vorgeschlagene Kombinationen etablierter Verfahren.
Ihr Wert muss an einer einfacheren Implementierung gemessen werden; Neuartigkeit
und universelle Überlegenheit werden nicht vorausgesetzt.
