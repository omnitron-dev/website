---
id: "it/lumen/architecture"
slug: "/it/docs/lumen/architecture"
title: "Architettura di Lumen"
description: "Segui un documento attraverso parsing, proiezione degli accessi, rendering statico, ricerca locale e attivazione nel browser."
locale: "it"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Architettura di Lumen {#lumen-architecture}

Lumen separa il significato del documento, la pubblicazione e il comportamento nel browser. Il compilatore produce un albero tipizzato; il corpus assegna l'identità del documento e risolve i riferimenti; il publisher emette gli artefatti per il pubblico selezionato. Componenti React attendibili rendono poi interattive le aree selezionate. Questa separazione permette allo stesso documento di alimentare una pagina web, un client Markdown, un indice di ricerca o un PDF senza trattare il sorgente come un modulo applicativo.

## Esplora la pipeline {#explore-the-pipeline}

Scegli una fase in questo esempio funzionante di Prism. I pannelli di parsing, risoluzione dei collegamenti, verifica, proiezione e pubblicazione mostrano i risultati acquisiti dalle API di Lumen installate per un piccolo corpus fittizio. La fase **Activate** contiene un aggiornamento reale dello stato React. La selezione della fase in sé non ricostruisce un sito né avvia un servizio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="it" />

La fase **Verify** confronta un collegamento accettato con una destinazione mancante; **Project** mostra perché rimuovere i contenuti riservati prima della pubblicazione sia diverso dal nasconderli nel browser. **Render** consente di ispezionare l'HTML, il Markdown, i record di ricerca e l'indice per agenti. Il pannello del sorgente espone il componente di esempio usato qui.

## Seguire un documento {#follow-a-document}

| Fase | Input | Output | Eseguito in |
| --- | --- | --- | --- |
| Parsing | Markdown/PDX e frontmatter | `LumenDocumentAst`, posizioni e diagnostica | Processo di build; le API di parsing sono utilizzabili anche in modo indipendente |
| Assemblaggio | Documenti analizzati e configurazione delle route | `CorpusGraph` con ID, route, ancore e relazioni dichiarate | Processo di build |
| Verifica | Grafo, alberi dei documenti e gate selezionati | Risultati nominali con errori o avvisi | CLI o integrazione personalizzata |
| Proiezione | Corpus più ruoli del pubblico | Documenti e sezioni consentiti, con metadati derivati | Prima del rendering pubblico, dell'indicizzazione e delle esportazioni |
| Pubblicazione | Documenti proiettati, layout attendibile e registro delle island | HTML, asset in bundle, file Pagefind, mirror Markdown ed esportazioni per agenti | Processo di build |
| Attivazione | HTML pubblicato, descrittori delle island e registro client | Componenti interattivi sotto `LumenShell` | Browser del lettore |

Le fasi descrivono responsabilità, non la promessa che ogni comando esegua ogni gate. La [tabella di verifica](#what-checks-prove) spiega questa distinzione. L'attivazione nel browser non riesegue il parsing dell'intero corpus sorgente né avvia un servizio Titan.

## Un documento è un dato; un componente è codice attendibile {#a-document-is-data-a-component-is-trusted-code}

Il punto di ingresso pubblico `@omnitron-dev/lumen-ast` esporta `parseDocument`, `parseDocumentSync`, nodi tipizzati e trasformazioni. Il parser accetta Markdown, direttive supportate e widget PDX letterali. Non esegue import MDX, espressioni JavaScript arbitrarie né espressioni di gestori di eventi dal testo del documento.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Un widget nomina un componente nel registro attendibile del sito e passa dati serializzabili. La build ha bisogno di quel componente per produrre un'anteprima iniziale utile; il browser ha bisogno della registrazione corrispondente per collegare il comportamento. Una registrazione mancante è un errore di integrazione, non un nuovo componente dedotto dal suo nome.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample` è il wrapper di questo sito web attorno a `ComponentExample` di Prism; non è un tag integrato di Lumen disponibile in ogni progetto. Il suo sorgente e la sua anteprima provengono dallo stesso modulo di esempio. Consulta la guida alla [creazione dei contenuti](./authoring.md) per i dettagli su registrazione e visualizzazione del sorgente.

## Il grafo collega i documenti {#the-graph-connects-documents}

`CorpusGraph` memorizza ID dei documenti, percorsi sorgente, route di output, ancore delle intestazioni, oggetti matematici e relazioni. I collegamenti possono risolversi attraverso il grafo invece di affidarsi ai soli nomi di file. Gli archi di dipendenza espliciti partecipano all'ordinamento delle dipendenze; i normali collegamenti di navigazione possono formare cicli.

`lumen types --outDir generated` pubblica unioni di ID di documenti pubblici, route e ID di oggetti matematici. Le applicazioni possono consumare queste dichiarazioni dove necessitano della verifica degli identificatori a tempo di compilazione. Questo non tipizza automaticamente ogni collegamento Markdown né ogni stringa arbitraria nel codice applicativo.

## Cosa dimostrano i controlli {#what-checks-prove}

| Controllo | Evidenza implementata | Limite |
| --- | --- | --- |
| Parsing e assemblaggio delle route | Diagnostica sintattica; ID/route duplicati e route non valide vengono rifiutati | Un documento valido può comunque contenere un'affermazione errata |
| `linksGate` e `anchorsGate` | Le destinazioni interne e i frammenti si risolvono nel corpus | Gli URL esterni e il comportamento HTTP distribuito richiedono controlli separati |
| `codeDefaultsGate` | I valori predefiniti documentati selezionati vengono confrontati con le dichiarazioni TypeScript supportate, inclusi i file sorgente referenziati esplicitamente | Non può dedurre ogni valore predefinito a runtime o ogni ramo di configurazione |
| `undocumentedExportsGate` | I simboli dichiarati e gli export sorgente selezionati vengono confrontati con le evidenze nella documentazione | La menzione di un simbolo non stabilisce la copertura del comportamento |
| `codeExamplesGate` | I blocchi di codice vuoti di primo livello vengono rifiutati | Non compila né esegue gli esempi |
| `mathKernelGate` | Integrità delle dipendenze/riferimenti matematici, controlli sui cicli e diagnostica sulle traduzioni obsolete | Non è un assistente alla dimostrazione né un verificatore di teoremi |
| Un blocco `typescript twoslash` | Analisi del language service TypeScript su quel blocco con le librerie standard incluse | Non esegue l'esempio né risolve le dipendenze del workspace di questo sito web |

`lumen check` esegue l'insieme di gate integrati e i gate personalizzati configurati; `--gates` ne seleziona un sottoinsieme. `lumen build` esegue i controlli di parsing/route, i controlli configurati su collegamenti/ancore e i gate personalizzati. Non esegue implicitamente l'intera suite di `check`. Configura i collegamenti interrotti e le ancore come `throw` quando la pubblicazione deve arrestarsi in presenza di tali errori.

Questo repository aggiunge controlli su sorgenti, import, route e browser per coprire le proprie garanzie. Tali script sono parte dell'integrazione del sito web, non funzionalità ereditate automaticamente da un nuovo progetto Lumen. Un fallimento dovrebbe indicare chiaramente la propria evidenza: errore di parsing, ancora non risolta, import non valido, controllo inaccessibile o testo impreciso.

## Una proiezione pubblica, più output {#one-public-projection-several-outputs}

Il pubblico predefinito è anonimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` applicano le regole di accesso prima di derivare gli output pubblici. L'albero proiettato fornisce i contenuti per HTML, testo di ricerca, mirror Markdown ed esportazioni per agenti. La navigazione pubblica e i dati del layout devono usare lo stesso corpus proiettato.

Un artefatto statico non effettua alcun controllo dell'identità al momento della richiesta. Chiunque riceva una build privilegiata può leggerne i file, inclusi gli shard di ricerca e le esportazioni Markdown. Mantieni gli artefatti pubblici e quelli privilegiati in confini di pubblicazione separati e ispeziona tutti i formati di output. Nascondere una voce di navigazione non è una politica di accesso.

Pagefind crea un indice locale durante la build. Il browser recupera i moduli pubblicati e gli shard dall'host del sito; le query ordinarie non richiedono un SaaS di ricerca né un endpoint Titan. I log di hosting, le island personalizzate, le analisi e i provider di ricerca aggiuntivi restano decisioni distinte in materia di privacy. A partire da Lumen 0.4.13, Pagefind indicizza ciascun documento sotto la sua locale canonica, usando il valore predefinito configurato solo per i documenti che ne sono sprovvisti. Convalida gli indici linguistici emessi quando pubblichi un sito multilingue.

Per un manuale ospitato su `/manual/`, punta un `LumenSearchDialog` personalizzato a `/manual/pagefind/pagefind.js`. Lumen 0.4.13 memorizza le route in modo relativo all'indice e lascia a Pagefind la risoluzione del prefisso di distribuzione. Le voci pubbliche di `buildSearchIndex` includono il percorso completo del sito e rispettano `trailingSlash`.

## HTML statico e attivazione selettiva di React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` esporta `LumenShell`, le primitive runtime per le island, e i componenti di navigazione e ricerca. Le island condividono il contesto provider React della shell. Il loro trigger `load`, `idle`, `visible` o `interaction` controlla la tempistica di attivazione. Il runtime preserva l'anteprima del server fino al commit della sostituzione; l'HTML sorgente rimane disponibile mentre il codice differito viene caricato.

Questo manuale fornisce un client a livello di sito per l'intestazione, la ricerca e gli esempi. Per i progetti che utilizzano il layout e il client predefiniti, Lumen 0.4.13 carica il client nelle pagine che contengono schede del documento, diagrammi o widget. Un manuale il cui unico controllo è un gruppo `:::tabs` ottiene la navigazione da tastiera, e le pagine Markdown semplici nella stessa build non richiedono alcuno script client. Tutti i pannelli rimangono leggibili prima dell'attivazione.

Un'island non è una sandbox di sicurezza. Il codice dei suoi componenti attendibili dispone delle normali capacità della tua applicazione client. Il playground isolato QuickJS è un meccanismo di esecuzione separato con un confine diverso. Non utilizzare il caricamento ritardato di un'island come restrizione di accesso.

Anche Mermaid è un carico di lavoro distinto nel browser: il suo motore effettivo converte il sorgente del diagramma in SVG dopo l'attivazione. Senza JavaScript, i lettori mantengono il fallback del sorgente. L'evidenziazione della sintassi, l'analisi Twoslash richiesta esplicitamente e la composizione HTML KaTeX possono avvenire durante la build. Queste operazioni hanno costi diversi e non dovrebbero essere accomunate nell'affermazione che ogni funzionalità sia statica.

### Rendering di un corpus esteso {#rendering-a-large-corpus}

A partire da Lumen 0.4.13, il renderer elabora per impostazione predefinita quattro documenti alla volta. Imposta
`renderConcurrency` in `lumen.config.ts` per scegliere un diverso intero
positivo. La scadenza di 30 secondi di una pagina inizia quando comincia il suo rendering. Se una pagina
fallisce, Lumen annulla i rendering attivi e mantiene la generazione pubblicata
precedente. Le route e le voci del manifest seguono l'ordine del corpus anche quando una pagina
successiva termina prima. Nella versione 0.4.15 il renderer cede il controllo tra una pagina e l'altra in modo che le anteprime React sospese possano completare il caricamento durante una build parallela.
[Renderer statico](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Formati e punti di ingresso a runtime {#formats-and-runtime-entry-points}

| Esigenza | Punto di ingresso pubblico o comando | Confine di integrazione |
| --- | --- | --- |
| Analizzare o trasformare un documento | `@omnitron-dev/lumen-ast` | Albero tipizzato e trasformazioni di output |
| Evidenziazione o diagrammi nel browser | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carica la funzionalità specifica per il browser; evita un import ampio orientato al server |
| Progetto statico | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configurazione di build, corpus, layout e distribuzione |
| UI condivisa e island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registra esplicitamente i componenti e il comportamento client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline solo Node; sezioni del foglio e font selezionati |
| Accesso locale per agenti | `lumen mcp --stdio` | Proiezione locale anonima del corpus; contratto MCP solo Node |
| Documenti live autenticati | `@omnitron-dev/titan-lumen` | Applicazione host, identità Netron ammessa, persistenza e policy |

L'esportazione PDF utilizza un compilatore Typst reale con font integrati e un sorgente in memoria. Non dispone di ricerca su registri di pacchetti né sui font dell'host. La matematica non supportata o i glifi mancanti causano un errore; i diagrammi mantengono il sorgente in questo output. È un'esportazione documentale, non uno screenshot del layout React del sito.

Titan-Lumen espone `LumenService`, la relativa factory del modulo, il filtro degli accessi, la modifica live consapevole delle revisioni e `LumenMcpAdapter`. I ruoli provengono dall'invocazione Netron ammessa. L'adattatore MCP HTTP delega attraverso il gestore Netron esistente dell'host; non istituisce un altro stack di autenticazione o listener. La ricerca su file locali è distinta dalla ricerca statica di Pagefind. Una base di conoscenza opzionale configurata aggiunge un'ulteriore dipendenza di recupero. La ricerca server attuale accetta un'opzione `locale` ma non la applica a nessuna delle due sorgenti; non utilizzare questa opzione come filtro linguistico forzato. Correggere questo comportamento richiede un contratto di filtro condiviso da applicare prima dei limiti sui risultati, incluso il recupero dalla base di conoscenza.

## Riprodurre la procedura guidata {#reproduce-the-walkthrough}

In questo repository del sito web, il task Xec in `.xec/tasks/lumen-example.js` costruisce un corpus temporaneo di due documenti utilizzando gli export pubblici dei pacchetti. Esegue il parser reale, il grafo, i gate di link e ancore, la proiezione per audience, i serializzatori e il builder Pagefind, quindi acquisisce i risultati in `src/data/lumen-pipeline.json`.

Dalla directory root del repository del sito web, dopo l'installazione bloccata delle dipendenze:

```bash
pnpm exec xec run check-lumen-example
```

La verifica confronta il risultato acquisito con l'SDK installato, includendo un link intenzionalmente non funzionante e l'omissione della nota per il team presente nell'esempio dagli output pubblici. Il normale comando `pnpm build` include questa verifica. Usa `pnpm exec xec run update-lumen-example` per rigenerare la fixture ai fini della revisione. Si tratta di una verifica dimostrativa del sito web, non di un comando integrato aggiuntivo di Lumen. Il sito statico completo richiede comunque la propria build e la verifica su browser.

## Esaminare l'implementazione {#review-the-implementation}

I confini principali dei sorgenti sono `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. I manifest dei pacchetti definiscono quali entry point sono pubblici. Leggi l'implementazione e i test per verificare il comportamento su cui fai affidamento; i nomi dei tipi esportati e i report di audit storici non garantiscono da soli tale comportamento.

## Vedi anche {#see-also}

- [Casi d'uso e responsabilità di deployment](./use-cases.md)
- [Confronto tecnico](./comparison.md)
- [Dimostrazione funzionante](./showcase.md)
- [Comandi di authoring ed esportazione](./authoring.md)
- [Implementazione di questo sito web](./this-site.md)
