---
id: "de/omnitron/studio"
slug: "/de/docs/omnitron/studio"
title: "Agent Studio und Automatisierung"
description: "Erstellen Sie ein Team mit einem Lead-Modell, verbinden Sie lokale Adapter, teilen Sie Aufgaben und prüfen Sie Live-Automatisierungsvorschläge im Flow-Editor."
locale: "de"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio und Automatisierung {#agent-studio-and-automation}

:::info{title="Verfügbarkeit"}
Omnitron 0.4.15 umfasst Team-Räume, lokale Abonnement-Connectoren, den visuellen Flow-Editor sowie Projekt-Starter, die Sie vor der Erstellung prüfen können. Controller-übergreifende Agenten-Delegation, native Mobile-Clients und Geräteoperationen sind geplante Entwicklungsziele. [Versionshinweise](../community/changelog.md)
:::

Der Einstiegspunkt `@omnitron-dev/omnitron/studio/mcp` stellt `openStudioMcp` für einen auf einen Turn begrenzten lokalen Tool-Endpunkt bereit. Der Connector liefert die Aufruffunktion und das Abbruchsignal. Der Raum und sein delegierter Turn bestimmen, welche Anfragen autorisiert sind. [API-Index](../reference/api-index.mdx)

## Mit einem Team arbeiten {#team-room}

Öffnen Sie **Agent Studio → New team** im Projekt-Workspace. Geben Sie dem Raum einen Namen. Wählen Sie ein Lead-Modell mit Unterstützung für Raum-Tools aus und legen Sie fest, welche weiteren Provider teilnehmen dürfen. Definieren Sie die maximale Mitgliederanzahl, die Delegationsanzahl und das Kosten-Tier. Sie können das leere Team prüfen, bevor Sie die erste Nachricht senden.

Verbinden Sie einen installierten Adapter mit `omnitron studio connect <project> --account <id> --provider <name>`. Studio zeigt den Befehl für das ausgewählte Konto und den Workspace an. Führen Sie `omnitron studio doctor` auf dem Controller aus, um deren Verfügbarkeit zu prüfen. Codex und unterstützte angemeldete Claude-Code-Installationen können einen Raum leiten. Antigravity kann eine Aufgabe über seinen strikten Headless-Adapter abschließen. Die integrierte Kimi-Prüfung meldet, ob eine Installation verfügbar ist. Um Kimi in einem Raum auszuführen, ist ein für diese Installation qualifizierter Connector erforderlich.

Um Ihren eigenen Inferenzdienst anzubinden, starten Sie einen Connector auf dem Controller unter der Autorität des jeweiligen Administrators. Der Connector ruft `OmnitronStudio.connectAdapter` auf und bietet seine Modelle für ein Console-Konto und ein Projekt unter einem Namen wie `example.org/research` an. Wählen Sie ihn als Lead aus, wenn er Raum-Tools bereitstellt, oder aktivieren Sie ihn unter **Team limits → Allowed adapters**, bevor Sie ihm Aufgaben zuweisen. Bestehende Teams behalten ihre genehmigten Provider, wenn neue Connectoren hinzukommen.

| Sie möchten | Wo Sie es tun | Was Sie prüfen können |
| --- | --- | --- |
| Eine Frage an ein einzelnes Mitglied senden | Wählen Sie den Empfänger in **Chat** | Das Journal nennt Absender, Empfänger und Provider-Ergebnis |
| Arbeit zwischen zwei Modellen aufteilen | **Members → Add member**, dann **Tasks**, oder den Lead um Delegation bitten | Eigenständige Zuweisungen, Status und zurückgegebene Ergebnisse |
| Eine vereinbarte Einschränkung festhalten | **Memory → Add note** | Autor und Revision, einschließlich eines Konflikts, falls jemand die Notiz zuerst bearbeitet hat |
| Einen Vorschlag in eine Automatisierung umwandeln | **Flows → Open in flow editor** | Ursprünglicher Workspace, bearbeitbarer Graph, Beispielereignis und vorgeschlagene Zustellungen |

Ein Lead kann angebundene Modellkataloge einsehen und den Controller bitten, einen qualifizierten Spezialisten hinzuzuziehen. Die Modellauswahl berücksichtigt die Provider- und Preisgrenzen des Raums. Der angekündigte Modellname eines Connectors allein gibt keine Auskunft über dessen Kosten oder Fähigkeiten. Sobald zugewiesene Worker fertig sind, stehen ihre Ergebnisse dem Lead für eine Synthese in seiner ursprünglichen Provider-Konversation zur Verfügung.

Teammitglieder können explizit geteilte Turns und Notizen lesen. Lokale Abonnements, Provider-Konversationen und die Operator-Sitzung bleiben privat. Um einen Vorschlag an einen anderen Administrator zu übergeben, wählen Sie im Raum **Submit for administrator review** und kopieren Sie den Review-Link. Dieser öffnet den geteilten Graphen im Projekt-Workspace. Der Administrator kann die Parameter und Beispielauswirkungen vor der Aktivierung prüfen. [Einen Speicherplatz-Flow erstellen](./flows.md)

### Lokale Connector-CLI, Modell-Policy und benutzerdefinierte Adapter {#studio-cli-and-model-policy}

Prüfen Sie installierte Provider-CLIs und verbinden Sie einen lokalen Abonnement-Adapter vom Controller-Host aus:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Nebenläufigkeit und Payload-Grenzen:** `--jobs` akzeptiert `1–8` gleichzeitige Turns
  (Standard `1` aktiv; insgesamt `16` ausstehende Turns pro Connector, wobei sowohl
  laufende als auch eingereihte Turns gezählt werden). Einzelne Nachrichten und angehängte
  Textausschnitte sind auf `32 KiB` begrenzt. Unterbrochene Turns bieten explizite Steuerungen:
  **Stop turn**, **Retry same request** und **Withdraw request**.
- **Verantwortlichkeiten und Modellauswahl-Policy:** Jede Studio-Zuweisung
  deklariert eine Verantwortlichkeit – `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) oder `operator` (`general`/`reasoning`).
  Diese bestimmen das erwartete Ergebnis (`analysis`, `patch`, `review`,
  `runbook`) und ersetzen niemals Omnitron RBAC. Die gemeinsam genutzten, browser-sicheren Hilfsfunktionen,
  die aus `@omnitron-dev/omnitron/dto/services` exportiert werden
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`),
  erfordern für die automatische Auswahl eine explizite Obergrenze über `maxPrice` oder `maxCostTier`,
  entscheiden Gleichstände anhand der Modell-ID in Code-Point-Reihenfolge, behalten fehlende
  Token- oder Kostenzähler als `null` bei (niemals `0`) und lehnen ein stilles Fallback bei Wiederholungsversuchen ab.
- **Benutzerdefinierte Provider-Adapter:** Ein lokaler Administratorprozess verbindet sich über
  `UnixSocketTransport`, registriert bis zu `32` verbundene Provider pro Studio-Workspace
  (begrenzt nach Konto, Projekt und Verzeichnis) unter einer mit Namespace versehenen
  Provider-ID (wie `example.org/research`) und führt die Schleife
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` auf `OmnitronStudio` aus, wobei Turn-bezogene Tools über
  `openStudioMcp` → `OmnitronStudio.teamTool` bereitgestellt werden.

## Agent Studio ausprobieren {#try-agent-studio}

1. Öffnen Sie **Workspace → Agent Studio** als Operator oder Administrator. Wählen Sie Codex oder Antigravity. Kopieren Sie unter **Connection details** den Verbindungsbefehl und führen Sie ihn auf dem Daemon-Host als der OS-Benutzer aus, dem das Abonnement gehört. Lassen Sie diesen Prozess weiterlaufen.
2. Wählen Sie **Plan a project** im System-Workspace. Beschreiben Sie die Aufgabe und ein Ergebnis, das Sie beobachten könnten. Zum Beispiel: „Protokolliere das Ergebnis einer lokalen Prüfung, damit ich es morgen einsehen kann.“ Der Analyst fragt nach fehlenden Details, etwa ob die Prüfung bei Bedarf läuft oder einen dauerhaften Dienst benötigt.
3. Öffnen Sie **Review project starter**, sobald die Empfehlung vorliegt. Das Formular zeigt das Workspace-Ziel, die exakten Abhängigkeiten, Befehle, Auswirkungen und Quelldateien. Sie können jede Auswahl ändern. Der Server erstellt eine neue Prüfung, wenn sich der Plan ändert.
4. Ein Administrator kann **Create project** auswählen, um die geprüften Dateien zu schreiben und zu registrieren. Die generierte README enthält die Befehle für Installation und Erstausführung. Dasselbe Formular steht auch direkt unter **Projects** zur Verfügung.

Für ein bereits registriertes Projekt wählen Sie dessen Workspace aus und öffnen dort eine Konversation. Der Connector erkennt Modelle über die installierte Provider-CLI. Wählen Sie explizit ein Modell aus oder geben Sie eine qualifizierte Policy für das automatische Routing nach Aufgabe und Budget an. Jeder abgeschlossene Turn protokolliert die vom Provider gemeldeten Token-Zahlen. Ein privates temporäres Arbeitsverzeichnis trennt die Konversation von den Projektdateien. **Attach text** fügt ausgewählten Text dem bearbeitbaren Prompt hinzu. Der Provider erhält den übermittelten Text über das Konto des Abonnenten.

[Xec, Kysera und einen Service auswählen](./projects.md#choose-a-project) erklärt genau, was jeder Starter ausführt.

## Einen Flow zur Prüfung an einen anderen Controller senden {#peer-flow-review}

Omnitron 0.4.15 enthält diesen Workflow. Beide Controller müssen **Flows** hosten, und der sendende Controller muss den Empfänger registriert sowie dessen SSH-Host-Schlüssel bestätigt haben.

Die Übertragung akzeptiert gespeicherte Graphen bis zu 64 KiB, die **Manual input**- und **Local notification**-Nodes enthalten. Dabei werden der Flow-Name, die Nodes, der Benachrichtigungstext und die Verbindungen geteilt. Studio-Nachrichten, Memory und Provider-Zugangsdaten verbleiben auf dem ursprünglichen Controller. Bei einem privaten Studio-Vorschlag nutzen Sie zuerst **Submit for administrator review**, damit ein lokaler Administrator die gespeicherte Revision öffnen kann.

1. **Sendender Administrator.** Öffnen Sie den gespeicherten Flow in seinem Projekt und wählen Sie **Share with a controller**. Wählen Sie den empfangenden Node aus, prüfen Sie den Graphen und wählen Sie anschließend **Prepare public offer**. Übergeben Sie das öffentliche Angebot über Ihren etablierten Kanal an den empfangenden Administrator.
2. **Empfangender Administrator.** Öffnen Sie **Flows** im Projekt mit demselben Namen und wählen Sie denselben Stack aus, falls die Quelle einen verwendet. Wählen Sie **Receive a flow**, fügen Sie das Angebot ein und verifizieren Sie die Transfer-ID, die Quellregistrierung und den Graph-Digest mit dem Absender. Wählen Sie **Issue invitation** und senden Sie die öffentliche Einladung zurück. Sie ist zehn Minuten lang gültig und kann mit **Revoke invitation** zurückgezogen werden, bis der Entwurf eintrifft.
3. **Sendender Administrator.** Fügen Sie die Einladung ein, prüfen Sie die empfangende Registrierung und wählen Sie **Send reviewed graph**. Der Sender verifiziert die ausstellende Installation über die authentifizierte Netron-Verbindung, bevor der verschlüsselte Graph gesendet wird. Jede Seite prüft ihre eigene Projektregistrierung.
4. **Empfangender Administrator.** Verwenden Sie das ursprüngliche Angebot mit **Check incoming transfer** und anschließend **Open received draft**. Das Ziel speichert genau einen inaktiven Entwurf zusammen mit seinem Empfangsbeleg. Zeigen Sie eine Vorschau des Graphen an und genehmigen Sie die Aktivierung separat in einer lokalen Sitzung. Jeder Controller kann nun seine eigene Kopie unabhängig bearbeiten und betreiben.

Falls die Antwort verloren geht, öffnen Sie den ursprünglichen gespeicherten Flow erneut, wählen Sie denselben Node, fügen Sie die ursprüngliche Einladung ein und wählen Sie **Check receipt**. Nach der Annahme liefert eine Übertragung ihre erste Ziel-Entwurfs-ID und Revision auch über Neustarts, den Ablauf der Einladung und spätere Bearbeitungen hinweg zurück. Ist die Zustellung noch unbestätigt, bewahren Sie die ursprüngliche Einladung für die nächste Prüfung auf. Eine widerrufene oder abgelaufene ungenutzte Einladung erfordert ein neues Angebot.

## Workflows und ihre aktuellen Grenzen {#the-everyday-experience}

| Workflow | In 0.4.15 verfügbar | Was noch implementiert werden muss |
| --- | --- | --- |
| Ein Projekt starten | Anforderungen besprechen, Dateien und Abhängigkeiten des Starters prüfen und Erstellung in Projects genehmigen | Agenten-Bearbeitungen in einem isolierten Checkout mit unabhängiger Abnahme |
| Ein bestehendes Projekt ändern | Studio-Raum öffnen, ausgewählten Text anhängen, Reviewer zuweisen und Ergebnis festhalten | Anwenden eines vom Agenten vorgeschlagenen Patches auf den Arbeitsbaum |
| Einen Vorgang automatisieren | Graphen zeichnen, Beispiel in der Vorschau ansehen, Revision prüfen und Zustellungsbelege verfolgen | Bearbeiten und Aktivieren des Graphen eines anderen Controllers über denselben Editor |
| Ein Mesh beobachten | Registrierten Node und Mount auswählen, freien Speicherplatz beobachten und Lücken nach Wiederverbindung prüfen | Erneutes Abspielen von Samples, die vom Monitoring-Controller nie empfangen wurden |
| Vom Smartphone aus arbeiten | Die responsive Console nutzen, um Aufgaben zu verfolgen und Vorschläge zu prüfen | Native Mobile-Clients und autorisierte Geräteoperationen |

## Grundlagen und verbleibende Arbeiten {#implementation-baseline}

Geprüft anhand von [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
und [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
am 16. November 2026. Die Tabelle beschreibt diese historische Implementierung. Die obigen Durchgänge beschreiben die anschließend veröffentlichten Teamräume, das turn-beschränkte MCP und den persistenten Flow-Posteingang.

| Bestehende Implementierung | Wiederverwendung | Lücke vor Auslieferung dieses Designs |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) und Xec Pipeline | Graph-Validierung, Ausführung, Abbruch, Revisionsprüfungen und Laufprotokolle | Nur manuelle Auslöser; ein Neustart markiert unvollendete Arbeiten als unterbrochen; keine dauerhafte Engine für beliebige Workflows |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Datenweitergabe, Abhängigkeitsreihenfolge und eigene Befehls-Scopes | Der Task-Status wird im Arbeitsspeicher gehalten; JavaScript-Callbacks sind nicht automatisch erneut abspielbar |
| Omnitron Release- und Backup-Operationen | Abgegrenzte Pläne, Artefaktidentitäten, ausgewählte Operationsjournale und Abgleich | Kein universeller Exactly-once-Vertrag für beliebige externe Effekte |
| Netron, Titan und Access | Kommunikation, Lebenszyklus, Prinzipale und Policy-Primitive | Lauf-beschränkte Agentendelegation und Durchsetzung an jeder Tool-Grenze |
| [MCP-Bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Bestehende lokale Operator-Tools | Protokoll-Lebenszyklus, Validierung, Abbruch und begrenzte Nebenläufigkeit erfordern vor dem Einsatz als eingeschränkter Agent-Broker eine Qualifizierung |
| Prism und Lumen | Gemeinsame UI, interaktive Dokumentation, lokale Suche und statische Veröffentlichung | Native mobile Renderer und visuelle Erstellung für zusätzliche Workflow-Operationen |

Die MCP-Bridge in dieser Revision kündigt ein festes älteres Protokoll und eine feste Version an, sendet
Initialisierungsbenachrichtigungen selbst und ignoriert Abbruchbenachrichtigungen.
Bestehender lokaler Operator-Zugriff darf nicht als Sandbox-Agentenidentität dargestellt werden.
Das [Agenten-Sicherheitsdesign](./agents.md) bleibt die maßgebliche Instanz für
Delegation und Isolation; dieses Dokument ergänzt Erstellungs-, Föderations- und Workflow-Semantik,
ohne ein zweites Berechtigungssystem zu definieren.

## Koordinations- und Automatisierungsreferenzen {#reference-systems}

| Referenz | Nützlicher Design-Impuls | Omnitron-Entscheidung |
| --- | --- | --- |
| [T3 Code-Architektur](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Server-verwaltete Arbeitsbereiche, gemeinsamer Client-Status, transaktionale Absicht und Effektbehandlung | Diese Grenzen beibehalten; Netron/Titan und das bestehende Operationsmodell verwenden |
| [T3 Connection Runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Ein Verbindungslebenszyklus pro Umgebung; Transportzustand von Datenaktualität trennen | Gemeinsame Synchronisation in die Netron-Client-Schicht legen, nicht in einzelne Ansichten |
| [Impeccable](https://impeccable.style/docs/) | Produktkontext, Design-System-Kontext, fokussierte Kritik und deterministische Design-Prüfungen | Integrierte versionierte Qualitätsleitlinien plus unabhängige Prüfungen; subjektive Kritik bleibt als Einschätzung gekennzeichnet |
| [Claude Code Teams](https://code.claude.com/docs/en/agent-teams) | Eine Leitung, benannte Teammitglieder, eine Aufgabenliste und adressierte Nachrichten | Jedes Raummitglied kann einen anderen lokalen Adapter und eine eigene Provider-Konversation verwenden |
| [OpenAI Agent-Orchestrierung](https://openai.github.io/openai-agents-python/multi_agent/) | Ein Manager kann die Verantwortung behalten, während Spezialisten arbeiten | Die Ergebnisse einer Aufgabengruppe in einer gemeinsamen Nachfolgeaktion für dieselbe Leitung zusammenführen |
| [AutoGen Selector-Teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) und [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rollenauswahl und explizite Beendigung | Teilnahme an verifizierte Kataloge binden und untergeordnete Arbeit pro Operator-Anfrage begrenzen |
| [Node-RED-Konzepte](https://nodered.org/docs/user-guide/concepts) | Nachrichtenbasierte Flows, wiederverwendbare Subflows und verständliche Komposition | Typisierte Ports sowie explizite Persistenz-, Backpressure- und Effektrichtlinien |
| [n8n Queue-Modus](https://docs.n8n.io/hosting/scaling/queue-mode/) | Trennung von Ingress, eingereihter Arbeit und Workern | Begrenzte Projekt-Warteschlangen und explizite Zulassung; die Ausführung verbleibt in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Explizite Agentenschritte, Flow-Status und menschliche Entscheidungen | Agentenschritte verwenden denselben Task-Vertrag und Verifizierer wie andere Einstiegspunkte |
| [Temporal-Ausführung](https://docs.temporal.io/workflow-execution) und [Restate-Aktionen](https://docs.restate.dev/foundations/actions) | Dauerhafte Zustandsübergänge und protokollierte externe Ergebnisse | Explizite Dauerhaftigkeitssemantik übernehmen, ohne stillschweigend einen weiteren Ausführungsdienst hinzuzufügen |

T3 Code verfügt über echte [Expo/React Native-Mobilclients](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
und eine [Electron-Desktop-Shell](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Seine [Produktanalyse](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
und die [Dateisystemgrenze des Server-Kontos](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
sind nicht die hier vorgeschlagenen Standardeinstellungen. Der Agenten-Arbeitsbereich von Omnitron muss
vom Controller-Konto und anderen Projekten isoliert sein. Für dieses Design ist kein
Analyse-Dienst eines Drittanbieters erforderlich.

Dies sind Referenzstudien, keine zum Kopieren ausgewählten Abhängigkeiten. T3 Code ist
[MIT-lizenziert](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
Für übernommenes Material gelten die [Apache-2.0-Lizenz](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
und die Hinweise von Impeccable. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
und [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) weisen
je nach Komponente unterschiedliche Lizenzgrenzen auf. Jede Wiederverwendung von Code erfordert eine
dateispezifische Lizenzprüfung sowie die Beibehaltung der entsprechenden Hinweise.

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

| Schicht | Eindeutige Zuständigkeit |
| --- | --- |
| Netron | Typisierter Transport, authentifizierte Anfragen, Subscriptions und Backpressure; externe Protokolle werden am Rand adaptiert |
| Titan und Access | Service-Lebenszyklus, Prinzipal-Weitergabe und gemeinsame Policy-Auswertung |
| Xec Core/Ops | Ausführungs-Scopes, Abbruch, Targets, Graph-Validierung und wiederverwendbare Workflow-Ausführungsprimitive |
| Omnitron | Projekte, Platzierung, Task-Zulassung, dauerhafte Orchestrierung, Operationsbelege und domänenspezifischer Abgleich |
| Prism | Konsistente Workbench-Steuerelemente, Graph-Bearbeitung, Review-Oberflächen, Barrierefreiheit und gemeinsame Design-Tokens |
| Lumen | Versionierte Dokumentation für Menschen und Agenten, Beispiele und technische Leitfäden |
| Kysera/Titan Database | Transaktionale Repositories und Schema-Evolution; keine Ad-hoc-Zweitschicht für Persistenz |

Belassen Sie deterministische Graph-Operationen und portable Task-Semantik in Xec.
Omnitron stellt dieser Engine Persistenz-, Prinzipal- und Ressourcenadapter zur Verfügung.
Implementieren Sie keinen eigenen Retry-Scheduler für den Canvas, einen zweiten für Agenten und einen
dritten für die CLI. Interpretieren Sie ein beliebiges Xec-Skript nicht als sicher erneut abspielbaren
Workflow: Es ist eine explizite Aktivität mit deklarierten Effekten.

## Task, Run, Attempt und Effekt {#task-run-attempt-and-effect}

Ein **Task** besitzt das gewünschte Ergebnis und den Abnahmevertrag. Ein **Run** fixiert einen
Plan, einen Quell-Snapshot, eine Policy und ein Budget. Ein **Attempt** ist eine einzelne Ausführung eines
Schritts. Ein **Effekt** identifiziert eine beabsichtigte externe Änderung über Wiederholungsversuche hinweg.
Eine Provider-Konversation ist einem Run zugeordnet; sie ist nicht der maßgebliche Run-Status.

Persistieren Sie Befehlsdeduplizierung, Prüfungen auf die erwartete Revision, Zustandsübergang und
Outbox-Absicht in einer einzigen Transaktion. Ein Worker beansprucht ein Outbox-Element unter einem Lease
und einer Fencing-Generation. Ein doppelter Befehl mit demselben Akteur-Scope und
Payload-Digest gibt seinen ursprünglichen Beleg zurück; dieselbe ID mit einer anderen
Payload wird abgelehnt. Führen Sie innerhalb dieser Transaktion niemals externe I/O aus.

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

Ein angeforderter Abbruch ist kein abgeschlossener Abbruch. Eine Kompensation ist eine neue,
autorisierte Operation mit eigenem Ergebnis; sie löscht nicht die ursprüngliche
Historie. Die Wiederherstellung von Quellcode macht weder eine E-Mail noch eine Zahlung oder eine Datenbankmigration
rückgängig. Die Wiederherstellung muss den Beleg des Empfängers prüfen, bevor ein
unbestätigter Effekt erneut versucht wird. Halten Sie ohne Idempotenz- oder Abgleichsunterstützung für eine
Entscheidung an, anstatt eine Exactly-once-Ausführung zu versprechen.

## Dauerhafte Datensätze und Protokollgrenzen {#durable-records}

Die folgenden Einträge sind vorgeschlagene semantische Datensätze und noch keine exportierten SDK-Typen. Definieren Sie
Runtime-Schemas einmalig und leiten Sie TypeScript-DTOs, CLI-Formulare, Console-Formulare und
externe Protokolladapter daraus ab.

| Datensatz | Erforderliche Identität und Bindungen |
| --- | --- |
| Task-Vertrag | Task-ID, verantwortlicher Prinzipal, Anforderungsrevision, Abnahmerevision, Arbeitsbereich und Datenrichtlinie |
| Run-Plan | Run-ID, Task-Revision, Quell-/Artefakt-Digests, typisierte Schritte, Targets, Policy-Revision und Budgetreservierung |
| Grant | Aussteller, Subjekt, Zielgruppe, übergeordnete Delegation, erlaubte Operationen/Ressourcen, Ablaufzeitpunkt und Widerrufsgeneration |
| Entscheidung | Plan-Digest, Akteur, Entscheidung, Ablaufzeitpunkt, Einmal-Nonce und erforderliche Funktionstrennung |
| Effektabsicht | Run-/Schritt-/Attempt-IDs, stabile Effekt-ID, Empfänger, Eingabe-Digest und Replay-Klasse |
| Beleg | Effekt-ID, Empfängeridentität, Autoritätsgeneration, beobachtetes Ergebnis und Nachweisreferenzen |
| Ereignis | Stream-ID, geordnete Sequenz, Schema-Version, Kausations-/Korrelations-IDs und begrenzte Payload-Referenz |
| Nachweis | Kriterien-ID, Verifizierer-Identität/-Version, Artefakt-/Umgebungs-Digests, Ergebnis, Vollständigkeit und aufbewahrte Artefaktreferenzen |

Ein Beleg kann nicht mehr beweisen, als sein Empfänger beobachtet hat. Verwenden Sie eindeutige Ergebnisse
für akzeptiert, gestartet, erfolgreich, fehlgeschlagen, abgebrochen und unbestätigt. Fassen Sie niemals
eine Zeitüberschreitung oder eine verlorene Antwort zu „fehlgeschlagen ohne Effekt“ zusammen. Serialisierte Ganzzahlen,
Zeiteinheiten sowie fehlende/unbekannte Felder besitzen explizite Schemas. Bewahren Sie strukturierte
Fehler und begrenzte Diagnosedaten auf, ohne Geheimnisse an den Client zu senden.

Das initiale Protokoll benötigt die Operationen Inspect, Validate, Prepare, Admit, Observe, Cancel,
Reconcile und Compensate. Schreibgeschützte Methoden starten keine Arbeit.
Prepare liefert die exakten Effekte und offenen Anforderungen zurück. Admit vergleicht
den geprüften Digest atomisch mit den aktuellen relevanten Revisionen. Reconcile
fragt die bestehende Operation ab; es erzeugt nicht heimlich einen weiteren Run.

Persistieren Sie Task-/Run-Status, Entscheidungen, Befehlsbelege und ausstehende Effekte über
die bestehende Datenbankabstraktion. Ressourcen-Leases und Eindeutigkeitsbeschränkungen
schützen die gleichzeitige Zulassung. Halten Sie große Protokolle, Medien und Artefakte aus den
Hot-State-Zeilen heraus; speichern Sie kontrollierte Referenzen mit Aufbewahrungs- und Zugriffsmetadaten.
Die Budgetreservierung erfolgt transaktional über den gesamten Task-Baum und wird bei
bestätigtem Abschluss zurückgegeben, nicht auf Basis der Schätzung eines Agenten. Reservieren Sie Kapazität für Wiederherstellung
und Diagnose, damit überlastete Worker ihren eigenen Abbruch nicht blockieren können.

Subscriptions setzen ab einer Sequenz pro Stream fort und verfügen über begrenzte Puffer.
Wenn die Historie kompaktiert wurde, geben Sie eine explizite Snapshot-Grenze zurück; ein Client
darf ein unvollständiges Replay nicht mit einer neueren Projektion zusammenführen. Datenbanksicherungen,
Wiederherstellung und Historienkompaktierung müssen aktive Grants, ausstehende
Effekte und die Befehlsdeduplizierung für den zugesicherten Aufbewahrungshorizont erhalten.

## Visuelle Programme und Quellcode sind dasselbe Artefakt {#visual-programs-and-source}

Verwenden Sie eine einzige versionierte, schemavalidierte Zwischendarstellung für das portierbare Workflow-Subset. Sie enthält stabile Node-IDs, typisierte Eingabe- und Ausgabe-Ports, Abhängigkeitskanten, Effektklasse, Zielreferenzen, Timeouts, Retry- und Kompensationsrichtlinien, Artefaktversionen sowie begrenzte Ressourcenanforderungen. Canvas-Koordinaten sind reine Darstellungsmetadaten und keine ausführbare Semantik.

Eine generierte TypeScript-Deklaration dieses Subsets und der visuelle Editor müssen ohne Semantikverlust über dieselbe Darstellung hin und zurück konvertierbar sein (Round-Trip). Beliebiger TypeScript-Code bleibt eine angeheftete Code-Aktivität mit expliziten Ein- und Ausgaben; er wird nicht stillschweigend in einen bearbeitbaren Graphen dekompiliert. Nicht unterstützte Konstrukte werden als solche angezeigt und niemals nur angenähert.

Initiale Knoten: Eingabe, typisierte Transformation, Verzweigung (Branch), begrenztes paralleles Mapping (Bounded Parallel Map), Xec-Task, Netron-Operation, Agenten-Task, Verifizierung, menschliche Entscheidung, Timer und Ausgabe. Schleifen erfordern ein Iterations- oder Zeitbudget. Die Join-Semantik unterscheidet zwischen allen Ergebnissen, dem ersten erfolgreichen Ergebnis und Quorum-Ergebnissen. Fehler- und Abbruchkanten sind explizit. Secrets verwenden serverseitig aufgelöste Referenzen, niemals Textfelder auf dem Canvas.

Eine Flow-Revision ist nach ihrer Zulassung unveränderlich. Eine Bearbeitung erzeugt eine neue Revision. Aktive Läufe behalten ihre festgepinnte Definition bei. Das Upgrade oder die Migration eines wartenden Laufs ist eine geprüfte Operation mit Kompatibilitätsprüfungen des Zustandsschemas. Künftige Cron-, Webhook- und Event-Trigger erfordern vor der Freigabe dauerhafte Cursor, Deduplizierung, Misfire-Richtlinien, ein definiertes Zeitzonen-/Sommerzeit-Verhalten sowie eine Überlastbehandlung.

Der Editor bietet eine per Tastatur zugängliche Schrittliste, die dem Canvas gleichwertig ist, typisierte Verbindungsfehler, Rückgängig/Wiederherstellen, lesbare Diffs sowie Nachweise pro Schritt. Große Graphen laden Details bei Bedarf nach. Mobilgeräte dienen zunächst der Inspektion und Steuerung von Läufen; ein kleiner Bildschirm wird nicht gezwungen, einen Desktop-Canvas nachzubilden.

Das [Design der Automatisierungs-Runtime](./workflow-runtime.md) spezifiziert Daten- und Steuerungssemantik, Konnektorverträge, Scheduling, Debugging sowie vergleichende Abnahmeszenarien für diese gemeinsame Darstellung.

## Agenten-Föderation folgt menschlicher Autorität {#agent-federation}

Jeder Task hat einen verantwortlichen Menschen oder einen explizit verwalteten Service-Principal. Ein Agent kann einen untergeordneten Task nur innerhalb einer delegierbaren Berechtigung erstellen. Der untergeordnete Task erhält die Schnittmenge aus aktueller übergeordneter Autorität, Projektrichtlinie, zulässigen Zielen, Lauf-Scope, Ablaufzeit und verbleibendem Budget. Eine Delegation kann weder Berechtigungen erweitern noch Budgets zurücksetzen oder die Herkunftslinie verschleiern.

Jede Trust-Domain validiert ihre eigene Zulassung. Signierte Nachrichten binden Absender, Empfänger, Task-/Lauf-IDs, Payload-Digest, Nonce und Ablaufzeit aneinander. Die Fähigkeitsankündigung (Capability Advertisement) eines entfernten Knotens beschreibt lediglich die Kompatibilität; sie ist keine Zugriffsberechtigung. Registrierte Knoten pinnen ihre Identität und gewährleisten Replay-Schutz. Das Verhalten bei Widerruf und Netzwerkpartitionierung ist explizit definiert: Neue Mutationen erfordern eine aktuell gültige Autorität; bereits zugelassene Effekte erfordern eine begrenzte Eindämmung.

Nebenläufigkeit gilt pro Workspace, Stack oder sonstiger betroffener Ressource. Unabhängige Projekte schreiten parallel voran. Zwei Agenten können nicht gleichzeitig widersprüchliche Revisionen desselben Projekts hochstufen (Promote). Sperren müssen konsistent geordnet sein und beim Commit Compare-and-Set verwenden; Warteschlangenkonflikte müssen sichtbar sein. Ein hängendes Projekt darf keine flottenweite Release-Sperre blockieren.

MCP stellt Tools bereit, [ACP](https://agentclientprotocol.com/get-started/introduction) bindet Coding-Agenten an und [A2A](https://a2a-protocol.org/latest/specification/) kann externe Task-Interoperabilität ermöglichen. Sie enden an einem richtlinienbewussten Adapter. Die interne Kommunikation bleibt Netron. Provider-Tokens, Transport-Sessions und Omnitron-Capabilities sind getrennte Zugangsdaten; keines davon wird als Ersatz für ein anderes durchgereicht.

## Datenschutz gehört an jede Kante {#privacy-on-each-edge}

Quellcode, Logs, Screenshots, Modellkontext und generierte Artefakte tragen einen Eigentümer, eine Klassifizierung und zulässige Ziele. Dieselbe Richtlinie gilt für Modellaufrufe, Agenten-Delegation, Artefakt-Uploads, Vorschauen und Support-Exporte. Abgeleitete Zusammenfassungen behalten die Einschränkungen der Quelle bei, sofern keine autorisierte Schwärzungs- oder Herabstufungsoperation eine neue zulässige Form festlegt.

Lokale Modelle und privat gehostete Inferenz sind erstklassige Ziele. Ein Cloud-Modell ist eine bewusste Egress-Entscheidung, bei der Anbieter, Endpunkt und Inhaltsumfang angezeigt werden. Der Ausfall eines lokalen Modells exportiert den Task niemals stillschweigend an einen Cloud-Anbieter. Modellausgaben gelten selbst bei lokaler Inferenz als nicht vertrauenswürdig.

Agent-Worker erhalten einen eingegrenzten Workspace und vermittelte (brokered) Tools – nicht den Unix-Socket des Daemons, den Docker-Socket, das Home-Verzeichnis des Hosts oder einen vererbten Credential-Store. Uneingeschränkter Shell-Zugriff unter dem Controller-Konto unterläuft logische Projektberechtigungen. Unterbinden Sie Host-Mounts und nicht deklarierten Egress in der tatsächlichen Worker-Umgebung; testen Sie Symlink-, Kindprozess- und Netzwerk-Ausbruchspfade. Die Unterstützung für OS- und Container-Isolation muss pro Plattform gemeldet werden.

## Web, Desktop und Mobilgeräte {#clients-and-devices}

Teilen Sie Protokollschemas, Synchronisation, normalisierten Domänenzustand, Befehls-IDs und Fehlersemantik. Geben Sie jeder Umgebung genau einen Verbindungsverantwortlichen (Connection Owner) mit begrenzten Wiederholungsversuchen sowie Replay-/Snapshot-Wiederherstellung. Clients zeigen Verbindungszustand und Datenaktualität getrennt an. Ein Umgebungswechsel fällt niemals stillschweigend auf einen anderen Knoten zurück.

Web und Desktop verwenden Prism/MUI. Ein nativer mobiler Renderer muss die Tokens und Interaktionsverträge von Prism teilen und gleichzeitig native Plattform-Steuerelemente nutzen; die DOM-Komponenten von MUI sind keine React Native-Komponenten. Extrahieren Sie gemeinsames Verhalten, bevor Sie einen separaten Renderer erstellen. Bewerten Sie die Desktop-Shell anhand gemessener Startzeit-, Speicher-, Update- und Sandbox-Anforderungen, statt sie aus Branding-Gründen auszuwählen.

Serverseitige Läufe überdauern das Schließen oder den Ruhezustand des Clients. Offline-Clients können gekennzeichnete zwischengespeicherte Zustände lesen und Entwürfe bearbeiten. Destruktive Befehle werden nicht stillschweigend für eine spätere Ausführung in die Warteschlange gestellt. Eine Freigabe über ein Telefon validiert auf dem Server erneut den exakten Plan-Digest, die Zielrevision, die Autorität des Aufrufers und die Ablaufzeit.

Benachrichtigungen enthalten eine opake Ereignisreferenz, keinen Quellcode und keine Secrets. Nativer Push über APNs/FCM bindet Plattformdienste ein und legt Metadaten offen; machen Sie ihn optional und beschreiben Sie diese Grenze. Private Deployments können Vordergrund-Subscriptions oder eine explizit konfigurierte private Benachrichtigungsroute verwenden.

**Die Verwaltung eines Mobilgeräts** unterscheidet sich von der **Nutzung eines mobilen Clients**. Die Registrierung und ein Geräte-Capability-Manifest definieren die zulässigen Operationen. Beachten Sie Betriebssystemberechtigungen und Einwilligungen; iOS-, Android-, Desktop- und Managed-Device-APIs bieten keine identische Kontrolle. Nicht unterstützte Geräteoperationen bleiben nicht verfügbar.

## Geschwindigkeit durch Wiederverwendung von Nachweisen {#speed-through-evidence-reuse}

Qualifizierungsnachweise sind nur für exakt das Artefakt, die Abhängigkeits-Closure, die Verifier-Version und die relevante Ausführungsumgebung wiederverwendbar, die sie getestet haben. Speichern Sie diese Identitäten zusammen mit dem Ergebnis und invalidieren Sie nur den betroffenen Abhängigkeits-Teilgraphen. Ein veränderbarer Arbeitsbaum (Working Tree) ist niemals mit einem versiegelten Artefakt austauschbar. Prüfungen der aktuellen Zielautorität, des ausgewählten Releases und irreversibler Effekte bleiben bei der Zulassung aktuell.

Einmal bauen; inhaltsadressierte Artefakte übertragen; verifizierte installierte Closures wiederverwenden; wiederholte Scans und Abhängigkeitskopien vermeiden. Planen Sie Backup-Arbeiten anhand der tatsächlichen Datenmutation und des erforderlichen Wiederherstellungspunkts. Behalten Sie die Aktualitäts- und Konsistenzrichtlinie bei; deaktivieren Sie keine Backups, um ein Latenzziel zu erreichen. Stellen Sie den Kandidaten vor jeder Dienstunterbrechung bereit (Staging).

Vorgeschlagenes Benchmark-Profil: ein lokaler Controller, zehn unabhängige Projekte, 100 wartende Läufe, zehn aktive Worker, 10.000 vorgehaltene Operationsdatensätze, lokale SSD sowie getrennt gemessene LAN-/WAN-Pfade. Dies sind erste Zielwerte, keine aktuellen Zusagen:

| Messung | Abnahmeziel |
| --- | --- |
| Lokal zwischengespeichertes `--help` / `--version` | p95 unter 100 ms; kein Scan von Controller oder Paketbaum |
| Zulassung einer vorbereiteten lokalen Operation | p95 unter 250 ms, ausgenommen explizit erforderliche menschliche Eingaben |
| UI-Reaktion auf lokale Eingaben | p95 unter 100 ms; Stream-Verarbeitung darf Interaktionen nicht blockieren |
| Wiederverbindung und Herstellen der Aktualität im LAN | p95 unter 2 s bei begrenzten Snapshot-Größen |
| Interferenz unabhängiger Projekte | Ein blockierter Lauf fügt unbeteiligten Zulassungen keine globale Serialisierung hinzu |
| Qualifiziertes kleines Release, vom installierten Kandidaten bis zur Knotenabnahme | Ziel 1–5 Minuten, mit getrennten Zeitmessungen für Backup, Übertragung und Neustart |

Berichten Sie Kalt- und Warmmessungen, Payload-Größen, Hardware, Fehler und Timeouts. Schließen Sie fehlgeschlagene Läufe nicht aus und verlagern Sie keine Vorarbeiten außerhalb des gemessenen Pfads, um eine Verbesserung künstlich herbeizuführen.

## Fehler- und Kompatibilitätsregeln {#failure-and-compatibility}

| Situation | Erforderliches Verhalten |
| --- | --- |
| Worker fällt vor dem Claim aus | Ein anderer berechtigter Worker darf den unveränderten Intent übernehmen (Claim) |
| Worker fällt nach dem Dispatch aus | Lease abriegeln (Fencing); die stabile Effekt-ID vor einem erneuten Dispatch abgleichen |
| Controller kann die Zulassung nicht committen | Aus dieser nicht committeten Anfrage darf kein Effekt gestartet werden |
| Datenbank wird während der Arbeit nicht verfügbar | Keine neuen Mutationen zulassen; beobachtete Ergebnisse für den Abgleich behalten, ohne Erfolg vorzutäuschen |
| Ein Knoten ist partitioniert | Bereits zugelassene Arbeit eingrenzen; denselben nicht-idempotenten Effekt nicht auf einen anderen Knoten übertragen, ohne den ursprünglichen Empfänger abzuriegeln |
| Client oder Modell verliert die Verbindung | Serverseitige Arbeit und deren Budget laufen gemäß Richtlinie weiter; eine erneute Transportverbindung erzeugt keinen neuen Task |
| Zwei Revisionen konkurrieren um einen Workspace | Eine Revision per Compare-and-Set übernehmen; die andere erhält einen Konflikt mit einer neuen Prüfungsanforderung |
| Runtime oder Schema ändert sich | Unterstützte Verträge und Migrationen vor der Aktivierung prüfen; kompatible Wiederherstellungsartefakte aufbewahren |
| Orakel ändert sich während eines Laufs | Die festgepinnten Laufkriterien beibehalten; eine neue Abnahmerichtlinie erfordert eine explizite neue Auswertung |
| Ein Callback kann nicht sicher fortgesetzt werden | Seinen Effekt als unbestätigt oder unterbrochen markieren und den deklarierten Abgleich verwenden; keinen beliebigen Code erneut ausführen |

Fault-Injection-Gates müssen jede Grenze zwischen dauerhaftem Intent, Dispatch, externem Effekt und Beleg-Commit abdecken. Führen Sie diese gegen den echten Empfänger und Worker aus, einschließlich verzögerter/umsortierter Antworten und doppelter Nachrichten. Tests zu projektübergreifender Isolation, Abbruch, Widerruf und Budget müssen ebenfalls unter Nebenläufigkeit laufen. Ein reiner Mock-Durchlauf reicht nicht aus.

## Implementierungsreihenfolge und Release-Gates {#implementation-order}

1. **Gemeinsame Operationsgrundlage:** Qualifizierung des MCP-Lebenszyklus und eingeschränkter Identität, Zentralisierung von Schemas und Belegen, Hinzufügen eines dauerhaften Effektabgleichs und bereichsbezogenen Schedulings. Fault-Injection-Tests gehen dem Schreibzugriff durch Agenten voraus.
2. **Projekt-Studio:** Inspektion bestehender Projekte und eine Vorlage für neue Projekte; lokaler/privater Modell-Adapter; isolierte Bearbeitung, Vorschau und unabhängige Abnahme. Verwenden Sie das [Verifizierungs-Harness](./agent-harness.md) als Ausführungsvertrag.
3. **Visuelle Automatisierung:** Bereitstellung desselben portierbaren Xec-Graphen über Prism; CLI und Canvas erzeugen identische kanonische Revisionen und Ergebnisse.
4. **Föderation:** Ergänzung von Empfängerzulassung, Budgetreservierung, Widerrufs- und Wiederverbindungstests über unabhängige Omnitron-Knoten hinweg. Kein uneingeschränkter Remote-Agent.
5. **Clients:** Zunächst gemeinsamer Web-/Desktop-Zustand, danach native mobile Inspektion, Entscheidungen und Benachrichtigungen; Gerätesteuerung wird pro validierter Capability ausgeliefert.

Jede Stufe liefert einen vollständigen vertikalen Pfad mit Diagnose- und Wiederherstellungsfunktionen. Veröffentlichen Sie keine unvollständigen Schaltflächen und verbergen Sie keinen fehlenden Server-Vertrag hinter einer reinen Client-Prüfung. Bestehende Anwendungsoperationen bleiben verfügbar, während diese Fähigkeiten entwickelt werden.

## Ideen zum Beweisen, keine Slogans zum Ausliefern {#ideas-to-prove}

- **Prüfung nach Auswirkungen:** Betroffene Ressourcen, Datenziele,
  Ausfallzeiten und irreversible Effekte vor einer vorgeschlagenen Änderung
  anzeigen. Dieses Modell nach der Ausführung mit dem tatsächlichen
  Operationsbeleg vergleichen.
- **Selektive Re-Verifizierung:** Einen Abhängigkeitsgraphen von Anforderungen
  bis zu Artefakten und Nachweisen pflegen, sodass eine geänderte Invariante
  genau die Beweise invalidiert, die von ihr abhingen. Den Invalidator mit
  absichtlich ausgelassenen Kanten testen.
- **Portierbare Nachweise mit privaten Inhalten:** Ein anderer Node kann die
  Artefaktidentität und die Abnahmeherkunft verifizieren, ohne rohen Quellcode
  oder Logs zu erhalten. Der Zugriff auf den Inhalt des Nachweises ist eine
  gesonderte Berechtigung; Signaturen belegen die Herkunft, nicht den
  Wahrheitsgehalt der Behauptung eines böswilligen Prüfers.
- **Innerhalb einer Grenze verdiente Autonomie:** Eine wiederholt erfolgreiche
  Auswertung kann ein enger gefasstes, vorab genehmigtes Playbook empfehlen.
  Sie gewährt von sich aus niemals neue Befugnisse, ändert das Orakel nicht und
  erhöht kein Budget.

Dies sind vorgeschlagene Kombinationen etablierter Techniken. Ihr Wert muss an
einer einfacheren Implementierung gemessen werden; Neuheit und universelle
Überlegenheit werden nicht vorausgesetzt.
