---
sidebar_position: 1
id: "it/community/contributing"
slug: "/it/docs/community/contributing"
title: "Contribuire"
description: "Configura il repository dei sorgenti o della documentazione e verifica una modifica mirata."
locale: "it"
canonicalId: "community/contributing"
canonicalSha256: "ef4db372a3b636be"
---

# Contribuire {#contributing}

Omnitron gestisce due repository pubblici:

| Repository | Contenuti |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacchetti, supervisore, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Questo sito di documentazione |

Ogni repository ha il proprio manifest dei pacchetti e il proprio lockfile. Scegli le rispettive posizioni in modo indipendente. I controlli sui sorgenti della documentazione accettano come argomento esplicito il percorso di un checkout di Omni ottenuto separatamente; il sito web non lo rileva automaticamente da una directory padre. Sostituisci i percorsi assoluti di esempio seguenti con i tuoi percorsi.

## Lavorare sul runtime {#work-on-the-runtime}

Usa i [requisiti di runtime](../getting-started/installation.md#prerequisites) per i pacchetti che compili e la versione di pnpm dichiarata nel `package.json` del workspace. Docker è necessario per i test che utilizzano servizi esterni. [Verifica l'accesso ai pacchetti](../getting-started/package-registry.md#access) prima dell'installazione. Il progetto instrada i pacchetti della piattaforma e le dipendenze di terze parti attraverso il registro Omnitron. Le installazioni ordinarie non richiedono alcun account.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Esegui i controlli dei pacchetti pertinenti prima dei controlli estesi sul workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Il comando `pnpm -F @omnitron-dev/omnitron typecheck` di Omnitron verifica l'implementazione Node.js e ogni test del server. `typecheck:tests` esegue quest'ultimo controllo da solo. Le fixture del server mantengono le impostazioni rigorose del backend, con la risoluzione dei moduli utilizzata da Vitest. `pnpm -F @omnitron/console typecheck` verifica l'implementazione browser e tutti i test della Console rispetto agli stessi contratti di Prism e del browser. Questi comandi vengono eseguiti nel job di typecheck della CI del workspace. Un test che viene eseguito con successo deve soddisfare anche i suoi tipi pubblici correnti; non nascondere campi obsoleti delle fixture o evidenze mancanti dietro a dei cast.

Passa i percorsi dei test direttamente agli script pnpm, ad esempio:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Il comando `pnpm test` alla radice esegue la suite del workspace. `pnpm test:ci` avvia un progetto Compose dedicato, esegue tale suite e rimuove le sue risorse di test in caso di successo o fallimento. La CI esegue la suite completa in aggiunta ai gate mirati di rilascio e sicurezza; il superamento di un gate mirato non sostituisce l'esecuzione completa. Per test locali ripetuti, usa invece `pnpm test:up` e `pnpm test:down`. Anche le suite basate su Redis utilizzano un'infrastruttura di test reale nella CI. `USE_MOCK_REDIS=true` è una modalità esplicita riservata ai soli unit test; un'istanza Redis non disponibile non la seleziona silenziosamente. Leggi [Testing](../testing/index.md) per le distinzioni tra test unitari, di integrazione e cross-runtime.

## Aggiornare le dipendenze insieme {#update-dependencies-together}

Aggiorna i manifest e il lockfile in un checkout isolato, poi compila ed esegui i test prima di modificare un deployment in esecuzione. Usa la versione del package manager fissata in `package.json`; una versione precedente di pnpm non può leggere tutti i lockfile prodotti da pnpm 12. Il workspace mantiene le regole di risoluzione, le patch e i permessi espliciti per gli script di lifecycle in `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Esamina le migrazioni di versione major e gli intervalli di peer dependency. Un override di sicurezza transitivo attraverso una versione major richiede controlli di compatibilità per l'effettiva API consumatrice; modificare la sola risoluzione non stabilisce la compatibilità. Mantieni i controlli sulla supply chain del package manager ed esamina le eccezioni specifiche per versione. Esegui i controlli per i percorsi interessati del runtime, del browser e della CLI.

Il workspace utilizza il layout hoisted di pnpm dichiarato in `pnpm-workspace.yaml`. Abilita archivi `bundledDependencies` standard per la toolchain di estrazione KB: `ts-morph` e il suo albero delle dipendenze vengono impacchettati dal lockfile testato. Ciò mantiene l'implementazione corretta di glob nel pacchetto pubblicato. I consumer scelgono il proprio layout di installazione e non necessitano degli override del workspace di Omnitron. Reinstalla con `pnpm install --frozen-lockfile` quando modifichi il layout del workspace; una configurazione locale del package manager non deve sovrascrivere il layout tracciato.

Il workspace installa il compilatore nativo TypeScript 7 come `@typescript/native` e l'attuale Compiler API compatibile come `typescript` tramite l'alias npm `@typescript/typescript6`. `tsc` utilizza il compilatore nativo; ESLint e gli strumenti basati su API utilizzano il pacchetto di compatibilità. Entrambi sono strumenti di sviluppo, non requisiti di runtime per le applicazioni.

`pnpm check:packages` impacchetta ogni workspace pubblico e verifica che tutti gli export dichiarati, i tipi e gli entry point dei comandi esistano nell'archivio. La CI lo esegue dopo la build. Aggiungi `--install-consumer /absolute/new/directory` per testare gli archivi in tre installazioni indipendenti. Il runtime della CLI e Lumen usano ciascuno un normale `npm install`. L'SDK completo viene installato da un lockfile nuovo con `npm ci`. Ogni installazione verifica gli archivi ed esegue l'audit delle proprie dipendenze di produzione. La preparazione del rilascio richiede tale audit e i controlli pubblici del runtime, inclusi l'estrazione TypeScript e una scrittura/lettura del journal SQLite. Un audit non disponibile o una vulnerabilità segnalata fanno fallire la preparazione; un audit pulito del workspace non può sostituire questo controllo lato consumer.

Quando una libreria incorpora una dipendenza di sviluppo, elenca il suo nome esatto in `package.json#tsup.noExternal` e usa quell'elenco nella build tsup. Il controllo sui sorgenti accetta quell'input di build; il controllo sull'archivio rifiuta un import JavaScript o una dichiarazione di tipo che richiederebbe comunque il pacchetto sulla macchina di un consumer.

Netron React fornisce dichiarazioni sia ESM che CommonJS. Il pacchetto di testing utilizza il supporto nativo `require(esm)` di Node.js 22.12+ per le proprie condizioni di ingresso CommonJS. Valida le applicazioni consumer rispetto agli stessi artefatti di pacchetto e assicurati che Titan si risolva in un'unica istanza per applicazione. Conserva il lockfile precedente, gli artefatti e lo snapshot di stato per il rollback. Un esperimento immutabile che fissa un runtime precedente richiede una registrazione separata per un ambiente aggiornato; sostituire i suoi hash registrati modifica l'esperimento anziché riprodurlo.

Il workspace Omnitron fissa Xec nel proprio manifest radice. I manifest dei pacchetti e il lockfile committato identificano ciascuna dipendenza e la sua integrità. La configurazione del workspace dichiara override e patch. Controlla il rilascio taggato quando riproduci build precedenti, inclusi eventuali archivi registrati sotto `vendor/`. Esegui i controlli sulle dipendenze e sui pacchetti consumer quando aggiorni questi input; non aggiungere un secondo trasporto SSH a Omnitron.

A partire da Omnitron 0.4.13, il ripristino dei backup richiede il contratto di titolarità dell'esecuzione di Xec Core 0.13.2. La preparazione del rilascio verifica sia la dipendenza dichiarata dell'applicazione sia il pacchetto installato prima di modificare le versioni o avviare una build. Le build locali isolate ripetono questo controllo dopo un'installazione frozen. Quando aggiorni quel contratto, pubblica il pacchetto Xec richiesto e aggiorna il lockfile prima della preparazione; un contratto mancante fallisce esplicitamente. Gli archivi sigillati esistenti possono comunque essere ispezionati o pubblicati senza ricompilarli. Il driver del repository rimane la CLI pubblicata e fissata; un binario Xec compilato localmente non sostituisce un contratto di runtime pubblicato richiesto.

Un consumer che sviluppa rispetto ai sorgenti di Omnitron può utilizzare dipendenze `link:` relative verso un unico checkout. Mantieni allineati i suoi manifest e gli override del workspace. Il builder di rilascio riproduce quel layout con cloni Git puliti e verifica che ogni collegamento del framework si risolva nel clone selezionato. I lockfile di pnpm 12 contengono documenti YAML separati per i pacchetti di tooling e per quelli applicativi; il tooling di rilascio legge il grafo degli importer applicativi attraverso tali documenti.

## Lavorare sulla documentazione {#work-on-the-documentation}

Clona il sito web in una directory a tua scelta. Un checkout di Omni non è necessario per installare, visualizzare in anteprima o compilare il sito con il suo renderer rilasciato:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Il server di sviluppo stampa il proprio URL locale. Esegui i seguenti controlli dalla radice del repository del sito web prima di inviare una modifica:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La build di produzione rifiuta i link di pagina e gli ancoraggi interrotti. Testa la ricerca su una build di produzione con `pnpm serve`; l'indice di ricerca locale viene generato durante la build.

I controlli sull'inventario dei sorgenti richiedono inoltre la revisione dei sorgenti di Omni registrata in `src/data/api-index.json`. Per una modifica di sola prosa, i comandi seguenti creano un checkout dei sorgenti separato a quella revisione. Eseguili dalla radice del sito web e scegli una destinazione inutilizzata per `OMNI_SOURCE_DIR`; non è necessario che condivida una directory padre con il sito web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Questi controlli dell'inventario non richiedono l'installazione o la build del runtime Omni. Per un checkout dei sorgenti esistente, imposta `OMNI_SOURCE_DIR` sul suo percorso assoluto e verifica il suo commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` prima di eseguire `pnpm check:source "$OMNI_SOURCE_DIR"` dalla radice del sito web.

Questi controlli confrontano inventari, comandi CLI, sottopercorsi dei pacchetti, valori predefiniti, nomi dei servizi e copertura del catalogo con i sorgenti. Verificano anche l'indice API generato rispetto al commit esatto di quel checkout. Non garantiscono che ogni esempio nella documentazione venga eseguito correttamente; esegui gli esempi che modifichi.

Quando documenti API pubbliche più recenti, imposta `OMNI_SOURCE_DIR` sul checkout della piattaforma pulito e committato contenente tali modifiche. Dalla radice del sito web, esegui `pnpm docs:api "$OMNI_SOURCE_DIR"` ed esamina l'indice generato insieme alle modifiche della guida. Esegui il push di quel commit esatto di Omni prima di eseguire il push del sito web: la CI ne esegue il checkout prima di verificare la documentazione e i link alle dichiarazioni puntano ad esso. Una revisione dei sorgenti non pubblicata fallisce al checkout con `upload-pack: not our ref`; esegui il push dei sorgenti revisionati e riesegui il controllo senza modificare il pin. Il renderer del sito e gli esempi live utilizzano comunque le versioni rilasciate di Lumen e Prism presenti nel lockfile del sito web.

## Scrivere una pagina utile {#write-a-useful-page}

Indica per primi il risultato atteso e i prerequisiti. Usa nomi di file completi per gli esempi eseguibili ed etichetta gli estratti come tali. Spiega i valori predefiniti di configurazione, gli errori, il comportamento del lifecycle e il passo operativo successivo dove riguardano il lettore.

- Usa il sentence case, linguaggi espliciti per i blocchi di codice e link relativi.
- Mantieni i riferimenti di terze parti pertinenti alle dipendenze o integrazioni effettive.
- Usa nomi di esempio neutri e domini di esempio riservati.
- Collega percorsi dei sorgenti pubblici risolvibili da un checkout pulito.
- Contrassegna le proposte come **Design RFC** e distinguile dalle API già rilasciate.
- Aggiungi la pagina a `src/data/sidebars.json` in modo che i lettori possano trovarla.

## Modificare il codice {#change-the-code}

Segui le convenzioni esistenti del pacchetto e le istruzioni del repository. Durante il refactoring, rimuovi le implementazioni superate, gli alias e i rispettivi chiamanti nella stessa modifica. Aggiorna insieme gli export pubblici, i test e la documentazione, e documenta la migrazione quando cambia il contratto pubblico. Per la correzione di un bug, aggiungi un test di regressione che eserciti il comportamento fallito.

Mantieni espliciti gli import di soli tipi e usa le estensioni `.js` per gli import ESM relativi. Usa la configurazione di lint e formattazione del repository.

## Inviare una modifica {#submit-a-change}

Apri una pull request mirata nel repository che hai modificato. Descrivi il problema, il comportamento risultante e i controlli che hai effettivamente eseguito. Collega una PR di documentazione correlata quando il codice e il manuale devono cambiare insieme.

Usa un titolo conventional commit descrittivo, come `fix(titan-cache): invalidate tagged entries` oppure `docs(netron): explain HTTP startup`.

## Processo di rilascio {#release-process}

Il repository utilizza Xec come motore di scripting. Esegui le ricette committate tramite
la CLI fissata installata da `pnpm install --frozen-lockfile`; `pnpm release` corrisponde
allo stesso punto di ingresso di `pnpm exec xec release`. Non è necessaria alcuna configurazione
temporanea di pubblicazione né della shell personale.

Le implementazioni risiedono in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` e `update`. Registrano le proprie opzioni, gli argomenti
e i sottocomandi di aggiornamento direttamente con Xec; non esiste un secondo parser di argomenti
né uno script di rilascio alternativo. Usa `pnpm exec xec release --help`,
`pnpm exec xec update --help` oppure `--help` su uno specifico sottocomando. Opzioni sconosciute,
argomenti extra e operazioni di rilascio in conflitto falliscono prima che l'azione venga avviata.

Da un branch `main` pulito, scegli una `VERSION` stabile non utilizzata e annota le modifiche
sotto `## [Unreleased]` in `CHANGELOG.md`. Ispeziona l'inventario dei pacchetti e il piano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La simulazione (dry run) verifica la disponibilità del tag remoto e dei pacchetti senza prenotare la
versione. Per un rilascio completo, il publisher designato esegue il comando successivo
sull'host dell'operatore. **Questo comando esegue il push del codice sorgente e di un tag, pubblica
i pacchetti e crea la release GitHub.** Lascia inalterati i servizi in esecuzione.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` richiede la preparazione su Linux su GitHub e attende i job CI richiesti
sul sorgente per il commit esatto. Xec verifica il batch sigillato e il
tag prima che il publisher locale possa caricare i pacchetti. La ricevuta finale `complete: true`
segue i controlli su archivi, versione, revisione Git e note di rilascio.
`--published` confronta i metadati del registro pubblico con il tag GitHub e
l'inventario indipendentemente dagli archivi locali.

### Preparazione locale {#prepare-a-release-locally}

Per una preparazione locale separata e una pubblicazione successiva, parti dal commit
sorgente esatto.

```sh
pnpm exec xec release <version> --prepare
```

Questo comando esegue il commit delle versioni pubbliche sincronizzate, compila e verifica gli archivi
dei pacchetti in un'esportazione isolata dei sorgenti e crea un tag locale annotato dopo
l'accettazione da parte dei consumer. La pubblicazione utilizza tali archivi accettati. Il confronto
indipendente delle build, la CI e la transizione/rollback nativi appartengono alla qualificazione del
runtime descritta separatamente qui sotto; la pubblicazione su npm non richiede tale qualificazione né
attiva un'installazione.

Il producer compila e congela il proprio runtime una sola volta. Xec impacchetta ogni pacchetto pubblico
una volta, aggiunge la provenienza esatta dei sorgenti, lo convalida e conserva il batch
immutabile risultante prima dell'accettazione dei consumer. I controlli dei consumer leggono gli stessi identici
byte dell'archivio; non impacchettano mai un sostituto. Questo contratto richiede Xec Ops
pubblicati. Per Omnitron 0.4.40, il workspace e la CLI fissano pacchetti Xec
compatibili in `^0.13.10`. Mantieni il lockfile committato.

Se l'accettazione fallisce, ripeti `--prepare` dallo stesso commit pulito e dagli stessi input.
Xec verifica `producer.json` e ogni archivio, quindi esegue l'accettazione in un nuovo
snapshot contenente solo i sorgenti. Installa gli strumenti di verifica ma non ricompila il
producer. Il file finale `release.json` viene scritto solo dopo il successo dell'accettazione e della pulizia.
Un input modificato o un archivio danneggiato comporta un rifiuto esplicito, non un cache miss
che avvia silenziosamente un'altra build.

La qualificazione del runtime verifica la prima build accettata ed esegue un'ulteriore
build a partire da un checkout pulito e un'installazione congelata. La preparazione e la qualificazione
del runtime utilizzano quindi in totale due build pulite indipendenti. Entrambe usano lo stesso commit, versione di Node,
piattaforma, architettura, versione fissata di pnpm e policy di build, con le letture dalla cache di build
disabilitate. L'ambiente viene sostituito esplicitamente anziché sovrapposto: vengono selezionate
le impostazioni di sistema/strumenti/cache necessarie e gli input pubblici di Vite; le autorità dei daemon
e le credenziali ambientali di Turbo sono escluse. Le ricevute legano i digest dell'ambiente e della
configurazione, il lockfile congelato e la chiusura dei driver Xec installati
senza registrare valori di credenziali. `NODE_OPTIONS` può impostare limiti di risorse e diagnostica,
ma non può iniettare loader esterni nel producer. Entrambi i producer eseguono le build delle
dipendenze in sospeso secondo la policy pnpm committata senza ripristinare le cache degli effetti collaterali nativi. Il runtime sigillato, la Console
e gli archivi dei pacchetti normalizzati devono coincidere. Prove di preparazione mancanti, modificate o incompatibili
interrompono la qualificazione.
I job CI e nativi eseguono comunque le proprie build specifiche per il target. Il gate autonomo
`pnpm check:reproducibility` esegue due build pulite quando non viene fornita alcuna preparazione.

All'interno di ciascuna build del workspace, `pnpm build` richiede `build` e `build:titan` in
un unico grafo Turbo, in modo che i prerequisiti condivisi vengano eseguiti una sola volta mantenendo l'ordinamento dichiarato.
Il job completo di test del workspace completa quella build prima di eseguire
`pnpm test:ci --only` con `TURBO_FORCE=true`: ogni test normale dei pacchetti viene eseguito
senza ripristinare risultati dalla cache e i relativi prerequisiti di build sono già presenti.
Il normale comando per sviluppatori `pnpm test:ci` continua a compilare i prerequisiti. Queste
modifiche eliminano il lavoro duplicato; il tempo effettivo di rilascio dipende dalle esecuzioni
locali e remote completate.

Il job di riproducibilità CI installa questo stesso workspace congelato prima di eseguire
`pnpm check:reproducibility`, che invoca il motore Xec fissato. Un runner pulito
non dipende da Xec installato globalmente né dall'output di build di un altro job.

Esegui la qualificazione del runtime per la transizione di un'installazione gestita:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` esegue il push del solo branch sorgente esatto per la CI; omettilo quando la pubblicazione
Git viene gestita separatamente. Il confronto indipendente delle build, la CI e la transizione/rollback
nativi vengono eseguiti in parallelo. `.xec/release-policy.mjs` seleziona l'esecutore
CI e le versioni esatte di Node. Questo repository usa GitHub Actions; il deployment dell'applicazione
non richiede GitHub.

La qualificazione lega ogni risultato al commit candidato, al backend precedente,
alla policy e alla versione di Node della build. Richiede tutti i job CI configurati e la transizione
e il rollback nativi su ogni versione di Node configurata. Questi controlli abilitano gli aggiornamenti del runtime; la sola
accettazione npm non li soddisfa. Un'eventuale risposta persa all'invio del workflow viene
riconciliata tramite l'intent salvato; ripetere il comando non invia un duplicato.
Un'esecuzione nativa fallita rimane fallita. Ispezionala prima di riprovare esplicitamente il
run su GitHub; Xec osserverà il nuovo tentativo alla ripresa della qualificazione.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Le prove di preparazione vengono conservate in
`.release-artifacts/qualification/<commit>/preparation/`: il file `BUILD.json` del runtime
registra la produzione, mentre `PREPARATION.json`, `sdk/` e `sdk-inventory.json`
vengono finalizzati solo dopo che Xec ha sigillato il batch accettato. `BUILD.json` da solo
non costituisce accettazione da parte dei consumer né autorità di pubblicazione. La directory di qualificazione conserva
`qualification.json` con le prove di ciascuna fase, oltre a `QUALIFICATION.json`,
al runtime e agli archivi SDK della build indipendente accettata. Alla ripresa, le fasi completate
vengono riverificate e riutilizzate. Una directory di build parziale non costituisce una ricevuta
completata. Ripetere `--qualify` riprende questa qualificazione del runtime; non
pubblica i pacchetti.

`pnpm exec xec release <version> --status` verifica gli archivi npm accettati e
le ricevute di pubblicazione senza eseguire build, invii di workflow né modifiche alle ricevute. Segnala
l'idoneità alla pubblicazione, non l'idoneità all'attivazione del runtime.

La CI nativa conserva i runtime Linux effettivamente testati. Xec li scarica, ne verifica
sorgente, esecuzione, tentativo, checksum dell'archivio e digest del runtime, e li estrae
con il validatore di archivi di Omnitron. Per utilizzare un volume di build esterno, posiziona su quel volume
il checkout di rilascio, la directory temporanea e le cache del gestore di pacchetti.
Su Unix, Xec richiede che `.release-artifacts` e la relativa directory della versione siano directory
reali di proprietà dell'operatore di rilascio con permessi `0700`. Concludi da quel
checkout con `origin` che punta al repository del progetto.

La preparazione dei pacchetti mette alla prova insieme la CLI e Netron React, l'intero
SDK pubblico e Lumen in autonomia. I controlli SSR, MCP e browser di Lumen usano il
pacchetto installato e le relative dipendenze opzionali. Ispeziona `release.json`, i
digest SHA-512 e `NOTES.md` in `.release-artifacts/<version>/<commit>/`.

Pubblica il batch sigillato:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

La pubblicazione verifica l'inventario degli archivi accettati, le ricevute canoniche del producer e
di accettazione, il commit sorgente, la ricetta, la policy e il lockfile delle dipendenze. Un'accettazione
mancante, una pulizia incompleta o prove modificate impediscono la pubblicazione. Non
ripete build, controlli dei consumer né calcolo dell'hash dell'albero del runtime; il processo di pubblicazione
può usare una versione di Node o un ambiente diversi da quelli registrati per il producer.

Solo il publisher gestito può caricare gli archivi sigillati. Il workflow GitHub
scarica le dipendenze in forma anonima e non può pubblicare. L'operatore locale
necessita del push riuscito della CI sorgente per la revisione esatta su
`main`, anche per un batch preparato separatamente.

### Accesso al registry e ripristino {#browser-approval-for-a-package-batch}

Conserva il commit di versione originale, il tag annotato e la directory `.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` per stabilire cosa resta da completare.

| Osservazione | Passaggio successivo |
| --- | --- |
| `waiting-for-preparation` | Ripeti il comando originale `--ship --managed-registry` sullo stesso commit per individuare la richiesta GitHub registrata. |
| `awaiting-acceptance` | Ripeti `--prepare` per una preparazione locale. Xec riutilizza gli archivi sigillati. |
| `prepared` | Usa `--finish --managed-registry`. Xec verifica l'intero batch prima di effettuare il push del tag. |
| `partial-publication` | Controlla le ricevute di caricamento originali. Dopo aver risolto ogni incertezza, usa `--resume --managed-registry` con il tag remoto esatto. |
| `registry-receipts-complete` | Verifica con `--published`. Ripristina separatamente la release GitHub se risulta mancante. |

Un caricamento dall'esito incerto potrebbe essere già andato a buon fine. Conferma la versione archiviata con l'operatore del registry prima di continuare. Mantieni intatto il journal. Un secondo caricamento non è sicuro come test.

Per ripristinare una release GitHub mancante, imposta `CHECKOUT` alla root di un checkout pulito del tag originale con i relativi archivi, note e ricevute originali. Il driver corrente verifica il tag e gli archivi scaricati e può creare la release GitHub. Non può caricare pacchetti né modificare una release esistente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Correggere una bozza non inviata {#correct-an-unsubmitted-draft}

Se la qualificazione rileva un difetto dopo la preparazione locale, preserva il commit preparato in un checkout pulito dello stesso repository con i relativi archivi originali. Esegui il commit della correzione su `main`, quindi esegui `pnpm exec xec release <version> --supersede <old-checkout>` da `main`. Xec verifica i vecchi artefatti sigillati, rifiuta qualsiasi journal di pubblicazione o tag remoto e preserva l'oggetto annotato sotto `refs/release-attempts/` prima di rimuovere il vecchio tag locale con compare-and-swap. Non modifica mai una versione npm o un riferimento remoto. Ripeti quindi la preparazione sul nuovo commit. Una release già inviata deve riprendere i propri byte esatti oppure usare una nuova versione.

### Aggiornamenti gestiti del controller {#managed-controller-updates}

Xec coordina l'aggiornamento tramite l'API di ciclo di vita esistente di Omnitron. Il demone gestisce i controlli sui ruoli, i pin immutabili del runtime, i lock delle operazioni, l'avanzamento e il rollback. Xec non arresta i servizi tramite SSH né implementa un altro owner di processo.

Dal checkout qualificato, prepara i nodi remoti registrati selezionati:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

La ricetta importa i runtime nativi conservati, prepara le varianti corrispondenti nello staging e restituisce il piano durevole di Omnitron. Non li attiva. Esamina quel piano e il suo impatto prima di applicarlo:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Un'operazione bloccata o incerta conserva la propria ricevuta e restituisce uno stato di uscita diverso da zero con la motivazione del controller. Un'incompatibilità di migrazione richiede una transizione separata del database; la ricetta non aggira tale rifiuto.

Usa `--request-id <uuid>` per riutilizzare una richiesta di pianificazione nota. Dopo una risposta di attivazione persa, ispeziona o riconcilia quell'ID; non ripetere mai l'attivazione alla cieca. Un runtime già qualificato da un altro builder può essere fornito con `--runtime <directory>`. `--cli <executable>` seleziona la CLI del fleet controller.

Per un batch di sviluppo locale completato, usa il comando nativo local-sync:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

La preparazione restituisce una revisione della supervisione, di Console e delle selezioni esatte degli stack locali. L'applicazione del digest potrebbe riavviare tali applicazioni; esamina prima l'ambito e i limiti di ripristino. Dopo un'interruzione, ispeziona lo stato. Se il candidato serve già lo stato revisionato, usa `local-sync --review <sha256> --reconcile`; osserva l'accettazione completa senza riavviare nulla. Richiedi il ripristino con `local-sync --review <sha256> --rollback` quando necessario. Un'osservazione di accettazione scaduta rimane non confermata e non autorizza di per sé un altro riavvio. Imposta `OMNITRON_DEV_CACHE` o usa `--cache-dir` per conservare le build verificate tra un batch e l'altro. Stato, riconciliazione e ripristino riutilizzano le evidenze conservate e non avviano alcuna build.

Per una transizione solo backend, i comandi separati seguenti preservano l'owner di esecuzione. Xec esegue il Node e la CLI propri del candidato sigillato in modo che i controlli di ammissione ne comprendano i requisiti; `--cli` non può sostituire una CLI più vecchia per queste operazioni locali di check/apply:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Questi comandi mantengono l'owner di esecuzione. Un'eventuale transizione richiesta di owner, guardian o schema viene segnalata da Omnitron e deve seguire il proprio piano revisionato; non viene mai inglobata silenziosamente in un aggiornamento del backend. Anche l'aggiornamento del container Console è un'operazione di servizio separata quando richiesto dalla relativa configurazione di deployment.

La simulazione in CI esegue la release tramite l'effettiva CLI di Xec verso un registry di loopback. Copre la pubblicazione parziale, la visibilità ritardata, i digest in conflitto e i riferimenti Git esatti. I test di qualificazione coprono job falliti e saltati, risposte di dispatch perse, build riprese ed evidenze incomplete. I test di aggiornamento verificano che la pianificazione non possa attivare un backend e che un'attivazione incerta non venga ripetuta.

## Segnalare un problema {#report-a-problem}

Includi le versioni dei pacchetti, la versione di Node.js, il sistema operativo, il comportamento atteso, il comportamento osservato e una riproduzione minima in una [issue sul codice sorgente](https://github.com/omnitron-dev/omni/issues/new). Segnala i problemi relativi alla documentazione nel [repository del sito web](https://github.com/omnitron-dev/website/issues/new). Per le segnalazioni di sicurezza, segui la [politica di sicurezza](./security.md).

I contributi utilizzano la licenza MIT del progetto.
