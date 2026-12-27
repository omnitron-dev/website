---
id: "it/lumen/comparison"
slug: "/it/docs/lumen/comparison"
title: "Confronto ingegneristico di Lumen"
description: "Confronta Lumen con altri sistemi di documentazione per modello di authoring, rendering, ricerca ed esigenze di pubblicazione."
locale: "it"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Confronto ingegneristico di Lumen {#lumen-engineering-comparison}

Lumen è un compilatore di documenti, un sistema di pubblicazione statica e un'integrazione opzionale di servizi all'interno di Omnitron. Un confronto utile con altri strumenti riguarda ciò che viene eseguito, ciò che gli autori possono esprimere, dove finiscono i dati e cosa un team deve mantenere. Funzionalità simili non implicano un'origine condivisa né una dipendenza architetturale.

Questo confronto si basa sui confini implementati dei pacchetti di Lumen e sulla documentazione ufficiale collegata per gli altri sistemi. Non stila classifiche su velocità non misurate, dimensione dei bundle o sicurezza. Docusaurus si riferisce alla famiglia 3.x documentata; gli altri nomi identificano i rispettivi progetti piuttosto che un'affermazione sulla loro ultima release.

## Come leggere il confronto {#how-to-read-the-comparison}

**Implementato** indica che è possibile individuare un meccanismo esistente negli entry point pubblici e nell'implementazione di Lumen. **Integrazione** indica che l'applicazione host deve assemblarlo, configurarlo o verificarlo. **Flusso mancante** indica che la configurazione e la CLI attuali di Lumen non forniscono la funzionalità end-to-end. Un nome di tipo o un campo di configurazione familiare non trasforma un'attività di integrazione in un flusso di lavoro completo.

| Criterio | Confine attuale di Lumen |
| --- | --- |
| Rendering e island | **Implementato:** HTML statico più island React registrate sotto un contesto condiviso, con trigger di caricamento/idle/visibilità/interazione |
| Authoring e validazione dei contenuti | **Implementato:** AST Markdown/PDX, prop letterali per i widget, controlli su route/link/ancore e gate configurabili. **Integrazione:** revisione comportamentale e compilazione degli esempi con import |
| Tipizzazione | **Implementato:** AST/configurazione tipizzati, union di identificatori pubblici e Twoslash opzionale. **Limite:** i blocchi di codice non vengono verificati automaticamente rispetto agli SDK installati |
| Ricerca e privacy | **Implementato:** output locale Pagefind generato dalla proiezione pubblica. **Integrazione:** regole di accesso dell'host, policy di cache ed eventuali provider aggiuntivi |
| Localizzazione e versioni | **Implementato:** metadati di locale e controlli di obsolescenza delle traduzioni. **Flusso mancante:** routing automatico per locale/versione, snapshot di release e selettori. **Dalla 0.4.13:** Pagefind indicizza ogni documento sotto il proprio locale canonico. La ricerca lato server non applica ancora l'opzione di locale |
| Dimostrazioni interattive | **Implementato:** componenti registrati ed esecuzione isolata con QuickJS. **Integrazione:** accoppiamento sorgente/anteprima, compatibilità SSR e test browser nel sito |
| Controllo delle estensioni | **Implementato:** gate personalizzati, layout attendibile, registro delle island e API separate per parser e renderer. **Integrazione:** manutenzione e qualificazione di tali estensioni |
| Deployment ed evidenze | **Implementato:** pubblicazione statica ed esportazioni separate di PDF e tipi. **Integrazione:** hosting, servizi Titan autenticati, installazione riproducibile delle dipendenze e verifica degli artefatti |

La [guida all'architettura](./architecture.md) elenca i confini del codice sorgente alla base di queste affermazioni. La [vetrina](./showcase.md) mostra interazioni reali anziché semplici badge di funzionalità.

## Modelli di rendering e componenti {#rendering-and-component-models}

| Sistema | Modello di documento e rendering | Conseguenza per una reference interattiva |
| --- | --- | --- |
| Lumen | Albero tipizzato Markdown/PDX, pubblicazione statica, registro esplicito di island React | Gli autori passano dati a componenti approvati; il sito possiede il codice e l'attivazione dei componenti |
| Docusaurus 3 | MDX compila in componenti React; i plugin Node e il tema React comunicano attraverso la pipeline di build | Un'applicazione di documentazione React con scope dei componenti MDX e personalizzazione del tema. [MDX](https://docusaurus.io/docs/markdown-features/react), [architettura](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro esegue il rendering dei componenti in HTML per impostazione predefinita; le direttive `client:*` abilitano il comportamento nel browser per i componenti selezionati | Una scelta diretta per un documento prevalentemente statico con regioni interattive selezionate, incluso React tramite la relativa integrazione. [Astro islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Le sorgenti di contenuto alimentano Core e UI; Fumadocs MDX trasforma i documenti in componenti React e dati strutturati | Comporre la documentazione all'interno di un framework React scelto. La documentazione attuale offre più di una semplice integrazione esclusiva per Next.js. [Introduzione](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Il Markdown viene elaborato come single-file component Vue; le regioni statiche vengono ottimizzate fuori dal JavaScript iniziale della pagina e saltate durante l'hydration | Usare componenti Vue e logica in pagina, rispettando la compatibilità SSR. Le island React non rientrano nel modello di componenti documentato. [Vue in Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | Documentazione statica basata su Rspack con React e MDX | Usare componenti React nei documenti e il modello di estensione di tema e build fornito. [Introduzione](https://rspress.rs/guide/start/introduction) |
| Mintlify | Le pagine MDX possono contenere componenti JSX/TSX personalizzati e stato client | L'ambiente dei componenti documentato presenta vincoli: hook iniettati, pacchetti di terze parti configurati, nessun export predefinito, nessun import dinamico né `React.lazy`. [Componenti React](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Il Markdown e le celle di codice eseguibili producono documenti e siti web | Il flusso di lavoro di authoring centrale collega la narrazione alle computazioni; utilizzare i suoi meccanismi di output interattivo per il linguaggio/runtime scelto. [Opzioni di esecuzione](https://quarto.org/docs/computations/execution-options.html), [siti web](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown e i notebook formano un modello di documento strutturato; i temi web offrono esperienze di lettura per libri e articoli | Valutare la composizione di documenti scientifici e il riutilizzo dei notebook insieme alla personalizzazione del tema. Questo si riferisce alla CLI di MyST, non al solo parser Sphinx separato. [Panoramica](https://mystmd.org/guide), [temi](https://mystmd.org/guide/website-templates) |

Sia Lumen sia Astro espongono confini di attivazione espliciti, ma sono implementazioni separate con API di configurazione ed estensione differenti. Il contesto React condiviso di Lumen è rilevante quando più controlli Prism necessitano dello stesso tema o provider. Il modello documentato di Astro supporta anche componenti indipendenti e più framework UI. Nessuna delle due osservazioni stabilisce un risultato universale in termini di prestazioni.

## Authoring, validazione e tipizzazione {#authoring-validation-and-typing}

La sorgente dei documenti di Lumen è costituita da dati strutturati. PDX consente prop letterali per i widget registrati, mentre un normale modulo TypeScript ne contiene l'implementazione attendibile. Ciò restringe ciò che un documento può eseguire e significa anche che gli import MDX arbitrari e le espressioni JavaScript non sono una funzionalità di authoring pronta all'uso. I gate della CLI coprono relazioni definite e contratti sorgente selezionati; `codeExamplesGate` non compila gli snippet. Vedi [cosa dimostrano i controlli](./architecture.md#what-checks-prove).

Docusaurus e Rspress pongono al centro l'authoring React/MDX. Docusaurus supporta gli import e uno scope globale dei componenti; Rspress documenta Markdown, MDX e componenti React come parte del proprio modello di authoring. Questo è utile quando gli autori mantengono codice UI insieme al testo. L'integrazione deve comunque stabilire come verificare i tipi ed eseguire il codice importato. [Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react), [guida Rspress](https://rspress.rs/guide/start/introduction).

Starlight accetta Markdown con metadati di pagina obbligatori e offre MDX o Markdoc con le rispettive sintassi. Il suo catalogo dei plugin individua separatamente un validatore di link della community e l'integrazione con TypeDoc. Non equiparare metadati conformi allo schema alla correttezza del sorgente o delle API. [Authoring](https://starlight.astro.build/guides/authoring-content/), [plugin](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX fornisce collezioni di contenuti tipizzate. Gli schemi delle collezioni validano il frontmatter o i metadati, inclusi validatori compatibili con Standard Schema. Questa è una distinzione utile rispetto alla semplice tipizzazione della configurazione del sito. Tuttavia, non garantisce comunque che un esempio di codice si comporti come descritto. [MDX](https://www.fumadocs.dev/docs/mdx), [schemi delle collezioni](https://www.fumadocs.dev/docs/mdx/collections).

La compilazione Vue di VitePress consente espressioni di template, direttive e logica dei componenti all'interno del Markdown. Mintlify supporta componenti React riutilizzabili entro i vincoli MDX documentati. Per entrambi, testa le funzionalità di authoring e le dipendenze esatte richieste dai tuoi esempi invece di dare per scontato un supporto JavaScript senza restrizioni. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Le celle eseguibili di Quarto espongono controlli di valutazione e di output. L'authoring scientifico di MyST include metadati strutturati, citazioni e riferimenti incrociati. Queste caratteristiche sono preziose quando una pubblicazione richiede un registro computazionale o accademico. Lumen dispone di oggetti matematici, KaTeX ed esportazione Typst, ma non ha una pipeline Jupyter/Knitr integrata né un assistente per dimostrazioni. [Esecuzione Quarto](https://quarto.org/docs/computations/execution-options.html), [documenti scientifici MyST](https://mystmd.org/guide/quickstart-myst-documents).

Per ogni sistema, separa quattro verifiche: sintassi del documento, schema dei metadati, compilazione degli esempi e comportamento degli esempi. Le dichiarazioni TypeScript di una libreria non garantiscono automaticamente tutte e quattro. Una buona prova di adozione include un link intenzionalmente rotto, un campo non valido, un import errato e un'asserzione scorretta, registrando poi quale livello intercetta ciascun errore.

## Ricerca e privacy {#search-and-privacy}

| Sistema | Percorso di ricerca documentato | Decisione da validare |
| --- | --- | --- |
| Lumen | Indice e asset Pagefind generati dalla proiezione anonima | Testare pertinenza, download degli shard e ogni esportazione pubblicata; la ricerca autenticata lato server è un percorso distinto |
| Docusaurus 3 | Algolia DocSearch, Typesense, plugin di ricerca locale della community o un componente di ricerca personalizzato | Scegliere il provider in modo deliberato; non è intrinsecamente limitato al SaaS. [Ricerca](https://docusaurus.io/docs/search) |
| Starlight | Pagefind per impostazione predefinita; plugin opzionale Algolia DocSearch | L'indicizzazione locale è già un'opzione standard qui. [Ricerca nel sito](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Ricerca lato server integrata o indice statico esportato consumato con il client statico; sono disponibili altri provider | La modalità statica scarica l'indice esportato, quindi la dimensione del corpus incide sul costo lato client. [Ricerca integrata](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch nel browser con il provider locale; Algolia e altre integrazioni sono alternative | Valutare tokenizzazione, pertinenza e dimensione dell'indice scaricato. [Ricerca](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Ricerca full-text integrata tramite FlexSearch | Ispezionare l'indice generato ed eventuali estensioni di ricerca personalizzate. [Introduzione](https://rspress.rs/guide/start/introduction) |
| Mintlify | Ricerca gestita della documentazione con ranking, esclusioni e presentazione dei risultati configurabili | Ispezionare la configurazione del servizio e le regole di accesso. Escludere una pagina dalla ricerca non la rende inaccessibile. [Ricerca](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Indice full-text generato localmente per impostazione predefinita; Algolia ospitato opzionale | Valutare la distribuzione dell'indice locale o il servizio esterno selezionato. [Ricerca nel sito web](https://quarto.org/docs/websites/website-search.html) |
| MyST | Il comportamento di ricerca appartiene al sito/tema e al deployment selezionati | Ispezionare il comportamento di rete in quel deployment concreto; questo confronto non avanza alcuna affermazione non supportata sul fatto che ogni tema MyST utilizzi un particolare motore locale. [Temi](https://mystmd.org/guide/website-templates), [deployment](https://mystmd.org/guide/deployment) |

Un indice locale può mantenere l'elaborazione delle query nel browser, ma l'host continua comunque a distribuire pagine e asset. Strumenti di analytics, componenti personalizzati e provider esterni possono aggiungere traffico di rete. Al contrario, un servizio di ricerca può essere self-hosted. Esamina le richieste effettive e i confini del deployment; né “statico” né “ricerca locale” dimostrano la riservatezza per tutti i contenuti.

## Lingue e versioni {#locales-and-versions}

| Sistema | Flusso di lavoro consolidato o confine di integrazione |
| --- | --- |
| Lumen | Sono disponibili campi per la lingua e diagnostica delle traduzioni obsolete. Le rotte per lingua, l'interfaccia utente tradotta, gli snapshot di versione e i selettori richiedono lavoro a livello applicativo. Convalidare la gestione della lingua della versione di Pagefind installata; l'opzione per la lingua nella ricerca lato server non è ancora applicata |
| Docusaurus 3 | Convenzioni integrate per i file di traduzione e snapshot versionati di documenti e sidebar. [i18n](https://docusaurus.io/docs/i18n/introduction), [gestione delle versioni](https://docusaurus.io/docs/versioning) |
| Starlight | Routing multilingua integrato, contenuti di fallback e supporto RTL. Il catalogo ufficiale elenca il versioning della documentazione come plugin della community. [i18n](https://starlight.astro.build/guides/i18n/), [plugin](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | L'i18n della documentazione si coordina con il framework host; le cartelle radice versionate possono condividere lo stesso sito oppure le versioni possono usare deployment separati. [Integrazione i18n](https://www.fumadocs.dev/docs/next/internationalization), [navigazione tra versioni](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Le directory per lingua e la configurazione specifica per locale sono documentate. Selezionare e verificare separatamente una strategia di deployment e navigazione per le versioni di rilascio. [Internazionalizzazione](https://vitepress.dev/guide/i18n) |
| Rspress | Configurazione della lingua e documenti/navigazione per singola lingua; configurazione multi-versione del tema predefinito e directory delle versioni. [i18n](https://rspress.rs/guide/basic/i18n), [multi-versione](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | I gruppi di navigazione supportano selettori di versione e l'organizzazione per lingua. Il ciclo di vita dei contenuti e il processo di traduzione richiedono comunque una policy editoriale. [Navigazione](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Partire dalla struttura di pubblicazione e hosting, quindi qualificare gli URL, i selettori e le esportazioni richiesti per lingua e versione. Le fonti su siti web e temi qui citate non definiscono un flusso di lavoro chiavi in mano equivalente per il versioning di SDK. [Siti web Quarto](https://quarto.org/docs/websites/), [deployment MyST](https://mystmd.org/guide/deployment) |

Metadati di traduzione, etichette dell'interfaccia tradotte, routing per lingua e gestione della lingua nella ricerca sono funzionalità distinte. Allo stesso modo, un menu a discesa che collega due build è diverso dal creare e mantenere snapshot di rilascio. In una prova sul campo, includere vecchi deep link, traduzioni mancanti e navigazione tra versioni.

## Controllo delle estensioni, deployment e costo delle evidenze {#extension-control-deployment-and-evidence-cost}

| Scelta | Cosa controlla il team | Lavoro da mettere in conto |
| --- | --- | --- |
| Lumen | API di parser/trasformazione, gate del corpus, layout React fidato e isole; output statico o servizi Titan opzionali | Manutenere le estensioni; testare ogni esportazione e interazione; configurare esplicitamente hosting autenticato e servizi live |
| Docusaurus 3 | Ciclo di vita dei plugin Node, tema e componenti React/MDX | Qualificare le modifiche a plugin/temi e i contenuti attraverso le versioni supportate. [Architettura](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Integrazione Astro, override della UI e plugin ufficiali o della community | Verificare i plugin selezionati e le integrazioni con isole e framework. [Modello dei plugin](https://starlight.astro.build/resources/plugins/), [isole](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Utility core, UI e sorgenti di contenuti all'interno di un framework scelto | Gestire in proprio routing/rendering del framework, schemi delle sorgenti e deployment della ricerca. [Introduzione](https://www.fumadocs.dev/docs), [ricerca](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Codice della documentazione in Vue o React, configurazione del tema ed estensioni di build | Manutenere l'ecosistema di componenti scelto e verificare SSR, ricerca e integrazioni personalizzate. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Contenuti del repository, estensioni di componenti documentate e impostazioni gestite del progetto | Valutare i vincoli della piattaforma e la configurazione del servizio; il quickstart utilizza deployment gestito e Git oppure un editor web. Ciò non implica che ogni altra opzione di esportazione o hosting non sia disponibile. [Quickstart](https://www.mintlify.com/docs/quickstart), [componenti](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Sorgenti dei documenti, opzioni di esecuzione e output di pubblicazione | Riprodurre gli ambienti dei linguaggi e i risultati generati; l'hosting di siti web statici è supportato. [Esecuzione](https://quarto.org/docs/computations/execution-options.html), [pubblicazione di un sito web](https://quarto.org/docs/websites/) |
| MyST | Struttura dei documenti, temi e deployment statico o applicativo | Verificare il tema e il percorso di esportazione scelti; le due modalità di deployment hanno comportamenti e requisiti operativi differenti. [Deployment](https://mystmd.org/guide/deployment) |

Avere la proprietà di un'estensione offre il controllo sul suo comportamento, ma comporta anche la responsabilità di aggiornamenti, accessibilità e difetti. Un servizio gestito sposta parte di questo lavoro su un provider, introducendo però un contratto di servizio. Una build statica elimina la necessità di un application server per la lettura, lasciando comunque da manutenere le dipendenze di build e gli asset client. Nessuna opzione elimina il rischio legato alle dipendenze o alla supply chain.

## Scegliere con un piccolo corpus funzionante {#choose-with-a-small-working-corpus}

Per un portale SDK React con snapshot di rilascio e traduzioni consolidati, conviene esaminare innanzitutto i flussi di lavoro documentati di Docusaurus e Rspress. Per un sito prevalentemente statico con isole client esplicite e ricerca locale integrata, Starlight rappresenta un termine di confronto pertinente. Per documentazione integrata in un'applicazione React, vale la pena valutare la composizione di sorgenti e UI di Fumadocs. VitePress è una scelta pertinente quando il team e gli esempi utilizzano Vue. Un flusso di pubblicazione gestito rende Mintlify meritevole di valutazione rispetto ai confini richiesti per componenti e dati. Quarto e MyST meritano una prova diretta quando notebook, citazioni ed esportazioni scientifiche guidano il progetto.

Lumen merita una prova quando lo stesso corpus richiede controlli sul grafo, proiezione per audience, esportazioni multiple e dimostrazioni React controllate all'interno dello stack Omnitron. I suoi costi attuali includono l'assemblaggio dei flussi di lavoro per lingua e versione e la verifica sul campo degli esempi specifici del sito, del deployment e del comportamento di accesso. Queste sono valutazioni ingegneristiche basate sui meccanismi descritti sopra, non affermazioni che un sistema sia il migliore in ogni contesto.

Utilizzare una guida rappresentativa, un riferimento rotto, un esempio con importazioni, una sezione ad accesso riservato, una pagina tradotta e un ampio insieme di risultati di ricerca. Compilare e distribuire tutto seguendo il percorso previsto da ciascun candidato. Registrare gli artefatti e il lavoro di integrazione rimasto irrisolto insieme alle misurazioni. Questo produce un record decisionale molto più utile di un semplice conteggio delle funzionalità.

## Vedi anche {#see-also}

- [Architettura e verifica di Lumen](./architecture.md)
- [Casi d'uso e confini di deployment](./use-cases.md)
- [Showcase funzionante](./showcase.md)
- [Scrittura dei contenuti](./authoring.md)
- [L'implementazione di questo sito](./this-site.md)
