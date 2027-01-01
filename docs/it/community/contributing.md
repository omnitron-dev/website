---
sidebar_position: 1
id: "it/community/contributing"
slug: "/it/docs/community/contributing"
title: "Contribuire"
description: "Configura il repository dei sorgenti o della documentazione e verifica una modifica mirata."
locale: "it"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Contribuire {#contributing}

Omnitron mantiene due repository pubblici:

| Repository | Contenuti |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, pacchetti, supervisor, CLI e console web |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Questo sito di documentazione |

Ogni repository dispone del proprio manifest dei pacchetti e del proprio lockfile.
Puoi scegliere i rispettivi percorsi in modo indipendente. I controlli sui sorgenti
della documentazione accettano come argomento esplicito il percorso di un checkout di
Omni ottenuto separatamente; il sito web non lo rileva automaticamente da una
directory superiore. Sostituisci i percorsi assoluti di esempio riportati di seguito con i tuoi.

## Lavorare sul runtime {#work-on-the-runtime}

Utilizza i [requisiti del runtime](../getting-started/installation.md#prerequisites) per i pacchetti da compilare e la versione di pnpm dichiarata nel `package.json` del workspace.
Docker è necessario per i test che utilizzano servizi esterni. [Verifica l'accesso ai pacchetti](../getting-started/package-registry.md#access) prima di procedere con l'installazione. Il progetto instrada i pacchetti della piattaforma e le dipendenze di terze parti tramite il registry di Omnitron. Le installazioni ordinarie non richiedono alcun account.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Esegui i controlli dei singoli pacchetti interessati prima dei controlli estesi sull'intero workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Il comando `pnpm -F @omnitron-dev/omnitron typecheck` di Omnitron verifica
l'implementazione Node.js e tutti i test lato server. `typecheck:tests` esegue
esclusivamente quest'ultimo controllo. Le fixture del server mantengono le
impostazioni rigorose del backend, con la risoluzione dei moduli utilizzata da Vitest.
`pnpm -F @omnitron/console typecheck` verifica l'implementazione browser e tutti
i test della Console rispetto agli stessi contratti di Prism e del browser. Questi
comandi vengono eseguiti nel job di typecheck della CI del workspace.
Un test eseguito con successo deve soddisfare anche i propri tipi pubblici correnti;
non nascondere campi obsoleti delle fixture o prove mancanti dietro a dei cast.

Passa i percorsi dei test direttamente agli script pnpm, ad esempio:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Il comando `pnpm test` nella root esegue la suite del workspace. `pnpm test:ci` avvia
un progetto Compose dedicato, esegue tale suite e rimuove le risorse di test sia in
caso di successo che di errore. La CI esegue la suite completa oltre a gate mirati di
rilascio e sicurezza; il superamento di un gate mirato non sostituisce l'esecuzione
completa. Per test locali ripetuti, usa invece `pnpm test:up` e `pnpm test:down`.
Anche le suite basate su Redis utilizzano una reale infrastruttura di test in CI.
`USE_MOCK_REDIS=true` è una modalità esplicita riservata ai soli unit test;
l'indisponibilità di Redis non la attiva silenziosamente. Consulta
[Testing](../testing/index.md) per le distinzioni tra test unitari,
di integrazione e cross-runtime.

## Aggiornare le dipendenze insieme {#update-dependencies-together}

Aggiorna i manifest e il lockfile in un checkout isolato, quindi compila ed esegui
i test prima di modificare un deployment in esecuzione. Usa la versione del package
manager fissata in `package.json`; una versione precedente di pnpm non è in grado
di leggere tutti i lockfile prodotti da pnpm 12. Il workspace mantiene le regole di
risoluzione, le patch e i permessi espliciti per gli script di lifecycle in `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Esamina le migrazioni di major version e gli intervalli delle peer dependency. Un
override di sicurezza transitivo attraverso una major version richiede verifiche di
compatibilità per l'effettiva API che lo consuma; modificare la sola risoluzione non
garantisce la compatibilità. Mantieni attivi i controlli sulla supply chain del package
manager e rivedi le eccezioni specifiche per versione. Esegui i controlli per i percorsi
interessati di runtime, browser e CLI.

Il workspace adotta il layout hoisted di pnpm dichiarato in `pnpm-workspace.yaml`
(fissando pnpm `12.31.0` in `package.json`, con `workspaces` e `overrides` nella root
per la compatibilità opzionale con Bun).
Abilita gli archivi standard `bundledDependencies` per la toolchain di estrazione della KB:
`ts-morph` e il relativo albero delle dipendenze vengono impacchettati dal lockfile
testato. Ciò mantiene l'implementazione corretta di glob nel pacchetto pubblicato.
I consumer scelgono il proprio layout di installazione e non necessitano degli override
del workspace di Omnitron. Reinstalla con `pnpm install --frozen-lockfile` quando
modifichi il layout del workspace; una configurazione locale del package manager non
deve sovrascrivere il layout tracciato nel repository.

Il workspace installa il compilatore nativo TypeScript 7 come `@typescript/native`
e l'attuale Compiler API compatibile come `typescript` tramite l'alias npm
`@typescript/typescript6`. `tsc` utilizza il compilatore nativo; ESLint e gli strumenti
basati sulle API utilizzano il pacchetto di compatibilità. Entrambi sono strumenti di
sviluppo, non requisiti di runtime per le applicazioni.

`pnpm check:packages` impacchetta ogni workspace pubblico e verifica che tutti gli
export dichiarati, i tipi, le source map autonome e gli entry point dei comandi
esistano nell'archivio (`pnpm exec xec check-packages --archives <inventory.json>`
convalida un inventario di rilascio già impacchettato senza reimpacchettarlo). La CI
lo esegue dopo la build. Aggiungi `--install-consumer /absolute/new/directory` per
testare gli archivi in tre installazioni indipendenti. Il runtime CLI e Lumen
utilizzano ciascuno un normale `npm install`. L'SDK completo viene installato da un
lockfile nuovo tramite `npm ci`. Ciascuna installazione verifica gli archivi ed esegue
l'audit delle proprie dipendenze di produzione. La preparazione del rilascio richiede
tale audit e i controlli pubblici del runtime, inclusi l'estrazione TypeScript e una
scrittura/lettura del journal SQLite. Un audit non disponibile o una vulnerabilità
segnalata fa fallire la preparazione; un audit pulito sul workspace non può sostituire
questo controllo sul consumer.

Quando una libreria incorpora una dipendenza di sviluppo, elenca il suo nome esatto in
`package.json#tsup.noExternal` e utilizza tale elenco nella build tsup. Il controllo sui
sorgenti accetta quell'input di build; il controllo sull'archivio rifiuta un import
JavaScript o una dichiarazione di tipo che richiederebbe comunque il pacchetto sulla
macchina di un consumer.

Netron React fornisce dichiarazioni sia ESM che CommonJS. Il pacchetto di testing
utilizza il supporto nativo `require(esm)` di Node.js 22.12+ per le proprie condizioni
di ingresso CommonJS. Convalida le applicazioni consumer rispetto agli stessi artefatti
di pacchetto e assicurati che Titan si risolva in un'unica istanza per applicazione.
Conserva il lockfile precedente, gli artefatti e lo snapshot dello stato per il rollback.
Un esperimento immutabile che fissa un runtime precedente richiede una registrazione
separata per un ambiente aggiornato; sostituire gli hash registrati altera l'esperimento
anziché riprodurlo.

Il workspace di Omnitron fissa Xec nel proprio manifest root. I manifest dei pacchetti e
il lockfile committato identificano ciascuna dipendenza e la relativa integrità. La
configurazione del workspace dichiara override e patch. Verifica il tag di rilascio
quando riproduci build precedenti, inclusi eventuali archivi registrati sotto `vendor/`.
Esegui i controlli delle dipendenze e dei pacchetti consumer quando aggiorni questi input;
non aggiungere un secondo trasporto SSH a Omnitron.

A partire da Omnitron 0.4.13, il ripristino dei backup richiede il contratto di
execution-ownership di Xec Core 0.13.2. La preparazione del rilascio verifica sia la
dipendenza dichiarata dell'applicazione sia il pacchetto installato prima di modificare
le versioni o avviare una build. Le build locali isolate ripetono questo controllo dopo
l'installazione con lockfile congelato. Quando aggiorni tale contratto, pubblica il
pacchetto Xec richiesto e aggiorna il lockfile prima della preparazione; un contratto
mancante fallisce esplicitamente. Gli archivi sigillati esistenti possono comunque
essere ispezionati o pubblicati senza ricompilarli. Il driver del repository rimane la
CLI pubblicata e fissata; un binario Xec compilato localmente non sostituisce un
contratto di runtime pubblicato obbligatorio.

Un consumer che sviluppa direttamente sui sorgenti di Omnitron può usare dipendenze
relative `link:` verso un singolo checkout. Mantieni coerenti i suoi manifest e gli
override del workspace. Il release builder riproduce quel layout con cloni Git puliti
e verifica che ogni collegamento al framework si risolva nel clone selezionato. I lockfile
di pnpm 12 contengono documenti YAML separati per gli strumenti di sviluppo e i pacchetti
applicativi; gli strumenti di rilascio leggono il grafo degli importer applicativi
attraverso tali documenti.

## Lavorare sulla documentazione {#work-on-the-documentation}

Clona il sito web in una directory a tua scelta. Non è necessario un checkout di Omni
per installare, visualizzare in anteprima o compilare il sito con la versione rilasciata
del suo renderer:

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

La build di produzione rifiuta collegamenti a pagine e ancore non validi. Testa la ricerca
su una build di produzione con `pnpm serve`; l'indice di ricerca locale viene generato
durante la build.

I controlli dell'inventario dei sorgenti richiedono inoltre la revisione dei sorgenti di
Omni registrata in `src/data/api-index.json`. Per una modifica esclusivamente testuale,
i comandi seguenti creano un checkout separato dei sorgenti a quella revisione. Eseguili
dalla root del sito web e scegli una destinazione inutilizzata per `OMNI_SOURCE_DIR`;
non è necessario che condivida la directory superiore con il sito web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Questi controlli dell'inventario non richiedono l'installazione o la compilazione del
runtime di Omni. Per un checkout dei sorgenti esistente, imposta `OMNI_SOURCE_DIR` sul
relativo percorso assoluto e verifica il commit con `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`
prima di eseguire `pnpm check:source "$OMNI_SOURCE_DIR"` dalla root del sito web.

Questi controlli confrontano inventari, comandi CLI, sottopercorsi dei pacchetti, valori
predefiniti, nomi dei servizi e copertura del catalogo con i sorgenti. Verificano inoltre
l'indice delle API generato rispetto al commit esatto di quel checkout. Non verificano che
ogni esempio della documentazione sia eseguibile; esegui manualmente gli esempi che modifichi.

Quando documenti API pubbliche più recenti, imposta `OMNI_SOURCE_DIR` sul checkout pulito
e committato della piattaforma che contiene tali modifiche. Dalla root del sito web,
esegui `pnpm docs:api "$OMNI_SOURCE_DIR"` e rivedi l'indice generato insieme alle
modifiche della guida. Esegui il push di quel commit esatto di Omni prima di eseguire il
push del sito web: la CI effettua il checkout di quel commit prima di verificare la
documentazione e i collegamenti alle dichiarazioni puntano a esso. Una revisione dei
sorgenti non pubblicata fallisce al checkout con `upload-pack: not our ref`; esegui il
push dei sorgenti revisionati e riesegui il controllo senza modificare il riferimento
fissato. Il renderer del sito e gli esempi interattivi continuano a utilizzare le versioni
rilasciate di Lumen e Prism presenti nel lockfile del sito web.

## Scrivere una pagina utile {#write-a-useful-page}

Indica subito il risultato atteso e i prerequisiti. Usa nomi di file completi per gli
esempi eseguibili ed etichetta gli estratti come tali. Spiega i valori predefiniti della
configurazione, gli errori, il comportamento del lifecycle e il passo operativo
successivo laddove riguardino il lettore.

- Usa lo stile sentence case, linguaggi di codice espliciti e collegamenti relativi.
- Mantieni i riferimenti a terze parti pertinenti alle dipendenze o integrazioni effettive.
- Usa nomi di esempio neutri e domini di esempio riservati.
- Collega percorsi pubblici nei sorgenti che un checkout pulito possa risolvere.
- Contrassegna le proposte con **Design RFC** e distinguile dalle API già rilasciate.
- Aggiungi la pagina in `src/data/sidebars.json` in modo che i lettori possano trovarla.

## Modificare il codice {#change-the-code}

Segui le convenzioni esistenti del pacchetto e le istruzioni del repository. Durante il
refactoring, rimuovi nella stessa modifica le implementazioni superate, gli alias e i
relativi chiamanti. Aggiorna insieme gli export pubblici, i test e la documentazione, e
documenta la migrazione quando il contratto pubblico cambia. Per la correzione di un
bug, aggiungi un test di regressione che eserciti il comportamento difettoso.

Mantieni espliciti gli import di soli tipi e usa l'estensione `.js` per gli import ESM
relativi. Usa la configurazione di lint e formattazione del repository.

## Inviare una modifica {#submit-a-change}

Apri una pull request mirata nel repository che hai modificato. Descrivi il problema, il
comportamento risultante e i controlli che hai effettivamente eseguito. Collega una PR di
documentazione correlata quando il codice e il manuale devono cambiare insieme.

Usa un titolo conventional commit descrittivo, come
`fix(titan-cache): invalidate tagged entries` o
`docs(netron): explain HTTP startup`.

## Processo di rilascio {#release-process}

Il repository utilizza Xec come motore di scripting. Esegui le recipe incluse nel repository tramite
la CLI fissata installata da `pnpm install --frozen-lockfile`; `pnpm release` corrisponde allo
stesso entry point di `pnpm exec xec release`. Non è richiesta alcuna configurazione temporanea del publisher o della
shell personale.

Le implementazioni si trovano in `.xec/commands/`: `release`, `release-build`,
`check-packages`, `reproduce` e `update`. Registrano le proprie opzioni, i propri argomenti
e i sottocomandi di aggiornamento direttamente con Xec; non esiste un secondo parser degli argomenti né uno
script di rilascio alternativo. Usa `pnpm exec xec release --help`,
`pnpm exec xec update --help` oppure `--help` di un sottocomando specifico. Opzioni sconosciute,
argomenti extra e operazioni di rilascio in conflitto falliscono prima di avviare l'azione.

Da un branch `main` pulito, scegli una `VERSION` stabile non ancora utilizzata e annota le modifiche
sotto `## [Unreleased]` in `CHANGELOG.md`. Ispeziona l'inventario dei pacchetti e il piano.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Il dry run verifica la disponibilità del tag remoto e dei pacchetti senza riservare la
versione. Per un rilascio completo, il publisher designato esegue il comando
successivo sull'host operatore. **Questo esegue il push del sorgente e di un tag, pubblica
i pacchetti e crea la release su GitHub.** Non interviene sui servizi in esecuzione.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` richiede la preparazione Linux su GitHub e attende i job CI
sul sorgente richiesti per il commit esatto. Xec verifica il batch sigillato e il
tag prima che il publisher locale possa effettuare il caricamento. La ricevuta finale
`complete: true` segue i controlli su archivi, versione, revisione Git e note di rilascio.
`--published` confronta i metadati del registro pubblico con il tag GitHub e
l'inventario indipendentemente dagli archivi locali.

### Preparazione locale {#prepare-a-release-locally}

Per una preparazione locale separata e una pubblicazione successiva, parti dal
commit sorgente esatto.

```sh
pnpm exec xec release <version> --prepare
```

Questo comando esegue il commit delle versioni pubbliche sincronizzate, compila e verifica gli archivi
dei pacchetti in un'esportazione isolata dei sorgenti e crea un tag locale annotato dopo
l'accettazione da parte del consumer. La pubblicazione utilizza tali archivi accettati. Il confronto
tra build indipendenti, la CI e la transizione/rollback nativi appartengono alla qualificazione
del runtime separata descritta di seguito; la pubblicazione su npm non richiede tale qualificazione né
attiva un'installazione.

Il producer compila e congela il proprio runtime una sola volta. Xec impacchetta ciascun pacchetto pubblico
una volta sola, ne aggiunge la provenienza esatta dai sorgenti, lo convalida (incluse le source map
autonome all'interno degli archivi impacchettati) e conserva il batch immutabile
risultante prima dell'accettazione da parte del consumer. I controlli del consumer leggono gli stessi
byte di quegli archivi; non impacchettano mai un sostituto. Questo contratto richiede pacchetti
Xec Ops pubblicati. Per Omnitron 0.4.45, il workspace e la CLI fissano pacchetti Xec
compatibili nella versione `^0.13.11`. Mantieni il lockfile tracciato nel repository.

Se l'accettazione fallisce, ripeti `--prepare` dallo stesso commit pulito e dagli stessi input.
Xec verifica `producer.json` e ogni archivio, quindi esegue l'accettazione in uno snapshot
pulito contenente i soli sorgenti. Installa gli strumenti di verifica ma non ricompila il
producer. Il file finale `release.json` viene scritto solo dopo il completamento con successo
dell'accettazione e della pulizia. Un input modificato o un archivio danneggiato comporta un rifiuto esplicito, non un cache
miss che avvia silenziosamente un'altra build.

La qualificazione del runtime verifica la prima build accettata ed esegue un'ulteriore
build da un checkout pulito e un'installazione congelata. Preparazione e qualificazione
del runtime utilizzano quindi in totale due build pulite indipendenti. Entrambe utilizzano lo
stesso commit, la stessa versione di Node,
piattaforma, architettura, versione fissata di pnpm e policy di build, con le letture dalla cache di build
disabilitate. L'ambiente viene sostituito esplicitamente anziché sovrapposto: vengono selezionate
le impostazioni richieste di sistema/strumenti/cache e gli input pubblici di Vite; l'autorità del daemon
e le credenziali ambientali di Turbo sono escluse. Le ricevute legano i digest dell'ambiente e della
configurazione, il lockfile congelato e la chiusura dei driver Xec installati
senza registrare i valori delle credenziali. `NODE_OPTIONS` può impostare limiti di risorse e diagnostica,
ma non può iniettare loader esterni nel producer. Entrambi i producer eseguono
le build delle dipendenze in sospeso secondo la policy pnpm tracciata nel repository senza ripristinare le cache degli effetti collaterali nativi. Il runtime sigillato, la Console
e gli archivi normalizzati dei pacchetti devono corrispondere. Evidenze di preparazione mancanti, modificate
o incompatibili interrompono la qualificazione.
I job CI e nativi continuano a eseguire le proprie build specifiche per il target. Il gate autonomo
`pnpm check:reproducibility` esegue due build pulite quando non viene fornita alcuna
preparazione.

All'interno di ogni build del workspace, `pnpm build` esegue `scripts/ci/workspace-build.mjs`,
richiedendo `build` e `build:titan` in un unico grafo Turbo e verificando i task
pianificati e gli hash degli input rispetto a `.turbo/runs/*.json`, così i prerequisiti condivisi vengono eseguiti
una sola volta mantenendo l'ordinamento dichiarato. `pnpm exec xec verify --ci --serial`
esegue la suite di verifica con `--concurrency=1` e `--workspace-concurrency=1`
quando si isolano builder con risorse limitate. Il job di test completo del workspace completa tale build prima di eseguire
`pnpm test:ci --only` con `TURBO_FORCE=true`: ogni normale test di pacchetto viene eseguito
senza ripristinare risultati dalla cache e i suoi prerequisiti di build sono già presenti.
Il normale comando per sviluppatori `pnpm test:ci` continua a compilare i prerequisiti. Queste
modifiche eliminano il lavoro duplicato; il tempo trascorso per il rilascio dipende dalle esecuzioni
locali e remote completate.

Il job CI di riproducibilità installa questo stesso workspace congelato prima di eseguire
`pnpm check:reproducibility`, che invoca il motore Xec fissato. Un runner pulito
non dipende da un'installazione globale di Xec né dall'output di build di un altro job.

Esegui la qualificazione del runtime per la transizione di un'installazione gestita:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` esegue il push solo del branch sorgente esatto per la CI; omettilo quando la
pubblicazione Git viene gestita separatamente. Il confronto tra build indipendenti, la CI e la
transizione/rollback nativi vengono eseguiti in parallelo. `.xec/release-policy.mjs` seleziona l'esecutore
CI e le versioni esatte di Node. Questo repository usa GitHub Actions; il deployment
dell'applicazione non richiede GitHub.

La qualificazione associa ogni risultato al commit candidato, al backend precedente,
alla policy e alla versione di Node della build. Richiede tutti i job CI configurati e la transizione
e il rollback nativi su ogni versione di Node configurata. Questi controlli abilitano gli aggiornamenti del runtime; la sola
accettazione npm non li soddisfa. Una risposta persa di avvio del workflow viene
riconciliata tramite l'intento salvato; ripetere il comando non avvia un duplicato.
Un'esecuzione nativa fallita rimane fallita. Ispezionala prima di riprovare esplicitamente
l'esecuzione su GitHub; Xec osserva il nuovo tentativo quando la qualificazione viene ripresa.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Le evidenze della preparazione sono conservate in
`.release-artifacts/qualification/<commit>/preparation/`: il file `BUILD.json` del runtime
registra la produzione, mentre `PREPARATION.json`, `sdk/` e `sdk-inventory.json`
vengono finalizzati solo dopo che Xec ha sigillato il batch accettato. Il solo `BUILD.json`
non costituisce accettazione del consumer né autorizzazione alla pubblicazione. La directory di qualificazione conserva
`qualification.json` con le evidenze di ciascuna fase, oltre al `QUALIFICATION.json`, al runtime e agli archivi
SDK della build indipendente accettata. Alla ripresa, le fasi completate
vengono riverificate e riutilizzate. Una directory di build parziale non è una ricevuta
completata. Ripetere `--qualify` riprende questa qualificazione del runtime; non
pubblica i pacchetti.

`pnpm exec xec release <version> --status` verifica gli archivi npm accettati e le
ricevute di pubblicazione senza eseguire build, avvii di workflow o modifiche alle ricevute.
Segnala l'idoneità alla pubblicazione, non l'idoneità all'attivazione del runtime.

La CI nativa conserva gli effettivi runtime Linux testati. Xec li scarica, ne verifica
sorgente, esecuzione, tentativo, checksum dell'archivio e digest del runtime, e li estrae
con il validatore di archivi di Omnitron. Per utilizzare un volume di build esterno, posiziona su quel volume
il checkout di rilascio, la directory temporanea e le cache del gestore di pacchetti.
Su Unix, Xec richiede che `.release-artifacts` e la relativa directory di versione siano directory
reali di proprietà dell'operatore del rilascio con permessi `0700`. Concludi da quel
checkout con `origin` che punta al repository del progetto.

La preparazione dei pacchetti testa insieme la CLI e Netron React, l'SDK pubblico
completo e Lumen da solo. I controlli SSR, MCP e browser di Lumen utilizzano il
pacchetto installato e le sue dipendenze opzionali. Ispeziona `release.json`, i
digest SHA-512 e `NOTES.md` in `.release-artifacts/<version>/<commit>/`.

Pubblica il batch sigillato:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

La pubblicazione verifica l'inventario degli archivi accettati, le ricevute canoniche del producer e
di accettazione, il commit sorgente, la recipe, la policy e il lockfile delle dipendenze. Un'accettazione
mancante, una pulizia incompleta o evidenze modificate impediscono la pubblicazione. Non
ripete le build, i controlli del consumer né l'hashing dell'albero del runtime; il processo di pubblicazione
può utilizzare una versione di Node o un ambiente diversi rispetto al producer registrato.

Solo il publisher gestito può caricare gli archivi sigillati. Il workflow
GitHub scarica le dipendenze in modo anonimo e non può pubblicare. L'operatore
locale necessita che il push della CI sui sorgenti sia andato a buon fine per la revisione esatta su
`main`, anche per un batch preparato separatamente.

### Accesso al registro e ripristino {#browser-approval-for-a-package-batch}

Mantieni il commit di versione originale, il tag annotato e la directory `.release-artifacts/`.
Usa `pnpm exec xec release "$VERSION" --status` per stabilire cosa
rimane da completare.

| Osservazione | Passaggio successivo |
| --- | --- |
| `waiting-for-preparation` | Ripeti il comando `--ship --managed-registry` originale sullo stesso commit per individuare la richiesta GitHub registrata. |
| `awaiting-acceptance` | Ripeti `--prepare` per una preparazione locale. Xec riutilizza gli archivi sigillati. |
| `prepared` | Usa `--finish --managed-registry`. Xec verifica l'intero batch prima di eseguire il push del tag. |
| `partial-publication` | Controlla le ricevute di caricamento originali. Dopo aver risolto ogni incertezza, usa `--resume --managed-registry` con il tag remoto esatto. |
| `registry-receipts-complete` | Verifica `--published`. Ripristina separatamente la release GitHub se risulta mancante. |

Un caricamento incerto potrebbe essere già andato a buon fine. Conferma la versione archiviata
con il gestore del registro prima di proseguire. Mantieni intatto il journal.
Un secondo caricamento non è sicuro come test.

Per ripristinare una release GitHub mancante, imposta `CHECKOUT` sulla root di un checkout
pulito del tag originale con i relativi archivi, note e ricevute originali.
Il driver corrente verifica il tag e gli archivi scaricati e può creare
la release GitHub. Non può caricare pacchetti né modificare una release esistente.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Correzione di una bozza non inviata {#correct-an-unsubmitted-draft}

Se la qualificazione rileva un difetto dopo la preparazione locale, conserva il commit
preparato in un checkout pulito dello stesso repository con i suoi archivi originali.
Esegui il commit della correzione su `main`, poi esegui
`pnpm exec xec release <version> --supersede <old-checkout>` da `main`.
Xec verifica i vecchi artefatti sigillati, rifiuta qualsiasi journal di pubblicazione o tag
remoto e conserva l'oggetto annotato sotto `refs/release-attempts/` prima di
rimuovere il vecchio tag locale con compare-and-swap. Non modifica mai una versione npm
né un riferimento remoto. Ripeti quindi la preparazione sul nuovo commit. Una release che
è già stata inviata deve riprendere con i suoi esatti byte oppure utilizzare una nuova versione.

### Aggiornamenti gestiti del controller {#managed-controller-updates}

Xec coordina l'aggiornamento tramite l'API di ciclo di vita esistente di Omnitron. Il daemon
gestisce i controlli dei ruoli, i pin immutabili del runtime, i lock operativi, l'avanzamento e il rollback.
Xec non arresta i servizi tramite SSH né implementa un altro owner di processo.

Dal checkout qualificato, prepara i nodi remoti registrati selezionati per una
versione di release pubblicata:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

La recipe importa i runtime nativi conservati, effettua lo staging delle varianti corrispondenti e
restituisce il piano durevole di Omnitron. Non li attiva. Esamina quel piano e
il relativo impatto prima di applicarlo (fornendo `--release <version>` per corrispondere al
piano esaminato, più `--managed-registry` quando si scarica da un registro gestito):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Per qualificare una versione pubblicata o recuperare un runtime di commit prima della pianificazione, usa
`pnpm exec xec update qualify <version>` oppure `pnpm exec xec update fetch <commit>`.

Un'operazione bloccata o incerta conserva la propria ricevuta e restituisce un exit status
diverso da zero con la motivazione del controller. Un'incompatibilità di migrazione richiede una transizione
separata del database; la recipe non aggira tale rifiuto.

Usa `--request-id <uuid>` per riutilizzare una richiesta di pianificazione nota. Dopo una risposta di
attivazione persa, ispeziona o riconcilia quell'ID; non ripetere mai ciecamente
l'attivazione. Un runtime già qualificato da un altro builder può essere fornito con
`--runtime <directory>`. `--cli <executable>` seleziona la CLI del controller della flotta.

Per un batch di sviluppo locale completato, usa il comando nativo local-sync (oppure
`local-auto` quando l'ambito dello stack locale è invariato):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

La preparazione restituisce una revisione della supervisione, di Console e delle selezioni
esatte dello stack locale. L'applicazione del digest può riavviare tali applicazioni; esamina prima l'ambito
e i limiti di ripristino. Dopo un'interruzione, ispeziona lo stato. Se il
candidato serve già lo stato esaminato, usa
`local-sync --review <sha256> --reconcile`; osserva la piena accettazione senza
riavviare nulla. Richiedi il ripristino con
`local-sync --review <sha256> --rollback` quando necessario. Un'osservazione di accettazione
scaduta resta non confermata e non autorizza di per sé un altro riavvio. Imposta
`OMNITRON_DEV_CACHE` o usa `--cache-dir` per conservare le build verificate tra un batch e l'altro.
Stato, riconciliazione e ripristino riutilizzano le evidenze conservate e non avviano una build.
I comandi locali di supporto includono `local-stage` (esegue lo staging degli artefatti candidati senza
applicarli), `local-cleanup` (`--status` per ispezionare le cache di build, oppure `--installed --status`
e `--installed --review <sha256>` per ritirare i runtime installati non referenziati sotto
`$OMNITRON_HOME/runtime/releases/` proteggendo le 5 versioni più recenti, gli alberi modificati di
recente e i riferimenti attivi/rollback/Docker), `revalidate` (esegue
`stack revalidate --checkout-restart` tramite una CLI `--reader-commit` sigillata), `reattest`
(conferma il launch preserve di un progetto locale) e
`local-sync --reserve-console` / `--discard-console` per gestire le prenotazioni del container
Console. I commit locali puliti riutilizzano un albero `node_modules` congelato e verificato sotto
`.runtime-build.lock`, mentre i controlli sullo spazio di build campionano lo spazio libero ogni 2 secondi
(incluso il rilevamento automatico del volume di supporto delle immagini disco macOS; aumenta la soglia minima
di capacità di 1/64, limitata tra 1 e 8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Per deployment Linux non presidiati e sostituzioni dirette a freddo A→C del sistema host,
usa i comandi di deployment unificati e il generatore di launcher:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` gestisce `kind: 'platform'` (transizioni Linux dirette A→C),
`kind: 'owner'` (`ownerAdapter` fornito dal progetto con manutenzione dell'ingress host)
e le policy degli stack registrati (`stackAuto`). `xec host-client` scrive un launcher `0700`
che rilascia i privilegi root tramite `runuser` per eseguire la CLI dell'account di servizio registrato.

Per una transizione limitata al solo backend, i comandi separati seguenti preservano l'execution
owner. Xec esegue il Node e la CLI propri del candidato sigillato in modo che i controlli di ammissione
ne comprendano i requisiti; `--cli` non può sostituire una CLI più vecchia per queste
operazioni locali di verifica/applicazione:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Questi comandi mantengono l'execution owner. Una transizione richiesta di owner, guardian o schema
viene segnalata da Omnitron e deve seguire il proprio piano esaminato; non viene
mai incorporata silenziosamente in un aggiornamento del backend. Anche l'aggiornamento del container Console
è un'operazione di servizio separata quando richiesto dalla sua configurazione di deployment.

La prova generale CI esegue la release tramite la CLI Xec effettiva contro un
registro loopback. Copre la pubblicazione parziale, la visibilità ritardata, i digest
in conflitto e i riferimenti Git esatti. I test di qualificazione coprono job falliti e saltati,
risposte di dispatch perse, build riprese ed evidenze incomplete. I test di aggiornamento
verificano che la pianificazione non possa attivare un backend e che un'attivazione incerta
non venga ripetuta.

## Segnala un problema {#report-a-problem}

Includi le versioni dei pacchetti, la versione di Node.js, il sistema operativo, il comportamento
atteso, il comportamento osservato e una riproduzione minima in una
[issue sul codice sorgente](https://github.com/omnitron-dev/omni/issues/new).
Segnala i problemi relativi alla documentazione nel
[repository del sito web](https://github.com/omnitron-dev/website/issues/new).
Per segnalazioni di sicurezza, segui la [politica di sicurezza](./security.md).

I contributi utilizzano la licenza MIT del progetto.
