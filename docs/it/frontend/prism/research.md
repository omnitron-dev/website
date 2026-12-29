---
sidebar_position: 12
id: "it/frontend/prism/research"
slug: "/it/docs/frontend/prism/research"
title: "Spazi di lavoro per la ricerca"
description: "Documenti scientifici, modifica a blocchi e grafi di conoscenza tipizzati con un tema MUI condiviso."
locale: "it"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Spazi di lavoro per la ricerca {#research-workspaces}

Prism fornisce componenti componibili in modo indipendente per applicazioni di ricerca:

| Componente | Importazione | Responsabilità |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Renderizza Markdown, equazioni, diagrammi, articoli multipagina indicizzati, confronti impaginati e citazioni mappate esattamente alla sorgente (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Modifica blocchi scientifici, tabelle ed equazioni LaTeX visuali con collaborazione live su Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bozze offline persistenti (`openResearchDraft`, `listResearchDrafts`), cronologia delle revisioni, discussioni ancorate e suggerimenti |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Progetta percorsi di revisione condizionali multifase (`createResearchRoute`, `researchRouteError`), ispeziona metriche e tendenze di revisione (`exportReviewOverview`, `researchReviewMetrics`) e gestisce le notifiche della casella personale |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Ispeziona entità, relazioni tipizzate e intorni annidati con navigazione che preserva il focus e porte limitate |

Importa il corrispondente sottopercorso `styles.css` per ciascun componente. Renderizzali
sotto il tema Prism dell'applicazione. Pulsanti, campi di ricerca, finestre di dialogo di inserimento
e menu dei blocchi utilizzano MUI, quindi le sovrascritture dei componenti e le impostazioni di localizzazione
dell'applicazione si applicano anche all'interno dello spazio di lavoro.

`parseResearchMarkdown` riconosce equazioni inline e a blocco senza caricare un motore di
rendering per le equazioni. Passa `sourceProfile="docusaurus"` a `ResearchDocument` o
`parseResearchMarkdown` quando renderizzi documenti che dichiarano ancore di intestazione `{#id}`
esplicite, link `#fragment` con namespace e callout in stile Docusaurus
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout annidati tramite
due punti aggiuntivi sulla coppia esterna, aperture non accoppiate trattate letteralmente con limiti di profondità
applicati prima dell'appiattimento, delimitatori intatti dentro codice/matematica/HTML raw e callout
subito dopo un commento HTML completo o un semplice `<div>` accoppiato; i blocchi HTML
complessi richiedono una riga vuota; il profilo predefinito `'research'` tratta le intestazioni
letteralmente). Il lettore e l'editor renderizzano tramite la dipendenza KaTeX dichiarata
da Prism; il tokenizer Markdown è incluso in Prism. I consumer non devono
sovrascrivere una seconda versione del renderer. I diagrammi vengono centrati fino alla loro larghezza naturale
e si ridimensionano al 75% sugli schermi stretti prima di scorrere orizzontalmente; i renderer
personalizzati possono condividere lo stesso dimensionamento tramite `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`.

## Un unico sistema visivo {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

I colori provengono da `theme.palette`; i raggi di arrotondamento dell'editor e del grafo provengono da
`theme.shape.borderRadius`. Sovrascrivili tramite il
[tema Prism](./theme.md), invece di aggiungere CSS globale per `button` o `input`.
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
la stessa palette. I controlli nativi del canvas restano confinati al grafo.

`className` e `sx` consentono la composizione per singola istanza. Le etichette del grafo e dell'editor sono
configurabili; passa un oggetto `labels` per localizzarne i controlli. Lo slot
`renderDetails` di un grafo può contenere informazioni di revisione e verifica specifiche dell'applicazione
senza accoppiare Prism al backend dell'applicazione stessa.

## Mantenere separate la semantica del documento e della conoscenza {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

`ResearchEditor` accetta `initialSource`. La sua callback `onChange` restituisce un
`ResearchSnapshot`; chiama `getSource()` per ottenere la sorgente corrente esatta.
Il metodo imperativo `ResearchEditorHandle.getSnapshot()` legge lo stesso stato,
inclusa l'ultima transazione consegnata. Se un filtro ProseMirror rifiuta una
transazione di modifica del documento, della sorgente del blocco o di un link, l'editor solleva
`source_rejected` e mantiene aperta la finestra di modifica con l'input dell'utente
intatto. Sostituisci la key React quando carichi
un'edizione diversa, oppure riconcilia esplicitamente una bozza esistente prima di sostituirla.
`readOnly` disabilita la modifica direttamente sulla superficie contenteditable.

I widget scientifici registrati utilizzano voci esplicite di tipo/versione. Un documento
non può autorizzare nuovi widget eseguibili. I blocchi sorgente non supportati rimangono
preservati e la modifica del registro dei widget dell'host non scarta la bozza.

`KnowledgeGraph` accetta `KnowledgeGraphData` con identità stabili per entità e
relazioni. Le relazioni hanno porte di ingresso/uscita ordinate: non vengono appiattite
in archi arbitrari a coppie. Il componente valida i riferimenti prima della
proiezione e limita l'intorno visualizzato tramite `visibleBudget`.
Le relazioni omesse vengono conteggiate esplicitamente. Il trascinamento modifica le coordinate visive
tramite `onLayoutChange`; non modifica la relazione di conoscenza.

I ruoli degli archi vengono misurati e posizionati insieme, con riquadri per le etichette non sovrapposti
che evitano anche i limiti dei nodi. Linee guida punteggiate mantengono l'associazione con le etichette
spostate; i ruoli ripetuti non vengono mai uniti. `edgeLabelGap` e `edgeLabelMaxWidth`
configurano la spaziatura e il ritorno a capo. L'adattamento alla vista include l'estensione delle etichette. Facendo clic
su una linea si seleziona la relazione; il trascinamento continua a modificare solo le coordinate.
L'espansione del grafo apre una finestra di dialogo a schermo intero il cui nome accessibile proviene dal
titolo visibile del grafo (`labels.title`), e premendo Escape o Comprimi si
ripristina il focus da tastiera sul pulsante inline Espandi (`labels.expand` /
`labels.collapse`).

L'host è responsabile di persistenza, permessi, selezione delle revisioni e verifica delle dimostrazioni.
Una selezione visiva o un'equazione renderizzata non costituisce un certificato di dimostrazione. Fornisci
lo stato verificato e la diagnostica dall'host tramite `renderDetails` e i normali
componenti Prism.

## Equazioni sul posto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

Le equazioni inline e a blocco si aprono all'interno del documento. Fai clic su un'equazione oppure
entra in un'equazione inline adiacente con un tasto freccia. `Ctrl/Command + Shift + M`
inserisce un'equazione inline. `Escape` o `Enter` riporta al documento;
`Shift + Enter` rimane disponibile per MathLive. Le frecce ai bordi consentono di uscire dalla formula.
Un'equazione a blocco senza un elemento di testo adiacente raggiungibile crea un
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
di MathLive. MathLive utilizza una localizzazione e una tastiera virtuale a livello di intero documento. Gli editor
presenti sulla stessa pagina dovrebbero condividere la localizzazione dell'applicazione. L'host può configurare macro,
scorciatoie inline e combinazioni di tasti tramite `math.options`. Si tratta di impostazioni iniziali e
attendibili: rimonta il componente di input per sostituirle. Il testo importato del documento
non fornisce mai configurazioni eseguibili.

`MathInput` può essere utilizzato anche in modo indipendente. Fornisci `value` e
`onChange` controllati; restituire `false` rifiuta la modifica in modo sincrono. `onExit` restituisce
il focus all'host e `onHistory` delega annulla/ripeti alla sua cronologia delle
transazioni. `readOnly`, le etichette e il valore rimangono reattivi. L'host gestisce l'archiviazione delle bozze
e la risoluzione dei conflitti.

Il motore visuale è [MathLive](https://mathlive.io/mathfield/guides/integration/),
caricato alla prima modifica. I font sono inclusi localmente nel bundle; il componente non carica
risorse da CDN, file audio o un motore di calcolo. I controlli MUI e i colori della tastiera
ereditano il tema Prism. Un sanitizzatore preserva il layout matematico, il sink di input
modificabile e le icone SVG locali rimuovendo il markup attivo e i riferimenti a risorse
esterne. Se il caricamento visuale fallisce, il campo sorgente LaTeX rimane utilizzabile.

Un blocco non modificato mantiene la sua sorgente esatta, inclusi i terminatori di riga. Un blocco
modificato viene serializzato come Markdown/LaTeX; i blocchi adiacenti non modificati rimangono
identici byte per byte. I metadati matematici non supportati restano nell'editor a blocchi che
preserva la sorgente. Uno slot visuale vuoto viene memorizzato esplicitamente come `\placeholder{}`. Gli errori
di sintassi rimangono visibili insieme alla rispettiva sorgente. I limiti di input e di documento rifiutano una
modifica in modo atomico anziché salvare un'espressione troncata.

Si tratta di modifica della notazione. Non stabilisce l'equivalenza matematica,
non convalida una dimostrazione né rilascia un certificato; tali operazioni spettano al servizio
di verifica dell'host. I limiti di lunghezza non stabiliscono un limite temporale per codice LaTeX
arbitrario o per macro attendibili definite dall'utente.

### Badge di osservazione nei grafi di conoscenza {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` accettano la proprietà opzionale `badges: readonly KnowledgeBadge[]`.
Ogni badge ha una `label` e un `tone` MUI opzionale (`default`, `info`, `success`, `warning`, `error`).
Il canvas e l'indice renderizzano gli stessi chip MUI con ritorno a capo; il testo dei badge partecipa alla ricerca nell'indice.
L'aggiornamento delle osservazioni preserva l'identità dell'oggetto, la selezione e la struttura di incidenza.

I badge sono osservazioni fornite dall'host. Prism non deduce la validità di una dimostrazione o l'aggiornamento delle dipendenze
da un colore, da una relazione o da un layout riuscito. Mantieni separate le dimensioni indipendenti, ad esempio
`Judgment verified` e `Review dependencies`, e conserva l'identità esatta dell'osservazione nell'inspector.

Usa `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph`
quando navighi tra intorni annidati (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) in modo che il focus e i limiti delle porte
ripetute rimangano prevedibili tra le transizioni del grafo. Lo stesso sottopercorso esporta
le utility del modello a grafo `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` e `defaultKnowledgeGraphLabels` per validare e proiettare
viste limitate al di fuori di React.

## Editing collaborativo, bozze e flussi di revisione {#collaborative-editing-and-reviews}

In abbinamento con [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` offre primitive complete per
l'editing collaborativo e la revisione delle pubblicazioni:

- **Collaborazione in tempo reale e bozze offline:** `CollaborativeResearchEditor` incapsula
  `ResearchEditor` con `ResearchCollaboration` e
  `createNetronResearchTransport`, trasmettendo in streaming modifiche per intervallo, selezioni dei peer
  (`ResearchPeerSelection`), cronologia delle revisioni (`ResearchHistoryTransport`) e
  risoluzione dei conflitti a livello di regione (`ResearchMergePlan`), salvando in modo persistente
  le bozze offline tramite `openResearchDraft` e `listResearchDrafts`
  (sollevando `ResearchDraftConflictError` o `ResearchDraftRevokedError` in caso di
  sessioni concorrenti o revocate).
- **Articoli estesi, tabelle e matematica visiva:** `createResearchArticle` /
  `createResearchArticleAsync` indicizzano manoscritti scientifici estesi in
  pagine posizionate nel sorgente (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; quando viene
  fornito un `signal` a `createResearchArticleAsync`, cede il controllo per un microtask
  prima della prima analisi sincrona in modo che le modifiche obsolete nello stesso turno vengano saltate e
  azzera immediatamente il proprio timer in caso di interruzione), mentre `ResearchEditor` supporta la modifica
  tra le pagine dell'articolo, la ristrutturazione delle tabelle in TipTap e il mantenimento delle bozze delle equazioni
  durante la reindicizzazione.
- **Discussioni, suggerimenti e flussi di lavoro:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` e `ResearchNotifications` collegano
  thread ancorati ai passaggi, menzioni con `@`, modifiche proposte e stati di approvazione
  multi-fase ai trasporti RPC di Titan-Lumen.
- **Percorsi di revisione, analisi e posta in arrivo:** `ResearchRouteBuilder` modifica percorsi di
  approvazione annidati condizionali e fasi dei revisori (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` e `ResearchReviewInsights`
  filtrano le finestre di revisione attive (limitando i caricamenti simultanei di pagina ad al massimo 2 per
  visita e accorpando gli aggiornamenti finali), navigano dalle barre di tendenza ai documenti
  corrispondenti ed esportano report CSV/JSON autorizzati (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` e `ResearchInbox`
  mostrano gli elementi della casella di posta personale e sincronizzano le conferme di lettura tramite Netron.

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
