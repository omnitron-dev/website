---
id: "it/lumen/overview"
slug: "/it/docs/lumen/overview"
title: "Panoramica di Lumen"
description: "Crea un sito di documentazione statico con Lumen e scegli i pacchetti necessari per la tua pubblicazione."
locale: "it"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen è il compilatore di documenti e sistema di pubblicazione di Omnitron. Trasforma un corpus di documenti Markdown e PDX in HTML statico, un indice di ricerca locale, mirror Markdown ed export leggibili dagli agenti. Un albero di documenti tipizzato e un grafo del corpus collegano questi output a rotte, intestazioni, riferimenti e metadati di accesso.

Usalo per un sito di documentazione di prodotto, una knowledge base di ingegneria o una pubblicazione tecnica che richiede sia pagine leggibili sia riutilizzo strutturato. Le React island aggiungono esempi interattivi dove risultano utili. Questo sito segue tale approccio con i componenti Prism; un documento ordinario rimane leggibile prima del caricamento dei controlli interattivi.

## Inizia dalla domanda a cui devi rispondere {#start-with-the-question-you-need-to-answer}

| Domanda | Da leggere dopo |
| --- | --- |
| Cosa succede tra un file sorgente e il browser? | [Architettura](./architecture.md) descrive parsing, verifiche, proiezione, rendering e attivazione |
| Quali parti sono pronte e quali richiedono lavoro applicativo? | [Casi d'uso](./use-cases.md) distingue la pubblicazione statica dai servizi autenticati |
| Come si confronta con altri strumenti di documentazione? | [Confronto tecnico](./comparison.md) esamina rendering, authoring, ricerca e costi operativi |
| Con cosa posso effettivamente interagire? | [Vetrina](./showcase.md) contiene esempi funzionanti e ne spiega i confini di esecuzione |
| Come si scrive una pagina? | [Authoring](./authoring.md) tratta direttive, esempi tipizzati, formule matematiche e playground |

## Scegli il confine {#choose-the-boundary}

| Pacchetto | Responsabilità |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsing Markdown/PDX, nodi tipizzati, trasformazioni HTML/Markdown/Typst, evidenziazione della sintassi, supporto matematico e diagrammi |
| `@omnitron-dev/lumen` | Grafo del corpus, gate di verifica, generazione statica e CLI |
| `@omnitron-dev/lumen-ui` | Layout per documentazione, interfaccia di ricerca locale e un contesto React condiviso per island attivate selettivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servizi documentali esposti tramite Netron in un'applicazione Titan, proiezione degli accessi, modifica consapevole delle revisioni e un adattatore HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversione di contenuti Docusaurus e confronto di rotte e ancore |

Prism fornisce il sistema di componenti React, i design token e i controlli per ricerca e documenti; Lumen fornisce il ciclo di vita dei documenti e della pubblicazione. I loro ruoli sono complementari.

Una build statica non richiede alcun server Titan. Aggiungi Titan-Lumen solo quando l'applicazione necessita di servizi documentali autenticati. Un artefatto statico pubblico è leggibile da chiunque ne riceva i file; le build privilegiate richiedono un corrispondente confine di hosting.

## Crea un sito di documentazione {#build-a-document-site}

Inizia con un documento e un file di configurazione. La directory dei sorgenti determina le rotte dei documenti. Con le regole di routing predefinite, `docs/intro.md` diventa `/docs/intro`.

:::filetree{title="Manuale di ingegneria"}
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

`build` rifiuta le rotte non valide e i link interni interrotti prima di pubblicare l'output. `serve` mostra l'anteprima della build esistente; non avvia un backend né effettua il deploy del sito. `dev` ricompila i contenuti monitorati e ricarica l'anteprima locale. Riavvialo dopo aver modificato la configurazione della build.

## Leggi e riutilizza il corpus {#read-and-reuse-the-corpus}

Ogni documento pubblico dispone di un mirror Markdown. [Questa pagina in Markdown](/it/docs/lumen/overview.md), l'[indice per agenti](https://omnitron.dev/llms.txt) e il [corpus pubblico completo](https://omnitron.dev/llms-full.txt) sono generati dalla stessa proiezione pubblica del sito.

Apri il mirror Markdown accanto alla pagina HTML e confronta le intestazioni. L'indice per agenti rimanda ai singoli documenti. Il corpus completo li unisce per i client che necessitano di un unico download.

L'audience statica predefinita è anonima. I documenti e le sezioni con accesso ristretto vengono esclusi nella proiezione prima che vengano prodotti HTML, indice di ricerca o export per agenti. Non inserire segreti nei contenuti pubblici o nelle prop client.

## Accesso MCP locale {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

L'SDK ufficiale di MCP espone `search_corpus`, `get_document` e
`lumen_inspect_ast`. I percorsi delle risorse sono relativi al corpus, ad esempio
`lumen://corpus/docs/intro.md`. L'endpoint locale espone esclusivamente la
proiezione anonima: i documenti e le sezioni con accesso ristretto sono assenti dalla ricerca,
dalle risorse e dall'output AST. Rifiuta corpus mancanti o non validi all'avvio.

Il processo padre detiene questo confine di trust locale. I ruoli forniti dal chiamante non
concedono accesso. Usa l'adattatore di Titan-Lumen per le chiamate live autenticate tramite
Netron. Entrambi gli adattatori condividono il contratto isolato solo Node `lumen-ast/mcp`;
la root dell'AST e l'entry point del browser non importano l'SDK server. La diagnostica viene inviata su
stderr e il trasporto chiude un input che supera il limite di buffer di 1 MiB anche
prima che arrivi un carattere di nuova riga.

## Confini attuali {#current-boundaries}

La CLI include generazione statica funzionante, verifiche del corpus, export pubblici, MCP locale, export PDF e tipi di identificatore generati. Servizi più avanzati sono integrazioni separate: Titan-Lumen deve essere configurato all'interno di un'applicazione e un componente editor non crea da solo un servizio di persistenza.

Metadati di localizzazione, verifiche di obsolescenza delle traduzioni e indicizzazione Pagefind per locale sono integrati (inclusi indici dei titoli per locale e una tabella di segmentazione giapponese verificata quando è presente la segmentazione giapponese ICU), mentre i flussi di lavoro di authoring delle traduzioni, l'interfaccia del selettore di lingua e il versionamento della documentazione rimangono integrazioni a livello di sito. Valida esplicitamente il recupero multilingue. Allo stesso modo, un blocco di codice recintato non è un programma testato: `codeExamplesGate` controlla gli esempi top-level vuoti, mentre Twoslash analizza solo i blocchi esplicitamente contrassegnati. Consulta i [confini della verifica](./architecture.md#what-checks-prove).

## Vedi anche {#continue}

- [Architettura e verifica](./architecture.md)
- [Scelte di deploy e casi d'uso](./use-cases.md)
- [Confronto tecnico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Riferimento per l'authoring](./authoring.md)
- [La build di questo sito](./this-site.md)
- [Export pubblici esatti dei pacchetti](../reference/api-index.mdx)
