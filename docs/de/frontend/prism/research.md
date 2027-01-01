---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungsarbeitsbereiche"
description: "Wissenschaftliche Dokumente, Blockbearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Forschungsarbeitsbereiche {#research-workspaces}

Prism stellt unabhängig kombinierbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Rendern von Markdown, Gleichungen, eigenständigen Mermaid-Diagrammen (strikte Text-Flussdiagramm-Allowlist über `embeddedMedia="text"`), indizierten mehrseitigen Artikeln, seitenweisen Vergleichen (mit kontrollierter/unkontrollierter Änderungsnavigation und `renderChangeActions`) sowie exakt quellenzugeordneten Zitaten (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Bearbeiten wissenschaftlicher Blöcke, Tabellen und visueller LaTeX-Gleichungen mit Live-Kollaboration über Netron (`ResearchCollaboration`, `createNetronResearchTransport`), dauerhaften Offline-Entwürfen (`openResearchDraft`, `listResearchDrafts`), Versionshistorie, verankerten Diskussionen und Vorschlägen |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Entwerfen bedingter mehrstufiger Review-Routen (`createResearchRoute`, `researchRouteError`), Auswerten von Review-Analysen und -Trends (`exportReviewOverview`, `researchReviewMetrics`) sowie Verwalten persönlicher Posteingangsbenachrichtigungen |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspizieren von Entitäten, typisierten Relationen und verschachtelten Nachbarschaften mit fokuserhaltender Navigation und begrenzten Ports |

Importieren Sie für jede Komponente den entsprechenden `styles.css`-Subpath. Rendern Sie diese unter dem Prism-Theme der Anwendung. Schaltflächen, Suchfelder, Einfügedialoge und Blockmenüs verwenden MUI, sodass Komponenten-Overrides und Gebietsschema-Einstellungen der Anwendung auch innerhalb des Arbeitsbereichs greifen.

`parseResearchMarkdown` erkennt Inline- und Blockgleichungen, ohne einen Gleichungs-Renderer zu laden. Übergeben Sie `sourceProfile="docusaurus"` an `ResearchDocument` oder `parseResearchMarkdown`, wenn Sie Dokumente rendern, die explizite `{#id}`-Überschriftenanker, `#fragment`-Links mit Namespace sowie Callouts im Docusaurus-Stil deklarieren (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, verschachtelte Callouts über zusätzliche Doppelpunkte am äußeren Paar, wörtlich übernommene nicht geschlossene Öffnungsmarker mit vor dem Abflachen angewendeten Tiefenlimits, intakte Fences innerhalb von Code/Mathematik/Raw-HTML sowie Callouts direkt nach einem vollständigen HTML-Kommentar oder einem einfachen gepaarten `<div>`; komplexe HTML-Blöcke erfordern eine Leerzeile; das Standardprofil `'research'` behandelt Überschriften wörtlich). Reader und Editor rendern über die von Prism deklarierte KaTeX-Abhängigkeit; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumenten müssen keine zweite Renderer-Version überschreiben. Diagramme werden bis zu ihrer natürlichen Breite zentriert und auf schmalen Bildschirmen auf 75 % verkleinert, bevor horizontal gescrollt wird; benutzerdefinierte Renderer können dieselbe Größenberechnung über `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` nutzen.

## Ein einheitliches visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`; Radien für Editor und Graph stammen aus `theme.shape.borderRadius`. Überschreiben Sie diese über das [Prism-Theme](./theme.md), anstatt globales CSS für `button` oder `input` hinzuzufügen. Die wissenschaftlichen Komponenten stellen außerdem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus sowie den Einfügeindikator des Editors. Eine Auswahl ändert die Farbe, ohne das Layout zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben dieselbe Palette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen eine instanzspezifische Komposition. Beschriftungen für Graph und Editor sind konfigurierbar; übergeben Sie ein `labels`-Objekt, um die zugehörigen Steuerelemente zu lokalisieren. Der `renderDetails`-Slot eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen enthalten, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Sein `onChange`-Callback liefert ein `ResearchSnapshot`; rufen Sie `getSource()` auf, um den exakten aktuellen Quelltext zu erhalten. Das imperative `ResearchEditorHandle.getSnapshot()` liest denselben Zustand einschließlich der zuletzt übermittelten Transaktion aus. Lehnt ein ProseMirror-Filter eine Dokument-, Blockquelltext- oder Link-Bearbeitungstransaktion ab, löst der Editor `source_rejected` aus und lässt den Bearbeitungsdialog mit den unveränderten Benutzereingaben geöffnet. Ersetzen Sie den React-Key, wenn Sie eine andere Ausgabe laden, oder gleichen Sie einen vorhandenen Entwurf explizit ab, bevor Sie ihn ersetzen. `readOnly` deaktiviert die Bearbeitung direkt auf der ContentEditable-Oberfläche.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quellblöcke bleiben erhalten, und eine Änderung der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten. Relationen verfügen über geordnete Eingangs-/Ausgangs-Ports: Sie werden nicht auf beliebige paarweise Kanten reduziert. Die Komponente validiert Referenzen vor der Projektion und begrenzt die angezeigte Nachbarschaft mit `visibleBudget`. Ausgelassene Relationen werden explizit gezählt. Durch Ziehen ändern sich visuelle Koordinaten über `onLayoutChange`; die Wissensrelation selbst bleibt dabei unverändert.

Kantenrollen werden gemeinsam vermessen und platziert, mit nicht überlappenden Beschriftungsfeldern, die zudem Knotengrenzen meiden. Gepunktete Führungslinien bewahren die Zuordnung zu verschobenen Beschriftungen; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth` konfigurieren Abstand und Umbruch. Die Einpassung in die Ansicht („Fit-to-view“) berücksichtigt auch die Ausdehnung der Beschriftungen. Ein Klick auf eine Linie wählt die Relation aus; Ziehen ändert weiterhin nur Koordinaten. Das Erweitern des Graphen öffnet einen Vollbilddialog, dessen barrierefreier Name vom sichtbaren Graphtitel (`labels.title`) stammt, und das Drücken von Escape oder „Einklappen“ setzt den Tastaturfokus wieder auf die Inline-Schaltfläche zum Erweitern (`labels.expand` / `labels.collapse`).

Der Host verantwortet Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung. Eine visuelle Auswahl oder gerenderte Gleichung ist kein Beweiszertifikat. Stellen Sie Verifizierungsstatus und Diagnosedaten vom Host über `renderDetails` und reguläre Prism-Komponenten bereit.

## Gleichungen direkt im Dokument {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen öffnen sich direkt im Dokument. Klicken Sie auf eine Gleichung oder navigieren Sie mit einer Pfeiltaste in eine angrenzende Inline-Gleichung. `Ctrl/Command + Shift + M` fügt eine Inline-Gleichung ein. `Escape` oder `Enter` kehrt ins Dokument zurück; `Shift + Enter` bleibt für MathLive verfügbar. Pfeiltasten am Rand navigieren aus der Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim Verlassen einen bearbeitbaren Absatz. Formelbearbeitungen nehmen an der Rückgängig-/Wiederherstellen-Historie des Dokuments teil, einschließlich Bearbeitungen über das LaTeX-Quellfeld.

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

`math.labels` lokalisiert die Steuerelemente des Hosts; `math.locale` wählt das Gebietsschema von MathLive aus. MathLive verwendet ein dokumentweites Gebietsschema und eine dokumentweite virtuelle Tastatur. Editoren auf derselben Seite sollten das Gebietsschema der Anwendung teilen. Der Host kann Makros, Inline-Kürzel und Tastaturbelegungen über `math.options` konfigurieren. Dies sind initiale, vertrauenswürdige Einstellungen: Mounten Sie das Eingabefeld neu, um sie zu ersetzen. Importierter Dokumenttext liefert niemals ausführbare Konfiguration.

`MathInput` lässt sich auch eigenständig verwenden. Übergeben Sie gesteuerte `value` und `onChange`; die Rückgabe von `false` lehnt die Bearbeitung synchron ab. `onExit` gibt den Fokus an den Host zurück, und `onHistory` delegiert Rückgängig/Wiederherstellen an dessen Transaktionshistorie. `readOnly`, Beschriftungen und Wert bleiben reaktiv. Der Host verantwortet Entwurfsspeicherung und Konfliktlösung.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/), die bei der ersten Bearbeitung geladen wird. Schriftarten sind lokal gebündelt; die Komponente lädt keine CDN-Assets, Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben erben das Prism-Theme. Ein Sanitizer bewahrt das mathematische Layout, die bearbeitbare Eingabesenke und lokale SVG-Icons, während er aktives Markup und Verweise auf externe Ressourcen entfernt. Schlägt das visuelle Laden fehl, bleibt das LaTeX-Quellfeld nutzbar.

Ein unangetasteter Block behält seinen exakten Quelltext einschließlich der Zeilenenden. Ein bearbeiteter Block wird als Markdown/LaTeX serialisiert; benachbarte unangetastete Blöcke bleiben byte-identisch. Nicht unterstützte Mathematik-Metadaten verbleiben im quelltextbewahrenden Block-Editor. Ein leeres visuelles Feld wird explizit als `\placeholder{}` gespeichert. Syntaxfehler bleiben zusammen mit ihrem Quelltext sichtbar. Eingabe- und Dokumentlimits lehnen eine Änderung atomar ab, anstatt einen abgeschnittenen Ausdruck zu speichern.

Hierbei handelt es sich um Notationsbearbeitung. Sie stellt keine mathematische Äquivalenz fest, validiert keinen Beweis und erteilt kein Zertifikat; diese Vorgänge gehören zum Verifizierungsdienst des Hosts. Längenlimits begründen keine Zeitbegrenzung für beliebiges LaTeX oder vertrauenswürdige benutzerdefinierte Makros.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optionales `badges: readonly KnowledgeBadge[]`.
Jedes Badge hat ein `label` und einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`).
Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text nimmt an der Indexsuche teil.
Das Aktualisieren von Beobachtungen bewahrt Objektidentität, Auswahl und Inzidenzstruktur.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet weder Beweisgültigkeit noch Aktualität von Abhängigkeiten aus einer Farbe, einer Relation oder einem erfolgreichen Layout ab. Halten Sie unabhängige Dimensionen getrennt, beispielsweise `Judgment verified` und `Review dependencies`, und behalten Sie die exakte Beobachtungsidentität im Inspektor bei.

Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`, wenn Sie durch verschachtelte Nachbarschaften (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) navigieren, damit Fokus und Grenzen wiederholter Ports über Graph-Übergänge hinweg vorhersehbar bleiben. Derselbe Subpath exportiert die Graph-Modell-Hilfsfunktionen `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` und `defaultKnowledgeGraphLabels` zum Validieren und Projizieren begrenzter Ansichten außerhalb von React.

## Kollaboratives Bearbeiten, Entwürfe und Review-Workflows {#collaborative-editing-and-reviews}

In Kombination mit [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) stellt
`@omnitron-dev/prism/components/research-editor` durchgängige Primitive für
kollaboratives Bearbeiten und Publikations-Reviews bereit:

- **Live-Kollaboration & Offline-Entwürfe:** `CollaborativeResearchEditor` umschließt
  `ResearchEditor` mit `ResearchCollaboration` und
  `createNetronResearchTransport`, streamt Bereichsbearbeitungen, Peer-Auswahlen
  (`ResearchPeerSelection`), Revisionshistorie (`ResearchHistoryTransport`) sowie
  Konfliktlösung auf Regionsebene (`ResearchMergePlan`) und persistiert dabei
  dauerhafte Offline-Entwürfe über `openResearchDraft` und `listResearchDrafts`
  (wobei bei konkurrierenden oder widerrufenen Sitzungen
  `ResearchDraftConflictError` oder `ResearchDraftRevokedError` ausgelöst wird).
- **Große Artikel, Diagramme, Vergleiche & visuelle Mathematik:** `createResearchArticle` /
  `createResearchArticleAsync` indizieren große wissenschaftliche Manuskripte in
  quellpositionierte Seiten (`ResearchArticle`, `ResearchComparison` – mit Unterstützung
  für `initialChangeIndex`, kontrolliertes `changeIndex` / `onChangeIndexChange(index, change)`
  und `renderChangeActions(change, index)` – eigenständiges `ResearchDiagram` mit
  `embeddedMedia?: 'inline' | 'text'`, das strikte reine Text-Flussdiagramme vor
  dem Laden von Mermaid ermöglicht und Nicht-Mermaid-Engines als Quellblöcke beibehält,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; wenn an
  `createResearchArticleAsync` ein `signal` übergeben wird, gibt es vor dem ersten
  synchronen Parse einen Microtask frei, sodass überholte Bearbeitungen im selben Turn
  Arbeit überspringen, und löscht seinen Timer bei Abbruch sofort), während
  `ResearchEditor` das Bearbeiten über Artikelseiten hinweg, das Umstrukturieren
  von Tabellen in TipTap sowie das Beibehalten von Gleichungsentwürfen über
  Neuindizierungen hinweg unterstützt.
- **Diskussionen, Vorschläge & Workflows (Konfigurations-/Transport-Typen):** Die
  TypeScript-Interfaces `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` und `ResearchNotifications` (reine Typ-Exporte, die als
  Props an `CollaborativeResearchEditor` übergeben werden) verbinden verankerte
  Passage-Threads, `@`-Erwähnungen, Änderungsvorschläge und mehrstufige
  Freigabezustände mit Titan-Lumen-RPC-Transporten.
- **Review-Routen, Analysen & Posteingang:** `ResearchRouteBuilder` bearbeitet bedingte
  verschachtelte Freigaberouten und Reviewer-Stufen (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` und `ResearchReviewInsights`
  filtern Live-Review-Fenster (wobei gleichzeitige Seitenladevorgänge auf maximal 2
  pro Besuch begrenzt und nachlaufende Aktualisierungen zusammengeführt werden),
  navigieren von Trendbalken zu passenden Dokumenten und exportieren autorisierte
  CSV-/JSON-Berichte (`exportReviewOverview`, `researchReviewMetrics`);
  `ResearchNotificationCenter` und `ResearchInbox` zeigen persönliche
  Posteingangseinträge an und synchronisieren Lesebestätigungen über Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
