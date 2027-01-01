---
sidebar_position: 12
id: "it/frontend/prism/research"
slug: "/it/docs/frontend/prism/research"
title: "Workspace per la ricerca"
description: "Documenti scientifici, editing a blocchi e grafi di conoscenza tipizzati con un tema MUI condiviso."
locale: "it"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Workspace per la ricerca {#research-workspaces}

Prism fornisce componenti componibili in modo indipendente per applicazioni di ricerca:

| Componente | Importazione | Responsabilità |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Rendering di Markdown, equazioni, diagrammi Mermaid autonomi (`embeddedMedia="text"` con allowlist rigorosa per diagrammi di flusso testuali), articoli multipagina indicizzati, confronti paginati (con navigazione tra modifiche controllata/non controllata e `renderChangeActions`) e citazioni mappate esattamente alla sorgente (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Modifica di blocchi scientifici, tabelle ed equazioni LaTeX visuali con collaborazione live su Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bozze offline persistenti (`openResearchDraft`, `listResearchDrafts`), cronologia delle revisioni, discussioni ancorate e suggerimenti |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Progettazione di percorsi di revisione condizionali multifase (`createResearchRoute`, `researchRouteError`), analisi di metriche e trend di revisione (`exportReviewOverview`, `researchReviewMetrics`) e gestione delle notifiche nella casella personale |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Ispezione di entità, relazioni tipizzate e vicinati annidati con navigazione che preserva il focus e porte limitate |

Importa il relativo subpath `styles.css` per ciascun componente e renderizzali
sotto il tema Prism dell'applicazione. Pulsanti, campi di ricerca, finestre di
inserimento e menu dei blocchi utilizzano MUI, quindi gli override dei componenti
e le impostazioni di localizzazione dell'applicazione si applicano anche
all'interno del workspace.

`parseResearchMarkdown` riconosce equazioni inline e a blocco senza caricare un
renderer di equazioni. Passa `sourceProfile="docusaurus"` a `ResearchDocument` o
`parseResearchMarkdown` quando renderizzi documenti che dichiarano anchor
espliciti `{#id}` nelle intestazioni, collegamenti `#fragment` con namespace e
callout in stile Docusaurus (`:::tip[Title]`, `:::tip "Title"`,
`:::tip{title="Title"}`, callout annidati tramite due punti aggiuntivi nella
coppia esterna, delimitatori di apertura non chiusi letterali con limiti di
profondità applicati prima dell'appiattimento, fence intatti all'interno di
codice/matematica/HTML grezzo e callout subito dopo un commento HTML completo o un
semplice `<div>` accoppiato; i blocchi HTML complessi richiedono una riga vuota; il
profilo predefinito `'research'` tratta le intestazioni in modo letterale). Il
lettore e l'editor renderizzano tramite la dipendenza KaTeX dichiarata di Prism;
il tokenizer Markdown è incluso in Prism. I consumer non devono sovrascrivere
una seconda versione del renderer. I diagrammi si centrano fino alla loro
larghezza naturale e si ridimensionano al 75% su schermi stretti prima di
scorrere orizzontalmente; i renderer personalizzati possono condividere lo stesso
dimensionamento tramite `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`.

## Un unico sistema visivo {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

I colori provengono da `theme.palette`; i raggi di editor e grafo provengono da
`theme.shape.borderRadius`. Sovrascrivili tramite il
[tema Prism](./theme.md), invece di aggiungere CSS globale per `button` o `input`.
I componenti scientifici espongono inoltre due variabili CSS ereditate:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La prima controlla i bordi strutturali. La seconda controlla il focus da tastiera
e l'indicatore di inserimento dell'editor. La selezione cambia colore senza
spostare il layout. Nodi, controlli, archi e indice ricercabile di React Flow
ereditano la stessa palette. I controlli nativi del canvas restano circoscritti
al grafo.

`className` e `sx` consentono la composizione per singola istanza. Le etichette
di grafo ed editor sono configurabili; passa un oggetto `labels` per localizzare
i relativi controlli. Lo slot `renderDetails` di un grafo può contenere
informazioni specifiche dell'applicazione su revisione e verifica senza accoppiare
Prism al backend di quell'applicazione.

## Mantenere separata la semantica di documenti e conoscenza {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

`ResearchEditor` accetta `initialSource`. La sua callback `onChange` fornisce uno
`ResearchSnapshot`; chiama `getSource()` per ottenere l'esatto sorgente corrente.
Il metodo imperativo `ResearchEditorHandle.getSnapshot()` legge lo stesso stato,
inclusa l'ultima transazione consegnata. Se un filtro ProseMirror rifiuta una
transazione di modifica del documento, del sorgente di un blocco o di un link,
l'editor solleva `source_rejected` e mantiene aperta la finestra di modifica con
l'input dell'utente intatto. Sostituisci la key React quando carichi un'edizione
diversa, oppure riconcilia esplicitamente una bozza esistente prima di
sostituirla. `readOnly` disabilita la modifica direttamente sulla superficie
contenteditable.

I widget scientifici registrati utilizzano voci esplicite di tipo/versione. Un
documento non può autorizzare nuovi widget eseguibili. I blocchi sorgente non
supportati restano preservati e la modifica del registro widget dell'host non
scarta la bozza.

`KnowledgeGraph` accetta `KnowledgeGraphData` con identità stabili per entità e
relazioni. Le relazioni hanno porte di ingresso/uscita ordinate: non vengono
appiattite in archi arbitrari a coppie. Il componente valida i riferimenti prima
della proiezione e limita il vicinato visualizzato con `visibleBudget`. Le
relazioni omesse vengono conteggiate esplicitamente. Il trascinamento modifica le
coordinate visive tramite `onLayoutChange`; non altera la relazione di
conoscenza.

I ruoli degli archi vengono misurati e posizionati insieme, con riquadri delle
etichette non sovrapposti che evitano anche i limiti dei nodi. Linee guida
punteggiate mantengono l'associazione con le etichette spostate; i ruoli
ripetuti non vengono mai uniti. `edgeLabelGap` e `edgeLabelMaxWidth` configurano
la spaziatura e il ritorno a capo. L'adattamento alla vista include l'estensione
delle etichette. Facendo clic su una linea si seleziona la relazione; il
trascinamento continua a modificare solo le coordinate. L'espansione del grafo
apre una finestra a schermo intero il cui nome accessibile deriva dal titolo
visibile del grafo (`labels.title`), e premendo Escape o Comprimi si ripristina
il focus da tastiera sul pulsante inline Espandi (`labels.expand` /
`labels.collapse`).

L'host è proprietario di persistenza, permessi, selezione delle revisioni e
verifica delle dimostrazioni. Una selezione visiva o un'equazione renderizzata
non costituisce un certificato di dimostrazione. Fornisci stato verificato e
diagnostica dall'host tramite `renderDetails` e i normali componenti Prism.

## Equazioni sul posto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

Le equazioni inline e a blocco si aprono all'interno del documento. Fai clic su
un'equazione oppure entra in un'equazione inline adiacente con un tasto freccia.
`Ctrl/Command + Shift + M` inserisce un'equazione inline. `Escape` o `Enter`
riporta al documento; `Shift + Enter` rimane disponibile per MathLive. Le frecce
ai bordi spostano la navigazione fuori dalla formula. Un'equazione a blocco senza
un vicino di testo raggiungibile crea un paragrafo modificabile all'uscita. Le
modifiche alle formule partecipano alla cronologia annulla/ripeti del documento,
incluse le modifiche dal campo sorgente LaTeX.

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

`math.labels` localizza i controlli dell'host; `math.locale` seleziona la lingua
di MathLive. MathLive utilizza una localizzazione e una tastiera virtuale a
livello di documento. Gli editor sulla stessa pagina dovrebbero condividere la
localizzazione dell'applicazione. L'host può configurare macro, scorciatoie
inline e keybinding tramite `math.options`. Si tratta di impostazioni iniziali
attendibili: rimonta l'input per sostituirle. Il testo di un documento importato
non fornisce mai configurazione eseguibile.

`MathInput` può essere usato anche in modo indipendente. Fornisci `value` e
`onChange` controllati; restituire `false` rifiuta la modifica in modo
sincrono. `onExit` restituisce il focus all'host e `onHistory` delega
annulla/ripeti alla cronologia delle transazioni dell'host. `readOnly`, etichette
e valore restano reattivi. L'host è proprietario dell'archiviazione delle bozze e
della risoluzione dei conflitti.

Il motore visivo è [MathLive](https://mathlive.io/mathfield/guides/integration/),
caricato alla prima modifica. I font sono inclusi localmente nel bundle; il
componente non carica risorse CDN, file audio o un motore di calcolo. I controlli
MUI e i colori della tastiera ereditano il tema Prism. Un sanitizer preserva il
layout matematico, il sink di input modificabile e le icone SVG locali,
rimuovendo markup attivo e riferimenti a risorse esterne. Se il caricamento
visivo fallisce, il campo sorgente LaTeX rimane utilizzabile.

Un blocco non toccato conserva il proprio sorgente esatto, inclusi i caratteri di
fine riga. Un blocco modificato viene serializzato come Markdown/LaTeX; i blocchi
adiacenti non toccati rimangono identici byte per byte. I metadati matematici
non supportati restano nell'editor a blocchi che preserva il sorgente. Uno slot
visivo vuoto viene memorizzato esplicitamente come `\placeholder{}`. Gli errori
di sintassi restano visibili con il relativo sorgente. I limiti di input e
documento rifiutano una modifica in modo atomico anziché salvare un'espressione
troncata.

Questo è editing di notazione. Non stabilisce equivalenza matematica, non valida
una dimostrazione e non rilascia un certificato; tali operazioni spettano al
servizio di verifica dell'host. I limiti di lunghezza non stabiliscono un limite
temporale per LaTeX arbitrario o macro attendibili definite dall'utente.

### Badge di osservazione nei grafi di conoscenza {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` accettano `badges?: readonly KnowledgeBadge[]`
opzionale. Ogni badge ha una `label` e un `tone` MUI opzionale (`default`,
`info`, `success`, `warning`, `error`). Il canvas e l'indice renderizzano gli
stessi chip MUI con ritorno a capo; il testo dei badge partecipa alla ricerca
nell'indice. L'aggiornamento delle osservazioni preserva l'identità dell'oggetto,
la selezione e la struttura di incidenza.

I badge sono osservazioni fornite dall'host. Prism non deduce la validità di una
dimostrazione né l'aggiornamento delle dipendenze da un colore, da una relazione
o da un layout riuscito. Mantieni separate le dimensioni indipendenti, ad esempio
`Judgment verified` e `Review dependencies`, e conserva l'identità esatta
dell'osservazione nell'ispettore.

Usa `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph`
quando navighi in vicinati annidati (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) in modo che focus e limiti
delle porte ripetute rimangano prevedibili tra le transizioni del grafo. Lo
stesso subpath esporta le utilità per il modello del grafo
`validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` e
`defaultKnowledgeGraphLabels` per validare e proiettare viste limitate al di
fuori di React.

## Modifica collaborativa, bozze e flussi di revisione {#collaborative-editing-and-reviews}

Quando abbinato a [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fornisce primitive end-to-end
per la modifica collaborativa e la revisione delle pubblicazioni:

- **Collaborazione in tempo reale e bozze offline:** `CollaborativeResearchEditor` incapsula
  `ResearchEditor` con `ResearchCollaboration` e
  `createNetronResearchTransport`, trasmettendo in streaming modifiche per intervalli, selezioni dei peer
  (`ResearchPeerSelection`), cronologia delle revisioni (`ResearchHistoryTransport`) e
  risoluzione dei conflitti a livello di regione (`ResearchMergePlan`), persistendo al contempo
  bozze offline durevoli tramite `openResearchDraft` e `listResearchDrafts`
  (sollevando `ResearchDraftConflictError` o `ResearchDraftRevokedError` in caso di
  sessioni concorrenti o revocate).
- **Articoli di grandi dimensioni, diagrammi, confronti e matematica visiva:** `createResearchArticle` /
  `createResearchArticleAsync` indicizzano manoscritti scientifici di grandi dimensioni in
  pagine posizionate nel sorgente (`ResearchArticle`, `ResearchComparison` — che supporta
  `initialChangeIndex`, `changeIndex` / `onChangeIndexChange(index, change)` controllati
  e `renderChangeActions(change, index)` — componente autonomo `ResearchDiagram` con
  `embeddedMedia?: 'inline' | 'text'` per consentire diagrammi di flusso rigorosamente solo testo prima
  di caricare Mermaid mantenendo i motori non-Mermaid come blocchi sorgente,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; quando viene
  fornito un `signal` a `createResearchArticleAsync`, cede una microtask
  prima del primo parsing sincrono in modo che le modifiche superate nello stesso turno saltino il lavoro e
  azzera immediatamente il proprio timer in caso di annullamento), mentre `ResearchEditor` supporta la modifica
  tra le pagine dell'articolo, la ristrutturazione delle tabelle in TipTap e il mantenimento delle bozze
  delle equazioni durante la reindicizzazione.
- **Discussioni, suggerimenti e flussi di lavoro (tipi di configurazione/trasporto):** le
  interfacce TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` e `ResearchNotifications` (esportazioni solo di tipo passate come
  prop a `CollaborativeResearchEditor`) collegano thread ancorati a passaggi del testo,
  menzioni `@`, modifiche proposte e stati di approvazione multifase ai trasporti RPC
  di Titan-Lumen.
- **Percorsi di revisione, analisi e casella in arrivo:** `ResearchRouteBuilder` modifica percorsi
  di approvazione condizionali nidificati e fasi di revisione (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` e `ResearchReviewInsights`
  filtrano le finestre di revisione in tempo reale (limitando i caricamenti concorrenti delle pagine a un massimo di 2 per
  visita e accorpando gli aggiornamenti finali), navigano dalle barre delle tendenze ai documenti
  corrispondenti ed esportano report CSV/JSON autorizzati (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` e `ResearchInbox`
  mostrano gli elementi personali della casella in arrivo e sincronizzano le conferme di lettura su Netron.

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
