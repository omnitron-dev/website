---
id: "de/omnitron/studio"
slug: "/de/docs/omnitron/studio"
title: "Agent Studio und Automatisierung"
description: "Erstellen Sie ein Team mit einem Lead-Modell, verbinden Sie lokale Adapter, teilen Sie Arbeit auf und prüfen Sie Live-Automatisierungsvorschläge im Flow-Editor."
locale: "de"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio und Automatisierung {#agent-studio-and-automation}

:::info{title="Verfügbarkeit"}
Omnitron 0.4.15 umfasst Team-Räume, lokale Abo-Connectoren, den visuellen Flow-Editor sowie Projektstarter, die Sie vor dem Erstellen prüfen können. Controller-übergreifende Agenten-Delegation, native Mobil-Clients und Geräteoperationen sind geplante Ziele. [Versionshinweise](../community/changelog.md)
:::

Der Einstiegspunkt `@omnitron-dev/omnitron/studio/mcp` stellt `openStudioMcp` für einen auf einen Turn begrenzten lokalen Tool-Endpunkt bereit. Der Connector liefert die Aufruffunktion und das Abbruchsignal. Der Raum und der jeweils delegierte Turn bestimmen, welche Anfragen autorisiert sind. [API-Index](../reference/api-index.mdx)

## Mit einem Team arbeiten {#team-room}

Öffnen Sie **Agent Studio → New team** im Projekt-Workspace. Geben Sie dem Raum einen Namen. Wählen Sie ein Lead-Modell mit Unterstützung für Raum-Tools aus und legen Sie fest, welche weiteren Provider teilnehmen dürfen. Definieren Sie die maximale Mitgliederzahl, die Anzahl der Delegationen sowie die Kostenstufe. Sie können das leere Team prüfen, bevor Sie die erste Nachricht senden.

Verbinden Sie einen installierten Adapter mit `omnitron studio connect <project> --account <id> --provider <name>`. Studio zeigt den passenden Befehl für das ausgewählte Konto und den Workspace an. Führen Sie `omnitron studio doctor` auf dem Controller aus, um die Verfügbarkeit zu prüfen. Codex und unterstützte angemeldete Claude Code-Installationen können einen Raum leiten. Antigravity kann eine Aufgabe über seinen strikten Headless-Adapter ausführen. Die integrierte Kimi-Prüfung meldet, ob eine Installation vorhanden ist. Um Kimi in einem Raum auszuführen, ist ein für diese Installation qualifizierter Connector erforderlich.

Um Ihren eigenen Inferenzdienst anzubinden, starten Sie einen Connector auf dem Controller unter der Autorität des jeweiligen Administrators. Der Connector ruft `OmnitronStudio.connectAdapter` auf und bietet seine Modelle für ein Console-Konto und ein Projekt unter einem Namen wie `example.org/research` an. Wählen Sie ihn als Lead aus, sofern er Raum-Tools bereitstellt, oder aktivieren Sie ihn unter **Team limits → Allowed adapters**, bevor Sie ihm Aufgaben zuweisen. Bestehende Teams behalten ihre freigegebenen Provider bei, wenn neue Connectoren hinzukommen.

| Sie möchten | Wo Sie es tun | Was Sie überprüfen können |
| --- | --- | --- |
| Eine Frage an ein einzelnes Mitglied senden | Wählen Sie den Empfänger unter **Chat** aus | Das Journal nennt Absender, Empfänger und Provider-Ergebnis |
| Arbeit zwischen zwei Modellen aufteilen | **Members → Add member**, danach **Tasks**, oder den Lead um Delegation bitten | Unabhängige Zuweisungen, Status und zurückgegebene Ergebnisse |
| Eine vereinbarte Vorgabe festhalten | **Memory → Add note** | Autor und Revision, einschließlich eines Konflikts, falls jemand die Notiz zuvor bearbeitet hat |
| Einen Vorschlag in eine Automatisierung umwandeln | **Flows → Open in flow editor** | Ursprünglicher Workspace, bearbeitbarer Graph, Beispielereignis und vorgeschlagene Zustellungen |

Ein Lead kann verbundene Modellkataloge einsehen und den Controller bitten, einen qualifizierten Spezialisten hinzuzuziehen. Die Modellauswahl berücksichtigt die Provider- und Preisgrenzen des Raums. Der angekündigte Modellname eines Connectors allein gibt keinen Aufschluss über dessen Kosten oder Fähigkeiten. Sobald zugewiesene Worker fertig sind, stehen ihre Ergebnisse dem Lead für eine Synthese in seiner ursprünglichen Provider-Konversation zur Verfügung.

Teammitglieder können explizit geteilte Turns und Notizen lesen. Lokale Abonnements, Provider-Konversationen und die Operator-Sitzung bleiben privat. Um einen Vorschlag an einen anderen Administrator zu übergeben, wählen Sie im Raum **Submit for administrator review** und kopieren Sie den Review-Link. Dieser öffnet den geteilten Graphen im Projekt-Workspace. Der Administrator kann dessen Parameter und Beispielauswirkungen vor der Aktivierung prüfen. [Einen Speicherplatz-Flow erstellen](./flows.md)

### Lokale Connector-CLI, Modellrichtlinie und eigene Adapter {#studio-cli-and-model-policy}

Prüfen Sie installierte Provider-CLIs und verbinden Sie einen lokalen Abo-Adapter vom
Controller-Host aus:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Nebenläufigkeit und Payload-Grenzen:** `--jobs` akzeptiert `1–8` gleichzeitige Turns
  (Standard: `1` aktiv, `16` in der Warteschlange). Einzelne Nachrichten und angehängte Text-Snippets
  sind auf `32 KiB` begrenzt. Unterbrochene Turns bieten explizite Steuerelemente:
  **Stop turn**, **Retry same request** und **Withdraw request**.
- **Zuständigkeiten und Modellauswahl-Richtlinie:** Jede Studio-Zuweisung
  deklariert genau eine Zuständigkeit — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) oder `operator` (`general`/`reasoning`).
  Diese legen das erwartete Ergebnis (`analysis`, `patch`, `review`,
  `runbook`) fest und ersetzen niemals das Omnitron-RBAC. Die gemeinsamen Browser-sicheren Hilfsfunktionen
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  erfordern für die automatische Auswahl eine explizite Obergrenze via `maxPrice` oder `maxCostTier`, lösen Gleichstände anhand der Modell-ID in Code-Point-Reihenfolge auf, erhalten fehlende Token- oder Kostenzähler als `null` (niemals `0`) und verweigern beim erneuten Versuch ein stilles Fallback.
- **Eigene Provider-Adapter:** Ein lokaler Administratorprozess verbindet sich über
  `UnixSocketTransport`, bietet bis zu `32` Kataloge pro Konto unter einer
  Provider-ID mit Namespace (etwa `example.org/research`) an und durchläuft die Schleife
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` auf `OmnitronStudio`, wobei Turn-gebundene Tools über
  `openStudioMcp` → `OmnitronStudio.teamTool` bereitgestellt werden.

## Agent Studio ausprobieren {#try-agent-studio}

1. Öffnen Sie **Workspace → Agent Studio** als Operator oder Administrator. Wählen Sie Codex oder Antigravity aus. Kopieren Sie unter **Connection details** den Verbindungsbefehl und führen Sie ihn auf dem Daemon-Host als der Betriebssystem-Benutzer aus, dem das Abonnement gehört. Lassen Sie diesen Prozess laufen.
2. Wählen Sie **Plan a project** im System-Workspace. Beschreiben Sie die Aufgabe und ein beobachtbares Ergebnis. Zum Beispiel: „Das Ergebnis einer lokalen Prüfung aufzeichnen, damit ich es morgen einsehen kann.“ Der Analyst fragt nach fehlenden Details, etwa ob die Prüfung bei Bedarf läuft oder einen dauerhaften Dienst benötigt.
3. Öffnen Sie **Review project starter**, sobald die Empfehlung vorliegt. Das Formular zeigt das Workspace-Ziel, die genauen Abhängigkeiten, Befehle, Auswirkungen und Quelldateien an. Sie können jede Auswahl ändern. Bei Änderungen am Plan leitet der Server eine neue Prüfung ab.
4. Ein Administrator kann **Create project** wählen, um die geprüften Dateien zu schreiben und zu registrieren. Die generierte README enthält die Befehle für Installation und ersten Start. Dasselbe Formular ist direkt unter **Projects** verfügbar.

Wählen Sie für ein bereits registriertes Projekt dessen Workspace aus und öffnen Sie dort eine Konversation. Der Connector ermittelt die Modelle aus der installierten Provider-CLI. Wählen Sie ein Modell explizit aus oder hinterlegen Sie eine qualifizierte Richtlinie für automatisches Routing nach Aufgabe und Budget. Jeder abgeschlossene Turn erfasst die vom Provider gemeldeten Token-Zahlen. Ein privates temporäres Arbeitsverzeichnis trennt die Konversation von den Projektdateien. **Attach text** fügt ausgewählten Text zum bearbeitbaren Prompt hinzu. Der Provider erhält den übermittelten Text über das Konto des Abonnenten.

[Auswahl zwischen Xec, Kysera und einem Dienst](./projects.md#choose-a-project) erklärt im Detail, was jeder Starter ausführt.

## Einen Flow zur Prüfung an einen anderen Controller senden {#peer-flow-review}

Omnitron 0.4.15 enthält diesen Workflow. Beide Controller müssen **Flows** hosten, und der sendende Controller muss den Empfänger registriert sowie dessen SSH-Host-Key freigegeben haben.

Die Übertragung akzeptiert gespeicherte Graphen bis zu 64 KiB, die **Manual input**- und **Local notification**-Knoten enthalten. Übertragen werden der Flow-Name, die Knoten, der Benachrichtigungstext und die Verbindungen. Studio-Nachrichten, Memory und Provider-Zugangsdaten verbleiben auf dem ursprünglichen Controller. Verwenden Sie bei einem privaten Studio-Vorschlag zuerst **Submit for administrator review**, damit ein lokaler Administrator die gespeicherte Revision öffnen kann.

1. **Sendender Administrator.** Öffnen Sie den gespeicherten Flow in seinem Projekt und wählen Sie **Share with a controller**. Wählen Sie den empfangenden Knoten aus, prüfen Sie den Graphen und klicken Sie auf **Prepare public offer**. Übermitteln Sie das öffentliche Angebot über Ihren etablierten Kanal an den empfangenden Administrator.
2. **Empfangender Administrator.** Öffnen Sie **Flows** im gleichnamigen Projekt und wählen Sie denselben Stack aus, falls die Quelle einen verwendet. Wählen Sie **Receive a flow**, fügen Sie das Angebot ein und gleichen Sie die Transfer-ID, die Quellregistrierung und den Graph-Digest mit dem Absender ab. Wählen Sie **Issue invitation** und geben Sie die öffentliche Einladung zurück. Sie ist zehn Minuten lang gültig und kann bis zum Eintreffen des Entwurfs über **Revoke invitation** zurückgezogen werden.
3. **Sendender Administrator.** Fügen Sie die Einladung ein, prüfen Sie die empfangende Registrierung und wählen Sie **Send reviewed graph**. Der Absender verifiziert die ausstellende Installation über die authentifizierte Netron-Verbindung, bevor der verschlüsselte Graph gesendet wird. Jede Seite prüft ihre eigene Projektregistrierung.
4. **Empfangender Administrator.** Verwenden Sie das ursprüngliche Angebot zusammen mit **Check incoming transfer** und anschließend **Open received draft**. Das Ziel speichert einen inaktiven Entwurf gemeinsam mit dessen Empfangsbeleg. Zeigen Sie den Graphen in der Vorschau an und genehmigen Sie die Aktivierung separat in einer lokalen Sitzung. Jeder Controller kann seine eigene Kopie nun unabhängig bearbeiten und betreiben.

Falls die Antwort verloren geht, öffnen Sie den ursprünglich gespeicherten Flow erneut, wählen Sie denselben Knoten aus, fügen Sie die ursprüngliche Einladung ein und klicken Sie auf **Check receipt**. Nach der Annahme liefert eine Übertragung auch über Neustarts, den Ablauf der Einladung und spätere Bearbeitungen hinweg ihre erste Ziel-Entwurfs-ID und -Revision zurück. Ist die Zustellung noch unbestätigt, bewahren Sie die ursprüngliche Einladung für die nächste Prüfung auf. Eine widerrufene oder ungenutzt abgelaufene Einladung erfordert ein neues Angebot.

## Workflows und ihre aktuellen Grenzen {#the-everyday-experience}

| Workflow | In 0.4.15 verfügbar | Was noch implementiert werden muss |
| --- | --- | --- |
| Ein Projekt starten | Anforderungen besprechen, Dateien und Abhängigkeiten des Starters prüfen und die Erstellung unter Projects genehmigen | Agenten-Bearbeitungen in einem isolierten Checkout mit unabhängiger Abnahme |
| Ein bestehendes Projekt ändern | Den zugehörigen Studio-Raum öffnen, ausgewählten Text anhängen, einen Reviewer zuweisen und das Ergebnis festhalten | Anwenden eines vom Agenten vorgeschlagenen Patches auf den Arbeitsbaum |
| Einen Betriebsvorgang automatisieren | Einen Graphen zeichnen, ein Beispiel in der Vorschau prüfen, die Revision kontrollieren und Zustellungsbelege verfolgen | Bearbeiten und Aktivieren des Graphen eines anderen Controllers aus demselben Editor heraus |
| Ein Mesh beobachten | Einen registrierten Knoten und Mount auswählen, freien Speicherplatz beobachten und Lücken nach einer Wiederverbindung prüfen | Erneutes Abspielen von Messwerten, die den Monitoring-Controller nie erreicht haben |
| Vom Smartphone aus arbeiten | Die responsive Console nutzen, um Aufgaben zu verfolgen und Vorschläge zu prüfen | Native Mobil-Clients und zustimmungsbasierte Geräteoperationen |

## Grundlagen und verbleibende Arbeiten {#implementation-baseline}

Geprüft gegen [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
und [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
am 16. November 2026. Die Tabelle beschreibt diese historische Implementierung. Die obigen Walkthroughs beschreiben die anschließend veröffentlichten Teamräume, das Turn-scoped-MCP und die persistente Flow-Inbox.

| Bestehende Implementierung | Wiederverwendung | Lücke vor Auslieferung dieses Designs |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) und Xec Pipeline | Graph-Validierung, Ausführung, Abbruch, Revisionsprüfungen und Run-Datensätze | Nur manuelle Trigger; ein Neustart markiert unvollendete Arbeiten als unterbrochen; keine dauerhafte, universelle Workflow-Engine |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Datenweitergabe, Abhängigkeitsreihenfolge und eigene Command-Scopes | Der Task-Zustand wird im Arbeitsspeicher gehalten; JavaScript-Callbacks sind nicht automatisch wiederholbar (replayable) |
| Omnitron-Release- und -Backup-Operationen | Scoped Plans, Artefakt-Identitäten, ausgewählte Operationsjournale und Reconciliation | Kein universeller Exactly-Once-Vertrag für beliebige externe Effekte |
| Netron, Titan und Access | Kommunikations-, Lifecycle-, Principal- und Policy-Primitive | Run-scoped Agenten-Delegation und Durchsetzung an jeder Tool-Grenze |
| [MCP-Bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Bestehende lokale Operator-Tools | Protokoll-Lifecycle, Validierung, Abbruch und begrenzte Nebenläufigkeit müssen vor dem Einsatz als eingeschränkter Agenten-Broker qualifiziert werden |
| Prism und Lumen | Gemeinsames UI, interaktive Dokumentation, lokale Suche und statische Veröffentlichung | Native Mobile-Renderer und visuelles Authoring für zusätzliche Workflow-Operationen |

Die MCP-Bridge in dieser Revision bewirbt ein festes älteres Protokoll und eine ältere Version, sendet die Initialisierungsbenachrichtigung selbst und ignoriert Abbruchbenachrichtigungen. Bestehender lokaler Operator-Zugriff darf nicht als Sandbox-Agentenidentität dargestellt werden. Das [Agenten-Sicherheitsdesign](./agents.md) bleibt maßgeblich für Delegation und Isolation; dieses Dokument ergänzt Erstellungs-, Föderations- und Workflow-Semantik, ohne ein zweites Berechtigungssystem zu definieren.

## Koordinations- und Automatisierungsreferenzen {#reference-systems}

| Referenz | Nützlicher Design-Impuls | Omnitron-Entscheidung |
| --- | --- | --- |
| [T3-Code-Architektur](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Server-verwaltete Workspaces, gemeinsamer Client-Zustand, transaktionaler Intent und Effekt-Handling | Diese Grenzen beibehalten; Netron/Titan und das bestehende Operationsmodell verwenden |
| [T3-Connection-Runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Ein Verbindungs-Lifecycle pro Umgebung; Transport-Zustand von Datenaktualität trennen | Gemeinsame Synchronisation in der Netron-Client-Schicht platzieren, nicht in einzelnen Views |
| [Impeccable](https://impeccable.style/docs/) | Produktkontext, Design-System-Kontext, fokussierte Kritik und deterministische Design-Prüfungen | Integrierte versionierte Qualitätsrichtlinien sowie unabhängige Prüfungen; subjektive Kritik bleibt als Einschätzung gekennzeichnet |
| [Claude-Code-Teams](https://code.claude.com/docs/en/agent-teams) | Ein Lead, benannte Teammates, eine Aufgabenliste und adressierte Nachrichten | Jedes Raummitglied kann einen eigenen lokalen Adapter und eine eigene Provider-Konversation verwenden |
| [OpenAI-Agenten-Orchestrierung](https://openai.github.io/openai-agents-python/multi_agent/) | Ein Manager kann die Verantwortung behalten, während Spezialisten arbeiten | Die Ergebnisse einer Aufgabengruppe in einem einzigen Follow-up für denselben Lead zusammenführen |
| [AutoGen-Selector-Teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) und [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rollenauswahl und explizite Terminierung | Teilnahme an verifizierte Kataloge binden und untergeordnete Arbeit pro Operator-Anfrage begrenzen |
| [Node-RED-Konzepte](https://nodered.org/docs/user-guide/concepts) | Nachrichtengetriebene Flows, wiederverwendbare Subflows und nachvollziehbare Komposition | Typisierte Ports sowie explizite Persistenz-, Backpressure- und Effekt-Policies |
| [n8n-Queue-Modus](https://docs.n8n.io/hosting/scaling/queue-mode/) | Trennung von Ingress, eingereihter Arbeit und Workern | Begrenzte Projekt-Queues und explizite Admission; die Ausführung verbleibt in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Explizite Agenten-Schritte, Flow-Zustand und menschliche Entscheidungen | Agenten-Schritte verwenden denselben Task-Vertrag und Verifier wie andere Einstiegspunkte |
| [Temporal-Ausführung](https://docs.temporal.io/workflow-execution) und [Restate-Actions](https://docs.restate.dev/foundations/actions) | Dauerhafte Zustandsübergänge und protokollierte externe Ergebnisse | Explizite Dauerhaftigkeitssemantik übernehmen, ohne stillschweigend einen weiteren Ausführungsdienst hinzuzufügen |

T3 Code verfügt über echte [Expo/React-Native-Mobile-Clients](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json) und eine [Electron-Desktop-Shell](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json). Die dortige [Produktanalytik](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md) und die [Dateisystemgrenze des Server-Kontos](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md) entsprechen nicht den hier vorgeschlagenen Standardeinstellungen. Der Agenten-Workspace von Omnitron muss vom Controller-Konto und anderen Projekten isoliert sein. Dieses Design erfordert keinen Analysedienst eines Drittanbieters.

Dies sind Referenzstudien, keine zum Kopieren ausgewählten Abhängigkeiten. T3 Code ist [MIT-lizenziert](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE). Für wiederverwendetes Material gelten die [Apache-2.0-Lizenz](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) und Hinweise von Impeccable. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md) und [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) weisen je nach Komponente unterschiedliche Lizenzgrenzen auf. Jede Code-Wiederverwendung erfordert eine dateispezifische Lizenzprüfung und die Beibehaltung der Hinweise.

## Ein gemeinsamer Ausführungspfad {#one-execution-path}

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

| Schicht | Einzelverantwortung |
| --- | --- |
| Netron | Typisierter Transport, authentifizierte Anfragen, Subscriptions und Backpressure; externe Protokolle werden am Rand (Edge) adaptiert |
| Titan und Access | Service-Lifecycle, Principal-Weitergabe und gemeinsame Policy-Auswertung |
| Xec Core/Ops | Ausführungs-Scopes, Abbruch, Targets, Graph-Validierung und wiederverwendbare Primitive für die Workflow-Ausführung |
| Omnitron | Projekte, Placement, Task-Admission, dauerhafte Orchestrierung, Operations-Quittungen (Receipts) und domänenspezifische Reconciliation |
| Prism | Konsistente Workbench-Steuerelemente, Graph-Bearbeitung, Review-Oberflächen, Barrierefreiheit und gemeinsame Design-Tokens |
| Lumen | Versionierte Dokumentation für Menschen und Agenten, Beispiele und technische Leitlinien |
| Kysera/Titan Database | Transaktionale Repositories und Schema-Evolution; keine Ad-hoc-Zweitpersistenzschicht |

Belassen Sie deterministische Graph-Operationen und portable Task-Semantik in Xec. Omnitron stellt dieser Engine Persistenz-, Principal- und Ressourcen-Adapter bereit. Implementieren Sie keinen separaten Retry-Scheduler für den Canvas, einen weiteren für Agenten und einen dritten für die CLI. Interpretieren Sie ein beliebiges Xec-Skript nicht als sicher wiederholbaren (replayable) Workflow: Es ist eine explizite Aktivität mit deklarierten Effekten.

## Task, Run, Attempt und Effekt {#task-run-attempt-and-effect}

Ein **Task** besitzt das gewünschte Ergebnis und den Abnahmevertrag. Ein **Run** fixiert einen Plan, einen Quell-Snapshot, eine Policy und ein Budget. Ein **Attempt** ist eine einzelne Ausführung eines Schritts. Ein **Effekt** identifiziert eine beabsichtigte externe Änderung über Wiederholungsversuche hinweg. Eine Provider-Konversation ist einem Run zugeordnet; sie ist nicht der maßgebliche Run-Zustand.

Persistieren Sie Befehls-Deduplizierung, Prüfungen auf die erwartete Revision, Zustandsübergang und Outbox-Intent in einer einzigen Transaktion. Ein Worker beansprucht ein Outbox-Element unter einem Lease und einer Fencing-Generation. Ein doppelter Befehl mit demselben Akteur-Scope und Payload-Digest liefert seine ursprüngliche Quittung (Receipt) zurück; dieselbe ID mit einer anderen Payload wird abgelehnt. Führen Sie niemals externe I/O innerhalb dieser Transaktion aus.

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

Ein angeforderter Abbruch ist kein abgeschlossener Abbruch. Eine Kompensation ist eine neue, autorisierte Operation mit eigenem Ergebnis; sie löscht nicht die ursprüngliche Historie. Das Wiederherstellen des Quellcodes macht weder eine E-Mail noch eine Zahlung oder eine Datenbankmigration rückgängig. Die Wiederherstellung muss vor dem erneuten Versuch eines unbestätigten Effekts die Quittung (Receipt) des Empfängers prüfen. Halten Sie ohne Idempotenz- oder Reconciliation-Unterstützung für eine Entscheidung an, anstatt eine Exactly-Once-Ausführung zu versprechen.

## Dauerhafte Datensätze und Protokollgrenzen {#durable-records}

Die folgenden Angaben sind vorgeschlagene semantische Datensätze und noch keine exportierten SDK-Typen. Definieren Sie Runtime-Schemas einmalig und leiten Sie TypeScript-DTOs, CLI-Formulare, Console-Formulare und externe Protokolladapter daraus ab.

| Datensatz | Erforderliche Identität und Bindungen |
| --- | --- |
| Task-Vertrag | Task-ID, verantwortlicher Principal, Anforderungsrevision, Abnahmerevision, Workspace und Daten-Policy |
| Run-Plan | Run-ID, Task-Revision, Quell-/Artefakt-Digests, typisierte Schritte, Targets, Policy-Revision und Budgetreservierung |
| Grant | Aussteller, Subjekt, Zielgruppe (Audience), übergeordnete Delegation, erlaubte Operationen/Ressourcen, Ablaufzeitpunkt und Widerrufsgeneration |
| Entscheidung | Plan-Digest, Akteur, Entscheidung, Ablaufzeitpunkt, Einmal-Nonce und erforderliche Funktionstrennung |
| Effekt-Intent | Run-/Step-/Attempt-IDs, stabile Effekt-ID, Empfänger, Eingabe-Digest und Replay-Klasse |
| Quittung (Receipt) | Effekt-ID, Empfängeridentität, Autoritätsgeneration, beobachtetes Ergebnis und Nachweisreferenzen |
| Ereignis | Stream-ID, geordnete Sequenz, Schemaversion, Causation-/Correlation-IDs und begrenzte Payload-Referenz |
| Nachweis (Evidence) | Kriteriums-ID, Verifier-Identität/-Version, Artefakt-/Umgebungs-Digests, Ergebnis, Vollständigkeit und Referenzen auf aufbewahrte Artefakte |

Eine Quittung kann nicht mehr belegen, als ihr Empfänger beobachtet hat. Verwenden Sie eindeutige Ergebnisse für akzeptiert, gestartet, erfolgreich, fehlgeschlagen, abgebrochen und unbestätigt. Fassen Sie ein Timeout oder eine verlorene Antwort niemals als „fehlgeschlagen ohne Effekt“ zusammen. Serialisierte Ganzzahlen, Zeiteinheiten sowie fehlende/unbekannte Felder besitzen explizite Schemas. Bewahren Sie strukturierte Fehler und begrenzte Diagnosedaten auf, ohne Secrets an den Client zu senden.

Das initiale Protokoll benötigt Operationen zum Inspizieren, Validieren, Vorbereiten (Prepare), Zulassen (Admit), Beobachten (Observe), Abbrechen (Cancel), Abgleichen (Reconcile) und Kompensieren (Compensate). Schreibgeschützte Methoden starten keine Arbeit. Prepare gibt die exakten Effekte und offenen Anforderungen zurück. Admit vergleicht den geprüften Digest atomar mit den aktuell relevanten Revisionen. Reconcile fragt die bestehende Operation ab und erstellt nicht heimlich einen weiteren Run.

Persistieren Sie Task-/Run-Zustände, Entscheidungen, Befehlsquittungen und ausstehende Effekte über die bestehende Datenbankabstraktion. Ressourcen-Leases und Eindeutigkeitsbeschränkungen (Uniqueness Constraints) schützen die nebenläufige Admission. Halten Sie große Protokolle, Medien und Artefakte aus den Hot-State-Zeilen heraus; speichern Sie kontrollierte Referenzen mit Aufbewahrungs- und Zugriffsmetadaten. Die Budgetreservierung erfolgt transaktional über den gesamten Task-Baum und wird erst bei bestätigtem Abschluss freigegeben, nicht anhand der Schätzung eines Agenten. Reservieren Sie Kapazität für Wiederherstellung und Diagnose, damit überlastete Worker ihren eigenen Abbruch nicht blockieren können.

Subscriptions setzen ab einer Sequenz pro Stream fort und verfügen über begrenzte Puffer. Wenn die Historie kompaktiert wurde, geben Sie eine explizite Snapshot-Grenze zurück; ein Client darf ein unvollständiges Replay nicht in eine neuere Projektion einmischen. Datenbanksicherungen, Wiederherstellungen und Historienkompaktierung müssen aktive Grants, ausstehende Effekte und Befehls-Deduplizierung für ihren zugesicherten Aufbewahrungszeitraum bewahren.

## Visuelle Programme und Quellcode sind dasselbe Artefakt {#visual-programs-and-source}

Verwenden Sie eine einzige versionierte, schemavalidierte Zwischendarstellung für die portierbare Workflow-Teilmenge. Sie enthält stabile Node-IDs, typisierte Eingabe- und Ausgabeports, Abhängigkeitskanten, Effektklasse, Zielreferenzen, Timeouts, Retry- und Kompensationsrichtlinien, Artefaktversionen sowie begrenzte Ressourcenanforderungen. Canvas-Koordinaten sind reine Darstellungsmetadaten und haben keine ausführbare Bedeutung.

Eine generierte TypeScript-Deklaration dieser Teilmenge und der visuelle Editor müssen verlustfrei über dieselbe Darstellung hin- und rückkonvertierbar sein. Beliebiger TypeScript-Code bleibt eine angeheftete Code-Aktivität mit expliziten Ein- und Ausgaben; er wird nicht stillschweigend in einen bearbeitbaren Graphen dekompiliert. Nicht unterstützte Konstrukte werden als solche angezeigt und niemals angenähert.

Initiale Knoten: Input, typisierte Transformation, Verzweigung (Branch), begrenztes paralleles Map, Xec-Task, Netron-Operation, Agent-Task, Verifizierung, menschliche Entscheidung, Timer und Output. Schleifen erfordern ein Iterations- oder Zeitbudget. Die Join-Semantik unterscheidet zwischen allen, dem ersten erfolgreichen und Quorum-Ergebnissen. Fehler- und Abbruchkanten sind explizit. Secrets verwenden serverseitig aufgelöste Referenzen und niemals Textfelder auf dem Canvas.

Eine Flow-Revision ist nach der Zulassung unveränderlich. Eine Bearbeitung erzeugt eine neue Revision. Aktive Läufe behalten ihre angeheftete Definition bei. Das Upgrade oder die Migration eines wartenden Laufs ist eine geprüfte Operation mit Kompatibilitätsprüfungen für das Zustandsschema. Künftige Cron-, Webhook- und Event-Trigger erfordern vor ihrer Freigabe dauerhafte Cursor, Deduplizierung, Misfire-Richtlinien, Zeitzonen-/Sommerzeitverhalten sowie eine Überlastbehandlung.

Der Editor bietet eine per Tastatur bedienbare Schrittliste als Äquivalent zum Canvas, typisierte Verbindungsfehler, Rückgängig/Wiederholen, lesbare Diffs sowie Nachweise pro Schritt. Große Graphen laden Details bei Bedarf nach. Mobile Geräte inspizieren und steuern Läufe zunächst; ein kleiner Bildschirm wird nicht gezwungen, einen Desktop-Canvas nachzubilden.

Das [Design der Automatisierungs-Runtime](./workflow-runtime.md) spezifiziert Daten- und Steuerungssemantik, Konnektorverträge, Scheduling, Debugging sowie vergleichende Abnahmeszenarien für diese gemeinsame Darstellung.

## Agenten-Föderation folgt menschlicher Autorität {#agent-federation}

Jeder Task hat eine verantwortliche Person oder einen explizit verwalteten Service-Principal. Ein Agent kann einen Kind-Task nur im Rahmen einer delegierbaren Berechtigung erstellen. Das Kind erhält die Schnittmenge aus aktueller Eltern-Autorität, Projektrichtlinie, zulässigen Zielen, Lauf-Scope, Ablaufzeitpunkt und verbleibendem Budget. Eine Delegation kann weder Berechtigungen erweitern noch Budgets zurücksetzen oder die Herkunftslinie verschleiern.

Jede Vertrauensdomäne validiert ihre eigene Zulassung. Signierte Nachrichten binden Absender, Empfänger, Task-/Lauf-IDs, Payload-Digest, Nonce und Ablaufzeit. Die Fähigkeitsankündigung eines entfernten Knotens beschreibt Kompatibilität; sie ist keine Zugangsberechtigung. Eingebundene Knoten heften die Identität fest und gewährleisten Replay-Schutz. Das Verhalten bei Widerruf und Netzwerkpartitionierung ist explizit: Neue Mutationen erfordern eine aktuell zulässige Autorität; bereits zugelassene Effekte erfordern eine begrenzte Eindämmung.

Nebenläufigkeit gilt pro Workspace, Stack oder anderer betroffener Ressource. Unabhängige Projekte schreiten parallel voran. Zwei Agenten können nicht gleichzeitig widersprüchliche Revisionen desselben Projekts promoten. Ordnen Sie Sperren konsistent an und verwenden Sie beim Commit Compare-and-Set; Warteschlangenkonflikte müssen sichtbar sein. Ein hängendes Projekt darf keine flottenweite Release-Sperre halten.

MCP stellt Werkzeuge bereit, [ACP](https://agentclientprotocol.com/get-started/introduction) bindet Coding-Agenten an und [A2A](https://a2a-protocol.org/latest/specification/) kann externe Task-Interoperabilität bieten. Sie terminieren an einem richtlinienbewussten Adapter. Die interne Kommunikation bleibt Netron. Provider-Tokens, Transport-Sessions und Omnitron-Capabilities sind getrennte Berechtigungsnachweise; keiner davon wird als Ersatz für einen anderen durchgereicht.

## Datenschutz gehört an jede Kante {#privacy-on-each-edge}

Quellcode, Logs, Screenshots, Modellkontext und generierte Artefakte tragen einen Eigentümer, eine Klassifizierung und zulässige Ziele. Dieselbe Richtlinie gilt für Modellaufrufe, Agenten-Delegation, Artefakt-Uploads, Previews und Support-Exporte. Abgeleitete Zusammenfassungen behalten die Einschränkungen der Quelle bei, sofern nicht eine autorisierte Schwärzungs- oder Herabstufungsoperation eine neue zulässige Form festlegt.

Lokale Modelle und privat gehostete Inferenz sind erstklassige Ziele. Ein Cloud-Modell ist eine bewusste Egress-Entscheidung, bei der Anbieter, Endpunkt und Inhaltsumfang angezeigt werden. Der Ausfall eines lokalen Modells exportiert dessen Task niemals stillschweigend an einen Cloud-Anbieter. Modellausgaben sind auch bei lokaler Inferenz nicht vertrauenswürdig.

Agent-Worker erhalten einen begrenzten Workspace und vermittelte Werkzeuge, nicht aber den Unix-Socket des Daemons, den Docker-Socket, das Home-Verzeichnis des Hosts oder den geerbten Credential Store. Uneingeschränkter Shell-Zugriff als Controller-Konto untergräbt logische Projektberechtigungen. Unterbinden Sie Host-Mounts und nicht deklarierten Egress in der tatsächlichen Worker-Umgebung; testen Sie Ausbruchspfade über Symlinks, Kindprozesse und das Netzwerk. Die Unterstützung von Betriebssystem- und Container-Isolation muss pro Plattform gemeldet werden.

## Web, Desktop und Mobilgeräte {#clients-and-devices}

Teilen Sie Protokollschemas, Synchronisierung, normalisierten Domänenzustand, Befehls-IDs und Fehlersemantik. Geben Sie jeder Umgebung genau einen Connection-Owner mit begrenzten Wiederholungen sowie Replay-/Snapshot-Wiederherstellung. Clients zeigen Verbindungszustand und Datenaktualität getrennt an. Ein Umgebungswechsel fällt niemals stillschweigend auf einen anderen Knoten zurück.

Web und Desktop nutzen Prism/MUI. Ein nativer mobiler Renderer muss die Tokens und Interaktionsverträge von Prism teilen und gleichzeitig native Plattform-Steuerelemente verwenden; die DOM-Komponenten von MUI sind keine React-Native-Komponenten. Extrahieren Sie gemeinsames Verhalten, bevor Sie einen separaten Renderer erstellen. Bewerten Sie die Desktop-Shell anhand gemessener Startzeit-, Speicher-, Update- und Sandbox-Anforderungen, statt sie aus Markengründen auszuwählen.

Serverseitige Läufe überdauern das Schließen oder den Ruhezustand des Clients. Offline-Clients können entsprechend gekennzeichnete zwischengespeicherte Zustände lesen und Entwürfe bearbeiten. Destruktive Befehle werden nicht stillschweigend für eine spätere Ausführung eingereiht. Eine Freigabe über ein Smartphone validiert auf dem Server erneut den exakten Plan-Digest, die Zielrevision, die Autorität des Aufrufers sowie die Ablaufzeit.

Benachrichtigungen enthalten eine opake Ereignisreferenz, keinen Quellcode und keine Secrets. Nativer Push über APNs/FCM führt Plattformdienste und eine Offenlegung von Metadaten ein; gestalten Sie ihn optional und beschreiben Sie diese Grenze. Private Deployments können Foreground-Abonnements oder eine explizit konfigurierte private Benachrichtigungsroute verwenden.

**Die Verwaltung eines mobilen Geräts** unterscheidet sich von der **Nutzung eines mobilen Clients**. Die Registrierung und ein Geräte-Fähigkeitsmanifest definieren zulässige Operationen. Respektieren Sie Betriebssystemberechtigungen und Einwilligungen; iOS-, Android-, Desktop- und Managed-Device-APIs bieten keine identische Kontrolle. Nicht unterstützte Geräteoperationen bleiben nicht verfügbar.

## Geschwindigkeit durch Wiederverwendung von Nachweisen {#speed-through-evidence-reuse}

Qualifizierungsnachweise sind nur für exakt das Artefakt, den Abhängigkeitsabschluss (Dependency Closure), die Verifizierer-Version und die relevante Ausführungsumgebung wiederverwendbar, die getestet wurden. Speichern Sie diese Identitäten zusammen mit dem Ergebnis und invalidieren Sie nur den betroffenen Teilgraphen der Abhängigkeiten. Ein veränderlicher Arbeitsbaum ist niemals mit einem versiegelten Artefakt austauschbar. Prüfungen der aktuellen Zielautorität, des ausgewählten Releases und irreversibler Effekte bleiben zum Zeitpunkt der Zulassung aktuell.

Einmal bauen; inhaltsadressierte Artefakte übertragen; verifizierte installierte Closures wiederverwenden; wiederholte Scans und Abhängigkeitskopien vermeiden. Planen Sie Backup-Arbeiten anhand der tatsächlichen Datenmutation und des erforderlichen Wiederherstellungspunkts. Behalten Sie deren Aktualitäts- und Konsistenzrichtlinie bei; deaktivieren Sie keine Backups, um ein Latenzziel zu erreichen. Stellen Sie den Kandidaten vor jeder Dienstunterbrechung bereit (Staging).

Vorgeschlagenes Benchmark-Profil: ein lokaler Controller, zehn unabhängige Projekte, 100 wartende Läufe, zehn aktive Worker, 10.000 aufbewahrte Operationsdatensätze, lokale SSD sowie getrennt gemessene LAN-/WAN-Pfade. Erste Zielwerte, keine aktuellen Zusicherungen:

| Messgröße | Akzeptanzziel |
| --- | --- |
| Lokal zwischengespeichertes `--help` / `--version` | p95 unter 100 ms; kein Scan von Controller oder Paketbaum |
| Zulassung einer vorbereiteten lokalen Operation | p95 unter 250 ms, ausgenommen explizit erforderliche menschliche Eingaben |
| UI-Reaktion auf lokale Eingaben | p95 unter 100 ms; Stream-Verarbeitung darf Interaktionen nicht blockieren |
| Wiederverbinden und Herstellen der Aktualität im LAN | p95 unter 2 s bei begrenzten Snapshot-Größen |
| Beeinflussung unabhängiger Projekte | Ein blockierter Lauf fügt der Zulassung unbeteiligter Projekte keine globale Serialisierung hinzu |
| Qualifiziertes kleines Release, vom installierten Kandidaten bis zur Knotenabnahme | Ziel 1–5 Minuten, mit getrennten Zeitmessungen für Backup, Übertragung und Neustart |

Berichten Sie Kalt- und Warmmessungen, Payload-Größen, Hardware, Fehlschläge und Timeouts. Schließen Sie erfolglose Läufe nicht aus und verlagern Sie keine Vorarbeiten aus dem gemessenen Pfad, um eine Verbesserung künstlich herbeizuführen.

## Fehler- und Kompatibilitätsregeln {#failure-and-compatibility}

| Situation | Erforderliches Verhalten |
| --- | --- |
| Worker verschwindet vor der Übernahme | Ein anderer berechtigter Worker darf den unveränderten Intent übernehmen |
| Worker verschwindet nach dem Dispatch | Lease absichern (Fencing); stabile Effekt-ID vor erneutem Dispatch abgleichen |
| Controller kann Zulassung nicht committen | Aus dieser nicht committeten Anfrage darf kein Effekt starten |
| Datenbank wird während der Arbeit nicht verfügbar | Keine neuen Mutationen zulassen; beobachtete Ergebnisse für den Abgleich aufbewahren, ohne Erfolg vorzutäuschen |
| Ein Knoten ist partitioniert | Bereits zugelassene Arbeit begrenzen; denselben nicht-idempotenten Effekt nicht ohne Fencing des ursprünglichen Empfängers auf einen anderen Knoten übertragen |
| Client oder Modell trennt die Verbindung | Serverseitige Arbeit und deren Budget laufen gemäß Richtlinie weiter; eine Transport-Wiederverbindung erzeugt keinen neuen Task |
| Zwei Revisionen konkurrieren um einen Workspace | Eine Revision per Compare-and-Set durchsetzen; die andere erhält einen Konflikt mit neuer Review-Anforderung |
| Runtime oder Schema ändert sich | Unterstützte Verträge und Migrationen vor Aktivierung prüfen; kompatible Wiederherstellungsartefakte aufbewahren |
| Orakel ändert sich während eines Laufs | Angeheftete Laufkriterien beibehalten; eine neue Abnahmerichtlinie erfordert eine explizite neue Auswertung |
| Ein Callback kann nicht sicher fortgesetzt werden | Effekt als unbestätigt oder unterbrochen markieren und den deklarierten Abgleich verwenden; keinen beliebigen Code erneut ausführen |

Fault-Injection-Gates müssen jede Grenze zwischen dauerhaftem Intent, Dispatch, externem Effekt und Beleg-Commit abdecken. Führen Sie sie gegen den echten Empfänger und Worker aus, einschließlich verzögerter oder umgeordneter Antworten sowie doppelter Nachrichten. Tests für projektübergreifende Isolation, Abbruch, Widerruf und Budgets müssen ebenfalls unter Nebenläufigkeit laufen. Ein reiner Mock-Durchlauf reicht nicht aus.

## Implementierungsreihenfolge und Release-Gates {#implementation-order}

1. **Gemeinsame Operationsbasis:** MCP-Lebenszyklus und eingeschränkte Identität qualifizieren, Schemas und Belege zentralisieren, dauerhaften Effektabgleich sowie begrenztes Scheduling hinzufügen. Fault-Injection-Tests gehen dem Schreibzugriff von Agenten voraus.
2. **Projekt-Studio:** Inspektion bestehender Projekte und eine Vorlage für neue Projekte; lokaler/privater Modelladapter; isolierte Bearbeitung, Preview und unabhängige Abnahme. Nutzen Sie das [Verifizierungs-Harness](./agent-harness.md) als Ausführungsvertrag.
3. **Visuelle Automatisierung:** Denselben portierbaren Xec-Graphen über Prism bereitstellen; CLI und Canvas erzeugen identische kanonische Revisionen und Ergebnisse.
4. **Föderation:** Empfängerzulassung, Budgetreservierung, Widerruf sowie Wiederverbindungstests über unabhängige Omnitron-Knoten hinweg hinzufügen. Keine uneingeschränkten Remote-Agenten.
5. **Clients:** Zuerst gemeinsamer Web-/Desktop-Zustand, danach native mobile Inspektion, Entscheidungen und Benachrichtigungen; Gerätesteuerung wird pro validierter Fähigkeit ausgeliefert.

Jede Stufe liefert einen vollständigen vertikalen Pfad samt Diagnose und Wiederherstellung. Veröffentlichen Sie keine unvollständigen Schaltflächen und verbergen Sie keinen fehlenden Serververtrag hinter einer rein clientseitigen Prüfung. Bestehende Anwendungsoperationen bleiben verfügbar, während diese Fähigkeiten entwickelt werden.

## Zu beweisende Ideen statt auszuliefernder Slogans {#ideas-to-prove}

- **Überprüfung nach Auswirkungen:** Zeigen Sie betroffene Ressourcen, Datenziele,
  Ausfallzeiten und irreversible Effekte vor einer vorgeschlagenen Änderung an.
  Vergleichen Sie dieses Modell nach der Ausführung mit dem tatsächlichen
  Operationsbeleg.
- **Selektive Re-Verifikation:** Pflegen Sie einen Abhängigkeitsgraphen von
  Anforderungen zu Artefakten und Nachweisen, sodass eine geänderte Invariante
  genau die Beweise ungültig macht, die davon abhingen. Testen Sie den
  Invalidator mit absichtlich ausgelassenen Kanten.
- **Portierbare Nachweise mit privaten Inhalten:** Ein anderer Node kann die
  Artefakt-Identität und die Akzeptanz-Provenienz verifizieren, ohne den rohen
  Quellcode oder Logs zu erhalten. Der Zugriff auf den Inhalt des Nachweises ist
  eine separate Berechtigung; Signaturen beweisen die Herkunft, nicht den
  Wahrheitsgehalt der Behauptung eines böswilligen Verifizierers.
- **Verdiente Autonomie innerhalb fester Grenzen:** Eine wiederholt erfolgreiche
  Auswertung kann ein enger gefasstes, vorab genehmigtes Playbook empfehlen. Sie
  gewährt niemals eigenmächtig neue Befugnisse, ändert das Orakel oder erhöht
  ein Budget.

Hierbei handelt es sich um vorgeschlagene Kombinationen etablierter Techniken.
Ihr Wert muss an einer einfacheren Implementierung gemessen werden; Neuheit und
universelle Überlegenheit werden nicht vorausgesetzt.
