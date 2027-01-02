---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# Scrivere con Lumen {#authoring-with-lumen}

Mantieni il documento utile come HTML statico. Aggiungi un'isola dove l'interazione aiuta il lettore a ispezionare un risultato.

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

Uno slash iniziale rende `slug` una route assoluta del sito. Uno slug relativo viene risolto a partire dalla directory del documento. Un file `index.md` utilizza la propria route padre. `id` identifica il documento nel corpus e nella barra laterale; è separato dalla route pubblica.

Usa ID espliciti per le intestazioni quando altre pagine o lettori esterni dipendono da un link. Le intestazioni automatiche ripetute ricevono suffissi numerici univoci. Gli ID espliciti duplicati generano un errore.

### Schema del frontmatter e proiezione degli accessi {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, con limiti rigidi
`MAX_DOCUMENT_BYTES` = `10 MiB` e `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `titleTemplate` (`false` per escludere una pagina dal
`titleTemplate` del sito), `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` e `custom_edit_url` (con `.passthrough()`,
tramite cui chiavi aggiuntive come `locale` passano al caricatore del corpus).
`toHtmlSsr` e `toHtmlTree` emettono `data-status` / `properties.dataStatus` su
`<article class="lumen-doc">` **solo** quando nel frontmatter è dichiarato uno
`status` non vuoto (omettendo altrimenti l'attributo; dichiara `status: draft` e
usa il selettore `article[data-status="draft"]` per applicare uno stile alle
bozze). Quando una pagina omette `title` nel frontmatter, Lumen ricava il
titolo pubblico dalla prima intestazione **visibile** dopo la proiezione degli
accessi (ripiegando sull'ID del documento in modo che le intestazioni riservate
non trapelino mai).

La proiezione degli accessi utilizza `defaultDocRoleHierarchy` (`anonymous` `0` <
`staff` `10` < `security_officer` `20` < `admin` `30`) e `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), fallendo in modo
sicuro (fail-closed) con `FRONTMATTER_INVALID_ACCESS` in caso di valori non
riconosciuti. Puoi anche limitare una singola intestazione o un blocco con un
attributo `access` / `data-access`: limitare un'intestazione rimuove l'intera
sezione e le relative sottosezioni annidate prima dell'esportazione in HTML,
ricerca o Markdown.

## Una sorgente, più lettori {#one-source-multiple-readers}

Lumen supporta sei tipi di riquadri informativi integrati (`ADMONITION_KINDS`:
`note`, `tip`, `warning`, `danger`, `info`, `caution`) usando la sintassi
`:::<kind>{title="..."}`:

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

Apri **Diagram source** sotto il disegno per visualizzarne il sorgente Mermaid. È lo stesso input renderizzato dal browser.

I diagrammi Mermaid utilizzano il vero motore del browser, inclusi i relativi
layout ELK. L'HTML statico conserva il sorgente leggibile del diagramma. Il
client registra `MermaidDiagram` e carica il motore quando l'isola diventa
visibile; i diagrammi non validi mostrano un errore e mantengono il proprio
sorgente. L'helper condiviso è disponibile in
`@omnitron-dev/lumen-ast/diagrams`. Richiede un DOM del browser per il rendering
SVG; attualmente le esportazioni PDF e Markdown conservano il sorgente del
diagramma. Racchiudi tra virgolette le etichette che contengono punteggiatura,
ad esempio `A["Infrastructure (Docker / bare-metal)"]`. Le sequenze di escape
Mermaid usano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi
stretti, scorri il diagramma orizzontalmente o espandine il sorgente.

## Alberi di file {#file-trees}

Usa il blocco ad albero dei file integrato per le strutture di directory.
Mantieni i nomi dei file in codice inline e le descrizioni in normale Markdown.
A partire da Lumen 0.4.8, le cartelle con elementi figli usano controlli nativi
di apertura accessibili da tastiera e partono espanse.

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

Il blocco viene renderizzato come HTML statico. Gli elenchi annidati, i nomi dei
file e le annotazioni restano leggibili nella ricerca e nelle esportazioni
Markdown e PDF; i file non sono finti link. Questa è una direttiva di build di
Lumen. Prism ResearchEditor la preserva come sorgente opaco; il lettore autonomo
ResearchDocument segnala una direttiva sconosciuta anziché renderizzare un
albero di file.

## Isole React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry client del sito registra il proprio componente React con `LumenShell`; il runtime condiviso del portale lo attiva al trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[esploratore delle API](../reference/api-index.mdx) di questo sito è un'isola funzionante supportata da un inventario generato delle esportazioni pubbliche. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible`, `interaction`
e trigger basati su eventi DOM personalizzati (`on<event>`, ad es.
`onopen-inspector`, gestiti da `setupEventTrigger`).
Le prop attraversano un confine JSON rigoroso condiviso da SSR e browser tramite
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`,
massimo `64` livelli di annidamento). Valori non supportati, cicli e prop di
dimensioni eccessive falliscono esplicitamente; non vengono convertiti
silenziosamente in valori diversi. Le espressioni arbitrarie del documento non
sono codice applicativo. Importa e registra i componenti applicativi nell'entry
client attendibile.

## Sorgente dei componenti {#component-source}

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
`ComponentExample`, il suo controllo nativo di apertura Source e il pulsante Reset sono disponibili a partire da Lumen 0.4.8. L'isolamento degli errori dell'anteprima, l'evidenziazione progressiva della sintassi e l'entry `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o versioni successive.
:::

Source utilizza un controllo di apertura nativo e rimane leggibile prima dell'idratazione. Reset rimonta l'anteprima mantenendo aperta la sezione Source; un errore di rendering lato client resta confinato nell'anteprima in modo che Source e Reset rimangano disponibili. Il controllo di copia preserva il testo originale, i commenti e i ritorni a capo. Il [catalogo Prism](../frontend/prism/components.md) utilizza questa stessa struttura.

`CodeBlock` aggiunge i colori della sintassi per tema chiaro e scuro quando il suo sorgente diventa visibile. Utilizza l'entry sicura per il browser `@omnitron-dev/lumen-ast/highlight`, che esporta `highlightCode(code, language?, { signal? })` e i tipi letterali dei token e carica on demand la grammatica del linguaggio richiesto. Passare un `AbortSignal` condivide il download della grammatica tra i chiamanti, saltando al contempo la tokenizzazione quando una navigazione o una modifica delle prop sostituisce il blocco (`CodeBlock` passa automaticamente un segnale con ambito legato all'effetto). Il compilatore TypeScript e Twoslash restano al di fuori del bundle client. I linguaggi sconosciuti rimangono testo semplice; un download non riuscito della grammatica mostra uno stato accanto al sorgente completo.

Dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione utilizza un budget di input deterministico: fino a 2.500 righe (le prime 400 per i blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si ferma prima della prima riga che supera il budget e mantiene quella riga e tutto il sorgente successivo come un unico nodo di testo semplice, preservando le esatte unità di codice UTF-16 e i caratteri di fine riga `\n`/`\r\n`/`\r`. La copia conserva sempre il sorgente originale completo e i relativi caratteri di fine riga. Il controller per il controllo di copia di `LumenShell` (`DocumentCode`) traccia in modo incrementale la proprietà dell'host in una `WeakMap` (le rimozioni DOM non correlate non rieseguono la scansione dei blocchi di codice), nasconde i controlli di copia all'interno delle aree `contenteditable="true"` e li ripristina al termine della modalità di modifica, e aggiorna in modo pulito i target di copia quando un `<pre>` viene sostituito o spostato dentro `.lumen-doc`.

I blocchi di codice supportano anche commenti di riga speciali (`parseCodeDirectives`
in `@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (diff aggiunto),
`[!code --]` (diff rimosso) e `[!code focus]` nei commenti `//`, `#` o `/* */`.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco `typescript twoslash` richiede l'analisi direttamente al language service di TypeScript. Il caret punta al simbolo sulla riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione sopra è generata durante la build di questo sito. Non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard incluse nel compilatore all'interno di un file virtuale autonomo; non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

La matematica inline come $E = mc^2$ e le equazioni in blocco utilizzano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i relativi font insieme agli altri asset locali. Non è necessario alcun CDN per i font.

### Ambienti matematici formali e riferimenti incrociati intelligenti {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` supporta dieci tipi di ambienti matematici formali
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) con gli
attributi `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` e `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` e `QED_SYMBOL` gestiscono la numerazione automatica e il
collegamento delle dimostrazioni tra i documenti.

I **riferimenti incrociati intelligenti** inline (`@<domain>:<target>`, come
`@thm:spectral-decomp` o `@api:CorpusGraph#resolveAnchor`) vengono analizzati da
`parseSmartRef` e `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) e risolti
rispetto al grafo del corpus.

Per un articolo, imposta `pdf.paperSections` sugli ID dei documenti o sui percorsi sorgente desiderati, quindi esegui:

```bash
lumen pdf --outDir papers
```

Il comando genera un PDF per ogni documento pubblico selezionato utilizzando il compilatore offline Typst (`compileTypst(ast, options)` da `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configurano `paperSize` (predefinito `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizzati (fino a `16` file / `32 MiB`), `timeoutMs` (predefinito `30_000`, massimo `120_000`) e `signal`. I font offline inclusi sono `NewCM10-*`, `NewCMMath-Regular.otf` e `DejaVuSansMono.ttf`; i limiti rigidi fissano il sorgente Typst a `2 MiB`, il PDF generato a `64 MiB`, le singole equazioni a `32 KiB` e la concorrenza a `4` worker. La directory di output è obbligatoria; una selezione pubblica vuota o una voce sconosciuta in `pdf.paperSections` genera un errore prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF all'interno di quella directory; i percorsi assoluti e il path traversal vengono rifiutati. I comandi matematici non supportati generano un errore esplicito. Le `katexMacros` HTML non definiscono macro PDF; i blocchi dei diagrammi conservano il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare le union TypeScript degli ID dei documenti pubblici, delle route e degli ID degli oggetti matematici. Un corpus intenzionalmente vuoto produce union `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono l'intera generazione precedente tramite il publisher verificato di Lumen. Una compilazione non riuscita preserva l'output precedente. Usa una directory dedicata per ciascuna esportazione, separata dall'output del sito statico e dai suoi antenati o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, incluso un sito che abbia contenuti soltanto in `pagesDir`; anche una directory pages configurata esplicitamente deve esistere. Una directory mancante è un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo snippet JavaScript viene eseguito all'interno di un worker dedicato del browser con un runtime QuickJS privo di capability. Non ha accesso alla rete, al DOM, al filesystem o alle credenziali dell'host. La modifica dello snippet influisce solo su questo esempio locale e non chiama alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor qui sopra parte dal valore letterale `code` di questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per ottenere `[2, 4, 6]`. Cambia il moltiplicatore ed eseguila di nuovo. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida viene mostrato nell'area dei risultati; un'esecuzione successiva avvia un nuovo contesto di esecuzione.

Le applicazioni che incorporano un proprio playground interattivo possono usare `NetronPlayground` ed `executeSandboxedCode` da `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`, `execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Leggere contenuti ampi {#reading-wide-content}

Codice, tabelle, diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo. Le barre di scorrimento interne rimangono sottili e si mostrano al passaggio del mouse o con il focus da tastiera senza alterare il layout. Le modalità touch e ad alto contrasto mantengono la visibilità nativa. Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, quindi i tasti freccia per scorrere; gli alberi dei file usano i rispettivi controlli di apertura/chiusura esistenti. L'HTML statico rimane utilizzabile senza JavaScript lato client.

In una tabella Markdown, la riga di trattini identifica le intestazioni di colonna. Aggiungi due punti finali per allineare a destra una colonna numerica, oppure i due punti a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer di Lumen che preserva queste scelte in HTML e PDF. Il relativo mirror Markdown mantiene l'allineamento originale. Puoi ispezionare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verificare il risultato {#verify-the-result}

Esegui `lumen check` durante la scrittura, poi genera la build e ispeziona l'output effettivo. Il fatto che un parser accetti un widget non dimostra che il componente registrato sia stato caricato; verificalo nell'anteprima di produzione. Controlla il focus da tastiera, i viewport stretti ed entrambi i temi di colore.

## Entry point programmatici AST e UI {#programmatic-ast-and-ui}

Strumenti di build personalizzati, editor e island interattive possono utilizzare direttamente il compilatore AST e le primitive UI sottostanti senza dover invocare la CLI:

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

`projectTextRange(input, leaf, rendered, space, range)` mappa intervalli UTF-16 semiaperti a base zero (`LumenTextRange`) in entrambe le direzioni (`'text'` → `'source'` o `'source'` → `'text'`), ammettendo soltanto la normalizzazione dei fine riga CRLF/CR → LF e restituendo `{ kind: 'unavailable', reason }` ogni volta che mancano le posizioni, il testo è stato trasformato, i limiti non sono validi o un confine divide una coppia CRLF/surrogata.

| Entry point | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter` e type guard AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (mantiene la selezione da tastiera e `aria-activedescendant` vincolati alle righe visibili durante lo scorrimento), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Vedi anche {#see-also}

- [Architettura e confini di verifica](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Casi d'uso](./use-cases.md)
- [Build di questo sito](./this-site.md)
