---
sidebar_position: 12
id: "it/frontend/prism/research"
slug: "/it/docs/frontend/prism/research"
title: "Spazi di lavoro di ricerca"
description: "Documenti scientifici, modifica a blocchi e grafi di conoscenza tipizzati con un tema MUI condiviso."
locale: "it"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# Spazi di lavoro di ricerca {#research-workspaces}

Prism fornisce componenti componibili in modo indipendente per le applicazioni di ricerca:

| Componente | Import | Responsabilità |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Eseguono il rendering di Markdown, equazioni, diagrammi, articoli multipagina indicizzati, confronti paginati e citazioni esatte mappate alla sorgente (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Modificano blocchi scientifici, tabelle ed equazioni LaTeX visive con collaborazione live su Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bozze offline persistenti (`openResearchDraft`, `listResearchDrafts`), cronologia delle revisioni, discussioni ancorate e suggerimenti |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Progettano percorsi di revisione condizionali multifase (`createResearchRoute`, `researchRouteError`), ispezionano metriche analitiche e trend di revisione (`exportReviewOverview`, `researchReviewMetrics`) e gestiscono le notifiche della posta in arrivo personale |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Ispezionano entità, relazioni tipizzate e dintorni annidati con navigazione che preserva il focus e porte limitate |

Importa il corrispondente sottopercorso `styles.css` per ciascun componente. Eseguine
il rendering sotto il tema Prism dell'applicazione. Pulsanti, campi di ricerca, finestre
di dialogo di inserimento e menu dei blocchi utilizzano MUI, quindi gli override dei componenti
e le impostazioni di localizzazione dell'applicazione si applicano anche all'interno dello spazio di lavoro.

`parseResearchMarkdown` riconosce le equazioni inline e a blocco senza caricare un
renderer di equazioni. Passa `sourceProfile="docusaurus"` a `ResearchDocument` o a
`parseResearchMarkdown` quando esegui il rendering di documenti che dichiarano ancoraggi di intestazione
espliciti `{#id}` e collegamenti `#fragment` con namespace (il profilo predefinito `'research'`
tratta le intestazioni in modo letterale). Il lettore e l'editor eseguono il rendering tramite la dipendenza KaTeX
dichiarata da Prism; il tokenizer Markdown è incluso in Prism. I consumer non devono
eseguire l'override di una seconda versione del renderer. I diagrammi vengono centrati fino alla loro larghezza
naturale e si riducono al 75% su schermi stretti prima di scorrere orizzontalmente; i renderer
personalizzati possono condividere lo stesso dimensionamento tramite `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`.

## Un unico sistema visivo {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

I colori provengono da `theme.palette`; i raggi di editor e grafo provengono da
`theme.shape.borderRadius`. Esegui l'override di questi valori tramite il
[tema di Prism](./theme.md), invece di aggiungere CSS globale per `button` o `input`.
I componenti scientifici espongono inoltre due variabili CSS ereditate:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La prima controlla i confini strutturali. La seconda controlla il focus da tastiera
e l'indicatore di inserimento dell'editor. La selezione cambia colore senza spostare
il layout. I nodi, i controlli, gli archi di React Flow e l'indice ricercabile ereditano
la stessa palette. I controlli nativi del canvas rimangono circoscritti al grafo.

`className` e `sx` consentono la composizione per singola istanza. Le etichette del grafo e dell'editor sono
configurabili; passa un oggetto `labels` per localizzarne i controlli. Lo slot
`renderDetails` di un grafo può contenere informazioni di revisione e verifica specifiche
dell'applicazione senza accoppiare Prism al backend di tale applicazione.

## Mantenere separate la semantica dei documenti e della conoscenza {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

`ResearchEditor` accetta `initialSource`. La sua callback `onChange` restituisce un
`ResearchSnapshot`; chiama `getSource()` per ottenere la sorgente esatta corrente.
Il metodo imperativo `ResearchEditorHandle.getSnapshot()` legge lo stesso stato,
inclusa l'ultima transazione consegnata. Sostituisci la chiave React quando carichi
un'edizione diversa, oppure riconcilia esplicitamente una bozza esistente prima di sostituirla.
`readOnly` disabilita la modifica sulla superficie contenteditable stessa.

I widget scientifici registrati utilizzano voci esplicite di tipo/versione. Un documento
non può autorizzare nuovi widget eseguibili. I blocchi sorgente non supportati vengono
preservati e la modifica del registro dei widget dell'host non scarta la bozza.

`KnowledgeGraph` accetta `KnowledgeGraphData` con identità stabili per entità e
relazioni. Le relazioni hanno porte di ingresso/uscita ordinate: non vengono appiattite
in archi arbitrari a coppie. Il componente valida i riferimenti prima della
proiezione e limita il dintorno visualizzato con `visibleBudget`.
Le relazioni omesse vengono conteggiate esplicitamente. Il trascinamento modifica le coordinate
visive tramite `onLayoutChange`; non modifica la relazione di conoscenza.

I ruoli degli archi vengono misurati e posizionati insieme, con riquadri delle etichette
non sovrapposti che evitano anche i limiti dei nodi. Linee guida tratteggiate mantengono
l'associazione con le etichette spostate; i ruoli ripetuti non vengono mai uniti.
`edgeLabelGap` e `edgeLabelMaxWidth` configurano la spaziatura e l'andata a capo.
L'adattamento alla vista include l'estensione delle etichette. Facendo clic su una linea
si seleziona la relazione; il trascinamento continua a modificare solo le coordinate.
L'espansione del grafo apre una finestra di dialogo a schermo intero il cui nome accessibile
proviene dal titolo visibile del grafo (`labels.title`), e premendo Escape o Comprimi
il focus da tastiera viene ripristinato sul pulsante inline Espandi (`labels.expand` /
`labels.collapse`).

L'host è proprietario della persistenza, dei permessi, della selezione delle revisioni e della verifica delle dimostrazioni.
Una selezione visiva o un'equazione renderizzata non costituisce un certificato di dimostrazione. Fornisci
lo stato verificato e la diagnostica dall'host tramite `renderDetails` e i normali
componenti Prism.

## Equazioni sul posto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

Le equazioni inline e in blocco si aprono all'interno del documento. Fai clic su un'equazione oppure
entra in un'equazione inline adiacente con un tasto freccia. `Ctrl/Command + Shift + M`
inserisce un'equazione inline. `Escape` o `Enter` ritorna al documento;
`Shift + Enter` rimane disponibile per MathLive. Le frecce ai bordi escono dalla
formula. Un'equazione in blocco senza alcun vicino testuale raggiungibile crea un
paragrafo modificabile all'uscita. Le modifiche alle formule partecipano alla cronologia
annulla/ripeti del documento, incluse le modifiche dal campo sorgente LaTeX.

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

`math.labels` localizza i controlli dell'host; `math.locale` seleziona la localizzazione
di MathLive. MathLive utilizza una localizzazione e una tastiera virtuale a livello di documento. Gli editor su
una stessa pagina dovrebbero condividere la localizzazione dell'applicazione. L'host può configurare macro,
scorciatoie inline e associazioni di tasti tramite `math.options`. Queste sono impostazioni
iniziali e attendibili: rimonta l'input per sostituirle. Il testo di un documento importato
non fornisce mai configurazione eseguibile.

`MathInput` può essere utilizzato anche in modo indipendente. Fornisci `value` e
`onChange` controllati; restituire `false` rifiuta la modifica in modo sincrono. `onExit` restituisce
il focus all'host e `onHistory` delega annulla/ripeti alla relativa cronologia delle transazioni.
`readOnly`, le etichette e il valore rimangono reattivi. L'host gestisce l'archiviazione delle bozze
e la risoluzione dei conflitti.

Il motore visivo è [MathLive](https://mathlive.io/mathfield/guides/integration/),
caricato alla prima modifica. I font sono inclusi localmente nel bundle; il componente non carica
risorse CDN, file audio o un motore di calcolo. I controlli MUI e i colori della tastiera
ereditano il tema Prism. Un sanitizer preserva il layout matematico, il sink di input
modificabile e le icone SVG locali, rimuovendo al contempo il markup attivo e i riferimenti a risorse
esterne. Se il caricamento visivo fallisce, il campo sorgente LaTeX rimane utilizzabile.

Un blocco non modificato conserva la sua sorgente esatta, incluse le interruzioni di riga. Un blocco
modificato viene serializzato come Markdown/LaTeX; i blocchi adiacenti non toccati rimangono
identici byte per byte. I metadati matematici non supportati rimangono nell'editor di blocchi che
preserva la sorgente. Uno slot visivo vuoto viene memorizzato esplicitamente come `\placeholder{}`. Gli errori
di sintassi rimangono visibili con la propria sorgente. I limiti di input e di documento rifiutano una
modifica in modo atomico anziché salvare un'espressione troncata.

Si tratta di modifica della notazione. Non stabilisce l'equivalenza matematica,
non convalida una dimostrazione né rilascia un certificato; tali operazioni spettano al servizio
di verifica dell'host. I limiti di lunghezza non stabiliscono un limite temporale per codice LaTeX
arbitrario o macro definite dall'utente attendibili.

### Badge di osservazione nei grafi di conoscenza {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` accettano l'attributo opzionale `badges: readonly KnowledgeBadge[]`.
Ciascun badge ha una `label` e un `tone` MUI opzionale (`default`, `info`, `success`, `warning`, `error`).
Il canvas e l'indice eseguono il rendering degli stessi chip MUI con a capo automatico; il testo del badge partecipa alla ricerca nell'indice.
L'aggiornamento delle osservazioni preserva l'identità dell'oggetto, la selezione e la struttura di incidenza.

I badge sono osservazioni fornite dall'host. Prism non deduce la validità di una dimostrazione o l'attualità delle dipendenze
da un colore, da una relazione o da un layout riuscito. Mantieni separate le dimensioni indipendenti, ad esempio
`Judgment verified` e `Review dependencies`, e conserva l'identità esatta dell'osservazione nell'ispettore.

Usa `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph`
quando navighi in dintorni annidati (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) affinché il focus e i limiti delle porte
ripetute rimangano prevedibili tra le transizioni del grafo. Lo stesso sottopercorso esporta
le utilità del modello di grafo `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` e `defaultKnowledgeGraphLabels` per validare e proiettare
viste limitate al di fuori di React.

## Modifica collaborativa, bozze e flussi di revisione {#collaborative-editing-and-reviews}

Quando associato a [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fornisce primitive complete per
la modifica collaborativa e la revisione delle pubblicazioni:

- **Collaborazione live e bozze offline:** `CollaborativeResearchEditor` incapsula
  `ResearchEditor` con `ResearchCollaboration` e
  `createNetronResearchTransport`, trasmettendo in streaming le modifiche di intervallo, le selezioni dei peer
  (`ResearchPeerSelection`), la cronologia delle revisioni (`ResearchHistoryTransport`) e la
  risoluzione dei conflitti a livello di regione (`ResearchMergePlan`), persistendo al contempo
  bozze offline durevoli tramite `openResearchDraft` e `listResearchDrafts`
  (sollevando `ResearchDraftConflictError` o `ResearchDraftRevokedError` su
  sessioni concorrenti o revocate).
- **Articoli ampi, tabelle e matematica visiva:** `createResearchArticle` /
  `createResearchArticleAsync` indicizzano manoscritti scientifici di grandi dimensioni in
  pagine posizionate rispetto alla sorgente (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`),
  mentre `ResearchEditor` supporta la modifica tra le pagine dell'articolo, la ristrutturazione
  delle tabelle in TipTap e il mantenimento delle bozze delle equazioni durante la reindicizzazione.
- **Discussioni, suggerimenti e flussi di lavoro:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` e `ResearchNotifications` collegano
  thread di passaggi ancorati, menzioni `@`, modifiche proposte e stati di approvazione
  multifase ai trasporti RPC di Titan-Lumen.
- **Percorsi di revisione, metriche analitiche e posta in arrivo:** `ResearchRouteBuilder` modifica
  percorsi di approvazione annidati condizionali e fasi dei revisori (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` e `ResearchReviewInsights`
  filtrano le finestre di revisione live, navigano dalle barre dei trend ai documenti corrispondenti ed
  esportano report CSV/JSON autorizzati (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` e `ResearchInbox`
  mostrano gli elementi della posta in arrivo personale e sincronizzano le conferme di lettura su Netron.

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
