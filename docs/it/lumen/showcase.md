---
id: "it/lumen/showcase"
slug: "/it/docs/lumen/showcase"
title: "Vetrina di Lumen"
description: "Prova esempi funzionanti di Lumen e scopri quali parti vengono renderizzate durante la build o eseguite nel browser."
locale: "it"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Vetrina di Lumen {#lumen-showcase}

Questi esempi vengono eseguiti all'interno di questa pubblicazione Lumen. Ognuno ha un confine preciso: navigazione del documento, stato del browser o un worker isolato. Dimostrano componenti e integrazione anziché controllare un'istanza Omnitron distribuita.

## Seguire la pipeline di pubblicazione {#follow-the-publishing-pipeline}

Apri la [panoramica interattiva dell'architettura](./architecture.md#explore-the-pipeline). Le sue sei fasi espongono risultati API reali acquisiti per due documenti: nodi analizzati, ancore risolte, esecuzioni dei gate riuscite e fallite, proiezione anonima e artefatti di pubblicazione. La fase finale aggiunge un controllo React live con uno switch esplicito tra modalità statica e interattiva.

Si tratta di un modello esplicativo con fixture riproducibili. Non pretende di compilare un sito nel browser. Usa **Target mancante** per ispezionare la diagnostica reale e confronta **HTML**, **Markdown**, **Ricerca** e **Indice per agenti** per osservare i confini dell'output.

## Navigare un piccolo documento {#navigate-a-small-document}

Seleziona **Prepara** o **Verifica**, oppure usa il pulsante per spostarti tra le due opzioni. La sezione selezionata è uno stato React all'interno di `DocLayout` e `DocSidebar` di Prism. Questa è un'anteprima funzionante del componente; non modifica la rotta del sito web. La barra laterale circostante e i link della pagina costituiscono la navigazione effettiva del sito.

<PrismExample example="doc-layout" hydrate="visible" locale="it" />

Il pannello del codice sorgente dell'esempio mostra lo stesso modulo TSX che renderizza l'anteprima. Il ripristino rimonta il componente. Questo collegamento tra implementazione e codice visualizzato fa parte del wrapper di esempio del sito web, che utilizza `ComponentExample` di Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Modificare un documento locale {#edit-a-local-document}

Modifica il testo nell'editor e scegli **Salva snapshot**. Espandi **Markdown salvato** per ispezionare il sorgente acquisito. Questa operazione aggiorna solo la memoria del browser: ricaricando la pagina la modifica viene scartata e non viene chiamato alcun servizio per i documenti.

<PrismExample example="research-editor" hydrate="visible" locale="it" />

`ResearchEditor` di Prism emette uno snapshot del sorgente. Un'applicazione di authoring in produzione può collegare tale valore al servizio basato sulle revisioni di Titan-Lumen, ma deve fornire autenticazione, archiviazione e gestione dei conflitti. La frase sui tempi nell'anteprima è testo di esempio, non una misurazione delle prestazioni.

## Eseguire una computazione delimitata {#execute-a-bounded-computation}

Modifica il moltiplicatore o l'array, quindi esegui l'espressione. Il risultato è prodotto da una nuova esecuzione di QuickJS in un worker del browser. Non è un output preregistrato. L'esempio non riceve alcun accesso al DOM, alla rete, al filesystem o alle credenziali dell'host.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Un errore di sintassi viene visualizzato nell'area dei risultati. Un'esecuzione successiva avvia una nuova esecuzione. Questo playground dimostra la computazione in JavaScript; non importa l'SDK di Omnitron né invoca un servizio remoto.

## Leggere un documento in diversi formati {#read-one-document-in-several-formats}

Le schede seguenti sono direttive di documento di Lumen. Il loro contenuto è presente nell'HTML statico; il comportamento nel browser aggiunge la selezione e la navigazione da tastiera. Usa i tasti freccia per cambiare scheda, oppure Home e End per raggiungere ciascuna estremità.

:::tabs{label="Ispeziona un documento Lumen"}
:::tab{label="HTML" value="html"}
Leggi l'[architettura](./architecture.md) con le sue intestazioni, tabelle e navigazione.
:::
:::tab{label="Markdown" value="markdown"}
Apri il [mirror Markdown dell'architettura](/it/docs/lumen/architecture.md) ed esamina lo stesso testo pubblico.
:::
:::tab{label="Indice per agenti" value="agents"}
Usa l'[indice per agenti](https://omnitron.dev/llms.txt) per individuare i documenti senza effettuare scraping della navigazione.
:::
:::

## Cercare in questa pubblicazione {#search-this-publication}

Apri il controllo di ricerca nell'intestazione e cerca **Architettura di Lumen**. Segui un risultato fino al documento effettivo. Il client carica gli asset di Pagefind dall'output pubblicato di questo sito; non è coinvolto alcun servizio di ricerca Titan. L'[indice delle API](../reference/api-index.mdx) è una vista interattiva separata su un inventario di simboli generato, con filtri per pacchetto e percorso di importazione.

La ricerca e il filtraggio rispondono a domande diverse. La ricerca full-text trova una spiegazione; l'indice delle API identifica un export pubblico. Nessuno dei due stabilisce che un comportamento a runtime descritto sia stato testato.

## Ispezionare i confini di rendering {#inspect-rendering-boundaries}

La [guida all'authoring](./authoring.md) include un vero diagramma Mermaid renderizzato nel browser, un output KaTeX generato in fase di build e una query di tipo Twoslash. Confronta il loro HTML iniziale con lo stato attivato. Il fallback sorgente di un diagramma, l'HTML tipografato di un'equazione e un'annotazione generata dal compilatore riflettono ciascuno una fase diversa della pipeline.

Per i dettagli implementativi, consulta la [build di questo sito](./this-site.md). Per la sintassi supportata e la registrazione, usa [authoring](./authoring.md). Queste dimostrazioni utilizzano il tema Prism esistente del sito e il runtime a isole di Lumen; non aggiungono un framework applicativo separato.

## Vedi anche {#see-also}

- [Architettura](./architecture.md)
- [Esempi di authoring](./authoring.md)
- [Casi d'uso](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Implementazione di questo sito](./this-site.md)
