---
id: "it/lumen/this-site"
slug: "/it/docs/lumen/this-site"
title: "Come è costruito questo manuale"
description: "Scopri come omnitron.dev compila, verifica e pubblica le proprie pagine, la ricerca locale e le esportazioni Markdown."
locale: "it"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# Come è costruito questo manuale {#how-this-manual-is-built}

Questo repository utilizza la CLI standard di Lumen. Il suo layout impiega i componenti di navigazione di Lumen e l'identità visiva condivisa di Prism adottata da Omnitron Console.

## Il percorso di build {#the-build-path}

1. Il task nativo `build` di Xec esegue Lumen e poi verifica le rotte emesse. `lumen.config.ts` dichiara le directory di documenti e pagine, il layout SSR, il registro condiviso delle island e l'entry client.
2. Lumen analizza il corpus, risolve le rotte pubbliche e controlla i link interni e le ancore.
3. La proiezione per il pubblico esterno fornisce HTML, ricerca ed esportazioni Markdown.
4. Gli esempi React registrati vengono renderizzati con il contesto della pagina durante la build, inclusi i moduli lazy. Vite crea il bundle dell'entry client dichiarata; `LumenShell` mantiene visibile l'anteprima statica finché la sua sostituzione interattiva non viene completata.
5. La generazione completata sostituisce l'output precedente dopo la scrittura dell'intero inventario. Un controllo dei contenuti non superato mantiene la generazione precedente.

Non è richiesta alcuna RPC applicativa per leggere o effettuare ricerche in questo manuale statico.

I comandi di build, verifica, anteprima, sviluppo ed esportazione del corpus caricano lo stesso grafo eseguibile del progetto, inclusi `import.meta.glob` e le importazioni di sorgenti raw. Le integrazioni programmatiche usano `withLumenProject(root, async ({ config, build }) => { ... })` e completano il loro lavoro prima che tale callback ritorni.

Vite compila insieme la configurazione attendibile, il layout e il renderer. I componenti locali e i pacchetti importati condividono le peer dependency React del progetto. Lumen mantiene in memoria i moduli server compilati durante le build e l'avvio dell'anteprima, comprese le importazioni lazy. Questo evita una scrittura su disco per ogni chunk JavaScript. I file pubblicati, l'inventario e lo snapshot di anteprima richiedono comunque spazio su disco.

Le risorse del browser entrano tramite `clientEntry`, `stylesheets` o `publicDir`. Il CSS importato dal layout server o dagli esempi registrati, inclusi i relativi font e immagini, entra nella stessa generazione di output verificata. Il compilatore preserva i confini dei moduli lazy, così un componente browser differito non viene valutato durante la build di un'anteprima statica non correlata. Le importazioni JavaScript lato server di URL di risorse richiedono asset inline o URL pubblici espliciti; eventuali conflitti tra file emessi fanno fallire la build.

### Precarica il font che verrà utilizzato dal browser {#client-asset-url}

Supponiamo che un foglio di stile client faccia riferimento a `./book.woff2` e che tale file si trovi accanto al modulo di layout. La build client potrebbe rinominarlo con un hash del contenuto. Nel layout server, richiedi a `clientAssetUrl` l'URL emesso affinché il preload e il foglio di stile richiedano lo stesso file.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Questa ricerca non emette nuovi file. L'URL include già il prefisso di deployment. Ometti il preload se il binario è stato incorporato inline, se il sorgente mappa su più output, se il file è mancante o se il client non dispone di metadati di build. Nel pannello Network del browser, filtra per `woff2` e verifica che il preload e il CSS condividano la richiesta alla prima visita a freddo.

Per fogli di stile server e client identici nella stessa directory di asset, Lumen può riutilizzare un unico URL in entrambe le posizioni. Mantenere entrambi i link preserva la cascata. Directory diverse possono risolvere gli URL relativi in modo differente, quindi tali risorse restano separate.

Durante il rendering di una pagina, Lumen raccoglie anche l'[inizializzatore del tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e il [posizionamento della barra laterale](../frontend/prism/components.md#sidebar-position) di Prism. Nessuno dei due richiede un secondo script del sito.

### Sostituire una generazione completa {#replace-generation}

La pubblicazione salva un piccolo journal di ripristino prima di spostare l'output precedente. Dopo un'interruzione, la successiva esecuzione di build o serve verifica la proprietà e gli hash dei file prima di mantenere la nuova generazione completa o ripristinare quella precedente completa. `lumen serve` mantiene uno snapshot verificato fino all'arresto; riavvialo per visualizzare in anteprima una build successiva. Non puntare un altro server di sviluppo sull'output mutabile durante una ricompilazione. Si tratta di una sostituzione di directory recuperabile su filesystem locale macOS o Linux, con un breve intervallo durante la ridenominazione; la pubblicazione su Windows non è supportata.

## Cosa è interattivo {#what-is-interactive}

- L'intestazione apre la finestra di dialogo per la ricerca locale di Lumen.
- Gli esempi ordinari di Prism includono l'anteprima iniziale e il codice sorgente nell'HTML statico. I relativi controlli si abilitano quando i gestori sono pronti. Gli esempi immediati lasciano che il caricamento asincrono raggiunga il confine esterno di Lumen, che mantiene l'anteprima statica completa invece di sostituirla con un segnaposto di caricamento. Gli esempi che richiedono librerie solo browser offrono esplicitamente **Carica esempio**, anziché fallire silenziosamente durante la build.
- L'[esploratore dell'architettura di Lumen](./architecture.md#explore-the-pipeline) mostra output riproducibili del compilatore/corpus e una vera interazione React locale, utilizzando lo stesso registro degli esempi di Prism.
- L'indice delle API filtra i simboli pubblici generati per pacchetto, percorso di importazione e tipologia.
- La guida per gli autori esegue codice JavaScript modificabile all'interno di un worker QuickJS delimitato e renderizza un diagramma Mermaid con il motore effettivo del browser.
- Le annotazioni di tipo e la composizione matematica vengono generate durante la build e restano leggibili senza JavaScript.
- Il menu del tema offre le modalità Chiaro, Scuro e Sistema. Ricorda la modalità selezionata; Sistema segue le modifiche alle preferenze del sistema operativo. I token di colore condivisi vengono applicati prima del mount del client e PrismProvider gestisce gli aggiornamenti live del tema.
- Il marchio nell'intestazione si dispiega al passaggio del mouse o al focus da tastiera e poi torna alla posizione iniziale. Rimane fermo quando è richiesta la riduzione del movimento.
- L'inventario delle API viene recuperato solo quando la relativa island è presente nella pagina.
- La sezione attiva segue il documento su desktop e dispositivi mobili. I breadcrumb collegano alle pagine padre pubblicate. Su schermi stretti, **In questa pagina** apre i link alle sezioni e l'esportazione Markdown. Le pagine prive di sezioni offrono **Opzioni della pagina**.
- Precedente e Successiva seguono il menu laterale sinistro nell'ordine di lettura. Quando un collegamento attraversa il confine di una categoria, la riga direzionale indica la categoria di destinazione.
- La navigazione e i contenuti della pagina restano collegamenti ordinari e HTML statico. I controlli del tema e della ricerca si abilitano quando i relativi gestori client sono pronti; il documento e la navigazione rimangono utilizzabili senza JavaScript.

L'inventario delle API viene generato dai manifest pubblici dei pacchetti e dai re-export TypeScript. Verifica che ogni entry point disponga di una guida, ma non dimostra che ogni comportamento abbia un esempio completo.

## Una pagina per persone e strumenti {#a-page-for-people-and-tools}

Le schede interattive per il formato di lettura e i collegamenti diretti al mirror Markdown in questa sezione richiedono Lumen 0.4.8 o versione successiva.

Scegli un formato per la guida per gli autori. Tutti e tre i collegamenti fanno parte del documento statico. Usa i tasti freccia per cambiare scheda, oppure Inizio e Fine per passare a una delle due estremità.

:::tabs{label="Formati di lettura pubblici"}
:::tab{label="HTML" value="html"}
Usa la [guida per gli autori](./authoring.md) per provare il diagramma e il playground.
:::
:::tab{label="Markdown" value="markdown"}
Leggi la [guida per gli autori in Markdown](/it/docs/lumen/authoring.md) per riutilizzarne testo e codice.
:::
:::tab{label="Indice agenti" value="agents"}
Trova i documenti pubblici nell'[indice per agenti](https://omnitron.dev/llms.txt).
:::
:::

Il codice Markdown seguente genera questo gruppo. Aggiungi una `syncKey` condivisa a più gruppi nella stessa pagina quando la medesima scelta deve seguire il lettore. Assegna alle scelte corrispondenti lo stesso `value`.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Preservare i link pubblici {#preserving-public-links}

La migrazione registra l'inventario delle rotte e delle ancore del sito precedente compilato in `migration/url-contract.json`. La validazione confronta il nuovo output con tale contratto e controlla i link interni nell'HTML emesso, inclusi i target dei frammenti. Le modifiche ai contenuti devono mantenere le ancore utili dall'esterno oppure fornire un reindirizzamento esplicito sottoposto a revisione.

### Pacchetti di layout, ricerca e migrazione {#layout-search-and-migration-packages}

Questo sito compone la propria shell di pagina e la ricerca locale a partire da `@omnitron-dev/lumen-ui` e preserva la parità delle rotte di Docusaurus con `@omnitron-dev/lumen-migrate`:

| Entry point | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Esegui `@omnitron-dev/lumen-migrate` da riga di comando per convertire un corpus Docusaurus esistente e verificare l'esatta parità di rotte e ancore:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Contratto di migrazione e limiti di sicurezza (`@omnitron-dev/lumen-migrate`):**

- **Staging e proprietà della destinazione:** `docusaurus` converte prima i file in una directory privata `.lumen-migrate-stage-*` e verifica la parità di rotte e ancore prima di acquisire in modo esclusivo una `targetDir` **non esistente** (`mkdir` con modalità `0700`; le directory esistenti — anche vuote — e i link simbolici vengono rifiutati, mentre la directory padre deve già esistere). La copia in `targetDir` **non** è uno scambio atomico di directory: una copia non riuscita conserva sia il percorso di staging sia l'eventuale destinazione incompleta acquisita per consentire l'ispezione da parte dell'operatore. Sorgente e destinazione devono essere percorsi fisici separati e non sovrapposti; il sorgente rimane di sola lettura.
- **Ambito e limiti della conversione:** seleziona `<sourceDir>/docs` se presente (altrimenti `<sourceDir>`), converte i file `.md`/`.mdx`/`.pdx` in `.pdx` e copia gli altri asset byte per byte. Il parsing di configurazioni e sidebar è strettamente statico: le espressioni JS/TS dinamiche falliscono in modo esplicito e i componenti React personalizzati, i plugin, i temi e `package.json` non vengono convertiti. I limiti di ammissione (`DOCUMENTATION_LIMITS`) fissano il tetto degli input a `10,000` voci, `64` livelli di directory, `16 MiB` per file e `128 MiB` totali. `verify` termina con codice `1` in caso di qualsiasi rotta mancante o mancata corrispondenza nella parità delle ancore. I principali tipi esportati includono `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` e l'unione `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Come funzionano le guide interattive {#interactive-guides}

La [guida dettagliata HTTP](../getting-started/quickstart.md#inside-the-call) utilizza due chiamate catturate dall'SDK pubblicato. Entrambe vengono inviate allo stesso servizio Titan locale. Cambia soltanto la versione richiesta dal client. La pagina può mostrare la richiesta, la risposta e gli identificatori corrispondenti senza un'API attiva.

Il [generatore di comandi stack](../omnitron/cli.md#inspect-one-stack) formatta nomi e opzioni di sola lettura nel browser. Lumen renderizza un esempio sul server, quindi attiva i controlli quando li raggiungi. Il layout utilizza la palette Prism condivisa, la navigazione per intestazioni e i controlli di copia. Gli stili SSR comuni ricevono un fingerprint una sola volta per build. I normali listati di codice omettono i wrapper di riga aggiuntivi, mentre gli esempi annotati li mantengono.

## Sorgenti e distribuzione {#source-and-distribution}

Il sito web e il framework si trovano in repository separati. I lettori possono usare la versione HTML,
il Markdown e l'indice per agenti senza un account. La build di Pages scarica
i pacchetti in modo anonimo dal [registro Omnitron](../getting-started/package-registry.md).
Verifica gli archivi del package manager rispetto ai relativi lockfile e controlla
le versioni bloccate dei pacchetti tramite OSV. Solo l'output statico accettato viene pubblicato su Pages.

La CI installa le versioni rilasciate
di Lumen e Prism dal lockfile del sito web, quindi verifica la documentazione
rispetto all'esatto commit Omni registrato in `src/data/api-index.json`. Tale commit
può includere API di piattaforma più recenti, ma deve essere già disponibile su GitHub prima
che il sito web venga inviato con un push. L'indice delle API utilizza la stessa revisione per i link
alle dichiarazioni. Un controllo locale sui sorgenti andato a buon fine non garantisce che la CI possa recuperarlo.

Utilizza il normale flusso di lavoro dell'SDK Omnitron per un checkout di sviluppo e le versioni
rilasciate dei pacchetti per la distribuzione. Una versione candidata dell'SDK non ancora pubblicata deve essere
qualificata esplicitamente; un collegamento locale a una dipendenza non dimostra un'installazione
riproducibile dal registro. Gli esempi interattivi devono funzionare con il renderer bloccato.

Consulta la guida alla [contribuzione](../community/contributing.md) per il flusso di lavoro del progetto e la pagina sulla [compatibilità](../reference/compatibility.md) per le versioni supportate.


## Vedi anche {#see-also}

- [Architettura di Lumen](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Confronto ingegneristico](./comparison.md)
- [Redazione dei contenuti](./authoring.md)
