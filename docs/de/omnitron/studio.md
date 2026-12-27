---
id: "de/omnitron/studio"
slug: "/de/docs/omnitron/studio"
title: "Agent Studio und Automatisierung"
description: "Erstellen Sie ein Team mit einem Lead-Modell, verbinden Sie lokale Adapter, teilen Sie Aufgaben und prüfen Sie Live-Automatisierungsvorschläge im Flow-Editor."
locale: "de"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio und Automatisierung {#agent-studio-and-automation}

:::info{title="Verfügbarkeit"}
Omnitron 0.4.15 umfasst Team-Räume, lokale Abonnement-Connectoren, den visuellen Flow-Editor sowie Projektstarter, die Sie vor der Erstellung prüfen können. Controller-übergreifende Agenten-Delegation, native mobile Clients und Geräteoperationen sind Entwurfsziele. [Versionshinweise](../community/changelog.md)
:::

Der Einstiegspunkt `@omnitron-dev/omnitron/studio/mcp` stellt `openStudioMcp` für einen auf einen Turn begrenzten lokalen Tool-Endpunkt bereit. Der Connector liefert die Aufruffunktion und das Abbruchsignal. Der Raum und sein delegierter Turn bestimmen, welche Anfragen autorisiert sind. [API-Index](../reference/api-index.mdx)

## Mit einem Team arbeiten {#team-room}

Öffnen Sie **Agent Studio → Neues Team** im Projekt-Workspace. Geben Sie dem Raum einen Namen. Wählen Sie ein Lead-Modell mit Unterstützung für Raum-Tools und legen Sie fest, welche weiteren Provider teilnehmen dürfen. Legen Sie eine maximale Mitgliederzahl, eine Delegationsanzahl und eine Kostenstufe fest. Sie können das leere Team inspizieren, bevor Sie die erste Nachricht senden.

Verbinden Sie einen installierten Adapter mit `omnitron studio connect <project> --account <id> --provider <name>`. Studio zeigt den Befehl für das ausgewählte Konto und den Workspace an. Führen Sie `omnitron studio doctor` auf dem Controller aus, um deren Verfügbarkeit zu prüfen. Codex und unterstützte angemeldete Claude-Code-Installationen können einen Raum leiten. Antigravity kann eine Aufgabe mithilfe seines strikten Headless-Adapters abschließen. Die integrierte Kimi-Prüfung meldet, ob eine Installation verfügbar ist. Um Kimi in einem Raum auszuführen, ist ein für diese Installation qualifizierter Connector erforderlich.

Um Ihren eigenen Inferenzdienst zu verbinden, führen Sie einen Connector auf dem Controller unter der Autorität seines Administrators aus. Der Connector ruft `OmnitronStudio.connectAdapter` auf und kündigt seine Modelle für ein Console-Konto und ein Projekt unter einem Namen wie `example.org/research` an. Wählen Sie ihn als Lead aus, wenn er Raum-Tools bereitstellt, oder aktivieren Sie ihn unter **Team-Limits → Zulässige Adapter**, bevor Sie ihm Aufgaben zuweisen. Bestehende Teams behalten ihre genehmigten Provider, wenn neue Connectoren hinzukommen.

| Sie möchten | Wo Sie es tun | Was Sie überprüfen können |
| --- | --- | --- |
| Eine Frage an ein einzelnes Mitglied senden | Wählen Sie den Empfänger im **Chat** aus | Das Journal nennt Absender, Empfänger und das Provider-Ergebnis |
| Arbeit zwischen zwei Modellen aufteilen | **Mitglieder → Mitglied hinzufügen**, dann **Aufgaben**, oder bitten Sie das Lead-Modell um Delegation | Unabhängige Zuweisungen, Status und zurückgegebene Ergebnisse |
| Eine vereinbarte Einschränkung festhalten | **Speicher → Notiz hinzufügen** | Autor und Revision, einschließlich eines Konflikts, falls jemand die Notiz zuerst bearbeitet hat |
| Einen Vorschlag in eine Automatisierung umwandeln | **Flows → Im Flow-Editor öffnen** | Ursprünglicher Workspace, bearbeitbarer Graph, Beispielereignis und vorgeschlagene Zustellungen |

Ein Lead-Modell kann verbundene Modellkataloge einsehen und den Controller bitten, einen qualifizierten Spezialisten hinzuzuziehen. Die Modellauswahl berücksichtigt die Provider- und Preislimits des Raums. Der angekündigte Modellname eines Connectors allein gibt keine Auskunft über dessen Kosten oder Fähigkeiten. Sobald zugewiesene Worker fertig sind, stehen ihre Ergebnisse dem Lead-Modell zur Synthese in dessen ursprünglicher Provider-Konversation zur Verfügung.

Teammitglieder können explizit geteilte Turns und Notizen lesen. Lokale Abonnements, Provider-Konversationen und die Operator-Sitzung bleiben privat. Um einen Vorschlag an einen anderen Administrator zu übergeben, wählen Sie im Raum **Zur Administratorprüfung einreichen** und kopieren Sie den Prüf-Link. Er öffnet den geteilten Graphen im Projekt-Workspace. Der Administrator kann dessen Parameter und Beispielauswirkungen vor der Aktivierung inspizieren. [Einen Speicherplatz-Flow erstellen](./flows.md)

## Agent Studio ausprobieren {#try-agent-studio}

1. Öffnen Sie **Workspace → Agent Studio** als Operator oder Administrator. Wählen Sie Codex oder Antigravity aus. Kopieren Sie unter **Verbindungsdetails** den Verbindungsbefehl und führen Sie ihn auf dem Daemon-Host als der OS-Benutzer aus, dem das Abonnement gehört. Lassen Sie diesen Prozess laufen.
2. Wählen Sie **Projekt planen** im System-Workspace. Beschreiben Sie die Aufgabe und ein Ergebnis, das Sie beobachten könnten. Zum Beispiel: „Ergebnis einer lokalen Prüfung aufzeichnen, sodass ich es morgen einsehen kann.“ Der Analyst fragt nach fehlenden Details, etwa ob die Prüfung bei Bedarf ausgeführt wird oder einen residenten Dienst benötigt.
3. Öffnen Sie **Projektstarter prüfen**, sobald die Empfehlung bereitsteht. Das Formular zeigt das Workspace-Ziel, die exakten Abhängigkeiten, Befehle, Auswirkungen und Quelldateien. Sie können jede Auswahl ändern. Der Server erstellt bei Planänderungen eine neue Prüfung.
4. Ein Administrator kann **Projekt erstellen** wählen, um die geprüften Dateien zu schreiben und zu registrieren. Die generierte README enthält die Befehle für die Installation und den ersten Start. Dasselbe Formular ist auch direkt unter **Projekte** verfügbar.

Für ein bestehendes registriertes Projekt wählen Sie dessen Workspace aus und öffnen dort eine Konversation. Der Connector ermittelt Modelle über die installierte Provider-CLI. Wählen Sie explizit ein Modell aus oder geben Sie eine qualifizierte Richtlinie für das automatische Routing nach Aufgabe und Budget an. Jeder abgeschlossene Turn erfasst die vom Provider gemeldeten Token-Zahlen. Ein privates temporäres Arbeitsverzeichnis trennt die Konversation von den Projektdateien. **Text anhängen** fügt ausgewählten Text dem bearbeitbaren Prompt hinzu. Der Provider erhält den übermittelten Text über das Konto des Abonnenten.

[Auswahl zwischen Xec, Kysera und einem Dienst](./projects.md#choose-a-project) erklärt genau, was jeder Starter ausführt.

## Einen Flow zur Prüfung an einen anderen Controller senden {#peer-flow-review}

Omnitron 0.4.15 enthält diesen Workflow. Beide Controller müssen **Flows** hosten, und der sendende Controller muss den Empfänger registriert und dessen SSH-Host-Key genehmigt haben.

Die Übertragung akzeptiert gespeicherte Graphen bis zu 64 KiB, die die Knoten **Manuelle Eingabe** und **Lokale Benachrichtigung** enthalten. Sie teilt den Flow-Namen, die Knoten, den Benachrichtigungstext und die Verbindungen. Studio-Nachrichten, Speicher und Provider-Zugangsdaten verbleiben auf dem Ursprungs-Controller. Verwenden Sie bei einem privaten Studio-Vorschlag zuerst **Zur Administratorprüfung einreichen**, damit ein lokaler Administrator die gespeicherte Revision öffnen kann.

1. **Sendender Administrator.** Öffnen Sie den gespeicherten Flow in seinem Projekt und wählen Sie **Mit einem Controller teilen**. Wählen Sie den empfangenden Knoten aus, prüfen Sie den Graphen und wählen Sie anschließend **Öffentliches Angebot vorbereiten**. Geben Sie das öffentliche Angebot über Ihren etablierten Kanal an den empfangenden Administrator weiter.
2. **Empfangender Administrator.** Öffnen Sie **Flows** im Projekt mit demselben Namen und wählen Sie denselben Stack aus, falls die Quelle einen verwendet. Wählen Sie **Flow empfangen**, fügen Sie das Angebot ein und überprüfen Sie gemeinsam mit dem Absender die Übertragungs-ID, die Quellregistrierung und den Graph-Digest. Wählen Sie **Einladung ausstellen** und geben Sie die öffentliche Einladung zurück. Sie ist zehn Minuten lang gültig und kann bis zum Eintreffen des Entwurfs mit **Einladung widerrufen** zurückgezogen werden.
3. **Sendender Administrator.** Fügen Sie die Einladung ein, überprüfen Sie die empfangende Registrierung und wählen Sie **Geprüften Graphen senden**. Der Absender überprüft die ausstellende Installation über die authentifizierte Netron-Verbindung, bevor der verschlüsselte Graph gesendet wird. Jede Seite prüft ihre eigene Projektregistrierung.
4. **Empfangender Administrator.** Verwenden Sie das ursprüngliche Angebot mit **Eingehende Übertragung prüfen** und anschließend **Empfangenen Entwurf öffnen**. Das Ziel speichert einen inaktiven Entwurf zusammen mit seinem Beleg. Zeigen Sie eine Vorschau des Graphen an und genehmigen Sie die Aktivierung separat unter einer lokalen Sitzung. Jeder Controller kann seine eigene Kopie nun unabhängig bearbeiten und betreiben.

Falls die Antwort verloren geht, öffnen Sie den ursprünglichen gespeicherten Flow erneut, wählen denselben Knoten aus, fügen die ursprüngliche Einladung ein und wählen **Beleg prüfen**. Sobald eine Übertragung akzeptiert wurde, gibt sie über Neustarts, den Ablauf der Einladung und spätere Bearbeitungen hinweg ihre erste Zielentwurfs-ID und Revision zurück. Ist die Zustellung noch unbestätigt, bewahren Sie die ursprüngliche Einladung für die nächste Prüfung auf. Eine widerrufene oder ungenutzt abgelaufene Einladung erfordert ein neues Angebot.

## Workflows und ihre aktuellen Grenzen {#the-everyday-experience}

| Workflow | Verfügbar in 0.4.15 | Was noch implementiert werden muss |
| --- | --- | --- |
| Ein Projekt starten | Anforderungen besprechen, Dateien und Abhängigkeiten des Starters prüfen und die Erstellung in Projekte genehmigen | Agenten-Bearbeitungen in einem isolierten Checkout mit unabhängiger Abnahme |
| Ein bestehendes Projekt ändern | Dessen Studio-Raum öffnen, ausgewählten Text anhängen, einen Reviewer zuweisen und das Ergebnis festhalten | Anwenden eines vom Agenten vorgeschlagenen Patches auf den Arbeitsbaum |
| Eine Operation automatisieren | Einen Graphen zeichnen, eine Vorschau eines Beispiels anzeigen, die Revision prüfen und Zustellbelege verfolgen | Bearbeiten und Aktivieren des Graphen eines anderen Controllers aus demselben Editor |
| Ein Mesh beobachten | Einen registrierten Knoten und Mount auswählen, freien Speicherplatz beobachten und Lücken nach einer Wiederverbindung prüfen | Erneutes Abspielen von Messwerten, die vom Monitoring-Controller nie empfangen wurden |
| Vom Telefon aus arbeiten | Die responsive Console nutzen, um Aufgaben zu verfolgen und Vorschläge zu prüfen | Native mobile Clients und autorisierte Geräteoperationen |

## Grundlagen und verbleibende Arbeit {#implementation-baseline}

Geprüft gegen [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
und [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
am 16. November 2026. Die Tabelle beschreibt diese historische Implementierung. Die obigen Anleitungen beschreiben die anschließend veröffentlichten Team-Räume, das auf einen Turn begrenzte MCP und den persistenten Flow-Posteingang.

| Bestehende Implementierung | Wiederverwendung | Lücke vor Veröffentlichung dieses Designs |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) und Xec Pipeline | Graph-Validierung, Ausführung, Abbruch, Revisionsprüfungen und Ausführungsdatensätze | Nur manuelle Trigger; ein Neustart markiert unvollendete Arbeit als unterbrochen; keine dauerhafte Engine für beliebige Workflows |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Datenweitergabe, Abhängigkeitsreihenfolge und eigene Befehls-Scopes | Der Task-Status wird im Speicher gehalten; JavaScript-Callbacks sind nicht automatisch erneut abspielbar |
| Omnitron Release- und Backup-Operationen | Begrenzte Pläne, Artefakt-Identitäten, ausgewählte Operationsjournale und Abgleich | Kein universeller Exactly-once-Vertrag für beliebige externe Effekte |
| Netron, Titan und Access | Kommunikations-, Lifecycle-, Principal- und Policy-Primitive | Auf einen Lauf begrenzte Agenten-Delegation und Durchsetzung an jeder Tool-Grenze |
| [MCP-Bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Bestehende lokale Operator-Tools | Protokoll-Lebenszyklus, Validierung, Abbruch und begrenzte Nebenläufigkeit müssen vor dem Einsatz als eingeschränkter Agenten-Broker qualifiziert werden |
| Prism und Lumen | Gemeinsame UI, interaktive Dokumentation, lokale Suche und statische Veröffentlichung | Native mobile Renderer und visuelles Authoring für zusätzliche Workflow-Operationen |

Die MCP-Bridge in dieser Revision kündigt ein festes älteres Protokoll und eine Version an, sendet
die Initialisierungsbenachrichtigung selbst und ignoriert Abbruchbenachrichtigungen.
Der bestehende lokale Operator-Zugriff darf nicht als Sandbox-Agenten-Identität
dargestellt werden. Das [Agenten-Sicherheitsdesign](./agents.md) bleibt maßgeblich für
Delegation und Isolation; dieses Dokument ergänzt Erstellungs-, Föderations- und Workflow-Semantik,
ohne ein zweites Berechtigungssystem zu definieren.

## Referenzen für Koordination und Automatisierung {#reference-systems}

| Referenz | Nützliche Design-Impulse | Omnitron-Entscheidung |
| --- | --- | --- |
| [T3-Code-Architektur](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Serverseitig verwaltete Workspaces, geteilter Client-Zustand, transaktionale Intent- und Effect-Verarbeitung | Diese Grenzen beibehalten; Netron/Titan und das bestehende Operationsmodell verwenden |
| [T3-Verbindungs-Runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Ein Verbindungslebenszyklus pro Umgebung; Transportzustand von Datenaktualität trennen | Geteilte Synchronisation in die Netron-Client-Schicht legen, nicht in einzelne Views |
| [Impeccable](https://impeccable.style/docs/) | Produktkontext, Design-System-Kontext, fokussierte Kritik und deterministische Design-Prüfungen | Integrierte, versionierte Qualitätsleitlinien plus unabhängige Prüfungen; subjektive Kritik bleibt als Einschätzung gekennzeichnet |
| [Claude Code Teams](https://code.claude.com/docs/en/agent-teams) | Eine Leitung, benannte Teammitglieder, eine Aufgabenliste und adressierte Nachrichten | Jedes Raummitglied kann einen anderen lokalen Adapter und eine eigene Provider-Konversation verwenden |
| [OpenAI-Agentenorchestrierung](https://openai.github.io/openai-agents-python/multi_agent/) | Ein Manager kann die Verantwortung behalten, während Spezialisten arbeiten | Ergebnisse einer Auftragsgruppe in einem Follow-up für dieselbe Leitung sammeln |
| [AutoGen Selector Teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) und [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rollenauswahl und explizite Beendigung | Teilnahme an verifizierte Kataloge binden und untergeordnete Arbeit pro Operator-Anfrage begrenzen |
| [Node-RED-Konzepte](https://nodered.org/docs/user-guide/concepts) | Nachrichtengetriebene Flows, wiederverwendbare Subflows und verständliche Komposition | Typisierte Ports sowie explizite Persistenz-, Backpressure- und Effect-Policy |
| [n8n Queue Mode](https://docs.n8n.io/hosting/scaling/queue-mode/) | Ingress, eingereihte Arbeit und Worker trennen | Begrenzte Projekt-Queues und explizite Admission; Ausführung verbleibt in Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Explizite Agent-Schritte, Flow-Zustand und menschliche Entscheidungen | Agent-Schritte nutzen denselben Task-Vertrag und Verifier wie andere Einstiegspunkte |
| [Temporal-Ausführung](https://docs.temporal.io/workflow-execution) und [Restate-Actions](https://docs.restate.dev/foundations/actions) | Langlebige (durable) Zustandsübergänge und protokollierte externe Ergebnisse | Explizite Durability-Semantik übernehmen, ohne stillschweigend einen weiteren Execution-Service hinzuzufügen |

T3 Code verfügt über echte [mobile Expo/React-Native-Clients](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
und eine [Electron-Desktop-Shell](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Die dortige [Produktanalytik](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
und die [Dateisystemgrenze des Server-Accounts](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
sind nicht die hier vorgeschlagenen Standardvorgaben. Der Agent-Workspace von Omnitron muss vom Controller-Account und anderen Projekten isoliert sein. Für dieses Design ist kein externer Analytics-Dienst erforderlich.

Dies sind Referenzstudien, keine zur Übernahme ausgewählten Abhängigkeiten. T3 Code steht unter der [MIT-Lizenz](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
Für wiederverwendetes Material gelten die [Apache-2.0-Lizenz](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
und die Hinweise von Impeccable. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
und [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) weisen Lizenzgrenzen auf, die sich je nach Komponente unterscheiden. Jede Wiederverwendung von Code erfordert eine dateispezifische Lizenzprüfung und den Erhalt der Lizenzhinweise.

## Ein einziger Ausführungspfad {#one-execution-path}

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

| Schicht | Einzige Zuständigkeit |
| --- | --- |
| Netron | Typisierter Transport, authentifizierte Anfragen, Subscriptions und Backpressure; externe Protokolle werden am Rand adaptiert |
| Titan und Access | Service-Lebenszyklus, Principal-Weitergabe und gemeinsame Policy-Auswertung |
| Xec Core/Ops | Ausführungs-Scopes, Abbruch, Targets, Graph-Validierung und wiederverwendbare Workflow-Ausführungsprimitive |
| Omnitron | Projekte, Placement, Task-Admission, langlebige Orchestrierung, Operationsbelege und domänenspezifische Abstimmung |
| Prism | Konsistente Workbench-Steuerelemente, Graph-Bearbeitung, Review-Oberflächen, Barrierefreiheit und gemeinsame Design-Tokens |
| Lumen | Versionierte Dokumentation für Menschen und Agenten, Beispiele sowie Engineering-Leitlinien |
| Kysera/Titan Database | Transaktionale Repositories und Schema-Evolution; keine Ad-hoc-Zweitpersistenzschicht |

Belassen Sie deterministische Graph-Operationen und portable Task-Semantik in Xec.
Omnitron stellt dieser Engine Persistenz-, Principal- und Ressourcen-Adapter zur Verfügung.
Implementieren Sie nicht einen Retry-Scheduler für die Canvas-Oberfläche, einen weiteren für Agenten und einen dritten für die CLI. Interpretieren Sie ein beliebiges Xec-Skript nicht als sicher wiederholbaren Workflow: Es handelt sich um eine explizite Aktivität mit deklarierten Effects.

## Task, Run, Attempt und Effect {#task-run-attempt-and-effect}

Ein **Task** besitzt das gewünschte Ergebnis und den Abnahmevertrag. Ein **Run** fixiert einen Plan, einen Quell-Snapshot, eine Policy und ein Budget. Ein **Attempt** ist eine einzelne Ausführung eines Schritts. Ein **Effect** identifiziert eine beabsichtigte externe Änderung über Retries hinweg.
Eine Provider-Konversation ist einem Run zugeordnet; sie ist nicht der maßgebliche Run-Zustand.

Persistieren Sie Befehlsdeduplizierung, Prüfungen auf die erwartete Revision, Zustandsübergang und Outbox-Intent in einer einzigen Transaktion. Ein Worker beansprucht ein Outbox-Element unter einem Lease und einer Fencing-Generation. Ein doppelter Befehl mit demselben Actor-Scope und Payload-Digest liefert seinen ursprünglichen Beleg zurück; dieselbe ID mit einer anderen Payload wird abgelehnt. Führen Sie innerhalb dieser Transaktion niemals externe I/O aus.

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

Ein angeforderter Abbruch ist noch kein abgeschlossener Abbruch. Eine Kompensation ist eine neue, autorisierte Operation mit eigenem Ergebnis; sie löscht die ursprüngliche Historie nicht. Das Wiederherstellen von Quellcode macht keine E-Mail, keine Zahlung und keine Datenbankmigration rückgängig. Die Wiederherstellung muss den Beleg des Empfängers prüfen, bevor ein unbestätigter Effect erneut versucht wird. Ohne Unterstützung für Idempotenz oder Reconciliation halten Sie für eine Entscheidung an, statt Exactly-once-Ausführung zu versprechen.

## Langlebige Datensätze und Protokollgrenzen {#durable-records}

Bei den folgenden Einträgen handelt es sich um vorgeschlagene semantische Datensätze, noch nicht um exportierte SDK-Typen. Definieren Sie Runtime-Schemas einmalig und leiten Sie daraus TypeScript-DTOs, CLI-Formulare, Console-Formulare und externe Protokoll-Adapter ab.

| Datensatz | Erforderliche Identität und Bindungen |
| --- | --- |
| Task-Vertrag | Task-ID, verantwortlicher Principal, Anforderungsrevision, Abnahmerevision, Workspace und Daten-Policy |
| Run-Plan | Run-ID, Task-Revision, Quell-/Artefakt-Digests, typisierte Schritte, Targets, Policy-Revision und Budget-Reservierung |
| Grant | Aussteller, Subjekt, Zielgruppe, übergeordnete Delegation, erlaubte Operationen/Ressourcen, Ablaufzeitpunkt und Widerrufs-Generation |
| Entscheidung | Plan-Digest, Akteur, Entscheidung, Ablaufzeitpunkt, Einmal-Nonce und erforderliche Funktionstrennung |
| Effect-Intent | Run-/Step-/Attempt-IDs, stabile Effect-ID, Empfänger, Eingabe-Digest und Replay-Klasse |
| Receipt | Effect-ID, Empfängeridentität, Autoritäts-Generation, beobachtetes Ergebnis und Evidenz-Referenzen |
| Event | Stream-ID, geordnete Sequenz, Schema-Version, Causation-/Correlation-IDs und begrenzte Payload-Referenz |
| Evidenz | Kriteriums-ID, Verifier-Identität/-Version, Artefakt-/Umgebungs-Digests, Ergebnis, Vollständigkeit und aufbewahrte Artefakt-Referenzen |

Ein Receipt kann nicht mehr belegen, als sein Empfänger beobachtet hat. Verwenden Sie eindeutige Ergebnisse für accepted, started, succeeded, failed, cancelled und unconfirmed. Fassen Sie ein Timeout oder eine verlorene Antwort niemals als fehlgeschlagen ohne Wirkung zusammen. Serialisierte Ganzzahlen, Zeiteinheiten und fehlende oder unbekannte Felder verfügen über explizite Schemas. Bewahren Sie strukturierte Fehler und begrenzte Diagnosedaten auf, ohne Secrets an den Client zu senden.

Das initiale Protokoll benötigt die Operationen Inspect, Validate, Prepare, Admit, Observe, Cancel, Reconcile und Compensate. Nur-Lese-Methoden starten keine Arbeit.
Prepare liefert die genauen Effects und ungelösten Anforderungen zurück. Admit vergleicht den geprüften Digest atomar mit den aktuell relevanten Revisionen. Reconcile fragt die bestehende Operation ab; es erstellt nicht heimlich einen weiteren Run.

Persistieren Sie Task-/Run-Zustand, Entscheidungen, Befehlsbelege und ausstehende Effects über die bestehende Datenbankabstraktion. Ressourcen-Leases und Eindeutigkeitsbeschränkungen schützen gleichzeitige Admission. Halten Sie große Logs, Medien und Artefakte aus den Hot-State-Zeilen fern; speichern Sie kontrollierte Referenzen mit Aufbewahrungs- und Zugriffs-Metadaten.
Die Budget-Reservierung erfolgt transaktional über den gesamten Task-Baum hinweg und wird bei bestätigtem Abschluss zurückgegeben, nicht anhand der Schätzung eines Agenten. Reservieren Sie Kapazität für Recovery und Diagnostik, damit überlastete Worker ihren eigenen Abbruch nicht blockieren können.

Subscriptions setzen an einer pro-Stream-Sequenz wieder auf und verfügen über begrenzte Puffer.
Wenn die Historie kompaktiert wurde, geben Sie eine explizite Snapshot-Grenze zurück; ein Client darf ein unvollständiges Replay nicht in eine neuere Projektion zusammenführen. Datenbank-Backups, Wiederherstellungen und Historien-Kompaktierung müssen aktive Grants, ausstehende Effects und die Befehlsdeduplizierung für ihren zugesicherten Aufbewahrungszeitraum erhalten.

## Visuelle Programme und Quellcode sind dasselbe Artefakt {#visual-programs-and-source}

Verwenden Sie eine einzige versionierte, schema-validierte Zwischendarstellung für das portable Workflow-Subset. Sie enthält stabile Knoten-IDs, typisierte Eingabe-/Ausgabe-Ports, Abhängigkeitskanten, Effect-Klasse, Zielreferenzen, Timeouts, Retry- und Kompensations-Policy, Artefakt-Versionen und begrenzte Ressourcenanforderungen.
Canvas-Koordinaten sind Darstellungs-Metadaten, keine ausführbare Bedeutung.

Eine generierte TypeScript-Deklaration dieses Subsets und der visuelle Editor müssen verlustfrei über dieselbe Darstellung hin und zurück konvertiert werden können, ohne Semantik zu verlieren. Beliebiger TypeScript-Code bleibt eine fixierte Code-Aktivität mit expliziten Ein- und Ausgaben; er wird nicht stillschweigend in einen bearbeitbaren Graphen dekompiliert. Nicht unterstützte Konstrukte werden als solche angezeigt und niemals angenähert.

Initiale Knoten: Input, typisierte Transformation, Verzweigung, begrenztes paralleles Map, Xec-Task, Netron-Operation, Agent-Task, Verifizierung, menschliche Entscheidung, Timer und Output.
Schleifen erfordern ein Iterations- oder Zeitbudget. Join-Semantik unterscheidet zwischen allen, dem ersten erfolgreichen und Quorum-Ergebnissen. Fehler- und Abbruchkanten sind explizit. Secrets verwenden serverseitig aufgelöste Referenzen, niemals Canvas-Textfelder.

Eine Flow-Revision ist nach erfolgter Admission unveränderlich. Eine Bearbeitung erstellt eine neue Revision.
Aktive Runs behalten ihre fixierte Definition. Das Upgrade oder die Migration eines wartenden Runs ist eine geprüfte Operation mit Kompatibilitätsprüfungen des Zustandsschemas. Künftige Cron-, Webhook- und Event-Trigger erfordern vor der Freigabe langlebige Cursor, Deduplizierung, Misfire-Policy, Zeitzonen-/Sommerzeit-Verhalten und Überlastbehandlung.

Der Editor bietet eine per Tastatur zugängliche Schrittliste, die dem Canvas entspricht, typisierte Verbindungsfehler, Undo/Redo, lesbare Diffs und Evidenz pro Schritt.
Große Graphen laden Details bei Bedarf nach. Mobilgeräte inspizieren und steuern Runs zunächst nur; ein kleiner Bildschirm wird nicht gezwungen, einen Desktop-Canvas nachzubilden.

Das [Design der Automatisierungs-Runtime](./workflow-runtime.md) spezifiziert Daten- und Steuerungssemantik, Connector-Verträge, Scheduling, Debugging sowie vergleichende Abnahmeszenarien für diese gemeinsame Darstellung.

## Agentenföderation folgt menschlicher Autorität {#agent-federation}

Jede Aufgabe hat einen verantwortlichen Menschen oder einen explizit verwalteten Service Principal. Ein Agent kann eine Unteraufgabe nur innerhalb einer delegierbaren Berechtigung erstellen. Die Unteraufgabe erhält die Schnittmenge aus aktueller übergeordneter Autorität, Projektrichtlinie, zulässigen Zielen, Ausführungsumfang, Ablaufzeit und verbleibendem Budget. Delegation kann weder Berechtigungen erweitern noch Budgets zurücksetzen oder die Herkunftslinie verschleiern.

Jede Vertrauensdomäne validiert ihre eigene Zulassung. Signierte Nachrichten binden Absender, Empfänger, Aufgaben-/Lauf-IDs, Payload-Digest, Nonce und Ablaufzeit. Die Fähigkeitsankündigung eines entfernten Knotens beschreibt lediglich Kompatibilität; sie ist keine Zugriffsberechtigung. Eingebundene Knoten pinnen die Identität und gewährleisten Replay-Schutz. Das Verhalten bei Widerruf und Netzwerkpartitionierung ist explizit festgelegt: Neue Mutationen erfordern eine aktuell gültige Autorität; bereits zugelassene Effekte erfordern eine begrenzte Eindämmung.

Nebenläufigkeit gilt jeweils pro Workspace, Stack oder sonstiger betroffener Ressource. Unabhängige Projekte schreiten parallel voran. Zwei Agenten können nicht gleichzeitig widersprüchliche Revisionen desselben Projekts hochstufen. Sperren müssen konsistent geordnet werden und beim Commit Compare-and-Set verwenden; Warteschlangenkonflikte müssen sichtbar sein. Ein hängendes Projekt darf keine flottenweite Release-Sperre blockieren.

MCP stellt Werkzeuge bereit, [ACP](https://agentclientprotocol.com/get-started/introduction) bindet Coding-Agenten an und [A2A](https://a2a-protocol.org/latest/specification/) kann externe Aufgaben-Interoperabilität bieten. Sie terminieren an einem richtlinienbewussten Adapter. Die interne Kommunikation bleibt Netron. Provider-Token, Transportsitzungen und Omnitron-Capabilities sind getrennte Anmeldeinformationen; keine davon wird als Ersatz für eine andere durchgereicht.

## Datenschutz gilt an jeder Grenze {#privacy-on-each-edge}

Quellcode, Logs, Screenshots, Modellkontext und generierte Artefakte tragen einen Eigentümer, eine Klassifizierung und zulässige Ziele. Dieselbe Richtlinie gilt für Modellaufrufe, Agentendelegation, Artefakt-Uploads, Vorschauen und Support-Exporte. Abgeleitete Zusammenfassungen behalten die Einschränkungen der Quelle bei, sofern nicht ein autorisierter Schwärzungs- oder Deklassifizierungsvorgang eine neue zulässige Form festlegt.

Lokale Modelle und privat gehostete Inferenz sind vollwertige Zielumgebungen. Ein Cloud-Modell ist eine bewusste Egress-Entscheidung, bei der Anbieter, Endpunkt und Inhaltsumfang angezeigt werden. Schlägt ein lokales Modell fehl, wird seine Aufgabe niemals stillschweigend an einen Cloud-Anbieter exportiert. Modellausgaben sind auch bei lokaler Inferenz nicht vertrauenswürdig.

Agenten-Worker erhalten einen eingegrenzten Workspace und vermittelte Werkzeuge, nicht den Unix-Socket des Daemons, den Docker-Socket, das Home-Verzeichnis des Hosts oder den vererbten Credential-Store. Uneingeschränkter Shell-Zugriff unter dem Controller-Konto unterläuft logische Projektberechtigungen. Unterbinden Sie Host-Mounts und nicht deklarierten Egress in der tatsächlichen Worker-Umgebung; testen Sie Ausbruchspfade über Symlinks, Kindprozesse und das Netzwerk. Die Unterstützung für Betriebssystem- und Container-Isolation muss je Plattform ausgewiesen werden.

## Web, Desktop und Mobilgeräte {#clients-and-devices}

Teilen Sie Protokollschemas, Synchronisation, normalisierten Domänenzustand, Befehls-IDs und Fehlersemantik. Geben Sie jeder Umgebung genau einen Verbindungsverantwortlichen mit begrenzten Wiederholungsversuchen sowie Replay-/Snapshot-Wiederherstellung. Clients zeigen Verbindungszustand und Datenaktualität getrennt an. Ein Umgebungswechsel fällt niemals stillschweigend auf einen anderen Knoten zurück.

Web und Desktop nutzen Prism/MUI. Ein nativer mobiler Renderer muss die Tokens und Interaktionsverträge von Prism teilen und dabei native Plattform-Steuerelemente verwenden; die DOM-Komponenten von MUI sind keine React-Native-Komponenten. Extrahieren Sie gemeinsames Verhalten, bevor Sie einen separaten Renderer erstellen. Bewerten Sie die Desktop-Shell anhand gemessener Startzeit-, Speicher-, Update- und Sandbox-Anforderungen, statt sie aus Branding-Gründen auszuwählen.

Serverseitige Läufe überdauern das Schließen oder den Ruhemodus des Clients. Offline-Clients können gekennzeichneten zwischengespeicherten Zustand lesen und Entwürfe bearbeiten. Destruktive Befehle werden nicht stillschweigend für eine spätere Ausführung in die Warteschlange gestellt. Eine Freigabe von einem Mobiltelefon aus revalidiert auf dem Server den exakten Plan-Digest, die Zielrevision, die Autorität des Aufrufers und die Ablaufzeit.

Benachrichtigungen enthalten eine opake Ereignisreferenz, keinen Quellcode und keine Geheimnisse. Natives Push über APNs/FCM führt Plattformdienste und eine Offenlegung von Metadaten ein; machen Sie es optional und beschreiben Sie diese Grenze. Private Deployments können Vordergrund-Abonnements oder eine explizit konfigurierte private Benachrichtigungsroute nutzen.

**Die Verwaltung eines Mobilgeräts** unterscheidet sich von der **Nutzung eines mobilen Clients**. Die Registrierung und ein Geräte-Fähigkeitsmanifest definieren die zulässigen Operationen. Respektieren Sie Betriebssystemberechtigungen und Einwilligungen; die APIs von iOS, Android, Desktop und verwalteten Geräten bieten keine identische Kontrolle. Nicht unterstützte Geräteoperationen bleiben nicht verfügbar.

## Geschwindigkeit durch Wiederverwendung von Nachweisen {#speed-through-evidence-reuse}

Qualifikationsnachweise sind nur für genau das Artefakt, den Abhängigkeitsabschluss, die Verifizierer-Version und die relevante Ausführungsumgebung wiederverwendbar, die sie geprüft haben. Speichern Sie diese Identitäten zusammen mit dem Ergebnis und invalidieren Sie nur den betroffenen Abhängigkeitsteilgraphen. Ein veränderlicher Arbeitsbaum ist niemals mit einem versiegelten Artefakt austauschbar. Prüfungen der aktuellen Zielautorität, des ausgewählten Releases und irreversibler Effekte bleiben bei der Zulassung aktuell.

Einmal bauen; inhaltsadressierte Artefakte übertragen; verifizierte installierte Abschlüsse wiederverwenden; wiederholte Scans und Abhängigkeitskopien vermeiden. Planen Sie Backup-Aufgaben anhand der tatsächlichen Datenmutation und des erforderlichen Wiederherstellungspunkts. Behalten Sie deren Aktualitäts- und Konsistenzrichtlinie bei; deaktivieren Sie keine Backups, um ein Latenzziel zu erreichen. Stellen Sie den Kandidaten vor jeder Dienstunterbrechung bereit.

Vorgeschlagenes Benchmark-Profil: ein lokaler Controller, zehn unabhängige Projekte, 100 wartende Läufe, zehn aktive Worker, 10.000 aufbewahrte Operationsdatensätze, lokale SSD sowie getrennt gemessene LAN-/WAN-Pfade. Anfängliche Zielwerte, keine aktuellen Zusicherungen:

| Messung | Akzeptanzziel |
| --- | --- |
| Lokal zwischengespeichertes `--help` / `--version` | p95 unter 100 ms; kein Scan von Controller oder Paketbaum |
| Zulassung einer vorbereiteten lokalen Operation | p95 unter 250 ms, ohne explizit erforderliche menschliche Eingabe |
| UI-Reaktion auf lokale Eingabe | p95 unter 100 ms; Stream-Verarbeitung darf Interaktionen nicht blockieren |
| Wiederverbindung und Herstellen der Aktualität im LAN | p95 unter 2 s bei begrenzten Snapshot-Größen |
| Störung zwischen unabhängigen Projekten | Ein blockierter Lauf fügt unbeteiligter Zulassung keine globale Serialisierung hinzu |
| Qualifiziertes kleines Release, vom installierten Kandidaten bis zur Knotenakzeptanz | Ziel 1–5 Minuten, mit getrennten Zeitmessungen für Backup, Übertragung und Neustart |

Weisen Sie Kalt- und Warmmessungen, Payload-Größen, Hardware, Fehlschläge und Zeitüberschreitungen aus. Schließen Sie fehlgeschlagene Läufe nicht aus und verlagern Sie vorbereitende Arbeiten nicht aus dem gemessenen Pfad, um künstlich eine Verbesserung darzustellen.

## Fehler- und Kompatibilitätsregeln {#failure-and-compatibility}

| Situation | Erforderliches Verhalten |
| --- | --- |
| Worker fällt vor der Übernahme aus | Ein anderer berechtigter Worker darf den unveränderten Intent übernehmen |
| Worker fällt nach der Zuteilung aus | Lease abriegeln (Fencing); vor einer erneuten Zuteilung die stabile Effekt-ID abgleichen |
| Controller kann Zulassung nicht committen | Aus dieser nicht committeten Anfrage darf kein Effekt gestartet werden |
| Datenbank wird während der Arbeit nicht verfügbar | Keine neuen Mutationen zulassen; beobachtete Ergebnisse für den Abgleich aufbewahren, ohne Erfolg zu fingieren |
| Ein Knoten wird partitioniert | Bereits zugelassene Arbeit begrenzen; denselben nicht-idempotenten Effekt nicht ohne Abriegelung des ursprünglichen Empfängers auf einen anderen Knoten übertragen |
| Client oder Modell verliert die Verbindung | Servergestützte Arbeit und ihr Budget laufen gemäß Richtlinie weiter; die Wiederherstellung der Transportverbindung erzeugt keine neue Aufgabe |
| Zwei Revisionen konkurrieren um einen Workspace | Eine Revision per Compare-and-Set festschreiben; die andere erhält einen Konflikt mit einer neuen Prüfungsanforderung |
| Runtime oder Schema ändert sich | Unterstützte Verträge und Migrationen vor der Aktivierung prüfen; kompatible Wiederherstellungsartefakte aufbewahren |
| Orakel ändert sich während eines Laufs | Angepinnte Laufkriterien beibehalten; eine neue Akzeptanzrichtlinie erfordert eine explizite neue Auswertung |
| Ein Callback kann nicht sicher fortgesetzt werden | Seinen Effekt als unbestätigt oder unterbrochen markieren und seinen deklarierten Abgleich verwenden; keinen beliebigen Code erneut ausführen |

Fault-Injection-Gates müssen jede Grenze zwischen dauerhaftem Intent, Zuteilung, externem Effekt und Quittungs-Commit abdecken. Führen Sie sie gegen den echten Empfänger und Worker aus, einschließlich verzögerter oder neu geordneter Antworten sowie doppelter Nachrichten. Tests zu projektübergreifender Isolation, Abbruch, Widerruf und Budget müssen ebenfalls unter Nebenläufigkeit laufen. Ein rein auf Mocks basierender Durchlauf reicht nicht aus.

## Implementierungsreihenfolge und Release-Gates {#implementation-order}

1. **Gemeinsame Operationsgrundlage:** MCP-Lebenszyklus und eingeschränkte Identität qualifizieren, Schemas und Quittungen zentralisieren, dauerhaften Effektabgleich und bereichsbezogene Planung hinzufügen. Fault-Injection-Tests gehen dem Schreibzugriff von Agenten voraus.
2. **Projekt-Studio:** Inspektion bestehender Projekte und eine Vorlage für neue Projekte; Adapter für lokale/private Modelle; isolierte Bearbeitung, Vorschau und unabhängige Akzeptanz. Verwenden Sie das [Verifizierungs-Harness](./agent-harness.md) als Ausführungsvertrag.
3. **Visuelle Automatisierung:** denselben portablen Xec-Graphen über Prism bereitstellen; CLI und Canvas erzeugen identische kanonische Revisionen und Ergebnisse.
4. **Föderation:** Empfängerzulassung, Budgetreservierung, Widerruf und Wiederverbindungstests über unabhängige Omnitron-Knoten hinweg hinzufügen. Keine uneingeschränkten entfernten Agenten.
5. **Clients:** zuerst gemeinsamer Web-/Desktop-Zustand, danach native mobile Inspektion, Entscheidungen und Benachrichtigungen; Gerätesteuerung wird je validierter Fähigkeit ausgeliefert.

Jede Stufe liefert einen vollständigen vertikalen Pfad samt Diagnose und Wiederherstellung. Veröffentlichen Sie keine unvollständigen Schaltflächen und verbergen Sie keinen fehlenden Serververtrag hinter einer reinen Client-Prüfung. Bestehende Anwendungsoperationen bleiben verfügbar, während diese Fähigkeiten entwickelt werden.

## Ideen zum Beweisen, keine Slogans zum Ausliefern {#ideas-to-prove}

- **Prüfung nach Konsequenzen:** Zeigen Sie betroffene Ressourcen, Datenziele, Ausfallzeiten und irreversible Effekte vor einer vorgeschlagenen Änderung an. Vergleichen Sie dieses Modell nach der Ausführung mit der tatsächlichen Operationsquittung.
- **Selektive Neuverifizierung:** Führen Sie einen Abhängigkeitsgraphen von Anforderungen über Artefakte bis zu Nachweisen, sodass eine geänderte Invariante genau die Beweise invalidiert, die von ihr abhingen. Testen Sie den Invalidator mit absichtlich ausgelassenen Kanten.
- **Portable Nachweise mit privaten Inhalten:** Ein anderer Knoten kann die Artefaktidentität und Akzeptanzherkunft prüfen, ohne rohen Quellcode oder Logs zu erhalten. Der Zugriff auf den Inhalt des Nachweises erfordert eine separate Berechtigung; Signaturen belegen die Herkunft, nicht die Wahrheit der Behauptung eines böswilligen Verifizierers.
- **Innerhalb einer Grenze verdiente Autonomie:** Wiederholte erfolgreiche Auswertungen können ein enger gefasstes, vorab genehmigtes Playbook empfehlen. Sie verleiht niemals selbstständig neue Autorität, ändert das Orakel nicht und erhöht kein Budget.

Dies sind vorgeschlagene Kombinationen etablierter Verfahren. Ihr Wert muss an einer einfacheren Implementierung gemessen werden; Neuheit und universelle Überlegenheit werden nicht vorausgesetzt.
