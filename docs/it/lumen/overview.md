---
id: "it/lumen/overview"
slug: "/it/docs/lumen/overview"
title: "Panoramica di Lumen"
description: "Crea un sito di documentazione statico con Lumen e scegli i pacchetti necessari per la tua pubblicazione."
locale: "it"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen è il compilatore di documenti e sistema di pubblicazione di Omnitron. Trasforma un corpus di documenti Markdown e PDX in HTML statico, un indice di ricerca locale, mirror Markdown ed esportazioni leggibili dagli agenti. Un albero di documenti tipizzato e un grafo del corpus collegano questi output a route, intestazioni, riferimenti e metadati di accesso.

Usalo per un sito di documentazione di prodotto, una knowledge base ingegneristica o una pubblicazione tecnica che richiede sia pagine leggibili sia riutilizzo strutturato. Le React island aggiungono esempi interattivi dove sono utili. Questo sito web segue questo approccio con i componenti Prism; un documento ordinario rimane leggibile prima ancora che i suoi controlli interattivi vengano caricati.

## Parti dalla domanda a cui devi rispondere {#start-with-the-question-you-need-to-answer}

| Domanda | Approfondisci |
| --- | --- |
| Cosa succede tra un file sorgente e il browser? | [Architettura](./architecture.md) segue parsing, verifiche, proiezione, rendering e attivazione |
| Quali parti sono pronte e quali richiedono lavoro applicativo? | [Casi d'uso](./use-cases.md) separa la pubblicazione statica dai servizi autenticati |
| Come si confronta con altri strumenti di documentazione? | [Confronto tecnico](./comparison.md) esamina rendering, authoring, ricerca e costi operativi |
| Con cosa posso effettivamente interagire? | [Showcase](./showcase.md) contiene esempi funzionanti e ne spiega i confini di esecuzione |
| Come si scrive una pagina? | [Authoring](./authoring.md) copre direttive, esempi tipizzati, matematica e playground |

## Scegli il confine {#choose-the-boundary}

| Pacchetto | Responsabilità |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsing Markdown/PDX, nodi tipizzati, trasformazioni HTML/Markdown/Typst, evidenziazione della sintassi, supporto per matematica e diagrammi |
| `@omnitron-dev/lumen` | Grafo del corpus, gate di verifica, generazione statica e CLI |
| `@omnitron-dev/lumen-ui` | Layout della documentazione, UI di ricerca locale e un contesto React condiviso per island attivate selettivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servizi documentali esposti tramite Netron in un'applicazione Titan, proiezione degli accessi, modifica con gestione delle revisioni e un adapter HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversione di contenuti Docusaurus e confronto di route e ancore |

Prism fornisce il sistema di componenti React, i design token e i controlli per ricerca e documenti; Lumen fornisce il ciclo di vita del documento e della pubblicazione. I loro ruoli sono complementari.

Una build statica non richiede alcun server Titan. Aggiungi Titan-Lumen solo quando l'applicazione necessita di servizi documentali autenticati. Un artefatto statico pubblico è leggibile da chiunque ne riceva i file; le build con accesso privilegiato richiedono un corrispondente confine di hosting.

## Crea un sito di documentazione {#build-a-document-site}

Inizia con un documento e un file di configurazione. La directory dei sorgenti determina le route dei documenti. Con le regole di routing predefinite, `docs/intro.md` diventa `/docs/intro`.

:::filetree{title="Manuale di ingegneria"}
- `docs/` — sorgenti dei documenti pubblici
  - `intro.md` — prima pagina
- `lumen.config.ts` — configurazione della build
:::

Imposta esplicitamente le directory di input e output (`defineLumenConfig` imposta i valori predefiniti di `outDir` su `'dist'`, `url` su `'http://localhost:3000'`, `baseUrl` su `'/'`, `trailingSlash` su `false` e `theme.defaultMode` su `'dark'`):

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

Opzioni principali di `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`,
`url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`,
`clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`,
`labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` con `collapsed`/
`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` e
`pdf: { paperSections }`.

`build` rifiuta le route non valide e i link interni interrotti prima di pubblicare l'output. `serve` mostra l'anteprima della build esistente; non avvia un backend né distribuisce il sito. `dev` ricostruisce i contenuti monitorati e ricarica l'anteprima locale. Riavvialo dopo aver modificato la configurazione della build.

## Leggi e riutilizza il corpus {#read-and-reuse-the-corpus}

Ogni documento pubblico dispone di un mirror Markdown. [Questa pagina in formato Markdown](/it/docs/lumen/overview.md), l'[indice per gli agenti](https://omnitron.dev/llms.txt) e il [corpus pubblico completo](https://omnitron.dev/llms-full.txt) vengono generati dalla stessa proiezione pubblica del sito.

Apri il mirror Markdown accanto alla pagina HTML e confronta le intestazioni. L'indice per gli agenti rimanda ai singoli documenti. Il corpus completo li combina per i client che necessitano di un unico download.

Il pubblico statico predefinito è anonimo. I documenti e le sezioni con accesso ristretto vengono esclusi tramite proiezione prima che vengano prodotti HTML, indice di ricerca o esportazioni per gli agenti. Non inserire segreti nei contenuti pubblici o nelle prop client.

## Accesso MCP locale {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

L'SDK MCP ufficiale espone `search_corpus`, `get_document` e
`lumen_inspect_ast`. I percorsi delle risorse sono relativi al corpus, ad esempio
`lumen://corpus/docs/intro.md`. L'endpoint locale espone esclusivamente la proiezione
anonima: i documenti e le sezioni con accesso ristretto sono assenti dalla ricerca,
dalle risorse e dall'output AST. All'avvio rifiuta corpus mancanti o non validi.

Il processo che avvia il server detiene questo confine di fiducia locale. I ruoli forniti dal chiamante
non concedono l'accesso. Usa l'adapter di Titan-Lumen per chiamate live autenticate tramite
Netron. Entrambi gli adapter condividono l'entry point isolato solo Node `@omnitron-dev/lumen-ast/mcp`
(`createLumenMcpServer`, `registerLumenMcp`,
`MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); la root AST
e l'entry point per il browser non importano l'SDK server. La diagnostica viene inviata su stderr
e il trasporto chiude un input che supera il limite di buffer di 1 MiB ancora prima
che arrivi un carattere di nuova riga.

`createLumenMcpServer(corpus, identity)` costruisce un'istanza standalone di `McpServer`
con un limite globale del server `maxToolInputElements: 128`. Quando un'applicazione
possiede già un `McpServer` (con i propri tool, risorse e `maxToolInputElements`
dell'host), chiama `registerLumenMcp(server, corpus)` **prima** di
`server.connect(transport)` (chiamarlo dopo la connessione solleva un'eccezione):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Ogni tool di Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) applica
il proprio limite ricorsivo di 128 elementi sugli argomenti prima della validazione Zod strict,
preservando esattamente lo JSON Schema di `tools/list` (un valore `maxToolInputElements`
inferiore dell'host ha comunque priorità; i limiti in byte del trasporto vengono configurati
separatamente). `registerLumenMcp` riserva i nomi dei tool `search_corpus`,
`get_document` e `lumen_inspect_ast`, il template di risorsa `'corpus'` e il
prefisso URI `lumen://corpus/`. In caso di conflitto di nomi (inclusa la registrazione di un
secondo corpus sullo stesso server), annulla tutte le voci aggiunte durante quella
chiamata e lascia invariati le capability e gli handler precedenti del server. L'applicazione host
rimane responsabile dell'autenticazione, della configurazione del trasporto, dello shutdown
e della fornitura di una proiezione autorizzata del corpus per ciascun server.

## API programmatiche del corpus e di build {#programmatic-corpus-and-build-api}

I siti e gli strumenti che integrano direttamente Lumen possono invocare programmaticamente il grafo del corpus,
i gate di verifica, il builder statico e il runner CLI:

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

`CorpusGraph` può tracciare asserzioni matematiche pubblicate (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) tra edizioni e lingue diverse e ricalcolare il supporto ogni volta che
un documento sorgente viene sostituito o rimosso:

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

Interroga `projectCorpus(graph, { roles })` prima di verificare `getMathSupport` per un
pubblico con accesso ristretto, così che i sorgenti esclusi non possano fornire supporto alle dimostrazioni; usa
`resolveMathRef(anchor, docId)` quando più edizioni condividono la stessa ancora.

## Confini attuali {#current-boundaries}

La CLI offre generazione statica funzionante, verifiche sul corpus, esportazioni pubbliche, MCP locale, esportazione PDF e tipi di identificatore generati. I servizi più ricchi sono integrazioni separate: Titan-Lumen deve essere configurato all'interno di un'applicazione e un componente editor non crea da solo un servizio di persistenza.

I metadati di localizzazione, i controlli di obsolescenza delle traduzioni e l'indicizzazione Pagefind per singola lingua sono integrati (inclusi indici dei titoli per lingua e una tabella di segmentazione giapponese verificata quando è presente la segmentazione ICU giapponese), mentre i flussi di lavoro per la stesura delle traduzioni, l'interfaccia del selettore di lingua e il versioning della documentazione rimangono integrazioni a livello di sito. Valida esplicitamente il recupero multilingua. Allo stesso modo, un blocco di codice non è un programma testato: `codeExamplesGate` controlla gli esempi di primo livello vuoti, mentre Twoslash analizza solo i blocchi contrassegnati esplicitamente. Vedi i [confini della verifica](./architecture.md#what-checks-prove).

## Vedi anche {#continue}

- [Architettura e verifica](./architecture.md)
- [Scelte di distribuzione e casi d'uso](./use-cases.md)
- [Confronto tecnico](./comparison.md)
- [Showcase funzionante](./showcase.md)
- [Riferimento per l'authoring](./authoring.md)
- [La build di questo sito](./this-site.md)
- [Export pubblici esatti dei pacchetti](../reference/api-index.mdx)
