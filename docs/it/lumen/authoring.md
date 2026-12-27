---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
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

Usa ID espliciti per le intestazioni quando altre pagine o lettori esterni dipendono da un link. Le intestazioni automatiche ripetute ricevono suffissi numerici univoci. Gli ID espliciti duplicati causano errori.

## Una sola sorgente, più lettori {#one-source-multiple-readers}

:::note{title="Mantieni il contratto visibile"}
Indica la proprietà dello stato, i prerequisiti, il comportamento in caso di errore e la pulizia accanto all'esempio. La ricerca e le esportazioni per gli agenti vedono lo stesso albero pubblico dei documenti.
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

Apri **Sorgente del diagramma** sotto il disegno per vedere il relativo input Mermaid. È lo stesso input che il browser renderizza.

I diagrammi Mermaid utilizzano il vero motore del browser, inclusi i suoi layout ELK. L'HTML statico conserva il sorgente leggibile del diagramma. Il client registra `MermaidDiagram` e carica il motore quando l'isola diventa visibile; i diagrammi non validi mostrano un errore e conservano il proprio sorgente. L'helper condiviso è disponibile da `@omnitron-dev/lumen-ast/diagrams`. Richiede un DOM del browser per il rendering SVG; le esportazioni PDF e Markdown attualmente conservano il sorgente del diagramma. Racchiudi tra virgolette le etichette che contengono punteggiatura, ad esempio `A["Infrastructure (Docker / bare-metal)"]`. Le sequenze di escape di Mermaid usano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi stretti, scorri il diagramma orizzontalmente oppure espandi il suo sorgente.

## Alberi di file {#file-trees}

Usa il blocco integrato per gli alberi di file per rappresentare la struttura delle directory. Mantieni i nomi dei file in codice inline e le descrizioni in normale Markdown. A partire da Lumen 0.4.8, le cartelle con elementi figli utilizzano controlli nativi di apertura accessibili da tastiera e partono espanse.

:::filetree{title="my-service/"}
- `src/` — sorgente dell'applicazione
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — modulo delle funzionalità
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

Il blocco viene renderizzato come HTML statico. Liste annidate, nomi di file e annotazioni rimangono leggibili nella ricerca e nelle esportazioni Markdown e PDF; i file non sono finti link. Questa è una direttiva di build di Lumen. Prism ResearchEditor la preserva come sorgente opaco; il lettore standalone ResearchDocument segnala una direttiva sconosciuta anziché renderizzare un albero di file.

## Isole React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry point client del sito registra il proprio componente React con `LumenShell`; il runtime condiviso del portale lo attiva al trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[esploratore API](../reference/api-index.mdx) di questo sito è un'isola funzionante supportata da un inventario generato degli export pubblici. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible` e `interaction`. Le prop attraversano un rigido confine JSON condiviso tra SSR e il browser tramite `@omnitron-dev/lumen-ast/islands`. Valori non supportati, cicli e prop di dimensioni eccessive falliscono esplicitamente; non vengono convertiti silenziosamente in valori diversi. Le espressioni arbitrarie nel documento non sono codice applicativo. Importa e registra i componenti dell'applicazione nell'entry point client attendibile.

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
`ComponentExample`, il suo controllo nativo di apertura Source e il controllo Reset sono disponibili a partire da Lumen 0.4.8. L'isolamento degli errori dell'anteprima, l'evidenziazione progressiva della sintassi e l'entry point `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o versioni successive.
:::

Source utilizza un controllo di apertura nativo e rimane leggibile prima dell'idratazione. Reset rimonta l'anteprima mantenendo aperto il sorgente; un errore di rendering lato client rimane confinato nell'anteprima in modo che Source e Reset restino disponibili. Il controllo di copia preserva il testo originale, i commenti e i ritorni a capo. Il [catalogo Prism](../frontend/prism/components.md) utilizza questa stessa struttura.

`CodeBlock` aggiunge i colori di sintassi per i temi chiaro e scuro quando il suo sorgente diventa visibile. Utilizza l'entry point `@omnitron-dev/lumen-ast/highlight`, sicuro per il browser, che esporta `highlightCode` e tipi di token letterali e carica su richiesta la grammatica del linguaggio richiesto. Il compilatore TypeScript e Twoslash rimangono fuori dal bundle client. I linguaggi sconosciuti restano testo semplice; un download fallito della grammatica mostra uno stato accanto al sorgente completo.

A partire dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione utilizza un budget di input deterministico: fino a 2.500 righe (le prime 400 per blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si ferma prima della prima riga che supera il budget e mantiene quella riga e tutto il sorgente successivo come testo semplice. La copia conserva sempre il sorgente originale completo e i relativi caratteri di fine riga.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco `typescript twoslash` richiede l'analisi al vero language service di TypeScript. Il caret punta al simbolo sulla riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione qui sopra viene generata durante la build di questo sito. Non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard incluse nel compilatore all'interno di un file virtuale isolato; non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

Le formule matematiche inline come $E = mc^2$ e le equazioni in blocco utilizzano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry point client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i relativi font insieme agli altri asset locali. Non è necessario alcun CDN per i font.

Per un paper, imposta `pdf.paperSections` sugli ID dei documenti o sui percorsi sorgente desiderati, quindi esegui:

```bash
lumen pdf --outDir papers
```

Il comando scrive un PDF per ogni documento pubblico selezionato utilizzando il compilatore offline Typst. La directory di output è obbligatoria; una selezione pubblica vuota o una voce `pdf.paperSections` sconosciuta fallisce prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF all'interno di quella directory; i percorsi assoluti e il path traversal vengono rifiutati. I comandi matematici non supportati falliscono esplicitamente. Le `katexMacros` HTML non definiscono macro PDF; i blocchi dei diagrammi conservano il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare unioni TypeScript di ID di documenti pubblici, route e ID di oggetti matematici. Un corpus intenzionalmente vuoto produce unioni `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono l'intera generazione precedente tramite il publisher verificato di Lumen. Una compilazione fallita preserva l'output precedente. Usa una directory dedicata per ogni esportazione, separata dall'output del sito statico e dai suoi antenati o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, incluso un sito che abbia contenuti solo in `pagesDir`; anche una directory delle pagine configurata esplicitamente deve esistere. Una directory mancante è un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo snippet JavaScript viene eseguito all'interno di un worker dedicato del browser con un runtime QuickJS privo di capability. Non ha accesso alla rete, al DOM, al filesystem o alle credenziali dell'host. La modifica dello snippet cambia solo questo esempio locale; non richiama alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor qui sopra parte dal valore letterale `code` di questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per produrre `[2, 4, 6]`. Modifica il moltiplicatore ed eseguila di nuovo. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida appare nell'area dei risultati; un'esecuzione successiva avvia una nuova esecuzione pulita.

## Leggere contenuti ampi {#reading-wide-content}

Il codice, le tabelle, i diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo. Le barre di scorrimento interne rimangono sottili e appaiono al passaggio del mouse o al focus da tastiera senza modificare il layout. Le modalità touch e ad alto contrasto mantengono la visibilità nativa. Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, quindi i tasti freccia per scorrere; gli alberi di file utilizzano i propri controlli di apertura esistenti. L'HTML statico rimane utilizzabile senza JavaScript lato client.

In una tabella Markdown, la riga di trattini delimita le intestazioni delle colonne. Aggiungi due punti finali per allineare a destra una colonna numerica, oppure due punti a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer Lumen che preserva tali scelte in HTML e PDF. Il suo mirror Markdown mantiene l'allineamento originale. Puoi ispezionare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verificare il risultato {#verify-the-result}

Esegui `lumen check` durante la stesura, poi compila e ispeziona l'output effettivo. Il fatto che un parser accetti un widget non dimostra che il componente registrato sia stato caricato; provalo nell'anteprima di produzione. Controlla il focus da tastiera, le viewport strette ed entrambi i temi colore.

## Entry point programmatici per AST e UI {#programmatic-ast-and-ui}

Strumenti di build personalizzati, editor e isole interattive possono consumare direttamente il compilatore AST e le primitive UI sottostanti senza invocare la CLI:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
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
- [La build di questo sito](./this-site.md)
