---
id: "it/lumen/this-site"
slug: "/it/docs/lumen/this-site"
title: "Come è costruito questo manuale"
description: "Scopri come omnitron.dev compila, verifica e pubblica le proprie pagine, la ricerca locale e le esportazioni Markdown."
locale: "it"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# Come è costruito questo manuale {#how-this-manual-is-built}

Questo repository utilizza la CLI ordinaria di Lumen. Il suo layout impiega i componenti di navigazione di Lumen e l'identità condivisa di Prism usata da Omnitron Console.

## Il percorso di build {#the-build-path}

1. Il task nativo `build` di Xec esegue Lumen, quindi verifica le rotte emesse. `lumen.config.ts` dichiara le directory di documenti e pagine, il layout SSR, il registro condiviso delle island e l'entry client.
2. Lumen analizza il corpus, risolve le rotte pubbliche e controlla i link interni e le ancore.
3. La proiezione per il pubblico fornisce l'HTML, la ricerca e le esportazioni Markdown.
4. Gli esempi React registrati vengono renderizzati con il contesto della pagina durante la build, inclusi i moduli lazy. Vite crea il bundle dell'entry client dichiarata; `LumenShell` mantiene visibile l'anteprima statica finché la sua sostituzione interattiva non viene applicata.
5. La generazione completata sostituisce l'output precedente dopo che l'intero inventario è stato scritto. Un controllo dei contenuti fallito mantiene la generazione precedente.

Non è richiesta alcuna RPC applicativa per leggere o effettuare ricerche in questo manuale statico.

I comandi di build, controllo, anteprima, sviluppo ed esportazione del corpus caricano lo stesso grafo eseguibile del progetto, inclusi `import.meta.glob` e gli import dei sorgenti raw. Le integrazioni programmatiche usano `withLumenProject(root, async ({ config, build }) => { ... })` e completano il proprio lavoro prima che tale callback ritorni.

Vite compila insieme la configurazione attendibile, il layout e il renderer. I componenti locali e i pacchetti importati condividono le dipendenze peer di React del progetto. Lumen mantiene in memoria i moduli server compilati durante le build e l'avvio dell'anteprima, inclusi gli import lazy. Questo evita una scrittura su disco per ogni chunk JavaScript. I file pubblicati, l'inventario e lo snapshot di anteprima richiedono comunque spazio su disco.

Le risorse del browser entrano tramite `clientEntry`, `stylesheets` o `publicDir`. Il CSS importato dal layout server o dagli esempi registrati, inclusi i relativi font e immagini, entra nella stessa generazione di output verificata. Il compilatore preserva i confini dei moduli lazy, quindi un componente browser differito non viene valutato durante la build di un'anteprima statica non correlata. Gli import JavaScript lato server di URL di risorse richiedono asset inline o URL pubblici espliciti; file emessi in conflitto fanno fallire la build.

### Precaricare il font che il browser utilizzerà {#client-asset-url}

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

Questa ricerca non emette nuovi file. L'URL include già il prefisso di deployment. Ometti il preload se il file binario è stato incorporato inline, se il sorgente mappa verso più output, se il file è mancante o se il client non dispone di metadati di build. Nel pannello di rete del browser, filtra per `woff2` e verifica che il preload e il CSS condividano una richiesta alla prima visita a freddo.

Per fogli di stile server e client identici nella stessa directory degli asset, Lumen può riutilizzare un unico URL in entrambe le posizioni. Mantenere entrambi i link preserva la cascata. Directory diverse possono risolvere gli URL relativi in modo differente, quindi tali risorse restano separate.

Lumen raccoglie inoltre l'[inizializzatore del tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e il [posizionamento della barra laterale](../frontend/prism/components.md#sidebar-position) di Prism durante il rendering di una pagina. Nessuno dei due richiede un secondo script del sito.

### Sostituire una generazione completa {#replace-generation}

La pubblicazione salva un piccolo journal di ripristino prima di spostare l'output precedente. Dopo un'interruzione, il comando build o serve successivo verifica la proprietà e gli hash dei file prima di mantenere la nuova generazione completa o ripristinare quella precedente completa. `lumen serve` mantiene uno snapshot verificato fino all'arresto; riavvialo per vedere in anteprima una build successiva. Non puntare un altro server di sviluppo sull'output mutabile durante la ricompilazione. Si tratta di una sostituzione di directory ripristinabile su un filesystem locale macOS o Linux, con un breve intervallo durante la ridenominazione; la pubblicazione su Windows non è supportata.

## Cosa è interattivo {#what-is-interactive}

- L'intestazione apre la finestra di ricerca locale di Lumen.
- Gli esempi Prism ordinari includono la propria anteprima iniziale e il sorgente nell'HTML statico. I loro controlli si abilitano quando gli handler sono pronti. Gli esempi immediati lasciano che il caricamento asincrono raggiunga il confine esterno di Lumen, che conserva l'anteprima statica completa; non la sostituiscono con un segnaposto di caricamento. Gli esempi che richiedono librerie solo browser offrono esplicitamente **Carica esempio**, invece di fallire silenziosamente durante la build.
- L'[esploratore dell'architettura di Lumen](./architecture.md#explore-the-pipeline) mostra output riproducibili del compilatore/corpus e una vera interazione React locale, utilizzando lo stesso registro degli esempi di Prism.
- L'indice API filtra i simboli pubblici generati per pacchetto, percorso di importazione e tipo.
- La guida alla scrittura esegue JavaScript modificabile all'interno di un worker QuickJS delimitato e renderizza un diagramma Mermaid con il motore effettivo del browser.
- Le annotazioni di tipo e la composizione tipografica matematica vengono generate durante la build e restano leggibili senza JavaScript.
- Il menu del tema offre Chiaro, Scuro e Sistema. Ricorda la modalità selezionata; Sistema segue le modifiche alla preferenza del sistema operativo. I token di colore condivisi si applicano prima del mount del client e PrismProvider gestisce gli aggiornamenti del tema in tempo reale.
- Il marchio nell'intestazione si apre al passaggio del mouse o al focus da tastiera e poi torna alla posizione iniziale. Rimane fermo quando viene richiesta la riduzione del movimento.
- L'inventario API viene recuperato solo quando la relativa island è presente nella pagina.
- La sezione attiva segue il documento su desktop e mobile. I breadcrumb rimandano alle pagine padre pubblicate. Su uno schermo stretto, **In questa pagina** apre i link delle sezioni e l'esportazione Markdown. Le pagine senza sezioni offrono **Opzioni pagina**.
- Precedente e Successivo seguono il menu a sinistra in ordine di lettura. Quando un link attraversa un confine di categoria, la riga di direzione indica il nome della categoria di destinazione.
- La navigazione e i contenuti della pagina restano link ordinari e HTML statico. I controlli del tema e della ricerca si abilitano dopo che i relativi handler client sono pronti; il documento e la navigazione rimangono utilizzabili senza JavaScript.

L'inventario API viene generato dai manifest pubblici dei pacchetti e dai re-export TypeScript. Verifica che ogni entry point abbia una guida; non dimostra che ogni comportamento disponga di un esempio completo.

## Una pagina per persone e strumenti {#a-page-for-people-and-tools}

Le schede interattive del formato di lettura e i link diretti al mirror Markdown in questa sezione richiedono Lumen 0.4.8 o versioni successive.

Scegli un formato per la guida alla scrittura. Tutti e tre i link fanno parte del documento statico. Usa i tasti freccia per cambiare scheda, oppure Inizio e Fine per saltare a ciascuna estremità.

:::tabs{label="Formati di lettura pubblici"}
:::tab{label="HTML" value="html"}
Usa la [guida alla scrittura](./authoring.md) per provare il diagramma e il playground.
:::
:::tab{label="Markdown" value="markdown"}
Leggi la [guida alla scrittura in Markdown](/it/docs/lumen/authoring.md) per riutilizzarne il testo e il codice.
:::
:::tab{label="Indice agenti" value="agents"}
Trova i documenti pubblici nell'[indice agenti](https://omnitron.dev/llms.txt).
:::
:::

Il Markdown seguente produce questo gruppo. Aggiungi una `syncKey` condivisa a più gruppi nella stessa pagina quando la stessa scelta deve seguire il lettore. Assegna alle scelte corrispondenti lo stesso `value`.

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

La migrazione registra l'inventario delle rotte e delle ancore del sito compilato in precedenza in `migration/url-contract.json`. La validazione confronta il nuovo output con tale contratto e controlla i link interni nell'HTML emesso, inclusi i target dei frammenti. Le modifiche ai contenuti devono mantenere le ancore utili dall'esterno o fornire un redirect esplicito e revisionato.

### Pacchetti di layout, ricerca e migrazione {#layout-search-and-migration-packages}

Questo sito compone la shell della pagina e la ricerca locale da `@omnitron-dev/lumen-ui` e preserva la parità delle rotte Docusaurus con `@omnitron-dev/lumen-migrate`:

| Entry point | Export principali |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Esegui `@omnitron-dev/lumen-migrate` da riga di comando per convertire un corpus Docusaurus esistente con staging atomico e verificare l'esatta parità di rotte e ancore:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## Come funzionano le guide interattive {#interactive-guides}

La [procedura guidata HTTP](../getting-started/quickstart.md#inside-the-call) utilizza due chiamate acquisite dall'SDK pubblicato. Entrambe vengono inviate allo stesso servizio Titan locale. Cambia solo la versione richiesta dal client. La pagina può mostrare la richiesta, la risposta e gli identificatori corrispondenti senza un'API attiva.

Il [costruttore di comandi stack](../omnitron/cli.md#inspect-one-stack) formatta nomi e opzioni di sola lettura nel browser. Lumen renderizza un esempio sul server, quindi attiva i controlli quando li raggiungi. Il layout utilizza la palette Prism condivisa, la navigazione per intestazioni e i controlli di copia. Gli stili SSR comuni vengono sottoposti a fingerprinting una volta per build. I listati di codice ordinari omettono i wrapper di riga aggiuntivi, mentre gli esempi annotati li mantengono.

## Sorgenti e distribuzione {#source-and-distribution}

Il sito web e il framework sono repository separati. I lettori possono utilizzare l'HTML, il Markdown e l'indice agenti senza un account. La build di Pages scarica i pacchetti in modo anonimo dal [registro Omnitron](../getting-started/package-registry.md). Verifica gli archivi del package manager rispetto ai relativi lockfile e controlla le versioni bloccate dei pacchetti con OSV. Solo l'output statico accettato viene pubblicato su Pages.

La CI installa le versioni rilasciate di Lumen e Prism dal lockfile del sito web, quindi verifica la documentazione rispetto al commit esatto di Omni registrato in `src/data/api-index.json`. Tale commit può includere API della piattaforma più recenti, ma deve essere già disponibile su GitHub prima che il sito web venga pushato. L'indice API utilizza la stessa revisione per i link alle dichiarazioni. Un controllo locale dei sorgenti riuscito non garantisce che la CI possa recuperarlo.

Usa il normale flusso di lavoro dell'SDK Omnitron per un checkout di sviluppo e le versioni rilasciate dei pacchetti per la distribuzione. Un candidato SDK non pubblicato deve essere qualificato esplicitamente; un collegamento a una dipendenza locale non costituisce prova di un'installazione riproducibile dal registro. Gli esempi interattivi devono funzionare con il renderer bloccato.

Consulta [contribuire](../community/contributing.md) per il flusso di lavoro del progetto e [compatibilità](../reference/compatibility.md) per le versioni supportate.


## Vedi anche {#see-also}

- [Architettura di Lumen](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Confronto tecnico](./comparison.md)
- [Scrittura dei contenuti](./authoring.md)
