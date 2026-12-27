---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere contenuti con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Scrivere contenuti con Lumen {#authoring-with-lumen}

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

Usa ID espliciti per le intestazioni quando altre pagine o lettori esterni dipendono da un link. Le intestazioni automatiche ripetute ricevono suffissi numerici univoci. Gli ID espliciti duplicati generano errori.

## Un'unica sorgente, più lettori {#one-source-multiple-readers}

:::note{title="Mantieni il contratto visibile"}
Indica proprietà dello stato, prerequisiti, comportamento in caso di errore e pulizia accanto all'esempio. La ricerca e le esportazioni per gli agenti vedono lo stesso albero pubblico dei documenti.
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

Apri **Diagram source** sotto il disegno per visualizzarne l'input Mermaid. È lo stesso input che il browser renderizza.

I diagrammi Mermaid utilizzano il vero motore del browser, inclusi i suoi layout ELK. L'HTML statico conserva il sorgente leggibile del diagramma. Il client registra `MermaidDiagram` e carica il motore quando l'isola diventa visibile; i diagrammi non validi mostrano un errore e conservano il proprio sorgente. L'helper condiviso è disponibile da `@omnitron-dev/lumen-ast/diagrams`. Richiede un DOM del browser per il rendering SVG; le esportazioni PDF e Markdown attualmente conservano il sorgente del diagramma. Racchiudi tra virgolette le etichette con punteggiatura, ad esempio `A["Infrastructure (Docker / bare-metal)"]`. Le sequenze di escape Mermaid usano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi stretti, scorri il diagramma orizzontalmente oppure espandine il sorgente.

## Alberi dei file {#file-trees}

Usa il blocco integrato per gli alberi dei file per rappresentare la struttura delle directory. Mantieni i nomi dei file in codice inline e le descrizioni in normale Markdown. A partire da Lumen 0.4.8, le cartelle con elementi figli utilizzano controlli di espansione nativi accessibili da tastiera e partono espanse.

:::filetree{title="my-service/"}
- `src/` — sorgente dell'applicazione
  - `main.ts` — entry point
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

Il blocco viene renderizzato come HTML statico. Elenchi annidati, nomi di file e annotazioni restano leggibili nella ricerca e nelle esportazioni Markdown e PDF; i file non sono finti link. Questa è una direttiva di build di Lumen. `ResearchEditor` di Prism la preserva come sorgente opaco; il lettore standalone `ResearchDocument` segnala una direttiva sconosciuta anziché renderizzare un albero dei file.

## Isole React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry client del sito registra il relativo componente React con `LumenShell`; il runtime condiviso del portale lo attiva al trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[API explorer](../reference/api-index.mdx) di questo sito è un'isola funzionante supportata da un inventario generato delle esportazioni pubbliche. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible` e `interaction`. Le prop attraversano un confine JSON rigoroso condiviso tra SSR e browser tramite `@omnitron-dev/lumen-ast/islands`. Valori non supportati, cicli e prop troppo grandi falliscono esplicitamente; non vengono convertiti silenziosamente in valori diversi. Le espressioni arbitrarie nel documento non sono codice applicativo. Importa e registra i componenti dell'applicazione nell'entry client attendibile.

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
`ComponentExample`, il suo controllo nativo Source e il controllo Reset sono disponibili a partire da Lumen 0.4.8. L'isolamento degli errori dell'anteprima, l'evidenziazione progressiva della sintassi e l'entry `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o versioni successive.
:::

Source utilizza un elemento disclosure nativo e rimane leggibile prima dell'hydration. Reset rimonta l'anteprima mantenendo aperto il sorgente; un errore di rendering lato client resta confinato nell'anteprima in modo che Source e Reset rimangano disponibili. Il controllo di copia preserva il testo originale, i commenti e i caratteri di nuova riga. Il [catalogo Prism](../frontend/prism/components.md) usa questa stessa cornice.

`CodeBlock` aggiunge i colori della sintassi per tema chiaro e scuro quando il suo sorgente diventa visibile. Utilizza l'entry sicura per il browser `@omnitron-dev/lumen-ast/highlight`, che esporta `highlightCode` e i tipi di token letterali e carica su richiesta la grammatica del linguaggio richiesto. Il compilatore TypeScript e Twoslash restano fuori dal bundle client. I linguaggi sconosciuti rimangono testo semplice; un download non riuscito della grammatica mostra uno stato accanto al sorgente completo.

Dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione utilizza un budget di input deterministico: fino a 2.500 righe (le prime 400 per blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si arresta prima della prima riga che supera il budget e mantiene quella riga e tutto il sorgente successivo come testo semplice. La copia conserva sempre l'intero sorgente originale e i relativi fine riga.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco `typescript twoslash` richiede l'analisi direttamente al language service di TypeScript. Il cursore punta al simbolo sulla riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione qui sopra viene generata durante la build di questo sito. Non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard pacchettizzate del compilatore in un file virtuale isolato; non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

Le formule matematiche inline come $E = mc^2$ e le equazioni in blocco usano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i suoi font insieme agli altri asset locali. Non è richiesto alcun CDN per i font.

Per un documento accademico, imposta `pdf.paperSections` sugli ID dei documenti o sui percorsi sorgente desiderati, quindi esegui:

```bash
lumen pdf --outDir papers
```

Il comando scrive un PDF per ogni documento pubblico selezionato utilizzando il compilatore offline Typst. La directory di output è obbligatoria; una selezione pubblica vuota o una voce `pdf.paperSections` sconosciuta fallisce prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF all'interno di tale directory; percorsi assoluti e path traversal vengono rifiutati. I comandi matematici non supportati falliscono esplicitamente. Le macro HTML `katexMacros` non definiscono macro PDF; i blocchi diagramma mantengono il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare unioni TypeScript di ID di documenti pubblici, route e ID di oggetti matematici. Un corpus intenzionalmente vuoto produce unioni `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono completamente la generazione precedente tramite il publisher verificato di Lumen. Una compilazione fallita preserva l'output precedente. Usa una directory dedicata per ogni esportazione, separata dall'output del sito statico e dai suoi antenati o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, incluso il caso di un sito con contenuti solo in `pagesDir`; anche una directory delle pagine configurata esplicitamente deve esistere. Una directory mancante è un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo snippet JavaScript viene eseguito all'interno di un worker dedicato del browser con un runtime QuickJS privo di capability. Non ha accesso a rete, DOM, filesystem o credenziali dell'host. La modifica dello snippet influisce solo su questo esempio locale e non chiama alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor qui sopra parte dal valore letterale `code` di questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per produrre `[2, 4, 6]`. Modifica il moltiplicatore ed eseguila di nuovo. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida appare nell'area dei risultati; un'esecuzione successiva avvia un contesto nuovo.

## Leggere contenuti larghi {#reading-wide-content}

Codice, tabelle, diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo. Le barre di scorrimento interne rimangono sottili e compaiono al passaggio del mouse o al focus da tastiera senza alterare il layout. Le modalità touch e ad alto contrasto mantengono la visibilità nativa. Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, poi i tasti freccia per scorrere; gli alberi dei file usano i rispettivi controlli di espansione. L'HTML statico rimane utilizzabile senza JavaScript lato client.

In una tabella Markdown, la riga di trattini delimita le intestazioni di colonna. Aggiungi due punti alla fine per allineare a destra una colonna numerica, oppure a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer di Lumen che preserva tali scelte in HTML e PDF. Il suo mirror Markdown mantiene l'allineamento originale. Puoi ispezionare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verificare il risultato {#verify-the-result}

Esegui `lumen check` durante la stesura, quindi esegui la build e ispeziona l'output effettivo. Il fatto che un parser accetti un widget non dimostra che il relativo componente registrato sia stato caricato; provalo nell'anteprima di produzione. Verifica il focus da tastiera, i viewport stretti ed entrambi i temi colore.

## Entry point programmatici AST e UI {#programmatic-ast-and-ui}

Strumenti di build personalizzati, editor e isole interattive possono utilizzare direttamente il compilatore AST e le primitive UI sottostanti senza invocare la CLI da shell:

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

`projectTextRange(input, leaf, rendered, space, range)` mappa intervalli UTF-16 semi-aperti a base zero (`LumenTextRange`) in entrambe le direzioni (`'text'` → `'source'` o `'source'` → `'text'`), ammettendo solo la normalizzazione dei fine riga CRLF/CR → LF e restituendo `{ kind: 'unavailable', reason }` ogni volta che le posizioni mancano, il testo è stato trasformato, i limiti non sono validi oppure un confine divide una coppia CRLF o surrogata.

| Entry point | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Vedi anche {#see-also}

- [Architettura e confini di verifica](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Casi d'uso](./use-cases.md)
- [Build di questo sito](./this-site.md)
