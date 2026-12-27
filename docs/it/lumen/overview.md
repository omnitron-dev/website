---
id: "it/lumen/overview"
slug: "/it/docs/lumen/overview"
title: "Panoramica di Lumen"
description: "Crea un sito di documentazione statico con Lumen e scegli i pacchetti necessari per la tua pubblicazione."
locale: "it"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen è il compilatore di documenti e il sistema di pubblicazione di Omnitron. Trasforma un corpus di documenti Markdown e PDX in HTML statico, un indice di ricerca locale, mirror Markdown ed esportazioni leggibili dagli agenti. Un albero di documenti tipizzato e un grafo del corpus collegano tali output a route, intestazioni, riferimenti e metadati di accesso.

Usalo per un sito di documentazione di prodotto, una knowledge base ingegneristica o una pubblicazione tecnica che richieda sia pagine leggibili sia un riutilizzo strutturato. Le isole React aggiungono esempi interattivi dove risultano utili. Questo sito web segue questo approccio con i componenti Prism; un documento ordinario resta leggibile prima del caricamento dei relativi controlli interattivi.

## Inizia dalla domanda a cui devi rispondere {#start-with-the-question-you-need-to-answer}

| Domanda | Approfondisci qui |
| --- | --- |
| Cosa succede tra un file sorgente e il browser? | [Architettura](./architecture.md) segue parsing, verifiche, proiezione, rendering e attivazione |
| Quali parti sono pronte e quali richiedono lavoro applicativo? | [Casi d'uso](./use-cases.md) distingue la pubblicazione statica dai servizi autenticati |
| Come si confronta con altri strumenti di documentazione? | [Confronto tecnico](./comparison.md) esamina rendering, authoring, ricerca e costi operativi |
| Con cosa posso interagire concretamente? | [Vetrina](./showcase.md) contiene esempi funzionanti e ne spiega i confini di esecuzione |
| Come scrivo una pagina? | [Authoring](./authoring.md) tratta direttive, esempi tipizzati, matematica e playground |

## Scegli il confine {#choose-the-boundary}

| Pacchetto | Responsabilità |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsing Markdown/PDX, nodi tipizzati, trasformazioni HTML/Markdown/Typst, evidenziazione della sintassi, supporto per matematica e diagrammi |
| `@omnitron-dev/lumen` | Grafo del corpus, gate di verifica, generazione statica e CLI |
| `@omnitron-dev/lumen-ui` | Layout per la documentazione, interfaccia di ricerca locale e un contesto React condiviso per isole attivate selettivamente |
| `@omnitron-dev/titan-lumen` | Servizi documentali esposti tramite Netron in un'applicazione Titan, proiezione degli accessi, modifica consapevole delle revisioni e un adapter MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversione dei contenuti da Docusaurus e confronto tra route e ancore |

Prism fornisce il sistema di componenti React, i design token e i controlli per ricerca e documenti; Lumen fornisce il ciclo di vita dei documenti e della pubblicazione. I loro ruoli sono complementari.

Una build statica non richiede alcun server Titan. Aggiungi Titan-Lumen solo quando l'applicazione necessita di servizi documentali autenticati. Un artefatto statico pubblico è leggibile da chiunque ne riceva i file; le build privilegiate richiedono un corrispondente confine di hosting.

## Crea un sito di documentazione {#build-a-document-site}

Inizia con un documento e un file di configurazione. La directory sorgente determina le route dei documenti. Con le regole di routing predefinite, `docs/intro.md` diventa `/docs/intro`.

:::filetree{title="Manuale tecnico"}
- `docs/` — sorgenti dei documenti pubblici
  - `intro.md` — prima pagina
- `lumen.config.ts` — configurazione della build
:::

Imposta esplicitamente le directory di input e output:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` rifiuta le route non valide e i link interni interrotti prima di pubblicare l'output. `serve` mostra un'anteprima della build esistente; non avvia un backend né effettua il deploy del sito. `dev` ricompila i contenuti monitorati e ricarica l'anteprima locale. Riavvialo dopo aver modificato la configurazione della build.

## Leggi e riutilizza il corpus {#read-and-reuse-the-corpus}

Ogni documento pubblico dispone di un mirror Markdown. [Questa pagina in Markdown](/it/docs/lumen/overview.md), l'[indice per gli agenti](https://omnitron.dev/llms.txt) e il [corpus pubblico completo](https://omnitron.dev/llms-full.txt) sono prodotti dalla stessa proiezione pubblica del sito.

Apri il mirror Markdown accanto alla pagina HTML e confronta le intestazioni. L'indice per gli agenti rimanda ai singoli documenti. Il corpus completo li unisce per i client che necessitano di un unico download.

Il pubblico predefinito per l'output statico è anonimo. I documenti e le sezioni con accesso ristretto vengono esclusi dalla proiezione prima che vengano prodotti HTML, indice di ricerca o esportazioni per gli agenti. Non inserire segreti nei contenuti pubblici o nelle prop lato client.

## Accesso MCP locale {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

L'SDK MCP ufficiale espone `search_corpus`, `get_document` e
`lumen_inspect_ast`. I percorsi delle risorse sono relativi al corpus, ad esempio
`lumen://corpus/docs/intro.md`. L'endpoint locale espone esclusivamente la
proiezione anonima: i documenti e le sezioni con accesso ristretto sono assenti
dalla ricerca, dalle risorse e dall'output AST. All'avvio rifiuta i corpus
mancanti o non validi.

Il processo che avvia il servizio detiene questo confine di fiducia locale. I
ruoli forniti dal chiamante non concedono l'accesso. Usa l'adapter di
Titan-Lumen per chiamate live autenticate tramite Netron. Entrambi gli adapter
condividono il contratto isolato solo per Node `lumen-ast/mcp`; la root dell'AST
e l'entry point per il browser non importano l'SDK server. La diagnostica viene
inviata su stderr e il trasporto chiude un input che supera il limite di buffer
di 1 MiB anche prima che arrivi un carattere di newline.

## Confini attuali {#current-boundaries}

La CLI offre generazione statica funzionante, verifiche sul corpus, esportazioni pubbliche, MCP locale, esportazione PDF e tipi generati per gli identificatori. I servizi più ricchi sono integrazioni separate: Titan-Lumen deve essere configurato all'interno di un'applicazione e un componente editor non crea di per sé un servizio di persistenza.

Esistono metadati per la lingua e verifiche di obsolescenza delle traduzioni, ma Lumen non fornisce un flusso completo per il routing delle lingue, la gestione delle traduzioni o il versioning della documentazione. L'attuale builder Pagefind etichetta il proprio input di indicizzazione con il locale predefinito configurato. Valida esplicitamente il recupero multilingua. Allo stesso modo, un blocco di codice non è un programma testato: `codeExamplesGate` verifica gli esempi di primo livello vuoti, mentre Twoslash analizza solo i blocchi contrassegnati esplicitamente. Consulta i [confini della verifica](./architecture.md#what-checks-prove).

## Vedi anche {#continue}

- [Architettura e verifica](./architecture.md)
- [Scelte di deployment e casi d'uso](./use-cases.md)
- [Confronto tecnico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Riferimento per l'authoring](./authoring.md)
- [La build di questo sito](./this-site.md)
- [Esportazioni pubbliche esatte dei pacchetti](../reference/api-index.mdx)
