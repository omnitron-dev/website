---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungsarbeitsbereiche"
description: "Wissenschaftliche Dokumente, Block-Bearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Forschungsarbeitsbereiche {#research-workspaces}

Prism stellt unabhängig zusammensetzbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Markdown, Gleichungen, Diagramme, indizierte mehrseitige Artikel, seitenweise Vergleiche und exakt auf die Quelle abgebildete Zitate rendern (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Wissenschaftliche Blöcke, Tabellen und visuelle LaTeX-Gleichungen bearbeiten mit Live-Netron-Kollaboration (`ResearchCollaboration`, `createNetronResearchTransport`), dauerhaften Offline-Entwürfen (`openResearchDraft`, `listResearchDrafts`), Revisionsverlauf, verankerten Diskussionen und Änderungsvorschlägen |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Bedingte mehrstufige Review-Routen entwerfen (`createResearchRoute`, `researchRouteError`), Review-Analysen und -Trends prüfen (`exportReviewOverview`, `researchReviewMetrics`) und persönliche Posteingangsbenachrichtigungen verwalten |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Entitäten, typisierte Relationen und verschachtelte Umgebungen mit fokuserhaltender Navigation und begrenzten Ports untersuchen |

Importieren Sie den entsprechenden `styles.css`-Subpfad für jede Komponente. Rendern Sie sie unter dem Prism-Theme der Anwendung. Schaltflächen, Suchfelder, Einfügedialoge und Blockmenüs verwenden MUI, sodass Komponenten-Overrides und Gebietsschema-Einstellungen der Anwendung auch innerhalb des Arbeitsbereichs greifen.

`parseResearchMarkdown` erkennt Inline- und Blockgleichungen, ohne einen Gleichungs-Renderer zu laden. Übergeben Sie `sourceProfile="docusaurus"` an `ResearchDocument` oder `parseResearchMarkdown`, wenn Sie Dokumente rendern, die explizite `{#id}`-Überschriftenanker, `#fragment`-Links mit Namespace sowie Callouts im Docusaurus-Stil deklarieren (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, verschachtelte Callouts über zusätzliche Doppelpunkte beim äußeren Paar, wörtliche nicht zugeordnete öffnende Marker mit Tiefenbegrenzung vor dem Glätten, intakte Fences innerhalb von Code/Mathematik/rohem HTML sowie Callouts unmittelbar nach einem vollständigen HTML-Kommentar oder einem einfachen gepaarten `<div>`; komplexe HTML-Blöcke erfordern eine Leerzeile; das Standardprofil `'research'` behandelt Überschriften wörtlich). Der Reader und der Editor rendern über die deklarierte KaTeX-Abhängigkeit von Prism; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumenten müssen keine zweite Renderer-Version überschreiben. Diagramme werden bis zu ihrer natürlichen Breite zentriert und auf schmalen Bildschirmen auf 75 % verkleinert, bevor horizontal gescrollt wird; eigene Renderer können dieselbe Größenberechnung über `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` nutzen.

## Ein einheitliches visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`, Radien von Editor und Graph aus `theme.shape.borderRadius`. Überschreiben Sie diese über das [Prism-Theme](./theme.md), anstatt globales CSS für `button` oder `input` hinzuzufügen. Die wissenschaftlichen Komponenten stellen außerdem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus sowie die Einfügemarkierung des Editors. Eine Auswahl ändert die Farbe, ohne das Layout zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben dieselbe Palette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen eine instanzspezifische Komposition. Beschriftungen für Graph und Editor sind konfigurierbar; übergeben Sie ein `labels`-Objekt, um die Steuerelemente zu lokalisieren. Der `renderDetails`-Slot eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen enthalten, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Sein `onChange`-Callback liefert einen `ResearchSnapshot`; rufen Sie `getSource()` auf, um den exakten aktuellen Quelltext zu erhalten. Das imperative `ResearchEditorHandle.getSnapshot()` liest denselben Zustand einschließlich der zuletzt ausgelieferten Transaktion. Lehnt ein ProseMirror-Filter eine Dokument-, Blockquelltext- oder Link-Bearbeitungstransaktion ab, löst der Editor `source_rejected` aus und lässt den Bearbeitungsdialog mit unveränderter Benutzereingabe geöffnet. Ersetzen Sie den React-Key, wenn Sie eine andere Ausgabe laden, oder gleichen Sie einen vorhandenen Entwurf vor dem Ersetzen explizit ab. `readOnly` deaktiviert die Bearbeitung direkt auf der contenteditable-Oberfläche selbst.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quelltextblöcke bleiben erhalten, und eine Änderung der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten. Relationen besitzen geordnete Ein- und Ausgabe-Ports: Sie werden nicht in beliebige paarweise Kanten verflacht. Die Komponente validiert Referenzen vor der Projektion und begrenzt die angezeigte Umgebung mithilfe von `visibleBudget`. Ausgelassene Relationen werden explizit gezählt. Ziehen ändert visuelle Koordinaten über `onLayoutChange`; die Wissensrelation bleibt davon unberührt.

Kantenrollen werden gemeinsam vermessen und platziert, mit nicht überlappenden Beschriftungsfeldern, die auch Knotengrenzen meiden. Gepunktete Führungslinien erhalten die Zuordnung zu versetzten Beschriftungen; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth` konfigurieren Abstände und Umbruch. Die Ansichtsanpassung (Fit-to-View) berücksichtigt die Ausdehnung der Beschriftungen. Ein Klick auf eine Linie wählt die Relation aus; Ziehen ändert weiterhin nur Koordinaten. Das Erweitern des Graphen öffnet einen Vollbilddialog, dessen barrierefreier Name vom sichtbaren Graphtitel (`labels.title`) stammt, und das Drücken von Escape oder „Einklappen“ stellt den Tastaturfokus wieder auf die Inline-Schaltfläche zum Erweitern (`labels.expand` / `labels.collapse`) her.

Der Host ist für Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung zuständig. Eine visuelle Auswahl oder eine gerenderte Gleichung ist kein Beweiszertifikat. Liefern Sie Verifizierungsstatus und Diagnosen vom Host über `renderDetails` und reguläre Prism-Komponenten.

## Gleichungen direkt im Text {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen werden direkt im Dokument geöffnet. Klicken Sie auf eine Gleichung oder wechseln Sie mit einer Pfeiltaste in eine benachbarte Inline-Gleichung. `Ctrl/Command + Shift + M` fügt eine Inline-Gleichung ein. `Escape` oder `Enter` kehrt zum Dokument zurück; `Shift + Enter` bleibt für MathLive verfügbar. Pfeiltasten am Rand navigieren aus der Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim Verlassen einen bearbeitbaren Absatz. Formeländerungen nehmen am Rückgängig-/Wiederherstellen-Verlauf des Dokuments teil, einschließlich Bearbeitungen im LaTeX-Quellfeld.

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

`math.labels` lokalisiert die Host-Steuerelemente; `math.locale` wählt das Gebietsschema von MathLive aus. MathLive verwendet ein dokumentweites Gebietsschema und eine dokumentweite virtuelle Tastatur. Editoren auf derselben Seite sollten das Gebietsschema der Anwendung teilen. Der Host kann Makros, Inline-Kürzel und Tastenbelegungen über `math.options` konfigurieren. Dies sind initiale, vertrauenswürdige Einstellungen: Mounten Sie das Eingabefeld neu, um sie zu ersetzen. Importierter Dokumenttext liefert niemals ausführbare Konfiguration.

`MathInput` lässt sich auch eigenständig verwenden. Übergeben Sie gesteuerte `value`- und `onChange`-Props; die Rückgabe von `false` lehnt die Bearbeitung synchron ab. `onExit` gibt den Fokus an den Host zurück, und `onHistory` delegiert Rückgängig/Wiederherstellen an dessen Transaktionsverlauf. `readOnly`, Beschriftungen und Wert bleiben reaktiv. Der Host ist für Entwurfsspeicherung und Konfliktlösung verantwortlich.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/) und wird bei der ersten Bearbeitung geladen. Schriftarten sind lokal gebündelt; die Komponente lädt keine CDN-Assets, Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben erben das Prism-Theme. Ein Sanitizer erhält das mathematische Layout, die bearbeitbare Eingabesenke und lokale SVG-Icons, während aktives Markup und Verweise auf externe Ressourcen entfernt werden. Schlägt das visuelle Laden fehl, bleibt das LaTeX-Quellfeld nutzbar.

Ein unberührter Block behält seinen exakten Quelltext einschließlich der Zeilenenden bei. Ein bearbeiteter Block wird als Markdown/LaTeX serialisiert; benachbarte unberührte Blöcke bleiben byte-identisch. Nicht unterstützte Mathematik-Metadaten verbleiben im quelltexterhaltenden Block-Editor. Ein leerer visueller Platzhalter wird explizit als `\placeholder{}` gespeichert. Syntaxfehler bleiben zusammen mit ihrem Quelltext sichtbar. Eingabe- und Dokumentbegrenzungen lehnen eine Änderung atomar ab, statt einen abgeschnittenen Ausdruck zu speichern.

Hierbei handelt es sich um Notationsbearbeitung. Sie stellt keine mathematische Äquivalenz fest, validiert keinen Beweis und erteilt kein Zertifikat; diese Operationen gehören zum Verifizierungsdienst des Hosts. Längenbegrenzungen legen keine Zeitschranke für beliebiges LaTeX oder vertrauenswürdige benutzerdefinierte Makros fest.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optionales `badges: readonly KnowledgeBadge[]`. Jedes Badge besitzt ein `label` und einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`). Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text wird in der Indexsuche berücksichtigt. Das Aktualisieren von Beobachtungen bewahrt Objektidentität, Auswahl und die Inzidenzstruktur.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet weder Beweisgültigkeit noch Aktualität von Abhängigkeiten aus einer Farbe, einer Relation oder einem erfolgreichen Layout ab. Halten Sie unabhängige Dimensionen getrennt, beispielsweise `Judgment verified` und `Review dependencies`, und bewahren Sie die exakte Beobachtungsidentität im Inspektor.

Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph`, wenn Sie durch verschachtelte Umgebungen navigieren (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), damit Fokus und Begrenzungen wiederholter Ports über Graphübergänge hinweg vorhersagbar bleiben. Derselbe Subpfad exportiert die Graph-Modell-Hilfsfunktionen `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` und `defaultKnowledgeGraphLabels` zum Validieren und Projizieren begrenzter Ansichten außerhalb von React.

## Kollaborative Bearbeitung, Entwürfe und Review-Workflows {#collaborative-editing-and-reviews}

In Kombination mit [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
stellt `@omnitron-dev/prism/components/research-editor` durchgängige Primitive
für die kollaborative Bearbeitung und Publikations-Reviews bereit:

- **Live-Zusammenarbeit & Offline-Entwürfe:** `CollaborativeResearchEditor`
  umschließt `ResearchEditor` mit `ResearchCollaboration` und
  `createNetronResearchTransport`, streamt Bereichsbearbeitungen,
  Peer-Auswahlen (`ResearchPeerSelection`), den Versionsverlauf
  (`ResearchHistoryTransport`) und Konfliktlösungen auf Regionsebene
  (`ResearchMergePlan`) und speichert gleichzeitig dauerhafte Offline-Entwürfe
  über `openResearchDraft` und `listResearchDrafts` (wobei bei gleichzeitigen
  oder widerrufenen Sitzungen `ResearchDraftConflictError` oder
  `ResearchDraftRevokedError` ausgelöst wird).
- **Große Artikel, Tabellen & visuelle Mathematik:** `createResearchArticle` /
  `createResearchArticleAsync` indizieren umfangreiche wissenschaftliche
  Manuskripte in quellpositionierte Seiten (`ResearchArticle`,
  `ResearchComparison`, `createResearchQuoteMapper`, `researchArticleLimits`,
  `researchLimits`; wird `createResearchArticleAsync` ein `signal` übergeben,
  gibt die Funktion vor dem ersten synchronen Parse-Vorgang einen Microtask ab,
  sodass überholte Bearbeitungen im selben Durchlauf übersprungen werden, und
  löscht ihren Timer bei Abbruch sofort), während `ResearchEditor` das
  Bearbeiten über Artikelseiten hinweg, das Umstrukturieren von Tabellen in
  TipTap sowie das Beibehalten von Gleichungsentwürfen über eine Neuindizierung
  hinweg unterstützt.
- **Diskussionen, Vorschläge & Workflows:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` und `ResearchNotifications`
  verbinden verankerte Textpassagen-Threads, `@`-Erwähnungen,
  Änderungsvorschläge und mehrstufige Freigabezustände mit
  Titan-Lumen-RPC-Transporten.
- **Review-Routen, Analysen & Posteingang:** `ResearchRouteBuilder` bearbeitet
  bedingte verschachtelte Freigaberouten und Reviewer-Stufen
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` und
  `ResearchReviewInsights` filtern Live-Review-Fenster (wobei gleichzeitige
  Seitenladevorgänge auf höchstens 2 pro Besuch begrenzt und nachlaufende
  Aktualisierungen zusammengefasst werden), navigieren von Trendbalken zu
  passenden Dokumenten und exportieren autorisierte CSV-/JSON-Berichte
  (`exportReviewOverview`, `researchReviewMetrics`);
  `ResearchNotificationCenter` und `ResearchInbox` zeigen persönliche
  Posteingangselemente an und synchronisieren Lesebestätigungen über Netron.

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
