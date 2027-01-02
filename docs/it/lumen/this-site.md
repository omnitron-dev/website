---
id: "it/lumen/this-site"
slug: "/it/docs/lumen/this-site"
title: "Come è costruito questo manuale"
description: "Scopri come omnitron.dev compila, verifica e pubblica le proprie pagine, la ricerca locale e le esportazioni Markdown."
locale: "it"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# Come è costruito questo manuale {#how-this-manual-is-built}

Questo repository utilizza la CLI standard di Lumen. Il suo layout impiega i componenti di navigazione di Lumen e l'identità condivisa di Prism adottata da Omnitron Console.

## Il percorso di build {#the-build-path}

1. Il task nativo Xec `build` esegue Lumen, quindi verifica le route emesse. `lumen.config.ts` dichiara le directory dei documenti e delle pagine, `titleTemplate: '{title} · {site}'` per titoli coerenti nelle schede del browser, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` per un catalogo `llms-full.txt` per lingua suddiviso in parti da 1 MiB in tutte le 16 lingue, il layout SSR, il registro condiviso delle island e l'entry client.
2. Lumen analizza il corpus, risolve le route pubbliche e verifica i link interni e le ancore.
3. La proiezione per il pubblico esterno fornisce HTML, ricerca ed esportazioni Markdown.
4. Gli esempi React registrati vengono renderizzati con il contesto della pagina durante la build, inclusi i moduli lazy. Vite impacchetta l'entry client dichiarata; `LumenShell` mantiene visibile l'anteprima statica finché il suo sostituto interattivo non completa il commit.
5. La generazione completata sostituisce l'output precedente dopo che l'intero inventario è stato scritto. Un controllo dei contenuti non superato mantiene la generazione precedente.

Non è necessaria alcuna RPC applicativa per leggere o eseguire ricerche in questo manuale statico.

I comandi di build, verifica, anteprima, sviluppo ed esportazione del corpus caricano lo stesso grafo di progetto eseguibile, inclusi `import.meta.glob` e gli import di sorgenti raw. Le integrazioni programmatiche usano `withLumenProject(root, async ({ config, build }) => { ... })` e completano il proprio lavoro prima che la callback ritorni.

Vite compila insieme la configurazione attendibile, il layout e il renderer. I componenti locali e i pacchetti importati condividono le dipendenze peer React del progetto. Lumen mantiene in memoria i moduli server compilati durante le build e l'avvio dell'anteprima, inclusi gli import lazy. Ciò risparmia una scrittura su disco per ogni chunk JavaScript. I file pubblicati, l'inventario e lo snapshot di anteprima richiedono comunque spazio su disco.

Le risorse del browser entrano tramite `clientEntry`, `stylesheets` o `publicDir`. Il CSS importato dal layout server o dagli esempi registrati, inclusi i relativi font e immagini, entra nella stessa generazione di output verificata. Il compilatore preserva i confini dei moduli lazy, in modo che un componente browser differito non venga valutato durante la build di un'anteprima statica non correlata. Gli import JavaScript lato server di URL di risorse richiedono asset inline o URL pubblici espliciti; file emessi in conflitto fanno fallire la build.

### Precaricare il font che userà il browser {#client-asset-url}

Supponiamo che un foglio di stile client faccia riferimento a `./book.woff2` e che quel file si trovi accanto al modulo del layout. La build client può rinominarlo con un hash del contenuto. Nel layout server, richiedi a `clientAssetUrl` l'URL emesso in modo che il preload e il foglio di stile richiedano lo stesso file.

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

Questa ricerca non emette nuovi file. L'URL include già il prefisso di deployment. Ometti il preload se il file binario è stato incorporato inline, se il sorgente mappa su più output, se il file è mancante o se il client non dispone di metadati di build. Nel pannello Network del browser, filtra per `woff2` e verifica che il preload e il CSS condividano la stessa richiesta a una prima visita a freddo.

Per fogli di stile server e client identici nella stessa directory degli asset, Lumen può riutilizzare un unico URL in entrambe le posizioni. Mantenere entrambi i link preserva la cascata. Directory diverse possono risolvere diversamente gli URL relativi, quindi tali risorse restano separate.

Lumen raccoglie inoltre l'[inizializzatore del tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e il [posizionamento della barra laterale](../frontend/prism/components.md#sidebar-position) di Prism durante il rendering di una pagina. Nessuno dei due richiede un secondo script del sito.

### Sostituire una generazione completa {#replace-generation}

La pubblicazione rende persistente un piccolo journal di ripristino prima di spostare l'output precedente. Dopo un'interruzione, la build o il comando serve successivo verifica la proprietà e gli hash dei file prima di mantenere la nuova generazione completa o ripristinare quella precedente completa. `lumen serve` mantiene uno snapshot verificato fino allo spegnimento; riavvialo per vedere l'anteprima di una build successiva. Non puntare un altro server di sviluppo sull'output mutabile durante una ricompilazione. Si tratta di una sostituzione di directory recuperabile su un filesystem locale macOS o Linux, con una breve finestra di ridenominazione; la pubblicazione su Windows non è supportata.

## Cosa è interattivo {#what-is-interactive}

- L'intestazione apre la finestra di dialogo di ricerca locale di Lumen.
- I normali esempi Prism includono la loro anteprima iniziale e il codice sorgente nell'HTML statico. I loro controlli si abilitano quando gli handler sono pronti. Gli esempi immediati lasciano che il caricamento asincrono raggiunga il confine esterno di Lumen, che conserva l'anteprima statica completa; non la sostituiscono con un segnaposto di caricamento. Gli esempi che richiedono librerie esclusive del browser offrono esplicitamente **Carica esempio**, invece di fallire silenziosamente durante la build.
- L'[esploratore dell'architettura di Lumen](./architecture.md#explore-the-pipeline) mostra output riproducibili del compilatore/corpus e una vera interazione React locale, utilizzando lo stesso registro di esempi Prism.
- L'indice delle API filtra i simboli pubblici generati per pacchetto, percorso di importazione e tipo.
- La guida all'authoring esegue JavaScript modificabile all'interno di un worker QuickJS limitato e renderizza un diagramma Mermaid con il motore effettivo del browser.
- Le annotazioni di tipo e la composizione tipografica matematica vengono generate durante la build e rimangono leggibili senza JavaScript.
- Il menu del tema offre Chiaro, Scuro e Sistema. Ricorda la modalità selezionata; Sistema segue le modifiche alla preferenza del sistema operativo. I token di colore condivisi vengono applicati prima del mount del client e PrismProvider gestisce gli aggiornamenti dinamici del tema.
- Il marchio nell'intestazione si dispiega al passaggio del mouse o al focus da tastiera e poi torna alla posizione iniziale. Rimane fermo quando è richiesta la riduzione del movimento.
- L'inventario delle API viene recuperato solo quando la relativa island è presente nella pagina.
- La sezione attiva segue il documento su desktop e mobile. I breadcrumb rimandano alle pagine padre pubblicate. Su uno schermo stretto, **In questa pagina** apre i link alle sezioni e l'esportazione Markdown. Le pagine senza sezioni offrono **Opzioni pagina**.
- Precedente e Successivo seguono il menu a sinistra nell'ordine di lettura. Quando un link attraversa il confine di una categoria, la riga di direzione indica il nome della categoria di destinazione.
- La navigazione e i contenuti della pagina restano link ordinari e HTML statico. I controlli del tema e della ricerca si abilitano dopo che i rispettivi handler client sono pronti; il documento e la navigazione rimangono utilizzabili senza JavaScript.

L'inventario delle API viene generato dai manifest dei pacchetti pubblici e dai re-export TypeScript. Verifica che ogni punto di ingresso disponga di una guida; non dimostra che ogni comportamento abbia un esempio completo.

## Una pagina per persone e strumenti {#a-page-for-people-and-tools}

Le schede interattive per il formato di lettura e i link diretti al mirror Markdown in questa sezione richiedono Lumen 0.4.8 o successivo.

Scegli un formato per la guida all'authoring. Tutti e tre i link fanno parte del documento statico. Usa i tasti freccia per cambiare scheda oppure Home e Fine per saltare a una delle due estremità.

:::tabs{label="Formati di lettura pubblici"}
:::tab{label="HTML" value="html"}
Usa la [guida all'authoring](./authoring.md) per provare il diagramma e il playground.
:::
:::tab{label="Markdown" value="markdown"}
Leggi la [guida all'authoring in Markdown](/it/docs/lumen/authoring.md) per riutilizzarne il testo e il codice.
:::
:::tab{label="Indice per agenti" value="agents"}
Trova i documenti pubblici nell'[indice per agenti](https://omnitron.dev/llms.txt).
:::
:::

Il Markdown qui sotto produce questo gruppo. Aggiungi un `syncKey` condiviso a più gruppi nella stessa pagina quando la stessa scelta deve seguire il lettore. Assegna alle scelte corrispondenti lo stesso `value`.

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

La migrazione registra l'inventario delle route e delle ancore del sito compilato in precedenza in `migration/url-contract.json`. La validazione confronta il nuovo output con tale contratto e verifica i link interni nell'HTML emesso, inclusi i target dei frammenti. Le modifiche ai contenuti devono mantenere le ancore utili esternamente oppure fornire un reindirizzamento esplicito sottoposto a revisione.

### Pacchetti di layout, ricerca e migrazione {#layout-search-and-migration-packages}

Questo sito compone la shell della pagina e la ricerca locale a partire da `@omnitron-dev/lumen-ui` e preserva la parità delle route Docusaurus con `@omnitron-dev/lumen-migrate`:

| Punto di ingresso | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (include `translationMissing` e `sectionMissing` in tutti gli 8 cataloghi integrati), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Esegui `@omnitron-dev/lumen-migrate` dalla riga di comando per convertire un corpus Docusaurus esistente e verificare la parità esatta di route e ancore:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Contratto di migrazione e confini di sicurezza (`@omnitron-dev/lumen-migrate`):**

- **Staging e proprietà della destinazione:** `docusaurus` converte i file prima in una directory privata `.lumen-migrate-stage-*` e verifica la parità di route/ancore prima di rivendicare in modo esclusivo una `targetDir` **non esistente** (`mkdir` con modalità `0700`; le directory esistenti — anche se vuote — e i link simbolici vengono rifiutati, e la directory padre deve già esistere). La copia in `targetDir` **non** è uno scambio atomico di directory: una copia non riuscita conserva sia il percorso di staging sia qualsiasi destinazione incompleta rivendicata per l'ispezione dell'operatore. Sorgente e destinazione devono essere percorsi fisici separati e non sovrapposti; il sorgente rimane di sola lettura.
- **Ambito e limiti della conversione:** Seleziona `<sourceDir>/docs` quando presente (altrimenti `<sourceDir>`), converte i file `.md`/`.mdx`/`.pdx` in `.pdx` e copia gli altri asset byte per byte. Il parsing di configurazione e sidebar è rigorosamente statico — le espressioni JS/TS dinamiche falliscono esplicitamente, mentre i componenti React personalizzati, i plugin, i temi e `package.json` non vengono convertiti. I limiti di ammissione (`DOCUMENTATION_LIMITS`) fissano un tetto di `10,000` voci in ingresso, `64` livelli di directory, `16 MiB` per file e `128 MiB` in totale. `verify` esce con codice `1` in caso di qualsiasi route mancante o mancata corrispondenza nella parità delle ancore. I tipi esportati principali includono `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` e l'unione `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Come funzionano le guide interattive {#interactive-guides}

La [guida passo passo HTTP](../getting-started/quickstart.md#inside-the-call) utilizza due chiamate acquisite dall'SDK pubblicato. Entrambe puntano allo stesso servizio Titan locale. Cambia soltanto la versione richiesta dal client. La pagina può mostrare la richiesta, la risposta e gli identificativi corrispondenti senza un'API attiva.

Il [generatore di comandi dello stack](../omnitron/cli.md#inspect-one-stack) formatta nomi e opzioni di sola lettura nel browser. Lumen renderizza un esempio sul server, quindi attiva i controlli quando li raggiungi. Il layout utilizza la palette condivisa di Prism, la navigazione tra le intestazioni e i controlli di copia. Gli stili SSR comuni vengono sottoposti a fingerprinting una sola volta per build. I normali listati di codice omettono i wrapper di riga aggiuntivi, mentre gli esempi annotati li mantengono.

## Sorgenti e distribuzione {#source-and-distribution}

Il sito web e il framework sono repository separati. I lettori possono utilizzare l'HTML, il Markdown e l'indice per agenti senza un account. La build di Pages scarica i pacchetti in modo anonimo dal [registro Omnitron](../getting-started/package-registry.md). Verifica gli archivi del package manager rispetto ai relativi lockfile e controlla le versioni bloccate dei pacchetti tramite OSV. Solo l'output statico accettato viene distribuito su Pages.

La CI installa le versioni rilasciate di Lumen e Prism dal lockfile del sito web, quindi verifica la documentazione rispetto al commit esatto di Omni registrato in `src/data/api-index.json`. Tale commit può includere API della piattaforma più recenti, ma deve essere già disponibile su GitHub prima del push del sito web. L'indice delle API utilizza la stessa revisione per i link alle dichiarazioni. Un controllo locale dei sorgenti riuscito non garantisce che la CI possa recuperarlo.

Utilizza il normale flusso di lavoro dell'SDK di Omnitron per un checkout di sviluppo e le versioni rilasciate dei pacchetti per la distribuzione. Una versione candidata dell'SDK non pubblicata deve essere qualificata esplicitamente; un collegamento a una dipendenza locale non dimostra la riproducibilità di un'installazione dal registro. Gli esempi live devono funzionare con il renderer bloccato.

Consulta [contribuire](../community/contributing.md) per il flusso di lavoro del progetto e [compatibilità](../reference/compatibility.md) per le versioni supportate.


## Vedi anche {#see-also}

- [Architettura di Lumen](./architecture.md)
- [Showcase funzionante](./showcase.md)
- [Confronto tecnico](./comparison.md)
- [Redazione dei contenuti](./authoring.md)
