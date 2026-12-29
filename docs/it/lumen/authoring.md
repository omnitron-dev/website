---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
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

Uno slash iniziale rende `slug` una route assoluta del sito. Uno slug relativo viene risolto a partire dalla directory del documento. Un file `index.md` utilizza la propria route padre. `id` identifica il documento nel corpus e nella barra laterale ed è separato dalla route pubblica.

Usa ID espliciti per le intestazioni quando altre pagine o lettori esterni dipendono da un link. Le intestazioni automatiche ripetute ricevono suffissi numerici univoci. Gli ID espliciti duplicati costituiscono un errore.

### Schema del frontmatter e proiezione degli accessi {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, con limiti massimi rigidi
`MAX_DOCUMENT_BYTES` = `10 MiB` e `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` e `locale`.

La proiezione degli accessi utilizza `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) e `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), applicando il fail-closed
con `FRONTMATTER_INVALID_ACCESS` sui valori non riconosciuti. Puoi anche limitare
una singola intestazione o un singolo blocco con un attributo `access` / `data-access`:
limitare un'intestazione rimuove l'intera sezione e le sottosezioni annidate prima
dell'esportazione in HTML, nella ricerca o in Markdown.

## Un'unica sorgente, più lettori {#one-source-multiple-readers}

Lumen supporta sei tipi di riquadri informativi integrati (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) tramite la sintassi `:::<kind>{title="..."}`:

:::note{title="Mantieni il contratto visibile"}
Indica la proprietà dello stato, i prerequisiti, il comportamento in caso di errore e la pulizia accanto all'esempio. La ricerca e le esportazioni per gli agenti vedono lo stesso albero pubblico del documento.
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

Apri **Sorgente del diagramma** sotto il disegno per visualizzarne l'input Mermaid. È lo stesso input renderizzato dal browser.

I diagrammi Mermaid utilizzano il vero motore del browser, inclusi i relativi layout ELK. L'HTML
statico conserva il sorgente leggibile del diagramma. Il client registra `MermaidDiagram` e
carica il motore quando l'isola diventa visibile; i diagrammi non validi mostrano un errore
e mantengono il proprio sorgente. L'helper condiviso è disponibile in
`@omnitron-dev/lumen-ast/diagrams`. Richiede un DOM del browser per il rendering SVG;
le esportazioni PDF e Markdown attualmente conservano il sorgente del diagramma. Racchiudi le etichette con punteggiatura tra virgolette, ad esempio `A["Infrastructure (Docker / bare-metal)"]`. I codici di escape di Mermaid usano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi stretti, scorri il diagramma orizzontalmente oppure espandi il suo sorgente.

## Alberi dei file {#file-trees}

Usa il blocco integrato per gli alberi dei file per rappresentare la struttura delle directory. Mantieni i nomi dei file in codice inline e le descrizioni in normale Markdown. A partire da Lumen 0.4.8, le cartelle con elementi figli usano controlli di apertura nativi accessibili da tastiera e partono espanse.

:::filetree{title="my-service/"}
- `src/` — codice sorgente dell'applicazione
  - `main.ts` — punto di ingresso
  - `modules/`
    - `users.module.ts` — modulo funzionale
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

Il blocco viene renderizzato come HTML statico. Gli elenchi annidati, i nomi dei file e le annotazioni rimangono
leggibili nella ricerca e nelle esportazioni Markdown e PDF; i file non sono finti link.
Questa è una direttiva di build di Lumen. Prism ResearchEditor la preserva come sorgente opaco;
il lettore standalone ResearchDocument segnala una direttiva sconosciuta
invece di renderizzare un albero dei file.

## Isole React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry point client del sito registra il relativo componente React con `LumenShell`; il runtime condiviso del portale lo attiva al trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[API explorer](../reference/api-index.mdx) di questo sito è un'isola funzionante supportata da un inventario generato delle esportazioni pubbliche. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible`, `interaction` e
trigger di eventi DOM personalizzati (`on<event>`, ad es. `onopen-inspector`, gestiti tramite
`setupEventTrigger`).
Le prop attraversano un confine JSON rigoroso condiviso tra SSR e browser tramite
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, massimo
`64` livelli di annidamento). Valori non supportati, cicli e prop oltre la dimensione massima
falliscono in modo esplicito; non vengono convertiti silenziosamente in valori diversi. Le espressioni arbitrarie nei documenti non sono codice applicativo. Importa e registra i componenti applicativi nell'entry point client attendibile.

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
`ComponentExample`, il relativo pannello nativo Source e il controllo Reset sono disponibili da Lumen 0.4.8. L'isolamento degli errori dell'anteprima, l'evidenziazione progressiva della sintassi e l'entry point `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o versioni successive.
:::

Source utilizza un controllo di apertura nativo e rimane leggibile prima dell'idratazione. Reset rimonta l'anteprima mantenendo aperto il sorgente; un errore di rendering lato client resta confinato nell'anteprima in modo che Source e Reset rimangano disponibili. Il controllo di copia preserva il testo originale, i commenti e gli a capo. Il [catalogo di Prism](../frontend/prism/components.md) usa questa stessa cornice.

`CodeBlock` aggiunge i colori della sintassi per i temi chiaro e scuro quando il relativo sorgente diventa visibile. Utilizza l'entry point sicuro per il browser `@omnitron-dev/lumen-ast/highlight`, che esporta `highlightCode(code, language?, { signal? })` e i tipi letterali dei token, caricando su richiesta la grammatica del linguaggio richiesto. Passare un `AbortSignal` condivide il download della grammatica tra i chiamanti ed evita la tokenizzazione quando una navigazione o una modifica delle prop rende obsoleto il blocco (`CodeBlock` passa automaticamente un signal legato al ciclo dell'effetto). Il compilatore TypeScript e Twoslash restano fuori dal bundle client. I linguaggi sconosciuti rimangono testo semplice; un download non riuscito della grammatica mostra uno stato accanto al sorgente completo.

Dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione utilizza un budget di input deterministico: fino a 2.500 righe (le prime 400 per i blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si arresta prima della prima riga che supera il budget e mantiene tale riga e tutto il sorgente successivo come un unico nodo di testo semplice, preservando le esatte unità di codice UTF-16 e i terminatori di riga `\n`/`\r\n`/`\r`. La copia conserva sempre l'intero sorgente originale e i terminatori di riga. Il controller dei controlli di copia di `LumenShell` (`DocumentCode`) traccia la proprietà degli host in modo incrementale in una `WeakMap` (le rimozioni DOM non correlate non eseguono una nuova scansione dei blocchi di codice), nasconde i controlli di copia all'interno delle regioni `contenteditable="true"` ripristinandoli al termine della modalità di modifica e aggiorna in modo pulito i target di copia quando un `<pre>` viene sostituito o spostato in `.lumen-doc`.

I blocchi di codice supportano anche commenti di riga speciali (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (riga aggiunta nel diff),
`[!code --]` (riga rimossa nel diff) e `[!code focus]` nei commenti `//`, `#` o `/* */`.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco `typescript twoslash` richiede l'analisi al vero language service di TypeScript. Il marcatore caret punta al simbolo sulla riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione qui sopra viene generata durante la build di questo sito; non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard incluse nel compilatore all'interno di un file virtuale isolato: non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

Le formule matematiche inline come $E = mc^2$ e le equazioni in blocco utilizzano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry point client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i relativi font insieme agli altri asset locali. Non è necessaria alcuna CDN per i font.

### Ambienti matematici formali e riferimenti incrociati intelligenti {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` supporta dieci tipi di ambienti matematici formali
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) con
gli attributi `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` e `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` e `QED_SYMBOL` gestiscono la numerazione automatica e il collegamento
delle dimostrazioni tra documenti.

I **riferimenti incrociati intelligenti** inline (`@<domain>:<target>`, come
`@thm:spectral-decomp` o `@api:CorpusGraph#resolveAnchor`) vengono analizzati da
`parseSmartRef` e `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) e risolti
rispetto al grafo del corpus.

Per un paper, imposta `pdf.paperSections` sugli ID dei documenti o sui percorsi sorgente desiderati, quindi esegui:

```bash
lumen pdf --outDir papers
```

Il comando genera un PDF per ciascun documento pubblico selezionato utilizzando il compilatore offline Typst (`compileTypst(ast, options)` da `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configurano `paperSize` (predefinito `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizzati (fino a `16` file / `32 MiB`), `timeoutMs` (predefinito `30_000`, massimo `120_000`) e `signal`. I font offline inclusi sono `NewCM10-*`, `NewCMMath-Regular.otf` e `DejaVuSansMono.ttf`; limiti rigidi impongono un massimo di `2 MiB` per il sorgente Typst, `64 MiB` per il PDF generato, `32 KiB` per le singole equazioni e `4` worker concorrenti. La directory di output è obbligatoria; una selezione pubblica vuota o una voce `pdf.paperSections` sconosciuta fallisce prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF all'interno di tale directory; i percorsi assoluti e il path traversal vengono rifiutati. I comandi matematici non supportati falliscono esplicitamente. I `katexMacros` HTML non definiscono macro PDF; i blocchi dei diagrammi mantengono il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare le union TypeScript degli ID dei documenti pubblici, delle route e degli ID degli oggetti matematici. Un corpus intenzionalmente vuoto produce union `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono completamente la generazione precedente tramite il publisher verificato di Lumen. Una compilazione fallita preserva l'output precedente. Usa una directory dedicata per ciascuna esportazione, separata dall'output del sito statico e dalle relative directory antenate o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, compreso il caso di un sito che contiene contenuti solo in `pagesDir`; anche una directory delle pagine configurata esplicitamente deve esistere. Una directory mancante è un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo snippet JavaScript viene eseguito all'interno di un browser worker dedicato con un runtime QuickJS
privo di capability. Non ha accesso a rete, DOM, filesystem o credenziali dell'host. La modifica dello
snippet influisce solo su questo esempio locale e non chiama alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor qui sopra parte dal valore letterale `code` di questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per produrre `[2, 4, 6]`. Modifica il moltiplicatore ed eseguila di nuovo. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida appare nell'area dei risultati; un'esecuzione successiva avvia una nuova sessione pulita.

Le applicazioni che integrano il proprio playground interattivo possono usare `NetronPlayground`
ed `executeSandboxedCode` da `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lettura di contenuti larghi {#reading-wide-content}

Codice, tabelle, diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo.
Le barre di scorrimento interne rimangono sottili e compaiono al passaggio del mouse o al focus da tastiera senza
modificare il layout. Le modalità touch e ad alto contrasto mantengono la visibilità nativa.
Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, quindi i tasti freccia per scorrere; gli alberi
dei file utilizzano i propri controlli di apertura esistenti. L'HTML statico rimane utilizzabile
senza JavaScript lato client.

In una tabella Markdown, la riga di trattini delimita le intestazioni di colonna. Aggiungi due punti alla fine per allineare a destra una colonna numerica, oppure a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer di Lumen che preserva tali scelte in HTML e PDF. Il suo mirror Markdown mantiene l'allineamento originale. Puoi esaminare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verifica il risultato {#verify-the-result}

Esegui `lumen check` durante la scrittura, quindi compila e ispeziona l'output effettivo. Il fatto che un parser accetti un widget non dimostra che il relativo componente registrato sia stato caricato; provalo nell'anteprima di produzione. Controlla il focus da tastiera, le viewport strette ed entrambi i temi colore.

## Entry point programmatici per AST e UI {#programmatic-ast-and-ui}

Strumenti di build personalizzati, editor e isole interattive possono utilizzare direttamente
il compilatore AST e le primitive UI sottostanti senza invocare la CLI:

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
semi-aperti in base zero (`LumenTextRange`) in entrambe le direzioni (`'text'` →
`'source'` o `'source'` → `'text'`), ammettendo solo la normalizzazione dei fine riga CRLF/CR → LF
e restituendo `{ kind: 'unavailable', reason }` ogni volta che le posizioni
mancano, il testo è stato trasformato, i limiti non sono validi o un confine divide una
coppia CRLF o surrogata.

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Vedi anche {#see-also}

- [Architettura e confini di verifica](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Casi d'uso](./use-cases.md)
- [La build di questo sito](./this-site.md)
