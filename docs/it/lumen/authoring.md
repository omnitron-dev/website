---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Scrivere con Lumen {#authoring-with-lumen}

Mantieni il documento utile come HTML statico. Aggiungi un'island dove l'interazione aiuta il lettore a ispezionare un risultato.

## Route stabili e intestazioni {#stable-routes-and-headings}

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

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, con limiti rigorosi
`MAX_DOCUMENT_BYTES` = `10 MiB` e `MAX_FRONTMATTER_BYTES` = `64 KiB`)
convalida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` e `custom_edit_url` (con `.passthrough()`,
tramite cui chiavi aggiuntive come `locale` vengono passate al loader del corpus).

La proiezione degli accessi utilizza `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) e `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), applicando un comportamento fail-closed
con `FRONTMATTER_INVALID_ACCESS` sui valori non riconosciuti. Puoi anche limitare
una singola intestazione o un blocco tramite un attributo `access` / `data-access`:
la restrizione di un'intestazione rimuove l'intera sezione e le sottosezioni annidate prima
dell'esportazione in HTML, della ricerca o dell'esportazione in Markdown.

## Una sorgente, più lettori {#one-source-multiple-readers}

Lumen supporta sei tipi integrati di riquadri informativi (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) utilizzando la sintassi `:::<kind>{title="..."}`:

:::note{title="Mantieni il contratto visibile"}
Documenta la proprietà dello stato, i prerequisiti, il comportamento in caso di errore e la pulizia accanto all'esempio. La ricerca e le esportazioni per gli agenti vedono lo stesso albero pubblico del documento.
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

Apri **Diagram source** sotto il disegno per vederne l'input Mermaid. È lo stesso input renderizzato dal browser.

I diagrammi Mermaid utilizzano il vero motore del browser, inclusi i suoi layout ELK. L'HTML
statico conserva il sorgente leggibile del diagramma. Il client registra `MermaidDiagram` e
carica il motore quando l'island diventa visibile; i diagrammi non validi mostrano un errore
e conservano il proprio sorgente. L'helper condiviso è disponibile in
`@omnitron-dev/lumen-ast/diagrams`. Richiede un DOM del browser per il rendering SVG;
le esportazioni PDF e Markdown attualmente conservano il sorgente del diagramma. Racchiudi tra virgolette le etichette che contengono punteggiatura, ad esempio `A["Infrastructure (Docker / bare-metal)"]`. I codici di escape Mermaid utilizzano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi stretti, scorri il diagramma orizzontalmente o espandi il suo sorgente.

## Alberi di file {#file-trees}

Usa il blocco file tree integrato per rappresentare la struttura delle directory. Mantieni i nomi dei file come codice inline
e le descrizioni in normale Markdown. A partire da Lumen 0.4.8, le cartelle con
elementi figli utilizzano controlli di espansione nativi accessibili da tastiera e vengono mostrate inizialmente espanse.

:::filetree{title="my-service/"}
- `src/` — sorgente dell'applicazione
  - `main.ts` — punto di ingresso
  - `modules/`
    - `users.module.ts` — modulo funzionale
- `package.json` — dipendenze e comandi
:::

Copia questo codice Markdown per riprodurre l'albero:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Il blocco viene renderizzato come HTML statico. Elenchi annidati, nomi di file e annotazioni rimangono
leggibili nella ricerca e nelle esportazioni Markdown e PDF; i file non sono finti link.
Questa è una direttiva di build di Lumen. Prism ResearchEditor la conserva come sorgente
opaco; il lettore standalone ResearchDocument segnala una direttiva sconosciuta
anziché renderizzare un albero di file.

## Island React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry point client del sito registra il relativo componente React tramite `LumenShell`; il runtime condiviso del portal lo attiva in corrispondenza del trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[esploratore API](../reference/api-index.mdx) di questo sito è un'island funzionante supportata da un inventario generato degli export pubblici. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible`, `interaction` e
i trigger di eventi DOM personalizzati (`on<event>`, ad es. `onopen-inspector`, supportati da
`setupEventTrigger`).
Le prop attraversano un confine JSON rigoroso condiviso tra SSR e browser tramite
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, massimo
`64` livelli di annidamento). Valori non supportati, cicli e prop oltre la dimensione massima
falliscono in modo esplicito; non vengono convertiti silenziosamente in altri valori. Le espressioni arbitrarie nei documenti non sono codice dell'applicazione. Importa e registra i componenti dell'applicazione nell'entry point client attendibile.

## Sorgente del componente {#component-source}

Usa `ComponentExample` from `@omnitron-dev/lumen-ui/blocks` per mantenere un'anteprima React attendibile accanto al modulo esatto che la implementa:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Requisiti di versione"}
`ComponentExample`, il relativo controllo nativo di apertura di Source e il pulsante Reset sono disponibili a partire da Lumen 0.4.8. L'isolamento degli errori dell'anteprima, l'evidenziazione progressiva della sintassi e l'entry point `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o versioni successive.
:::

Source utilizza un elemento disclosure nativo e rimane leggibile prima dell'hydration. Reset rimonta l'anteprima mantenendo aperto il sorgente; un eventuale errore di rendering lato client rimane confinato nell'anteprima in modo che Source e Reset restino disponibili. Il controllo di copia preserva il testo originale, i commenti e gli a capo. Il [catalogo di Prism](../frontend/prism/components.md) utilizza questa stessa struttura.

`CodeBlock` aggiunge i colori della sintassi per tema chiaro e scuro quando il relativo sorgente diventa visibile. Utilizza l'entry point sicuro per il browser `@omnitron-dev/lumen-ast/highlight`, che esporta `highlightCode(code, language?, { signal? })` e i tipi letterali dei token e carica su richiesta la grammatica del linguaggio specificato. Passando un `AbortSignal`, il download della grammatica viene condiviso tra i chiamanti, saltando al contempo la tokenizzazione quando la navigazione o una modifica delle prop sostituisce il blocco (`CodeBlock` passa automaticamente un segnale legato al ciclo dell'effetto). Il compilatore TypeScript e Twoslash restano al di fuori del bundle client. I linguaggi sconosciuti rimangono testo semplice; un download della grammatica non riuscito mostra uno stato accanto al sorgente completo.

Dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione utilizza un budget di input deterministico: fino a 2.500 righe (le prime 400 per i blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si interrompe prima della prima riga che supera il budget e mantiene quella riga e tutto il sorgente successivo come un singolo nodo di testo semplice, preservando esattamente le unità di codice UTF-16 e i terminatori di riga `\n`/`\r\n`/`\r`. La copia conserva sempre l'intero sorgente originale e i relativi terminatori di riga. Il controller dei controlli di copia di `LumenShell` (`DocumentCode`) traccia in modo incrementale la proprietà degli host in una `WeakMap` (le rimozioni DOM non correlate non rieseguono la scansione dei blocchi di codice), nasconde i controlli di copia all'interno delle regioni `contenteditable="true"` ripristinandoli al termine della modalità di modifica e aggiorna in modo pulito i target di copia quando un `<pre>` viene sostituito o spostato dentro `.lumen-doc`.

I blocchi di codice supportano inoltre i commenti magici di riga (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (diff aggiunta),
`[!code --]` (diff rimossa) e `[!code focus]` all'interno di commenti `//`, `#`
o `/* */`.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco `typescript twoslash` richiede l'analisi al vero language service di TypeScript. Il caret punta al simbolo sulla riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione qui sopra viene generata durante la build di questo sito. Non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard incluse nel compilatore in un file virtuale isolato; non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

Le formule matematiche inline come $E = mc^2$ e le equazioni in blocco utilizzano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry point client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i relativi font insieme agli altri asset locali. Non è necessario alcun CDN per i font.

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

Il comando scrive un PDF per ciascun documento pubblico selezionato utilizzando il compilatore offline Typst (`compileTypst(ast, options)` da `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configurano `paperSize` (predefinito `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizzati (fino a `16` file / `32 MiB`), `timeoutMs` (predefinito `30_000`, massimo `120_000`) e `signal`. I font offline inclusi sono `NewCM10-*`, `NewCMMath-Regular.otf` e `DejaVuSansMono.ttf`; limiti rigorosi fissano il sorgente Typst a massimo `2 MiB`, il PDF generato a `64 MiB`, le singole equazioni a `32 KiB` e la concorrenza a `4` worker. La directory di output è obbligatoria; una selezione pubblica vuota o una voce sconosciuta in `pdf.paperSections` fallisce prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF all'interno di tale directory; i percorsi assoluti e il path traversal vengono rifiutati. I comandi matematici non supportati falliscono in modo esplicito. Le `katexMacros` HTML non definiscono macro PDF; i blocchi diagramma conservano il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare le union TypeScript degli ID dei documenti pubblici, delle route e degli ID degli oggetti matematici. Un corpus intenzionalmente vuoto produce union `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono integralmente la generazione precedente tramite il publisher verificato di Lumen. Una compilazione non riuscita preserva l'output precedente. Usa una directory dedicata per ciascuna esportazione, separata dall'output del sito statico e dai suoi antenati o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, compreso il caso di un sito che contiene solo contenuti in `pagesDir`; anche una directory delle pagine configurata esplicitamente deve esistere. Una directory mancante è un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo snippet JavaScript viene eseguito all'interno di un browser worker dedicato con un runtime QuickJS privo di capability. Non ha accesso a rete, DOM, filesystem o credenziali dell'host. La modifica dello snippet influisce solo su questo esempio locale; non effettua chiamate ad alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor qui sopra parte con il valore letterale `code` proveniente da questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per ottenere `[2, 4, 6]`. Cambia il moltiplicatore ed eseguila di nuovo. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida viene mostrato nell'area dei risultati; un'esecuzione successiva avvia un nuovo contesto di esecuzione.

Le applicazioni che integrano un proprio playground interattivo possono usare `NetronPlayground`
e `executeSandboxedCode` da `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lettura di contenuti ampi {#reading-wide-content}

Codice, tabelle, diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo.
Le barre di scorrimento interne rimangono sottili e appaiono al passaggio del puntatore o con il focus da tastiera senza
modificare il layout. Le modalità touch e ad alto contrasto mantengono la visibilità nativa.
Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, quindi i tasti freccia per scorrere; gli alberi di
file usano i rispettivi controlli di apertura esistenti. L'HTML statico rimane utilizzabile
anche senza JavaScript lato client.

In una tabella Markdown, la riga di trattini delimita le intestazioni delle colonne. Aggiungi i due punti alla fine per allineare a destra una colonna numerica, oppure a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer di Lumen che preserva queste scelte in HTML e PDF. La sua versione speculare in Markdown mantiene l'allineamento originale. Puoi esaminare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verifica del risultato {#verify-the-result}

Esegui `lumen check` durante la stesura, poi compila e verifica l'output effettivo. Il fatto che un parser accetti un widget non dimostra che il relativo componente registrato sia stato caricato; provalo nell'anteprima di produzione. Controlla il focus da tastiera, i viewport stretti ed entrambi i temi cromatici.

## Entry point programmatici per AST e UI {#programmatic-ast-and-ui}

Strumenti di build personalizzati, editor e island interattive possono utilizzare direttamente il compilatore AST
sottostante e le primitive UI senza invocare la CLI da shell:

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

`projectTextRange(input, leaf, rendered, space, range)` mappa intervalli UTF-16
semi-aperti con indice zero (`LumenTextRange`) in entrambe le direzioni (`'text'` →
`'source'` o `'source'` → `'text'`), ammettendo soltanto la normalizzazione dei fine riga CRLF/CR → LF
e restituendo `{ kind: 'unavailable', reason }` ogni volta che mancano le posizioni,
il testo è stato trasformato, i limiti non sono validi oppure un estremo divide una
coppia CRLF o surrogata.

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, e le type guard dell'AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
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
- [La build di questo sito](./this-site.md)
