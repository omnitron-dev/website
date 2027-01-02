---
sidebar_position: 12
id: "de/frontend/prism/research"
slug: "/de/docs/frontend/prism/research"
title: "Forschungs-Workspaces"
description: "Wissenschaftliche Dokumente, Block-Bearbeitung und typisierte Wissensgraphen mit einem gemeinsamen MUI-Theme."
locale: "de"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Forschungs-Workspaces {#research-workspaces}

Prism stellt unabhängig kombinierbare Komponenten für Forschungsanwendungen bereit:

| Komponente | Import | Zuständigkeit |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Darstellung von Markdown, Gleichungen, eigenständigen Mermaid-Diagrammen (strikte Text-Flussdiagramm-Allowlist bei `embeddedMedia="text"`), indexierten mehrseitigen Artikeln, seitenbasierten Vergleichen (mit kontrollierter/unkontrollierter Änderungsnavigation und `renderChangeActions`) sowie exakt quellenzugeordneten Zitaten (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Bearbeitung wissenschaftlicher Blöcke, Tabellen und visueller LaTeX-Gleichungen mit Live-Kollaboration über Netron (`ResearchCollaboration`, `createNetronResearchTransport`), dauerhaften Offline-Entwürfen (`openResearchDraft`, `listResearchDrafts`), Revisionsverlauf, verankerten Diskussionen und Änderungsvorschlägen |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Gestaltung bedingter mehrstufiger Review-Routen (`createResearchRoute`, `researchRouteError`), Analyse von Review-Kennzahlen und -Trends (`exportReviewOverview`, `researchReviewMetrics`) sowie Darstellung persönlicher Posteingangsbenachrichtigungen, gesteuert durch den UI-freien Controller `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspektion von Entitäten, typisierten Relationen und verschachtelten Nachbarschaften mit fokuserhaltender Navigation und begrenzten Ports |

Importieren Sie den entsprechenden `styles.css`-Subpfad für jede Komponente und rendern Sie diese unter dem Prism-Theme der Anwendung. Schaltflächen, Suchfelder, Einfügedialoge und Blockmenüs verwenden MUI, sodass Komponenten-Overrides und Locale-Einstellungen der Anwendung auch innerhalb des Workspace greifen.

`parseResearchMarkdown` erkennt Inline- und Blockgleichungen, ohne einen Gleichungs-Renderer zu laden. Übergeben Sie `sourceProfile="docusaurus"` an `ResearchDocument` oder `parseResearchMarkdown`, wenn Sie Dokumente rendern, die explizite `{#id}`-Überschriftenanker, `#fragment`-Links mit Namespace sowie Callouts im Docusaurus-Stil deklarieren (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, verschachtelte Callouts über zusätzliche Doppelpunkte am äußeren Paar, wörtlich behandelte ungepaarte Öffnungsmarker mit Tiefenbegrenzung vor dem Abflachen, intakte Fences innerhalb von Code/Mathematik/Raw-HTML sowie Callouts unmittelbar nach einem vollständigen HTML-Kommentar oder einem einfachen gepaarten `<div>`; komplexe HTML-Blöcke erfordern eine Leerzeile; das Standardprofil `'research'` behandelt Überschriften wörtlich). Reader und Editor rendern über die deklarierte KaTeX-Abhängigkeit von Prism; der Markdown-Tokenizer wird mit Prism ausgeliefert. Konsumenten müssen keine zweite Renderer-Version überschreiben. Diagramme werden bis zu ihrer natürlichen Breite zentriert und schrumpfen auf schmalen Bildschirmen auf 75 %, bevor horizontal gescrollt wird; eigene Renderer können dieselbe Größenberechnung über `diagramMediaStyle(viewBox, fit)` und `useDiagramFontRevision(fontFamily)` aus `@omnitron-dev/prism/components/doc-layout` nutzen.

## Ein einheitliches visuelles System {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="de" />

Farben stammen aus `theme.palette`; Radien für Editor und Graph stammen aus `theme.shape.borderRadius`. Überschreiben Sie diese über das [Prism-Theme](./theme.md), statt globales CSS für `button` oder `input` hinzuzufügen. Die wissenschaftlichen Komponenten stellen zudem zwei vererbte CSS-Variablen bereit:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

Die erste Variable steuert strukturelle Begrenzungen. Die zweite steuert den Tastaturfokus und den Einfügeindikator des Editors. Eine Auswahl ändert die Farbe, ohne das Layout zu verschieben. React-Flow-Knoten, Steuerelemente, Kanten und der durchsuchbare Index erben dieselbe Farbpalette. Native Canvas-Steuerelemente bleiben auf den Graphen beschränkt.

`className` und `sx` ermöglichen eine instanzspezifische Komposition. Beschriftungen für Graph und Editor sind konfigurierbar; übergeben Sie ein `labels`-Objekt, um deren Steuerelemente zu lokalisieren. Der `renderDetails`-Slot eines Graphen kann anwendungsspezifische Revisions- und Verifizierungsinformationen aufnehmen, ohne Prism an das Backend dieser Anwendung zu koppeln.

## Dokument- und Wissenssemantik getrennt halten {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="de" />

`ResearchEditor` akzeptiert `initialSource`. Sein `onChange`-Callback liefert einen `ResearchSnapshot`; rufen Sie `getSource()` auf, um den exakten aktuellen Quelltext zu erhalten. Das imperative `ResearchEditorHandle.getSnapshot()` liest denselben Zustand einschließlich der zuletzt ausgelieferten Transaktion. Lehnt ein ProseMirror-Filter eine Dokument-, Blockquelltext- oder Link-Bearbeitungstransaktion ab, löst der Editor `source_rejected` aus und lässt den Bearbeitungsdialog mit den unveränderten Eingaben der Nutzer geöffnet. Ersetzen Sie den React-Key, wenn Sie eine andere Fassung laden, oder führen Sie vor dem Ersetzen explizit einen Abgleich eines bestehenden Entwurfs durch. `readOnly` deaktiviert die Bearbeitung direkt auf der contenteditable-Oberfläche.

Registrierte wissenschaftliche Widgets verwenden explizite Typ-/Versionseinträge. Ein Dokument kann keine neuen ausführbaren Widgets autorisieren. Nicht unterstützte Quellblöcke bleiben erhalten, und eine Änderung der Widget-Registry des Hosts verwirft den Entwurf nicht.

`KnowledgeGraph` erwartet `KnowledgeGraphData` mit stabilen Entitäts- und Relationsidentitäten. Relationen besitzen geordnete Eingangs-/Ausgangs-Ports: Sie werden nicht in beliebige paarweise Kanten verflacht. Die Komponente validiert Referenzen vor der Projektion und begrenzt die angezeigte Nachbarschaft über `visibleBudget`. Ausgelassene Relationen werden explizit gezählt. Durch Ziehen ändern sich die visuellen Koordinaten über `onLayoutChange`; die Wissensrelation selbst bleibt unverändert.

Kantenrollen werden gemeinsam vermessen und platziert – mit überlappungsfreien Beschriftungsfeldern, die auch Knotengrenzen ausweichen. Punktierte Führungslinien erhalten die Zuordnung zu verschobenen Beschriftungen; wiederholte Rollen werden niemals zusammengeführt. `edgeLabelGap` und `edgeLabelMaxWidth` konfigurieren Abstand und Umbruch. Die Ansichtsanpassung („Fit-to-view“) schließt die Ausdehnung der Beschriftungen ein. Ein Klick auf eine Linie wählt die Relation aus; Ziehen ändert weiterhin nur Koordinaten. Das Erweitern des Graphen öffnet einen Vollbilddialog, dessen barrierefreier Name aus dem sichtbaren Graphtitel (`labels.title`) stammt; das Drücken von Escape oder „Einklappen“ gibt den Tastaturfokus an die Inline-Schaltfläche zum Erweitern (`labels.expand` / `labels.collapse`) zurück.

Persistenz, Berechtigungen, Revisionsauswahl und Beweisprüfung liegen in der Verantwortung des Hosts. Eine visuelle Auswahl oder eine gerenderte Gleichung ist kein Beweiszertifikat. Stellen Sie verifizierte Statusinformationen und Diagnosen vom Host über `renderDetails` und reguläre Prism-Komponenten bereit.

## Gleichungen direkt im Dokument {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="de" />

Inline- und abgesetzte Gleichungen werden direkt im Dokument geöffnet. Klicken Sie auf eine Gleichung oder wechseln Sie mit einer Pfeiltaste in eine angrenzende Inline-Gleichung. `Ctrl/Command + Shift + M` fügt eine Inline-Gleichung ein. `Escape` oder `Enter` kehrt ins Dokument zurück; `Shift + Enter` bleibt für MathLive verfügbar. Pfeiltasten an den Formelrändern navigieren aus der Formel heraus. Eine abgesetzte Gleichung ohne erreichbaren Textnachbarn erzeugt beim Verlassen einen bearbeitbaren Absatz. Bearbeitungen an Formeln nehmen am Rückgängig-/Wiederherstellen-Verlauf des Dokuments teil, einschließlich Änderungen aus dem LaTeX-Quellfeld.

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

`math.labels` lokalisiert die Host-Steuerelemente; `math.locale` wählt die Locale von MathLive. MathLive verwendet eine dokumentweite Locale und virtuelle Tastatur. Editoren auf derselben Seite sollten die Locale der Anwendung teilen. Der Host kann Makros, Inline-Kürzel und Tastenkombinationen über `math.options` konfigurieren. Dies sind initiale, vertrauenswürdige Einstellungen: Hängen Sie das Eingabefeld neu ein (Remount), um sie zu ersetzen. Importierter Dokumenttext liefert niemals ausführbare Konfiguration.

`MathInput` kann auch eigenständig verwendet werden. Übergeben Sie kontrollierte `value`- und `onChange`-Props; gibt `onChange` `false` zurück, wird die Bearbeitung synchron abgelehnt. `onExit` gibt den Fokus an den Host zurück, und `onHistory` delegiert Rückgängig/Wiederherstellen an dessen Transaktionsverlauf. `readOnly`, Beschriftungen und `value` bleiben reaktiv. Entwurfsspeicherung und Konfliktlösung liegen beim Host.

Die visuelle Engine ist [MathLive](https://mathlive.io/mathfield/guides/integration/), die bei der ersten Bearbeitung geladen wird. Schriftarten sind lokal gebündelt; die Komponente lädt keine CDN-Assets, Audiodateien oder eine Compute-Engine. MUI-Steuerelemente und Tastaturfarben erben das Prism-Theme. Ein Sanitizer erhält das mathematische Layout, die bearbeitbare Eingabesenke und lokale SVG-Icons, während aktives Markup und Verweise auf externe Ressourcen entfernt werden. Schlägt das Laden der visuellen Ansicht fehl, bleibt das LaTeX-Quellfeld nutzbar.

Ein unberührter Block behält seinen exakten Quelltext einschließlich der Zeilenenden. Ein bearbeiteter Block wird als Markdown/LaTeX serialisiert; benachbarte unberührte Blöcke bleiben byte-identisch. Nicht unterstützte Mathematik-Metadaten verbleiben im quelltextbewahrenden Block-Editor. Ein leeres visuelles Eingabefeld wird explizit als `\placeholder{}` gespeichert. Syntaxfehler bleiben zusammen mit ihrem Quelltext sichtbar. Eingabe- und Dokumentgrenzwerte lehnen eine Änderung atomar ab, statt einen abgeschnittenen Ausdruck zu speichern.

Dies ist reine Notationsbearbeitung. Sie stellt weder mathematische Äquivalenz her, noch validiert sie einen Beweis oder erteilt ein Zertifikat; diese Vorgänge gehören zum Verifizierungsdienst des Hosts. Längenbegrenzungen setzen keine Zeitgrenze für beliebiges LaTeX oder vertrauenswürdige benutzerdefinierte Makros.

### Beobachtungs-Badges in Wissensgraphen {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` und `KnowledgeRelation` akzeptieren optional `badges: readonly KnowledgeBadge[]`. Jedes Badge besitzt ein `label` und einen optionalen MUI-`tone` (`default`, `info`, `success`, `warning`, `error`). Canvas und Index rendern dieselben umbrechenden MUI-Chips; der Badge-Text wird in der Indexsuche berücksichtigt. Das Aktualisieren von Beobachtungen erhält Objektidentität, Auswahl und die Inzidenzstruktur.

Badges sind vom Host bereitgestellte Beobachtungen. Prism leitet aus einer Farbe, einer Relation oder einem erfolgreichen Layout weder Beweisgültigkeit noch Aktualität von Abhängigkeiten ab. Halten Sie unabhängige Dimensionen getrennt – zum Beispiel `Judgment verified` und `Review dependencies` – und bewahren Sie die exakte Beobachtungsidentität im Inspektor.

Verwenden Sie `useKnowledgeNavigation` aus `@omnitron-dev/prism/components/knowledge-graph` bei der Navigation durch verschachtelte Nachbarschaften (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`), damit Fokus und Begrenzungen wiederholter Ports über Graph-Übergänge hinweg vorhersagbar bleiben. Derselbe Subpfad exportiert die Graph-Modell-Hilfsfunktionen `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` und `defaultKnowledgeGraphLabels` zum Validieren und Projizieren begrenzter Ansichten außerhalb von React.

## Kollaboratives Bearbeiten, Entwürfe und Review-Workflows {#collaborative-editing-and-reviews}

In Kombination mit [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx)
stellt `@omnitron-dev/prism/components/research-editor` durchgängige Primitive
für kollaboratives Bearbeiten und Publikations-Reviews bereit:

- **Live-Kollaboration & Offline-Entwürfe:** `CollaborativeResearchEditor` umhüllt
  `ResearchEditor` mit `ResearchCollaboration` und
  `createNetronResearchTransport` und streamt Bereichsänderungen,
  Peer-Auswahlen (`ResearchPeerSelection`), den Revisionsverlauf
  (`ResearchHistoryTransport`) sowie Konfliktlösungen auf Regionsebene
  (`ResearchMergePlan`), während beständige Offline-Entwürfe über
  `openResearchDraft` und `listResearchDrafts` persistiert werden (wobei bei
  nebenläufigen oder widerrufenen Sitzungen `ResearchDraftConflictError` bzw.
  `ResearchDraftRevokedError` ausgelöst wird).
- **Große Artikel, Diagramme, Vergleiche & visuelle Mathematik:** `createResearchArticle` /
  `createResearchArticleAsync` indizieren umfangreiche wissenschaftliche
  Manuskripte in quellpositionierte Seiten (`ResearchArticle`, `ResearchComparison` —
  mit Unterstützung für `initialChangeIndex`, gesteuertes `changeIndex` /
  `onChangeIndexChange(index, change)` und `renderChangeActions(change, index)` —
  eigenständiges `ResearchDiagram` mit `embeddedMedia?: 'inline' | 'text'`, das
  strikte reine Text-Flussdiagramme vor dem Laden von Mermaid ermöglicht und
  Nicht-Mermaid-Engines als Quellblöcke belässt, `createResearchQuoteMapper`,
  `researchArticleLimits`, `researchLimits`; wird `signal` an
  `createResearchArticleAsync` übergeben, gibt die Funktion vor dem ersten
  synchronen Parse-Vorgang einen Microtask ab, sodass überholte Bearbeitungen im
  selben Turn übersprungen werden, und löscht ihren Timer bei Abbruch sofort),
  während `ResearchEditor` das Bearbeiten über Artikelseiten hinweg, das
  Umstrukturieren von Tabellen in TipTap sowie das Beibehalten von
  Gleichungsentwürfen über eine Neuindizierung hinweg unterstützt.
- **Diskussionen, Vorschläge & Workflows (Konfigurations-/Transporttypen):** Die
  TypeScript-Interfaces `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` und `ResearchNotifications` (reine Typ-Exporte, die als
  Props an `CollaborativeResearchEditor` übergeben werden) verbinden verankerte
  Passagen-Threads, `@`-Erwähnungen, Änderungsvorschläge und mehrstufige
  Freigabezustände mit Titan-Lumen-RPC-Transporten.
- **Review-Routen, Analysen & Posteingang:** `ResearchRouteBuilder` bearbeitet
  bedingte, verschachtelte Freigaberouten und Reviewer-Stufen (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` und `ResearchReviewInsights`
  filtern Live-Review-Fenster (begrenzen nebenläufige Seitenladevorgänge auf
  höchstens 2 pro Besuch und fassen nachlaufende Aktualisierungen zusammen),
  navigieren von Trendbalken zu passenden Dokumenten und exportieren autorisierte
  CSV/JSON-Berichte (`exportReviewOverview`, `researchReviewMetrics`);
  `<ResearchNotificationCenter inbox={...} />` rendert persönliche
  Posteingangseinträge, gesteuert durch die UI-lose Controller-Klasse
  `ResearchInbox` (`new ResearchInbox(transport)`), die Lesebestätigungen über
  Netron synchronisiert.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
