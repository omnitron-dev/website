---
id: "it/lumen/architecture"
slug: "/it/docs/lumen/architecture"
title: "Architettura di Lumen"
description: "Segui un documento attraverso parsing, proiezione degli accessi, rendering statico, ricerca locale e attivazione nel browser."
locale: "it"
canonicalId: "lumen/architecture"
canonicalSha256: "8529106a099775e4"
---

# Architettura di Lumen {#lumen-architecture}

Lumen separa il significato del documento, la pubblicazione e il comportamento nel browser. Il compilatore produce un albero tipizzato; il corpus assegna l'identità ai documenti e risolve i riferimenti; il publisher genera gli artefatti per un pubblico selezionato. Componenti React attendibili rendono quindi interattive le aree designate. Questa separazione consente allo stesso documento di alimentare una pagina web, un client Markdown, un indice di ricerca o un PDF senza trattare il sorgente come un modulo applicativo.

## Esplora la pipeline {#explore-the-pipeline}

Scegli una fase in questo esempio Prism funzionante. I pannelli di parsing, risoluzione dei link, verifica, proiezione e pubblicazione mostrano i risultati acquisiti dalle API Lumen installate per un piccolo corpus fittizio. La fase **Activate** contiene un reale aggiornamento di stato React. La selezione di una fase non ricostruisce il sito né avvia un servizio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="it" />

La fase **Verify** confronta un link valido con un target mancante; **Project** mostra perché rimuovere i contenuti riservati prima della pubblicazione differisce dal nasconderli nel browser. **Render** consente di ispezionare HTML, Markdown, record di ricerca e l'indice per gli agenti. Il pannello dei sorgenti mostra il componente di esempio utilizzato qui.

## Segui un documento {#follow-a-document}

| Fase | Input | Output | Dove viene eseguita |
| --- | --- | --- | --- |
| Parse | Markdown/PDX e frontmatter | `LumenDocumentAst`, posizioni e diagnostica | Processo di build; le API di parsing sono utilizzabili anche in modo indipendente |
| Assemble | Documenti analizzati e configurazione delle route | `CorpusGraph` con ID, route, ancore e relazioni dichiarate | Processo di build |
| Verify | Grafo, alberi dei documenti e gate selezionati | Risultati nominali con errori o avvisi | CLI o integrazione personalizzata |
| Project | Corpus e ruoli del pubblico | Documenti e sezioni consentiti, con metadati derivati | Prima del rendering pubblico, dell'indicizzazione e delle esportazioni |
| Publish | Documenti proiettati, layout attendibile e registro delle island | HTML, asset in bundle, file Pagefind, mirror Markdown ed esportazioni per agenti | Processo di build |
| Activate | HTML pubblicato, descrittori delle island e registro client | Componenti interattivi sotto `LumenShell` | Browser del lettore |

Le fasi descrivono responsabilità distinte, non la garanzia che ogni comando esegua tutti i gate. La [tabella delle verifiche](#what-checks-prove) chiarisce questa distinzione. L'attivazione nel browser non esegue nuovamente il parsing dell'intero corpus sorgente né avvia un servizio Titan.

## Un documento rappresenta dati; un componente è codice attendibile {#a-document-is-data-a-component-is-trusted-code}

Il punto di ingresso pubblico `@omnitron-dev/lumen-ast` esporta `parseDocument`, `parseDocumentSync`, nodi tipizzati e trasformazioni. Il parser accetta Markdown, direttive supportate e widget PDX letterali. Non esegue import MDX, espressioni JavaScript arbitrarie o espressioni di gestori di eventi provenienti dal testo del documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget identifica un componente nel registro attendibile del sito e passa dati serializzabili. La build ha bisogno di quel componente per produrre un'anteprima iniziale utile; il browser ha bisogno della registrazione corrispondente per associarvi il comportamento. Una registrazione mancante è un errore di integrazione, non un nuovo componente dedotto dal nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` è il wrapper di questo sito attorno a `ComponentExample` di Prism; non è un tag integrato di Lumen disponibile in ogni progetto. Il suo sorgente e l'anteprima provengono dallo stesso modulo di esempio. Consulta [stesura dei documenti](./authoring.md) per i dettagli su registrazione e visualizzazione del sorgente.

## Il grafo collega i documenti {#the-graph-connects-documents}

`CorpusGraph` memorizza ID dei documenti, percorsi sorgente, route di output, ancore dei titoli, oggetti matematici e relazioni. I link possono risolversi tramite il grafo invece di affidarsi esclusivamente ai nomi dei file. Gli archi di dipendenza espliciti partecipano all'ordinamento delle dipendenze; i normali link di navigazione possono formare cicli.

`lumen types --outDir generated` pubblica unioni di ID pubblici di documenti, route e ID di oggetti matematici. Le applicazioni possono consumare queste dichiarazioni quando necessitano di controlli sugli identificatori in fase di compilazione. Ciò non tipizza automaticamente ogni link Markdown o ogni stringa arbitraria nel codice dell'applicazione.

## Cosa dimostrano i controlli {#what-checks-prove}

| Controllo | Evidenza implementata | Limite |
| --- | --- | --- |
| Parsing e assemblaggio delle route | Diagnostica sintattica; ID/route duplicati e route non valide vengono rifiutati | Un documento valido può comunque contenere un'affermazione errata |
| `linksGate` e `anchorsGate` | I target interni e i frammenti si risolvono nel corpus | Gli URL esterni e il comportamento HTTP distribuito richiedono controlli separati |
| `codeDefaultsGate` | I valori predefiniti documentati selezionati vengono confrontati con le dichiarazioni TypeScript supportate, inclusi i file sorgente referenziati esplicitamente | Non può dedurre ogni default a runtime o ramo di configurazione |
| `undocumentedExportsGate` | I simboli dichiarati e gli export sorgente selezionati vengono confrontati con l'evidenza della documentazione | La menzione di un simbolo non dimostra la copertura comportamentale |
| `codeExamplesGate` | I blocchi di codice di primo livello vuoti vengono rifiutati | Non compila né esegue gli esempi |
| `mathKernelGate` | Integrità delle dipendenze e dei riferimenti matematici, controlli sui cicli e diagnostica sulle traduzioni obsolete | Non è un proof assistant né un verificatore di teoremi |
| Un blocco `typescript twoslash` | Analisi del language service di TypeScript su quel blocco con le librerie standard incluse | Non esegue l'esempio né risolve le dipendenze del workspace di questo sito |

`lumen check` esegue il set di gate integrato e i gate personalizzati configurati; `--gates` ne seleziona un sottoinsieme. `lumen build` esegue i controlli di parsing/route, i controlli configurati per link/ancore e i gate personalizzati. Non esegue implicitamente l'intera suite di `check`. Configura link e ancore interrotti come `throw` quando la pubblicazione deve arrestarsi in presenza di tali errori.

Questo repository aggiunge controlli su sorgenti, import, route e browser per coprire le proprie garanzie. Tali script fanno parte dell'integrazione del sito web, non sono funzionalità ereditate automaticamente da un nuovo progetto Lumen. Un fallimento deve indicare la propria evidenza: errore di parsing, ancora non risolta, import non valido, controllo non accessibile o testo inesatto.

## Una proiezione pubblica, diversi output {#one-public-projection-several-outputs}

Il pubblico predefinito è anonimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` applicano le regole di accesso prima di derivare gli output pubblici. L'albero proiettato fornisce i contenuti per HTML, testo di ricerca, mirror Markdown ed esportazioni per agenti. I dati pubblici di navigazione e layout devono utilizzare lo stesso corpus proiettato.

Un artefatto statico non effettua controlli d'identità al momento della richiesta. Chiunque riceva una build privilegiata può leggerne i file, inclusi gli shard di ricerca e le esportazioni Markdown. Mantieni gli artefatti pubblici e quelli privilegiati in confini di pubblicazione separati e ispeziona tutti i formati di output. Nascondere una voce di navigazione non costituisce una policy di accesso.

Pagefind crea un indice locale durante la build. Il browser recupera i moduli e gli shard pubblicati dall'host del sito; le query ordinarie non richiedono un SaaS di ricerca né un endpoint Titan. I log di hosting, le island personalizzate, le analytics e gli eventuali provider di ricerca aggiuntivi restano decisioni di privacy separate. Pagefind indicizza ogni documento sotto la sua locale canonica (ricorrendo al valore predefinito configurato solo quando omessa), emette indici dei titoli per locale (`lumen-titles.<tag>.<hash>.json`) e — quando il supporto ICU giapponese rileva confini non ambigui — genera una tabella di segmentazione giapponese verificata (`lumen-segments.ja.<hash>.json`) caricata su richiesta con verifica del digest. Sia i client di ricerca Worker che quelli inline utilizzano lo SHA-256 di `pagefind-entry.json` come tag di cache dei metadati, consentono 15 secondi di inattività / 90 secondi totali per trasferimento di file ed eseguono un nuovo tentativo con bypass della cache in caso di errori transitori di rete o 408/429/5xx; distribuisci insieme l'intera directory `pagefind/` e valida esplicitamente gli indici linguistici emessi.

Per un manuale ospitato su `/manual/`, punta un `LumenSearchDialog` personalizzato a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 memorizza le route in modo relativo rispetto all'indice e lascia a Pagefind la risoluzione del prefisso di distribuzione. Le sue voci pubbliche di `buildSearchIndex` includono il percorso completo del sito e rispettano `trailingSlash`. `LumenSearchDialog` accetta inoltre `describeResult` (abbinato a `resolveSearchSelection`) per validare le ancore dei capitoli pubblicati rispetto a un manifest e identificare il `contentLocale` del capitolo disponibile quando manca una traduzione, senza ulteriori richieste di rete.

## HTML statico e attivazione selettiva di React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` esporta `LumenShell`, le primitive del runtime delle island, i componenti di navigazione e ricerca. Le island condividono il context del provider React della shell. Il relativo trigger `load`, `idle`, `visible`, `interaction` o personalizzato `on<event>` controlla la tempistica di attivazione (le prop attraversano un confine JSON rigoroso limitato a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` e `64` livelli di annidamento). Il runtime preserva l'anteprima del server fino al commit della sua sostituzione; l'HTML sorgente rimane disponibile mentre il codice differito viene caricato. Durante il passaggio di consegne dell'anteprima, `replacePreview` verifica se il target del focus sostitutivo o uno qualsiasi dei suoi antenati sia disabilitato, nascosto, inerte o `aria-hidden="true"`, mantenendo il focus sul controllo dell'anteprima quando una sostituzione è nascosta alle tecnologie assistive.

Questo manuale fornisce un client valido per l'intero sito per intestazione, ricerca ed esempi. Per i progetti che utilizzano il layout e il client predefiniti, Lumen carica il client sulle pagine che contengono schede del documento, diagrammi o widget. Un manuale il cui unico controllo sia un gruppo `:::tabs` ottiene la navigazione da tastiera, mentre le pagine Markdown semplici nella stessa build non richiedono alcuno script client. Tutti i pannelli restano leggibili prima dell'attivazione. Durante l'hydration delle schede, un pannello che contiene già il focus della tastiera ha la priorità rispetto al frammento URL e propaga il proprio valore ai gruppi `syncKey` corrispondenti, mentre `LumenShell` rinvia la chiusura dei pannelli statici delle schede fino al termine di qualsiasi pressione attiva del puntatore in qualsiasi punto del documento, affinché i link sotto un gruppo di schede non si spostino sotto un clic.

Una island non è una sandbox di sicurezza. Il codice del suo componente attendibile dispone delle normali capacità della tua applicazione client. Il playground isolato QuickJS è un meccanismo di esecuzione separato con un confine differente. Non utilizzare il caricamento ritardato di una island come restrizione d'accesso.

Anche Mermaid rappresenta un carico di lavoro distinto nel browser: il suo motore vero e proprio converte il sorgente del diagramma in SVG dopo l'attivazione. Senza JavaScript, i lettori mantengono il fallback testuale sorgente. L'evidenziazione della sintassi, l'analisi Twoslash richiesta esplicitamente e la composizione HTML KaTeX possono avvenire durante la build. Queste operazioni hanno costi diversi e non dovrebbero essere accomunate nell'affermazione che ogni funzionalità sia statica.

### Rendering di un corpus esteso {#rendering-a-large-corpus}

A partire da Lumen 0.4.13, il renderer elabora quattro documenti alla volta per impostazione predefinita. Imposta
`renderConcurrency` in `lumen.config.ts` per scegliere un diverso intero positivo.
La scadenza di 30 secondi di una pagina inizia quando parte il suo rendering. Se una pagina
fallisce, Lumen annulla i rendering attivi e mantiene la generazione pubblicata
precedente. Le route e le voci del manifest seguono l'ordine del corpus anche quando una pagina
successiva termina prima. Il renderer cede il controllo tra una pagina e l'altra in modo che le anteprime React sospese
possano completare il caricamento durante una build parallela. Per build statiche che utilizzano un'unica
identità Prism immutabile, `externalSsrStyles: true`, `cacheSsrThemes: true`
(supportato da `createPrismSsrThemeScope()` da `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` e `compactCodeLines: true` deduplicano il CSS
comune e i wrapper di riga tra le pagine. Quando `externalSsrStyles: true` è attivo,
la build client mantiene insieme nel chunk iniziale (`$initial`) il bootstrap per il passaggio degli stili SSR e i suoi import statici,
così gli stili renderizzati dal server vengono adottati prima che le cache client condivise si inizializzino,
mentre gli esempi interattivi lazy continuano a essere suddivisi su richiesta. I consumatori programmatici racchiudono caricamento del corpus,
controlli e rendering in `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderer statico](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/lumen/src/ssg/ssg-engine.ts)

## Formati ed entry point di runtime {#formats-and-runtime-entry-points}

| Esigenza | Entry point pubblico o comando | Confine di integrazione |
| --- | --- | --- |
| Parsing o trasformazione di un documento | `@omnitron-dev/lumen-ast` | Albero tipizzato e trasformazioni di output |
| Evidenziazione o diagrammi nel browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carica la funzionalità specifica per il browser; evita un'importazione ampia orientata al server |
| Progetto statico | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configurazione di build, corpus, layout e deployment |
| UI condivisa e island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registra esplicitamente i componenti e il comportamento client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline solo per Node; sezioni cartacee e font selezionati |
| Accesso locale per agenti | `lumen mcp --stdio` | Proiezione anonima del corpus locale; contratto MCP solo per Node |
| Documenti live autenticati | `@omnitron-dev/titan-lumen` | Applicazione host, identità Netron ammessa, persistenza e policy |

L'esportazione PDF utilizza un vero compilatore Typst con font inclusi nel bundle e un sorgente in memoria. Non effettua alcuna ricerca nel registro dei pacchetti né tra i font dell'host. Espressioni matematiche non supportate o glifi mancanti causano un errore; i diagrammi mantengono il sorgente in questo output. Si tratta di un'esportazione documentale, non di uno screenshot del layout React del sito.

Titan-Lumen espone `LumenService`, la relativa module factory, il filtraggio degli accessi, il live editing con supporto alle revisioni e `LumenMcpAdapter` (consulta la [guida al modulo Titan-Lumen](../titan/modules/lumen.mdx)). I ruoli provengono dall'invocazione Netron ammessa. L'adapter MCP HTTP delega tramite l'handler Netron esistente dell'host; non istituisce un altro stack di autenticazione né un altro listener. La ricerca sui file locali è distinta dalla ricerca statica con Pagefind. Una knowledge base configurata opzionalmente aggiunge un'ulteriore dipendenza di recupero. L'attuale ricerca lato server accetta un'opzione `locale` ma non la applica a nessuna delle due sorgenti; non utilizzare questa opzione come filtro linguistico vincolante. Per correggere questo comportamento è necessario un contratto di filtraggio condiviso che venga applicato prima dei limiti sui risultati, incluso il recupero dalla knowledge base.

## Riprodurre il walkthrough {#reproduce-the-walkthrough}

In questo repository del sito web, il task Xec in `.xec/tasks/lumen-example.js` costruisce un corpus temporaneo di due documenti utilizzando gli export pubblici dei pacchetti. Esegue il parser reale, il grafo, i gate di link e ancore, la proiezione dell'audience, i serializzatori e il builder di Pagefind, quindi acquisisce i relativi risultati in `src/data/lumen-pipeline.json`.

Dalla root del repository del sito web dopo l'installazione bloccata delle dipendenze:

```bash
pnpm exec xec run check-lumen-example
```

La verifica confronta il risultato acquisito con l'SDK installato, includendo un link intenzionalmente interrotto e l'omissione della nota per il team dell'esempio dagli output pubblici. Il normale comando `pnpm build` include questa verifica. Usa `pnpm exec xec run update-lumen-example` per rigenerare la fixture ai fini della revisione. Si tratta di una verifica dimostrativa del sito web, non di un comando integrato aggiuntivo di Lumen. Il sito statico completo richiede comunque la propria build e la verifica nel browser.

## Esaminare l'implementazione {#review-the-implementation}

I principali confini dei sorgenti sono `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. I manifest dei pacchetti definiscono quali entry point sono pubblici. Leggi l'implementazione e i test per verificare il comportamento su cui fai affidamento; i nomi dei tipi esportati e i report di audit storici non garantiscono tale comportamento da soli.

## Vedi anche {#see-also}

- [Casi d'uso e responsabilità di deployment](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Comandi di authoring ed esportazione](./authoring.md)
- [Implementazione di questo sito web](./this-site.md)
