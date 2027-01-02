---
sidebar_position: 1
id: "it/community/contributing"
slug: "/it/docs/community/contributing"
title: "Contribuire"
description: "Configura il repository dei sorgenti o della documentazione e verifica una modifica mirata."
locale: "it"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Contribuire {#contributing}

Omnitron mantiene due repository pubblici:

| Repository | Contenuti |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacchetti, supervisor, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Questo sito di documentazione |

Ogni repository dispone del proprio manifest dei pacchetti e del proprio lockfile. Scegli le rispettive directory in modo indipendente. I controlli sui sorgenti per la documentazione richiedono il percorso di un checkout separato di Omni come argomento esplicito; il sito web non lo rileva automaticamente da una directory padre. Sostituisci i percorsi assoluti di esempio qui sotto con i tuoi percorsi locali.

## Lavorare sul runtime {#work-on-the-runtime}

Utilizza i [requisiti del runtime](../getting-started/installation.md#prerequisites) per i pacchetti che compili e la versione di pnpm dichiarata nel `package.json` del workspace.
Docker è necessario per i test che utilizzano servizi esterni. [Verifica l'accesso ai pacchetti](../getting-started/package-registry.md#access) prima di installare. Il progetto instrada i pacchetti della piattaforma e le dipendenze di terze parti attraverso il registro Omnitron. Le installazioni ordinarie non richiedono alcun account.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Esegui i controlli dei pacchetti pertinenti prima di eseguire i controlli sull'intero workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Il comando `pnpm -F @omnitron-dev/omnitron typecheck` di Omnitron verifica l'implementazione Node.js e ogni test server. `typecheck:tests` esegue quest'ultimo controllo separatamente. Le fixture server mantengono le impostazioni strict del backend, con la risoluzione dei moduli usata da Vitest. `pnpm -F @omnitron/console typecheck` verifica l'implementazione browser e tutti i test della Console rispetto agli stessi contratti Prism e browser. Questi comandi vengono eseguiti nel job di typecheck della CI del workspace.
Un test che viene eseguito con successo deve soddisfare anche i relativi tipi pubblici correnti; non nascondere campi di fixture obsoleti o prove mancanti dietro a cast di tipo.

Passa i percorsi dei test direttamente agli script pnpm, ad esempio:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Il comando `pnpm test` nella root esegue la suite del workspace. `pnpm test:ci` avvia un progetto Compose dedicato, esegue tale suite e rimuove le risorse di test sia in caso di successo sia in caso di errore. La CI esegue la suite completa in aggiunta a gate mirati di rilascio e sicurezza; il superamento di un gate mirato non sostituisce l'esecuzione completa. Per test locali ripetuti, usa invece `pnpm test:up` e `pnpm test:down`. Anche in CI le suite basate su Redis usano una vera infrastruttura di test. `USE_MOCK_REDIS=true` è una modalità esplicita riservata ai soli test unitari; se Redis non è disponibile, non viene selezionata silenziosamente. Leggi [Testing](../testing/index.md) per le differenze tra test unitari, di integrazione e cross-runtime.

## Aggiornare le dipendenze insieme {#update-dependencies-together}

Aggiorna i manifest e il lockfile in un checkout isolato, quindi compila e testa prima di modificare un deployment in esecuzione. Usa la versione del package manager fissata in `package.json`; una versione precedente di pnpm non riesce a leggere tutti i lockfile prodotti da pnpm 12.
Il workspace mantiene regole di risoluzione, patch e permessi espliciti per i lifecycle script in `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Esamina le migrazioni di major version e gli intervalli peer. Un override di sicurezza transitivo tra major version richiede verifiche di compatibilità sull'API effettivamente consumata; modificare soltanto la sua risoluzione non garantisce la compatibilità. Mantieni i controlli sulla supply chain del package manager ed esamina le eccezioni specifiche per versione. Esegui i controlli per i percorsi interessati di runtime, browser e CLI.

Il workspace utilizza il layout pnpm hoisted dichiarato in `pnpm-workspace.yaml` (fissando pnpm `12.31.0` in `package.json`, con `workspaces` e `overrides` nella root per la compatibilità opzionale con Bun).
Abilita archivi `bundledDependencies` standard per la toolchain di estrazione della KB: `ts-morph` e il relativo albero delle dipendenze vengono impacchettati dal lockfile testato. Questo mantiene l'implementazione corretta di glob nel pacchetto pubblicato. I consumer scelgono il proprio layout di installazione e non necessitano degli override del workspace di Omnitron. Reinstalla con `pnpm install --frozen-lockfile` quando modifichi il layout del workspace; una configurazione locale del package manager non deve sovrascrivere il layout tracciato.

Il workspace installa il compilatore nativo TypeScript 7 come `@typescript/native` e l'attuale Compiler API compatibile come `typescript` tramite l'alias npm `@typescript/typescript6`. `tsc` usa il compilatore nativo; ESLint e gli strumenti basati sull'API usano il pacchetto di compatibilità. Entrambi sono strumenti di sviluppo, non requisiti di runtime per le applicazioni.

`pnpm check:packages` impacchetta ogni workspace pubblico e verifica che tutti gli export dichiarati, i tipi, le source map autonome e gli entry point dei comandi esistano nell'archivio (`pnpm exec xec check-packages --archives <inventory.json>` convalida un inventario di rilascio già impacchettato senza re-impacchettarlo). La CI lo esegue dopo la build. Aggiungi `--install-consumer /absolute/new/directory` per testare gli archivi in tre installazioni indipendenti. Il runtime CLI e Lumen usano ciascuno un normale `npm install`. L'SDK completo si installa da un lockfile nuovo con `npm ci`.
Ogni installazione verifica gli archivi ed esegue l'audit delle proprie dipendenze di produzione.
La preparazione del rilascio richiede tale audit e i controlli pubblici di runtime, inclusi l'estrazione TypeScript e una scrittura/lettura del journal SQLite. Un audit non disponibile o una vulnerabilità segnalata fa fallire la preparazione; un audit pulito sul workspace non può sostituire questa verifica sui consumer.

Quando una libreria incorpora una dipendenza di sviluppo, elenca il suo nome esatto in `package.json#tsup.noExternal` e usa tale elenco nella build di tsup. Il controllo sui sorgenti accetta tale input di build; il controllo sull'archivio rifiuta un import JavaScript o una dichiarazione di tipo che richiederebbe comunque il pacchetto sulla macchina del consumer.

Netron React fornisce dichiarazioni sia ESM che CommonJS. Il pacchetto di testing utilizza il supporto nativo `require(esm)` di Node.js 22.12+ per le proprie condizioni di ingresso CommonJS. Convalida le applicazioni consumer rispetto agli stessi artefatti di pacchetto e assicurati che Titan si risolva in una sola istanza per applicazione. Conserva il lockfile precedente, gli artefatti e lo snapshot di stato per il rollback. Un esperimento immutabile che fissa un runtime precedente richiede una registrazione separata per un ambiente aggiornato; sostituire i suoi hash registrati modifica l'esperimento anziché riprodurlo.

Il workspace Omnitron fissa Xec nel suo manifest root. I manifest dei pacchetti e il lockfile committato identificano ogni dipendenza e la relativa integrità. La configurazione del workspace dichiara override e patch. Controlla il rilascio taggato quando riproduci build precedenti, inclusi eventuali archivi registrati sotto `vendor/`. Esegui i controlli sulle dipendenze e sui pacchetti consumer quando aggiorni questi input; non aggiungere un secondo trasporto SSH a Omnitron.

A partire da Omnitron 0.4.13, il ripristino dei backup richiede il contratto di ownership dell'esecuzione di Xec Core 0.13.2. La preparazione del rilascio verifica sia la dipendenza dichiarata dell'applicazione sia il pacchetto installato prima di modificare le versioni o avviare una build. Le build locali isolate ripetono questo controllo dopo un'installazione frozen.
Quando aggiorni tale contratto, pubblica il pacchetto Xec richiesto e aggiorna il lockfile prima della preparazione; un contratto mancante fallisce esplicitamente. Gli archivi già sigillati possono comunque essere ispezionati o pubblicati senza ricostruirli. Il driver del repository rimane la CLI pubblicata fissata; un binario Xec compilato localmente non sostituisce un contratto runtime pubblicato obbligatorio.

Un consumer che sviluppa rispetto ai sorgenti di Omnitron può usare dipendenze `link:` relative verso un unico checkout. Mantieni allineati i relativi manifest e gli override del workspace. Il builder di rilascio riproduce tale layout con cloni Git puliti e verifica che ogni link del framework si risolva nel clone selezionato. I lockfile di pnpm 12 contengono documenti YAML separati per gli strumenti e per i pacchetti dell'applicazione; gli strumenti di rilascio leggono il grafo degli importer dell'applicazione attraverso questi documenti.

## Lavorare sulla documentazione {#work-on-the-documentation}

Clona il sito web in una directory a tua scelta. Un checkout di Omni non è necessario per installare, visualizzare in anteprima o compilare il sito con il suo renderer rilasciato:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Il server di sviluppo stampa il proprio URL locale. Esegui i seguenti controlli dalla root del repository del sito web prima di inviare una modifica:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La build di produzione rifiuta i link a pagine e le ancore interrotte. Testa la ricerca su una build di produzione con `pnpm serve`; l'indice di ricerca locale viene generato durante la build.

I controlli sull'inventario dei sorgenti richiedono inoltre la revisione dei sorgenti Omni registrata in `src/data/api-index.json`. Per una modifica di solo testo, i seguenti comandi creano un checkout separato dei sorgenti a quella revisione. Eseguili dalla root del sito web e scegli una destinazione inutilizzata per `OMNI_SOURCE_DIR`; non è necessario che condivida una directory padre con il sito web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Questi controlli dell'inventario non richiedono di installare o compilare il runtime di Omni.
Per un checkout dei sorgenti esistente, imposta `OMNI_SOURCE_DIR` al suo percorso assoluto e verifica il relativo commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` prima di eseguire `pnpm check:source "$OMNI_SOURCE_DIR"` dalla root del sito web.

Questi controlli confrontano inventari, comandi CLI, sottopercorsi dei pacchetti, valori predefiniti, nomi dei servizi e copertura del catalogo con i sorgenti. Verificano inoltre l'indice API generato rispetto al commit esatto di quel checkout. Non stabiliscono che ogni esempio della documentazione funzioni; esegui gli esempi che modifichi.

Quando documenti API pubbliche più recenti, imposta `OMNI_SOURCE_DIR` sul checkout pulito e committato della piattaforma che contiene quelle modifiche. Dalla root del sito web, esegui `pnpm docs:api "$OMNI_SOURCE_DIR"` ed esamina l'indice generato insieme alle modifiche alle guide. Esegui il push di quel commit esatto di Omni prima di eseguire il push del sito web: la CI ne effettua il checkout prima di verificare la documentazione, e i link alle dichiarazioni puntano ad esso. Una revisione dei sorgenti non pubblicata fallisce al checkout con `upload-pack: not our ref`; esegui il push dei sorgenti revisionati e riesegui il controllo senza modificare il pin. Il renderer del sito e gli esempi live continuano a usare le versioni rilasciate di Lumen e Prism nel lockfile del sito web.

## Scrivere una pagina utile {#write-a-useful-page}

Indica prima il risultato atteso e i prerequisiti. Usa nomi di file completi per gli esempi eseguibili ed etichetta gli estratti come tali. Spiega i valori predefiniti di configurazione, gli errori, il comportamento del ciclo di vita e il passo operativo successivo quando incidono sul lettore.

- Usa il sentence case, linguaggi di codice espliciti e link relativi.
- Mantieni i riferimenti di terze parti pertinenti alle effettive dipendenze o integrazioni.
- Usa nomi di esempio neutri e domini di esempio riservati.
- Collega percorsi pubblici dei sorgenti che un checkout pulito può risolvere.
- Contrassegna le proposte come **Design RFC** e distinguile dalle API rilasciate.
- Aggiungi la pagina a `src/data/sidebars.json` in modo che i lettori possano trovarla.

## Modificare il codice {#change-the-code}

Segui le convenzioni esistenti del pacchetto e le istruzioni del repository. Durante il refactoring, rimuovi implementazioni superate, alias e i relativi chiamanti nella stessa modifica. Aggiorna insieme gli export pubblici, i test e la documentazione, e documenta la migrazione quando cambia il contratto pubblico. Per una correzione di bug, aggiungi un test di regressione che eserciti il comportamento fallito.

Mantieni espliciti gli import solo di tipo e usa estensioni `.js` per gli import ESM relativi. Usa la configurazione di lint e formattazione del repository.

## Inviare una modifica {#submit-a-change}

Apri una pull request mirata nel repository che hai modificato. Descrivi il problema, il comportamento risultante e i controlli che hai effettivamente eseguito. Collega una PR di documentazione correlata quando codice e manuale devono cambiare insieme.

Usa un titolo di commit convenzionale e descrittivo, come
`fix(titan-cache): invalidate tagged entries` oppure
`docs(netron): explain HTTP startup`.

## Processo di rilascio {#release-process}

Il repository utilizza Xec come motore di scripting. Esegui le ricette presenti nel repository tramite
la CLI fissata e installata da `pnpm install --frozen-lockfile`; `pnpm release` è lo
stesso punto di ingresso di `pnpm exec xec release`. Non è richiesta alcuna configurazione temporanea di pubblicazione o della shell
personale.

Le implementazioni si trovano in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` e `update`. Registrano le proprie opzioni, gli argomenti
e i sottocomandi di aggiornamento direttamente con Xec; non esiste un secondo parser di argomenti né uno script
di rilascio alternativo. Usa `pnpm exec xec release --help`,
`pnpm exec xec update --help` oppure `--help` su un sottocomando specifico. Opzioni sconosciute,
argomenti extra e operazioni di rilascio in conflitto falliscono prima che l'azione venga eseguita.

Da un `main` pulito, scegli una `VERSION` stabile non utilizzata e registra le modifiche
sotto `## [Unreleased]` in `CHANGELOG.md`. Ispeziona l'inventario dei pacchetti e il piano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La simulazione verifica la disponibilità del tag remoto e dei pacchetti senza prenotare la
versione. Per un rilascio completo, il responsabile designato della pubblicazione esegue il comando
successivo sull'host operatore. **Questo comando effettua il push del codice sorgente e di un tag, pubblica
i pacchetti e crea la release su GitHub.** Lascia invariati i servizi in esecuzione.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` richiede la preparazione Linux su GitHub e attende i job CI
richiesti sul codice sorgente per il commit esatto. Xec verifica il batch sigillato e il
tag prima che il publisher locale possa effettuare il caricamento. La ricevuta finale `complete: true`
segue i controlli su archivio, versione, revisione Git e note di rilascio.
`--published` confronta i metadati del registro pubblico con il tag e l'inventario
GitHub indipendentemente dagli archivi locali.

### Preparazione locale {#prepare-a-release-locally}

Per una preparazione locale separata e una pubblicazione successiva, parti dal commit
sorgente esatto.

```sh
pnpm exec xec release <version> --prepare
```

Questo comando esegue il commit delle versioni pubbliche sincronizzate, compila e controlla gli archivi
dei pacchetti in un'esportazione isolata del codice sorgente e crea un tag annotato locale dopo
l'accettazione da parte del consumer. La pubblicazione utilizza tali archivi accettati. Il confronto indipendente delle build,
la CI e la transizione/rollback nativi appartengono alla qualificazione del runtime separata
descritta di seguito; la pubblicazione su npm non richiede tale qualificazione né
attiva un'installazione.

Il producer compila e congela il proprio runtime una sola volta. Xec impacchetta ciascun pacchetto pubblico
una sola volta, vi aggiunge la provenienza esatta del sorgente, lo valida (incluse le source map
autonome all'interno degli archivi impacchettati) e conserva il batch immutabile
risultante prima dell'accettazione del consumer. I controlli del consumer leggono gli stessi identici
byte dell'archivio; non impacchettano mai un sostituto. Questo contratto richiede la versione pubblicata
di Xec Ops. Per Omnitron 0.4.51, il workspace e la CLI fissano pacchetti Xec compatibili
in `^0.13.11`. Mantieni il lockfile presente nel repository.

Se l'accettazione fallisce, ripeti `--prepare` dallo stesso commit pulito e dagli stessi input.
Xec verifica `producer.json` e ogni archivio, quindi esegue l'accettazione in uno snapshot
pulito contenente solo i sorgenti. Installa gli strumenti di verifica ma non ricompila il
producer. Il file finale `release.json` viene scritto solo dopo che l'accettazione e la pulizia
hanno avuto successo. Un input modificato o un archivio danneggiato comporta un rifiuto esplicito, non un cache
miss che avvia silenziosamente un'altra build.

La qualificazione del runtime verifica la prima build accettata ed esegue un'ulteriore
build da un checkout pulito e da un'installazione congelata. Preparazione e qualificazione
del runtime utilizzano quindi due build pulite indipendenti in totale. Entrambe utilizzano lo
stesso commit, la stessa versione di Node,
piattaforma, architettura, versione fissata di pnpm e policy di build, con le letture dalla build-cache
disabilitate. L'ambiente viene sostituito esplicitamente anziché sovrapposto: vengono selezionate le impostazioni
necessarie di sistema/strumenti/cache e gli input pubblici di Vite; l'autorità del daemon
e le credenziali Turbo ambientali sono escluse. Le ricevute vincolano i digest dell'ambiente e
della configurazione, il lockfile congelato e la chiusura del driver Xec installato
senza registrare i valori delle credenziali. `NODE_OPTIONS` può impostare limiti di risorse e
diagnostica, ma non può iniettare loader esterni nel producer. Entrambi i producer eseguono
le build delle dipendenze in sospeso secondo la policy pnpm del repository senza ripristinare cache di effetti collaterali nativi. Il runtime sigillato, la Console
e gli archivi normalizzati dei pacchetti devono corrispondere. Evidenze di preparazione mancanti, modificate o incompatibili
interrompono la qualificazione.
I job CI e nativi continuano a eseguire le proprie build specifiche per il target. Il gate autonomo
`pnpm check:reproducibility` esegue due build pulite quando non viene fornita alcuna
preparazione.

All'interno di ogni build del workspace, `pnpm build` esegue `scripts/ci/workspace-build.mjs`,
richiedendo `build` e `build:titan` in un unico grafo Turbo e verificando i task
pianificati e gli hash di input rispetto a `.turbo/runs/*.json`, in modo che i prerequisiti condivisi vengano eseguiti
una sola volta mantenendo l'ordinamento dichiarato. `pnpm exec xec verify --ci --serial`
esegue la suite di verifica con `--concurrency=1` e `--workspace-concurrency=1`
quando si isolano builder con risorse limitate. Il job completo dei test del workspace completa tale build prima di eseguire
`pnpm test:ci --only` con `TURBO_FORCE=true`: ogni normale test di pacchetto viene eseguito
senza ripristinare risultati dalla cache e i relativi prerequisiti di build sono già presenti.
Il normale comando per sviluppatori `pnpm test:ci` continua a compilare i prerequisiti. Queste
modifiche eliminano il lavoro duplicato; il tempo trascorso per il rilascio dipende dalle esecuzioni
locali e remote completate.

Il job CI di riproducibilità installa questo stesso workspace congelato prima di eseguire
`pnpm check:reproducibility`, che invoca il motore Xec fissato. Un runner pulito
non dipende da un Xec installato globalmente né dall'output di build di un altro job.

Esegui la qualificazione del runtime per la transizione di un'installazione gestita:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` effettua il push solo del ramo sorgente esatto per la CI; omettilo quando la
pubblicazione Git è gestita separatamente. Il confronto indipendente delle build, la CI e la
transizione/rollback nativi vengono eseguiti in parallelo. `.xec/release-policy.mjs` seleziona l'esecutore
CI e le versioni esatte di Node. Questo repository usa GitHub Actions; il deployment
dell'applicazione non richiede GitHub.

La qualificazione vincola ogni risultato al commit candidato, al backend precedente,
alla policy e alla versione di Node della build. Richiede tutti i job CI configurati e la transizione
e il rollback nativi su ogni versione di Node configurata. Questi controlli ammettono gli aggiornamenti del runtime; la sola
accettazione npm non li soddisfa. Una risposta di avvio del workflow persa viene
riconciliata tramite l'intent salvato; ripetere il comando non avvia un duplicato.
Un'esecuzione nativa fallita rimane fallita. Ispezionala prima di ritentare esplicitamente l'esecuzione
su GitHub; Xec ne osserva il nuovo tentativo quando la qualificazione viene ripresa.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Le evidenze della preparazione vengono conservate in
`.release-artifacts/qualification/<commit>/preparation/`: il file `BUILD.json` del runtime
registra la produzione, mentre `PREPARATION.json`, `sdk/` e `sdk-inventory.json`
vengono finalizzati solo dopo che Xec ha sigillato il batch accettato. `BUILD.json` da solo
non costituisce accettazione del consumer né autorizzazione alla pubblicazione. La directory di qualificazione conserva
`qualification.json` con le evidenze di ciascuna fase, oltre a `QUALIFICATION.json` della build
indipendente accettata, al runtime e agli archivi SDK. Alla ripresa, le fasi completate
vengono riverificate e riutilizzate. Una directory di build parziale non è una ricevuta
completata. Ripetere `--qualify` riprende questa qualificazione del runtime; non
pubblica i pacchetti.

`pnpm exec xec release <version> --status` controlla gli archivi npm accettati e
le ricevute di pubblicazione senza eseguire build, avvii di workflow o modifiche alle ricevute.
Segnala l'idoneità alla pubblicazione, non l'idoneità all'attivazione del runtime.

La CI nativa conserva i runtime Linux effettivamente testati. Xec li scarica, ne verifica
sorgente, esecuzione, tentativo, checksum dell'archivio e digest del runtime, e li estrae
con il validatore di archivi di Omnitron. Per utilizzare un volume di build esterno, posiziona il
checkout di rilascio, la directory temporanea e le cache del package manager su tale volume.
Su Unix, Xec richiede che `.release-artifacts` e la relativa directory di versione siano directory
reali di proprietà dell'operatore di rilascio con permessi `0700`. Concludi da quel
checkout con `origin` che punta al repository del progetto.

La preparazione dei pacchetti mette alla prova insieme la CLI e Netron React, l'intero
SDK pubblico e Lumen singolarmente. I controlli SSR, MCP e browser di Lumen utilizzano il
pacchetto installato e le relative dipendenze opzionali. Ispeziona `release.json`, i
digest SHA-512 e `NOTES.md` in `.release-artifacts/<version>/<commit>/`.

Pubblica il batch sigillato:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

La pubblicazione verifica l'inventario degli archivi accettati, le ricevute canoniche del producer
e di accettazione, il commit sorgente, la ricetta, la policy e il lockfile delle dipendenze. L'assenza
di accettazione, una pulizia incompleta o evidenze modificate impediscono la pubblicazione. Non
ripete build, controlli del consumer o hashing dell'albero di runtime; il processo di pubblicazione
può utilizzare una versione di Node o un ambiente diversi da quelli del producer registrato.

Solo il publisher gestito può caricare gli archivi sigillati. Il workflow
GitHub scarica le dipendenze in modo anonimo e non può pubblicare. L'operatore
locale necessita del push CI sorgente riuscito per la revisione esatta su
`main`, anche per un batch preparato separatamente.

### Accesso al registry e ripristino {#browser-approval-for-a-package-batch}

Conserva il commit originale della versione, il tag annotato e la directory
`.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` per
determinare ciò che resta da completare.

| Stato osservato | Passaggio successivo |
| --- | --- |
| `waiting-for-preparation` | Ripeti il comando originale `--ship --managed-registry` sullo stesso commit per individuare la richiesta GitHub registrata. |
| `awaiting-acceptance` | Ripeti `--prepare` per una preparazione locale. Xec riutilizza gli archivi sigillati. |
| `prepared` | Usa `--finish --managed-registry`. Xec verifica l'intero batch prima di eseguire il push del tag. |
| `partial-publication` | Controlla le ricevute di caricamento originali. Dopo aver chiarito ogni eventuale incertezza, usa `--resume --managed-registry` con l'esatto tag remoto. |
| `registry-receipts-complete` | Verifica con `--published`. Ripristina separatamente la release GitHub se è mancante. |

Un caricamento incerto potrebbe essere già andato a buon fine. Conferma la
versione archiviata con l'operatore del registry prima di proseguire. Mantieni
integro il journal. Un secondo caricamento non è sicuro come verifica.

Per ripristinare una release GitHub mancante, imposta `CHECKOUT` sulla root di un
checkout pulito del tag originale con i relativi archivi, note e ricevute
originali. Il driver corrente verifica il tag e gli archivi scaricati ed è in
grado di creare la release GitHub. Non può caricare pacchetti né modificare una
release esistente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Correggere una bozza non inviata {#correct-an-unsubmitted-draft}

Se la qualificazione rileva un difetto dopo la preparazione locale, preserva il
commit preparato in un checkout pulito dello stesso repository con i suoi archivi
originali. Esegui il commit della correzione su `main`, quindi esegui
`pnpm exec xec release <version> --supersede <old-checkout>` da `main`.
Xec verifica i vecchi artefatti sigillati, rifiuta qualsiasi journal di
pubblicazione o tag remoto e preserva l'oggetto annotato sotto
`refs/release-attempts/` prima di rimuovere il vecchio tag locale con
compare-and-swap. Non modifica mai una versione npm né un riferimento remoto.
Ripeti quindi la preparazione sul nuovo commit. Una release già inviata deve
riprendere i propri byte esatti oppure utilizzare una nuova versione.

### Aggiornamenti gestiti del controller {#managed-controller-updates}

Xec coordina l'aggiornamento tramite l'API di ciclo di vita esistente di
Omnitron. Il demone gestisce i controlli sui ruoli, i pin immutabili del
runtime, i lock delle operazioni, l'avanzamento e il rollback. Xec non arresta i
servizi tramite SSH né implementa un altro gestore dei processi.

Dal checkout qualificato, prepara i nodi remoti registrati selezionati per una
versione di release pubblicata:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La ricetta importa i runtime nativi conservati, prepara in staging le varianti
corrispondenti e restituisce il piano durevole di Omnitron, senza attivarle.
Esamina il piano e il suo impatto prima di applicarlo (specificando
`--release <version>` per far corrispondere il piano esaminato, oltre a
`--managed-registry` quando si effettua il pull da un registry gestito):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Per qualificare una versione pubblicata o recuperare il runtime di un commit
prima della pianificazione, usa `pnpm exec xec update qualify <version>` oppure
`pnpm exec xec update fetch <commit>`.

Un'operazione bloccata o incerta conserva la propria ricevuta e restituisce un
exit status diverso da zero con la motivazione del controller.
Un'incompatibilità di migrazione richiede una transizione separata del database;
la ricetta non aggira tale rifiuto.

Usa `--request-id <uuid>` per riutilizzare una richiesta di pianificazione nota.
In caso di perdita di una risposta di attivazione, ispeziona o riconcilia
quell'ID; non ripetere mai ciecamente l'attivazione. Un runtime già qualificato
proveniente da un altro builder può essere fornito con `--runtime <directory>`.
`--cli <executable>` seleziona la CLI del controller della flotta.

Per un batch di sviluppo locale completato, usa il comando nativo local-sync
(oppure `local-auto` quando l'ambito dello stack locale è invariato):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

La preparazione restituisce una revisione della supervisione, di Console e delle
esatte selezioni dello stack locale. L'applicazione del digest può riavviare tali
applicazioni; esamina prima l'ambito e le limitazioni di ripristino. Dopo
un'interruzione, ispeziona lo stato. Se il candidato serve già lo stato
esaminato, usa `local-sync --review <sha256> --reconcile`; osserva
l'accettazione completa senza riavviare nulla. Quando necessario, richiedi il
ripristino con `local-sync --review <sha256> --rollback`. Un'osservazione di
accettazione scaduta rimane non confermata e non autorizza di per sé un altro
riavvio. Imposta `OMNITRON_DEV_CACHE` o usa `--cache-dir` per conservare le build
verificate tra un batch e l'altro. Stato, riconciliazione e ripristino
riutilizzano le evidenze conservate e non avviano alcuna build. I comandi locali
di supporto includono `local-stage` (prepara in staging gli artefatti candidati
senza applicarli), `local-cleanup` (`--status` per ispezionare le cache di build,
oppure `--installed --status` e `--installed --review <sha256>` per ritirare i
runtime installati non referenziati sotto `$OMNITRON_HOME/runtime/releases/`
proteggendo le 5 versioni più recenti, gli alberi modificati di recente e i
riferimenti attivi/di rollback/Docker), `revalidate` (esegue
`stack revalidate --checkout-restart` tramite una CLI `--reader-commit` sigillata),
`reattest` (conferma l'avvio in modalità preserve di un progetto locale; sia
`reattest` che `local-auto` accettano commit consumer completi SHA-1 o SHA-256
corrispondenti al formato degli oggetti del repository, mentre `--reader-commit`
e i commit del framework restano SHA-1 da 40 caratteri, e `local-auto` verifica
qualsiasi passaggio di consegne `scopedReview` di `stack-reattest` accettato
separatamente tramite `omnitron --json sdk status --project-dir <root> --stack <stack>`
prima della preparazione e prima dell'attivazione) e
`local-sync --reserve-console` / `--discard-console` per gestire le prenotazioni
del container Console. I commit locali puliti riutilizzano un albero `node_modules`
congelato e verificato sotto `.runtime-build.lock`, mentre i controlli sullo
spazio di build campionano lo spazio libero ogni 2 secondi (includendo il
rilevamento automatico del volume di supporto per immagini disco su macOS; aumenta
la soglia minima di 1/64 della capacità, limitata tra 1 e 8 GiB, con
`OMNITRON_DEV_CACHE_RESERVE_MIB`).

Per i deployment Linux non presidiati e le sostituzioni dirette a freddo A→C dei
sistemi host, usa i comandi di deployment unificati e il generatore di launcher:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` gestisce `kind: 'platform'` (transizioni Linux dirette A→C),
`kind: 'owner'` (`ownerAdapter` fornito dal progetto con manutenzione dell'ingress
dell'host) e le policy registrate dello stack (`stackAuto`). `xec host-client`
scrive un launcher `0700` che abbandona i privilegi root tramite `runuser` per
eseguire la CLI dell'account di servizio registrato. `xec publish-initial-runtime`
qualifica/riprende o importa una distribuzione di installazione iniziale Linux x64
`v24.10.0` verificata con `@xec-sh/linux-fs` `0.13.10` fissato in
`$OMNITRON_HOME/initial-node-catalog/<artifact>` per **Install Omnitron** in Console.

Per una transizione solo backend, i comandi separati seguenti preservano
l'execution owner. Xec esegue il Node e la CLI propri del candidato sigillato
affinché i controlli di ammissione ne comprendano i requisiti; `--cli` non può
sostituire una CLI precedente per queste operazioni locali di
verifica/applicazione:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Questi comandi mantengono l'execution owner. Un'eventuale transizione richiesta di
owner, guardian o schema viene segnalata da Omnitron e deve seguire il proprio
piano esaminato; non viene mai accorpata silenziosamente in un aggiornamento del
backend. Anche l'aggiornamento del container Console è un'operazione di servizio
separata quando richiesto dalla sua configurazione di deployment.

La simulazione in CI esegue la release tramite la vera CLI di Xec contro un
registry di loopback. Copre la pubblicazione parziale, la visibilità ritardata,
i digest in conflitto e i riferimenti Git esatti. I test di qualificazione
coprono job falliti e saltati, risposte di dispatch perse, build riprese ed
evidenze incomplete. I test di aggiornamento verificano che la pianificazione non
possa attivare un backend e che un'attivazione incerta non venga ripetuta.

## Segnalare un problema {#report-a-problem}

Includi le versioni dei pacchetti, la versione di Node.js, il sistema operativo,
il comportamento atteso, il comportamento osservato e una riproduzione minimale
in una [issue sul repository sorgente](https://github.com/omnitron-dev/omni/issues/new).
Segnala i problemi di documentazione nel
[repository del sito web](https://github.com/omnitron-dev/website/issues/new).
Per le segnalazioni di sicurezza, segui la [politica di sicurezza](./security.md).

I contributi adottano la licenza MIT del progetto.
