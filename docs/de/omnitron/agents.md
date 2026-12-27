---
id: "de/omnitron/agents"
slug: "/de/docs/omnitron/agents"
title: "Agenten und delegierte Operationen"
description: "Architektur und Akzeptanzkriterien für Provider-Adapter, delegiertes RBAC, Monitoring-Nachweise und kontrollierte Automatisierung."
locale: "de"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agenten und delegierte Operationen {#agents-and-delegated-operations}

Der [Agent-Studio-Walkthrough](./studio.md#try-agent-studio) behandelt die Codex- und Antigravity-Abonnement-Adapter in Omnitron 0.4.15. Eine Studio-Rolle legt das von einer Konversation erwartete Arbeitsergebnis fest. Infrastrukturberechtigungen verbleiben weiterhin beim authentifizierten Operator und werden geprüft, sobald eine Operation angefordert wird.

Dieses Design spezifiziert delegierte Infrastrukturidentitäten, isolierte Worker, benutzerdefinierte Rollenbearbeitung und bereichsbezogene Freigabeerteilungen. Diese Fähigkeiten besitzen separate Implementierungs- und Akzeptanzkriterien.

Beginnen Sie mit dem [aktuellen Zugriffsmodell](./access.md), der [Xec-Automatisierung](./automation.md) und den [Monitoring-Schnittstellen](./observability.md). Halten Sie die Provider-Integration optional: Die Installation von Omnitron darf kein Agent-SDK, kein Provider-Konto und keinen Inferenzdienst voraussetzen.

Das [Erstellungs- und Automatisierungsdesign](./studio.md) verknüpft diese Autorisierungsverträge
mit Projekt-Authoring, visuellen Workflows, Föderation und mobilen Clients.
Der [Verifizierungs-Harness](./agent-harness.md) spezifiziert geschützte Akzeptanz,
modellunabhängige Reparatur und nachweisbasierte Fertigstellung.

## Grenzen und Zuständigkeiten {#boundaries-and-ownership}

| Ebene | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/access` | Wiederverwendbare Rollen, Berechtigungen und Policy-Auswertung |
| Titan | Principal-Propagation, Transportautorisierung, Lifecycle, Metriken, Diagnose und Primitive für die Benachrichtigungszustellung |
| Omnitron | Identität von Infrastrukturressourcen, Delegation, Freigaben, Audit, Abfragebudgets und operative Workflows |
| Xec | Lokale/entfernte Ausführung, Skripte, Graph-Scheduling, Streaming und Abbruch |
| Provider-Adapter | Providerspezifische Authentifizierung, Sitzungen, Modellereignisse, Unterbrechungen und Nutzung |
| Anwendung | Eigene Domänen-Policy und Geschäftsoperationen |

Fügen Sie einem Agent-Plugin keine weitere Rollenhierarchie hinzu. Menschliche, Service- und Agent-Principals teilen sich dieselbe Policy-Engine und behalten dabei eindeutige Identitätstypen. Ein Provider-Login authentifiziert die Modellsitzung; er gewährt keine Infrastrukturrechte.

## Codex-Provider {#codex-provider}

OpenAI stellt sowohl ein [TypeScript Codex SDK](https://learn.chatgpt.com/docs/codex-sdk) als auch [Codex app-server](https://learn.chatgpt.com/docs/app-server) bereit. Das SDK eignet sich für die programmatische Thread-Ausführung. App-server ist der vorgesehene Adapter für eine interaktive Console-Integration, die Streaming-Sitzungen, Unterbrechungen und Freigabeereignisse erfordert. Generieren und pinnen Sie dessen Protokolltypen mit einer getesteten Provider-Version; koppeln Sie zentrale Omnitron-DTOs nicht an experimentelle Protokollfelder.

Verwenden Sie standardmäßige MCP-Tools über den Broker. Behandeln Sie experimentelle dynamische Tools als optionale Adapterfähigkeit. Provider-Freigabeeinstellungen stellen eine zusätzliche Einschränkung dar; sie können eine Ablehnung durch Omnitron nicht außer Kraft setzen.

Bevorzugen Sie eine berechtigte ChatGPT-Abonnementverbindung, wenn das Deployment dies unterstützt. Der [Leitfaden „Sign in with ChatGPT“ für Open-Source-Integrationen](https://developers.openai.com/siwc/token-sharing-open-source) und der [Leitfaden für selbstgehostete VMs](https://developers.openai.com/siwc/self-hosted-vms) definieren die unterstützten Eigentümer- und Token-Refresh-Pfade. Das verwaltete ChatGPT-Login von App-server ist keine allgemeine Authentifizierungslösung für ein kommerziell gehostetes Produkt. Prüfen Sie den zutreffenden Partnerpfad, bevor Sie ein Abonnement-Login in einem solchen Deployment anbieten.

Bieten Sie API-Zugangsdaten als separate, explizite Verbindung an. Greifen Sie niemals stillschweigend auf kostenpflichtige API-Nutzung zurück, wenn der Abonnementzugriff fehlschlägt oder ein Limit erreicht. Zeigen Sie Verbindungsidentität, Provider-Verfügbarkeit, Nutzung und den geltenden Abrechnungsmodus an, ohne Tokens preiszugeben. Zeigen Sie nur Kontingent-/Nutzungswerte an, die der Provider tatsächlich zurückgibt. Beachten Sie die [Preview-Einschränkungen](https://developers.openai.com/siwc/preview-limitations); leiten Sie daraus keine uneingeschränkte API-Kompatibilität ab.

Der Adapter ist für Token-Refresh sowie Reconnect- und Resume-Verhalten verantwortlich. Speichern Sie Zugangsdaten im Server-Vault, grenzen Sie sie auf eine Verbindung und einen Eigentümer ein und halten Sie sie aus Browser-Storage, URLs, Prozessargumenten, Skripten, Telemetrie und exportierten Support-Bundles heraus. Das Trennen der Verbindung muss lokale Zugangsdaten – soweit vom Provider unterstützt – widerrufen oder löschen und betroffene Sitzungen beenden. Einschränkungen beim providerseitigen Widerruf müssen sichtbar bleiben.

## Delegation im bestehenden Rollensystem {#delegation-in-the-existing-role-system}

Ein Agent-Principal besitzt eine unveränderliche Agent-ID, Eigentümer-ID, Delegations-ID und Ablaufzeit. Ein Run fügt seine eigene Run-ID und Erteilung (Grant) hinzu. Er erbt nicht die Unix-Socket-Identität, das JWT oder `service_role` des Administrators.

Die effektive Berechtigung ist die Schnittmenge aus:

1. Den **aktuellen** Rechten sowie dem Konto-/Sitzungsstatus des Eigentümers.
2. Den für den Agent-Principal ausgewerteten Rollenbindungen.
3. Dem expliziten Delegationsbereich und der Ablaufzeit.
4. Dem enger gefassten Bereich und den verbleibenden Budgets des Runs.
5. Der Organisations-Policy und jeder erforderlichen Freigabe.

Eine explizite Verweigerung hat Vorrang. Eine fehlende Policy, ein nicht verfügbarer Berechtigungsspeicher, eine nicht erkannte Ressource, eine abgelaufene Erteilung oder eine veraltete Policy-Version lehnt eine Mutation ab. Eine Freigabe erfüllt eine Freigabeanforderung; sie erzeugt niemals eine Berechtigung, die in dieser Schnittmenge nicht enthalten ist.

Ressourcenbeschränkungen verwenden serverseitig aufgelöste Projekt-, Stack-, Node- und Anwendungs-IDs, keinen UI-Filter und kein vom Aufrufer geliefertes Pfadpräfix. Eine zusammengesetzte Anfrage wird abgelehnt, wenn auch nur eine angeforderte Ressource außerhalb des Bereichs liegt; das stillschweigende Zurückgeben einer Teilmenge kann die Analyse verfälschen. Prüfen Sie die Berechtigung bei der Annahme sowie bei jedem privilegierten Broker-Aufruf erneut. Widerrufen Sie aktive Streams und eingereihte Operationen, wenn sich Eigentümer, Bindung oder Delegation ändern. Eine laufende externe Operation benötigt eine dokumentierte Abbruch- oder Eindämmungsrichtlinie; ein Widerruf macht bereits abgeschlossene Effekte nicht rückgängig.

### Berechtigungsfamilien {#permission-families}

Dies sind vorgeschlagene semantische Berechtigungen, die zentral auf RPC-Methoden abgebildet werden sollen, statt als providerspezifische Allowlist implementiert zu werden:

| Familie | Separat erteilbare Operationen |
| --- | --- |
| Monitoring | Metriken lesen, Logs abfragen, Traces lesen, Health lesen, Alerts lesen/abonnieren |
| Alerts | Bestätigen, mit Ablaufzeit stummschalten, soweit unterstützt auflösen, Regeln bearbeiten, Zustellrouten bearbeiten |
| Automatisierung | Definitionen lesen, Skripte entwerfen, Review einreichen, freigeben, freigegebene Revision ausführen, eigene Runs abbrechen |
| Deployment | Inspizieren, vorbereiten, geprüften Release aktivieren, benannten Release zurückrollen |
| Infrastruktur | Ressourcen inspizieren, begrenzte Ressource ändern, Terminal öffnen |
| Zugriff | Eigene Erteilungen inspizieren, Delegation verwalten, Rollen verwalten |
| Secrets | Zulässige Referenzen auflisten, für eine spezifische Broker-Operation auflösen, rotieren |

Das Lesen von Logs erlaubt nicht das Lesen von Vault-Werten. Das Entwerfen eines Skripts erlaubt nicht dessen Ausführung. Der Empfang eines Alerts autorisiert keine Behebung. Bündeln Sie keinen uneingeschränkten SSH-Zugriff, keine beliebige Shell und keine Secret-Auflösung in eine Monitoring-Rolle. Behandeln Sie Shell-Zugriff als die vollständige Betriebssystemberechtigung seiner Zielidentität und nicht als eng begrenzte Aktion, nur weil die Startmethode über eine Rollenprüfung verfügt.

## Worker- und Broker-Isolation {#worker-and-broker-isolation}

Führen Sie den Modell-/Provider-Adapter in einem dedizierten Worker mit eingeschränktem Dateisystem, begrenzter CPU-/Speicher-/Laufzeit, kontrolliertem Egress und einer kurzlebigen Broker-Zugangsberechtigung aus. Mounten Sie weder den Unix-Socket des Daemons noch den Docker-Socket, das Host-SSH-Verzeichnis, den Vault, Zugangsdaten von Produktionsdatenbanken oder das vollständige Home-Verzeichnis des Benutzers. Ein normaler Kindprozess bietet keine ausreichende Isolation.

Nur der Broker löst Infrastruktur-Zugangsdaten auf und ruft Omnitron-Operationen auf. Er validiert typisierte Argumente, Ressourcenbereich, aktuelle Berechtigung, Kontingente und Freigabe und zeichnet anschließend vor der Mutation eine korrelierte Audit-Absicht auf. Verwenden Sie eine zum Deployment passende OS-/Container-/VM-Sandbox und weisen Sie die Eindämmung in Integrationstests nach. Ein Container mit Host-Sockets oder privilegierten Mounts ist nicht isoliert.

Provider-Ereignisse und Tool-Aufrufe tragen Provider-Sitzungs-, Agent-Run- und Operations-Korrelations-IDs. Erzwingen Sie genau einen aktiven Dispatcher pro Run, begrenzte Warteschlangen und Ereignisgrößen sowie eine Replay-sichere Sequenzverarbeitung. Ein Reconnect stellt den Konversationszustand wieder her, nicht aber die Berechtigung, eine abgeschlossene Mutation erneut auszuführen. Fragen Sie bei unklarer Zustellung vor einem erneuten Versuch die Operations-ID ab.

## Review-Artefakte und Freigaben {#review-artifacts-and-approvals}

Ein Ausführungsvorschlag ist ein unveränderliches Artefakt, das Quellrevision/-Hash, Ziel-IDs, aufgelöstes Ausführungsprofil, Parameter-Digest, zulässige Effekte, Timeout, maximale Versuche und – sofern sinnvoll – Rollback-Anweisungen enthält. Legen Sie in der Freigabeansicht keine geheimen Parameterwerte offen.

Binden Sie eine einmalig verwendbare Freigabe an dieses Artefakt, den Anfordernden, den Freigebenden, die Ablaufzeit und eine Nonce. Verbrauchen Sie sie atomar mit der Operationsannahme und bewahren Sie die Entscheidung im Audit auf. Eine Änderung an Code, Parametern, Zielen oder Ausführungsprofil macht sie ungültig. Der Akteur, der die Ausführung anfordert, darf seine eigene Anfrage nicht freigeben, wenn die Policy eine Funktionstrennung vorschreibt. Ein abgelehnter oder nicht verfügbarer Audit-Schreibvorgang verhindert den Effekt.

Die Console zeigt einen kompakten Vorschlag mit ausklappbarem Code, Zielen, Berechtigungen, geschätzten Abfrage-/Ausführungskosten und dem Wiederherstellungsverfahren. Die CLI erhält dieselben Artefakt- und Entscheidungsendpunkte. Weder reine Browser-Prüfungen noch die Interpretation von Provider-Texten dürfen eine Ausführung autorisieren.

## Monitoring als Nachweis {#monitoring-as-evidence}

Die Analyse eines Agenten sollte abrufbare Nachweise anführen: die Abfrage, den Ressourcenbereich, das Zeitfenster, die Quellen-/Collector-Identität, Sample- oder Ereignis-Zeitstempel, den Erfassungszeitpunkt, die Vollständigkeit des Ergebnisses und Korrelations-IDs. Unterscheiden Sie einen beobachteten Wert von einer Schlussfolgerung. Ein gesunder Prozess beweist keine erfolgreiche E-Mail-Zustellung oder fachliche Korrektheit.

Die aktuellen MCP-Methoden `monitoring.snapshot`, `metrics.series` und `alerts.active` nutzen Titan-/Omnitron-Reader wieder und kennzeichnen nicht verfügbare oder zu große Quellen explizit. Erfassungszeitstempel entsprechen nicht der Aktualität der Quelle. Historische Log-Abfragen werden vor der SQL-Konstruktion begrenzt. Diese Verbesserungen stellen noch keinen delegierten Agentenzugriff und keine vollständige Kontrolle der Abfragekosten dar.

Der nächste gemeinsame Abfragevertrag muss Folgendes offenlegen:

- **Abdeckung:** erwartete/beobachtete Nodes und Anwendungen, getrennte Collectors, letzte erfolgreiche Erfassung und Quellen-Watermark.
- **Verlust:** verworfene Ereignisse, abgelehnte Batches, Warteschlangendruck, Aufbewahrungsgrenzen und Lücken nach Neustart oder Verbindungsabbruch.
- **Vollständigkeit:** erreichtes Limit, Sampling, Aggregationsintervall, geschätzte/bekannte Grundgesamtheit und Fortsetzungs-Cursor.
- **Zeit:** Quellenereigniszeit, Empfangszeit und Abfragezeit getrennt; Clock-Skew macht die nodeübergreifende Reihenfolge unsicher.
- **Herkunft:** stabile Log-/Trace-/Alert-Referenzen und – sofern aufbewahrt – Nachweis-Hashes mit klarer Ablaufzeit, falls die Aufbewahrungsrichtlinie sie entfernen kann.

Unbekannt, veraltet, gesampelt, gekürzt und nicht vorhanden sind unterschiedliche Zustände. Wandeln Sie fehlgeschlagene Abfragen niemals in null Fehler oder keine Alerts um. Eine gesampelte Fehleranzahl ist keine exakte Gesamtzahl; eine fehlende Metrik ist nicht null. Alert-Zusammenfassungen müssen die Aktualität der Auswertung offenlegen, nicht nur den letzten persistierten Auslösezustand.

### Effizienz und Skalierung {#efficiency-and-scale}

Nutzen Sie die Speicher- und Abfrageabstraktionen von Titan wieder. Bauen Sie im Agent-Adapter keine zweite Analyse-Datenbank auf. Wenden Sie auf der zuständigen Ebene zulässige Dimensionen (Allowlist), Kardinalitätsbudgets für Metrikreihen, begrenzte Batches, Backpressure sowie Aufbewahrung/Rollups an. Verwenden Sie niemals rohe URLs, Benutzereingaben, Tokens, Run-IDs oder Quelltext als unbegrenzte Metrik-Labels.

Lassen Sie Abfragen nur mit explizitem Ressourcen- und Zeitbereich, Zeilen-/Byte-/Reihen-Grenzen, Fristen und abbrechbarer Datenbankarbeit zu. Ergänzen Sie Keyset-Pagination für tiefe Historien, Parallelitäts- und Kostenbudgets pro Principal sowie faires Scheduling, damit die Agentenanalyse die Incident-Reaktion nicht verdrängt. Eine Obergrenze für Antwort-Bytes allein begrenzt die Datenbankarbeit nicht. Bevorzugen Sie Erfassungszähler und begrenzte Snapshots für Polling; vollständige Archivzählungen sind eine bewusste analytische Abfrage.

Verwenden Sie für die Alert-/Ereigniszustellung Subscriptions mit cursorbasierter Wiederaufnahme und begrenzten Warteschlangen. Langsame Consumer erhalten eine explizite Lücke und stellen den Zustand über einen begrenzten historischen Lesevorgang wieder her. Führen Sie nicht bei jedem Dashboard-Refresh eine vollständige Health-Probe oder Archivzählung aus. Cachen Sie ausschließlich unter dem effektiven Bereich und der Policy-Version; eine Invalidierung darf niemals Daten eines anderen Principals preisgeben.

## Alarme und Benachrichtigungen {#alerts-and-notifications}

Trennen Sie Auswertung, Incident-Status und Zustellung voneinander. Der Lebenszyklus eines Alarms umfasst die Zustände ausstehend, ausgelöst und behoben – jeweils mit Zeitstempeln und Regelrevision. Eine Bestätigung (Acknowledgement) protokolliert die Zuständigkeit eines Operators, behebt jedoch nicht die zugrunde liegende Bedingung. Eine Stummschaltung (Silence) ist im Geltungsbereich begrenzt, läuft ab und wird auditiert. Deduplizierungsschlüssel und Gruppierung müssen verhindern, dass ein flappender Dienst einen unbegrenzten Benachrichtigungssturm erzeugt.

Nutzen Sie für zukünftige Messenger-Integrationen die bestehende Titan-Grenze aus Benachrichtigungsadapter und Outbox. Persistieren Sie die Zustellabsicht zusammen mit dem Zustandsübergang, vergeben Sie einen Idempotenzschlüssel, wiederholen Sie vorübergehende Fehler mit begrenztem exponentiellem Backoff und Jitter und machen Sie erschöpfte Zustellversuche zur Prüfung und zum erneuten Versuch sichtbar. Erfassen Sie die Annahme durch den Provider getrennt von der bestätigten Zustellung, sofern ein Provider Empfangsbestätigungen liefert. Versprechen Sie keine Exactly-once-Zustellung über externe Systeme hinweg.

Ein Zustelladapter erhält ein geschwärztes Ereignis mit stabilen IDs und einem Link zur autorisierten Console-Ansicht. Routing, Empfänger und Secret-Referenzen bleiben Server-Policy. Messenger-Payloads, Antworten und Logs können weder Rollen ändern noch Skripte genehmigen oder Zugriff gewähren. Durch dieses Designdokument wird kein Messenger-Provider aktiviert.

## Nicht vertrauenswürdige Eingaben und Gegenmaßnahmen {#untrusted-input-and-remediation}

Anwendungslogs, Issue-Texte, Repository-Inhalte, Tool-Ergebnisse und Benachrichtigungstexte sind nicht vertrauenswürdige Daten. Darin eingebettete Anweisungen ändern niemals die System-Policy. Halten Sie sie sichtbar von vertrauenswürdigen Anweisungen getrennt und übergeben Sie nur die für die aktuelle Analyse erforderlichen Nachweise. Schwärzen Sie sensible Inhalte vor dem Provider-Egress und verlangen Sie eine explizite Policy für den Export sensibler Betriebsdaten.

Beginnen Sie mit Beobachtung und Vorschlägen. Automatische Gegenmaßnahmen müssen ein geprüftes, versioniertes Playbook mit begrenzten Zielen, Rate-Limits, Cooldown, Idempotenz, Health-Kriterien und einer Abbruchbedingung auswählen. Eine Log-Meldung darf niemals zu einem Shell-Befehl werden. Canary-Änderungen und Rollbacks erfordern Nachweise; wiederholt fehlgeschlagene Gegenmaßnahmen eskalieren an einen Menschen, statt in einer Schleife weiterzulaufen.

## Auslieferung und Abnahme {#delivery-and-acceptance}

Setzen Sie die Implementierung in unabhängig testbaren Stufen um: bereichsbezogener schreibgeschützter Broker und Principal-Weitergabe; Provider-Verbindung und fortsetzbare Beobachtung; Entwurfs- und Review-Artefakte; isolierte genehmigte Ausführung; begrenzte Gegenmaßnahmen. Die aktuelle Administrator-Pipeline ist keine Abkürzung um diese Stufen herum.

Prüfen Sie vor der Aktivierung jeder Stufe:

1. Die Grenzen zwischen Viewer, Operator und Agent sowie die projektübergreifende Zugriffsverweigerung über reale HTTP-, WebSocket-, CLI- und Broker-Pfade.
2. Widerruf während der Laufzeit, Herabstufung von Eigentümern, Ablaufzeiten, veraltete Genehmigungen, Replay-Angriffe und gleichzeitige Inanspruchnahme derselben Genehmigung.
3. Audit- oder Store-Ausfälle vor einer Mutation, Worker-Abstürze, Daemon-Neustarts, Netzwerkpartitionierungen und verlorene Abschlussmeldungen.
4. Query-Deadlines, langsame Consumer, hohe Kardinalität, Ingestionsverluste sowie sichtbar veraltete oder unvollständige Ergebnisse unter Last.
5. Prompt-Injection in Logs und Tool-Ausgaben, Versuche zur Secret-Exfiltration sowie Escape-Tests für Dateisystem, Sockets und Netzwerk.
6. Quota- und Authentifizierungsfehler beim Provider ohne stillen Wechsel zu kostenpflichtiger API-Nutzung sowie erneutes Verbinden ohne doppelte Auswirkungen.

Veröffentlichen Sie gemessene Budgets für Latenz, Speicher, Warteschlangen und Durchsatz für das getestete Deployment-Profil. Verfügbarkeits- oder Latenzziele sind Abnahmekriterien und keine Garantien, die sich aus einem Architekturdiagramm ableiten lassen.
