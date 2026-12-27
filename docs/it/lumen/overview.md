---
id: "it/lumen/overview"
slug: "/it/docs/lumen/overview"
title: "Panoramica di Lumen"
description: "Crea un sito di documentazione statico con Lumen e scegli i pacchetti necessari per la tua pubblicazione."
locale: "it"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen è il compilatore di documenti e il sistema di pubblicazione di Omnitron. Trasforma un corpus di documenti Markdown e PDX in HTML statico, un indice di ricerca locale, mirror Markdown ed esportazioni leggibili dagli agenti. Un albero di documenti tipizzato e un grafo del corpus collegano questi output a route, intestazioni, riferimenti e metadati di accesso.

Usalo per un sito di documentazione di prodotto, una knowledge base ingegneristica o una pubblicazione tecnica che richieda sia pagine leggibili sia riutilizzo strutturato. Le isole React aggiungono esempi interattivi dove risultano utili. Questo sito web adotta questo approccio con i componenti Prism; un documento ordinario rimane leggibile prima ancora che i suoi controlli interattivi vengano caricati.

## Inizia dalla domanda a cui devi rispondere {#start-with-the-question-you-need-to-answer}

| Domanda | Approfondisci qui |
| --- | --- |
| Cosa succede tra un file sorgente e il browser? | [Architettura](./architecture.md) segue parsing, verifiche, proiezione, rendering e attivazione |
| Quali parti sono pronte e quali richiedono lavoro applicativo? | [Casi d'uso](./use-cases.md) separa la pubblicazione statica dai servizi autenticati |
| Come si confronta con altri strumenti di documentazione? | [Confronto ingegneristico](./comparison.md) esamina rendering, authoring, ricerca e costi operativi |
| Con cosa posso effettivamente interagire? | [Showcase](./showcase.md) contiene esempi funzionanti e ne spiega i confini di esecuzione |
| Come si scrive una pagina? | [Authoring](./authoring.md) tratta direttive, esempi tipizzati, matematica e playground |

## Scegli il confine {#choose-the-boundary}

| Pacchetto | Responsabilità |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsing Markdown/PDX, nodi tipizzati, trasformazioni HTML/Markdown/Typst, evidenziazione, supporto per matematica e diagrammi |
| `@omnitron-dev/lumen` | Grafo del corpus, gate di verifica, generazione statica e CLI |
| `@omnitron-dev/lumen-ui` | Layout per la documentazione, UI di ricerca locale e un contesto React condiviso per isole attivate selettivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servizi documentali esposti tramite Netron in un'applicazione Titan, proiezione degli accessi, modifica consapevole delle revisioni e un adapter MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversione di contenuti Docusaurus e confronto di route/ancore |

Prism fornisce il sistema di componenti React, i design token e i controlli per ricerca e documenti; Lumen fornisce il ciclo di vita del documento e della pubblicazione. I loro ruoli sono complementari.

Una build statica non richiede un server Titan. Aggiungi Titan-Lumen solo quando l'applicazione necessita di servizi documentali autenticati. Un artefatto statico pubblico è leggibile da chiunque ne riceva i file; le build privilegiate richiedono un confine di hosting adeguato.

## Crea un sito di documentazione {#build-a-document-site}

Inizia con un documento e un file di configurazione. La directory sorgente determina le route dei documenti. Con le regole di routing predefinite, `docs/intro.md` diventa `/docs/intro`.

:::filetree{title="Manuale ingegneristico"}
- `docs/` — sorgenti dei documenti pubblici
  - `intro.md` — prima pagina
- `lumen.config.ts` — configurazione della build
:::

Imposta esplicitamente le directory di input e di output:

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

`build` rifiuta le route non valide e i link interni interrotti prima di pubblicare il proprio output. `serve` mostra in anteprima la build esistente; non avvia un backend né effettua il deploy del sito. `dev` ricompila i contenuti monitorati e ricarica l'anteprima locale. Riavvialo dopo aver modificato la configurazione della build.

## Leggi e riutilizza il corpus {#read-and-reuse-the-corpus}

Ogni documento pubblico ha un mirror Markdown. [Questa pagina in Markdown](/it/docs/lumen/overview.md), l'[indice per agenti](https://omnitron.dev/llms.txt) e il [corpus pubblico completo](https://omnitron.dev/llms-full.txt) vengono generati dalla stessa proiezione pubblica del sito.

Apri il mirror Markdown accanto alla pagina HTML e confronta le intestazioni. L'indice per agenti rimanda ai singoli documenti. Il corpus completo li combina per i client che necessitano di un unico download.

Il pubblico statico predefinito è anonimo. I documenti e le sezioni con accesso ristretto vengono esclusi tramite proiezione prima che vengano prodotti l'HTML, l'indice di ricerca o le esportazioni per gli agenti. Non inserire segreti nei contenuti pubblici o nelle prop lato client.

## Accesso MCP locale {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

L'SDK MCP ufficiale espone `search_corpus`, `get_document` e `lumen_inspect_ast`. I percorsi delle risorse sono relativi al corpus, ad esempio `lumen://corpus/docs/intro.md`. L'endpoint locale espone esclusivamente la proiezione anonima: i documenti e le sezioni con accesso ristretto sono assenti dalla ricerca, dalle risorse e dall'output AST. All'avvio rifiuta corpus mancanti o non validi.

Il processo che avvia il comando detiene questo confine di fiducia locale. I ruoli forniti dal chiamante non concedono l'accesso. Usa l'adapter di Titan-Lumen per chiamate live autenticate tramite Netron. Entrambi gli adapter condividono l'entry point isolato solo per Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); la root dell'AST e l'entry point per il browser non importano l'SDK server. La diagnostica viene inviata su stderr e il trasporto chiude un input che supera il limite di buffer di 1 MiB ancora prima che arrivi un ritorno a capo.

## API programmatica per corpus e build {#programmatic-corpus-and-build-api}

I siti e gli strumenti che integrano direttamente Lumen possono invocarne in modo programmatico il grafo del corpus, i gate di verifica, il builder statico e il runner CLI:

| Entry point | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### Pubblicazioni matematiche e alternative di dimostrazione {#mathematical-publications}

`CorpusGraph` può tracciare enunciati matematici pubblicati (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) attraverso edizioni e locale diversi, ricalcolando il supporto ogni volta che un documento sorgente viene sostituito o rimosso:

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Interroga `projectCorpus(graph, { roles })` prima di verificare `getMathSupport` per un pubblico con accesso ristretto, in modo che le sorgenti escluse non possano fornire supporto alle dimostrazioni; usa `resolveMathRef(anchor, docId)` quando più edizioni condividono la stessa ancora.

## Confini attuali {#current-boundaries}

La CLI offre funzionalità operative per generazione statica, verifiche del corpus, esportazioni pubbliche, MCP locale, esportazione PDF e tipi generati per gli identificatori. Servizi più ricchi sono integrazioni separate: Titan-Lumen deve essere configurato all'interno di un'applicazione e un componente editor non crea da solo un servizio di persistenza.

I metadati di locale, i controlli di obsolescenza delle traduzioni e l'indicizzazione Pagefind per singolo locale sono integrati (inclusi indici dei titoli per locale e una tabella verificata di segmentazione giapponese quando è presente la segmentazione giapponese ICU), mentre i flussi di authoring delle traduzioni, il componente UI di cambio lingua e il versioning della documentazione restano integrazioni a livello di sito. Valida esplicitamente il recupero multilingua. Allo stesso modo, un blocco di codice non è un programma testato: `codeExamplesGate` controlla gli esempi di primo livello vuoti, mentre Twoslash analizza solo i blocchi contrassegnati esplicitamente. Consulta i [confini della verifica](./architecture.md#what-checks-prove).

## Vedi anche {#continue}

- [Architettura e verifica](./architecture.md)
- [Scelte di deployment e casi d'uso](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Showcase funzionante](./showcase.md)
- [Riferimento per l'authoring](./authoring.md)
- [La build di questo sito](./this-site.md)
- [Esportazioni pubbliche esatte dei pacchetti](../reference/api-index.mdx)
