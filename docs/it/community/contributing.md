---
sidebar_position: 1
id: "it/community/contributing"
slug: "/it/docs/community/contributing"
title: "Contribuire"
description: "Configura il repository dei sorgenti o della documentazione e verifica una modifica mirata."
locale: "it"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Contribuire {#contributing}

Omnitron mantiene due repository pubblici:

| Repository | Contenuto |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacchetti, supervisore, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Questo sito di documentazione |

Ogni repository dispone del proprio manifest dei pacchetti e del proprio lockfile.
Scegline i percorsi in modo indipendente. I controlli sui sorgenti della
documentazione accettano il percorso di un checkout di Omni ottenuto separatamente
come argomento esplicito; il sito web non lo rileva da una directory padre.
Sostituisci i percorsi assoluti di esempio seguenti con i tuoi.

## Lavorare sul runtime {#work-on-the-runtime}

Usa i [requisiti di runtime](../getting-started/installation.md#prerequisites) per i pacchetti che compili e la versione di pnpm dichiarata nel `package.json` del workspace.
Docker è necessario per i test che utilizzano servizi esterni. [Verifica l'accesso ai pacchetti](../getting-started/package-registry.md#access) prima di procedere con l'installazione. Il progetto instrada i pacchetti della piattaforma e le dipendenze di terze parti attraverso il registro Omnitron. Le installazioni ordinarie non richiedono alcun account.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Esegui i controlli specifici del pacchetto prima dei controlli estesi sull'intero workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Il comando `pnpm -F @omnitron-dev/omnitron typecheck` di Omnitron verifica
l'implementazione Node.js e ogni test server. `typecheck:tests` esegue
quest'ultimo controllo separatamente. Le fixture server mantengono le
impostazioni rigorose del backend, con la risoluzione dei moduli utilizzata da
Vitest. `pnpm -F @omnitron/console typecheck` verifica l'implementazione browser
e tutti i test della Console rispetto agli stessi contratti Prism e del browser.
Questi comandi vengono eseguiti nel job CI di typecheck del workspace. Un test
che viene eseguito con successo deve soddisfare anche i suoi tipi pubblici
correnti; non nascondere campi obsoleti delle fixture o prove mancanti dietro a
dei cast.

Passa i percorsi dei test direttamente agli script pnpm, ad esempio:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Il comando `pnpm test` nella root esegue la suite del workspace. `pnpm test:ci`
avvia un progetto Compose dedicato, esegue la suite e rimuove le risorse di test
sia in caso di successo che di fallimento. La CI esegue la suite completa oltre
a gate mirati di rilascio e sicurezza; il superamento di un gate mirato non
sostituisce l'esecuzione completa. Per test locali ripetuti, utilizza invece
`pnpm test:up` e `pnpm test:down`. Anche in CI le suite basate su Redis usano
un'infrastruttura di test reale. `USE_MOCK_REDIS=true` è una modalità esplicita
riservata ai soli unit test; l'indisponibilità di Redis non la seleziona
silenziosamente. Leggi [Test](../testing/index.md) per le differenze tra test
unitari, di integrazione e cross-runtime.

## Aggiornare le dipendenze insieme {#update-dependencies-together}

Aggiorna i manifest e il lockfile in un checkout isolato, quindi compila ed
esegui i test prima di modificare un deployment in esecuzione. Usa la versione
del package manager fissata in `package.json`; una versione precedente di pnpm
non è in grado di leggere tutti i lockfile prodotti da pnpm 12. Il workspace
conserva regole di risoluzione, patch e permessi espliciti per gli script di
ciclo di vita in `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Esamina le migrazioni di versione major e gli intervalli peer. Un override di
sicurezza transitivo attraverso una versione major richiede verifiche di
compatibilità per l'effettiva API consumatrice; modificare soltanto la sua
risoluzione non garantisce la compatibilità. Mantieni i controlli della
supply-chain del package manager ed esamina le eccezioni specifiche per versione.
Esegui i controlli per i percorsi runtime, browser e CLI interessati.

Il workspace utilizza il layout hoisted di pnpm dichiarato in `pnpm-workspace.yaml`.
Abilita gli archivi standard `bundledDependencies` per la toolchain di estrazione KB:
`ts-morph` e il relativo albero delle dipendenze vengono impacchettati dal
lockfile testato. Ciò mantiene l'implementazione glob corretta nel pacchetto
pubblicato. I consumer scelgono il proprio layout di installazione e non hanno
bisogno degli override del workspace di Omnitron. Reinstalla con
`pnpm install --frozen-lockfile` quando modifichi il layout del workspace; una
configurazione locale del package manager non deve sovrascrivere il layout tracciato.

Il workspace installa il compilatore nativo TypeScript 7 come `@typescript/native`
e l'attuale Compiler API compatibile come `typescript` tramite l'alias npm
`@typescript/typescript6`. `tsc` usa il compilatore nativo; ESLint e gli strumenti
basati su API usano il pacchetto di compatibilità. Entrambi sono strumenti di
sviluppo, non requisiti di runtime per le applicazioni.

`pnpm check:packages` impacchetta ogni workspace pubblico e verifica che tutti gli
export dichiarati, i tipi e gli entry point dei comandi esistano nell'archivio.
La CI lo esegue dopo la build. Aggiungi `--install-consumer /absolute/new/directory`
per testare gli archivi in tre installazioni indipendenti. Il runtime CLI e Lumen
usano ciascuno un normale `npm install`. L'SDK completo si installa da un lockfile
nuovo con `npm ci`. Ogni installazione verifica gli archivi ed esegue l'audit
delle proprie dipendenze di produzione. La preparazione del rilascio richiede tale
audit e i controlli pubblici di runtime, inclusa l'estrazione TypeScript e una
scrittura/lettura del journal SQLite. Un audit non disponibile o una
vulnerabilità segnalata fa fallire la preparazione; un audit pulito del workspace
non può sostituire questo controllo sul consumer.

Quando una libreria incorpora una dipendenza di sviluppo, elenca il suo nome
esatto in `package.json#tsup.noExternal` e usa quell'elenco nella build tsup.
Il controllo sui sorgenti accetta quell'input di build; il controllo sull'archivio
rifiuta qualsiasi import JavaScript o dichiarazione di tipo che richiederebbe
comunque il pacchetto sulla macchina di un consumer.

Netron React fornisce sia dichiarazioni ESM che CommonJS. Il pacchetto di
testing utilizza il supporto nativo `require(esm)` di Node.js 22.12+ per le
proprie condizioni di ingresso CommonJS. Valida le applicazioni consumer rispetto
agli stessi artefatti dei pacchetti e assicurati che Titan venga risolto in
un'unica istanza per applicazione. Conserva il lockfile precedente, gli artefatti
e lo snapshot dello stato per il rollback. Un esperimento immutabile che fissa un
runtime precedente richiede una registrazione separata per un ambiente aggiornato;
sostituire i suoi hash registrati modifica l'esperimento anziché riprodurlo.

Il workspace Omnitron fissa Xec nel proprio manifest root. I manifest dei pacchetti
e il lockfile committato identificano ogni dipendenza e la sua integrità. La
configurazione del workspace dichiara override e patch. Controlla il rilascio
taggato quando riproduci build precedenti, inclusi eventuali archivi registrati
sotto `vendor/`. Esegui i controlli sulle dipendenze e sui consumer dei pacchetti
quando aggiorni questi input; non aggiungere un secondo trasporto SSH a Omnitron.

A partire da Omnitron 0.4.13, il ripristino dei backup richiede il contratto di
execution-ownership di Xec Core 0.13.2. La preparazione del rilascio verifica
sia la dipendenza dichiarata dell'applicazione sia il pacchetto installato prima
di modificare le versioni o avviare una build. Le build locali isolate ripetono
tale controllo dopo un'installazione frozen. Quando aggiorni quel contratto,
pubblica il pacchetto Xec richiesto e aggiorna il lockfile prima della
preparazione; un contratto mancante fallisce esplicitamente. Gli archivi sigillati
esistenti possono comunque essere ispezionati o pubblicati senza ricompilarli.
Il driver del repository rimane la CLI pubblicata e fissata; un binario Xec
compilato localmente non sostituisce un contratto di runtime pubblicato obbligatorio.

Un consumer che sviluppa a partire dai sorgenti di Omnitron può usare dipendenze
`link:` relative verso un singolo checkout. Mantieni allineati i relativi manifest
e gli override del workspace. Il release builder riproduce quel layout con cloni
Git puliti e verifica che ogni collegamento al framework si risolva nel clone
selezionato. I lockfile di pnpm 12 contengono documenti YAML separati per gli
strumenti e per i pacchetti applicativi; gli strumenti di rilascio leggono il
grafo degli importer applicativi attraverso tali documenti.

## Lavorare sulla documentazione {#work-on-the-documentation}

Clona il sito web in una directory a tua scelta. Un checkout di Omni non è
necessario per installare, visualizzare in anteprima o compilare il sito con il
suo renderer rilasciato:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Il server di sviluppo stampa il proprio URL locale. Esegui i seguenti controlli
dalla root del repository del sito web prima di inviare una modifica:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

La build di produzione rifiuta i collegamenti alle pagine e le ancore interrotte.
Testa la ricerca su una build di produzione con `pnpm serve`; l'indice di ricerca
locale viene generato durante la build.

I controlli dell'inventario dei sorgenti richiedono inoltre la revisione dei
sorgenti Omni registrata in `src/data/api-index.json`. Per una modifica al solo
testo, i comandi seguenti creano un checkout separato dei sorgenti a quella
revisione. Eseguili dalla root del sito web e scegli una destinazione
inutilizzata per `OMNI_SOURCE_DIR`; non è necessario che condivida una directory
padre con il sito web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Questi controlli di inventario non richiedono l'installazione o la compilazione
del runtime Omni. Per un checkout dei sorgenti esistente, imposta
`OMNI_SOURCE_DIR` sul suo percorso assoluto e verifica il suo commit con
`git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` prima di eseguire
`pnpm check:source "$OMNI_SOURCE_DIR"` dalla root del sito web.

Questi controlli confrontano inventari, comandi CLI, sottopercorsi dei pacchetti,
valori predefiniti, nomi dei servizi e copertura del catalogo con i sorgenti.
Verificano inoltre l'indice API generato rispetto al commit esatto di quel
checkout. Non stabiliscono che ogni esempio della documentazione funzioni;
esegui gli esempi che modifichi.

Quando documenti API pubbliche più recenti, imposta `OMNI_SOURCE_DIR` sul
checkout pulito e committato della piattaforma che contiene tali modifiche.
Dalla root del sito web, esegui `pnpm docs:api "$OMNI_SOURCE_DIR"` ed esamina
l'indice generato insieme alle modifiche alle guide. Esegui il push di quell'esatto
commit di Omni prima di eseguire il push del sito web: la CI effettua il checkout
di tale commit prima di verificare la documentazione, e i collegamenti alle
dichiarazioni puntano a esso. Una revisione dei sorgenti non pubblicata fallisce al
checkout con `upload-pack: not our ref`; esegui il push dei sorgenti revisionati
ed esegui nuovamente il controllo senza modificare il pin. Il renderer del sito e
gli esempi interattivi continuano a utilizzare le versioni rilasciate di Lumen e
Prism presenti nel lockfile del sito web.

## Scrivere una pagina utile {#write-a-useful-page}

Indica per prima cosa il risultato atteso e i prerequisiti. Usa nomi di file
completi per gli esempi eseguibili ed etichetta gli estratti come estratti.
Spiega i valori predefiniti di configurazione, gli errori, il comportamento del
ciclo di vita e il passo operativo successivo laddove riguardino il lettore.

- Usa il sentence case, linguaggi di codice espliciti e collegamenti relativi.
- Mantieni i riferimenti a terze parti pertinenti alle dipendenze o integrazioni effettive.
- Usa nomi di esempio neutri e domini di esempio riservati.
- Collega a percorsi sorgente pubblici risolvibili da un checkout pulito.
- Contrassegna le proposte come **Design RFC** e distinguile dalle API già rilasciate.
- Aggiungi una pagina a `src/data/sidebars.json` in modo che i lettori possano trovarla.

## Modificare il codice {#change-the-code}

Segui le convenzioni esistenti del pacchetto e le istruzioni del repository.
Durante il refactoring, rimuovi le implementazioni obsolete, gli alias e i
relativi chiamanti nella stessa modifica. Aggiorna insieme gli export pubblici,
i test e la documentazione, e documenta la migrazione quando cambia il contratto
pubblico. Per una correzione di bug, aggiungi un test di regressione che
eserciti il comportamento fallito.

Mantieni espliciti gli import di soli tipi e usa le estensioni `.js` per gli
import ESM relativi. Utilizza la configurazione di lint e formattazione del
repository.

## Inviare una modifica {#submit-a-change}

Apri una pull request mirata nel repository che hai modificato. Descrivi il
problema, il comportamento risultante e i controlli che hai effettivamente
eseguito. Collega una PR di documentazione correlata quando il codice e il
manuale devono cambiare insieme.

Usa un titolo di conventional commit descrittivo, come
`fix(titan-cache): invalidate tagged entries` o
`docs(netron): explain HTTP startup`.

## Processo di rilascio {#release-process}

Il repository utilizza Xec come motore di scripting. Esegui le ricette tracciate nel repository tramite
la CLI fissata e installata da `pnpm install --frozen-lockfile`; `pnpm release` è lo
stesso punto di ingresso di `pnpm exec xec release`. Non è necessaria alcuna configurazione temporanea di pubblicazione o della shell personale.

Le implementazioni si trovano in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` e `update`. Registrano le proprie opzioni, gli argomenti
e i sottocomandi di aggiornamento direttamente con Xec; non esistono un secondo parser di argomenti né uno script di rilascio alternativo. Usa `pnpm exec xec release --help`,
`pnpm exec xec update --help`, oppure `--help` su un sottocomando specifico. Opzioni sconosciute,
argomenti aggiuntivi e operazioni di rilascio in conflitto falliscono prima che l'azione venga avviata.

Partendo da un branch `main` pulito, scegli una `VERSION` stabile non ancora utilizzata e registra le modifiche
sotto `## [Unreleased]` in `CHANGELOG.md`. Ispeziona l'inventario dei pacchetti e il piano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

La simulazione (`dry run`) verifica la disponibilità del tag remoto e dei pacchetti senza riservare la
versione. Per un rilascio completo, il responsabile designato della pubblicazione esegue il comando
successivo sull'host operatore. **Questo effettua il push del codice sorgente e di un tag, pubblica
i pacchetti e crea la release GitHub.** I servizi in esecuzione non vengono toccati.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` richiede la preparazione Linux su GitHub e attende i job CI
richiesti sul codice sorgente per quel commit esatto. Xec verifica il batch sigillato e il
tag prima che il responsabile della pubblicazione locale possa eseguire il caricamento. La ricevuta finale `complete: true`
segue i controlli su archivio, versione, revisione Git e note di rilascio.
`--published` confronta i metadati del registro pubblico con il tag GitHub e
l'inventario indipendentemente dagli archivi locali.

### Preparazione locale {#prepare-a-release-locally}

Per una preparazione locale separata con pubblicazione successiva, parti dal commit esatto
del codice sorgente.

```sh
pnpm exec xec release <version> --prepare
```

Questo comando esegue il commit delle versioni pubbliche sincronizzate, compila e controlla gli archivi dei pacchetti
in un'esportazione isolata del codice sorgente e crea un tag locale annotato dopo
l'accettazione da parte dei consumer. La pubblicazione utilizza quegli archivi accettati. Il confronto indipendente delle build,
la CI e la transizione/rollback nativi appartengono alla qualificazione del runtime descritta separatamente
di seguito; la pubblicazione su npm non richiede tale qualificazione né
attiva un'installazione.

Il producer compila e congela il proprio runtime una sola volta. Xec impacchetta ciascun pacchetto pubblico
una volta sola, aggiunge la provenienza esatta del codice sorgente, lo valida e conserva il batch
immutabile risultante prima dell'accettazione da parte dei consumer. I controlli dei consumer leggono gli stessi
byte dell'archivio; non impacchettano mai una sostituzione. Questo contratto richiede la versione pubblicata di
Xec Ops. Per Omnitron 0.4.43, il workspace e la CLI fissano pacchetti Xec compatibili
in `^0.13.10`. Mantieni il lockfile tracciato nel repository.

Se l'accettazione fallisce, ripeti `--prepare` dallo stesso commit pulito e dagli stessi input.
Xec verifica `producer.json` e ogni archivio, quindi esegue l'accettazione in un nuovo
snapshot contenente solo i sorgenti. Installa gli strumenti di verifica ma non ricompila il
producer. Il file `release.json` finale viene scritto solo dopo che accettazione e pulizia
sono andate a buon fine. Un input modificato o un archivio danneggiato comporta un rifiuto esplicito, non un cache
miss che avvia silenziosamente un'altra build.

La qualificazione del runtime verifica la prima build accettata ed esegue un'ulteriore
build da un checkout pulito e un'installazione congelata. Preparazione e qualificazione
del runtime utilizzano quindi due build pulite indipendenti in totale. Entrambe utilizzano lo
stesso commit, versione di Node,
piattaforma, architettura, pnpm fissato e policy di build, con le letture dalla cache di build
disabilitate. L'ambiente viene sostituito esplicitamente anziché sovrapposto: vengono selezionate le impostazioni necessarie
di sistema/strumenti/cache e gli input pubblici di Vite; l'autorità del daemon
e le credenziali ambientali di Turbo sono escluse. Le ricevute associano i digest di ambiente e
configurazione, il lockfile congelato e la chiusura del driver Xec installato
senza registrare i valori delle credenziali. `NODE_OPTIONS` può impostare limiti di risorse e diagnostica,
ma non può iniettare loader esterni nel producer. Entrambi i producer eseguono
le build delle dipendenze in sospeso secondo la policy pnpm tracciata nel repository senza ripristinare le cache degli effetti collaterali nativi. Il runtime sigillato, Console
e gli archivi normalizzati dei pacchetti devono corrispondere. Evidenze di preparazione mancanti, modificate o incompatibili
interrompono la qualificazione.
I job CI e nativi eseguono comunque le proprie build specifiche per il target. Il gate standalone
`pnpm check:reproducibility` esegue due build pulite quando non viene fornita alcuna preparazione.

All'interno di ciascuna build del workspace, `pnpm build` richiede `build` e `build:titan` in
un unico grafo Turbo, in modo che i prerequisiti condivisi vengano eseguiti una sola volta mantenendo al contempo rispettato il loro ordinamento dichiarato. Il job di test completo del workspace completa quella build prima di eseguire
`pnpm test:ci --only` con `TURBO_FORCE=true`: ogni test normale dei pacchetti viene eseguito
senza ripristinare risultati dalla cache e i suoi prerequisiti di build sono già presenti.
Il comando ordinario per gli sviluppatori `pnpm test:ci` continua a compilare i prerequisiti. Queste
modifiche eliminano il lavoro duplicato; il tempo totale di rilascio dipende dalle esecuzioni
locali e remote completate.

Il job CI di riproducibilità installa questo stesso workspace congelato prima di eseguire
`pnpm check:reproducibility`, che invoca il motore Xec fissato. Un runner pulito
non dipende da un'installazione globale di Xec né dall'output di build di un altro job.

Esegui la qualificazione del runtime per la transizione di un'installazione gestita:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` effettua il push del solo branch sorgente esatto per la CI; omettilo quando la pubblicazione Git
viene gestita separatamente. Il confronto indipendente delle build, la CI e la transizione/rollback nativi
vengono eseguiti contemporaneamente. `.xec/release-policy.mjs` seleziona l'esecutore CI
e le versioni esatte di Node. Questo repository usa GitHub Actions; il deployment
dell'applicazione non richiede GitHub.

La qualificazione associa ogni risultato al commit candidato, al backend precedente,
alla policy e alla versione di Node della build. Richiede tutti i job CI configurati e la transizione
e il rollback nativi su ogni Node configurato. Questi controlli ammettono gli aggiornamenti del runtime; l'accettazione
npm da sola non li soddisfa. Una risposta persa di avvio del workflow viene
riconciliata tramite l'intento salvato; ripetere il comando non avvia un duplicato.
Un'esecuzione nativa fallita rimane fallita. Ispezionala prima di ritentare esplicitamente l'esecuzione
su GitHub; Xec osserva il nuovo tentativo quando la qualificazione viene ripresa.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Le evidenze della preparazione vengono conservate in
`.release-artifacts/qualification/<commit>/preparation/`: il file `BUILD.json` del runtime
registra la produzione, mentre `PREPARATION.json`, `sdk/` e `sdk-inventory.json`
vengono finalizzati solo dopo che Xec ha sigillato il batch accettato. `BUILD.json` da solo
non costituisce accettazione da parte dei consumer né autorità di pubblicazione. La directory di qualificazione conserva
`qualification.json` con le evidenze di ogni fase, più il file `QUALIFICATION.json`, il runtime e gli archivi SDK della build
indipendente accettata. Alla ripresa, le fasi completate
vengono riverificate e riutilizzate. Una directory di build parziale non è una ricevuta
completata. Ripetere `--qualify` riprende questa qualificazione del runtime; non
pubblica i pacchetti.

`pnpm exec xec release <version> --status` controlla gli archivi npm accettati e
le ricevute di pubblicazione senza build, avvii di workflow o modifiche alle ricevute.
Segnala la prontezza per la pubblicazione, non la prontezza per l'attivazione del runtime.

La CI nativa conserva gli effettivi runtime Linux testati. Xec li scarica, verifica
la loro sorgente, l'esecuzione, il tentativo, il checksum dell'archivio e il digest del runtime, e li estrae
con il validatore di archivi di Omnitron. Per utilizzare un volume di build esterno, posiziona il
checkout di rilascio, la directory temporanea e le cache del package manager su quel volume.
Su Unix, Xec richiede che `.release-artifacts` e la relativa directory di versione siano directory
reali di proprietà dell'operatore di rilascio con permessi `0700`. Completa da quel
checkout con `origin` che punta al repository del progetto.

La preparazione dei pacchetti mette alla prova insieme la CLI e Netron React, l'intero
SDK pubblico e Lumen singolarmente. I controlli SSR, MCP e browser di Lumen utilizzano il
pacchetto installato e le relative dipendenze opzionali. Ispeziona `release.json`, i
digest SHA-512 e `NOTES.md` in `.release-artifacts/<version>/<commit>/`.

Pubblica il batch sigillato:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

La pubblicazione verifica l'inventario degli archivi accettati, le ricevute canoniche del producer e
dell'accettazione, il commit sorgente, la ricetta, la policy e il lockfile delle dipendenze. Un'accettazione
mancante, una pulizia incompleta o evidenze modificate impediscono la pubblicazione. Non
ripete le build, i controlli sui consumer né l'hashing dell'albero di runtime; il processo di pubblicazione
può utilizzare una versione di Node o un ambiente diverso da quello del producer registrato.

Solo il responsabile della pubblicazione gestito può caricare gli archivi sigillati. Il workflow
GitHub scarica le dipendenze in modo anonimo e non può pubblicare. L'operatore
locale necessita del push CI sorgente riuscito per la revisione esatta su
`main`, anche per un batch preparato separatamente.

### Accesso al registro e ripristino {#browser-approval-for-a-package-batch}

Conserva il commit della versione originale, il tag annotato e la directory
`.release-artifacts/`. Usa `pnpm exec xec release "$VERSION" --status` per
stabilire quali passaggi restano da eseguire.

| Osservazione | Passaggio successivo |
| --- | --- |
| `waiting-for-preparation` | Ripeti il comando originale `--ship --managed-registry` sullo stesso commit per individuare la richiesta GitHub registrata. |
| `awaiting-acceptance` | Ripeti `--prepare` per una preparazione locale. Xec riutilizza gli archivi sigillati. |
| `prepared` | Usa `--finish --managed-registry`. Xec verifica l'intero batch prima di eseguire il push del tag. |
| `partial-publication` | Controlla le ricevute di caricamento originali. Dopo aver risolto ogni incertezza, usa `--resume --managed-registry` con il tag remoto esatto. |
| `registry-receipts-complete` | Verifica con `--published`. Ripristina separatamente la release GitHub se risulta mancante. |

Un caricamento incerto potrebbe essere già andato a buon fine. Conferma la
versione archiviata con l'operatore del registro prima di continuare. Mantieni
intatto il journal. Un secondo caricamento non è sicuro come test.

Per ripristinare una release GitHub mancante, imposta `CHECKOUT` sulla root di
un checkout pulito del tag originale completo dei relativi archivi, note e
ricevute originali. Il driver corrente verifica il tag e gli archivi scaricati
e può creare la release GitHub. Non può caricare pacchetti né modificare una
release esistente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Correggere una bozza non inviata {#correct-an-unsubmitted-draft}

Se la qualificazione rileva un difetto dopo la preparazione locale, conserva il
commit preparato in un checkout pulito dello stesso repository con i suoi archivi
originali. Esegui il commit della correzione su `main`, poi avvia
`pnpm exec xec release <version> --supersede <old-checkout>` da `main`.
Xec verifica i vecchi artefatti sigillati, rifiuta qualsiasi journal di
pubblicazione o tag remoto e conserva l'oggetto annotato sotto
`refs/release-attempts/` prima di rimuovere il vecchio tag locale con
compare-and-swap. Non modifica mai una versione npm né un riferimento remoto.
Quindi ripeti la preparazione sul nuovo commit. Una release già inviata deve
riprendere esattamente gli stessi byte oppure utilizzare una nuova versione.

### Aggiornamenti gestiti del controller {#managed-controller-updates}

Xec coordina l'aggiornamento tramite la API del ciclo di vita esistente di
Omnitron. Il demone gestisce i controlli dei ruoli, i pin immutabili del
runtime, i lock delle operazioni, l'avanzamento e il rollback. Xec non arresta
i servizi tramite SSH né implementa un altro proprietario dei processi.

Dal checkout qualificato, prepara i nodi remoti registrati selezionati per una
versione di release pubblicata:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La recipe importa i runtime nativi conservati, prepara in staging le varianti
corrispondenti e restituisce il piano durevole di Omnitron. Non li attiva.
Esamina quel piano e il suo impatto prima di applicarlo (fornendo
`--release <version>` in corrispondenza del piano esaminato, oltre a
`--managed-registry` quando si effettua il pull da un registro gestito):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Per qualificare una versione pubblicata o recuperare il runtime di un commit
prima della pianificazione, usa `pnpm exec xec update qualify <version>` oppure
`pnpm exec xec update fetch <commit>`.

Un'operazione bloccata o incerta conserva la propria ricevuta e restituisce un
codice di uscita diverso da zero con la motivazione del controller.
L'incompatibilità delle migrazioni richiede una transizione separata del
database; la recipe non aggira tale rifiuto.

Usa `--request-id <uuid>` per riutilizzare una richiesta di pianificazione
nota. Dopo una risposta di attivazione andata persa, ispeziona o riconcilia
quell'ID; non ripetere mai l'attivazione alla cieca. Un runtime già qualificato
da un altro builder può essere fornito con `--runtime <directory>`.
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

La preparazione restituisce un riepilogo della supervisione, di Console e delle
selezioni esatte degli stack locali. L'applicazione del digest può riavviare tali
applicazioni; esamina prima l'ambito e i limiti di ripristino. Dopo
un'interruzione, ispeziona lo stato. Se il candidato sta già servendo lo stato
esaminato, usa `local-sync --review <sha256> --reconcile`; questo rileva
l'accettazione completa senza riavviare nulla. Richiedi il ripristino con
`local-sync --review <sha256> --rollback` quando necessario. Un'osservazione di
accettazione scaduta rimane non confermata e non autorizza di per sé un altro
riavvio. Imposta `OMNITRON_DEV_CACHE` o usa `--cache-dir` per conservare le
build verificate tra un batch e l'altro. Stato, riconciliazione e ripristino
riutilizzano le evidenze conservate e non avviano una build. I comandi locali
di supporto includono `local-stage` (prepara in staging gli artefatti candidati
senza applicarli), `local-cleanup` (`--status` per ispezionare gli artefatti
locali conservati) e `local-sync --reserve-console` / `--discard-console` per
gestire le prenotazioni del container Console.

Per una transizione limitata al solo backend, i comandi separati seguenti
preservano l'execution owner. Xec esegue il Node e la CLI propri del candidato
sigillato in modo che i controlli di ammissione comprendano i relativi
requisiti; `--cli` non può sostituire una CLI più vecchia per queste operazioni
locali di verifica e applicazione:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Questi comandi mantengono l'execution owner. Un'eventuale transizione richiesta
per owner, guardian o schema viene segnalata da Omnitron e deve seguire il
proprio piano esaminato; non viene mai accorpata silenziosamente in un
aggiornamento del backend. Anche l'aggiornamento del container Console è
un'operazione di servizio separata quando richiesto dalla sua configurazione di
deployment.

La simulazione in CI esegue la release attraverso la vera CLI di Xec contro un
registro di loopback. Copre pubblicazione parziale, visibilità ritardata, digest
in conflitto e riferimenti Git esatti. I test di qualificazione coprono job
falliti e saltati, risposte di dispatch perse, build riprese ed evidenze
incomplete. I test di aggiornamento verificano che la pianificazione non possa
attivare un backend e che un'attivazione incerta non venga ripetuta.

## Segnalare un problema {#report-a-problem}

Includi le versioni dei pacchetti, la versione di Node.js, il sistema
operativo, il comportamento atteso, il comportamento osservato e una
riproduzione minima in una
[issue nel repository sorgente](https://github.com/omnitron-dev/omni/issues/new).
Segnala i problemi della documentazione nel
[repository del sito web](https://github.com/omnitron-dev/website/issues/new).
Per segnalazioni di sicurezza, segui la [politica di sicurezza](./security.md).

I contributi utilizzano la licenza MIT del progetto.
