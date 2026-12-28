---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# Scrivere con Lumen {#authoring-with-lumen}

Mantieni il documento fruibile anche come HTML statico. Aggiungi un'isola laddove l'interazione aiuta il lettore a esaminare un risultato.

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

Uno slash iniziale rende `slug` una route assoluta del sito. Uno slug relativo viene risolto a partire dalla directory del documento. Un file `index.md` utilizza la propria route padre. `id` identifica il documento nel corpus e nella barra laterale; è distinto dalla route pubblica.

Usa ID espliciti per le intestazioni quando altre pagine o lettori esterni dipendono da un collegamento. Le intestazioni automatiche ripetute ricevono suffissi numerici univoci. Gli ID espliciti duplicati generano un errore.

### Schema del frontmatter e proiezione degli accessi {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, con limiti rigidi
`MAX_DOCUMENT_BYTES` = `10 MiB` e `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valida `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` e `locale`.

La proiezione degli accessi utilizza `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) e `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), applicando una politica fail-closed
con `FRONTMATTER_INVALID_ACCESS` in caso di valori non riconosciuti. Puoi anche limitare
una singola intestazione o blocco tramite un attributo `access` / `data-access`:
limitare un'intestazione rimuove l'intera sezione e le relative sottosezioni annidate prima
dell'esportazione in HTML, ricerca o Markdown.

## Un'unica sorgente, più lettori {#one-source-multiple-readers}

Lumen supporta sei tipi integrati di riquadri informativi (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) mediante la sintassi `:::<kind>{title="..."}`:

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

Apri **Diagram source** sotto il grafico per visualizzarne l'input Mermaid. È lo stesso input renderizzato dal browser.

I diagrammi Mermaid utilizzano il vero motore del browser, inclusi i suoi layout ELK. L'HTML
statico conserva il sorgente leggibile del diagramma. Il client registra `MermaidDiagram` e
carica il motore quando l'isola diventa visibile; i diagrammi non validi mostrano un errore
e conservano il proprio sorgente. L'helper condiviso è disponibile in
`@omnitron-dev/lumen-ast/diagrams`. Richiede un DOM del browser per il rendering SVG;
le esportazioni PDF e Markdown attualmente conservano il sorgente del diagramma. Racchiudi tra virgolette le etichette che contengono punteggiatura, ad esempio `A["Infrastructure (Docker / bare-metal)"]`. I codici di escape di Mermaid usano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi stretti, scorri il diagramma orizzontalmente oppure espandi il suo sorgente.

## Alberi di file {#file-trees}

Usa il blocco integrato per alberi di file per rappresentare la struttura delle directory. Mantieni i nomi dei file in codice inline
e le descrizioni in normale Markdown. A partire da Lumen 0.4.8, le cartelle che contengono
elementi figli utilizzano controlli di espansione nativi accessibili da tastiera e partono espanse.

:::filetree{title="my-service/"}
- `src/` — sorgenti dell'applicazione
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

Il blocco viene renderizzato come HTML statico. Gli elenchi annidati, i nomi dei file e le annotazioni rimangono
leggibili nella ricerca e nelle esportazioni Markdown e PDF; i file non sono finti collegamenti.
Si tratta di una direttiva di build di Lumen. Prism ResearchEditor la conserva come
sorgente opaco; il lettore standalone ResearchDocument segnala una direttiva sconosciuta
anziché renderizzare un albero di file.

## Isole React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry point client del sito registra il relativo componente React con `LumenShell`; il runtime condiviso del portale lo attiva in corrispondenza del trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[API explorer](../reference/api-index.mdx) di questo sito è un'isola funzionante supportata da un inventario generato delle esportazioni pubbliche. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible`, `interaction` e
i trigger basati su eventi DOM personalizzati (`on<event>`, ad es. `onopen-inspector`, gestiti tramite
`setupEventTrigger`).
Le prop attraversano un confine JSON rigoroso condiviso tra SSR e browser tramite
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, massimo
`64` livelli di annidamento). I valori non supportati, i riferimenti circolari e le prop troppo grandi
falliscono in modo esplicito; non vengono convertiti silenziosamente in altri valori. Le espressioni arbitrarie nei documenti non sono codice applicativo. Importa e registra i componenti dell'applicazione nell'entry point client attendibile.

## Sorgente del componente {#component-source}

Usa `ComponentExample` da `@omnitron-dev/lumen-ui/blocks` per affiancare un'anteprima React attendibile al modulo esatto che la implementa:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Requisiti di versione"}
`ComponentExample`, il relativo pannello nativo Source e il controllo Reset sono disponibili a partire da Lumen 0.4.8. L'isolamento degli errori dell'anteprima, l'evidenziazione progressiva della sintassi e l'entry `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o versioni successive.
:::

Source utilizza un controllo di espansione nativo e rimane leggibile prima dell'idratazione. Reset rimonta l'anteprima mantenendo aperto il sorgente; un errore di rendering sul client rimane confinato nell'anteprima in modo che Source e Reset restino disponibili. Il controllo di copia preserva il testo originale, i commenti e gli a capo. Il [catalogo Prism](../frontend/prism/components.md) usa questa stessa cornice.

`CodeBlock` aggiunge i colori della sintassi per i temi chiaro e scuro quando il relativo sorgente diventa visibile. Utilizza l'entry `@omnitron-dev/lumen-ast/highlight` sicura per il browser, che esporta `highlightCode` e i tipi di token letterali e carica su richiesta la grammatica del linguaggio indicato. Il compilatore TypeScript e Twoslash restano fuori dal bundle client. I linguaggi sconosciuti rimangono testo semplice; un download non riuscito della grammatica mostra un messaggio di stato accanto al sorgente completo.

Dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione adotta un budget di input deterministico: fino a 2.500 righe (le prime 400 per i blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si arresta prima della prima riga che supera il budget e mantiene tale riga e tutto il sorgente successivo come testo semplice. La copia conserva sempre l'intero sorgente originale e i terminatori di riga.

I blocchi di codice supportano anche commenti di riga speciali (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (riga aggiunta nel diff),
`[!code --]` (riga rimossa nel diff) e `[!code focus]` all'interno di commenti `//`, `#` o `/* */`.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco di codice `typescript twoslash` richiede l'analisi direttamente al language service di TypeScript. Il caret punta al simbolo sulla riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione qui sopra viene generata durante la build di questo sito. Non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard incluse nel compilatore all'interno di un file virtuale isolato; non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

La matematica inline come $E = mc^2$ e le equazioni in blocco utilizzano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry point client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i relativi font insieme agli altri asset locali. Non è necessaria alcuna CDN per i font.

### Ambienti matematici formali e riferimenti incrociati intelligenti {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` supporta dieci tipi di ambienti matematici formali
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) con gli
attributi `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` e `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` e `QED_SYMBOL` gestiscono la numerazione automatica e il collegamento delle dimostrazioni
tra documenti.

I **riferimenti incrociati intelligenti** inline (`@<domain>:<target>`, come
`@thm:spectral-decomp` o `@api:CorpusGraph#resolveAnchor`) vengono analizzati da
`parseSmartRef` e `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) e risolti
sul grafo del corpus.

Per un paper, imposta `pdf.paperSections` sugli ID dei documenti o sui percorsi sorgente desiderati, quindi esegui:

```bash
lumen pdf --outDir papers
```

Il comando genera un PDF per ciascun documento pubblico selezionato usando il compilatore offline Typst (`compileTypst(ast, options)` da `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configurano `paperSize` (predefinito `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personalizzati (fino a `16` file / `32 MiB`), `timeoutMs` (predefinito `30_000`, massimo `120_000`) e `signal`. I font offline inclusi sono `NewCM10-*`, `NewCMMath-Regular.otf` e `DejaVuSansMono.ttf`; limiti rigidi impongono un tetto di `2 MiB` al sorgente Typst, `64 MiB` al PDF prodotto, `32 KiB` alle singole equazioni e una concorrenza massima di `4` worker. La directory di output è obbligatoria; una selezione pubblica vuota o una voce `pdf.paperSections` sconosciuta falliscono prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF in quella directory; i percorsi assoluti e il path traversal vengono rifiutati. I comandi matematici non supportati falliscono in modo esplicito. Le `katexMacros` dell'HTML non definiscono macro PDF; i blocchi dei diagrammi mantengono il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare unioni TypeScript degli ID dei documenti pubblici, delle route e degli ID degli oggetti matematici. Un corpus intenzionalmente vuoto produce unioni `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono integralmente l'output generato in precedenza tramite il publisher verificato di Lumen. Una compilazione non riuscita preserva l'output precedente. Utilizza una directory dedicata per ciascuna esportazione, separata dall'output del sito statico e dai suoi antenati o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, anche nel caso di un sito con contenuti solo in `pagesDir`; anche una directory delle pagine configurata esplicitamente deve esistere. Una directory mancante è un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo frammento JavaScript viene eseguito all'interno di un browser worker dedicato con un runtime
QuickJS privo di capability. Non ha accesso a rete, DOM, filesystem o credenziali dell'host. La modifica dello
snippet cambia soltanto questo esempio locale; non richiama alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor qui sopra parte dal valore letterale `code` di questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per ottenere `[2, 4, 6]`. Modifica il moltiplicatore ed eseguila di nuovo. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida viene mostrato nell'area dei risultati; un'esecuzione successiva avvia una nuova esecuzione pulita.

Le applicazioni che integrano il proprio playground interattivo possono utilizzare `NetronPlayground`
ed `executeSandboxedCode` da `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lettura di contenuti larghi {#reading-wide-content}

Codice, tabelle, diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo.
Le barre di scorrimento interne rimangono sottili e compaiono al passaggio del mouse o al focus da tastiera senza
alterare il layout. Le modalità touch e ad alto contrasto mantengono la visibilità nativa.
Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, quindi i tasti freccia per scorrere; gli alberi
di file usano i rispettivi controlli di espansione esistenti. L'HTML statico rimane fruibile
senza JavaScript lato client.

In una tabella Markdown, la riga di trattini delimita le intestazioni delle colonne. Aggiungi due punti alla fine per allineare a destra una colonna numerica, oppure a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer di Lumen che preserva tali scelte in HTML e PDF. Il relativo mirror Markdown mantiene l'allineamento originale. Puoi esaminare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verificare il risultato {#verify-the-result}

Esegui `lumen check` durante la scrittura, quindi compila e ispeziona l'output effettivo. Il fatto che un parser accetti un widget non garantisce che il componente registrato sia stato caricato; provalo nell'anteprima di produzione. Verifica il focus da tastiera, i viewport stretti ed entrambi i temi colore.

## Punti di ingresso programmatici per AST e UI {#programmatic-ast-and-ui}

Strumenti di build personalizzati, editor e island interattive possono utilizzare
direttamente il compilatore AST e le primitive UI sottostanti senza dover invocare
la CLI:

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
`'source'` oppure `'source'` → `'text'`), ammettendo esclusivamente la
normalizzazione dei fine riga CRLF/CR → LF e restituendo
`{ kind: 'unavailable', reason }` ogni volta che le posizioni mancano, il testo è
stato trasformato, i limiti non sono validi oppure un confine spezza una sequenza
CRLF o una coppia surrogata.

| Punto di ingresso | Esportazioni principali |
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
- [La build di questo sito](./this-site.md)
