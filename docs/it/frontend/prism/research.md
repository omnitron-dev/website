---
sidebar_position: 12
id: "it/frontend/prism/research"
slug: "/it/docs/frontend/prism/research"
title: "Spazi di lavoro per la ricerca"
description: "Documenti scientifici, modifica a blocchi e grafi di conoscenza tipizzati con un tema MUI condiviso."
locale: "it"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# Spazi di lavoro per la ricerca {#research-workspaces}

Prism fornisce componenti componibili in modo indipendente per applicazioni di ricerca:

| Componente | Importazione | Responsabilità |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Esegue il rendering di Markdown, equazioni, diagrammi, metadati sorgente e blocchi interattivi registrati |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Modifica blocchi scientifici e restituisce uno snapshot esatto del sorgente |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | Modifica il codice LaTeX visivamente sul posto oppure tramite il relativo campo sorgente |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Ispeziona entità e relazioni tipizzate attraverso un grafo o un indice ricercabile |

Importa il corrispondente subpath `styles.css` per ciascun componente. Esegui il
rendering sotto il tema Prism dell'applicazione. Pulsanti, campi di ricerca,
finestre di inserimento e menu dei blocchi utilizzano MUI, quindi anche le
sovrascritture dei componenti dell'applicazione e le impostazioni di localizzazione
si applicano all'interno dello spazio di lavoro.

`parseResearchMarkdown` riconosce le equazioni inline e a blocco senza caricare
un renderer per equazioni. Il lettore e l'editor eseguono il rendering tramite la
dipendenza KaTeX dichiarata da Prism; il tokenizer Markdown viene distribuito
insieme a Prism. I consumer non devono sovrascrivere una seconda versione del
renderer.

## Un unico sistema visivo {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="it" />

I colori provengono da `theme.palette`; i raggi di curvatura di editor e grafo
provengono da `theme.shape.borderRadius`. Sovrascrivili tramite il
[tema Prism](./theme.md), invece di aggiungere CSS globale per `button` o `input`.
I componenti scientifici espongono inoltre due variabili CSS ereditate:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

La prima controlla i confini strutturali. La seconda controlla il focus da
tastiera e l'indicatore di inserimento dell'editor. La selezione cambia colore
senza spostare il layout. Nodi, controlli, archi di React Flow e l'indice
ricercabile ereditano la stessa palette. I controlli nativi della canvas
restano limitati al grafo.

`className` e `sx` consentono la composizione per singola istanza. Le etichette
del grafo e dell'editor sono configurabili; passa un oggetto `labels` per
localizzare i relativi controlli. Lo slot `renderDetails` di un grafo può
contenere informazioni di revisione e verifica specifiche dell'applicazione
senza accoppiare Prism al backend di quell'applicazione.

## Separare la semantica del documento e della conoscenza {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="it" />

`ResearchEditor` accetta `initialSource`. La sua callback `onChange` fornisce un
`ResearchSnapshot`; chiama `getSource()` per ottenere l'esatto sorgente corrente.
L'handle imperativo `ResearchEditorHandle.getSnapshot()` legge lo stesso stato,
inclusa l'ultima transazione consegnata. Sostituisci la chiave React quando
carichi un'edizione diversa, oppure riconcilia esplicitamente una bozza esistente
prima di sostituirla. `readOnly` disabilita la modifica sulla superficie
contenteditable stessa.

I widget scientifici registrati utilizzano voci esplicite di tipo/versione. Un
documento non può autorizzare nuovi widget eseguibili. I blocchi sorgente non
supportati restano preservati e la modifica del registro dei widget dell'host
non scarta la bozza.

`KnowledgeGraph` riceve `KnowledgeGraphData` con identità stabili per entità e
relazioni. Le relazioni hanno porte di ingresso/uscita ordinate: non vengono
appiattite in archi arbitrari a coppie. Il componente valida i riferimenti prima
della proiezione e limita il vicinato visualizzato tramite `visibleBudget`.
Le relazioni omesse vengono conteggiate esplicitamente. Il trascinamento modifica
le coordinate visive tramite `onLayoutChange`; non modifica la relazione di
conoscenza.

I ruoli degli archi vengono misurati e posizionati insieme, con riquadri di
etichetta non sovrapposti che evitano anche i limiti dei nodi. Linee guida
tratteggiate mantengono l'associazione con le etichette spostate; i ruoli
ripetuti non vengono mai uniti. `edgeLabelGap` ed `edgeLabelMaxWidth`
configurano la spaziatura e l'andata a capo. L'adattamento alla vista include
l'estensione delle etichette. Facendo clic su una linea si seleziona la
relazione; il trascinamento continua a modificare soltanto le coordinate.

L'host è responsabile di persistenza, permessi, selezione della revisione e
verifica delle dimostrazioni. Una selezione visiva o un'equazione renderizzata
non costituisce un certificato di dimostrazione. Fornisci lo stato verificato
e la diagnostica dall'host tramite `renderDetails` e i normali componenti Prism.

## Equazioni sul posto {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="it" />

Le equazioni inline e in display si aprono all'interno del documento. Fai clic
su un'equazione oppure entra in un'equazione inline adiacente con un tasto
freccia. `Ctrl/Command + Shift + M` inserisce un'equazione inline. `Escape` o
`Enter` riportano al documento; `Shift + Enter` rimane disponibile per MathLive.
Le frecce ai bordi consentono di uscire dalla formula. Un'equazione in display
senza alcun testo raggiungibile adiacente crea un paragrafo modificabile
all'uscita. Le modifiche alle formule partecipano alla cronologia di
annullamento/ripetizione del documento, incluse le modifiche dal campo sorgente
LaTeX.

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

`math.labels` localizza i controlli dell'host; `math.locale` seleziona il
locale di MathLive. MathLive utilizza un locale e una tastiera virtuale a
livello di intero documento. Gli editor presenti nella stessa pagina dovrebbero
condividere il locale dell'applicazione. L'host può configurare macro,
scorciatoie inline e associazioni di tasti tramite `math.options`. Queste sono
impostazioni iniziali e attendibili: rimonta l'input per sostituirle. Il testo
importato del documento non fornisce mai configurazioni eseguibili.

`MathInput` può essere usato anche indipendentemente. Fornisci `value` e
`onChange` controllati; restituendo `false` la modifica viene rifiutata in modo
sincrono. `onExit` restituisce il focus all'host e `onHistory` delega
annullamento/ripetizione alla sua cronologia delle transazioni. `readOnly`,
etichette e valore restano reattivi. L'host gestisce l'archiviazione delle bozze
e la risoluzione dei conflitti.

Il motore visivo è [MathLive](https://mathlive.io/mathfield/guides/integration/),
caricato alla prima modifica. I font sono inclusi localmente nel bundle; il
componente non carica asset da CDN, file audio o un motore di calcolo. I
controlli MUI e i colori della tastiera ereditano il tema Prism. Un sanitizer
preserva il layout matematico, il sink di input modificabile e le icone SVG
locali, rimuovendo al contempo il markup attivo e i riferimenti a risorse
esterne. Se il caricamento visivo fallisce, il campo sorgente LaTeX rimane
utilizzabile.

Un blocco non toccato mantiene esattamente il proprio sorgente, inclusi i fine
riga. Un blocco modificato viene serializzato come Markdown/LaTeX; i blocchi
adiacenti non toccati rimangono identici byte per byte. I metadati matematici
non supportati restano nell'editor a blocchi che preserva il sorgente. Uno slot
visivo vuoto viene memorizzato esplicitamente come `\placeholder{}`. Gli errori
di sintassi restano visibili insieme al proprio sorgente. I limiti di input e
documento rifiutano una modifica in modo atomico anziché salvare un'espressione
troncata.

Si tratta di modifica della notazione. Non stabilisce l'equivalenza matematica,
non valida una dimostrazione né rilascia un certificato; tali operazioni spettano
al servizio di verifica dell'host. I limiti di lunghezza non stabiliscono un
limite di tempo per codice LaTeX arbitrario o macro attendibili definite
dall'utente.

### Badge di osservazione nei grafi di conoscenza {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` e `KnowledgeRelation` accettano la proprietà opzionale `badges: readonly KnowledgeBadge[]`.
Ciascun badge ha un `label` e un `tone` MUI opzionale (`default`, `info`, `success`, `warning`, `error`).
La canvas e l'indice renderizzano gli stessi chip MUI con andata a capo; il testo del badge partecipa alla ricerca nell'indice.
L'aggiornamento delle osservazioni preserva l'identità degli oggetti, la selezione e la struttura di incidenza.

I badge sono osservazioni fornite dall'host. Prism non deduce la validità della dimostrazione o l'attualità delle dipendenze
da un colore, una relazione o un layout riuscito. Mantieni separate le dimensioni indipendenti, ad esempio
`Judgment verified` e `Review dependencies`, e conserva l'identità esatta dell'osservazione nell'inspector.
