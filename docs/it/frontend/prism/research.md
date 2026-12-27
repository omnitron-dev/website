---
sidebar_position: 12
id: "it/frontend/prism/research"
slug: "/it/docs/frontend/prism/research"
title: "Workspace di ricerca"
description: "Documenti scientifici, editing a blocchi e grafi di conoscenza tipizzati con un tema MUI condiviso."
locale: "it"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Workspace di ricerca {#research-workspaces}

Prism fornisce componenti componibili in modo indipendente per le applicazioni di ricerca:

| Componente | Importazione | Responsabilità |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Esegue il rendering di Markdown, equazioni, diagrammi, articoli multipagina indicizzati, confronti impaginati e citazioni mappate esattamente sul sorgente (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Modifica blocchi scientifici, tabelle ed equazioni LaTeX visuali con collaborazione live su Netron (`ResearchCollaboration`, `createNetronResearchTransport`), bozze offline persistenti (`openResearchDraft`, `listResearchDrafts`), cronologia delle revisioni, discussioni ancorate e suggerimenti |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Progetta percorsi di revisione condizionali multifase (`createResearchRoute`, `researchRouteError`), ispeziona metriche e trend di revisione (`exportReviewOverview`, `researchReviewMetrics`) e gestisce le notifiche della posta in arrivo personale |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Ispeziona entità, relazioni tipizzate e vicinati annidati con navigazione che preserva il focus e porte delimitate |

Importa il corrispondente sottopercorso `styles.css` per ciascun componente. Eseguine il rendering
all'interno del tema Prism dell'applicazione. Pulsanti, campi di ricerca, finestre di dialogo di inserimento
e menu dei blocchi utilizzano MUI, quindi gli override dei componenti e le impostazioni di localizzazione
dell'applicazione si applicano anche all'interno del workspace.

`parseResearchMarkdown` riconosce le equazioni inline e a blocco senza caricare un
renderer di equazioni. Passa `sourceProfile="docusaurus"` a `ResearchDocument` o
`parseResearchMarkdown` quando esegui il rendering di documenti che dichiarano ancore
di intestazione esplicite `{#id}` e link `#fragment` con namespace (il profilo predefinito
`'research'` tratta le intestazioni in modo letterale). Il lettore e l'editor eseguono il rendering
tramite la dipendenza KaTeX dichiarata da Prism; il tokenizer Markdown è incluso in Prism.
I consumer non devono sovrascrivere una seconda versione del renderer. I diagrammi vengono
centrati fino alla loro larghezza naturale e ridotti al 75% sugli schermi stretti prima di
abilitare lo scorrimento orizzontale; i renderer personalizzati possono condividere lo stesso
dimensionamento tramite `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`.

## Un unico sistema visivo {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

I colori provengono da `theme.palette`; i raggi di curvatura dell'editor e del grafo provengono da
`theme.shape.borderRadius`. Sovrascrivili tramite il
[tema Prism](./theme.md), anziché aggiungere CSS globale per `button` o `input`.
I componenti scientifici espongono inoltre due variabili CSS ereditate:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La prima controlla i bordi strutturali. La seconda controlla il focus da tastiera
e l'indicatore di inserimento dell'editor. La selezione cambia colore senza spostare
il layout. Nodi, controlli, archi e indice ricercabile di React Flow ereditano
la stessa palette. I controlli nativi del canvas restano circoscritti al grafo.

`className` e `sx` consentono la composizione per singola istanza. Le etichette del grafo e dell'editor sono
configurabili; passa un oggetto `labels` per localizzarne i controlli. Lo slot
`renderDetails` di un grafo può contenere informazioni di revisione e verifica specifiche dell'applicazione
senza accoppiare Prism al backend di quell'applicazione.

## Separare la semantica del documento da quella della conoscenza {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

`ResearchEditor` accetta `initialSource`. La sua callback `onChange` restituisce uno
`ResearchSnapshot`; chiama `getSource()` per ottenere il sorgente esatto corrente.
Il metodo imperativo `ResearchEditorHandle.getSnapshot()` legge lo stesso stato,
inclusa l'ultima transazione consegnata. Sostituisci la key React quando carichi
un'edizione diversa, oppure riconcilia esplicitamente una bozza esistente prima di sostituirla.
`readOnly` disabilita la modifica direttamente sulla superficie contenteditable.

I widget scientifici registrati utilizzano voci esplicite di tipo/versione. Un documento
non può autorizzare nuovi widget eseguibili. I blocchi sorgente non supportati vengono
preservati e la modifica del registro dei widget dell'host non scarta la bozza.

`KnowledgeGraph` accetta `KnowledgeGraphData` con identità stabili per entità e relazioni.
Le relazioni dispongono di porte di ingresso/uscita ordinate: non vengono appiattite
in archi a coppie arbitrari. Il componente valida i riferimenti prima della
proiezione e limita il vicinato visualizzato tramite `visibleBudget`.
Le relazioni omesse vengono conteggiate esplicitamente. Il trascinamento modifica le coordinate visive
tramite `onLayoutChange`; non altera la relazione di conoscenza.

I ruoli degli archi vengono misurati e posizionati insieme, con riquadri per le etichette che non si sovrappongono
ed evitano anche i limiti dei nodi. Linee guida punteggiate mantengono l'associazione con le etichette
spostate; i ruoli ripetuti non vengono mai uniti. `edgeLabelGap` ed `edgeLabelMaxWidth`
configurano spaziatura e a capo automatico. L'adattamento alla vista include l'estensione delle etichette. Facendo clic
su una linea si seleziona la relazione; il trascinamento continua a modificare solo le coordinate.
L'espansione del grafo apre una finestra di dialogo a schermo intero il cui nome accessibile deriva dal
titolo visibile del grafo (`labels.title`), mentre premendo Escape o Comprimi
viene ripristinato il focus da tastiera sul pulsante inline Espandi (`labels.expand` /
`labels.collapse`).

L'host è responsabile di persistenza, permessi, selezione delle revisioni e verifica delle dimostrazioni.
Una selezione visiva o un'equazione renderizzata non costituisce un certificato di dimostrazione. Fornisci
lo stato verificato e la diagnostica dall'host tramite `renderDetails` e i normali
componenti Prism.

## Equazioni sul posto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

Le equazioni inline e display si aprono direttamente all'interno del documento. Fai clic su un'equazione oppure
entra in un'equazione inline adiacente con un tasto freccia. `Ctrl/Command + Shift + M`
inserisce un'equazione inline. `Escape` o `Enter` riportano al documento;
`Shift + Enter` resta disponibile per MathLive. Le frecce ai bordi permettono di uscire dalla
formula. Un'equazione display senza alcun elemento di testo adiacente raggiungibile crea un
paragrafo modificabile all'uscita. Le modifiche alle formule partecipano alla cronologia
undo/redo del documento, incluse le modifiche effettuate dal campo sorgente LaTeX.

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

`math.labels` localizza i controlli dell'host; `math.locale` seleziona il locale di
MathLive. MathLive utilizza un locale e una tastiera virtuale a livello di intero documento. Gli editor presenti in
una stessa pagina dovrebbero condividere il locale dell'applicazione. L'host può configurare macro,
scorciatoie inline e associazioni di tasti tramite `math.options`. Si tratta di impostazioni iniziali e
attendibili: rimonta l'input per sostituirle. Il testo importato del documento
non fornisce mai configurazione eseguibile.

`MathInput` può essere utilizzato anche in modo indipendente. Fornisci `value` e
`onChange` controllati; restituire `false` rifiuta la modifica in modo sincrono. `onExit` restituisce
il focus all'host e `onHistory` delega undo/redo alla sua cronologia delle
transazioni. `readOnly`, etichette e valore restano reattivi. L'host gestisce l'archiviazione delle
bozze e la risoluzione dei conflitti.

Il motore visuale è [MathLive](https://mathlive.io/mathfield/guides/integration/),
caricato alla prima modifica. I font sono inclusi localmente nel bundle; il componente non carica
risorse da CDN, file audio o un motore di calcolo. I controlli MUI e i colori della tastiera
ereditano il tema Prism. Un sanitizer preserva il layout matematico, il sink di input
modificabile e le icone SVG locali rimuovendo markup attivo e riferimenti a risorse
esterne. Se il caricamento visuale fallisce, il campo sorgente LaTeX resta utilizzabile.

Un blocco non toccato conserva il suo sorgente esatto, inclusi i terminatori di riga. Un blocco
modificato viene serializzato come Markdown/LaTeX; i blocchi adiacenti non toccati restano
identici byte per byte. I metadati matematici non supportati rimangono nell'editor a blocchi che preserva
il sorgente. Uno slot visuale vuoto viene memorizzato esplicitamente come `\placeholder{}`. Gli errori di
sintassi restano visibili insieme al relativo sorgente. I limiti di input e documento rifiutano una
modifica in modo atomico anziché salvare un'espressione troncata.

Si tratta di editing della notazione. Non stabilisce l'equivalenza matematica,
non valida una dimostrazione e non rilascia alcun certificato; queste operazioni spettano al servizio di
verifica dell'host. I limiti di lunghezza non stabiliscono un limite temporale per LaTeX
arbitrario o macro attendibili definite dall'utente.

### Badge di osservazione nei grafi di conoscenza {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` accettano la proprietà opzionale `badges: readonly KnowledgeBadge[]`.
Ciascun badge ha un `label` e un `tone` MUI opzionale (`default`, `info`, `success`, `warning`, `error`).
Il canvas e l'indice renderizzano gli stessi chip MUI con ritorno a capo; il testo dei badge partecipa alla ricerca nell'indice.
L'aggiornamento delle osservazioni preserva l'identità degli oggetti, la selezione e la struttura di incidenza.

I badge sono osservazioni fornite dall'host. Prism non deduce la validità di una dimostrazione o l'aggiornamento delle dipendenze
da un colore, da una relazione o da un layout riuscito. Mantieni separate le dimensioni indipendenti, ad esempio
`Judgment verified` e `Review dependencies`, e conserva l'identità esatta dell'osservazione nell'inspector.

Usa `useKnowledgeNavigation` da `@omnitron-dev/prism/components/knowledge-graph`
quando navighi vicinati annidati (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) in modo che il focus e i limiti delle porte
ripetute restino prevedibili tra una transizione del grafo e l'altra.

## Modifica collaborativa, bozze e flussi di revisione {#collaborative-editing-and-reviews}

Se abbinato a [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` fornisce primitive end-to-end per la
modifica collaborativa e la revisione delle pubblicazioni:

- **Collaborazione live e bozze offline:** `CollaborativeResearchEditor` incapsula
  `ResearchEditor` con `ResearchCollaboration` e
  `createNetronResearchTransport`, trasmettendo in streaming modifiche per intervallo, selezioni dei peer
  (`ResearchPeerSelection`), cronologia delle revisioni (`ResearchHistoryTransport`) e
  risoluzione dei conflitti a livello di regione (`ResearchMergePlan`), salvando al contempo
  bozze offline persistenti tramite `openResearchDraft` e `listResearchDrafts`
  (sollevando `ResearchDraftConflictError` o `ResearchDraftRevokedError` in caso di
  sessioni concorrenti o revocate).
- **Articoli estesi, tabelle e matematica visuale:** `createResearchArticle` /
  `createResearchArticleAsync` indicizzano manoscritti scientifici di grandi dimensioni in
  pagine posizionate sul sorgente (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`), mentre `ResearchEditor` supporta la modifica tra
  le pagine dell'articolo, la ristrutturazione di tabelle in TipTap e il mantenimento delle bozze delle equazioni
  durante la reindicizzazione.
- **Discussioni, suggerimenti e flussi di lavoro:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` e `ResearchNotifications` collegano
  thread ancorati ai passaggi, menzioni `@`, modifiche proposte e stati di approvazione
  multifase ai trasporti RPC di Titan-Lumen.
- **Percorsi di revisione, analisi e posta in arrivo:** `ResearchRouteBuilder` modifica percorsi di approvazione
  annidati condizionali e fasi di revisione; `ResearchReviewDashboard` e
  `ResearchReviewInsights` filtrano le finestre di revisione live, navigano dalle barre dei trend
  ai documenti corrispondenti ed esportano report CSV/JSON autorizzati
  (`exportReviewOverview`); `ResearchNotificationCenter` e `ResearchInbox`
  mostrano gli elementi della posta in arrivo personale e sincronizzano le conferme di lettura tramite Netron.
