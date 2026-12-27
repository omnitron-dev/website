---
id: "it/lumen/this-site"
slug: "/it/docs/lumen/this-site"
title: "Come è costruito questo manuale"
description: "Scopri come omnitron.dev genera, verifica e pubblica le proprie pagine, la ricerca locale e le esportazioni Markdown."
locale: "it"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# Come è costruito questo manuale {#how-this-manual-is-built}

Questo repository utilizza la normale CLI di Lumen. Il suo layout usa i componenti di navigazione di Lumen e l'identità Prism condivisa utilizzata da Omnitron Console.

## Il percorso di build {#the-build-path}

1. Il task nativo Xec `build` esegue Lumen, quindi verifica le route emesse. `lumen.config.ts` dichiara le directory dei documenti e delle pagine, il layout SSR, il registro condiviso delle island e l'entry point client.
2. Lumen analizza il corpus, risolve le route pubbliche e controlla i link interni e gli anchor.
3. La proiezione per il pubblico esterno fornisce le esportazioni HTML, di ricerca e Markdown.
4. Gli esempi React registrati vengono renderizzati con il contesto della pagina durante la build, inclusi i moduli lazy. Vite effettua il bundle dell'entry point client dichiarato; `LumenShell` mantiene visibile l'anteprima statica finché il suo sostituto interattivo non completa il commit.
5. La generazione completata sostituisce l'output precedente dopo che l'intero inventario è stato scritto. Un controllo dei contenuti fallito mantiene la generazione precedente.

Non è necessaria alcuna RPC applicativa per leggere o effettuare ricerche in questo manuale statico.

I comandi di build, verifica, anteprima, sviluppo ed esportazione del corpus caricano lo stesso grafo eseguibile del progetto, inclusi `import.meta.glob` e gli import di sorgenti grezzi. Le integrazioni programmatiche utilizzano `withLumenProject(root, async ({ config, build }) => { ... })` e completano il proprio lavoro prima che tale callback ritorni.

Vite compila insieme la configurazione affidabile, il layout e il renderer. I componenti locali e i pacchetti importati condividono le dipendenze peer di React del progetto. Lumen mantiene in memoria i moduli server compilati durante le build e l'avvio dell'anteprima, inclusi gli import lazy. Questo evita una scrittura su disco per ogni chunk JavaScript. I file pubblicati, l'inventario e lo snapshot di anteprima richiedono comunque spazio su disco.

Le risorse del browser entrano tramite `clientEntry`, `stylesheets` o `publicDir`. Il CSS importato dal layout server o dagli esempi registrati, inclusi i relativi font e immagini, entra nella stessa generazione di output verificata. Il compilatore preserva i confini dei moduli lazy, quindi un componente browser differito non viene valutato durante la build di un'anteprima statica non correlata. Gli import JavaScript lato server degli URL delle risorse richiedono asset inline o URL pubblici espliciti; eventuali file emessi in conflitto fanno fallire la build.

### Precaricare il font che userà il browser {#client-asset-url}

Supponi che un foglio di stile client faccia riferimento a `./book.woff2` e che questo file si trovi accanto al tuo modulo di layout. La build client potrebbe rinominarlo con un hash del contenuto. Nel layout server, chiedi a `clientAssetUrl` l'URL emesso in modo che il preload e il foglio di stile richiedano lo stesso file.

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

Questa ricerca non emette nuovi file. L'URL include già il prefisso di distribuzione. Ometti il preload se il file binario è stato inserito inline, se il sorgente corrisponde a più output, se il file è mancante o se il client non dispone di metadati di build. Nel pannello di rete del browser, filtra per `woff2` e verifica che il preload e il CSS condividano la stessa richiesta a una prima visita a freddo.

Per fogli di stile server e client identici nella stessa directory degli asset, Lumen può riutilizzare un unico URL in entrambe le posizioni. Mantenere entrambi i link preserva la cascata. Directory diverse possono risolvere gli URL relativi in modo differente, quindi tali risorse rimangono separate.

Lumen raccoglie inoltre l'[inizializzatore del tema](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) e il [posizionamento della barra laterale](../frontend/prism/components.md#sidebar-position) di Prism durante il rendering di una pagina. Nessuno dei due necessita di un secondo script del sito.

### Sostituire una generazione completa {#replace-generation}

La pubblicazione salva un piccolo journal di ripristino prima di spostare l'output precedente. Dopo un'interruzione, la build o il comando serve successivo verifica la proprietà e gli hash dei file prima di mantenere la nuova generazione completa o ripristinare quella precedente completa. `lumen serve` mantiene uno snapshot verificato fino all'arresto; riavvialo per vedere l'anteprima di una build successiva. Non puntare un altro server di sviluppo all'output mutabile durante la ricostruzione. Si tratta di una sostituzione recuperabile della directory su un filesystem locale macOS o Linux, con una breve finestra di rinomina; la pubblicazione su Windows non è supportata.

## Cosa è interattivo {#what-is-interactive}

- L'intestazione apre la finestra di ricerca locale di Lumen.
- I normali esempi Prism includono l'anteprima iniziale e il sorgente nell'HTML statico. I relativi controlli si attivano quando gli handler sono pronti. Gli esempi immediati lasciano che il caricamento asincrono raggiunga il confine esterno di Lumen, che mantiene l'anteprima statica completa invece di sostituirla con un segnaposto di caricamento. Gli esempi che richiedono librerie solo browser offrono esplicitamente **Carica esempio**, invece di fallire silenziosamente durante la build.
- L'[esploratore dell'architettura di Lumen](./architecture.md#explore-the-pipeline) mostra output riproducibili del compilatore e del corpus e una reale interazione React locale, utilizzando lo stesso registro degli esempi Prism.
- L'indice delle API filtra i simboli pubblici generati per pacchetto, percorso di importazione e tipo.
- La guida alla scrittura esegue codice JavaScript modificabile all'interno di un worker QuickJS limitato e renderizza un diagramma Mermaid con il motore effettivo del browser.
- Le annotazioni di tipo e la composizione matematica vengono generate durante la build e restano leggibili senza JavaScript.
- Il menu del tema offre Chiaro, Scuro e Sistema. Ricorda la modalità selezionata; Sistema segue le modifiche alle preferenze del sistema operativo. I token di colore condivisi vengono applicati prima del mount del client e PrismProvider gestisce gli aggiornamenti live del tema.
- Il marchio nell'intestazione si dispiega al passaggio del mouse o al focus da tastiera e torna poi nella posizione iniziale. Rimane fermo quando è richiesta la riduzione del movimento.
- L'inventario delle API viene recuperato solo quando la relativa island è presente nella pagina.
- La sezione attiva segue il documento su desktop e mobile. I breadcrumb collegano alle pagine padre pubblicate. Su uno schermo stretto, **In questa pagina** apre i link alle sezioni e l'esportazione Markdown. Le pagine senza sezioni offrono **Opzioni pagina**.
- Precedente e Successivo seguono il menu a sinistra nell'ordine di lettura. Quando un link attraversa un confine di categoria, la riga di direzione indica la categoria di destinazione.
- La navigazione e i contenuti della pagina restano link ordinari e HTML statico. I controlli del tema e della ricerca si attivano dopo che i rispettivi handler client sono pronti; il documento e la navigazione rimangono utilizzabili senza JavaScript.

L'inventario delle API viene generato dai manifest dei pacchetti pubblici e dai re-export TypeScript. Verifica che ogni entry point disponga di una guida; non dimostra che ogni comportamento abbia un esempio completo.

## Una pagina per persone e strumenti {#a-page-for-people-and-tools}

Le schede interattive del formato di lettura e i link diretti al mirror Markdown in questa sezione richiedono Lumen 0.4.8 o successivo.

Scegli un formato per la guida alla scrittura. Tutti e tre i link fanno parte del documento statico. Usa i tasti freccia per cambiare scheda, oppure Home e Fine per passare a una delle due estremità.

:::tabs{label="Formati di lettura pubblici"}
:::tab{label="HTML" value="html"}
Usa la [guida alla scrittura](./authoring.md) per provare il diagramma e il playground.
:::
:::tab{label="Markdown" value="markdown"}
Leggi la [guida alla scrittura in Markdown](/it/docs/lumen/authoring.md) per riutilizzarne il testo e il codice.
:::
:::tab{label="Indice per agenti" value="agents"}
Trova i documenti pubblici nell'[indice per agenti](https://omnitron.dev/llms.txt).
:::
:::

Il Markdown qui sotto produce questo gruppo. Aggiungi un `syncKey` condiviso a più gruppi su una stessa pagina quando la stessa scelta deve seguire il lettore. Assegna lo stesso `value` alle scelte corrispondenti.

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

La migrazione registra l'inventario delle route e degli anchor del sito precedente in `migration/url-contract.json`. La validazione confronta il nuovo output con tale contratto e controlla i link interni nell'HTML emesso, inclusi i target dei frammenti. Le modifiche ai contenuti devono mantenere gli anchor utili dall'esterno oppure fornire un reindirizzamento esplicito sottoposto a revisione.

## Come funzionano le guide interattive {#interactive-guides}

La [procedura guidata HTTP](../getting-started/quickstart.md#inside-the-call) utilizza due chiamate acquisite dall'SDK pubblicato. Entrambe puntano allo stesso servizio Titan locale. Cambia solo la versione richiesta dal client. La pagina può mostrare la richiesta, la risposta e gli identificatori corrispondenti senza un'API attiva.

Il [generatore di comandi stack](../omnitron/cli.md#inspect-one-stack) formatta nomi e opzioni di sola lettura nel browser. Lumen renderizza un esempio sul server, quindi attiva i controlli quando li raggiungi. Il layout utilizza la palette Prism condivisa, la navigazione tra le intestazioni e i controlli di copia. Gli stili SSR comuni ricevono un fingerprint una sola volta per build. I listati di codice ordinari omettono i wrapper di riga extra, mentre gli esempi annotati li mantengono.

## Sorgente e distribuzione {#source-and-distribution}

Il sito web e il framework sono repository separati. I lettori possono usare HTML, Markdown e l'indice per agenti senza un account. La build di Pages scarica i pacchetti in modo anonimo dal [registro Omnitron](../getting-started/package-registry.md). Verifica gli archivi del package manager rispetto ai relativi lockfile e controlla le versioni dei pacchetti bloccate con OSV. Solo l'output statico accettato viene pubblicato su Pages.

La CI installa le versioni rilasciate di Lumen e Prism dal lockfile del sito web, quindi verifica la documentazione rispetto all'esatto commit di Omni registrato in `src/data/api-index.json`. Quel commit può includere API della piattaforma più recenti, ma deve essere già disponibile su GitHub prima che il sito web venga inviato tramite push. L'indice delle API utilizza la stessa revisione per i link alle dichiarazioni. Una verifica locale dei sorgenti riuscita non dimostra che la CI possa recuperarlo.

Usa il normale flusso di lavoro dell'SDK Omnitron per un checkout di sviluppo e le versioni rilasciate dei pacchetti per la distribuzione. Un candidato SDK non pubblicato deve essere qualificato esplicitamente; un collegamento a una dipendenza locale non costituisce prova di un'installazione riproducibile dal registro. Gli esempi live devono funzionare con il renderer bloccato.

Consulta [come contribuire](../community/contributing.md) per il flusso di lavoro del progetto e [compatibilità](../reference/compatibility.md) per le versioni supportate.


## Vedi anche {#see-also}

- [Architettura di Lumen](./architecture.md)
- [Vetrina funzionante](./showcase.md)
- [Confronto ingegneristico](./comparison.md)
- [Scrittura dei contenuti](./authoring.md)
