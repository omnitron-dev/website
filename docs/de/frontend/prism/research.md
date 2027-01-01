---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungsarbeitsbereiche"
description: "Wissenschaftliche Dokumente, Blockbearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Forschungsarbeitsbereiche {#research-workspaces}

Prism stellt unabhängig zusammensetzbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Rendern Markdown, Gleichungen, eigenständige Mermaid-Diagramme (`embeddedMedia="text"` strikte Text-Flussdiagramm-Allowlist), indizierte mehrseitige Artikel, seitenweise Vergleiche (mit kontrollierter/unkontrollierter Änderungsnavigation und `renderChangeActions`) sowie exakt quellenzugeordnete Zitate (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Bearbeiten wissenschaftliche Blöcke, Tabellen und visuelle LaTeX-Gleichungen mit Live-Netron-Kollaboration (`ResearchCollaboration`, `createNetronResearchTransport`), dauerhaften Offline-Entwürfen (`openResearchDraft`, `listResearchDrafts`), Revisionsverlauf, verankerten Diskussionen und Vorschlägen |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Entwerfen bedingte mehrstufige Review-Routen (`createResearchRoute`, `researchRouteError`), prüfen Review-Analysen und -Trends (`exportReviewOverview`, `researchReviewMetrics`) und verwalten persönliche Posteingangsbenachrichtigungen |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspizieren Entitäten, typisierte Relationen und verschachtelte Nachbarschaften mit fokuserhaltender Navigation und begrenzten Ports |

Importieren Sie für jede Komponente den entsprechenden `styles.css`-Subpfad. Rendern Sie sie unter dem Prism-Theme der Anwendung. Schaltflächen, Suchfelder, Einfügedialoge und Blockmenüs verwenden MUI, sodass Komponenten-Overrides und Locale-Einstellungen der Anwendung auch innerhalb des Arbeitsbereichs greifen.

`parseResearchMarkdown` erkennt Inline- und Blockgleichungen, ohne einen Gleichungs-Renderer zu laden. Übergeben Sie `sourceProfile="docusaurus"` an `ResearchDocument` oder `parseResearchMarkdown`, wenn Sie Dokumente rendern, die explizite `{#id}`-Überschriftenanker, mit Namespaces versehene `#fragment`-Links sowie Callouts im Docusaurus-Stil deklarieren (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, verschachtelte Callouts über zusätzliche Doppelpunkte am äußeren Paar, wörtliche nicht geschlossene Öffner mit Tiefenbegrenzung vor dem Flattening, intakte Fences innerhalb von Code/Math/Raw-HTML sowie Callouts direkt nach einem vollständigen HTML-Kommentar oder einem einfachen gepaarten `<div>`; komplexe HTML-Blöcke erfordern eine Leerzeile; das Standardprofil `'research'` behandelt Überschriften wörtlich). Reader und Editor rendern über die deklarierte KaTeX-Abhängigkeit von Prism; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumenten müssen keine zweite Renderer-Version überschreiben. Diagramme werden bis zu ihrer natürlichen Breite zentriert und auf schmalen Bildschirmen auf 75 % verkleinert, bevor horizontal gescrollt wird; eigene Renderer können dieselbe Größenberechnung über `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` nutzen.

## Ein visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`; Radien für Editor und Graph stammen aus `theme.shape.borderRadius`. Überschreiben Sie diese über das [Prism-Theme](./theme.md), anstatt globales CSS für `button` oder `input` hinzuzufügen. Die wissenschaftlichen Komponenten stellen außerdem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus sowie den Einfügeindikator des Editors. Eine Auswahl ändert die Farbe, ohne das Layout zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben dieselbe Palette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen eine Komposition pro Instanz. Beschriftungen für Graph und Editor sind konfigurierbar; übergeben Sie ein `labels`-Objekt, um deren Steuerelemente zu lokalisieren. Der `renderDetails`-Slot eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen enthalten, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Sein `onChange`-Callback liefert einen `ResearchSnapshot`; rufen Sie `getSource()` auf, um den exakten aktuellen Quelltext zu erhalten. Das imperative `ResearchEditorHandle.getSnapshot()` liest denselben Zustand einschließlich der zuletzt ausgelieferten Transaktion. Lehnt ein ProseMirror-Filter eine Dokument-, Blockquelltext- oder Link-Bearbeitungstransaktion ab, löst der Editor `source_rejected` aus und lässt den Bearbeitungsdialog mit unveränderter Benutzereingabe geöffnet. Tauschen Sie den React-Key aus, wenn Sie eine andere Ausgabe laden, oder gleichen Sie einen bestehenden Entwurf explizit ab, bevor Sie ihn ersetzen. `readOnly` deaktiviert die Bearbeitung direkt auf der contenteditable-Oberfläche selbst.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quelltextblöcke bleiben erhalten, und eine Änderung der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten. Relationen besitzen geordnete Eingabe-/Ausgabe-Ports: Sie werden nicht zu beliebigen paarweisen Kanten abgeflacht. Die Komponente validiert Referenzen vor der Projektion und begrenzt die angezeigte Nachbarschaft über `visibleBudget`. Ausgelassene Relationen werden explizit gezählt. Durch Ziehen ändern sich visuelle Koordinaten über `onLayoutChange`; die Wissensrelation selbst wird dadurch nicht verändert.

Kantenrollen werden gemeinsam vermessen und platziert, mit überlappungsfreien Label-Boxen, die auch Knotenbegrenzungen ausweichen. Gepunktete Führungslinien erhalten die Zuordnung zu verschobenen Labels; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth` konfigurieren Abstand und Umbruch. „Fit-to-view“ berücksichtigt auch die Ausdehnung der Labels. Ein Klick auf eine Linie wählt die Relation aus; Ziehen ändert weiterhin ausschließlich die Koordinaten. Das Erweitern des Graphen öffnet einen Vollbilddialog, dessen barrierefreier Name vom sichtbaren Graphtitel (`labels.title`) stammt, und das Drücken von Escape oder „Einklappen“ stellt den Tastaturfokus auf der Inline-Schaltfläche zum Erweitern (`labels.expand` / `labels.collapse`) wieder her.

Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung liegen in der Verantwortung des Hosts. Eine visuelle Auswahl oder gerenderte Gleichung ist kein Beweiszertifikat. Stellen Sie den Verifizierungsstatus sowie Diagnosedaten vom Host über `renderDetails` und reguläre Prism-Komponenten bereit.

## Gleichungen direkt im Dokument {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen öffnen sich direkt im Dokument. Klicken Sie auf eine Gleichung oder wechseln Sie mit einer Pfeiltaste in eine angrenzende Inline-Gleichung. `Ctrl/Command + Shift + M` fügt eine Inline-Gleichung ein. `Escape` oder `Enter` führt zurück ins Dokument; `Shift + Enter` bleibt für MathLive verfügbar. Pfeiltasten an den Rändern navigieren aus der Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim Verlassen einen bearbeitbaren Absatz. Formeländerungen nehmen am Rückgängig-/Wiederherstellen-Verlauf des Dokuments teil, einschließlich Bearbeitungen im LaTeX-Quelltextfeld.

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

`math.labels` lokalisiert die Host-Steuerelemente; `math.locale` wählt die Locale von MathLive. MathLive verwendet eine dokumentweite Locale sowie eine dokumentweite virtuelle Tastatur. Editoren auf derselben Seite sollten die Locale der Anwendung teilen. Der Host kann Makros, Inline-Kürzel und Tastenkombinationen über `math.options` konfigurieren. Dies sind initiale, vertrauenswürdige Einstellungen: Hängen Sie das Eingabefeld neu ein (Remount), um sie zu ersetzen. Importierter Dokumenttext liefert niemals ausführbare Konfigurationen.

`MathInput` lässt sich auch eigenständig verwenden. Übergeben Sie gesteuerte `value`- und `onChange`-Props; die Rückgabe von `false` lehnt die Bearbeitung synchron ab. `onExit` gibt den Fokus an den Host zurück, und `onHistory` delegiert Rückgängig/Wiederherstellen an dessen Transaktionsverlauf. `readOnly`, Labels und Wert bleiben reaktiv. Entwurfsspeicherung und Konfliktlösung liegen beim Host.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/), die bei der ersten Bearbeitung geladen wird. Schriftarten sind lokal gebündelt; die Komponente lädt weder CDN-Assets noch Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben erben das Prism-Theme. Ein Sanitizer erhält das mathematische Layout, die bearbeitbare Eingabesenke und lokale SVG-Icons, entfernt jedoch aktives Markup sowie Verweise auf externe Ressourcen. Schlägt das visuelle Laden fehl, bleibt das LaTeX-Quelltextfeld nutzbar.

Ein unberührter Block behält seinen exakten Quelltext einschließlich der Zeilenenden bei. Ein bearbeiteter Block wird als Markdown/LaTeX serialisiert; benachbarte unberührte Blöcke bleiben byte-identisch. Nicht unterstützte Math-Metadaten verbleiben im quelltexterhaltenden Blockeditor. Ein leerer visueller Platzhalter wird explizit als `\placeholder{}` gespeichert. Syntaxfehler bleiben zusammen mit ihrem Quelltext sichtbar. Eingabe- und Dokumentgrenzen lehnen eine Änderung atomar ab, anstatt einen abgeschnittenen Ausdruck zu speichern.

Dies ist reine Notationsbearbeitung. Sie stellt keine mathematische Äquivalenz fest, validiert keinen Beweis und erteilt kein Zertifikat; diese Vorgänge gehören zum Verifizierungsdienst des Hosts. Längenbegrenzungen garantieren keine Laufzeitschranke für beliebiges LaTeX oder vertrauenswürdige benutzerdefinierte Makros.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optional `badges: readonly KnowledgeBadge[]`. Jedes Badge besitzt ein `label` sowie einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`). Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text nimmt an der Indexsuche teil. Das Aktualisieren von Beobachtungen erhält Objektidentität, Auswahl und Inzidenzstruktur.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet weder Beweisgültigkeit noch die Aktualität von Abhängigkeiten aus einer Farbe, einer Relation oder einem erfolgreichen Layout ab. Halten Sie unabhängige Dimensionen getrennt – etwa `Judgment verified` und `Review dependencies` – und bewahren Sie im Inspektor die exakte Beobachtungsidentität.

Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`, wenn Sie durch verschachtelte Nachbarschaften navigieren (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), damit Fokus und Begrenzungen wiederholter Ports über Graphübergänge hinweg vorhersagbar bleiben. Derselbe Subpfad exportiert die Graphmodell-Hilfsfunktionen `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` und `defaultKnowledgeGraphLabels` zum Validieren und Projizieren begrenzter Ansichten außerhalb von React.

## Kollaboratives Bearbeiten, Entwürfe und Review-Workflows {#collaborative-editing-and-reviews}

In Kombination mit [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
stellt `@omnitron-dev/prism/components/research-editor` durchgängige
Primitive für kollaboratives Bearbeiten und Publikations-Reviews bereit:

- **Live-Kollaboration & Offline-Entwürfe:** `CollaborativeResearchEditor` umschließt
  `ResearchEditor` mit `ResearchCollaboration` und
  `createNetronResearchTransport`, streamt Bereichsbearbeitungen, Peer-Auswahlen
  (`ResearchPeerSelection`), den Revisionsverlauf (`ResearchHistoryTransport`) sowie
  bereichsbezogene Konfliktlösung (`ResearchMergePlan`) und persistiert
  dauerhafte Offline-Entwürfe über `openResearchDraft` und `listResearchDrafts`
  (wobei bei gleichzeitigen oder widerrufenen Sitzungen `ResearchDraftConflictError`
  oder `ResearchDraftRevokedError` ausgelöst wird).
- **Große Artikel, Diagramme, Vergleiche & visuelle Mathematik:** `createResearchArticle` /
  `createResearchArticleAsync` indexieren umfangreiche wissenschaftliche Manuskripte in
  quellpositionsgenaue Seiten (`ResearchArticle`, `ResearchComparison` — mit Unterstützung für
  `initialChangeIndex`, kontrolliertes `changeIndex` / `onChangeIndexChange(index, change)`
  und `renderChangeActions(change, index)` — eigenständiges `ResearchDiagram` mit
  `embeddedMedia?: 'inline' | 'text'`, das strikt textbasierte Flussdiagramme vor dem
  Laden von Mermaid ermöglicht und Nicht-Mermaid-Engines als Quellblöcke beibehält,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; wird an
  `createResearchArticleAsync` ein `signal` übergeben, gibt die Funktion vor dem ersten
  synchronen Parse-Vorgang einen Microtask ab, sodass überholte Bearbeitungen im selben
  Turn übersprungen werden, und löscht ihren Timer bei Abbruch sofort), während
  `ResearchEditor` das Bearbeiten über Artikelseiten hinweg, das Umstrukturieren von
  Tabellen in TipTap sowie das Beibehalten von Gleichungsentwürfen über eine
  Neuindexierung hinweg unterstützt.
- **Diskussionen, Vorschläge & Workflows:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` und `ResearchNotifications` verbinden
  verankerte Passagen-Threads, `@`-Erwähnungen, Änderungsvorschläge und mehrstufige
  Freigabestatus mit Titan-Lumen-RPC-Transporten.
- **Review-Routen, Analysen & Posteingang:** `ResearchRouteBuilder` bearbeitet bedingte,
  verschachtelte Freigaberouten und Reviewer-Stufen (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` und `ResearchReviewInsights`
  filtern Live-Review-Fenster (wobei gleichzeitige Seitenladevorgänge auf maximal 2 pro
  Besuch begrenzt und nachlaufende Aktualisierungen zusammengeführt werden), navigieren
  von Trendbalken zu passenden Dokumenten und exportieren autorisierte CSV-/JSON-Berichte
  (`exportReviewOverview`, `researchReviewMetrics`); `ResearchNotificationCenter` und
  `ResearchInbox` zeigen persönliche Posteingangseinträge an und synchronisieren
  Lesebestätigungen über Netron.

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
