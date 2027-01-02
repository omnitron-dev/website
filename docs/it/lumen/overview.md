---
id: "it/lumen/overview"
slug: "/it/docs/lumen/overview"
title: "Panoramica di Lumen"
description: "Crea un sito di documentazione statico con Lumen e scegli i pacchetti necessari per la tua pubblicazione."
locale: "it"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen è il compilatore di documenti e sistema di pubblicazione di Omnitron. Trasforma un corpus di documenti Markdown e PDX in HTML statico, un indice di ricerca locale, mirror Markdown ed esportazioni leggibili dagli agenti. Un albero di documenti tipizzato e un grafo del corpus collegano questi output a route, intestazioni, riferimenti e metadati di accesso.

Usalo per un sito di documentazione di prodotto, una knowledge base ingegneristica o una pubblicazione tecnica che richiede sia pagine leggibili sia riutilizzo strutturato. Le isole React aggiungono esempi interattivi dove sono utili. Questo sito web utilizza tale approccio con i componenti Prism; un documento ordinario rimane leggibile prima che i suoi controlli interattivi vengano caricati.

## Inizia dalla domanda a cui devi rispondere {#start-with-the-question-you-need-to-answer}

| Domanda | Cosa leggere dopo |
| --- | --- |
| Cosa succede tra un file sorgente e il browser? | [Architettura](./architecture.md) segue parsing, verifiche, proiezione, rendering e attivazione |
| Quali parti sono pronte e quali richiedono sviluppo applicativo? | [Casi d'uso](./use-cases.md) separa la pubblicazione statica dai servizi autenticati |
| Come si confronta con altri strumenti di documentazione? | [Confronto tecnico](./comparison.md) esamina rendering, authoring, ricerca e costi operativi |
| Con cosa posso interagire concretamente? | [Vetrina](./showcase.md) contiene esempi funzionanti e ne spiega i confini di esecuzione |
| Come si scrive una pagina? | [Authoring](./authoring.md) tratta direttive, esempi tipizzati, matematica e playground |

## Scegli il confine {#choose-the-boundary}

| Pacchetto | Responsabilità |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Parsing Markdown/PDX, nodi tipizzati, trasformazioni HTML/Markdown/Typst, evidenziazione della sintassi, matematica e supporto per diagrammi |
| `@omnitron-dev/lumen` | Grafo del corpus, gate di verifica, generazione statica e CLI |
| `@omnitron-dev/lumen-ui` | Layout per la documentazione, UI di ricerca locale e un contesto React condiviso per isole attivate selettivamente |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servizi documentali esposti tramite Netron in un'applicazione Titan, proiezione degli accessi, modifica consapevole delle revisioni e un adattatore HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Conversione di contenuti Docusaurus e confronto di route/ancore |

Prism fornisce il sistema di componenti React, i design token e i controlli di ricerca/documento; Lumen fornisce il ciclo di vita del documento e della pubblicazione. I loro ruoli sono complementari.

Una build statica non necessita di alcun server Titan. Aggiungi Titan-Lumen solo quando l'applicazione richiede servizi documentali autenticati. Un artefatto statico pubblico è leggibile da chiunque riceva i suoi file; le build privilegiate richiedono un corrispondente confine di hosting.

## Crea un sito di documentazione {#build-a-document-site}

Inizia con un documento e un file di configurazione. La directory sorgente determina le route dei documenti. Con le regole di routing predefinite, `docs/intro.md` diventa `/docs/intro`.

:::filetree{title="Manuale di ingegneria"}
- `docs/` — sorgenti dei documenti pubblici
  - `intro.md` — prima pagina
- `lumen.config.ts` — configurazione di build
:::

Imposta esplicitamente le directory di input e output (`defineLumenConfig` imposta come valori predefiniti
`outDir` a `'dist'`, `url` a `'http://localhost:3000'`, `baseUrl` a `'/'`,
`trailingSlash` a `false` e `theme.defaultMode` a `'dark'`):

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

Opzioni principali di `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate`
(formato della scheda del browser contenente un `{title}` e al massimo un `{site}`, ad es.
`'{title} · {site}'`, senza modificare `<h1>`, `og:title` o i mirror Markdown),
`tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`,
`publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`,
`islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`,
`sidebars` (`doc`/`link`/`category` con `collapsed`/`href`), `katexMacros`,
`locales`, `defaultLocale`, `llmsFull` (`{ mode: 'single' }` predefinito, oppure
`{ mode: 'split', maxBytes }` per emettere un catalogo `llms-full.txt` per lingua
con parti `llms-full/<locale>/NNNN.txt` di dimensione limitata), `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` e
`pdf: { paperSections }`.

`build` rifiuta le route non valide e i collegamenti interni interrotti prima di pubblicare il proprio output. `serve` mostra un'anteprima della build esistente; non avvia un backend né distribuisce il sito. `dev` ricompila i contenuti monitorati e ricarica l'anteprima locale. Riavvialo dopo aver modificato la configurazione di build.

## Leggi e riutilizza il corpus {#read-and-reuse-the-corpus}

Ogni documento pubblico ha un mirror Markdown. [Questa pagina in Markdown](/it/docs/lumen/overview.md), l'[indice per gli agenti](https://omnitron.dev/llms.txt) e il [corpus pubblico completo](https://omnitron.dev/llms-full.txt) sono prodotti dalla stessa proiezione pubblica del sito.

Apri il mirror Markdown accanto alla pagina HTML e confronta le intestazioni. L'indice per gli agenti rimanda ai singoli documenti (e al catalogo `llms-full.txt` quando la modalità split è abilitata). Per impostazione predefinita, `llms-full.txt` combina tutti i documenti visibili in un unico file; con `llmsFull: { mode: 'split', maxBytes }`, `llms-full.txt` diventa un catalogo Markdown per lingua che rimanda alle parti `llms-full/<locale>/0001.txt` di dimensione limitata mantenendo integro ogni documento.

Il pubblico statico predefinito è anonimo. I documenti e le sezioni con restrizioni vengono esclusi dalla proiezione prima che vengano prodotti HTML, indice di ricerca o esportazioni per agenti. Non inserire segreti nei contenuti pubblici o nelle prop client.

## Accesso MCP locale {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

L'SDK ufficiale MCP espone `search_corpus`, `get_document` e
`lumen_inspect_ast`. I percorsi delle risorse sono relativi al corpus, ad esempio
`lumen://corpus/docs/intro.md`. L'endpoint locale espone esclusivamente la
proiezione anonima: i documenti e le sezioni con restrizioni sono assenti dalla ricerca,
dalle risorse e dall'output AST. All'avvio rifiuta corpora mancanti o non validi.

Il processo che avvia l'esecuzione detiene questo confine di fiducia locale. I ruoli forniti dal chiamante non concedono l'accesso. Usa l'adattatore di Titan-Lumen per chiamate live autenticate tramite Netron. Entrambi gli adattatori condividono l'entry point isolato solo per Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); la root dell'AST e l'entry browser non importano l'SDK server. La diagnostica viene inviata su stderr e il trasporto chiude un input che supera il limite di buffer di 1 MiB ancor prima dell'arrivo di un carattere di nuova riga.

`createLumenMcpServer(corpus, identity)` costruisce un `McpServer` standalone
con un limite a livello di server `maxToolInputElements: 128`. Quando un'applicazione
possiede già un `McpServer` (con i propri tool, risorse e un `maxToolInputElements`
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
il proprio limite ricorsivo di 128 elementi per gli argomenti prima della validazione Zod rigorosa,
preservando al contempo l'esatto JSON Schema di `tools/list` (un valore `maxToolInputElements`
inferiore sull'host ha comunque la precedenza; i limiti di byte del trasporto vengono configurati
separatamente). `registerLumenMcp` riserva i nomi dei tool `search_corpus`,
`get_document` e `lumen_inspect_ast`, il template di risorsa `'corpus'` e il prefisso URI
`lumen://corpus/`. In caso di conflitto di nomi (inclusa la registrazione di un secondo corpus sullo stesso server), esegue il rollback di ogni voce aggiunta durante tale chiamata e lascia invariate le capability e i gestori precedenti del server. L'applicazione host rimane responsabile dell'autenticazione, della configurazione del trasporto, dello shutdown e della fornitura di una proiezione autorizzata del corpus per server.

## API programmatica di corpus e build {#programmatic-corpus-and-build-api}

I siti e gli strumenti che integrano direttamente Lumen possono invocare programmaticamente il grafo del corpus, i gate di verifica, il builder statico e il runner CLI:

| Entry point | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph` può tracciare enunciati matematici pubblicati (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) tra edizioni e locale e ricalcolare il supporto ogni volta che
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
pubblico con restrizioni, in modo che le sorgenti escluse non possano fornire supporto alla dimostrazione; usa
`resolveMathRef(anchor, docId)` quando più edizioni condividono la stessa ancora.

## Confini attuali {#current-boundaries}

La CLI dispone di generazione statica funzionante, verifiche sul corpus, esportazioni pubbliche, MCP locale, esportazione PDF e tipi di identificatori generati. I servizi più avanzati sono integrazioni separate: Titan-Lumen deve essere configurato all'interno di un'applicazione e un componente editor non crea da solo un servizio di persistenza.

I metadati di localizzazione, i controlli di obsolescenza delle traduzioni e l'indicizzazione Pagefind per singolo locale sono integrati (inclusi indici dei titoli per locale e una tabella verificata di segmentazione giapponese quando è presente la segmentazione giapponese ICU), mentre i flussi di authoring delle traduzioni, i controlli di cambio lingua nell'interfaccia e il versioning della documentazione rimangono integrazioni a livello di sito. Valida esplicitamente il recupero multilingue. Allo stesso modo, un blocco di codice non è un programma testato: `codeExamplesGate` verifica gli esempi di primo livello vuoti, mentre Twoslash analizza solo i blocchi esplicitamente contrassegnati. Consulta i [confini della verifica](./architecture.md#what-checks-prove).

## Vedi anche {#continue}

- [Architettura e verifica](./architecture.md)
- [Scelte di deployment e casi d'uso](./use-cases.md)
- [Confronto tecnico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Riferimento per l'authoring](./authoring.md)
- [La build di questo sito](./this-site.md)
- [Esportazioni pubbliche esatte dei pacchetti](../reference/api-index.mdx)
