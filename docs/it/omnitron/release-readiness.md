---
id: "it/omnitron/release-readiness"
slug: "/it/docs/omnitron/release-readiness"
title: "Idoneità al rilascio"
description: "Piano ordinato di implementazione e accettazione per il piano di controllo, l'esecuzione, la sicurezza, la Console e le integrazioni dei pacchetti."
locale: "it"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "cf9ba43e530767b6"
---

# Idoneità al rilascio {#release-readiness}

Questa pagina definisce i gate di implementazione e accettazione. Non è un report
sullo stato di rilascio in tempo reale. Ogni gate richiede codice, test avversariali,
documentazione e verifica su pacchetto. L'attivazione di un'installazione richiede un
proprio record sottoposto a revisione. Traccia separatamente gli stati **implementato**,
**verificato** e **attivato**: un test superato sui sorgenti non dimostra che la
flotta in esecuzione abbia ricevuto la correzione. Per queste decisioni, utilizza la
ricevuta di qualificazione del candidato e lo stato di ciascuna installazione.

L'ambito include i blocchi di rilascio noti e le limitazioni di prodotto identificate
in precedenza. Non rinviare silenziosamente una voce rinominandola come funzionalità
di roadmap. Se una dipendenza esterna impedisce il completamento, registra la
dipendenza esatta e mantieni la funzionalità non disponibile o esplicitamente limitata
finché i suoi criteri di accettazione non vengono superati.

## Qualificazione npm finale {#final-npm-qualification}

Congela un commit sorgente e prepara il relativo batch esatto di archivi. Verifica le ricevute con `--status`. Riserva `--finish` al [publisher autorizzato](../community/contributing.md#release-process) sul registro Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La preparazione compila ed esegue il pack una sola volta, quindi conserva gli archivi
prima di verificare tre consumer npm indipendenti: il runtime minimo, tutti i pacchetti
pubblici insieme e Lumen da solo. Ciascuno verifica le identità degli archivi installati
ed esegue un audit; il consumer Lumen verifica inoltre il comportamento SSR, MCP e
browser. `release.json` viene scritto solo dopo il completamento con successo
dell'accettazione e della pulizia. Un consumer respinto può ritentare l'accettazione
sullo stesso producer e sugli stessi byte di archivio; input modificati o archivi
danneggiati ne rifiutano il riutilizzo.

`--status` e la pubblicazione verificano l'inventario degli archivi accettati, le
ricevute canoniche del producer e di accettazione, il commit sorgente, la recipe, la
policy e il lockfile delle dipendenze. La pubblicazione non ripete compilazioni,
verifiche sui consumer né hashing dell'albero di runtime. Il processo di pubblicazione
può utilizzare una versione di Node o un ambiente diversi da quelli del producer
registrato. L'assenza di accettazione, una pulizia incompleta o evidenze modificate
bloccano la pubblicazione.

La qualificazione del runtime è un'operazione separata:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparazione accettata come prima compilazione pulita, esegue una seconda
compilazione indipendente e richiede la CI oltre alla transizione/rollback nativi
sulle versioni di Node configurate. Confronto, CI e qualificazione nativa vengono
eseguiti in parallelo e conservano ciascuno le proprie evidenze di fase. Una fase
fallita o non disponibile rimane tale; l'accettazione npm non la sostituisce. Gli
aggiornamenti gestiti del runtime richiedono questa qualificazione. La qualificazione
completa del runtime non è un prerequisito per la pubblicazione su npm.

L'accettazione del runtime copre anche il contratto di ammissione dell'installazione di destinazione:

1. L'ammissione del rilascio remoto utilizza il protocollo verificato dell'owner
   residente e l'esatto target Node che l'installazione userà. Un'applicazione
   congelata possiede il proprio SDK; l'uguaglianza con il commit Git dell'owner non
   costituisce un contratto di compatibilità. Identità mancante, protocollo dell'owner
   non supportato, chiusura incompleta o target diverso devono rifiutare la consegna.
   Consulta [ammissione del rilascio](./releases.md).
2. I controlli di compilatore e linter coprono il codice di produzione e tutte le
   fixture di test. I test server di Omnitron ereditano le sue opzioni backend rigorose;
   i test della Console usano la propria configurazione browser. Entrambi rientrano nel
   normale typecheck del workspace.
3. La qualificazione nativa distribuisce un'applicazione compilata con l'SDK candidato
   tramite il precedente owner di esecuzione, verifica il suo grafo privato delle
   dipendenze, riutilizza l'installazione verificata e ripristina l'applicazione
   conservata. La sola corrispondenza della versione del controller non è prova di
   compatibilità dell'applicazione. Registra l'accettazione di CLI e Console
   separatamente dalle fixture isolate.

Non riutilizzare un risultato positivo di un commit precedente come prova per quello
selezionato. La preparazione e la pubblicazione non attivano la flotta. Qualsiasi
pausa operativa necessaria richiede prima un piano esplicito di transizione, verifica e rollback.

Per un'esportazione dell'SDK da parte di un maintainer, esegui il gate di riproducibilità dal repository sorgente:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Questo comando autonomo esegue la normale installazione congelata e la compilazione
completa in due checkout indipendenti, quindi confronta sia il runtime sigillato sia
ogni archivio di pacchetto normalizzato. Un output riuscito contiene `runtime/`,
`sdk/framework-manifest.json`, gli archivi SDK e `QUALIFICATION.json`. Considera la
ricevuta di qualificazione come indicatore di completamento; una directory parziale
non è un'esportazione accettata. Senza `--revision`, il commit selezionato è `HEAD`.

Il [flusso di rilascio per i maintainer](../community/contributing.md#release-process)
riutilizza la preparazione accettata come prima compilazione di riproducibilità,
mentre il comando autonomo le esegue entrambe da zero. Esporta a partire dagli archivi
verificati. Uno stato Git pulito non rende canonica una directory di build esistente:
la pubblicazione della Console conserva gli asset con hash precedenti affinché le
schede aperte possano continuare a caricare i propri chunk. Quelle generazioni servite
non devono finire in un nuovo archivio SDK. Non sostituire gli archivi sigillati di
preparazione con un pack successivo di un checkout di lavoro.

## Invarianti {#invariants}

- Un progetto possiede più ambienti/stack; un'allocazione identifica il proprio
  progetto, stack, workload, revisione e incarnazione del nodo. I nomi visualizzati e
  gli indirizzi di rete non stabiliscono l'ownership.
- Kysera gestisce le primitive di database e i meccanismi di migrazione; Titan
  fornisce ciclo di vita, policy, contratti e integrazione riutilizzabili; Omnitron
  gestisce l'intento infrastrutturale e le operazioni. Xec gestisce l'esecuzione e SSH;
  Prism gestisce l'interazione riutilizzabile.
- CLI, Console e agenti utilizzano gli stessi contratti server, permessi, journal
  delle operazioni e motivazioni diagnostiche. I client non decidono mai se
  un'operazione è sicura.
- Ogni mutazione viene ammessa rispetto all'autorità corrente e alle risorse esatte.
  Un timeout indica un esito sconosciuto fino alla riconciliazione, non un successo
  né il permesso di rieseguire l'operazione.
- Le applicazioni in esecuzione, gli esperimenti fissati, i dati e le evidenze
  storiche sopravvivono agli aggiornamenti di sviluppo e del backend. La sostituzione
  del process-owner richiede un piano revisionato di pausa e rollback. Le compilazioni
  dai sorgenti utilizzano output isolati.
- Le funzionalità opzionali restano importabili in modo indipendente. Un daemon di
  base non richiede un SDK per agenti, un editor browser, un account cloud o un
  servizio di consenso.

## Gate di rilascio ordinati {#ordered-delivery-gates}

| Gate | Perimetro implementativo e architetturale | Evidenza di accettazione | Dipende da |
| --- | --- | --- | --- |
| G00 — Baseline | Inventariare le revisioni sorgente, gli artefatti attivi, i proprietari, i PID/tempi di avvio delle applicazioni, lo schema del database, le ricevute di replica e l'ambiente di esperimento fissato. Predisporre un ambiente di test isolato e ripetibile e fixture di guasto. | Inventario prima/dopo, artefatti di rollback immutabili, nessuna sostituzione di dipendenze live durante lo sviluppo. | — |
| G01 — Autorità del cluster | Rimuovere l'autorità di elezione anonima; vincolare l'identità della macchina alle operazioni consentite. Sostituire le assunzioni volatili sulla leadership con coordinamento durevole, semantica esplicita di errore e fencing. Rifiutare la pubblicazione di rete non sicura con credenziali di amministratore preimpostate. Dichiarare con precisione quale disponibilità di database/coordinamento richiede il cluster. | Test su identità falsificate, replay, epoche obsolete, riavvio, controller concorrenti, partizionamento, perdita del database e risposte ritardate. Nessuna leadership o effetto è ammesso in presenza di autorità incerta. | G00 |
| G02 — Ciclo di vita dello stack | Arresto confermato dal nodo con titolarità esatta di progetto/stack/allocazione, serializzazione e identità durevole dell'operazione. Preservare l'osservazione remota e l'infrastruttura in caso di guasto parziale. Gestire tentativi di ripetizione, risposte perse, nodi irraggiungibili e identità di deployment legacy senza arrestare un altro stack. | Test multi-nodo con un nodo irraggiungibile, arresto fallito, incarnazione obsoleta, riavvio del controller e richieste ripetute. CLI e Console concordano sugli esiti arrestato, parziale e sconosciuto. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detiene l'implementazione revisionata del protocollo derivata da `ssh2`, la relativa attribuzione MIT, i contratti client, SFTP e i lease di connessione. Xec Core adatta tale pacchetto all'esecuzione dei comandi; le applicazioni non aggiungono un altro client SSH né un'altra policy di protocollo. Eseguire l'audit dei difetti upstream e del fork gestito; verificare trust, streaming, PTY/ridimensionamento, forwarding, cancellazione e deadline. I tipi pubblici e il protocollo devono installarsi e funzionare dagli stessi archivi. | Fixture indipendenti di interoperabilità OpenSSH; autenticazione tramite password/chiave/agente; mancata corrispondenza della chiave host; trasferimento Unicode/binario; canali paralleli; backpressure; trasferimento interrotto; chiusura dei tunnel; nessun processo, descrittore o segreto trapelato. I controlli sui confini delle dipendenze distinguono gli import diretti dalle voci transitive del lockfile. Riprodurre le segnalazioni upstream rilevanti e registrare le mitigazioni. | G00; G02 prima dell'attivazione sulla flotta |
| G04 — Policy di accesso condivisa | Completare nello strato di policy condiviso i permessi con ambito per risorsa, i ruoli personalizzati, il rifiuto esplicito, i limiti di delega, la revoca delle sessioni e la sospensione degli account. Separare le identità umane, di servizio e di agente; le credenziali macchina privilegiate non possono trasformarsi in delega utente. Progettare MFA/SSO come adattatori di identità opzionali con registrazione e ripristino testati. | Stessa matrice consenti/nega attraverso HTTP, Netron, CLI e Console; isolamento tra progetti; revoca in tempo reale; test di escalation dei privilegi e sessioni obsolete; test di integrazione delle applicazioni. | G01 |
| G05 — Transazione di rilascio | Individuare tutti i workspace pubblicabili; validare gli export e l'ordine delle dipendenze. Rendere il dry-run di sola lettura, corretti i tag di prerelease, circoscritte le modifiche git, esatto il push dei tag e riprendibile la pubblicazione parziale senza sovrascrivere le versioni pubblicate. Riparare gli entry point di pubblicazione mancanti. | Registry sandbox e remote git che coprano pubblicazione interrotta, versione esistente, tag divergente, albero di lavoro sporco, riesecuzione e prerelease; l'inventario dei pacchetti non presenta omissioni. La pubblicazione resta un'azione separata dell'operatore. | G00 |
| G06 — Integrazione del registry | Rilasciare artefatti Xec/Kysera verificati, consumare le versioni del registry nei manifest di Omnitron e delle applicazioni e rimuovere i percorsi sibling/override vendor in fase di rilascio. Preservare i workspace di sviluppo intenzionali come modalità esplicita. Mantenere le migrazioni accessibili tramite la facade di Omnitron. | Installazione/build/test puliti da tarball con i repository sibling non disponibili; manifest e lockfile coerenti; verifiche di chiusura runtime e migrazione per ogni applicazione. | G03, G04, G05 |
| G07 — Gate di qualità obbligatori | Correggere gli errori di lint/tipo, le fixture obsolete e i comandi di test che mascherano i fallimenti. Richiedere in CI lint, compilatore, test unitari/di integrazione/di sicurezza significativi, export dei pacchetti, documentazione e controlli di installazione pulita. Isolare le fixture di servizio e preservare il fallimento originale durante la pulizia. | I test falliti fanno fallire la CI; le fixture richieste non disponibili falliscono in modo chiaro; la matrice Node/piattaforma supportata supera i test; il sito web viene compilato con controlli su link e contenuti. | G01–G06; estendere per ogni gate successivo |
| G08 — Diagnostica durevole | Completare conferme di log/metriche/audit, code limitate, segnalazione degli errori e budget delle query. Preservare timestamp esatti/confini multiriga, identità di deduplicazione e lacune storiche esplicite. Aggiungere cursori riprendibili e un adattatore di notifica Titan con consegna durevole, tentativi di ripetizione e visibilità delle dead-letter. | Test di crash/timeout/replay/carico, riconciliazione sorgente-database, comportamento limitato di memoria/storage, codici diagnostici identici in CLI/Console. Gli effetti sensibili dispongono di evidenza di audit durevole oppure vengono rifiutati. | G01, G02, G04 |
| G09 — Topologia canonica | Completare i modelli di ambiente, allocazione, binding delle risorse e instradamento, inclusi Docker/bare-metal/multi-nodo e contratti di servizio isolati tra progetti. Estendere l'editor di topologia e il modello di lettura esistenti; non introdurre un registro progetti parallelo. | Configurazione portabile round-trip; titolarità priva di ambiguità; archi di dipendenza da evidenze dichiarate e osservate; distinzione tra evidenze obsolete e mancanti; editor accessibile su schermi stretti e ampi. | G02, G04, G08 |
| G10 — Operazioni durevoli e ripristino | Riutilizzare un unico ciclo di vita persistito di pianificazione/ammissione/esecuzione/verifica per deployment, migrazione, sostituzione e scaling. Aggiungere fencing dell'incarnazione del nodo, prenotazioni di capacità, domini di guasto, pool di riserva, budget di readiness e compensazione. Il ripristino stateful richiede un contratto dati e di fencing specifico per provider. | Crash del controller a ogni transizione; consegna duplicata; perdita del nodo; capacità esaurita; proprietario obsoleto; sostituzione stateless sicura; esercitazioni di ripristino stateful e rollback specifiche per provider. Nessun replay cieco né failover automatico dei dati. | G01, G02, G08, G09 |
| G11 — Automazione Xec | Memorizzare revisioni eseguibili e input immutabili, esporre validazione/avanzamento/output e aggiungere pianificazione durevole/ammissione webhook. Separare il lavoro riavviabile dagli effetti che richiedono riconciliazione. L'esecuzione non attendibile utilizza un effettivo confine di isolamento con budget di risorse e segreti. | Parità CLI/Console; rifiuto di artefatti manomessi; comportamento di annullamento/riavvio; deduplicazione dei trigger; confini contro l'evasione dalla sandbox; consumo limitato di output e risorse. | G03, G04, G08, G10 |
| G12 — Adattatori per agenti | Gli adattatori SDK opzionali dei provider utilizzano le stesse identità delegate e i contratti operativi revisionati. Supportare l'analisi di log, metriche, topologia e avvisi prima dell'esecuzione privilegiata. Risolvere l'autenticazione tramite abbonamento/API dai contratti dei provider supportati, senza ereditare token da amministratore. | Applicazione lato server dei limiti per strumento, risorsa, tempo e budget; i permessi revocati bloccano gli effetti successivi; approvazione esatta del piano; audit riproducibile; nessun aggiramento arbitrario da terminale. | G04, G08, G10, G11 |
| G13 — File e terminale | Preservare il modello a doppio/multipannello aggiungendo stream di trasferimento Netron efficienti, copie nodo-nodo riprendibili, controlli di conflitto/versione, anteprime limitate e modifica sicura. Completare il feedback del ciclo di vita SSH e il ripristino/riaggancio della sessione autorizzato in modo esplicito. | Copia/modifica su nodo reale con cambio permessi, annullamento, riconnessione, trasferimento parziale e modifica concorrente; test di escape tramite path/symlink; titolarità e scadenza della sessione; verifica da tastiera e su schermi mobili. | G03, G04, G08 |
| G14 — Coerenza di prodotto della Console | Applicare un unico modello di interazione Prism a navigazione, tabelle, filtri, menu, finestre di dialogo, log, topologia, metriche, file e SSH. Conferma immediata, avanzamento delle operazioni, riprova/annulla ed errori azionabili condividono lo stato del backend. Circoscrivere i comandi da tastiera senza intrappolare il focus; esporre scorciatoie individuabili. Ridurre i bundle iniziali in base ai confini delle capacità. | Flussi browser per ambito amministratore/operatore/osservatore/personalizzato, uso solo tastiera, ripristino del focus, etichette per screen reader, viewport stretti e ampi, riconnessione e operazioni lente/fallimentari; budget misurati di bundle e rendering. | G02, G04, G08–G13 |
| G15 — Accettazione coordinata | Compilare candidati sigillati, verificare l'espansione e il rollback delle migrazioni, attivare il backend senza cambiare i proprietari delle applicazioni ove possibile, quindi validare applicazioni e interfacce pubbliche. Pubblicare documentazione completa di pacchetti/API/operazioni e note di rilascio con i limiti residui indicati con precisione. | Suite completa di installazione pulita, build del sito web, verifiche di ruoli/SSH/file/deploy tramite CLI e Console reali, identità delle applicazioni stabili, riconciliazione di replica e ricevute, artefatti di esperimento protetti invariati. | G00–G14 |

G05 può essere preparato finché non ci sono modifiche runtime attive in sospeso. G07 cresce con ogni
gate implementato; non viene rimandato alla fine. L'avanzamento procede tramite commit piccoli e
revisionabili. Le versioni dei pacchetti diventano candidate al rilascio solo dopo che il relativo
runtime, i tipi pubblici e gli artefatti impacchettati superano gli stessi contratti. La compatibilità dell'SDK
richiede anche un aggiornamento e un rollback dell'applicazione tramite lo stesso proprietario residente,
inclusa un'installazione di sviluppo il cui percorso di bootstrap rimane invariato. Registrare
la capacità del proprietario `applicationRuntimeResolution: 1` separatamente dalla versione del backend.
L'avvio di un nuovo proprietario e gli import in una nuova shell non qualificano tale transizione.

## Contratto di attivazione e rollback {#activation-and-rollback-contract}

Ogni record di attivazione indica il digest corrente e quello candidato, i processi interessati,
le modifiche a configurazione/schema, i comandi esatti, la scadenza di readiness, i probe di accettazione,
il trigger di rollback e i comandi di rollback. Eseguire i backup prima dello switch e verificare
l'artefatto di rollback prima di richiedere una pausa. Non trattare un passaggio di consegne limitato al solo backend come
autorizzazione a sostituire un proprietario di esecuzione o a riavviare le applicazioni.

Le modifiche additive compatibili allo schema restano attive durante il rollback dei binari; il rollback
distruttivo dello schema richiede una decisione separata di ripristino dei dati. Verificare i binari supportati vecchi
e nuovi rispetto allo schema espanso. Per le modifiche remote al ciclo di vita, mantenere
disponibili l'osservazione e il ripristino anche se un nodo non riesce a confermare un effetto.

Il record di rilascio deve distinguere tra fallimenti, attesa della readiness del dominio ed
evidenza non disponibile. Non deve dichiarare successo basandosi su un indicatore di processo verde,
nascondere un avviso attenuandone la soglia o dedurre che un processo irraggiungibile si sia
arrestato. Le identità degli esperimenti esistenti e le lacune storiche rimangono intatte.

### Distribuzione di un gruppo di modifiche {#roll-out-a-group-of-changes}

Selezionare un commit sorgente pulito per il batch e attendere l'esecuzione della relativa CI. Compilare per
ciascun sistema operativo, architettura e runtime Node di destinazione. Registrare separatamente la revisione corrente di backend,
proprietario di processo e Console, insieme all'identità e allo stato di salute
dell'applicazione. Un passaggio di consegne del backend può far avanzare il controller mentre il proprietario
esistente continua a eseguire le applicazioni.

Aggiornare prima un nodo di test. Prima di passare al nodo successivo, verificare rispetto alla baseline
le RPC autenticate, l'avanzamento delle conferme di replica, la consegna di un nuovo record di log e
lo stato di salute dell'applicazione. Su un controller che serve la Console,
verificare anche la versione degli asset pubblicati ed esercitare l'interfaccia utente interessata. Se una nuova
funzionalità richiede un proprietario diverso o un riavvio della Console, documentarne i processi interessati,
i criteri di arresto, l'artefatto di rollback e il budget di ripristino prima di aprire
quella finestra. Registrare l'ultima revisione accettata per ciascun componente e nodo.

## Contratto della documentazione {#documentation-contract}

Aggiorna la documentazione del livello proprietario insieme al codice: Xec per l'esecuzione,
Kysera per le primitive di database, Titan per l'integrazione riutilizzabile, Omnitron per
le operazioni e Console, e i repository applicativi per il comportamento specifico di dominio.
Fornisci prima un percorso funzionante breve, poi configurazione, semantica di errore/ripristino,
permessi ed esempi. La documentazione pubblica del framework utilizza progetti di esempio
generici; i dettagli di deployment privati appartengono alle evidenze dell'operatore al di fuori del pacchetto.

L'architettura dettagliata rimane in [Piano di controllo resiliente](./resilient-control-plane.md).
Questo piano fornisce l'ordine di consegna e i gate di accettazione, non un'architettura concorrente.


## Evidenze dell'implementazione attuale {#current-implementation-evidence}

La CI confronta gli artefatti di rilascio provenienti da due checkout indipendenti. Omnitron 0.4.13
utilizza i contratti pubblicati di Xec 0.13.2 per l'ispezione e la terminazione durevoli delle risorse
di esecuzione, la produzione di release mantenute e l'API separata `@xec-sh/ssh`.
Il lockfile committato registra le versioni risolte e l'integrità. La preparazione del rilascio
verifica sia le dichiarazioni sia le versioni installate prima di modificare le
versioni o eseguire la build. La qualificazione verifica gli archivi effettivi e il grafo
delle dipendenze installato; la ricevuta di un rilascio precedente non qualifica un candidato
modificato. Il percorso di consegna su npm è:

1. Pubblicare e verificare i pacchetti Xec che forniscono tali contratti.
2. Generare il lockfile reale del registry e verificare un'installazione frozen di Omnitron.
   Gli alias dei sorgenti usati nei test isolati non soddisfano questo gate.
3. Preparare il batch di archivi sigillati di Omnitron e verificarne i consumer npm esatti.
   Pubblicare solo dopo la conferma di accettazione, pulizia e ricevute canoniche.
4. Qualificare i consumer della documentazione rispetto alle versioni pubblicate di Lumen e Prism.

Prima di aggiornare un runtime gestito, completare separatamente il confronto indipendente
delle build, la CI e la transizione/rollback nativa sulle versioni di Node selezionate.
Riutilizzare le evidenze solo tramite il contratto verificato di identità degli input della recipe,
quindi applicare il piano revisionato di transizione e rollback dell'installazione. La qualificazione
può essere eseguita in parallelo alla consegna su npm; la pubblicazione non certifica che sia stata superata.

Questi sono requisiti di dipendenza e accettazione, non un'attestazione operativa che un candidato
selezionato sia pubblicato, qualificato per modifiche a runtime o attivo.

Eseguire `pnpm audit --audit-level low` per controllare le dipendenze di runtime e sviluppo,
e `pnpm check:packages` per verificare ogni export pubblico all'interno degli archivi impacchettati.
La CI e la preparazione del rilascio installano inoltre gli archivi effettivi in un consumer npm
indipendente ed eseguono l'audit delle sue dipendenze di produzione: gli override del workspace non proteggono
un consumer pubblicato. KB pubblica il proprio albero di dipendenze di estrazione testato usando le
dipendenze bundled standard di npm. L'ammissione del framework verifica l'identità, i file e gli archi
di dipendenza dichiarati di ogni pacchetto incluso, sia nell'installazione npm sia dopo la
materializzazione del grafo applicativo portatile. Bundle non dichiarati, file alterati, dipendenze mancanti
e collegamenti ad archivi continuano a essere rifiutati.
Ogni target necessita comunque della propria identità di runtime, delle evidenze di avvio e del record di rollout.

G09 e G14 includono una verifica su Chromium del componente di topologia di produzione e del
relativo routing worker. Eseguire `pnpm --filter @omnitron/console test:browser` dopo aver installato
Playwright Chromium. La fixture testa i servizi condivisi a 320, 768 e 1440 pixel
CSS. Tutti i collegamenti dichiarati devono essere renderizzati, i limiti di pannello e inspector devono rientrare nello spazio disponibile e le
posizioni modificate tramite puntatore o tastiera devono sopravvivere al ricaricamento. Su un'installazione attiva,
confrontare anche il numero di collegamenti renderizzati con l'inventario e aprire
una connessione per ispezionarne le evidenze. Vedere i [controlli della topologia](./console.md#topology).

Per la [vista System](./console.md#system), leggere uno snapshot aggiornato su ciascun nodo
che invia report, quindi confrontare il relativo hostname e PID del daemon con lo stesso target selezionato tramite
il controller in CLI e Console. La CI verifica che un'identità macchina possa segnalare il
proprio host e non possa usare il metodo rivolto all'utente per inoltrare una richiesta a un terzo nodo.

I test di accettazione HTTP del daemon verificano liveness e readiness pubbliche, gli errori di autenticazione per le cinque RPC Health dettagliate e l'accesso in lettura per utenti umani e macchine. I test di replica usano un peer TCP reale che espone un'outbox non protetta e verificano che il controller la rifiuti. La conferma riservata alle macchine e la riconciliazione amministrativa hanno test separati. I test di ripristino WAL includono conferme perse, risposte parziali, errori disco ed eviction per capacità.

G05 utilizza le operazioni di rilascio di Xec per il rilevamento del workspace, la preparazione immutabile
degli archivi, la verifica dei tag e la riconciliazione del registry. La CI simula una
pubblicazione interrotta, una ripresa, un digest in conflitto, un canale RC e un
tag non correlato rispetto a endpoint Git e npm isolati. Vedere la
[procedura di rilascio per i maintainer](../community/contributing.md#release-process).

G01 e G02 implementano l'ammissione firmata dei destinatari per gli arresti gestiti dello stack e il ripristino delle release applicative mantenute. PostgreSQL
identifica il leader corrente e SQLite mantiene l'epoch più alta di ciascun destinatario.
Il test di takeover trasferisce la leadership dopo il passo applicativo e verifica che
il precedente controller non possa ritirare l'infrastruttura, nemmeno dopo aver ricreato il
destinatario. I metodi del protocollo di nodo richiedono un'identità macchina. Il trasferimento della leadership
richiede un amministratore. CLI e Console mostrano il nodo, l'epoch e l'esito della ricevuta.
L'accettazione del ripristino trasferisce un lease PostgreSQL reale tra avvii applicativi consecutivi e verifica che il vecchio controller non possa inviare quello successivo. I test dell'owner verificano processi reali ed evidenze di rilascio. L'attivazione della flotta e l'accettazione end-to-end dal vivo sono gate separati. Le allocazioni precedenti
richiedono evidenze esplicite di ownership. Provisioning, routing e ripristino stateful
richiedono ancora un fencing specifico per operazione.

Il candidato Xec 0.13 di G03 sposta l'implementazione del protocollo in `@xec-sh/ssh`.
È un fork di proprietà derivato da `ssh2`, con l'attribuzione MIT originale;
non è un protocollo SSH inventato ex novo. Il pacchetto gestisce autenticazione,
verifica dell'host, canali, SFTP, forwarding e lease delle connessioni. Core gestisce
l'adattamento dell'esecuzione e mappa i guasti remoti nel proprio contratto di esito comune.
Le applicazioni SSH dirette importano il pacchetto condiviso; l'automazione di Omnitron usa
l'adattatore di Core e il suo driver di terminale usa `SSHClient`.

Le policy di trust e autenticazione fanno parte dell'identità della connessione. Una connessione
in pool rivalida il trust prima di un nuovo prestito; un rifiuto del trust impedisce nuovo
lavoro senza terminare silenziosamente un altro lease attivo. Il controllo rigoroso dell'host
è l'impostazione predefinita. Comandi, listener inoltrati e trasferimenti mantengono i propri
limiti di richiesta e la propria cancellazione. Dopo l'invio di un comando, la perdita del trasporto
può lasciare sconosciuto il suo esito; la cancellazione non è prova che il processo remoto
si sia fermato e non autorizza mai la riesecuzione automatica. I tunnel attivi mantengono i propri lease
oltre le scadenze di inattività e durata massima. La pulizia normale riprende dopo il rilascio e
gli errori di pulizia restano osservabili dal proprietario.

I test su peer indipendente e su artefatti installati del pacchetto coprono pacchetti
malformati, overflow della receive-window, scritture bufferizzate durante la chiusura del canale, scritture
ChaCha annidate, gestione di risposte e chiusura SFTP, autenticazione, trust della chiave host
e pulizia delimitata. Il successo dei test sui sorgenti costituisce un'evidenza per tali input sorgente;
non stabilisce l'accettazione dei futuri archivi npm. G03 e G06 richiedono
gli stessi test e gli import pubblici lato consumer rispetto alla chiusura selezionata dei pacchetti Core/SSH,
senza alcun alias di sorgente fratello che supplisca a un contratto mancante. Dopo
l'attivazione, registrare la versione in esecuzione e ripetere i controlli di ruolo, chiave host e sessione
tramite CLI e Console sui nodi target.
