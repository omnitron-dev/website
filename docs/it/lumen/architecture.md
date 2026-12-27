---
id: "it/lumen/architecture"
slug: "/it/docs/lumen/architecture"
title: "Architettura di Lumen"
description: "Segui un documento attraverso parsing, proiezione degli accessi, rendering statico, ricerca locale e attivazione nel browser."
locale: "it"
canonicalId: "lumen/architecture"
canonicalSha256: "adeac2dc5c5c9a84"
---

# Architettura di Lumen {#lumen-architecture}

Lumen separa il significato del documento, la pubblicazione e il comportamento nel browser. Il compilatore produce un albero tipizzato; il corpus assegna l'identità dei documenti e risolve i riferimenti; il publisher emette gli artefatti per il pubblico selezionato. Componenti React attendibili rendono poi interattive le regioni selezionate. Questa separazione consente allo stesso documento di alimentare una pagina web, un client Markdown, un indice di ricerca o un PDF senza trattare il sorgente come un modulo applicativo.

## Esplora la pipeline {#explore-the-pipeline}

Scegli una fase in questo esempio Prism funzionante. I pannelli di parsing, risoluzione dei link, verifica, proiezione e pubblicazione mostrano i risultati acquisiti dalle API Lumen installate per un piccolo corpus fittizio. La fase **Activate** contiene un reale aggiornamento dello stato React. La selezione della fase di per sé non ricostruisce un sito né avvia un servizio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="it" />

La fase **Verify** confronta un link accettato con un target mancante; **Project** mostra perché rimuovere i contenuti riservati prima della pubblicazione è diverso dal nasconderli nel browser. **Render** ti permette di ispezionare HTML, Markdown, record di ricerca e l'indice per agenti. Il pannello del sorgente espone il componente di esempio usato qui.

## Segui un documento {#follow-a-document}

| Fase | Input | Output | Dove viene eseguita |
| --- | --- | --- | --- |
| Parsing | Markdown/PDX e frontmatter | `LumenDocumentAst`, posizioni e diagnostica | Processo di build; le API di parsing sono utilizzabili anche in modo indipendente |
| Assemblaggio | Documenti parsati e configurazione delle rotte | `CorpusGraph` con ID, rotte, ancore e relazioni dichiarate | Processo di build |
| Verifica | Grafo, alberi dei documenti e gate selezionati | Risultati nominali con errori o avvisi | CLI o integrazione personalizzata |
| Proiezione | Corpus più ruoli del pubblico | Documenti e sezioni consentiti, con metadati derivati | Prima del rendering pubblico, dell'indicizzazione e delle esportazioni |
| Pubblicazione | Documenti proiettati, layout attendibile e registro delle island | HTML, asset in bundle, file Pagefind, mirror Markdown ed esportazioni per agenti | Processo di build |
| Attivazione | HTML pubblicato, descrittori delle island e registro client | Componenti interattivi sotto `LumenShell` | Browser del lettore |

Le fasi descrivono le responsabilità, non la promessa che ogni comando esegua ogni gate. La [tabella di verifica](#what-checks-prove) chiarisce questa distinzione. L'attivazione nel browser non riesegue il parsing dell'intero corpus sorgente né avvia un servizio Titan.

## Un documento è dato; un componente è codice attendibile {#a-document-is-data-a-component-is-trusted-code}

L'entry point pubblico `@omnitron-dev/lumen-ast` esporta `parseDocument`, `parseDocumentSync`, nodi tipizzati e trasformazioni. Il parser accetta Markdown, direttive supportate e widget PDX letterali. Non esegue import MDX, espressioni JavaScript arbitrarie né espressioni di event-handler provenienti dal testo del documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget nomina un componente nel registro attendibile del sito e passa dati serializzabili. La build ha bisogno di quel componente per produrre un'anteprima iniziale utile; il browser ha bisogno della registrazione corrispondente per collegare il comportamento. Una registrazione mancante è un errore di integrazione, non un nuovo componente inferito dal suo nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` è il wrapper di questo sito web attorno a `ComponentExample` di Prism; non è un tag Lumen predefinito disponibile in ogni progetto. Il suo sorgente e la sua anteprima provengono dallo stesso modulo di esempio. Consulta [redazione dei contenuti](./authoring.md) per i dettagli sulla registrazione e sulla visualizzazione del sorgente.

## Il grafo collega i documenti {#the-graph-connects-documents}

`CorpusGraph` memorizza ID dei documenti, percorsi sorgente, rotte di output, ancore delle intestazioni, oggetti matematici e relazioni. I link possono risolversi tramite il grafo invece di affidarsi ai soli nomi di file. Gli archi di dipendenza espliciti partecipano all'ordinamento delle dipendenze; i normali link di navigazione possono formare cicli.

`lumen types --outDir generated` pubblica unioni di ID pubblici dei documenti, rotte e ID di oggetti matematici. Le applicazioni possono utilizzare queste dichiarazioni dove necessitano di controlli sugli identificatori in fase di compilazione. Questo non tipizza automaticamente ogni link Markdown o ogni stringa arbitraria nel codice applicativo.

## Cosa dimostrano i controlli {#what-checks-prove}

| Controllo | Evidenza implementata | Limite |
| --- | --- | --- |
| Parsing e assemblaggio delle rotte | Diagnostica sintattica; ID/rotte duplicati e rotte non valide vengono rifiutati | Un documento valido può comunque contenere un'affermazione errata |
| `linksGate` e `anchorsGate` | Target interni e frammenti si risolvono nel corpus | Gli URL esterni e il comportamento HTTP in produzione richiedono controlli separati |
| `codeDefaultsGate` | I valori predefiniti documentati selezionati vengono confrontati con le dichiarazioni TypeScript supportate, inclusi i file sorgente referenziati esplicitamente | Non può inferire ogni valore predefinito a runtime o ogni ramo di configurazione |
| `undocumentedExportsGate` | I simboli dichiarati e gli export sorgente selezionati vengono confrontati con le evidenze nella documentazione | La menzione di un simbolo non garantisce la copertura comportamentale |
| `codeExamplesGate` | I blocchi di codice top-level vuoti vengono rifiutati | Non compila né esegue gli esempi |
| `mathKernelGate` | Integrità di dipendenze e riferimenti matematici, controlli sui cicli e diagnostica per traduzioni obsolete | Non è un proof assistant né un verificatore di teoremi |
| Un blocco `typescript twoslash` | Analisi del language service TypeScript di quel blocco con le librerie standard incluse nel pacchetto | Non esegue l'esempio né risolve le dipendenze del workspace di questo sito web |

`lumen check` esegue il set di gate integrato e i gate personalizzati configurati; `--gates` seleziona un sottoinsieme. `lumen build` esegue i controlli di parsing/rotte, i controlli configurati su link/ancore e i gate personalizzati. Non esegue implicitamente l'intera suite `check`. Configura link e ancore interrotti come `throw` quando la pubblicazione deve arrestarsi in presenza di tali errori.

Questo repository aggiunge controlli su sorgenti, import, rotte e browser per coprire le proprie garanzie. Tali script sono integrazioni specifiche del sito web, non funzionalità ereditate automaticamente da un nuovo progetto Lumen. Un fallimento deve indicare la propria evidenza: errore di parsing, ancora non risolta, import non valido, controllo non accessibile o prosa imprecisa.

## Una proiezione pubblica, più output {#one-public-projection-several-outputs}

Il pubblico predefinito è anonimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` applicano le regole di accesso prima di derivare gli output pubblici. L'albero proiettato fornisce i contenuti per HTML, testo di ricerca, mirror Markdown ed esportazioni per agenti. I dati pubblici di navigazione e layout devono usare lo stesso corpus proiettato.

Un artefatto statico non dispone di controlli di identità al momento della richiesta. Chiunque riceva una build privilegiata può leggerne i file, inclusi gli shard di ricerca e le esportazioni Markdown. Mantieni gli artefatti pubblici e quelli privilegiati in confini di pubblicazione separati e ispeziona tutti i formati di output. Nascondere una voce di navigazione non è una policy di accesso.

Pagefind crea un indice locale durante la build. Il browser recupera i moduli e gli shard pubblicati dall'host del sito; le query ordinarie non richiedono un SaaS di ricerca né un endpoint Titan. I log del tuo hosting, le island personalizzate, gli analytics e i provider di ricerca aggiuntivi restano decisioni di privacy separate. Pagefind indicizza ogni documento sotto la propria locale canonica (ricorrendo al valore predefinito configurato solo quando omessa), emette indici dei titoli per locale (`lumen-titles.<tag>.<hash>.json`) e — quando il supporto ICU giapponese rileva confini non ambigui — emette una tabella verificata di segmentazione giapponese (`lumen-segments.ja.<hash>.json`) caricata su richiesta con verifica del digest. Sia i client di ricerca Worker che quelli inline usano lo SHA-256 di `pagefind-entry.json` come tag di cache per i metadati, consentono 15 secondi di inattività / 90 secondi totali per trasferimento di file ed eseguono un nuovo tentativo con bypass della cache su errori transitori di rete/408/429/5xx; distribuisci insieme l'intera directory `pagefind/` e convalida esplicitamente gli indici linguistici emessi.

Per un manuale ospitato su `/manual/`, indirizza un `LumenSearchDialog` personalizzato verso `/manual/pagefind/pagefind.js`. Lumen 0.4.13 memorizza le rotte relative all'indice e lascia a Pagefind la risoluzione del prefisso di deployment. Le voci pubbliche di `buildSearchIndex` includono il percorso completo del sito e rispettano `trailingSlash`.

## HTML statico e attivazione React selettiva {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` esporta `LumenShell`, primitive runtime per le island, componenti di navigazione e ricerca. Le island condividono il contesto provider React della shell. Il loro trigger `load`, `idle`, `visible` o `interaction` controlla la tempistica di attivazione. Il runtime preserva l'anteprima del server fino al commit della sostituzione; l'HTML sorgente resta disponibile mentre il codice differito viene caricato.

Questo manuale fornisce un client valido per l'intero sito per intestazione, ricerca ed esempi. Per i progetti che usano il layout e il client predefiniti, Lumen carica il client sulle pagine che contengono schede del documento, diagrammi o widget. Un manuale il cui unico controllo è un gruppo `:::tabs` ottiene la navigazione da tastiera, mentre le pagine Markdown semplici nella stessa build non necessitano di alcuno script client. Tutti i pannelli restano leggibili prima dell'attivazione. Durante l'idratazione delle schede, un pannello che contiene già il focus da tastiera ha la priorità sul frammento URL e propaga il proprio valore ai gruppi `syncKey` corrispondenti, mentre `LumenShell` rinvia la chiusura dei pannelli di schede statici fino al termine di qualsiasi pressione attiva del puntatore in qualunque punto del documento, affinché i link sotto un gruppo di schede non si spostino sotto un clic.

Un'island non è una sandbox di sicurezza. Il suo codice componente attendibile ha le normali capacità della tua applicazione client. Il playground QuickJS isolato è un meccanismo di esecuzione separato con un confine diverso. Non usare il caricamento ritardato di un'island come restrizione di accesso.

Anche Mermaid è un carico di lavoro distinto nel browser: il suo motore vero e proprio converte il sorgente del diagramma in SVG dopo l'attivazione. Senza JavaScript, i lettori mantengono il fallback testuale del sorgente. L'evidenziazione della sintassi, l'analisi Twoslash richiesta esplicitamente e la composizione tipografica HTML KaTeX possono avvenire durante la build. Queste operazioni hanno costi diversi e non dovrebbero essere raggruppate nell'affermazione che ogni funzionalità è statica.

### Rendering di un corpus di grandi dimensioni {#rendering-a-large-corpus}

A partire da Lumen 0.4.13, il renderer elabora quattro documenti alla volta per impostazione predefinita. Imposta `renderConcurrency` in `lumen.config.ts` per scegliere un diverso intero positivo. La scadenza di 30 secondi di una pagina inizia quando parte il relativo rendering. Se una pagina fallisce, Lumen annulla i rendering attivi e mantiene la generazione pubblicata precedente. Le rotte e le voci del manifest seguono l'ordine del corpus anche quando una pagina successiva termina prima. Il renderer cede il controllo tra una pagina e l'altra in modo che le anteprime React sospese possano completare il caricamento durante una build parallela. Per build statiche che usano un'unica identità Prism immutabile, `externalSsrStyles: true`, `cacheSsrThemes: true` (supportato da `createPrismSsrThemeScope()` di `@omnitron-dev/prism/core`), `singleClientStylesheet: true` e `compactCodeLines: true` deduplicano il CSS comune e i wrapper di riga tra le pagine. I consumer programmatici racchiudono il caricamento del corpus, i controlli e il rendering in `withLumenProject(root, async ({ config, build }) => { ... })`.
[Renderer statico](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## Formati e punti di ingresso di runtime {#formats-and-runtime-entry-points}

| Esigenza | Punto di ingresso pubblico o comando | Confine di integrazione |
| --- | --- | --- |
| Analizzare o trasformare un documento | `@omnitron-dev/lumen-ast` | Albero tipizzato e trasformazioni di output |
| Evidenziazione o diagrammi nel browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Caricare la funzionalità specifica per il browser; evitare un'importazione ampia orientata al server |
| Progetto statico | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configurazione di build, corpus, layout e deployment |
| UI condivisa e isole | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registrare esplicitamente componenti e comportamento lato client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline solo per Node; sezioni cartacee e font selezionati |
| Accesso locale per agenti | `lumen mcp --stdio` | Proiezione locale anonima del corpus; contratto MCP solo per Node |
| Documenti live autenticati | `@omnitron-dev/titan-lumen` | Applicazione host, identità Netron ammessa, persistenza e policy |

L'esportazione in PDF utilizza un vero compilatore Typst con font inclusi nel bundle e un sorgente in memoria. Non effettua ricerche su registri di pacchetti né sui font dell'host. Espressioni matematiche non supportate o glifi mancanti causano un errore; in questo output i diagrammi mantengono il proprio codice sorgente. Si tratta di un'esportazione di documento, non di uno screenshot del layout React del sito.

Titan-Lumen espone `LumenService`, la sua factory di modulo, il filtro degli accessi, la modifica live consapevole delle revisioni e `LumenMcpAdapter` (vedere la [guida al modulo Titan-Lumen](../titan/modules/lumen.mdx)). I ruoli provengono dall'invocazione Netron ammessa. L'adattatore MCP HTTP delega tramite il gestore Netron esistente dell'host; non istanzia un altro stack di autenticazione né un altro listener. La ricerca su file locali è distinta dalla ricerca statica con Pagefind. Una base di conoscenza opzionale configurata aggiunge un'ulteriore dipendenza di recupero. L'attuale ricerca lato server accetta un'opzione `locale`, ma non la applica a nessuna delle due sorgenti; non utilizzare questa opzione come filtro linguistico forzato. Correggere questo comportamento richiede un contratto di filtraggio condiviso applicato prima dei limiti sui risultati, incluso il recupero dalla base di conoscenza.

## Riprodurre la procedura guidata {#reproduce-the-walkthrough}

In questo repository del sito web, il task Xec in `.xec/tasks/lumen-example.js` costruisce un corpus temporaneo di due documenti utilizzando gli export pubblici dei pacchetti. Esegue il parser reale, il grafo, i gate di controllo per link e ancore, la proiezione per audience, i serializzatori e il builder di Pagefind, quindi salva i relativi risultati in `src/data/lumen-pipeline.json`.

Dalla root del repository del sito web dopo l'installazione bloccata delle dipendenze:

```bash
pnpm exec xec run check-lumen-example
```

La verifica confronta il risultato acquisito con l'SDK installato, includendo un link intenzionalmente interrotto e l'omissione della nota del team presente nell'esempio dagli output pubblici. Il normale `pnpm build` include questa verifica. Utilizzare `pnpm exec xec run update-lumen-example` per rigenerare la fixture ai fini della revisione. Si tratta di una verifica dimostrativa del sito web, non di un comando integrato aggiuntivo di Lumen. Il sito statico completo richiede comunque la propria build e la verifica nel browser.

## Esaminare l'implementazione {#review-the-implementation}

I principali confini dei sorgenti sono `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. I manifest dei pacchetti definiscono quali punti di ingresso siano pubblici. Leggere l'implementazione e i test per il comportamento su cui si fa affidamento; i nomi dei tipi esportati e i report di audit storici non garantiscono tale comportamento da soli.

## Vedere anche {#see-also}

- [Casi d'uso e responsabilità di deployment](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Comandi di authoring ed esportazione](./authoring.md)
- [Implementazione di questo sito web](./this-site.md)
