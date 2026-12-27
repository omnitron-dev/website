---
id: "it/lumen/authoring"
slug: "/it/docs/lumen/authoring"
title: "Scrivere documenti con Lumen"
description: "Scrivi una pagina Lumen con link, schede, esempi eseguibili, formule matematiche e diagrammi."
locale: "it"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Scrivere documenti con Lumen {#authoring-with-lumen}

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

Uno slash iniziale rende `slug` una route assoluta del sito. Uno slug relativo viene risolto a partire dalla directory del documento. Un file `index.md` utilizza la route genitore. `id` identifica il documento nel corpus e nella barra laterale; è separato dalla route pubblica.

Usa ID espliciti per le intestazioni quando altre pagine o lettori esterni dipendono da un link. Le intestazioni automatiche ripetute ricevono suffissi numerici univoci. Gli ID espliciti duplicati causano un errore.

## Una sola sorgente, più lettori {#one-source-multiple-readers}

:::note{title="Mantieni il contratto visibile"}
Indica titolarità dello stato, prerequisiti, comportamento in caso di errore e pulizia accanto all'esempio. La ricerca e le esportazioni per gli agenti vedono lo stesso albero pubblico dei documenti.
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

I diagrammi Mermaid utilizzano il motore reale del browser, inclusi i relativi layout ELK. L'HTML statico conserva il sorgente leggibile del diagramma. Il client registra `MermaidDiagram` e carica il motore quando l'isola diventa visibile; i diagrammi non validi mostrano un errore e mantengono il proprio sorgente. L'helper condiviso è disponibile in `@omnitron-dev/lumen-ast/diagrams`. Richiede il DOM di un browser per il rendering SVG; le esportazioni PDF e Markdown attualmente conservano il sorgente del diagramma. Racchiudi tra virgolette le etichette che contengono punteggiatura, ad esempio `A["Infrastructure (Docker / bare-metal)"]`. I codici di escape Mermaid usano `#quot;` o `#40;`, senza il prefisso HTML `&`. Sugli schermi stretti, scorri il diagramma orizzontalmente o espandine il sorgente.

## Alberi di file {#file-trees}

Usa il blocco file tree integrato per rappresentare la struttura delle directory. Mantieni i nomi dei file in codice inline e le descrizioni in normale Markdown. A partire da Lumen 0.4.8, le cartelle con elementi figli utilizzano controlli nativi di apertura/chiusura accessibili da tastiera e partono espanse.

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

Il blocco viene renderizzato come HTML statico. Elenchi annidati, nomi di file e annotazioni restano leggibili nella ricerca e nelle esportazioni Markdown e PDF; i file non sono finti link. Questa è una direttiva di build di Lumen. Prism ResearchEditor la preserva come sorgente opaco; il lettore autonomo ResearchDocument segnala una direttiva sconosciuta anziché renderizzare un albero di file.

## Isole React selettive {#selective-react-islands}

Un widget PDX dichiara prop letterali. L'entry client del sito registra il relativo componente React con `LumenShell`; il runtime condiviso del portale lo attiva in corrispondenza del trigger dichiarato.

```jsx
<ApiExplorer hydrate="load" />
```

L'[API explorer](../reference/api-index.mdx) di questo sito è un'isola funzionante supportata da un inventario generato delle esportazioni pubbliche. Il resto del documento rimane renderizzato lato server e leggibile senza JavaScript.

I trigger di attivazione supportati sono `load`, `idle`, `visible` e `interaction`. Le prop attraversano un confine JSON rigoroso condiviso tra SSR e browser tramite `@omnitron-dev/lumen-ast/islands`. Valori non supportati, cicli e prop eccessivamente grandi falliscono in modo esplicito; non vengono convertiti silenziosamente in valori diversi. Le espressioni arbitrarie nei documenti non costituiscono codice applicativo. Importa e registra i componenti dell'applicazione nell'entry client attendibile.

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
`ComponentExample`, il relativo controllo nativo Source di apertura/chiusura e il controllo Reset sono disponibili a partire da Lumen 0.4.8. L'isolamento degli errori nell'anteprima, l'evidenziazione progressiva della sintassi e l'entry `@omnitron-dev/lumen-ast/highlight` richiedono Lumen 0.4.9 o versioni successive.
:::

Source utilizza un controllo nativo di apertura/chiusura e rimane leggibile prima dell'idratazione. Reset rimonta l'anteprima mantenendo aperto il sorgente; un eventuale errore di rendering lato client rimane confinato nell'anteprima, in modo che Source e Reset restino disponibili. Il controllo di copia preserva il testo originale, i commenti e gli a capo. Il [catalogo Prism](../frontend/prism/components.md) utilizza questo stesso contenitore.

`CodeBlock` aggiunge i colori della sintassi per tema chiaro e scuro quando il relativo sorgente diventa visibile. Utilizza l'entry browser-safe `@omnitron-dev/lumen-ast/highlight`, che esporta `highlightCode` e i tipi letterali dei token e carica su richiesta la grammatica del linguaggio richiesto. Il compilatore TypeScript e Twoslash restano fuori dal bundle client. I linguaggi sconosciuti rimangono testo semplice; un download non riuscito della grammatica mostra uno stato accanto al sorgente completo.

Dalla versione 0.4.12, i colori della sintassi sono indipendenti dal carico della macchina. La tokenizzazione utilizza un budget di input deterministico: fino a 2.500 righe (le prime 400 per blocchi più grandi), 2.048 caratteri per riga e 131.072 caratteri in totale. Si interrompe prima della prima riga che supera il budget e mantiene tale riga e tutto il sorgente successivo come testo semplice. La copia conserva sempre l'intero sorgente originale e i caratteri di fine riga.

## Ispezionare i tipi inferiti {#inspect-inferred-types}

Un blocco `typescript twoslash` richiede l'analisi al vero language service di TypeScript. Il caret punta al simbolo nella riga precedente:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotazione sopra viene generata durante la build di questo sito. Non è un'etichetta di tipo scritta a mano. L'analisi utilizza le librerie standard incluse nel compilatore in un file virtuale autonomo; non esegue il codice né importa le dipendenze del workspace di questo sito web.

## Documenti matematici {#mathematical-documents}

La matematica inline come $E = mc^2$ e le equazioni in blocco utilizzano KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

L'entry client di questo sito importa `@omnitron-dev/prism/components/research/styles.css`, quindi Vite pubblica il foglio di stile matematico condiviso e i relativi font insieme agli altri asset locali. Non è necessaria alcuna CDN per i font.

Per un articolo, imposta `pdf.paperSections` sugli ID dei documenti o sui percorsi sorgente desiderati, quindi esegui:

```bash
lumen pdf --outDir papers
```

Il comando genera un PDF per ciascun documento pubblico selezionato utilizzando il compilatore offline Typst. La directory di output è obbligatoria; una selezione pubblica vuota o una voce `pdf.paperSections` sconosciuta fallisce prima della compilazione. Gli ID dei documenti determinano i nomi dei file PDF all'interno di tale directory; i percorsi assoluti e il path traversal vengono rifiutati. I comandi matematici non supportati falliscono in modo esplicito. Le `katexMacros` HTML non definiscono macro PDF; i blocchi dei diagrammi conservano il proprio sorgente nell'output PDF.

Usa `lumen types --outDir generated` per esportare unioni TypeScript di ID dei documenti pubblici, route e ID di oggetti matematici. Un corpus intenzionalmente vuoto produce unioni `never`. Entrambi i comandi di esportazione rifiutano gli errori di parsing e sostituiscono integralmente la generazione precedente tramite il publisher verificato di Lumen. Una compilazione non riuscita preserva l'output precedente. Usa una directory dedicata per ciascuna esportazione, separata dall'output del sito statico e dai suoi antenati o discendenti.

La directory sorgente configurata (`docs` per impostazione predefinita) deve esistere. Può essere vuota, incluso il caso di un sito che contiene contenuti solo in `pagesDir`; anche una directory delle pagine configurata esplicitamente deve esistere. Una directory mancante costituisce un errore, non un corpus vuoto.

## Eseguire un esempio isolato {#run-an-isolated-example}

Questo snippet JavaScript viene eseguito all'interno di un browser worker dedicato con un runtime QuickJS privo di capability. Non ha accesso a rete, DOM, filesystem o credenziali dell'host. La modifica dello snippet influisce solo su questo esempio locale; non richiama alcun servizio Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'editor sopra si avvia con il valore letterale `code` di questo widget PDX:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Esegui l'espressione iniziale per ottenere `[2, 4, 6]`. Cambia il moltiplicatore ed eseguila di nuovo. Ripristina l'espressione ricaricando la pagina. Un timeout o un'espressione non valida viene mostrato nell'area dei risultati; un'esecuzione successiva avvia una nuova esecuzione pulita.

## Leggere contenuti larghi {#reading-wide-content}

Codice, tabelle, diagrammi e l'elenco dei simboli API mantengono il proprio scorrimento nativo. Le barre di scorrimento interne rimangono sottili e si mostrano al passaggio del mouse o al focus da tastiera senza alterare il layout. Le modalità touch e ad alto contrasto mantengono la visibilità nativa. Usa Tab per raggiungere un blocco di codice, una tabella o un diagramma, quindi i tasti freccia per scorrere; gli alberi di file utilizzano i propri controlli nativi di apertura/chiusura. L'HTML statico rimane utilizzabile senza JavaScript lato client.

In una tabella Markdown, la riga di trattini delimita le intestazioni delle colonne. Aggiungi due punti alla fine per allineare a destra una colonna numerica, oppure a entrambe le estremità per centrarla. Questo manuale include la correzione del renderer di Lumen che preserva tali scelte in HTML e PDF. Il relativo mirror Markdown mantiene l'allineamento originale. Puoi ispezionare la tabella nell'[elenco dei pacchetti](../reference/packages.md).

## Verificare il risultato {#verify-the-result}

Esegui `lumen check` mentre scrivi, poi esegui la build e ispeziona l'output effettivo. Il fatto che un parser accetti un widget non dimostra che il componente registrato sia stato caricato; provalo nell'anteprima di produzione. Verifica il focus da tastiera, i viewport stretti ed entrambi i temi colore.


## Vedi anche {#see-also}

- [Architettura e confini di verifica](./architecture.md)
- [Showcase funzionante](./showcase.md)
- [Casi d'uso](./use-cases.md)
- [La build di questo sito](./this-site.md)
