---
sidebar_position: 1
id: "it/community/contributing"
slug: "/it/docs/community/contributing"
title: "Contribuire"
description: "Configura il repository dei sorgenti o della documentazione e verifica una modifica mirata."
locale: "it"
canonicalId: "community/contributing"
canonicalSha256: "75059636a3de361a"
---

# Contribuire {#contributing}

Omnitron mantiene due repository pubblici:

| Repository | Contenuti |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacchetti, supervisore, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Questo sito di documentazione |

Ogni repository ha il proprio manifest dei pacchetti e il proprio lockfile. Scegline
le posizioni in modo indipendente. I controlli sui sorgenti della documentazione ricevono
il percorso a un checkout di Omni ottenuto separatamente come argomento esplicito; il sito
web non lo rileva automaticamente da una directory superiore. Sostituisci i percorsi assoluti
di esempio riportati sotto con i tuoi percorsi.

## Lavorare sul runtime {#work-on-the-runtime}

Usa i [requisiti di runtime](../getting-started/installation.md#prerequisites) per i pacchetti che compili e la versione di pnpm dichiarata nel `package.json` del workspace.
Docker è necessario per i test che utilizzano servizi esterni. [Verifica l'accesso ai pacchetti](../getting-started/package-registry.md#access) prima di installare. Il progetto instrada i pacchetti della piattaforma e le dipendenze di terze parti attraverso il registro Omnitron. Le installazioni ordinarie non richiedono un account.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Esegui i controlli sui pacchetti pertinenti prima dei controlli estesi sul workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Il comando `pnpm -F @omnitron-dev/omnitron typecheck` di Omnitron verifica l'implementazione
Node.js e ogni test server. `typecheck:tests` esegue quest'ultimo controllo
da solo. Le fixture server mantengono le impostazioni rigorose del backend, con la
risoluzione dei moduli usata da Vitest. `pnpm -F @omnitron/console typecheck` verifica
l'implementazione browser e tutti i test di Console rispetto agli stessi contratti Prism e
browser. Questi comandi vengono eseguiti nel job di typecheck della CI del workspace.
Un test che viene eseguito con successo deve soddisfare anche i suoi tipi pubblici correnti;
non nascondere campi obsoleti delle fixture o prove mancanti dietro a dei cast.

Passa i percorsi dei test direttamente agli script pnpm, ad esempio:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Il comando `pnpm test` nella root esegue la suite del workspace. `pnpm test:ci` avvia un
progetto Compose dedicato, esegue tale suite e rimuove le proprie risorse di test in caso di
successo o fallimento. La CI esegue la suite completa oltre ai gate mirati di rilascio e
sicurezza; un gate mirato superato non sostituisce l'esecuzione completa. Per test locali
ripetuti, usa invece `pnpm test:up` e `pnpm test:down`. Anche le suite basate su Redis
utilizzano una vera infrastruttura di test in CI. `USE_MOCK_REDIS=true` è una modalità
esplicita solo per i test unitari; l'indisponibilità di Redis non la seleziona silenziosamente.
Leggi [Test](../testing/index.md) per le distinzioni tra test unitari, di integrazione e
cross-runtime.

## Aggiornare le dipendenze insieme {#update-dependencies-together}

Aggiorna i manifest e il lockfile in un checkout isolato, poi esegui build e test
prima di modificare un deployment in esecuzione. Usa la versione del package manager fissata
in `package.json`; una versione precedente di pnpm non può leggere ogni lockfile prodotto da pnpm 12.
Il workspace mantiene regole di risoluzione, patch e permessi espliciti per gli script del ciclo
di vita in `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Esamina le migrazioni di major version e i range delle peer dependency. Un override di sicurezza
transitivo attraverso una major version richiede controlli di compatibilità per l'effettiva API
consumatrice; modificare la sola risoluzione non dimostra la compatibilità. Mantieni i controlli
sulla supply chain del package manager ed esamina le eccezioni specifiche per versione. Esegui i
controlli per i percorsi runtime, browser e CLI interessati.

Il workspace utilizza il layout pnpm hoisted dichiarato in `pnpm-workspace.yaml`
(fissando pnpm `12.31.0` in `package.json`, con `workspaces` e `overrides` alla root
per la compatibilità opzionale con Bun).
Abilita archivi `bundledDependencies` standard per la toolchain di estrazione della KB:
`ts-morph` e il relativo albero delle dipendenze vengono impacchettati dal lockfile testato.
Questo mantiene l'implementazione corretta di glob nel pacchetto pubblicato. I consumatori scelgono
il proprio layout di installazione e non hanno bisogno degli override del workspace di Omnitron.
Reinstalla con `pnpm install --frozen-lockfile` quando modifichi il layout del workspace; una
configurazione locale del package manager non deve sovrascrivere il layout tracciato.

Il workspace installa il compilatore nativo TypeScript 7 come `@typescript/native`
e l'attuale Compiler API compatibile come `typescript` tramite l'alias npm
`@typescript/typescript6`. `tsc` utilizza il compilatore nativo; ESLint e gli strumenti
basati sulle API usano il pacchetto di compatibilità. Entrambi sono strumenti di sviluppo,
non requisiti di runtime per le applicazioni.

`pnpm check:packages` impacchetta ogni workspace pubblico e verifica che tutte le
esportazioni dichiarate, i tipi, i source map autonomi e i punti di ingresso dei comandi esistano
nell'archivio (`pnpm exec xec check-packages --archives <inventory.json>` valida un inventario
di rilascio già impacchettato senza reimpacchettare). La CI lo esegue dopo la build.
Aggiungi `--install-consumer /absolute/new/directory` per testare gli archivi
in tre installazioni indipendenti. Il runtime CLI e Lumen utilizzano entrambi un normale
`npm install`. L'SDK completo si installa da un lockfile nuovo con `npm ci`.
Ogni installazione verifica gli archivi ed esegue l'audit delle proprie dipendenze di produzione.
La preparazione del rilascio richiede tale audit e i controlli pubblici di runtime, inclusi
l'estrazione TypeScript e una scrittura/lettura del journal SQLite. Un audit non disponibile o una
vulnerabilità segnalata fa fallire la preparazione; un audit pulito del workspace non può sostituire
questo controllo sui consumatori.

Quando una libreria incorpora una dipendenza di sviluppo, elenca il suo nome esatto in
`package.json#tsup.noExternal` e usa quell'elenco nella build tsup. Il controllo sui sorgenti
accetta quell'input di build; il controllo sull'archivio rifiuta un import JavaScript o una
dichiarazione di tipo che richiederebbe comunque il pacchetto sulla macchina di un consumatore.

Netron React fornisce dichiarazioni sia ESM sia CommonJS. Il pacchetto di test
usa il supporto nativo `require(esm)` di Node.js 22.12+ per le sue condizioni di ingresso
CommonJS. Valida le applicazioni consumatrici rispetto agli stessi artefatti dei pacchetti e
assicurati che Titan risolva a un'unica istanza per applicazione. Conserva il lockfile, gli
artefatti e lo snapshot di stato precedenti per il rollback. Un esperimento immutabile che fissa
un runtime più vecchio necessita di una registrazione separata per un ambiente aggiornato;
sostituire gli hash registrati modifica l'esperimento invece di riprodurlo.

Il workspace Omnitron fissa Xec nel suo manifest alla root. I manifest dei pacchetti e il
lockfile committato identificano ciascuna dipendenza e la sua integrità. La configurazione del
workspace dichiara override e patch. Controlla il rilascio taggato quando riproduci build più
vecchie, inclusi eventuali archivi registrati sotto `vendor/`. Esegui i controlli sulle dipendenze
e sui consumatori dei pacchetti quando aggiorni questi input; non aggiungere un secondo trasporto SSH a Omnitron.

A partire da Omnitron 0.4.13, il ripristino dei backup richiede il contratto di
execution-ownership di Xec Core 0.13.2. La preparazione del rilascio verifica sia la dipendenza
dichiarata dell'applicazione sia il pacchetto installato prima di modificare le versioni o
avviare una build. Le build locali isolate ripetono tale controllo dopo l'installazione frozen.
Quando aggiorni quel contratto, pubblica il pacchetto Xec richiesto e aggiorna il lockfile
prima della preparazione; un contratto mancante fallisce esplicitamente. Gli archivi sigillati
esistenti possono comunque essere ispezionati o pubblicati senza ricostruirli. Il driver del
repository rimane la CLI pubblicata e fissata; un binario Xec compilato localmente non sostituisce
un contratto di runtime pubblicato richiesto.

Un consumatore che sviluppa contro i sorgenti di Omnitron può usare dipendenze `link:`
relative verso un singolo checkout. Mantieni in accordo i suoi manifest e gli override del
workspace. Il builder di rilascio riproduce tale layout con cloni Git puliti e verifica che ogni
link del framework risolva nel clone selezionato. I lockfile di pnpm 12 contengono documenti YAML
separati per gli strumenti e i pacchetti applicativi; gli strumenti di rilascio leggono il grafo
degli importer dell'applicazione attraverso tali documenti.

## Lavorare sulla documentazione {#work-on-the-documentation}

Clona il sito web in una directory a tua scelta. Non è necessario un checkout di Omni
per installare, visualizzare in anteprima o compilare il sito con il suo renderer rilasciato:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Il server di sviluppo stampa il proprio URL locale. Esegui i seguenti controlli dalla
root del repository del sito web prima di inviare una modifica:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La build di produzione rifiuta i link a pagine e le ancore non valide. Testa la ricerca
su una build di produzione con `pnpm serve`; l'indice di ricerca locale viene generato
durante la build.

I controlli sull'inventario dei sorgenti richiedono inoltre la revisione dei sorgenti Omni
registrata in `src/data/api-index.json`. Per una modifica solo al testo, i seguenti comandi
creano un checkout separato dei sorgenti a quella revisione. Eseguili dalla root del sito web
e scegli una destinazione inutilizzata per `OMNI_SOURCE_DIR`; non deve necessariamente condividere
una directory padre con il sito web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Questi controlli sull'inventario non richiedono di installare o compilare il runtime Omni.
Per un checkout dei sorgenti esistente, imposta `OMNI_SOURCE_DIR` al suo percorso assoluto e
verifica il suo commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` prima di eseguire
`pnpm check:source "$OMNI_SOURCE_DIR"` dalla root del sito web.

Questi controlli confrontano inventari, comandi CLI, sottopercorsi dei pacchetti, valori
predefiniti, nomi dei servizi e copertura del catalogo con i sorgenti. Verificano anche l'indice
API generato rispetto al commit esatto di quel checkout. Non dimostrano che ogni esempio della
documentazione sia eseguibile; esegui gli esempi che modifichi.

Quando documenti API pubbliche più recenti, imposta `OMNI_SOURCE_DIR` sul checkout pulito
e committato della piattaforma che contiene quelle modifiche. Dalla root del sito web, esegui
`pnpm docs:api "$OMNI_SOURCE_DIR"` ed esamina l'indice generato insieme alle modifiche alle guide.
Fai il push di quel commit esatto di Omni prima di fare il push del sito web: la CI ne effettua
il checkout prima di verificare la documentazione e i link alle dichiarazioni puntano a esso. Una
revisione dei sorgenti non pubblicata fallisce al checkout con `upload-pack: not our ref`; fai
il push dei sorgenti revisionati e riesegui il controllo senza modificare il pin. Il renderer del
sito e gli esempi live utilizzano comunque le versioni rilasciate di Lumen e Prism nel lockfile
del sito web.

## Scrivere una pagina utile {#write-a-useful-page}

Indica prima il risultato atteso e i prerequisiti. Usa nomi di file completi per gli
esempi eseguibili ed etichetta gli estratti come tali. Spiega i valori predefiniti di
configurazione, gli errori, il comportamento del ciclo di vita e il passaggio operativo successivo
laddove interessino il lettore.

- Usa lo stile sentence case, linguaggi di codice espliciti e link relativi.
- Mantieni i riferimenti a terze parti pertinenti alle effettive dipendenze o integrazioni.
- Usa nomi di esempio neutri e domini di esempio riservati.
- Collega percorsi sorgente pubblici che un checkout pulito possa risolvere.
- Contrassegna le proposte con **Design RFC** e distinguile dalle API già rilasciate.
- Aggiungi una pagina a `src/data/sidebars.json` in modo che i lettori possano trovarla.

## Modificare il codice {#change-the-code}

Segui le convenzioni esistenti del pacchetto e le istruzioni del repository. Durante il
refactoring, rimuovi le implementazioni superate, gli alias e i relativi chiamanti nella stessa
modifica. Aggiorna insieme esportazioni pubbliche, test e documentazione, e documenta la
migrazione quando il contratto pubblico cambia. Per la correzione di un bug, aggiungi un test di
regressione che eserciti il comportamento fallito.

Mantieni espliciti gli import solo di tipo e usa le estensioni `.js` per gli import ESM
relativi. Usa la configurazione di lint e formattazione del repository.

## Inviare una modifica {#submit-a-change}

Apri una pull request mirata nel repository che hai modificato. Descrivi il problema,
il comportamento risultante e i controlli che hai effettivamente eseguito. Collega una PR di
documentazione correlata quando codice e manuale devono cambiare insieme.

Usa un titolo di commit convenzionale descrittivo, come
`fix(titan-cache): invalidate tagged entries` oppure
`docs(netron): explain HTTP startup`.

## Processo di rilascio {#release-process}

Il repository utilizza Xec come motore di scripting. Esegui le recipe versionate tramite la CLI fissata installata da `pnpm install --frozen-lockfile`; `pnpm release` è lo stesso punto di ingresso di `pnpm exec xec release`. Non è richiesta alcuna configurazione temporanea di pubblicazione né alcuna configurazione personale della shell.

Le implementazioni si trovano in `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` e `update`. Registrano le proprie opzioni, argomenti e sottocomandi di aggiornamento direttamente con Xec; non esiste un secondo parser degli argomenti né uno script di rilascio alternativo. Usa `pnpm exec xec release --help`, `pnpm exec xec update --help` oppure `--help` su un sottocomando specifico. Opzioni sconosciute, argomenti superflui e operazioni di rilascio in conflitto falliscono prima che l'azione venga avviata.

Partendo da un branch `main` pulito, scegli una `VERSION` stabile non utilizzata e registra le modifiche sotto `## [Unreleased]` in `CHANGELOG.md`. Ispeziona l'inventario dei pacchetti e il piano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La simulazione (`dry run`) verifica la disponibilità del tag remoto e dei pacchetti senza riservare la versione. Per un rilascio completo, il responsabile della pubblicazione designato esegue il comando successivo sull'host operatore. **Questo comando esegue il push del codice sorgente e di un tag, pubblica i pacchetti e crea la release su GitHub.** Non interferisce con i servizi in esecuzione.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` richiede la preparazione Linux su GitHub e attende i job di CI richiesti sul codice sorgente per quel commit esatto. Xec verifica il batch sigillato e il tag prima che il publisher locale possa effettuare il caricamento. La ricevuta finale `complete: true` viene emessa dopo i controlli su archivi, versione, revisione Git e note di rilascio. `--published` confronta i metadati del registro pubblico con il tag e l'inventario GitHub indipendentemente dagli archivi locali.

### Preparazione locale {#prepare-a-release-locally}

Per una preparazione locale separata e una pubblicazione successiva, parti dal commit sorgente esatto.

```sh
pnpm exec xec release <version> --prepare
```

Questo comando esegue il commit delle versioni pubbliche sincronizzate, compila e verifica gli archivi dei pacchetti in un'esportazione isolata dei sorgenti e crea un tag annotato locale dopo l'accettazione da parte dei consumer. La pubblicazione utilizza tali archivi accettati. Il confronto indipendente delle build, la CI e la transizione/rollback nativa appartengono alla qualificazione separata del runtime descritta di seguito; la pubblicazione su npm non richiede tale qualificazione né attiva un'installazione.

Il producer compila e congela il proprio runtime una sola volta. Xec impacchetta ciascun pacchetto pubblico una sola volta, ne aggiunge la provenienza esatta del codice sorgente, lo convalida (incluse le source map autonome all'interno degli archivi impacchettati) e conserva il batch immutabile risultante prima dell'accettazione da parte dei consumer. I controlli dei consumer leggono quegli stessi byte dell'archivio; non impacchettano mai un sostituto. Questo contratto richiede Xec Ops pubblicato. Per Omnitron 0.4.46, il workspace e la CLI fissano pacchetti Xec compatibili in `^0.13.11`. Mantieni il lockfile presente nel repository.

Se l'accettazione fallisce, ripeti `--prepare` dallo stesso commit pulito e con gli stessi input. Xec verifica `producer.json` e ogni archivio, quindi esegue l'accettazione in uno snapshot pulito contenente solo i sorgenti. Installa gli strumenti di verifica ma non ricompila il producer. Il file `release.json` finale viene scritto solo dopo che l'accettazione e la pulizia sono andate a buon fine. Un input modificato o un archivio danneggiato provoca un rifiuto esplicito, non un cache miss che avvia silenziosamente un'altra build.

La qualificazione del runtime verifica la prima build accettata ed esegue un'ulteriore build a partire da un checkout pulito e da un'installazione bloccata (`frozen`). La preparazione e la qualificazione del runtime utilizzano quindi due build pulite indipendenti in totale. Entrambe impiegano lo stesso commit, versione di Node, piattaforma, architettura, versione fissata di pnpm e policy di build, con le letture dalla cache di build disabilitate. L'ambiente viene sostituito esplicitamente anziché sovrapposto: vengono selezionate le impostazioni necessarie di sistema/strumenti/cache e gli input pubblici di Vite; l'autorità del daemon e le credenziali ambientali di Turbo vengono escluse. Le ricevute associano i digest dell'ambiente e della configurazione, il lockfile bloccato e la chiusura dei driver Xec installati senza registrare valori di credenziali. `NODE_OPTIONS` può impostare limiti diagnostici e di risorse, ma non può iniettare loader esterni nel producer. Entrambi i producer eseguono le build delle dipendenze in sospeso secondo la policy pnpm presente nel repository senza ripristinare le cache degli effetti collaterali nativi. Il runtime sigillato, la Console e gli archivi normalizzati dei pacchetti devono corrispondere. Evidenze di preparazione mancanti, modificate o incompatibili interrompono la qualificazione. I job di CI e nativi continuano a eseguire le proprie build specifiche per il target. Il gate autonomo `pnpm check:reproducibility` esegue due build pulite quando non viene fornita alcuna preparazione.

All'interno di ciascuna build del workspace, `pnpm build` esegue `scripts/ci/workspace-build.mjs`, richiedendo `build` e `build:titan` in un unico grafo Turbo e verificando i task pianificati e gli hash di input rispetto a `.turbo/runs/*.json`, così che i prerequisiti condivisi vengano eseguiti una sola volta mantenendo rigorosamente l'ordinamento dichiarato. `pnpm exec xec verify --ci --serial` esegue la suite di verifica con `--concurrency=1` e `--workspace-concurrency=1` quando si isolano builder con risorse limitate. Il job completo di test del workspace completa quella build prima di eseguire `pnpm test:ci --only` con `TURBO_FORCE=true`: ogni normale test di pacchetto viene eseguito senza ripristinare risultati dalla cache e i suoi prerequisiti di build sono già presenti. Il comando standard per gli sviluppatori `pnpm test:ci` continua a compilare i prerequisiti. Queste modifiche eliminano il lavoro duplicato; il tempo effettivo di rilascio dipende dalle esecuzioni locali e remote completate.

Il job di riproducibilità della CI installa questo stesso workspace bloccato prima di eseguire `pnpm check:reproducibility`, che invoca il motore Xec fissato. Un runner pulito non dipende da un'installazione globale di Xec né dall'output di build di un altro job.

Esegui la qualificazione del runtime per la transizione di un'installazione gestita:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` esegue il push solo del branch sorgente esatto per la CI; omettilo quando la pubblicazione Git è gestita separatamente. Il confronto indipendente delle build, la CI e la transizione/rollback nativa vengono eseguiti in parallelo. `.xec/release-policy.mjs` seleziona l'esecutore CI e le versioni esatte di Node. Questo repository utilizza GitHub Actions; il deployment dell'applicazione non richiede GitHub.

La qualificazione associa ogni risultato al commit candidato, al backend precedente, alla policy e alla versione di Node della build. Richiede tutti i job di CI configurati e la transizione e il rollback nativi su ogni versione di Node configurata. Questi controlli ammettono gli aggiornamenti del runtime; la sola accettazione npm non li soddisfa. Una risposta persa di avvio del workflow (`workflow dispatch`) viene riconciliata tramite l'intent salvato; ripetere il comando non avvia un duplicato. Un'esecuzione nativa fallita rimane fallita. Ispezionala prima di ritentare esplicitamente l'esecuzione su GitHub; Xec osserva il nuovo tentativo quando la qualificazione viene ripresa.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Le evidenze di preparazione sono conservate in `.release-artifacts/qualification/<commit>/preparation/`: il file `BUILD.json` del runtime registra la produzione, mentre `PREPARATION.json`, `sdk/` e `sdk-inventory.json` vengono finalizzati solo dopo che Xec ha sigillato il batch accettato. `BUILD.json` da solo non costituisce accettazione da parte dei consumer né autorità di pubblicazione. La directory di qualificazione conserva `qualification.json` con le evidenze di ciascuna fase, oltre a `QUALIFICATION.json`, agli archivi del runtime e dell'SDK della build indipendente accettata. Alla ripresa, le fasi completate vengono riverificate e riutilizzate. Una directory di build parziale non costituisce una ricevuta completata. Ripetere `--qualify` riprende questa qualificazione del runtime; non pubblica i pacchetti.

`pnpm exec xec release <version> --status` verifica gli archivi npm accettati e le ricevute di pubblicazione senza eseguire build, avvii di workflow o modifiche alle ricevute. Segnala l'idoneità alla pubblicazione, non l'idoneità all'attivazione del runtime.

La CI nativa conserva gli effettivi runtime Linux testati. Xec li scarica, ne verifica sorgente, esecuzione, tentativo, checksum dell'archivio e digest del runtime, ed esegue l'estrazione tramite il validatore di archivi di Omnitron. Per utilizzare un volume di build esterno, posiziona su quel volume il checkout di rilascio, la directory temporanea e le cache del gestore di pacchetti. Su Unix, Xec richiede che `.release-artifacts` e la relativa directory della versione siano directory reali di proprietà dell'operatore di rilascio con permessi `0700`. Concludi da quel checkout con `origin` che punta al repository del progetto.

La preparazione dei pacchetti mette alla prova insieme la CLI e Netron React, l'SDK pubblico completo e Lumen autonomamente. I controlli SSR, MCP e browser di Lumen utilizzano il pacchetto installato e le sue dipendenze opzionali. Ispeziona `release.json`, i digest SHA-512 e `NOTES.md` in `.release-artifacts/<version>/<commit>/`.

Pubblica il batch sigillato:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

La pubblicazione verifica l'inventario degli archivi accettati, le ricevute canoniche del producer e di accettazione, il commit sorgente, la recipe, la policy e il lockfile delle dipendenze. Un'accettazione mancante, una pulizia incompleta o evidenze modificate impediscono la pubblicazione. Non ripete build, controlli dei consumer o hashing dell'albero di runtime; il processo di pubblicazione può utilizzare una versione di Node o un ambiente diverso da quello del producer registrato.

Solo il publisher gestito può caricare gli archivi sigillati. Il workflow di GitHub scarica le dipendenze in forma anonima e non può pubblicare. L'operatore locale necessita del push riuscito verso la CI del codice sorgente per la revisione esatta su `main`, anche per un batch preparato separatamente.

### Accesso al registry e ripristino {#browser-approval-for-a-package-batch}

Conserva il commit della versione originale, il tag annotato e la directory
`.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` per
stabilire cosa rimane da completare.

| Osservazione | Passo successivo |
| --- | --- |
| `waiting-for-preparation` | Ripeti il comando originale `--ship --managed-registry` sullo stesso commit per individuare la richiesta GitHub registrata. |
| `awaiting-acceptance` | Ripeti `--prepare` per una preparazione locale. Xec riutilizza gli archivi sigillati. |
| `prepared` | Usa `--finish --managed-registry`. Xec verifica l'intero batch prima di effettuare il push del tag. |
| `partial-publication` | Controlla le ricevute di caricamento originali. Dopo aver risolto eventuali incertezze, usa `--resume --managed-registry` con il tag remoto esatto. |
| `registry-receipts-complete` | Verifica `--published`. Ripristina separatamente la release GitHub se è mancante. |

Un caricamento incerto potrebbe essere già andato a buon fine. Conferma la
versione archiviata con l'operatore del registry prima di continuare. Mantieni
intatto il journal. Un secondo caricamento non è sicuro come test.

Per ripristinare una release GitHub mancante, imposta `CHECKOUT` sulla root di
un checkout pulito del tag originale con i relativi archivi, note e ricevute
originali. Il driver corrente verifica il tag e gli archivi scaricati e può
creare la release GitHub. Non può caricare pacchetti né modificare una release
esistente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Correggere una bozza non inviata {#correct-an-unsubmitted-draft}

Se la qualificazione rileva un difetto dopo la preparazione locale, conserva il
commit preparato in un checkout pulito dello stesso repository con i suoi archivi
originali. Esegui il commit della correzione su `main`, quindi avvia
`pnpm exec xec release <version> --supersede <old-checkout>` da `main`.
Xec verifica i vecchi artefatti sigillati, rifiuta qualsiasi journal di
pubblicazione o tag remoto e conserva l'oggetto annotato sotto
`refs/release-attempts/` prima di rimuovere il vecchio tag locale con
compare-and-swap. Non modifica mai una versione npm né un riferimento remoto.
Quindi ripeti la preparazione sul nuovo commit. Una release già inviata deve
riprendere i suoi byte esatti oppure usare una nuova versione.

### Aggiornamenti gestiti del controller {#managed-controller-updates}

Xec coordina l'aggiornamento tramite l'API di ciclo di vita esistente di Omnitron.
Il daemon gestisce i controlli dei ruoli, i pin immutabili del runtime, i lock
delle operazioni, l'avanzamento e il rollback. Xec non arresta i servizi tramite
SSH né implementa un altro owner di processo.

Dal checkout qualificato, prepara i nodi remoti registrati selezionati per una
versione di release pubblicata:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La ricetta importa i runtime nativi conservati, effettua lo staging delle varianti
corrispondenti e restituisce il piano durevole di Omnitron. Non li attiva.
Esamina il piano e il relativo impatto prima di applicarlo (fornendo
`--release <version>` in corrispondenza del piano esaminato, oltre a
`--managed-registry` quando si scarica da un registry gestito):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Per qualificare una versione pubblicata o recuperare il runtime di un commit prima
della pianificazione, usa `pnpm exec xec update qualify <version>` oppure
`pnpm exec xec update fetch <commit>`.

Un'operazione bloccata o incerta conserva la propria ricevuta e restituisce un
codice di uscita diverso da zero con la motivazione del controller.
L'incompatibilità delle migrazioni richiede una transizione separata del database;
la ricetta non aggira tale rifiuto.

Usa `--request-id <uuid>` per riutilizzare una richiesta di pianificazione nota.
Dopo una risposta di attivazione persa, ispeziona o riconcilia tale ID; non
ripetere mai l'attivazione alla cieca. Un runtime già qualificato proveniente da
un altro builder può essere fornito con `--runtime <directory>`.
`--cli <executable>` seleziona la CLI del controller della flotta.

Per un batch di sviluppo locale completato, usa il comando nativo local-sync (o
`local-auto` quando l'ambito dello stack locale è invariato):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

La preparazione restituisce una revisione della supervisione, di Console e delle
selezioni esatte dello stack locale. L'applicazione del digest può riavviare tali
applicazioni; esamina prima l'ambito e i limiti di ripristino. Dopo
un'interruzione, ispeziona lo stato. Se il candidato serve già lo stato
esaminato, usa `local-sync --review <sha256> --reconcile`; osserva
l'accettazione completa senza riavviare nulla. Richiedi il ripristino con
`local-sync --review <sha256> --rollback` quando necessario. Un'osservazione di
accettazione scaduta rimane non confermata e non autorizza di per sé un altro
riavvio. Imposta `OMNITRON_DEV_CACHE` o usa `--cache-dir` per conservare le build
verificate tra un batch e l'altro. Stato, riconciliazione e ripristino
riutilizzano le evidenze conservate e non avviano una build. I comandi locali di
supporto includono `local-stage` (esegue lo staging degli artefatti candidati
senza applicarli), `local-cleanup` (`--status` per ispezionare le cache di build,
oppure `--installed --status` e `--installed --review <sha256>` per ritirare i
runtime installati non referenziati sotto `$OMNITRON_HOME/runtime/releases/`
proteggendo le 5 versioni più recenti, gli alberi modificati di recente e i
riferimenti attivi/di rollback/Docker), `revalidate` (esegue
`stack revalidate --checkout-restart` tramite una CLI sigillata
`--reader-commit`), `reattest` (conferma l'avvio preservato di un progetto
locale; sia `reattest` sia `local-auto` accettano commit consumer SHA-1 o
SHA-256 completi corrispondenti al formato degli oggetti del repository, mentre
`--reader-commit` e i commit del framework rimangono SHA-1 a 40 caratteri) e
`local-sync --reserve-console` / `--discard-console` per gestire le prenotazioni
dei container Console. I commit locali puliti riutilizzano un albero
`node_modules` congelato e verificato sotto `.runtime-build.lock`, mentre i
controlli sullo spazio di build campionano lo spazio libero ogni 2 secondi
(incluso il rilevamento automatico del volume di supporto delle immagini disco
macOS; è possibile aumentare la soglia minima di capacità di 1/64, limitata tra
1 e 8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Per i deployment Linux non presidiati e le sostituzioni dirette a freddo A→C del
sistema host, usa i comandi di deployment unificati e il generatore di launcher:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` gestisce `kind: 'platform'` (transizioni Linux dirette A→C),
`kind: 'owner'` (`ownerAdapter` fornito dal progetto con manutenzione dell'ingress
dell'host) e le policy di stack registrate (`stackAuto`). `xec host-client` scrive
un launcher `0700` che rilascia i privilegi di root tramite `runuser` per
eseguire la CLI dell'account di servizio registrato.

Per una transizione solo backend, i comandi separati seguenti preservano
l'execution owner. Xec esegue il Node e la CLI propri del candidato sigillato in
modo che i controlli di ammissione ne comprendano i requisiti; `--cli` non può
sostituire una CLI precedente per queste operazioni locali di verifica/applicazione:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Questi comandi mantengono l'execution owner. Un'eventuale transizione richiesta
dell'owner, del guardian o dello schema viene segnalata da Omnitron e deve
seguire il proprio piano esaminato; non viene mai accorpata silenziosamente in un
aggiornamento del backend. Anche l'aggiornamento del container Console è
un'operazione di servizio separata quando richiesta dalla relativa configurazione
di deployment.

La prova generale in CI esegue la release tramite la CLI reale di Xec rispetto a
un registry di loopback. Copre pubblicazione parziale, visibilità ritardata,
digest in conflitto e riferimenti Git esatti. I test di qualificazione coprono
job falliti e saltati, risposte di dispatch perse, build riprese ed evidenze
incomplete. I test di aggiornamento verificano che la pianificazione non possa
attivare un backend e che un'attivazione incerta non venga ripetuta.

## Segnalare un problema {#report-a-problem}

Includi le versioni dei pacchetti, la versione di Node.js, il sistema operativo,
il comportamento atteso, il comportamento osservato e una riproduzione minima in
una [issue sul codice sorgente](https://github.com/omnitron-dev/omni/issues/new).
Segnala i problemi della documentazione nel
[repository del sito web](https://github.com/omnitron-dev/website/issues/new).
Per le segnalazioni di sicurezza, segui la [politica di sicurezza](./security.md).

I contributi adottano la licenza MIT del progetto.
