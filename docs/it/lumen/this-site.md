---
id: "it/lumen/this-site"
slug: "/it/docs/lumen/this-site"
title: "Come è costruito questo manuale"
description: "Scopri come omnitron.dev compila, verifica e pubblica le proprie pagine, la ricerca locale e le esportazioni in Markdown."
locale: "it"
canonicalId: "lumen/this-site"
canonicalSha256: "4d5ab4940a12fe19"
---

# Come è costruito questo manuale {#how-this-manual-is-built}

Questo repository utilizza la CLI standard di Lumen. Il suo layout impiega i componenti di navigazione di Lumen e l'identità condivisa Prism utilizzata da Omnitron Console.

## Il percorso di build {#the-build-path}

1. Il task nativo Xec `build` esegue Lumen, quindi verifica le route generate. `lumen.config.ts` dichiara le directory dei documenti e delle pagine, il layout SSR, il registro condiviso degli island e l'entry client.
2. Lumen analizza il corpus, risolve le route pubbliche e verifica i link interni e le ancore.
3. La proiezione per il pubblico fornisce HTML, ricerca ed esportazioni in Markdown.
4. Gli esempi React registrati vengono renderizzati con il contesto della pagina durante la build, inclusi i moduli lazy. Vite crea il bundle dell'entry client dichiarata; `LumenShell` mantiene visibile l'anteprima statica finché il relativo sostituto interattivo non completa il commit.
5. La generazione completata sostituisce l'output precedente dopo la scrittura dell'intero inventario. Un controllo dei contenuti fallito mantiene la generazione precedente.

Non è necessaria alcuna RPC applicativa per leggere o effettuare ricerche in questo manuale statico.

I comandi di build, verifica, anteprima, sviluppo ed esportazione del corpus caricano lo stesso grafo eseguibile del progetto, inclusi `import.meta.glob` e gli import di sorgenti raw. Le integrazioni programmatiche usano `withLumenProject(root, async ({ config, build }) => { ... })` e completano il proprio lavoro prima che la callback ritorni.

Vite compila insieme la configurazione trusted, il layout e il renderer. I componenti locali
e i pacchetti importati condividono le dipendenze peer di React del progetto. Lumen mantiene
in memoria i moduli server compilati durante le build e l'avvio dell'anteprima, inclusi
gli import lazy. Questo evita una scrittura su disco per ogni chunk JavaScript. I file pubblicati,
l'inventario e lo snapshot dell'anteprima richiedono comunque spazio su disco.

Le risorse del browser entrano tramite `clientEntry`, `stylesheets` o `publicDir`. Il CSS importato dal layout server o dagli esempi registrati, inclusi i relativi font e immagini, entra nella stessa generazione di output verificata. Il compilatore preserva i confini dei moduli lazy, quindi un componente browser differito non viene valutato durante la generazione di un'anteprima statica non correlata. Gli import JavaScript lato server degli URL delle risorse richiedono asset inline oppure URL pubblici espliciti; eventuali file generati in conflitto fanno fallire la build.

### Precaricare il font che il browser utilizzerà {#client-asset-url}

Supponiamo che un foglio di stile client faccia riferimento a `./book.woff2` e che tale file si trovi
accanto al modulo del layout. La build client può rinominarlo con un content hash.
Nel layout server, richiedi a `clientAssetUrl` l'URL generato in modo che
il preload e il foglio di stile richiedano lo stesso file.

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

Questa ricerca non genera nuovi file. L'URL include già il prefisso di
distribuzione. Ometti il preload se il file binario è stato incorporato inline, se il sorgente mappa su
più output, se il file è mancante o se il client non dispone di metadati di build.
Nel pannello di rete del browser, filtra per `woff2` e verifica che il
preload e il CSS condividano la stessa richiesta a una prima visita a freddo.

Per fogli di stile server e client identici nella stessa directory degli asset,
Lumen può riutilizzare un unico URL in entrambe le posizioni. Mantenere entrambi i link preserva
la cascata. Directory diverse possono risolvere gli URL relativi in modo differente,
pertanto tali risorse restano separate.

Lumen raccoglie inoltre l'[inizializzatore del tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)
di Prism e il [posizionamento della barra laterale](../frontend/prism/components.md#sidebar-position)
durante il rendering di una pagina. Nessuno dei due richiede un secondo script del sito.

### Sostituire una generazione completa {#replace-generation}

La pubblicazione salva un piccolo journal di ripristino prima di spostare l'output precedente.
Dopo un'interruzione, la build o il comando serve successivo verifica la proprietà e gli hash dei file
prima di mantenere la nuova generazione completa o ripristinare quella precedente
completa. `lumen serve` mantiene uno snapshot verificato fino allo spegnimento; riavvialo per vedere l'anteprima
di una build successiva. Non puntare un altro server di sviluppo all'output mutabile
mentre è in corso una ricostruzione. Si tratta di una sostituzione recuperabile della directory su un filesystem locale macOS o
Linux, con un breve intervallo di rinomina; la pubblicazione su Windows non è supportata.

## Cosa è interattivo {#what-is-interactive}

- L'intestazione apre la finestra di ricerca locale di Lumen.
- Gli esempi Prism ordinari includono la propria anteprima iniziale e il sorgente nell'HTML statico. I relativi controlli si attivano quando gli handler sono pronti. Gli esempi immediati lasciano che il caricamento asincrono raggiunga il confine esterno di Lumen, che mantiene l'anteprima statica completa; non la sostituiscono con un segnaposto di caricamento. Gli esempi che richiedono librerie solo-browser offrono esplicitamente **Carica esempio**, invece di fallire silenziosamente durante la build.
- L'[esploratore dell'architettura di Lumen](./architecture.md#explore-the-pipeline) mostra output riproducibili del compilatore/corpus e una reale interazione React locale, utilizzando lo stesso registro di esempi Prism.
- L'indice API filtra i simboli pubblici generati per pacchetto, percorso di importazione e tipo.
- La guida per gli autori esegue JavaScript modificabile all'interno di un worker QuickJS delimitato e renderizza un diagramma Mermaid con il vero motore del browser.
- Le annotazioni di tipo e la composizione tipografica matematica vengono generate durante la build e restano leggibili senza JavaScript.
- Il menu del tema offre le modalità Chiaro, Scuro e Sistema. Ricorda la modalità selezionata;
  Sistema segue le modifiche alle preferenze del sistema operativo. I token di colore condivisi
  vengono applicati prima del mount del client e PrismProvider gestisce gli aggiornamenti dinamici del tema.
- Il marchio nell'intestazione si apre al passaggio del mouse o al focus da tastiera e poi ritorna alla posizione iniziale.
  Resta fermo quando è richiesta la riduzione del movimento.
- L'inventario delle API viene recuperato solo quando il relativo island è presente nella pagina.
- La sezione attiva segue il documento su desktop e mobile. I breadcrumb collegano alle pagine padre pubblicate. Su uno schermo stretto, **In questa pagina** apre i link delle sezioni e l'esportazione in Markdown. Le pagine senza sezioni offrono **Opzioni pagina**.
- Precedente e Successivo seguono il menu di sinistra nell'ordine di lettura. Quando un link attraversa il confine di una categoria, la riga di direzione indica la categoria di destinazione.
- La navigazione e i contenuti della pagina rimangono link ordinari e HTML statico. I controlli del tema e
  della ricerca si attivano dopo che i relativi handler client sono pronti; il documento e la
  navigazione restano utilizzabili senza JavaScript.

L'inventario delle API viene generato dai manifest dei pacchetti pubblici e dai re-export TypeScript. Verifica che ogni entry point disponga di una guida; non dimostra che ogni comportamento abbia un esempio completo.

## Una pagina per persone e strumenti {#a-page-for-people-and-tools}

Le schede interattive per il formato di lettura e i link diretti al mirror Markdown in questa sezione richiedono Lumen 0.4.8 o versioni successive.

Scegli un formato per la guida per gli autori. Tutti e tre i link fanno parte del documento statico. Usa i tasti freccia per cambiare scheda, oppure Inizio e Fine per saltare a una delle due estremità.

:::tabs{label="Formati di lettura pubblici"}
:::tab{label="HTML" value="html"}
Usa la [guida per gli autori](./authoring.md) per provare il diagramma e il playground.
:::
:::tab{label="Markdown" value="markdown"}
Leggi la [guida per gli autori in Markdown](/it/docs/lumen/authoring.md) per riutilizzarne testo e codice.
:::
:::tab{label="Indice agenti" value="agents"}
Trova i documenti pubblici nell'[indice degli agenti](https://omnitron.dev/llms.txt).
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

La migrazione registra l'inventario delle route e delle ancore del sito compilato in precedenza in `migration/url-contract.json`. La validazione confronta il nuovo output con tale contratto e verifica i link interni nell'HTML generato, inclusi i target dei frammenti. Le modifiche ai contenuti devono mantenere le ancore utili dall'esterno oppure fornire un reindirizzamento esplicito sottoposto a revisione.

### Pacchetti per layout, ricerca e migrazione {#layout-search-and-migration-packages}

Questo sito compone la propria shell di pagina e la ricerca locale da `@omnitron-dev/lumen-ui`
e preserva la parità delle route Docusaurus con `@omnitron-dev/lumen-migrate`:

| Entry point | Esportazioni principali |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

## Come funzionano le guide interattive {#interactive-guides}

La [procedura guidata HTTP](../getting-started/quickstart.md#inside-the-call)
utilizza due chiamate acquisite dall'SDK pubblicato. Entrambe vengono inviate allo stesso servizio
Titan locale. Cambia solo la versione richiesta dal client. La pagina
può mostrare la richiesta, la risposta e gli identificatori corrispondenti senza un'API attiva.

Il [generatore di comandi stack](../omnitron/cli.md#inspect-one-stack) formatta
nomi e opzioni di sola lettura nel browser. Lumen renderizza un esempio sul
server, quindi attiva i controlli quando li raggiungi. Il layout utilizza
la palette condivisa di Prism, la navigazione tra le intestazioni e i controlli di copia. Gli stili SSR comuni
vengono contrassegnati con un fingerprint una sola volta per build. I listati di codice ordinari omettono wrapper di riga
aggiuntivi, mentre gli esempi annotati li mantengono.

## Sorgenti e distribuzione {#source-and-distribution}

Il sito web e il framework sono repository separati. I lettori possono utilizzare l'HTML,
il Markdown e l'indice degli agenti senza un account. La build di Pages scarica
i pacchetti in modo anonimo dal [registro Omnitron](../getting-started/package-registry.md).
Verifica gli archivi del gestore di pacchetti rispetto ai relativi lockfile e controlla
le versioni bloccate dei pacchetti con OSV. Solo l'output statico accettato viene inviato a Pages.

La CI installa le versioni rilasciate di
Lumen e Prism dal lockfile del sito web, quindi verifica la documentazione
rispetto all'esatto commit di Omni registrato in `src/data/api-index.json`. Quel commit
può includere API della piattaforma più recenti, ma deve essere già disponibile su GitHub prima
che il sito web venga pushato. L'indice delle API utilizza la stessa revisione per i link alle
dichiarazioni. Un controllo locale dei sorgenti riuscito non garantisce che la CI possa recuperarlo.

Utilizza il normale flusso di lavoro dell'SDK Omnitron per un checkout di sviluppo e le versioni
rilasciate dei pacchetti per la distribuzione. Un candidato SDK non pubblicato deve essere
qualificato esplicitamente; un link a una dipendenza locale non costituisce prova di un'installazione
riproducibile dal registro. Gli esempi live devono funzionare con il renderer bloccato.

Consulta [contribuire](../community/contributing.md) per il flusso di lavoro del progetto e [compatibilità](../reference/compatibility.md) per le versioni supportate.


## Vedi anche {#see-also}

- [Architettura di Lumen](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Confronto ingegneristico](./comparison.md)
- [Scrittura dei contenuti](./authoring.md)
