---
id: "it/lumen/architecture"
slug: "/it/docs/lumen/architecture"
title: "Architettura di Lumen"
description: "Segui un documento attraverso il parsing, la proiezione degli accessi, il rendering statico, la ricerca locale e l'attivazione nel browser."
locale: "it"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Architettura di Lumen {#lumen-architecture}

Lumen separa il significato del documento, la pubblicazione e il comportamento nel browser. Il compilatore produce un albero tipizzato; il corpus assegna l'identità del documento e risolve i riferimenti; il publisher emette gli artefatti per il pubblico selezionato. Componenti React attendibili rendono poi interattive le aree scelte. Questa separazione consente allo stesso documento di alimentare una pagina web, un client Markdown, un indice di ricerca o un PDF senza trattare il sorgente come un modulo applicativo.

## Esplora la pipeline {#explore-the-pipeline}

Scegli una fase in questo esempio Prism funzionante. I pannelli di parsing, risoluzione dei link, verifica, proiezione e pubblicazione mostrano i risultati acquisiti dalle API Lumen installate per un piccolo corpus fittizio. La fase **Attivazione** contiene un reale aggiornamento di stato React. La selezione della fase in sé non ricostruisce il sito né avvia un servizio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="it" />

La fase **Verifica** confronta un link valido con una destinazione mancante; **Proiezione** mostra perché rimuovere i contenuti riservati prima della pubblicazione è diverso dal nasconderli nel browser. **Rendering** permette di ispezionare l'HTML, il Markdown, i record di ricerca e l'indice per agenti. Il pannello del sorgente mostra il componente di esempio usato qui.

## Seguire un documento {#follow-a-document}

| Fase | Input | Output | Esecuzione |
| --- | --- | --- | --- |
| Parsing | Markdown/PDX e frontmatter | `LumenDocumentAst`, posizioni e diagnostica | Processo di build; le API di parsing sono utilizzabili anche in modo indipendente |
| Assemblaggio | Documenti analizzati e configurazione delle route | `CorpusGraph` con ID, route, ancore e relazioni dichiarate | Processo di build |
| Verifica | Grafo, alberi dei documenti e gate selezionati | Risultati nominali con errori o avvisi | CLI o integrazione personalizzata |
| Proiezione | Corpus più ruoli del pubblico | Documenti e sezioni consentiti, con metadati derivati | Prima del rendering pubblico, dell'indicizzazione e delle esportazioni |
| Pubblicazione | Documenti proiettati, layout attendibile e registro delle island | HTML, asset in bundle, file Pagefind, mirror Markdown ed esportazioni per agenti | Processo di build |
| Attivazione | HTML pubblicato, descrittori delle island e registro client | Componenti interattivi sotto `LumenShell` | Browser del lettore |

Le fasi descrivono le responsabilità, non la garanzia che ogni comando esegua tutti i gate. La [tabella delle verifiche](#what-checks-prove) chiarisce questa distinzione. L'attivazione nel browser non esegue nuovamente il parsing dell'intero corpus sorgente né avvia un servizio Titan.

## Un documento rappresenta dati; un componente è codice attendibile {#a-document-is-data-a-component-is-trusted-code}

L'entry point pubblico `@omnitron-dev/lumen-ast` esporta `parseDocument`, `parseDocumentSync`, nodi tipizzati e trasformazioni. Il parser accetta Markdown, direttive supportate e widget PDX letterali. Non esegue import MDX, espressioni JavaScript arbitrarie o espressioni per gestori di eventi presenti nel testo del documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget indica un componente nel registro attendibile del sito e gli passa dati serializzabili. La build ha bisogno di quel componente per produrre un'anteprima iniziale utile; il browser ha bisogno della registrazione corrispondente per associarvi il comportamento. Una registrazione mancante è un errore di integrazione, non un nuovo componente dedotto dal nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` è il wrapper di questo sito web attorno a `ComponentExample` di Lumen UI (`@omnitron-dev/lumen-ui/blocks`); non è un tag integrato di Lumen disponibile in ogni progetto. Il relativo sorgente e l'anteprima provengono dallo stesso modulo di esempio. Consulta [creazione dei contenuti](./authoring.md) per i dettagli su registrazione e visualizzazione del sorgente.

## Il grafo collega i documenti {#the-graph-connects-documents}

`CorpusGraph` memorizza ID dei documenti, percorsi sorgente, route di output, ancore dei titoli, oggetti matematici e relazioni. I link possono essere risolti tramite il grafo invece di affidarsi ai soli nomi di file. Gli archi di dipendenza espliciti partecipano all'ordinamento delle dipendenze; i normali link di navigazione possono formare cicli.

`lumen types --outDir generated` pubblica le union di ID dei documenti pubblici, route e ID di oggetti matematici. Le applicazioni possono utilizzare queste dichiarazioni dove è necessaria la verifica degli identificatori a compile-time. Ciò non tipizza automaticamente ogni link Markdown o ogni stringa arbitraria nel codice applicativo.

## Cosa dimostrano le verifiche {#what-checks-prove}

| Verifica | Evidenza implementata | Limite |
| --- | --- | --- |
| Parsing e assemblaggio delle route | Diagnostica sintattica; ID/route duplicati e route non valide vengono rifiutati | Un documento valido può comunque contenere un'affermazione errata |
| `linksGate` e `anchorsGate` | Le destinazioni interne e i frammenti vengono risolti nel corpus | Gli URL esterni e il comportamento HTTP in produzione richiedono verifiche separate |
| `codeDefaultsGate` | I valori predefiniti documentati selezionati vengono confrontati con le dichiarazioni TypeScript supportate, inclusi i file sorgente referenziati esplicitamente | Non può dedurre ogni valore predefinito a runtime o ogni ramo di configurazione |
| `undocumentedExportsGate` | I simboli dichiarati e gli export sorgente selezionati vengono confrontati con le evidenze nella documentazione | La menzione di un simbolo non dimostra la copertura comportamentale |
| `codeExamplesGate` | I blocchi di codice di primo livello vuoti vengono rifiutati | Non compila né esegue gli esempi |
| `mathKernelGate` | Integrità delle dipendenze/riferimenti matematici, rilevamento dei cicli e diagnostica delle traduzioni obsolete | Non è un assistente alla dimostrazione né un verificatore di teoremi |
| Un blocco `typescript twoslash` | Analisi tramite il language service TypeScript di quel blocco con le librerie standard incluse | Non esegue l'esempio né risolve le dipendenze del workspace di questo sito web |

`lumen check` esegue l'insieme di gate integrati e i gate personalizzati configurati; `--gates` ne seleziona un sottoinsieme. `lumen build` esegue i controlli di parsing/route, i controlli configurati su link/ancore e i gate personalizzati. Non esegue implicitamente l'intera suite `check`. Configura i link e le ancore non validi come `throw` quando la pubblicazione deve interrompersi in presenza di tali errori.

Questo repository aggiunge verifiche su sorgenti, import, route e browser per garantire le proprie promesse. Tali script fanno parte dell'integrazione del sito web, non sono funzionalità ereditate automaticamente da un nuovo progetto Lumen. Un fallimento dovrebbe indicare chiaramente la propria evidenza: errore di parsing, ancora non risolta, import non valido, controllo inaccessibile o testo impreciso.

## Una proiezione pubblica, più output {#one-public-projection-several-outputs}

Il pubblico predefinito è anonimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` applicano le regole di accesso prima di derivare gli output pubblici, ricostruendo `headers` dai titoli visibili e ricalcolando i titoli inferiti dal primo titolo visibile (o dall'ID del documento), così che le sezioni riservate non trapelino mai in `<title>`, `og:title`, `llms.txt` o `llms-full.txt`. L'albero proiettato fornisce il contenuto per HTML, testo di ricerca, mirror Markdown ed esportazioni per agenti (incluse le parti suddivise per lingua `llms-full/<locale>/NNNN.txt` quando è configurato `llmsFull: { mode: 'split', maxBytes }`). La navigazione pubblica e i dati di layout devono utilizzare lo stesso corpus proiettato.

Un artefatto statico non dispone di controlli di identità al momento della richiesta. Chiunque riceva una build privilegiata può leggerne i file, inclusi gli shard di ricerca e le esportazioni Markdown. Mantieni gli artefatti pubblici e quelli privilegiati in confini di pubblicazione separati e ispeziona tutti i formati di output. Nascondere una voce di navigazione non costituisce una politica di accesso.

Pagefind crea un indice locale durante la build. Il browser recupera i moduli e gli shard pubblicati dall'host del sito; le normali query non richiedono un servizio SaaS di ricerca né un endpoint Titan. I log di hosting, le island personalizzate, l'analytics e gli eventuali provider di ricerca aggiuntivi restano decisioni di privacy separate. Pagefind indicizza ciascun documento sotto il proprio locale canonico (ricorrendo al valore predefinito configurato solo quando omesso), emette indici dei titoli per locale (`lumen-titles.<tag>.<hash>.json`) e — quando il supporto ICU per il giapponese rileva confini non ambigui — emette una tabella verificata di segmentazione giapponese (`lumen-segments.ja.<hash>.json`) caricata su richiesta con verifica del digest. Sia il client di ricerca Worker sia quello inline usano lo SHA-256 di `pagefind-entry.json` come tag di cache per i metadati, consentono 15 secondi di inattività / 90 secondi totali per trasferimento di file ed eseguono un tentativo di ripetizione che bypassa la cache su errori transitori di rete/408/429/5xx; distribuisci insieme l'intera directory `pagefind/` e valida esplicitamente gli indici linguistici generati.

Per un manuale ospitato su `/manual/`, punta un `LumenSearchDialog` personalizzato a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 memorizza le route in modo relativo all'indice e lascia a Pagefind la risoluzione del prefisso di distribuzione. Le sue voci pubbliche di `buildSearchIndex` includono il percorso completo del sito e rispettano `trailingSlash`. `LumenSearchDialog` accetta inoltre `describeResult` (abbinato a `resolveSearchSelection`) per validare le ancore dei capitoli pubblicati rispetto a un manifest e identificare il `contentLocale` del capitolo disponibile quando manca una traduzione, senza ulteriori richieste di rete.

## HTML statico e attivazione selettiva di React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` esporta `LumenShell`, le primitive di runtime per le island, e i componenti di navigazione e ricerca. Le island condividono il contesto provider React della shell. Il relativo trigger `load`, `idle`, `visible`, `interaction` oppure `on<event>` personalizzato controlla la tempistica di attivazione (le prop attraversano un rigoroso confine JSON limitato a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` e `64` livelli di annidamento). Il runtime preserva l'anteprima lato server fino al commit della sua sostituzione; l'HTML sorgente rimane disponibile durante il caricamento del codice differito. Durante il passaggio di consegne dell'anteprima, `replacePreview` verifica se il target di focus sostitutivo o uno qualsiasi dei suoi antenati è disabilitato, nascosto, inerte o `aria-hidden="true"`, mantenendo il focus sul controllo dell'anteprima quando una sostituzione è nascosta alle tecnologie assistive.

Questo manuale fornisce un client a livello di sito per l'intestazione, la ricerca e gli esempi. Per i progetti che utilizzano il layout e il client predefiniti, Lumen carica il client nelle pagine che contengono schede del documento, diagrammi o widget. Un manuale il cui unico controllo è un gruppo `:::tabs` ottiene la navigazione da tastiera, mentre le semplici pagine Markdown nella stessa build non necessitano di alcuno script client. Tutti i pannelli rimangono leggibili prima dell'attivazione. Durante l'idratazione delle schede, un pannello che contiene già il focus della tastiera ha priorità rispetto al frammento URL e propaga il proprio valore ai gruppi `syncKey` corrispondenti, mentre `LumenShell` posticipa la chiusura dei pannelli statici delle schede finché qualsiasi pressione attiva del puntatore in qualsiasi punto del documento non termina, così che i link sotto un gruppo di schede non si spostino sotto un clic.

Un'island non è una sandbox di sicurezza. Il suo codice componente attendibile dispone delle normali capacità dell'applicazione client. Il playground QuickJS isolato è un meccanismo di esecuzione separato con un confine diverso. Non utilizzare il caricamento ritardato di un'island come restrizione di accesso.

Anche Mermaid è un carico di lavoro distinto nel browser: il suo motore effettivo converte il sorgente del diagramma in SVG dopo l'attivazione. Senza JavaScript, i lettori mantengono il fallback del sorgente. L'evidenziazione della sintassi, l'analisi Twoslash richiesta esplicitamente e la composizione HTML con KaTeX possono avvenire durante la build. Queste operazioni hanno costi diversi e non dovrebbero essere accomunate nell'affermazione che ogni funzionalità sia statica.

### Rendering di un corpus di grandi dimensioni {#rendering-a-large-corpus}

A partire da Lumen 0.4.13, il renderer elabora quattro documenti alla volta per impostazione predefinita. Impostare
`renderConcurrency` in `lumen.config.ts` per scegliere un altro numero intero
positivo. La scadenza di 30 secondi di una pagina inizia quando comincia il suo rendering. Se una pagina
fallisce, Lumen annulla i rendering attivi e mantiene la generazione pubblicata
precedente. Le rotte e le voci del manifest seguono l'ordine del corpus anche quando una pagina successiva
termina per prima. Il renderer cede il controllo tra una pagina e l'altra in modo che le anteprime React sospese
possano completare il caricamento durante una build parallela. Per le build statiche che utilizzano un'unica
identità Prism immutabile, `externalSsrStyles: true`, `cacheSsrThemes: true`
(supportato da `createPrismSsrThemeScope()` da `@omnitron-dev/prism/core`),
`singleClientStylesheet: true` e `compactCodeLines: true` deduplicano il CSS comune
e i wrapper delle righe tra le pagine. Quando `externalSsrStyles: true` è attivo,
la build client mantiene insieme il bootstrap del passaggio di consegne degli stili SSR e i relativi import statici
nel chunk iniziale (`$initial`) affinché gli stili renderizzati lato server vengano
adottati prima che le cache client condivise siano inizializzate, mentre gli esempi interattivi lazy continuano a essere suddivisi su richiesta. Le prove di generazione pubblicate in `.lumen-generation.json` ordinano i percorsi dell'inventario in modo deterministico indipendentemente dall'ordine di completamento dei rendering concorrenti. I consumer programmatici racchiudono il caricamento del corpus, i controlli e il rendering in `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderer statico](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Formati e punti di ingresso di runtime {#formats-and-runtime-entry-points}

| Esigenza | Punto di ingresso pubblico o comando | Confine di integrazione |
| --- | --- | --- |
| Analisi o trasformazione di un documento | `@omnitron-dev/lumen-ast` | Albero tipizzato e trasformazioni di output |
| Evidenziazione o diagrammi nel browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Caricare la funzionalità specifica per il browser; evitare import generici orientati al server |
| Progetto statico | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configurazione della build, corpus, layout e deployment |
| UI condivisa e island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registrare esplicitamente componenti e comportamento client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline solo per Node; sezioni cartacee e font selezionati |
| Accesso locale per agenti | `lumen mcp --stdio` | Proiezione anonima del corpus locale; contratto MCP solo per Node |
| Documenti live autenticati | `@omnitron-dev/titan-lumen` | Applicazione host, identità Netron ammessa, persistenza e policy |

L'esportazione PDF utilizza un vero compilatore Typst con font inclusi e un sorgente in memoria. Non effettua alcuna ricerca in registri di pacchetti o nei font dell'host. Espressioni matematiche non supportate o glifi mancanti causano un errore; i diagrammi mantengono il sorgente in questo output. Si tratta di un'esportazione del documento, non di uno screenshot del layout React del sito.

Titan-Lumen espone `LumenService`, la sua factory di modulo, il filtraggio degli accessi, la modifica live consapevole delle revisioni e `LumenMcpAdapter` (vedere la [guida al modulo Titan-Lumen](../titan/modules/lumen.mdx)). I ruoli provengono dall'invocazione Netron ammessa. L'adattatore MCP HTTP delega attraverso l'handler Netron esistente dell'host; non istituisce un altro stack di autenticazione o listener. La ricerca sui file locali è distinta dalla ricerca statica Pagefind. Una knowledge base opzionale configurata aggiunge un'ulteriore dipendenza di recupero. L'attuale ricerca lato server accetta un'opzione `locale` ma non la applica a nessuna delle due sorgenti; non utilizzare tale opzione come filtro linguistico forzato. Correggere questo comportamento richiede un contratto di filtraggio condiviso che venga applicato prima dei limiti sui risultati, incluso il recupero dalla knowledge base.

## Riprodurre la procedura guidata {#reproduce-the-walkthrough}

In questo repository del sito web, il task Xec in `.xec/tasks/lumen-example.js` costruisce un corpus temporaneo di due documenti utilizzando gli export pubblici dei pacchetti. Esegue il parser reale, il grafo, i gate di link/ancore, la proiezione dell'audience, i serializzatori e il builder Pagefind, quindi ne cattura i risultati in `src/data/lumen-pipeline.json`.

Dalla root del repository del sito web dopo l'installazione bloccata delle dipendenze:

```bash
pnpm exec xec run check-lumen-example
```

Il controllo confronta il risultato catturato con l'SDK installato, inclusi un link intenzionalmente interrotto e l'omissione della nota del team dell'esempio dagli output pubblici. Il normale `pnpm build` include questo controllo. Usare `pnpm exec xec run update-lumen-example` per rigenerare la fixture per la revisione. Si tratta di un controllo dimostrativo del sito web, non di un comando integrato aggiuntivo di Lumen. Il sito statico completo necessita comunque della propria build e della verifica nel browser.

## Esaminare l'implementazione {#review-the-implementation}

I principali confini dei sorgenti sono `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. I manifest dei pacchetti definiscono quali punti di ingresso siano pubblici. Leggere l'implementazione e i test per il comportamento su cui si fa affidamento; i nomi dei tipi esportati e i report di audit storici non attestano tale comportamento da soli.

## Vedere anche {#see-also}

- [Casi d'uso e responsabilità di deployment](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Comandi di authoring ed esportazione](./authoring.md)
- [L'implementazione di questo sito](./this-site.md)
