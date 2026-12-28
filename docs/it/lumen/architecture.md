---
id: "it/lumen/architecture"
slug: "/it/docs/lumen/architecture"
title: "Architettura di Lumen"
description: "Segui un documento attraverso parsing, proiezione degli accessi, rendering statico, ricerca locale e attivazione nel browser."
locale: "it"
canonicalId: "lumen/architecture"
canonicalSha256: "07df836c21569793"
---

# Architettura di Lumen {#lumen-architecture}

Lumen separa il significato del documento, la pubblicazione e il comportamento nel browser. Il compilatore produce un albero tipizzato; il corpus assegna l'identità del documento e risolve i riferimenti; il publisher emette gli artefatti per un pubblico selezionato. Componenti React attendibili rendono poi interattive le aree selezionate. Questa separazione consente allo stesso documento di alimentare una pagina web, un client Markdown, un indice di ricerca o un PDF senza trattare il sorgente come un modulo applicativo.

## Esplora la pipeline {#explore-the-pipeline}

Scegli una fase in questo esempio Prism funzionante. I pannelli di parsing, risoluzione dei link, verifica, proiezione e pubblicazione mostrano i risultati acquisiti dalle API Lumen installate per un piccolo corpus fittizio. La fase **Attivazione** contiene un reale aggiornamento di stato React. La selezione della fase di per sé non ricostruisce un sito né avvia un servizio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="it" />

La fase **Verifica** confronta un link accettato con un target mancante; **Proiezione** mostra perché rimuovere i contenuti riservati prima della pubblicazione è diverso dal nasconderli nel browser. **Render** consente di ispezionare HTML, Markdown, record di ricerca e l'indice per agenti. Il pannello dei sorgenti espone il componente di esempio usato qui.

## Segui un documento {#follow-a-document}

| Fase | Input | Output | Esecuzione |
| --- | --- | --- | --- |
| Parsing | Markdown/PDX e frontmatter | `LumenDocumentAst`, posizioni e diagnostica | Processo di build; le API di parsing sono utilizzabili anche in modo indipendente |
| Assemblaggio | Documenti analizzati e configurazione delle rotte | `CorpusGraph` con ID, rotte, ancore e relazioni dichiarate | Processo di build |
| Verifica | Grafo, alberi dei documenti e gate selezionati | Risultati nominati con errori o avvisi | CLI o la propria integrazione |
| Proiezione | Corpus più ruoli del pubblico | Documenti e sezioni consentiti, con metadati derivati | Prima del rendering pubblico, dell'indicizzazione e delle esportazioni |
| Pubblicazione | Documenti proiettati, layout attendibile e registro delle island | HTML, asset in bundle, file Pagefind, mirror Markdown ed esportazioni per agenti | Processo di build |
| Attivazione | HTML pubblicato, descrittori delle island e registro client | Componenti interattivi sotto `LumenShell` | Browser del lettore |

Le fasi descrivono responsabilità, non la promessa che ogni comando esegua ogni gate. La [tabella di verifica](#what-checks-prove) spiega questa distinzione. L'attivazione nel browser non riesegue il parsing dell'intero corpus sorgente né avvia un servizio Titan.

## Un documento è dato; un componente è codice attendibile {#a-document-is-data-a-component-is-trusted-code}

L'entry point pubblico `@omnitron-dev/lumen-ast` esporta `parseDocument`, `parseDocumentSync`, nodi tipizzati e trasformazioni. Il parser accetta Markdown, direttive supportate e widget PDX letterali. Non esegue import MDX, espressioni JavaScript arbitrarie o espressioni di gestori di eventi dal testo del documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget nomina un componente nel registro attendibile del sito e passa dati serializzabili. La build ha bisogno di quel componente per produrre un'anteprima iniziale utile; il browser ha bisogno della registrazione corrispondente per collegarne il comportamento. Una registrazione mancante è un errore di integrazione, non un nuovo componente inferito dal suo nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` è il wrapper di questo sito attorno a `ComponentExample` di Prism; non è un tag Lumen integrato disponibile in ogni progetto. Il suo sorgente e la sua anteprima provengono dallo stesso modulo di esempio. Vedi [creazione dei contenuti](./authoring.md) per i dettagli su registrazione e visualizzazione del sorgente.

## Il grafo collega i documenti {#the-graph-connects-documents}

`CorpusGraph` memorizza ID dei documenti, percorsi sorgente, rotte di output, ancore dei titoli, oggetti matematici e relazioni. I link possono essere risolti tramite il grafo invece di affidarsi ai soli nomi di file. Gli archi di dipendenza espliciti partecipano all'ordinamento delle dipendenze; i normali link di navigazione possono formare cicli.

`lumen types --outDir generated` pubblica unioni di ID dei documenti pubblici, rotte e ID degli oggetti matematici. Le applicazioni possono utilizzare queste dichiarazioni dove necessitano di controllo degli identificatori a tempo di compilazione. Ciò non tipizza automaticamente ogni link Markdown né ogni stringa arbitraria nel codice applicativo.

## Cosa dimostrano i controlli {#what-checks-prove}

| Controllo | Evidenza implementata | Limite |
| --- | --- | --- |
| Parsing e assemblaggio delle rotte | Diagnostica sintattica; ID/rotte duplicati e rotte non valide vengono rifiutati | Un documento valido può comunque contenere un'affermazione errata |
| `linksGate` e `anchorsGate` | I target interni e i frammenti si risolvono nel corpus | Gli URL esterni e il comportamento HTTP in produzione richiedono controlli separati |
| `codeDefaultsGate` | I valori predefiniti documentati selezionati vengono confrontati con le dichiarazioni TypeScript supportate, inclusi i file sorgente referenziati esplicitamente | Non può inferire ogni valore predefinito a runtime o ramo di configurazione |
| `undocumentedExportsGate` | I simboli dichiarati e gli export sorgente selezionati vengono confrontati con le evidenze nella documentazione | La menzione di un simbolo non stabilisce la copertura comportamentale |
| `codeExamplesGate` | I blocchi di codice di primo livello vuoti vengono rifiutati | Non compila né esegue gli esempi |
| `mathKernelGate` | Integrità delle dipendenze/riferimenti matematici, controlli sui cicli e diagnostica sulle traduzioni obsolete | Non è un assistente alla dimostrazione né un verificatore di teoremi |
| Un blocco `typescript twoslash` | Analisi del language service TypeScript su quel blocco con le librerie standard incluse | Non esegue l'esempio né risolve le dipendenze del workspace di questo sito web |

`lumen check` esegue il set di gate integrato e i gate personalizzati configurati; `--gates` seleziona un sottoinsieme. `lumen build` esegue i controlli di parsing/rotte, i controlli configurati su link/ancore e i gate personalizzati. Non esegue implicitamente l'intera suite `check`. Configura i link e le ancore interrotte come `throw` quando la pubblicazione deve interrompersi su tali errori.

Questo repository aggiunge controlli su sorgenti, import, rotte e browser per coprire le proprie garanzie. Questi script fanno parte dell'integrazione del sito web, non sono funzionalità ereditate automaticamente da un nuovo progetto Lumen. Un fallimento dovrebbe indicare la propria evidenza: errore di parsing, ancora non risolta, import non valido, controllo non accessibile o testo impreciso.

## Una proiezione pubblica, più output {#one-public-projection-several-outputs}

Il pubblico predefinito è anonimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` applicano le regole di accesso prima di derivare gli output pubblici. L'albero proiettato fornisce i contenuti per HTML, testo di ricerca, mirror Markdown ed esportazioni per agenti. I dati pubblici di navigazione e layout devono utilizzare lo stesso corpus proiettato.

Un artefatto statico non effettua alcun controllo d'identità al momento della richiesta. Chiunque riceva una build privilegiata può leggerne i file, inclusi gli shard di ricerca e le esportazioni Markdown. Mantieni gli artefatti pubblici e quelli privilegiati in confini di pubblicazione separati e ispeziona tutti i formati di output. Nascondere una voce di navigazione non è una politica di accesso.

Pagefind crea un indice locale durante la build. Il browser recupera i suoi moduli e shard pubblicati dall'host del sito; le query ordinarie non richiedono un SaaS di ricerca né un endpoint Titan. I log del tuo hosting, le island personalizzate, gli strumenti di analytics e gli eventuali provider di ricerca aggiuntivi restano decisioni di privacy separate. Pagefind indicizza ciascun documento sotto il proprio locale canonico (ricorrendo al valore predefinito configurato solo quando omesso), emette indici dei titoli per singolo locale (`lumen-titles.<tag>.<hash>.json`) e — quando il supporto ICU per il giapponese rileva confini non ambigui — emette una tabella di segmentazione giapponese verificata (`lumen-segments.ja.<hash>.json`) caricata su richiesta con verifica del digest. Sia il client di ricerca su Worker sia quello inline usano lo SHA-256 di `pagefind-entry.json` come tag della cache dei metadati, consentono 15 secondi di inattività / 90 secondi totali per trasferimento di file ed eseguono un tentativo di ripetizione con bypass della cache in caso di errori transitori di rete/408/429/5xx; distribuisci l'intera directory `pagefind/` insieme e valida esplicitamente gli indici linguistici emessi.

Per un manuale ospitato su `/manual/`, punta un `LumenSearchDialog` personalizzato a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 memorizza le rotte relative all'indice e lascia a Pagefind il compito di risolvere il prefisso di distribuzione. Le sue voci pubbliche `buildSearchIndex` includono il percorso completo del sito e rispettano `trailingSlash`.

## HTML statico e attivazione selettiva di React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` esporta `LumenShell`, le primitive runtime delle island e i componenti di navigazione e ricerca. Le island condividono il contesto provider React della shell. Il loro trigger `load`, `idle`, `visible`, `interaction` o personalizzato `on<event>` controlla la tempistica di attivazione (le prop attraversano un confine JSON rigoroso limitato a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` e `64` livelli di annidamento). Il runtime preserva l'anteprima generata dal server finché la sua sostituzione non viene applicata; l'HTML sorgente rimane disponibile mentre il codice differito viene caricato.

Questo manuale fornisce un client a livello di sito per header, ricerca ed esempi. Per i progetti che usano il layout e il client predefiniti, Lumen carica il client sulle pagine che contengono schede del documento, diagrammi o widget. Un manuale il cui unico controllo è un gruppo `:::tabs` ottiene la navigazione da tastiera, e le pagine Markdown semplici nella stessa build non richiedono alcuno script client. Tutti i pannelli restano leggibili prima dell'attivazione. Durante l'idratazione delle schede, un pannello che contiene già il focus da tastiera ha la priorità sul frammento URL e propaga il proprio valore ai gruppi `syncKey` corrispondenti, mentre `LumenShell` rimanda la compressione dei pannelli statici delle schede finché qualsiasi pressione attiva del puntatore in qualunque punto del documento non termina, in modo che i link sotto un gruppo di schede non si spostino durante un clic.

Una island non è una sandbox di sicurezza. Il suo codice componente attendibile ha le normali capacità della tua applicazione client. Il playground QuickJS isolato è un meccanismo di esecuzione separato con un confine diverso. Non utilizzare il caricamento ritardato di una island come restrizione di accesso.

Anche Mermaid è un carico di lavoro distinto nel browser: il suo motore effettivo converte il sorgente del diagramma in SVG dopo l'attivazione. Senza JavaScript, i lettori mantengono il fallback del sorgente. Evidenziazione della sintassi, analisi Twoslash richiesta esplicitamente e composizione HTML con KaTeX possono avvenire durante la build. Queste operazioni hanno costi diversi e non dovrebbero essere accomunate nell'affermazione che ogni funzionalità sia statica.

### Rendering di un corpus di grandi dimensioni {#rendering-a-large-corpus}

A partire da Lumen 0.4.13, il renderer elabora quattro documenti alla volta per impostazione predefinita. Imposta `renderConcurrency` in `lumen.config.ts` per scegliere un diverso intero positivo. La scadenza di 30 secondi di una pagina inizia quando comincia il suo rendering. Se una pagina fallisce, Lumen annulla i rendering attivi e mantiene la precedente generazione pubblicata. Le rotte e le voci del manifest seguono l'ordine del corpus anche quando una pagina successiva termina prima. Il renderer cede il controllo tra una pagina e l'altra in modo che le anteprime React sospese possano completare il caricamento durante una build parallela. Per le build statiche che usano una singola identità Prism immutabile, `externalSsrStyles: true`, `cacheSsrThemes: true` (supportato da `createPrismSsrThemeScope()` da `@omnitron-dev/prism/core`), `singleClientStylesheet: true` e `compactCodeLines: true` deduplicano il CSS comune e i wrapper delle righe tra le pagine. I consumer programmatici racchiudono caricamento del corpus, controlli e rendering in `withLumenProject(root, async ({ config, build }) => { ... })`. [Renderer statico](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formati e punti di ingresso runtime {#formats-and-runtime-entry-points}

| Esigenza | Punto di ingresso pubblico o comando | Confine di integrazione |
| --- | --- | --- |
| Analizzare o trasformare un documento | `@omnitron-dev/lumen-ast` | Albero tipizzato e trasformazioni dell'output |
| Evidenziazione nel browser o diagrammi | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carica la specifica funzionalità browser; evita un'importazione generica orientata al server |
| Progetto statico | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configurazione di build, corpus, layout e deployment |
| UI condivisa e island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registra esplicitamente i componenti e il comportamento client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline solo per Node; sezioni cartacee e font selezionati |
| Accesso locale per agenti | `lumen mcp --stdio` | Proiezione anonima del corpus locale; contratto MCP solo per Node |
| Documenti live autenticati | `@omnitron-dev/titan-lumen` | Applicazione host, identità Netron ammessa, persistenza e policy |

L'esportazione PDF utilizza un compilatore Typst reale con font integrati e una sorgente in memoria. Non effettua ricerche nei registry dei pacchetti né tra i font dell'host. Espressioni matematiche non supportate o glifi mancanti causano un errore; i diagrammi mantengono il sorgente in questo output. Si tratta di un'esportazione di documento, non di uno screenshot del layout React del sito.

Titan-Lumen espone `LumenService`, la relativa module factory, il filtraggio degli accessi, il live editing consapevole delle revisioni e `LumenMcpAdapter` (vedi la [guida al modulo Titan-Lumen](../titan/modules/lumen.mdx)). I ruoli provengono dall'invocazione Netron ammessa. L'adattatore HTTP MCP delega tramite l'handler Netron esistente dell'host; non istituisce un altro stack di autenticazione né un altro listener. La ricerca locale su file è distinta dalla ricerca statica Pagefind. Una knowledge base opzionale configurata aggiunge un'ulteriore dipendenza di retrieval. L'attuale ricerca lato server accetta un'opzione `locale` ma non la applica a nessuna delle due sorgenti; non utilizzare questa opzione come filtro linguistico forzato. Correggere questo comportamento richiede un contratto di filtraggio condiviso applicato prima dei limiti sui risultati, incluso il retrieval dalla knowledge base.

## Riprodurre la procedura guidata {#reproduce-the-walkthrough}

In questo repository del sito web, il task Xec in `.xec/tasks/lumen-example.js` costruisce un corpus temporaneo di due documenti utilizzando gli export pubblici dei pacchetti. Esegue il parser reale, il grafo, i gate di link e ancore, la proiezione per audience, i serializzatori e il builder Pagefind, quindi acquisisce i relativi risultati in `src/data/lumen-pipeline.json`.

Dalla root del repository del sito web dopo l'installazione frozen delle dipendenze:

```bash
pnpm exec xec run check-lumen-example
```

La verifica confronta il risultato acquisito con l'SDK installato, includendo un link intenzionalmente interrotto e l'omissione della nota del team dell'esempio dagli output pubblici. Il normale `pnpm build` include questa verifica. Usa `pnpm exec xec run update-lumen-example` per rigenerare la fixture per la revisione. Questa è una verifica dimostrativa del sito web, non un comando integrato aggiuntivo di Lumen. Il sito statico completo necessita comunque della propria build e della verifica nel browser.

## Esaminare l'implementazione {#review-the-implementation}

I principali confini dei sorgenti sono `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. I manifest dei pacchetti definiscono quali punti di ingresso sono pubblici. Leggi l'implementazione e i test per verificare il comportamento su cui fai affidamento; i nomi dei tipi esportati e i report di audit storici non garantiscono tale comportamento da soli.

## Vedi anche {#see-also}

- [Casi d'uso e responsabilità di deployment](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Comandi di authoring ed esportazione](./authoring.md)
- [Implementazione di questo sito web](./this-site.md)
