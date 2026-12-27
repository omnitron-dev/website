---
sidebar_position: 12
id: "it/frontend/prism/research"
slug: "/it/docs/frontend/prism/research"
title: "Workspace di ricerca"
description: "Documenti scientifici, modifica a blocchi e grafi di conoscenza tipizzati con un tema MUI condiviso."
locale: "it"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# Workspace di ricerca {#research-workspaces}

Prism fornisce componenti componibili in modo indipendente per applicazioni di ricerca:

| Componente | Import | Responsabilità |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Rendering di Markdown, equazioni, diagrammi, metadati sorgente e blocchi interattivi registrati |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Modifica di blocchi scientifici e restituzione di uno snapshot esatto del sorgente |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Modifica visiva di LaTeX sul posto o tramite il relativo campo sorgente |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Ispezione di entità e relazioni tipizzate tramite grafo o indice ricercabile |

Importa il corrispondente subpath `styles.css` per ciascun componente. Esegui il rendering
sotto il tema Prism dell'applicazione. Pulsanti, campi di ricerca, finestre di dialogo di inserimento
e menu dei blocchi utilizzano MUI, quindi anche le sovrascritture dei componenti e le impostazioni di localizzazione dell'applicazione
si applicano all'interno del workspace.

`parseResearchMarkdown` riconosce le equazioni inline e a blocco senza caricare un
renderer di equazioni. Passa `sourceProfile="docusaurus"` a `ResearchDocument` o a
`parseResearchMarkdown` durante il rendering di documenti che dichiarano ancore di intestazione `{#id}`
esplicite e collegamenti `#fragment` con namespace (il profilo predefinito `'research'`
tratta le intestazioni letteralmente). Il reader e l'editor eseguono il rendering tramite la dipendenza KaTeX
dichiarata da Prism; il tokenizer Markdown è incluso in Prism. I consumer non devono
sovrascrivere una seconda versione del renderer. I diagrammi vengono centrati fino alla loro larghezza naturale
e si ridimensionano al 75% sugli schermi stretti prima di attivare lo scorrimento orizzontale; i renderer
personalizzati possono condividere lo stesso dimensionamento tramite `diagramMediaStyle(viewBox, fit)` e
`useDiagramFontRevision(fontFamily)` da `@omnitron-dev/prism/components/doc-layout`.

## Un unico sistema visivo {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

I colori provengono da `theme.palette`; i raggi di curvatura di editor e grafo provengono da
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
e l'indicatore di inserimento dell'editor. La selezione cambia colore senza spostare
il layout. I nodi, i controlli, gli archi di React Flow e l'indice ricercabile ereditano
la stessa palette. I controlli nativi della canvas restano limitati all'ambito del grafo.

`className` e `sx` consentono la composizione per singola istanza. Le etichette di grafo ed editor sono
configurabili; passa un oggetto `labels` per localizzarne i controlli. Lo slot `renderDetails`
di un grafo può contenere informazioni di revisione e verifica specifiche dell'applicazione
senza accoppiare Prism al backend di tale applicazione.

## Separazione tra semantica dei documenti e della conoscenza {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

`ResearchEditor` accetta `initialSource`. La sua callback `onChange` restituisce un
`ResearchSnapshot`; chiama `getSource()` per ottenere il sorgente corrente esatto.
Il metodo imperativo `ResearchEditorHandle.getSnapshot()` legge lo stesso stato,
inclusa l'ultima transazione recapitata. Sostituisci la key React quando carichi
una diversa edizione, oppure riconcilia esplicitamente una bozza esistente prima di sostituirla.
`readOnly` disabilita la modifica direttamente sulla superficie contenteditable.

I widget scientifici registrati utilizzano voci esplicite di tipo/versione. Un documento
non può autorizzare nuovi widget eseguibili. I blocchi sorgente non supportati vengono
preservati e la modifica del registro widget dell'host non scarta la bozza.

`KnowledgeGraph` accetta `KnowledgeGraphData` con identità stabili per entità e relazioni.
Le relazioni dispongono di porte di ingresso/uscita ordinate: non vengono appiattite
in archi arbitrari a coppie. Il componente valida i riferimenti prima della
proiezione e limita il vicinato visualizzato tramite `visibleBudget`.
Le relazioni omesse vengono conteggiate esplicitamente. Il trascinamento modifica le coordinate visive
tramite `onLayoutChange`; non modifica la relazione di conoscenza.

I ruoli degli archi vengono misurati e posizionati insieme, con riquadri per le etichette non sovrapposti
che evitano anche i limiti dei nodi. Linee guida tratteggiate mantengono l'associazione con le etichette
spostate; i ruoli ripetuti non vengono mai fusi. `edgeLabelGap` ed `edgeLabelMaxWidth`
configurano spaziatura e ritorno a capo. L'adattamento alla vista include l'estensione delle etichette. Facendo clic
su una linea si seleziona la relazione; il trascinamento continua a modificare solo le coordinate.
L'espansione del grafo apre una finestra di dialogo a schermo intero il cui nome accessibile proviene dal
titolo visibile del grafo (`labels.title`), mentre la pressione di Escape o Comprimi
ripristina il focus da tastiera sul pulsante inline Espandi (`labels.expand` /
`labels.collapse`).

L'host è responsabile di persistenza, permessi, selezione delle revisioni e verifica delle dimostrazioni.
Una selezione visiva o un'equazione renderizzata non costituisce un certificato di dimostrazione. Fornisci
lo stato verificato e la diagnostica dall'host tramite `renderDetails` e i normali
componenti Prism.

## Equazioni sul posto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

Le equazioni inline e display si aprono all'interno del documento. Fai clic su un'equazione oppure
accedi a un'equazione inline adiacente con un tasto freccia. `Ctrl/Command + Shift + M`
inserisce un'equazione inline. `Escape` o `Enter` riportano al documento;
`Shift + Enter` rimane disponibile per MathLive. Le frecce ai bordi consentono di uscire dalla
formula. Un'equazione display priva di un blocco di testo adiacente raggiungibile crea un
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

`math.labels` localizza i controlli dell'host; `math.locale` seleziona la lingua di MathLive.
MathLive utilizza una lingua e una tastiera virtuale a livello dell'intero documento. Gli editor presenti
nella stessa pagina devono condividere la lingua dell'applicazione. L'host può configurare macro,
scorciatoie inline e associazioni di tasti tramite `math.options`. Si tratta di impostazioni iniziali
e attendibili: rimonta il campo di input per sostituirle. Il testo di un documento importato
non fornisce mai configurazione eseguibile.

`MathInput` può essere utilizzato anche in modo indipendente. Fornisci `value` e
`onChange` controllati; restituire `false` rifiuta la modifica in modo sincrono. `onExit` restituisce
il focus all'host e `onHistory` delega undo/redo alla sua cronologia delle
transazioni. `readOnly`, le etichette e il valore restano reattivi. L'host gestisce l'archiviazione
delle bozze e la risoluzione dei conflitti.

Il motore visivo è [MathLive](https://mathlive.io/mathfield/guides/integration/),
caricato alla prima modifica. I font sono inclusi localmente nel bundle; il componente non carica
risorse da CDN, file audio o un motore di calcolo. I controlli MUI e i colori della tastiera
ereditano il tema Prism. Un sanitizer preserva il layout matematico, il sink di input
modificabile e le icone SVG locali, rimuovendo il markup attivo e i riferimenti a risorse
esterne. Se il caricamento visivo fallisce, il campo sorgente LaTeX rimane utilizzabile.

Un blocco non modificato conserva il suo sorgente esatto, inclusi i terminatori di riga. Un blocco
modificato viene serializzato come Markdown/LaTeX; i blocchi adiacenti non modificati restano
identici byte per byte. I metadati matematici non supportati rimangono nell'editor di blocchi che preserva
il sorgente. Uno slot visivo vuoto viene memorizzato esplicitamente come `\placeholder{}`. Gli errori
di sintassi restano visibili insieme al loro sorgente. I limiti di input e di documento rifiutano una
modifica in modo atomico anziché salvare un'espressione troncata.

Si tratta di modifica della notazione. Non stabilisce l'equivalenza matematica, non
convalida una dimostrazione né rilascia un certificato; tali operazioni spettano al servizio
di verifica dell'host. I limiti di lunghezza non stabiliscono un limite temporale per codice
LaTeX arbitrario o per macro definite dall'utente attendibili.

### Badge di osservazione nei grafi di conoscenza {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` accettano la proprietà opzionale `badges: readonly KnowledgeBadge[]`.
Ogni badge ha una `label` e un `tone` MUI opzionale (`default`, `info`, `success`, `warning`, `error`).
La canvas e l'indice renderizzano gli stessi chip MUI con ritorno a capo; il testo dei badge partecipa alla ricerca nell'indice.
L'aggiornamento delle osservazioni preserva l'identità degli oggetti, la selezione e la struttura di incidenza.

I badge sono osservazioni fornite dall'host. Prism non deduce la validità di una dimostrazione né l'aggiornamento delle dipendenze
da un colore, da una relazione o da un layout riuscito. Mantieni separate le dimensioni indipendenti, ad esempio
`Judgment verified` e `Review dependencies`, e conserva l'identità esatta dell'osservazione nell'inspector.
