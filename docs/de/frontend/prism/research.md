---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungs-Workspaces"
description: "Wissenschaftliche Dokumente, Blockbearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# Forschungs-Workspaces {#research-workspaces}

Prism stellt unabhängig kombinierbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Rendern von Markdown, Gleichungen, Diagrammen, indizierten mehrseitigen Artikeln, seitenweisen Vergleichen und exakt quellreferenzierten Zitaten (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Bearbeiten wissenschaftlicher Blöcke, Tabellen und visueller LaTeX-Gleichungen mit Live-Zusammenarbeit über Netron (`ResearchCollaboration`, `createNetronResearchTransport`), dauerhaften Offline-Entwürfen (`openResearchDraft`, `listResearchDrafts`), Revisionsverlauf, verankerten Diskussionen und Änderungsvorschlägen |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Entwerfen bedingter mehrstufiger Review-Routen (`createResearchRoute`, `researchRouteError`), Auswerten von Review-Analysen und -Trends (`exportReviewOverview`, `researchReviewMetrics`) sowie Verwalten persönlicher Posteingangsbenachrichtigungen |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspizieren von Entitäten, typisierten Relationen und verschachtelten Umgebungen mit fokuserhaltender Navigation und begrenzten Ports |

Importieren Sie für jede Komponente den entsprechenden `styles.css`-Subpath. Rendern Sie sie unter dem Prism-Theme der Anwendung. Schaltflächen, Suchfelder, Einfügedialoge und Blockmenüs verwenden MUI, sodass die Komponenten-Overrides und Gebietsschema-Einstellungen der Anwendung auch innerhalb des Workspace greifen.

`parseResearchMarkdown` erkennt Inline- und Blockgleichungen, ohne einen Gleichungs-Renderer zu laden. Übergeben Sie `sourceProfile="docusaurus"` an `ResearchDocument` oder `parseResearchMarkdown`, wenn Sie Dokumente rendern, die explizite `{#id}`-Überschriftenanker und `#fragment`-Links mit Namespace deklarieren (das Standardprofil `'research'` behandelt Überschriften wörtlich). Der Reader und der Editor rendern über die deklarierte KaTeX-Abhängigkeit von Prism; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumenten müssen keine zweite Renderer-Version überschreiben. Diagramme werden bis zu ihrer natürlichen Breite zentriert und auf schmalen Bildschirmen auf 75 % verkleinert, bevor horizontal gescrollt wird; eigene Renderer können dieselbe Größenanpassung über `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` nutzen.

## Ein einheitliches visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`; die Radien von Editor und Graph stammen aus `theme.shape.borderRadius`. Überschreiben Sie diese über das [Prism-Theme](./theme.md), anstatt globales CSS für `button` oder `input` hinzuzufügen. Die wissenschaftlichen Komponenten stellen außerdem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus und den Einfügeindikator des Editors. Eine Auswahl ändert die Farbe, ohne das Layout zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben dieselbe Farbpalette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen eine instanzspezifische Komposition. Beschriftungen von Graph und Editor sind konfigurierbar; übergeben Sie ein `labels`-Objekt, um die Steuerelemente zu lokalisieren. Der `renderDetails`-Slot eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen enthalten, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Sein `onChange`-Callback liefert einen `ResearchSnapshot`; rufen Sie `getSource()` auf, um den exakten aktuellen Quelltext zu erhalten. Das imperative `ResearchEditorHandle.getSnapshot()` liest denselben Zustand aus, einschließlich der zuletzt zugestellten Transaktion. Ersetzen Sie den React-Key, wenn Sie eine andere Ausgabe laden, oder gleichen Sie einen vorhandenen Entwurf explizit ab, bevor Sie ihn ersetzen. `readOnly` deaktiviert die Bearbeitung direkt auf der contenteditable-Oberfläche.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quellblöcke bleiben erhalten, und eine Änderung der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten. Relationen verfügen über geordnete Eingangs-/Ausgangs-Ports: Sie werden nicht zu beliebigen paarweisen Kanten abgeflacht. Die Komponente validiert Referenzen vor der Projektion und begrenzt die angezeigte Umgebung mit `visibleBudget`. Ausgelassene Relationen werden explizit gezählt. Das Ziehen ändert die visuellen Koordinaten über `onLayoutChange`; es verändert nicht die Wissensrelation.

Kantenrollen werden gemeinsam vermessen und platziert, mit nicht überlappenden Beschriftungsfeldern, die auch Knotengrenzen ausweichen. Gepunktete Führungslinien erhalten die Zuordnung zu verschobenen Beschriftungen; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth` konfigurieren Abstand und Zeilenumbruch. „An Ansicht anpassen“ berücksichtigt auch die Ausdehnung der Beschriftungen. Ein Klick auf eine Linie wählt die Relation aus; das Ziehen ändert weiterhin nur die Koordinaten. Das Erweitern des Graphen öffnet einen Vollbilddialog, dessen barrierefreier Name vom sichtbaren Graphtitel (`labels.title`) stammt, und das Drücken von Escape oder „Einklappen“ gibt den Tastaturfokus an die Inline-Schaltfläche „Erweitern“ (`labels.expand` / `labels.collapse`) zurück.

Der Host ist für Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung verantwortlich. Eine visuelle Auswahl oder gerenderte Gleichung ist kein Beweiszertifikat. Stellen Sie den verifizierten Status und Diagnosen vom Host über `renderDetails` und reguläre Prism-Komponenten bereit.

## Gleichungen direkt im Dokument {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen öffnen sich direkt im Dokument. Klicken Sie auf eine Gleichung oder betreten Sie eine angrenzende Inline-Gleichung mit einer Pfeiltaste. `Ctrl/Command + Shift + M` fügt eine Inline-Gleichung ein. `Escape` oder `Enter` kehrt zum Dokument zurück; `Shift + Enter` bleibt für MathLive verfügbar. Rand-Pfeiltasten navigieren aus der Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim Verlassen einen bearbeitbaren Absatz. Formelbearbeitungen nehmen am Undo/Redo-Verlauf des Dokuments teil, einschließlich Bearbeitungen über das LaTeX-Quellfeld.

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

`math.labels` lokalisiert die Steuerelemente des Hosts; `math.locale` wählt das Gebietsschema von MathLive aus. MathLive verwendet ein dokumentweites Gebietsschema und eine virtuelle Tastatur. Editoren auf einer Seite sollten das Gebietsschema der Anwendung teilen. Der Host kann Makros, Inline-Kürzel und Tastenkombinationen über `math.options` konfigurieren. Dies sind initiale, vertrauenswürdige Einstellungen: Hängen Sie das Eingabefeld neu ein (Remount), um sie zu ersetzen. Importierter Dokumenttext liefert niemals ausführbare Konfiguration.

`MathInput` kann auch eigenständig verwendet werden. Übergeben Sie gesteuerte `value`- und `onChange`-Props; die Rückgabe von `false` lehnt die Bearbeitung synchron ab. `onExit` gibt den Fokus an den Host zurück, und `onHistory` delegiert Undo/Redo an dessen Transaktionsverlauf. `readOnly`, Beschriftungen und Wert bleiben reaktiv. Der Host verwaltet die Entwurfsspeicherung und Konfliktlösung.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/), das bei der ersten Bearbeitung geladen wird. Schriftarten sind lokal gebündelt; die Komponente lädt keine CDN-Assets, Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben erben das Prism-Theme. Ein Sanitizer bewahrt das mathematische Layout, die bearbeitbare Eingabesenke und lokale SVG-Icons, während er aktives Markup und Verweise auf externe Ressourcen entfernt. Schlägt das visuelle Laden fehl, bleibt das LaTeX-Quellfeld nutzbar.

Ein unangetasteter Block behält seinen exakten Quelltext einschließlich der Zeilenenden. Ein bearbeiteter Block wird als Markdown/LaTeX serialisiert; benachbarte unangetastete Blöcke bleiben byte-identisch. Nicht unterstützte Mathematik-Metadaten verbleiben im quelltreuen Block-Editor. Ein leerer visueller Platzhalter wird explizit als `\placeholder{}` gespeichert. Syntaxfehler bleiben zusammen mit ihrem Quelltext sichtbar. Eingabe- und Dokumentlimits lehnen eine Änderung atomar ab, anstatt einen abgeschnittenen Ausdruck zu speichern.

Hierbei handelt es sich um Notationsbearbeitung. Sie stellt keine mathematische Äquivalenz her, validiert keinen Beweis und erteilt kein Zertifikat; diese Operationen gehören zum Verifizierungsdienst des Hosts. Längenbegrenzungen begründen keine Laufzeitschranke für beliebiges LaTeX oder vertrauenswürdige benutzerdefinierte Makros.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optional `badges: readonly KnowledgeBadge[]`. Jedes Badge besitzt ein `label` und einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`). Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text wird in die Indexsuche einbezogen. Das Aktualisieren von Beobachtungen bewahrt Objektidentität, Auswahl und Inzidenzstruktur.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet weder Beweisgültigkeit noch die Aktualität von Abhängigkeiten aus einer Farbe, einer Relation oder einem erfolgreichen Layout ab. Halten Sie unabhängige Dimensionen getrennt, zum Beispiel `Judgment verified` und `Review dependencies`, und bewahren Sie die exakte Beobachtungsidentität im Inspektor.

Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`, wenn Sie durch verschachtelte Umgebungen navigieren (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), damit Fokus und Grenzen wiederholter Ports über Graph-Übergänge hinweg vorhersagbar bleiben. Derselbe Subpath exportiert die Graphmodell-Hilfsfunktionen `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` und `defaultKnowledgeGraphLabels` zum Validieren und Projizieren begrenzter Ansichten außerhalb von React.

## Kollaborative Bearbeitung, Entwürfe und Review-Workflows {#collaborative-editing-and-reviews}

In Kombination mit [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) stellt `@omnitron-dev/prism/components/research-editor` durchgängige Primitive für kollaborative Bearbeitung und Publikations-Reviews bereit:

- **Live-Zusammenarbeit & Offline-Entwürfe:** `CollaborativeResearchEditor` umschließt `ResearchEditor` mit `ResearchCollaboration` und `createNetronResearchTransport` und streamt Bereichsbearbeitungen, Peer-Auswahlen (`ResearchPeerSelection`), Revisionsverlauf (`ResearchHistoryTransport`) sowie Bereichskonfliktlösung (`ResearchMergePlan`), während dauerhafte Offline-Entwürfe über `openResearchDraft` und `listResearchDrafts` persistiert werden (wobei bei gleichzeitigen oder widerrufenen Sitzungen `ResearchDraftConflictError` oder `ResearchDraftRevokedError` ausgelöst wird).
- **Große Artikel, Tabellen & visuelle Mathematik:** `createResearchArticle` / `createResearchArticleAsync` indizieren umfangreiche wissenschaftliche Manuskripte in quellpositionierte Seiten (`ResearchArticle`, `ResearchComparison`, `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`), während `ResearchEditor` das Bearbeiten über Artikelseiten hinweg, das Umstrukturieren von Tabellen in TipTap und das Beibehalten von Gleichungsentwürfen über Neuindizierungen hinweg unterstützt.
- **Diskussionen, Vorschläge & Workflows:** `ResearchDiscussions`, `ResearchSuggestions`, `ResearchWorkflow` und `ResearchNotifications` verbinden verankerte Textpassagen-Threads, `@`-Erwähnungen, Änderungsvorschläge und mehrstufige Freigabezustände mit Titan-Lumen-RPC-Transporten.
- **Review-Routen, Analysen & Posteingang:** `ResearchRouteBuilder` bearbeitet bedingte verschachtelte Freigaberouten und Gutachterstufen (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` und `ResearchReviewInsights` filtern Live-Review-Zeitfenster, navigieren von Trendbalken zu passenden Dokumenten und exportieren autorisierte CSV-/JSON-Berichte (`exportReviewOverview`, `researchReviewMetrics`); `ResearchNotificationCenter` und `ResearchInbox` zeigen persönliche Posteingangselemente an und synchronisieren Lesebestätigungen über Netron.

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
