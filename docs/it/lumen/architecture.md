---
id: "it/lumen/architecture"
slug: "/it/docs/lumen/architecture"
title: "Architettura di Lumen"
description: "Segui un documento attraverso parsing, proiezione degli accessi, rendering statico, ricerca locale e attivazione nel browser."
locale: "it"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Architettura di Lumen {#lumen-architecture}

Lumen separa il significato del documento, la pubblicazione e il comportamento nel browser. Il compilatore produce un albero tipizzato; il corpus assegna l'identità ai documenti e risolve i riferimenti; il publisher genera gli artefatti per il pubblico selezionato. I componenti React attendibili rendono poi interattive le aree designate. Questa separazione consente allo stesso documento di alimentare una pagina web, un client Markdown, un indice di ricerca o un PDF senza trattare il sorgente come un modulo applicativo.

## Esplora la pipeline {#explore-the-pipeline}

Scegli una fase in questo esempio funzionante di Prism. I pannelli di parsing, risoluzione dei link, verifica, proiezione e pubblicazione mostrano i risultati acquisiti dalle API installate di Lumen per un piccolo corpus fittizio. La fase **Activate** contiene un reale aggiornamento di stato React. La selezione della fase in sé non ricostruisce un sito né avvia un servizio.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="it" />

La fase **Verify** confronta un link accettato con un target mancante; **Project** mostra perché rimuovere i contenuti riservati prima della pubblicazione differisce dal nasconderli nel browser. **Render** ti consente di ispezionare HTML, Markdown, record di ricerca e l'indice per agenti. Il pannello del sorgente espone il componente di esempio usato qui.

## Segui un documento {#follow-a-document}

| Fase | Input | Output | Esecuzione |
| --- | --- | --- | --- |
| Parse | Markdown/PDX e frontmatter | `LumenDocumentAst`, posizioni e diagnostica | Processo di build; le API di parsing sono utilizzabili anche in modo indipendente |
| Assemble | Documenti sottoposti a parsing e configurazione delle route | `CorpusGraph` con ID, route, ancore e relazioni dichiarate | Processo di build |
| Verify | Grafo, alberi dei documenti e gate selezionati | Risultati nominali con errori o avvisi | CLI o integrazione personalizzata |
| Project | Corpus più ruoli del pubblico | Documenti e sezioni consentiti, con metadati derivati | Prima del rendering pubblico, dell'indicizzazione e delle esportazioni |
| Publish | Documenti proiettati, layout attendibile e registro delle island | HTML, asset in bundle, file Pagefind, mirror Markdown ed esportazioni per agenti | Processo di build |
| Activate | HTML pubblicato, descrittori delle island e registro client | Componenti interattivi sotto `LumenShell` | Browser del lettore |

Le fasi descrivono le responsabilità, non la garanzia che ogni comando esegua ogni gate. La [tabella delle verifiche](#what-checks-prove) spiega questa distinzione. L'attivazione nel browser non esegue nuovamente il parsing dell'intero corpus sorgente né avvia un servizio Titan.

## Un documento è costituito da dati; un componente è codice attendibile {#a-document-is-data-a-component-is-trusted-code}

L'entry point pubblico `@omnitron-dev/lumen-ast` esporta `parseDocument`, `parseDocumentSync`, nodi tipizzati e trasformazioni. Il parser accetta Markdown, direttive supportate e widget PDX letterali. Non esegue import MDX, espressioni JavaScript arbitrarie o espressioni di gestori di eventi dal testo del documento.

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

`PrismExample` è il wrapper di questo sito attorno a `ComponentExample` di Prism; non è un tag integrato di Lumen disponibile in ogni progetto. Il suo sorgente e l'anteprima provengono dallo stesso modulo di esempio. Consulta [scrittura dei contenuti](./authoring.md) per i dettagli sulla registrazione e sulla visualizzazione del sorgente.

## Il grafo collega i documenti {#the-graph-connects-documents}

`CorpusGraph` memorizza ID dei documenti, percorsi sorgente, route di output, ancore delle intestazioni, oggetti matematici e relazioni. I link possono risolversi attraverso il grafo invece di basarsi solo sui nomi dei file. Gli archi di dipendenza espliciti partecipano all'ordinamento delle dipendenze; i normali link di navigazione possono formare cicli.

`lumen types --outDir generated` pubblica unioni di ID dei documenti pubblici, route e ID di oggetti matematici. Le applicazioni possono utilizzare queste dichiarazioni laddove necessitano del controllo degli identificatori a tempo di compilazione. Ciò non tipizza automaticamente ogni link Markdown né ogni stringa arbitraria nel codice dell'applicazione.

## Cosa dimostrano i controlli {#what-checks-prove}

| Controllo | Evidenza implementata | Limite |
| --- | --- | --- |
| Parsing e assemblaggio delle route | Diagnostica sintattica; ID/route duplicati e route non valide vengono rifiutati | Un documento valido può comunque contenere un'affermazione errata |
| `linksGate` e `anchorsGate` | I target interni e i frammenti si risolvono nel corpus | Gli URL esterni e il comportamento HTTP distribuito richiedono controlli separati |
| `codeDefaultsGate` | I valori predefiniti documentati selezionati vengono confrontati con le dichiarazioni TypeScript supportate, inclusi i file sorgente referenziati esplicitamente | Non può dedurre ogni valore predefinito a runtime o ramo di configurazione |
| `undocumentedExportsGate` | I simboli dichiarati e gli export sorgente selezionati vengono confrontati con le evidenze nella documentazione | La menzione di un simbolo non attesta la copertura comportamentale |
| `codeExamplesGate` | I blocchi di codice di primo livello vuoti vengono rifiutati | Non compila né esegue gli esempi |
| `mathKernelGate` | Integrità di dipendenze e riferimenti matematici, controllo dei cicli e diagnostica delle traduzioni obsolete | Non è un assistente alla dimostrazione né un verificatore di teoremi |
| Un blocco `typescript twoslash` | Analisi tramite language service TypeScript di quel blocco con le librerie standard incluse nel pacchetto | Non esegue l'esempio né risolve le dipendenze del workspace di questo sito |

`lumen check` esegue il set di gate integrati e i gate personalizzati configurati; `--gates` ne seleziona un sottoinsieme. `lumen build` esegue i controlli di parsing/route, i controlli configurati su link/ancore e i gate personalizzati. Non esegue implicitamente l'intera suite di `check`. Configura i link e le ancore interrotte come `throw` quando la pubblicazione deve arrestarsi su tali errori.

Questo repository aggiunge controlli su sorgenti, import, route e browser per coprire le proprie garanzie. Tali script fanno parte dell'integrazione del sito web, non sono funzionalità ereditate automaticamente da un nuovo progetto Lumen. Un fallimento dovrebbe indicare chiaramente la propria evidenza: errore di parsing, ancora non risolta, import non valido, controllo non accessibile o testo impreciso.

## Una proiezione pubblica, diversi output {#one-public-projection-several-outputs}

Il pubblico predefinito è anonimo. `projectDocumentAst`, `projectCorpusDocument` e `projectCorpus` applicano le regole di accesso prima di derivare gli output pubblici. L'albero proiettato fornisce contenuti per HTML, testo di ricerca, mirror Markdown ed esportazioni per agenti. I dati pubblici di navigazione e layout devono utilizzare lo stesso corpus proiettato.

Un artefatto statico non dispone di alcun controllo d'identità al momento della richiesta. Chiunque riceva una build privilegiata può leggerne i file, inclusi gli shard di ricerca e le esportazioni Markdown. Mantieni gli artefatti pubblici e privilegiati in confini di pubblicazione separati e ispeziona tutti i formati di output. Nascondere una voce di navigazione non è una policy di accesso.

Pagefind crea un indice locale durante la build. Il browser recupera i suoi moduli e shard pubblicati dall'host del sito; le query ordinarie non richiedono un SaaS di ricerca o un endpoint Titan. I log dell'hosting, le island personalizzate, gli analytics e gli eventuali provider di ricerca aggiuntivi restano decisioni di privacy separate. Pagefind indicizza ciascun documento sotto la sua locale canonica (ricorrendo alla locale predefinita configurata solo quando omessa), genera indici dei titoli per locale (`lumen-titles.<tag>.<hash>.json`) e — quando il supporto ICU giapponese rileva confini non ambigui — genera una tabella di segmentazione giapponese verificata (`lumen-segments.ja.<hash>.json`) caricata su richiesta con verifica del digest. Sia i client di ricerca Worker sia quelli inline usano lo SHA-256 di `pagefind-entry.json` come tag di cache dei metadati, concedono 15 secondi di inattività / 90 secondi totali per trasferimento di file ed eseguono un nuovo tentativo con bypass della cache in caso di errori transitori di rete/408/429/5xx; distribuisci l'intera directory `pagefind/` insieme e valida esplicitamente gli indici linguistici generati.

Per un manuale ospitato su `/manual/`, indirizza un `LumenSearchDialog` personalizzato verso `/manual/pagefind/pagefind.js`. Lumen 0.4.13 memorizza le route rispetto all'indice e lascia a Pagefind la risoluzione del prefisso di distribuzione. Le sue voci pubbliche `buildSearchIndex` includono il percorso completo del sito e rispettano `trailingSlash`.

## HTML statico e attivazione selettiva di React {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` esporta `LumenShell`, le primitive del runtime delle island e i componenti di navigazione e ricerca. Le island condividono il contesto provider React della shell. Il loro trigger `load`, `idle`, `visible`, `interaction` o personalizzato `on<event>` controlla la tempistica di attivazione (le prop attraversano un confine JSON rigoroso limitato a `MAX_ISLAND_PROPS_BYTES` = `256 KiB` e `64` livelli di annidamento). Il runtime preserva l'anteprima del server finché la sua sostituzione non viene eseguita (commit); l'HTML sorgente rimane disponibile mentre il codice differito si carica. Durante il passaggio di consegne dell'anteprima, `replacePreview` verifica se il target di focus sostitutivo o uno qualsiasi dei suoi antenati è disabilitato, nascosto, `inert` o `aria-hidden="true"`, mantenendo il focus sul controllo di anteprima quando una sostituzione è nascosta alle tecnologie assistive.

Questo manuale fornisce un client a livello di sito per intestazione, ricerca ed esempi. Per i progetti che utilizzano layout e client predefiniti, Lumen carica il client sulle pagine che contengono schede del documento, diagrammi o widget. Un manuale il cui unico controllo sia un gruppo `:::tabs` ottiene la navigazione da tastiera, mentre le pagine Markdown semplici nella stessa build non richiedono alcuno script client. Tutti i pannelli restano leggibili prima dell'attivazione. Durante l'hydration delle schede, un pannello che contiene già il focus da tastiera ha la priorità sul frammento URL e propaga il proprio valore ai gruppi `syncKey` corrispondenti, mentre `LumenShell` rinvia il collasso dei pannelli di schede statici fino al termine di qualsiasi pressione attiva del puntatore in qualsiasi punto del documento, così che i link sotto un gruppo di schede non si spostino sotto un clic.

Un'island non è una sandbox di sicurezza. Il suo codice componente attendibile dispone delle normali capacità dell'applicazione client. Il playground isolato QuickJS è un meccanismo di esecuzione separato con un confine diverso. Non utilizzare il caricamento ritardato di un'island come restrizione di accesso.

Anche Mermaid rappresenta un carico di lavoro distinto nel browser: il suo motore effettivo converte il sorgente del diagramma in SVG dopo l'attivazione. Senza JavaScript, i lettori mantengono il fallback del sorgente. Evidenziazione della sintassi, analisi Twoslash richiesta esplicitamente e composizione HTML KaTeX possono avvenire durante la build. Queste operazioni hanno costi diversi e non dovrebbero essere accomunate nell'affermazione che ogni funzionalità sia statica.

### Rendering di un corpus di grandi dimensioni {#rendering-a-large-corpus}

A partire da Lumen 0.4.13, il renderer elabora per impostazione predefinita quattro documenti alla volta. Imposta `renderConcurrency` in `lumen.config.ts` per scegliere un intero positivo diverso. La scadenza di 30 secondi di una pagina inizia quando comincia il suo rendering. Se una pagina fallisce, Lumen annulla i rendering attivi e mantiene la generazione pubblicata precedente. Le route e le voci del manifest seguono l'ordine del corpus anche quando una pagina successiva termina prima. Il renderer cede il controllo tra una pagina e l'altra in modo che le anteprime React sospese possano completare il caricamento durante una build parallela. Per le build statiche che usano un'unica identità Prism immutabile, `externalSsrStyles: true`, `cacheSsrThemes: true` (supportato da `createPrismSsrThemeScope()` da `@omnitron-dev/prism/core`), `singleClientStylesheet: true` e `compactCodeLines: true` deduplicano il CSS comune e i wrapper di riga tra le pagine. Quando `externalSsrStyles: true` è attivo, la build client mantiene il bootstrap per il passaggio di consegna degli stili SSR e i suoi import statici insieme nel chunk iniziale (`$initial`), così che gli stili sottoposti a rendering sul server vengano adottati prima dell'inizializzazione delle cache client condivise, mentre gli esempi interattivi lazy continuano a essere suddivisi su richiesta. I consumatori programmatici racchiudono il caricamento del corpus, i controlli e il rendering in `withLumenProject(root, async ({ config, build }) => { ... })`. [Renderer statico](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Formati ed entry point di runtime {#formats-and-runtime-entry-points}

| Esigenza | Entry point pubblico o comando | Confine di integrazione |
| --- | --- | --- |
| Analizzare o trasformare un documento | `@omnitron-dev/lumen-ast` | Albero tipizzato e trasformazioni di output |
| Evidenziazione nel browser o diagrammi | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Carica la funzionalità specifica per il browser; evita un import generico orientato al server |
| Progetto statico | `@omnitron-dev/lumen`, `lumen check/build/serve` | Configurazione di build, corpus, layout e deployment |
| UI condivisa e island | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Registra esplicitamente i componenti e il comportamento client |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Worker Typst offline solo per Node; sezioni cartacee e font selezionati |
| Accesso per agenti locali | `lumen mcp --stdio` | Proiezione anonima del corpus locale; contratto MCP solo per Node |
| Documenti live autenticati | `@omnitron-dev/titan-lumen` | Applicazione host, identità Netron ammessa, persistenza e policy |

L'esportazione PDF utilizza un vero compilatore Typst con font inclusi nel bundle e un sorgente in memoria. Non effettua ricerche su registry di pacchetti né sui font dell'host. Espressioni matematiche non supportate o glifi mancanti causano un errore; i diagrammi mantengono il codice sorgente in questo output. Si tratta di un'esportazione documentale, non di uno screenshot del layout React del sito.

Titan-Lumen espone `LumenService`, la sua factory di modulo, il filtraggio degli accessi, la modifica live consapevole delle revisioni e `LumenMcpAdapter` (vedi la [guida al modulo Titan-Lumen](../titan/modules/lumen.mdx)). I ruoli provengono dall'invocazione Netron ammessa. L'adapter HTTP MCP delega tramite l'handler Netron esistente dell'host; non istituisce un altro stack di autenticazione né un altro listener. La ricerca sui file locali è distinta dalla ricerca statica con Pagefind. Una knowledge base configurata opzionalmente aggiunge un'ulteriore dipendenza di recupero. L'attuale ricerca lato server accetta un'opzione `locale` ma non la applica a nessuna delle due sorgenti; non utilizzare questa opzione come filtro linguistico forzato. Correggere questo comportamento richiede un contratto di filtraggio condiviso che venga applicato prima dei limiti sui risultati, incluso il recupero dalla knowledge base.

## Riprodurre la procedura guidata {#reproduce-the-walkthrough}

In questo repository del sito web, il task Xec in `.xec/tasks/lumen-example.js` costruisce un corpus temporaneo di due documenti utilizzando gli export pubblici dei pacchetti. Esegue il parser reale, il grafo, i gate per link e ancore, la proiezione per audience, i serializzatori e il builder Pagefind, quindi salva i relativi risultati in `src/data/lumen-pipeline.json`.

Dalla root del repository del sito web, dopo l'installazione delle dipendenze in modalità frozen:

```bash
pnpm exec xec run check-lumen-example
```

La verifica confronta il risultato acquisito con l'SDK installato, includendo un link intenzionalmente interrotto e l'omissione della nota del team dell'esempio dagli output pubblici. Il normale comando `pnpm build` include questa verifica. Usa `pnpm exec xec run update-lumen-example` per rigenerare la fixture ai fini della revisione. Si tratta di una verifica dimostrativa del sito web, non di un comando integrato aggiuntivo di Lumen. Il sito statico completo richiede comunque la propria build e la verifica nel browser.

## Esaminare l'implementazione {#review-the-implementation}

I principali confini dei sorgenti sono `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` e `packages/titan-lumen/src`. I manifest dei pacchetti definiscono quali entry point sono pubblici. Leggi l'implementazione e i test per verificare il comportamento su cui fai affidamento; i nomi dei tipi esportati e i report di audit storici non garantiscono tale comportamento da soli.

## Vedi anche {#see-also}

- [Casi d'uso e responsabilità di deployment](./use-cases.md)
- [Confronto ingegneristico](./comparison.md)
- [Vetrina funzionante](./showcase.md)
- [Comandi di authoring ed esportazione](./authoring.md)
- [L'implementazione di questo sito web](./this-site.md)
