---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungs-Workspaces"
description: "Wissenschaftliche Dokumente, Block-Bearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Forschungs-Workspaces {#research-workspaces}

Prism stellt unabhängig kombinierbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Rendern von Markdown, Gleichungen, Diagrammen, indexierten mehrseitigen Artikeln, seitenweisen Vergleichen und exakt quellreferenzierten Zitaten (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Bearbeiten von wissenschaftlichen Blöcken, Tabellen und visuellen LaTeX-Gleichungen mit Live-Netron-Kollaboration (`ResearchCollaboration`, `createNetronResearchTransport`), dauerhaften Offline-Entwürfen (`openResearchDraft`, `listResearchDrafts`), Revisionsverlauf, verankerten Diskussionen und Änderungsvorschlägen |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Entwerfen bedingter mehrstufiger Review-Routen (`createResearchRoute`, `researchRouteError`), Auswerten von Review-Analysen und -Trends (`exportReviewOverview`, `researchReviewMetrics`) sowie Verwalten persönlicher Posteingangsbenachrichtigungen |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspizieren von Entitäten, typisierten Relationen und verschachtelten Nachbarschaften mit fokuserhaltender Navigation und begrenzten Ports |

Importieren Sie für jede Komponente den entsprechenden `styles.css`-Subpfad. Rendern Sie die Komponenten
innerhalb des Prism-Themes Ihrer Anwendung. Schaltflächen, Suchfelder, Einfügedialoge
und Blockmenüs verwenden MUI, sodass Überschreibungen von Anwendungskomponenten und Gebietsschema-Einstellungen
auch im Workspace greifen.

`parseResearchMarkdown` erkennt Inline- und Block-Gleichungen, ohne einen
Gleichungs-Renderer zu laden. Übergeben Sie `sourceProfile="docusaurus"` an `ResearchDocument` oder
`parseResearchMarkdown`, wenn Sie Dokumente rendern, die explizite `{#id}`-Überschriftenanker
und `#fragment`-Links mit Namespace deklarieren (das Standardprofil `'research'`
behandelt Überschriften wörtlich). Leseansicht und Editor rendern über die deklarierte KaTeX-Abhängigkeit
von Prism; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumierende Anwendungen müssen keine
zweite Renderer-Version überschreiben. Diagramme werden bis zu ihrer natürlichen Breite zentriert
und auf schmalen Bildschirmen auf 75 % verkleinert, bevor horizontal gescrollt wird; benutzerdefinierte
Renderer können dieselbe Größenanpassung über `diagramMediaStyle(viewBox, fit)` und
`useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` nutzen.

## Ein einheitliches visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`; die Radien von Editor und Graph stammen aus
`theme.shape.borderRadius`. Überschreiben Sie diese über das
[Prism-Theme](./theme.md), anstatt globales CSS für `button` oder `input` hinzuzufügen.
Die wissenschaftlichen Komponenten stellen außerdem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste Variable steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus
und den Einfügeindikator des Editors. Die Auswahl ändert die Farbe, ohne das Layout
zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben
dieselbe Farbpalette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen eine instanzspezifische Komposition. Beschriftungen von Graph und Editor sind
konfigurierbar; übergeben Sie ein `labels`-Objekt, um die Steuerelemente zu lokalisieren. Der
`renderDetails`-Slot eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen
enthalten, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Sein `onChange`-Callback liefert einen
`ResearchSnapshot`; rufen Sie `getSource()` auf, um den exakten aktuellen Quelltext zu erhalten.
Das imperative `ResearchEditorHandle.getSnapshot()` liest denselben Zustand
einschließlich der zuletzt übermittelten Transaktion. Ersetzen Sie den React-Key, wenn Sie
eine andere Ausgabe laden, oder gleichen Sie einen vorhandenen Entwurf explizit ab, bevor Sie ihn ersetzen.
`readOnly` deaktiviert die Bearbeitung auf der contenteditable-Oberfläche selbst.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument
kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quellblöcke bleiben
erhalten, und eine Änderung der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten.
Relationen verfügen über geordnete Eingangs-/Ausgangs-Ports: Sie werden nicht zu
beliebigen paarweisen Kanten abgeflacht. Die Komponente validiert Referenzen vor der
Projektion und begrenzt die angezeigte Nachbarschaft mit `visibleBudget`.
Ausgelassene Relationen werden explizit gezählt. Das Ziehen ändert visuelle Koordinaten
über `onLayoutChange`; die Wissensrelation selbst wird dadurch nicht verändert.

Kantenrollen werden gemeinsam vermessen und platziert – mit nicht überlappenden Beschriftungsfeldern,
die auch Knotenbegrenzungen ausweichen. Punktierte Führungslinien behalten die Zuordnung zu versetzten
Beschriftungen bei; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth`
konfigurieren Abstände und Zeilenumbruch. Die Einpassung in die Ansicht (Fit-to-View) berücksichtigt die Ausdehnung der Beschriftungen. Ein Klick
auf eine Linie wählt die Relation aus; das Ziehen ändert weiterhin nur Koordinaten.
Beim Erweitern des Graphen öffnet sich ein Vollbilddialog, dessen barrierefreier Name aus
dem sichtbaren Graphtitel (`labels.title`) stammt; durch Drücken von Escape oder „Einklappen“
kehrt der Tastaturfokus zur Inline-Schaltfläche „Erweitern“ (`labels.expand` /
`labels.collapse`) zurück.

Der Host ist für Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung zuständig.
Eine visuelle Auswahl oder eine gerenderte Gleichung stellt kein Beweiszertifikat dar. Stellen Sie
verifizierte Status- und Diagnoseinformationen vom Host über `renderDetails` und
reguläre Prism-Komponenten bereit.

## Gleichungen direkt im Dokument {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen öffnen sich direkt im Dokument. Klicken Sie auf eine Gleichung oder
wechseln Sie mit einer Pfeiltaste in eine angrenzende Inline-Gleichung. `Ctrl/Command + Shift + M`
fügt eine Inline-Gleichung ein. `Escape` oder `Enter` kehrt zum Dokument zurück;
`Shift + Enter` bleibt für MathLive verfügbar. Rand-Pfeiltasten navigieren aus der
Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim
Verlassen einen bearbeitbaren Absatz. Formeländerungen nehmen am
Rückgängig-/Wiederherstellen-Verlauf des Dokuments teil, einschließlich Änderungen aus dem LaTeX-Quellfeld.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` lokalisiert die Host-Steuerelemente; `math.locale` wählt das Gebietsschema von
MathLive aus. MathLive verwendet ein dokumentweites Gebietsschema und eine dokumentweite virtuelle Tastatur. Editoren auf
derselben Seite sollten das Gebietsschema der Anwendung teilen. Der Host kann Makros,
Inline-Kürzel und Tastenkombinationen über `math.options` konfigurieren. Dies sind initiale,
vertrauenswürdige Einstellungen: Hängen Sie die Eingabekomponente neu ein (Remount), um sie zu ersetzen. Importierter Dokumenttext
liefert niemals ausführbare Konfiguration.

`MathInput` kann auch eigenständig verwendet werden. Übergeben Sie kontrollierte `value`- und
`onChange`-Props; die Rückgabe von `false` lehnt die Bearbeitung synchron ab. `onExit` gibt den
Fokus an den Host zurück, und `onHistory` delegiert Rückgängig/Wiederherstellen an dessen
Transaktionsverlauf. `readOnly`, Beschriftungen und `value` bleiben reaktiv. Der Host verwaltet Entwurfsspeicherung und Konfliktlösung.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/),
die bei der ersten Bearbeitung geladen wird. Schriftarten sind lokal gebündelt; die Komponente lädt
weder CDN-Assets noch Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben
erben das Prism-Theme. Ein Sanitizer bewahrt das mathematische Layout, die bearbeitbare
Eingabesenke und lokale SVG-Symbole, während aktives Markup und Verweise auf externe Ressourcen
entfernt werden. Falls das visuelle Laden fehlschlägt, bleibt das LaTeX-Quellfeld nutzbar.

Ein unveränderter Block behält seinen exakten Quelltext einschließlich der Zeilenenden. Ein bearbeiteter
Block wird als Markdown/LaTeX serialisiert; benachbarte unveränderte Blöcke bleiben
byte-identisch. Nicht unterstützte Mathematik-Metadaten verbleiben im quelltreuen Block-Editor.
Ein leerer visueller Platzhalter wird explizit als `\placeholder{}` gespeichert. Syntaxfehler
bleiben zusammen mit ihrem Quelltext sichtbar. Eingabe- und Dokumentgrenzen lehnen eine
Änderung atomar ab, anstatt einen abgeschnittenen Ausdruck zu speichern.

Hierbei handelt es sich um eine Notationsbearbeitung. Sie stellt weder mathematische Äquivalenz her,
noch validiert sie einen Beweis oder erteilt ein Zertifikat; diese Vorgänge gehören zum Verifizierungsdienst
des Hosts. Längenbegrenzungen legen keine Zeitgrenze für beliebiges
LaTeX oder vertrauenswürdige benutzerdefinierte Makros fest.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optional `badges: readonly KnowledgeBadge[]`.
Jedes Badge besitzt ein `label` und einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`).
Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text wird in der Indexsuche berücksichtigt.
Beim Aktualisieren von Beobachtungen bleiben Objektidentität, Auswahl und Inzidenzstruktur erhalten.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet weder Beweisgültigkeit noch die Aktualität von Abhängigkeiten
aus einer Farbe, einer Relation oder einem erfolgreichen Layout ab. Halten Sie unabhängige Dimensionen getrennt, zum Beispiel
`Judgment verified` und `Review dependencies`, und bewahren Sie die exakte Beobachtungsidentität im Inspektor.

Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`,
wenn Sie durch verschachtelte Nachbarschaften navigieren (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), damit Fokus und Begrenzungen wiederholter Ports
über Graph-Übergänge hinweg vorhersagbar bleiben.

## Kollaboratives Bearbeiten, Entwürfe und Review-Workflows {#collaborative-editing-and-reviews}

In Kombination mit [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) bietet
`@omnitron-dev/prism/components/research-editor` durchgängige Primitive für
kollaboratives Bearbeiten und Publikations-Reviews:

- **Live-Kollaboration & Offline-Entwürfe:** `CollaborativeResearchEditor` umschließt
  `ResearchEditor` mit `ResearchCollaboration` und
  `createNetronResearchTransport`, streamt Bereichsänderungen, Peer-Auswahlen
  (`ResearchPeerSelection`), Revisionsverlauf (`ResearchHistoryTransport`) sowie
  Konfliktlösung auf Regionsebene (`ResearchMergePlan`) und persistiert gleichzeitig
  dauerhafte Offline-Entwürfe über `openResearchDraft` und `listResearchDrafts`
  (wobei bei gleichzeitigen oder widerrufenen Sitzungen
  `ResearchDraftConflictError` oder `ResearchDraftRevokedError` ausgelöst wird).
- **Große Artikel, Tabellen & visuelle Mathematik:** `createResearchArticle` /
  `createResearchArticleAsync` indexieren umfangreiche wissenschaftliche Manuskripte in
  quellpositionierte Seiten (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`), während `ResearchEditor` das Bearbeiten über
  Artikelseiten hinweg, das Umstrukturieren von Tabellen in TipTap und das Beibehalten von Gleichungsentwürfen
  über eine Neuindexierung hinweg unterstützt.
- **Diskussionen, Vorschläge & Workflows:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` und `ResearchNotifications` verbinden
  verankerte Textstellen-Threads, `@`-Erwähnungen, Änderungsvorschläge und mehrstufige
  Freigabezustände mit Titan-Lumen-RPC-Transporten.
- **Review-Routen, Analysen & Posteingang:** `ResearchRouteBuilder` bearbeitet bedingte
  verschachtelte Freigaberouten und Gutachterstufen; `ResearchReviewDashboard` und
  `ResearchReviewInsights` filtern Live-Review-Fenster, navigieren von Trendbalken
  zu passenden Dokumenten und exportieren autorisierte CSV-/JSON-Berichte
  (`exportReviewOverview`); `ResearchNotificationCenter` und `ResearchInbox`
  zeigen persönliche Posteingangselemente an und synchronisieren Lesebestätigungen über Netron.
