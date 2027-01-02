---
sidebar_position: 12
id: "it/frontend/prism/research"
slug: "/it/docs/frontend/prism/research"
title: "Spazi di lavoro per la ricerca"
description: "Documenti scientifici, modifica a blocchi e grafi della conoscenza tipizzati con un tema MUI condiviso."
locale: "it"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Spazi di lavoro per la ricerca {#research-workspaces}

Prism fornisce componenti componibili in modo indipendente per le applicazioni di ricerca:

| Componente | Importazione | Responsabilità |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Rendering di Markdown, equazioni, diagrammi Mermaid autonomi (allowlist rigorosa di diagrammi di flusso testuali con `embeddedMedia="text"`), articoli multipagina indicizzati, confronti impaginati (con navigazione delle modifiche controllata/non controllata e `renderChangeActions`) e citazioni esatte mappate sulla sorgente (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Modifica di blocchi scientifici, tabelle ed equazioni LaTeX visuali con collaborazione live tramite Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bozze offline persistenti (`openResearchDraft`, `listResearchDrafts`), cronologia delle revisioni, discussioni ancorate e suggerimenti |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Progettazione di percorsi di revisione condizionali multifase (`createResearchRoute`, `researchRouteError`), analisi delle metriche e delle tendenze di revisione (`exportReviewOverview`, `researchReviewMetrics`) e rendering delle notifiche personali della casella in ingresso gestite dal controller senza UI `ResearchInbox` (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Ispezione di entità, relazioni tipizzate e vicinati annidati con navigazione che preserva il focus e porte vincolate |

Importa il corrispondente sottopercorso `styles.css` per ciascun componente ed esegui il rendering
sotto il tema Prism dell'applicazione. Pulsanti, campi di ricerca, finestre di dialogo di inserimento
e menu dei blocchi utilizzano MUI, pertanto gli override dei componenti dell'applicazione e le impostazioni
di localizzazione si applicano anche all'interno dello spazio di lavoro.

`parseResearchMarkdown` riconosce le equazioni in linea e a blocco senza caricare un
motore di rendering per le equazioni. Passa `sourceProfile="docusaurus"` a `ResearchDocument` o a
`parseResearchMarkdown` quando esegui il rendering di documenti che dichiarano ancoraggi espliciti `{#id}`
nelle intestazioni, collegamenti `#fragment` con namespace e callout in stile Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout annidati tramite
due punti aggiuntivi sulla coppia esterna, aperture non bilanciate letterali con limiti di profondità
applicati prima dell'appiattimento, delimitatori intatti all'interno di codice/matematica/HTML grezzo e callout
immediatamente successivi a un commento HTML completo o a una semplice coppia `<div>`; i blocchi HTML complessi
richiedono una riga vuota; il profilo predefinito `'research'` tratta le intestazioni
letteralmente). Il lettore e l'editor eseguono il rendering tramite la dipendenza KaTeX dichiarata da
Prism; il tokenizzatore Markdown è distribuito insieme a Prism. I consumatori non hanno bisogno di
sovrascrivere una seconda versione del renderer. I diagrammi si centrano fino alla loro larghezza naturale
e si ridimensionano al 75% sugli schermi stretti prima di attivare lo scorrimento orizzontale; i renderer
personalizzati possono condividere lo stesso dimensionamento tramite `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`.

## Un unico sistema visivo {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

I colori provengono da `theme.palette`; i raggi di curvatura di editor e grafo provengono da
`theme.shape.borderRadius`. Sovrascrivili tramite il
[tema Prism](./theme.md), invece di aggiungere CSS globali per `button` o `input`.
I componenti scientifici espongono inoltre due variabili CSS ereditate:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La prima controlla i bordi strutturali. La seconda controlla il focus da tastiera
e l'indicatore di inserimento dell'editor. La selezione cambia colore senza spostare
il layout. I nodi, i controlli, gli archi di React Flow e l'indice ricercabile ereditano
la stessa tavolozza. I controlli nativi della canvas restano limitati all'ambito del grafo.

`className` e `sx` consentono la composizione per singola istanza. Le etichette del grafo e dell'editor sono
configurabili; passa un oggetto `labels` per localizzarne i controlli. Lo slot
`renderDetails` di un grafo può contenere informazioni specifiche dell'applicazione su revisione e verifica
senza accoppiare Prism al backend di quell'applicazione.

## Mantenere separata la semantica dei documenti e della conoscenza {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

`ResearchEditor` accetta `initialSource`. La sua callback `onChange` restituisce uno
`ResearchSnapshot`; chiama `getSource()` per ottenere la sorgente esatta corrente.
Il metodo imperativo `ResearchEditorHandle.getSnapshot()` legge lo stesso stato,
inclusa l'ultima transazione consegnata. Se un filtro ProseMirror rifiuta una
transazione di modifica di documento, sorgente di blocco o collegamento, l'editor solleva
`source_rejected` e mantiene aperta la finestra di dialogo di modifica con l'input dell'utente
intatto. Sostituisci la chiave React quando carichi
un'edizione diversa oppure riconcilia esplicitamente una bozza esistente prima di sostituirla.
`readOnly` disabilita la modifica direttamente sulla superficie `contenteditable`.

I widget scientifici registrati utilizzano voci esplicite di tipo/versione. Un documento
non può autorizzare nuovi widget eseguibili. I blocchi sorgente non supportati vengono
preservati e la modifica del registro dei widget dell'host non scarta la bozza.

`KnowledgeGraph` accetta `KnowledgeGraphData` con identità stabili per entità e relazioni.
Le relazioni dispongono di porte di ingresso/uscita ordinate: non vengono appiattite
in archi arbitrari a coppie. Il componente convalida i riferimenti prima della
proiezione e limita il vicinato visualizzato tramite `visibleBudget`.
Le relazioni omesse vengono conteggiate esplicitamente. Il trascinamento modifica le coordinate visive
tramite `onLayoutChange`; non altera la relazione di conoscenza.

I ruoli degli archi vengono misurati e posizionati insieme, con riquadri delle etichette non sovrapposti
che evitano anche i limiti dei nodi. Linee guida tratteggiate mantengono l'associazione con le etichette
spostate; i ruoli ripetuti non vengono mai uniti. `edgeLabelGap` e `edgeLabelMaxWidth`
configurano la spaziatura e l'a capo automatico. L'adattamento alla vista include l'estensione delle etichette. Facendo clic
su una linea si seleziona la relazione; il trascinamento continua a modificare solo le coordinate.
L'espansione del grafo apre una finestra di dialogo a schermo intero il cui nome accessibile deriva
dal titolo visibile del grafo (`labels.title`), e premendo Escape o Comprimi
si ripristina il focus da tastiera sul pulsante Espandi inline (`labels.expand` /
`labels.collapse`).

L'host è responsabile di persistenza, permessi, selezione delle revisioni e verifica delle prove.
Una selezione visiva o un'equazione renderizzata non costituisce un certificato di prova. Fornisci
lo stato verificato e la diagnostica dall'host tramite `renderDetails` e i
normali componenti Prism.

## Equazioni sul posto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

Le equazioni in linea e in blocco si aprono direttamente all'interno del documento. Fai clic su un'equazione oppure
entra in un'equazione in linea adiacente con un tasto freccia. `Ctrl/Command + Shift + M`
inserisce un'equazione in linea. `Escape` o `Enter` riportano al documento;
`Shift + Enter` rimane disponibile per MathLive. Le frecce ai bordi consentono di uscire
dalla formula. Un'equazione in blocco priva di un vicino testuale raggiungibile crea un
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
di MathLive. MathLive utilizza una localizzazione e una tastiera virtuale a livello di intero documento. Gli editor presenti
nella stessa pagina dovrebbero condividere la localizzazione dell'applicazione. L'host può configurare macro,
scorciatoie in linea e associazioni di tasti tramite `math.options`. Si tratta di impostazioni iniziali
e attendibili: rimonta l'input per sostituirle. Il testo importato del documento
non fornisce mai configurazione eseguibile.

`MathInput` può essere usato anche in modo indipendente. Fornisci `value` e
`onChange` controllati; restituendo `false` la modifica viene rifiutata in modo sincrono. `onExit` restituisce
il focus all'host e `onHistory` delega annulla/ripeti alla relativa cronologia delle
transazioni. `readOnly`, le etichette e il valore restano reattivi. L'host è responsabile dell'archiviazione delle bozze e della risoluzione dei conflitti.

Il motore visuale è [MathLive](https://mathlive.io/mathfield/guides/integration/),
caricato alla prima modifica. I font sono inclusi localmente nel bundle; il componente non carica
risorse CDN, file audio né un motore di calcolo. I controlli MUI e i colori della tastiera
ereditano il tema Prism. Un sanitizzatore preserva il layout matematico, il sink di input
modificabile e le icone SVG locali rimuovendo al contempo il markup attivo e i riferimenti a risorse
esterne. Se il caricamento visuale non riesce, il campo sorgente LaTeX rimane utilizzabile.

Un blocco non toccato mantiene la sua sorgente esatta, inclusi i terminatori di riga. Un blocco
modificato viene serializzato come Markdown/LaTeX; i blocchi adiacenti non toccati rimangono
identici byte per byte. I metadati matematici non supportati restano nell'editor a blocchi che preserva
la sorgente. Uno slot visuale vuoto viene salvato esplicitamente come `\placeholder{}`. Gli errori di sintassi
restano visibili insieme alla loro sorgente. I limiti di input e di documento rifiutano una
modifica in modo atomico anziché salvare un'espressione troncata.

Si tratta di modifica della notazione. Non stabilisce l'equivalenza matematica, non
convalida una prova né rilascia un certificato; tali operazioni spettano al servizio di
verifica dell'host. I limiti di lunghezza non stabiliscono un limite temporale per codice LaTeX
arbitrario o macro attendibili definite dall'utente.

### Badge di osservazione nei grafi della conoscenza {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` accettano la proprietà opzionale `badges: readonly KnowledgeBadge[]`.
Ciascun badge ha un `label` e un `tone` MUI opzionale (`default`, `info`, `success`, `warning`, `error`).
La canvas e l'indice eseguono il rendering degli stessi chip MUI con ritorno a capo; il testo dei badge partecipa alla ricerca nell'indice.
L'aggiornamento delle osservazioni preserva l'identità degli oggetti, la selezione e la struttura di incidenza.

I badge sono osservazioni fornite dall'host. Prism non deduce la validità delle prove né l'aggiornamento delle dipendenze
da un colore, da una relazione o da un layout riuscito. Mantieni separate le dimensioni indipendenti, ad esempio
`Judgment verified` e `Review dependencies`, e conserva l'esatta identità dell'osservazione nell'ispettore.

Usa `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph`
quando navighi nei vicinati annidati (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) in modo che il focus e i limiti delle porte ripetute
rimangano prevedibili tra le transizioni del grafo. Lo stesso sottopercorso esporta
le utilità del modello del grafo `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` e `defaultKnowledgeGraphLabels` per convalidare e proiettare
viste vincolate al di fuori di React.

## Modifica collaborativa, bozze e flussi di revisione {#collaborative-editing-and-reviews}

Quando abbinato a [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fornisce primitive complete
per la modifica collaborativa e la revisione delle pubblicazioni:

- **Collaborazione in tempo reale e bozze offline:** `CollaborativeResearchEditor` incapsula
  `ResearchEditor` con `ResearchCollaboration` e
  `createNetronResearchTransport`, trasmettendo in streaming modifiche di intervallo, selezioni dei partecipanti
  (`ResearchPeerSelection`), cronologia delle revisioni (`ResearchHistoryTransport`) e
  risoluzione dei conflitti a livello di regione (`ResearchMergePlan`), persistendo al contempo
  bozze offline durevoli tramite `openResearchDraft` e `listResearchDrafts`
  (sollevando `ResearchDraftConflictError` o `ResearchDraftRevokedError` in caso di
  sessioni concorrenti o revocate).
- **Articoli di grandi dimensioni, diagrammi, confronti e matematica visuale:** `createResearchArticle` /
  `createResearchArticleAsync` indicizzano manoscritti scientifici di grandi dimensioni in
  pagine posizionate nel sorgente (`ResearchArticle`, `ResearchComparison` — con supporto a
  `initialChangeIndex`, `changeIndex` / `onChangeIndexChange(index, change)` controllato
  e `renderChangeActions(change, index)` — `ResearchDiagram` autonomo con
  `embeddedMedia?: 'inline' | 'text'` che consente diagrammi di flusso rigorosamente testuali prima
  del caricamento di Mermaid mantenendo al contempo i motori non-Mermaid come blocchi sorgente,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; quando un
  `signal` viene fornito a `createResearchArticleAsync`, cede l'esecuzione per un microtask
  prima della prima analisi sincrona in modo che le modifiche superate nello stesso turno saltino il lavoro e
  azzera immediatamente il proprio timer in caso di interruzione), mentre `ResearchEditor` supporta la modifica
  tra le pagine dell'articolo, la ristrutturazione delle tabelle in TipTap e il mantenimento delle bozze
  delle equazioni durante la reindicizzazione.
- **Discussioni, suggerimenti e flussi di lavoro (tipi di configurazione/trasporto):** le
  interfacce TypeScript `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` e `ResearchNotifications` (esportazioni di soli tipi passate come
  prop a `CollaborativeResearchEditor`) collegano thread ancorati ai passaggi,
  menzioni `@`, modifiche proposte e stati di approvazione multifase ai trasporti
  RPC Titan-Lumen.
- **Percorsi di revisione, analisi e posta in arrivo:** `ResearchRouteBuilder` modifica
  percorsi di approvazione annidati condizionali e fasi di revisione (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` e `ResearchReviewInsights`
  filtrano finestre di revisione in tempo reale (limitando i caricamenti di pagina concorrenti ad al massimo 2 per
  visita e accorpando gli aggiornamenti finali), navigano dalle barre di tendenza ai documenti
  corrispondenti ed esportano report CSV/JSON autorizzati (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />` renderizza
  gli elementi della posta in arrivo personale gestiti dalla classe controller non-UI `ResearchInbox`
  (`new ResearchInbox(transport)`), che sincronizza le conferme di lettura su Netron.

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
