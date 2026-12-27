---
id: "it/lumen/showcase"
slug: "/it/docs/lumen/showcase"
title: "Vetrina di Lumen"
description: "Prova esempi funzionanti di Lumen e scopri quali parti vengono renderizzate durante la build o eseguite nel browser."
locale: "it"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Vetrina di Lumen {#lumen-showcase}

Questi esempi vengono eseguiti all'interno di questa pubblicazione Lumen. Ciascuno ha un confine specifico: navigazione del documento, stato del browser o un worker isolato. Dimostrano componenti e integrazione anziché controllare un'istanza Omnitron distribuita.

## Seguire la pipeline di pubblicazione {#follow-the-publishing-pipeline}

Apri la [guida interattiva all'architettura](./architecture.md#explore-the-pipeline). Le sue sei fasi espongono risultati API reali acquisiti per due documenti: nodi analizzati, ancore risolte, esecuzioni dei gate riuscite e fallite, proiezione anonima e artefatti di pubblicazione. La fase finale aggiunge un controllo React live con un selettore esplicito statico/interattivo.

Si tratta di un modello esplicativo con fixture riproducibili. Non pretende di compilare un sito nel browser. Usa **Missing target** per ispezionare la diagnostica reale e confronta **HTML**, **Markdown**, **Search** e **Agent index** per osservare i confini dell'output.

## Navigare un piccolo documento {#navigate-a-small-document}

Scegli **Prepare** o **Verify**, oppure usa il pulsante per spostarti tra le due sezioni. La sezione selezionata è uno stato React all'interno di `DocLayout` e `DocSidebar` di Prism. Questa è un'anteprima funzionante del componente; non modifica la route del sito web. La barra laterale circostante e i collegamenti della pagina rappresentano la navigazione effettiva del sito.

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Il pannello sorgente dell'esempio mostra lo stesso modulo TSX che renderizza l'anteprima. Il reset rimonta il componente. Questo collegamento tra implementazione e codice mostrato fa parte del wrapper di esempio del sito web, tramite `ComponentExample` di Prism.

## Modificare un documento locale {#edit-a-local-document}

Modifica il testo nell'editor e scegli **Save snapshot**. Espandi **Saved Markdown** per ispezionare il sorgente acquisito. Questa operazione aggiorna solo la memoria del browser: ricaricando la pagina la modifica viene scartata e non viene chiamato alcun servizio documenti.

<PrismExample example="research-editor" hydrate="visible" locale="it" />

`ResearchEditor` di Prism emette uno snapshot del sorgente. Un'applicazione di authoring in produzione può collegare tale valore al servizio con gestione delle revisioni di Titan-Lumen, ma deve fornire autenticazione, archiviazione e gestione dei conflitti. La frase sui tempi nell'anteprima è testo di esempio, non una misurazione delle prestazioni.

## Eseguire un calcolo isolato {#execute-a-bounded-computation}

Modifica il moltiplicatore o l'array, quindi esegui l'espressione. Il risultato è prodotto da una nuova esecuzione QuickJS in un worker del browser. Non è un output preregistrato. L'esempio non riceve accesso a DOM, rete, filesystem o credenziali dell'host.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Un errore di sintassi viene mostrato nell'area del risultato. Un'esecuzione successiva avvia una nuova istanza di esecuzione. Questo playground dimostra l'esecuzione di codice JavaScript; non importa l'SDK di Omnitron né invoca un servizio remoto.

## Leggere un documento in più formati {#read-one-document-in-several-formats}

Le seguenti schede sono direttive di documento Lumen. Il loro contenuto è presente nell'HTML statico; il comportamento nel browser aggiunge selezione e navigazione da tastiera. Usa i tasti freccia per cambiare scheda, oppure Home ed End per raggiungere ciascuna estremità.

:::tabs{label="Ispeziona un documento Lumen"}
:::tab{label="HTML" value="html"}
Leggi l'[architettura](./architecture.md) con le sue intestazioni, tabelle e navigazione.
:::
:::tab{label="Markdown" value="markdown"}
Apri il [mirror Markdown dell'architettura](/it/docs/lumen/architecture.md) e ispeziona lo stesso testo pubblico.
:::
:::tab{label="Indice per agenti" value="agents"}
Usa l'[indice per agenti](https://omnitron.dev/llms.txt) per individuare i documenti senza effettuare scraping della navigazione.
:::
:::

## Cercare in questa pubblicazione {#search-this-publication}

Apri il controllo di ricerca nell'intestazione e cerca **Lumen architecture**. Segui un risultato per raggiungere il documento effettivo. Il client carica gli asset Pagefind dall'output pubblicato di questo sito; non è coinvolto alcun servizio di ricerca Titan. L'[indice API](../reference/api-index.mdx) è una vista interattiva separata su un inventario di simboli generato, con filtri per pacchetto e percorso di importazione.

La ricerca e il filtraggio rispondono a domande diverse. La ricerca full-text trova una spiegazione; l'indice API identifica un'esportazione pubblica. Nessuno dei due dimostra che un comportamento runtime descritto sia stato testato.

## Esaminare i confini di rendering {#inspect-rendering-boundaries}

La [guida all'authoring](./authoring.md) include un vero diagramma Mermaid renderizzato nel browser, un output KaTeX generato in fase di build e una query sui tipi Twoslash. Confronta il loro HTML iniziale e lo stato attivato. Il fallback sorgente di un diagramma, l'HTML tipografico di un'equazione e un'annotazione generata dal compilatore riflettono ciascuno una fase diversa della pipeline.

Per i dettagli implementativi, consulta la [build di questo sito](./this-site.md). Per la sintassi supportata e la registrazione, usa la guida all'[authoring](./authoring.md). Queste dimostrazioni utilizzano il tema Prism esistente del sito e il runtime a isole di Lumen; non aggiungono un framework applicativo separato.

## Vedi anche {#see-also}

- [Architettura](./architecture.md)
- [Esempi di authoring](./authoring.md)
- [Casi d'uso](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Implementazione di questo sito](./this-site.md)
