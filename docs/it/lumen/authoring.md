---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere contenuti con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Scrivere contenuti con Lumen {#authoring-with-lumen}

Mantieni il documento fruibile come HTML statico. Aggiungi un'isola dove l'interazione aiuta il lettore a ispezionare un risultato.

## Route e intestazioni stabili {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Uno slash iniziale rende `slug` una route assoluta del sito. Uno slug relativo viene risolto a partire dalla directory del documento. Un file `index.md` usa la sua route padre. `id` identifica il documento nel corpus e nella barra laterale; è separato dalla route pubblica.

Usa ID espliciti per le intestazioni quando altre pagine o lettori esterni dipendono da un collegamento. Le intestazioni automatiche ripetute ricevono suffissi numerici univoci. Gli ID espliciti duplicati costituiscono un errore.

### Schema del frontmatter e proiezione degli accessi {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, con limiti rigidi
`MAX_DOCUMENT_BYTES` = `10 MiB` e `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` e `custom_edit_url` (con `.passthrough()`,
attraverso cui chiavi aggiuntive come `locale` passano al loader del corpus).

La proiezione degli accessi utilizza `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) e `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), fallendo in modo chiuso (fail-closed)
con `FRONTMATTER_INVALID_ACCESS` su valori non riconosciuti. Puoi anche limitare
una singola intestazione o un singolo blocco con un attributo `access` / `data-access`:
limitare un'intestazione rimuove l'intera sezione e le sottosezioni nidificate prima
dell'esportazione in HTML, ricerca o Markdown.

## Una sola sorgente, più lettori {#one-source-multiple-readers}

Lumen supporta sei tipi integrati di admonition (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) tramite la sintassi `:::<kind>{title="..."}`:

:::note{title="Mantieni il contratto visibile"}
Indica titolarità dello stato, prerequisiti, comportamento in caso di errore e pulizia accanto all'esempio. La ricerca e le esportazioni per gli agenti vedono lo stesso albero pubblico del documento.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Apri **Diagram source** sotto il grafico per vederne l'input Mermaid. È lo stesso input renderizzato dal browser.

I diagrammi Mermaid usano il vero motore del browser, inclusi i suoi layout ELK. L'HTML
statico conserva il sorgente leggibile del diagramma. Il client registra `MermaidDiagram` e
carica il motore quando l'isola diventa visibile; i diagrammi non validi mostrano un errore
e conservano il proprio sorgente. L'helper condiviso è disponibile da
`@omnitron-dev/lumen-ast/diagrams`. Richiede un DOM del browser per il rendering SVG;
le esportazioni PDF e Markdown attualmente conservano il sorgente del diagramma. Racchiudi tra virgolette le etichette con punteggiatura, ad esempio `A["Infrastructure (Docker / bare-metal)"]`. I codici di escape Mermaid usano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi stretti, scorri il diagramma orizzontalmente oppure espandi il suo sorgente.

## Alberi di file {#file-trees}

Usa il blocco file tree integrato per le strutture di directory. Mantieni i nomi dei file in codice
inline e le descrizioni in Markdown ordinario. A partire da Lumen 0.4.8, le cartelle con
elementi figli usano controlli di apertura nativi accessibili da tastiera e partono espanse.

:::filetree{title="my-service/"}
- `src/` — sorgente dell'applicazione
  - `main.ts` — punto di ingresso
  - `modules/`
    - `users.module.ts` — modulo di funzionalità
- `package.json` — dipendenze e comandi
:::

Copia questo Markdown per riprodurre l'albero:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Il blocco viene renderizzato come HTML statico. Elenchi nidificati, nomi di file e annotazioni restano
leggibili nella ricerca e nelle esportazioni Markdown e PDF; i file non sono finti link.
Questa è una direttiva di build di Lumen. ResearchEditor di Prism la preserva come sorgente
opaco; il lettore standalone ResearchDocument segnala una direttiva sconosciuta
invece di renderizzare un albero di file.

## Isole React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry client del sito registra il suo componente React con `LumenShell`; il runtime condiviso dei portali lo attiva al trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[esploratore API](../reference/api-index.mdx) di questo sito è un'isola funzionante basata su un inventario pubblico generato delle esportazioni. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible`, `interaction` e
trigger su eventi DOM personalizzati (`on<event>`, ad es. `onopen-inspector`, supportati da
`setupEventTrigger`).
Le prop attraversano un confine JSON rigoroso condiviso tra SSR e browser tramite
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, massimo
`64` livelli di annidamento). Valori non supportati, cicli e prop di dimensioni eccessive
falliscono in modo esplicito; non vengono convertiti silenziosamente in valori diversi. Le espressioni arbitrarie nel documento non sono codice applicativo. Importa e registra i componenti applicativi nell'entry client attendibile.

## Sorgente del componente {#component-source}

Usa `ComponentExample` da `@omnitron-dev/lumen-ui/blocks` per mantenere un'anteprima React attendibile accanto al modulo esatto che la implementa:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Requisiti di versione"}
`ComponentExample`, il suo controllo nativo di visualizzazione Source e il controllo Reset sono disponibili da Lumen 0.4.8. L'isolamento degli errori dell'anteprima, l'evidenziazione progressiva della sintassi e l'entry `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o successivo.
:::

La sezione Source usa un controllo disclosure nativo e rimane leggibile prima dell'idratazione. Reset rimonta l'anteprima mantenendo aperto il sorgente; un errore di rendering lato client rimane confinato nell'anteprima in modo che Source e Reset restino disponibili. Il controllo di copia preserva testo originale, commenti e interruzioni di riga. Il [catalogo Prism](../frontend/prism/components.md) usa questa stessa cornice.

`CodeBlock` aggiunge colori di sintassi per tema chiaro e scuro quando il sorgente diventa visibile. Usa l'entry browser-safe `@omnitron-dev/lumen-ast/highlight`, che esporta `highlightCode(code, language?, { signal? })` e i tipi di token letterali, e carica su richiesta la grammatica del linguaggio richiesto. Passare un `AbortSignal` condivide il download della grammatica tra i chiamanti ed evita la tokenizzazione quando la navigazione o il cambio di prop rendono obsoleto il blocco (`CodeBlock` passa automaticamente un signal legato all'effetto). Il compilatore TypeScript e Twoslash restano fuori dal bundle client. I linguaggi sconosciuti restano testo semplice; un download fallito della grammatica mostra uno stato accanto al sorgente completo.

Dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione utilizza un budget di input deterministico: fino a 2.500 righe (le prime 400 per i blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si ferma prima della prima riga che supera il budget e mantiene quella riga e tutto il sorgente successivo come un unico nodo di testo semplice, preservando le unità di codice UTF-16 esatte e i fine riga `\n`/`\r\n`/`\r`. La copia conserva sempre l'intero sorgente originale e i fine riga. Il controller dei controlli di copia di `LumenShell` (`DocumentCode`) traccia in modo incrementale la proprietà dell'host in una `WeakMap` (rimozioni DOM non correlate non riesaminano i blocchi di codice), nasconde i controlli di copia all'interno delle aree `contenteditable="true"` e li ripristina al termine della modalità modificabile, e aggiorna in modo pulito i target di copia quando un `<pre>` viene sostituito o spostato in `.lumen-doc`.

I blocchi di codice supportano anche commenti di riga speciali (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (riga aggiunta nel diff),
`[!code --]` (riga rimossa nel diff) e `[!code focus]` all'interno di commenti `//`, `#` o `/* */`.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco `typescript twoslash` richiede l'analisi direttamente al language service di TypeScript. Il cursore `^` punta al simbolo nella riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione sopra viene generata durante la build di questo sito. Non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard incluse nel compilatore in un file virtuale isolato; non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

La matematica inline come $E = mc^2$ e le equazioni in blocco usano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i relativi font insieme agli altri asset locali. Non è richiesta alcuna CDN per i font.

### Ambienti matematici formali e riferimenti incrociati intelligenti {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` supporta dieci tipi di ambienti matematici formali
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) con
gli attributi `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` e `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` e `QED_SYMBOL` gestiscono la numerazione automatica e il collegamento
delle dimostrazioni tra i documenti.

I **riferimenti incrociati intelligenti** inline (`@<domain>:<target>`, come
`@thm:spectral-decomp` o `@api:CorpusGraph#resolveAnchor`) vengono analizzati da
`parseSmartRef` e `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) e risolti
rispetto al grafo del corpus.

Per un paper, imposta `pdf.paperSections` sugli ID dei documenti o sui percorsi sorgente desiderati, quindi esegui:

```bash
lumen pdf --outDir papers
```

Il comando genera un PDF per ogni documento pubblico selezionato utilizzando il compilatore offline Typst (`compileTypst(ast, options)` da `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configurano `paperSize` (predefinito `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizzati (fino a `16` file / `32 MiB`), `timeoutMs` (predefinito `30_000`, massimo `120_000`) e `signal`. I font offline integrati sono `NewCM10-*`, `NewCMMath-Regular.otf` e `DejaVuSansMono.ttf`; limiti rigidi limitano il sorgente Typst a `2 MiB`, il PDF generato a `64 MiB`, le singole equazioni a `32 KiB` e la concorrenza a `4` worker. La directory di output è obbligatoria; una selezione pubblica vuota o una voce `pdf.paperSections` sconosciuta fallisce prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF all'interno di tale directory; percorsi assoluti e traversal vengono rifiutati. I comandi matematici non supportati falliscono esplicitamente. Le `katexMacros` HTML non definiscono macro PDF; i blocchi diagramma conservano il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare unioni TypeScript di ID di documenti pubblici, route e ID di oggetti matematici. Un corpus intenzionalmente vuoto produce unioni `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono l'intera generazione precedente tramite il publisher verificato di Lumen. Una compilazione fallita preserva l'output precedente. Usa una directory dedicata per ciascuna esportazione, separata dall'output del sito statico e dai suoi antenati o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, compreso il caso di un sito che contiene contenuti solo in `pagesDir`; anche una directory delle pagine esplicitamente configurata deve esistere. Una directory mancante è un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo snippet JavaScript viene eseguito all'interno di un browser worker dedicato con un runtime
QuickJS privo di capability. Non dispone di rete, DOM, filesystem o credenziali dell'host. La modifica
dello snippet interessa solo questo esempio locale; non chiama alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor sopra parte con il valore letterale `code` di questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per produrre `[2, 4, 6]`. Modifica il moltiplicatore ed eseguila nuovamente. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida appare nell'area dei risultati; un'esecuzione successiva avvia una nuova esecuzione pulita.

Le applicazioni che incorporano il proprio playground interattivo possono usare `NetronPlayground`
e `executeSandboxedCode` da `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lettura di contenuti ampi {#reading-wide-content}

Il codice, le tabelle, i diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo.
Le barre di scorrimento interne rimangono sottili e appaiono al passaggio del mouse o con il focus da tastiera senza
modificare il layout. Le modalità touch e ad alto contrasto conservano la visibilità nativa.
Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, quindi i tasti freccia per scorrere; gli alberi dei file
utilizzano i rispettivi controlli di apertura e chiusura. L'HTML statico rimane utilizzabile
senza JavaScript lato client.

In una tabella Markdown, la riga di trattini delimita le intestazioni delle colonne. Aggiungi due punti finali per allineare a destra una colonna numerica, oppure due punti a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer di Lumen che preserva queste scelte in HTML e PDF. Il suo mirror Markdown mantiene l'allineamento originale. Puoi ispezionare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verifica del risultato {#verify-the-result}

Esegui `lumen check` durante la stesura, quindi genera e ispeziona l'output effettivo. Il fatto che un parser accetti un widget non dimostra che il componente registrato sia stato caricato; provalo nell'anteprima di produzione. Verifica il focus da tastiera, i viewport stretti ed entrambi i temi colore.

## Entry point programmatici per AST e UI {#programmatic-ast-and-ui}

Strumenti di build personalizzati, editor e island interattive possono utilizzare direttamente il compilatore
AST sottostante e le primitive UI senza invocare la CLI da shell:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` mappa intervalli UTF-16 semiaperti a base zero
(`LumenTextRange`) in entrambe le direzioni (`'text'` →
`'source'` o `'source'` → `'text'`), ammettendo solo la normalizzazione dei fine riga CRLF/CR → LF
e restituendo `{ kind: 'unavailable', reason }` ogni volta che le posizioni
mancano, il testo è stato trasformato, i limiti non sono validi oppure un confine spezza una
coppia CRLF o surrogata.

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` e type guard AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Vedi anche {#see-also}

- [Architettura e confini di verifica](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Casi d'uso](./use-cases.md)
- [La build di questo sito](./this-site.md)
