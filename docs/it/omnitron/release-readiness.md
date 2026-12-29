---
id: "it/omnitron/release-readiness"
slug: "/it/docs/omnitron/release-readiness"
title: "Idoneità al rilascio"
description: "Piano ordinato di implementazione e accettazione per control plane, esecuzione, sicurezza, Console e integrazioni dei pacchetti."
locale: "it"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Idoneità al rilascio {#release-readiness}

Questa pagina definisce i gate di implementazione e accettazione. Non è un report
sullo stato live dei rilasci. Ogni gate richiede codice, test avversariali, documentazione
e verifica sul pacchetto. L'attivazione di un'installazione richiede un proprio record
revisionato. Traccia separatamente gli stati **implementato**, **verificato** e
**attivato**: un test superato sul codice sorgente non dimostra che la flotta in
esecuzione abbia ricevuto la correzione. Per prendere queste decisioni, usa la ricevuta
di qualificazione della versione candidata e lo stato di ciascuna installazione.

L'ambito include i blocchi al rilascio noti e le limitazioni di prodotto già
identificate. Non rinviare silenziosamente un elemento rinominandolo come funzionalità
in roadmap. Se una dipendenza esterna impedisce il completamento, registra la
dipendenza esatta e mantieni la funzionalità non disponibile o esplicitamente limitata
finché i relativi criteri di accettazione non vengono superati.

## Qualificazione npm finale {#final-npm-qualification}

Congela un commit sorgente e prepara il relativo batch esatto di archivi. Controlla le ricevute con `--status`. Riserva `--finish` al [publisher autorizzato](../community/contributing.md#release-process) sul registry Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La fase di preparazione compila e impacchetta una sola volta, quindi conserva gli
archivi prima di verificare tre consumer npm indipendenti: il runtime minimo, tutti
i pacchetti pubblici insieme e Lumen da solo. Ciascuno verifica le identità degli
archivi installati ed esegue un audit; il consumer Lumen verifica anche il
comportamento SSR, MCP e browser. `release.json` viene scritto solo dopo che
accettazione e pulizia hanno successo. Un consumer rifiutato può ritentare
l'accettazione sugli stessi byte di producer e archivio; input modificati o archivi
danneggiati impediscono il riutilizzo.

`--status` e la pubblicazione verificano l'inventario degli archivi accettati, le
ricevute canoniche di producer e accettazione, il commit sorgente, la recipe, la
policy e il lockfile delle dipendenze. La pubblicazione non ripete build, controlli
dei consumer o hashing dell'albero di runtime. Il processo di pubblicazione può usare
una versione di Node o un ambiente diversi dal producer registrato. Un'accettazione
mancante, una pulizia incompleta o evidenze modificate bloccano la pubblicazione.

La qualificazione del runtime è un'operazione separata:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparazione accettata come prima build pulita, esegue una seconda
build indipendente e richiede la CI più la transizione e il rollback nativi sulle
versioni di Node configurate. Il confronto, la CI e la qualificazione nativa vengono
eseguiti in parallelo e conservano ciascuno le proprie evidenze di fase. Una fase
fallita o non disponibile rimane tale; l'accettazione npm non la sostituisce. Gli
aggiornamenti gestiti del runtime richiedono questa qualificazione. La qualificazione
completa del runtime non è un prerequisito per la pubblicazione su npm.

L'accettazione del runtime copre anche il contratto di ammissione dell'installazione di destinazione:

1. L'ammissione remota del rilascio utilizza il protocollo verificato dell'owner
   residente e l'esatto target Node che l'installazione utilizzerà. Un'applicazione
   congelata possiede il proprio SDK; l'uguaglianza con il commit Git dell'owner non
   è un contratto di compatibilità. Identità mancante, protocollo dell'owner non
   supportato, chiusura incompleta o un target diverso devono rifiutare la consegna.
   Vedi [ammissione del rilascio](./releases.md).
2. I controlli di compilatore e linter coprono il codice di produzione e tutte le
   fixture di test. I test server di Omnitron ereditano le sue opzioni rigorose di
   backend; i test della Console usano la propria configurazione browser. Entrambi
   fanno parte del normale typecheck del workspace.
3. La qualificazione nativa distribuisce un'applicazione compilata con l'SDK
   candidato attraverso il precedente execution owner, verifica il relativo grafo
   privato delle dipendenze, riutilizza l'installazione verificata e ripristina
   l'applicazione conservata. La sola corrispondenza della versione del controller
   non costituisce una prova di compatibilità applicativa. Registra l'accettazione
   di CLI e Console separatamente dalle fixture isolate.

Non riutilizzare un risultato positivo di un commit precedente come prova per
quello selezionato. Preparazione e pubblicazione non attivano la flotta. Qualsiasi
pausa in esercizio necessaria richiede prima un piano esplicito di transizione,
verifica e rollback.

Per un'esportazione SDK da parte dei maintainer, esegui il gate di riproducibilità dal repository sorgente:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Questo comando autonomo esegue la normale installazione congelata e la build
completa in due checkout indipendenti, quindi confronta sia il runtime sigillato
sia ogni archivio di pacchetto normalizzato. Un output riuscito contiene `runtime/`,
`sdk/framework-manifest.json`, gli archivi dell'SDK e `QUALIFICATION.json`. Considera
la ricevuta di qualificazione come il marcatore di completamento; una directory
parziale non costituisce un'esportazione accettata. Senza `--revision`, il commit
selezionato è `HEAD`.

Il [flusso di rilascio per i maintainer](../community/contributing.md#release-process)
riutilizza la preparazione accettata come prima build di riproducibilità, mentre il
comando autonomo esegue entrambe da zero. Esporta dagli archivi verificati.
Uno stato Git pulito non rende canonica una directory di build esistente: la
pubblicazione della Console conserva gli asset con hash precedenti affinché le
schede aperte possano continuare a caricare i propri chunk. Quelle generazioni
servite non appartengono a un nuovo archivio SDK. Non sostituire gli archivi
sigillati di preparazione con un impacchettamento successivo di un checkout di lavoro.

## Invarianti {#invariants}

- Un progetto possiede più ambienti/stack; un'allocazione identifica il proprio
  progetto, stack, workload, revisione e incarnazione del nodo. I nomi visualizzati e
  gli indirizzi di rete non determinano la proprietà.
- Kysera gestisce le primitive di database e il meccanismo di migrazione; Titan
  fornisce ciclo di vita, policy, contratti e integrazione riutilizzabili; Omnitron
  gestisce l'intento infrastrutturale e le operazioni. Xec gestisce l'esecuzione e
  SSH; Prism gestisce l'interazione riutilizzabile.
- CLI, Console e agenti utilizzano gli stessi contratti server, permessi, journal
  delle operazioni e motivazioni diagnostiche. I client non decidono mai se
  un'operazione sia sicura.
- Ogni mutazione è ammessa rispetto all'autorità corrente e alle risorse esatte. Un
  timeout indica un esito sconosciuto fino alla riconciliazione, non un successo né
  un permesso di riesecuzione.
- Le applicazioni in esecuzione, gli esperimenti fissati, i dati e le evidenze
  storiche sopravvivono agli aggiornamenti di sviluppo e di backend. La sostituzione
  del process-owner richiede un piano di pausa e rollback revisionato. Le build dai
  sorgenti utilizzano output isolati.
- Le funzionalità opzionali rimangono importabili in modo indipendente. Un demone di
  base non richiede un agent SDK, un editor nel browser, un account cloud o un
  servizio di consenso.

## Gate di consegna ordinati {#ordered-delivery-gates}

| Gate | Perimetro implementativo e architetturale | Evidenze di accettazione | Dipende da |
| --- | --- | --- | --- |
| G00 — Baseline | Inventariare revisioni sorgente, artefatti attivi, owner, PID/orari di avvio delle applicazioni, schema del database, ricevute di replica e ambiente di sperimentazione fissato. Predisporre un ambiente di test isolato ripetibile e fixture di guasto. | Inventario prima/dopo, artefatti di rollback immutabili, nessuna sostituzione di dipendenze live durante lo sviluppo. | — |
| G01 — Autorità del cluster | Rimuovere l'autorità di elezione anonima; vincolare l'identità della macchina alle operazioni consentite. Sostituire le ipotesi di leadership volatile con coordinamento durevole, semantica di guasto esplicita e fencing. Rifiutare la pubblicazione in rete non sicura con credenziali di amministratore preimpostate. Dichiarare esattamente quale disponibilità di database/coordinamento richiede il cluster. | Test su identità falsificata, replay, epoca obsoleta, riavvio, controller concorrenti, partizione, perdita del database e risposte ritardate. Nessuna leadership o effetto viene ammesso in presenza di autorità incerta. | G00 |
| G02 — Ciclo di vita dello stack | Arresto confermato dal nodo con titolarità esatta di progetto/stack/allocazione, serializzazione e identità durevole dell'operazione. Preservare l'osservazione remota e l'infrastruttura in caso di guasto parziale. Gestire tentativi ripetuti, risposte perse, nodi irraggiungibili e identità di deployment legacy senza arrestare un altro stack. | Test multi-nodo con un nodo irraggiungibile, fallimento dell'arresto, incarnazione obsoleta, riavvio del controller e richiesta ripetuta. CLI e Console concordano sugli esiti di arresto completato, parziale e sconosciuto. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detiene l'implementazione revisionata del protocollo derivata da `ssh2`, la relativa attribuzione MIT, i contratti client, SFTP e i lease di connessione. Xec Core adatta tale pacchetto all'esecuzione dei comandi; le applicazioni non aggiungono un altro client SSH né un'altra policy di protocollo. Eseguire l'audit dei difetti upstream e del fork gestito; verificare trust, streaming, PTY/ridimensionamento, forwarding, cancellazione e scadenze. I tipi pubblici e il protocollo devono installarsi e funzionare dagli stessi archivi. | Fixture indipendenti di interoperabilità OpenSSH; autenticazione con password/chiave/agente; mancata corrispondenza della chiave host; trasferimento Unicode/binario; canali paralleli; backpressure; trasferimento interrotto; dismissione dei tunnel; nessuna perdita di processi, descrittori o segreti. I controlli sui confini delle dipendenze distinguono gli import diretti dalle voci transitive del lockfile. Riprodurre le segnalazioni upstream rilevanti e documentare le mitigazioni. | G00; G02 prima dell'attivazione della flotta |
| G04 — Policy di accesso condivisa | Completare nello strato di policy condiviso le concessioni con ambito su risorsa, i ruoli personalizzati, il diniego esplicito, i limiti di delega, la revoca delle sessioni e la sospensione degli account. Separare le identità umane, di servizio e di agente; le credenziali macchina privilegiate non possono trasformarsi in deleghe utente. Progettare MFA/SSO come adattatori di identità opzionali con registrazione e ripristino testati. | Medesima matrice consenti/nega tramite HTTP, Netron, CLI e Console; isolamento tra progetti; revoca in tempo reale; test di escalation dei privilegi e sessioni obsolete; test di integrazione delle applicazioni. | G01 |
| G05 — Transazione di rilascio | Individuare tutti i workspace pubblicabili; validare export e ordinamento delle dipendenze. Rendere la simulazione (dry-run) di sola lettura, i tag di prerelease corretti, le modifiche Git circoscritte, il push dei tag esatto e la pubblicazione parziale riprendibile senza sovrascrivere le versioni pubblicate. Ripristinare i punti di ingresso di pubblicazione mancanti. | Registry sandbox e remote Git a copertura di pubblicazione interrotta, versione esistente, tag divergente, albero di lavoro sporco, riesecuzione e prerelease; l'inventario dei pacchetti non presenta omissioni. La pubblicazione resta un'azione separata dell'operatore. | G00 |
| G06 — Integrazione del registry | Rilasciare artefatti Xec/Kysera verificati, consumare le versioni del registry nei manifest di Omnitron e delle applicazioni e rimuovere i percorsi fratelli (sibling) e gli override vendor in fase di rilascio. Preservare i workspace di sviluppo intenzionali come modalità esplicita. Mantenere le migrazioni accessibili tramite la facade di Omnitron. | Installazione, build e test puliti da tarball con repository fratelli non disponibili; manifest e lockfile coerenti; verifiche di chiusura a runtime e migrazione per ogni applicazione. | G03, G04, G05 |
| G07 — Gate di qualità obbligatori | Correggere errori di lint/tipi, fixture obsolete e comandi di test che mascherano i fallimenti. Richiedere in CI controlli su lint, compilatore, test unitari/di integrazione/di sicurezza significativi, export dei pacchetti, documentazione e installazione pulita. Isolare le fixture di servizio e preservare l'errore originale durante la pulizia. | I test rossi fanno fallire la CI; le fixture obbligatorie non disponibili falliscono in modo chiaro; la matrice Node/piattaforme supportata supera i controlli; il sito web compila con verifiche su link e contenuti. | G01–G06; estendere per ogni gate successivo |
| G08 — Diagnostica durevole | Completare conferme di log/metriche/audit, code limitate, segnalazione dei guasti e budget delle query. Preservare timestamp esatti e confini multiriga, identità di deduplicazione e lacune storiche esplicite. Aggiungere cursori riprendibili e un adattatore di notifica Titan con consegna durevole, tentativi ripetuti e visibilità delle dead-letter. | Test di crash, timeout, replay e carico; riconciliazione dalla sorgente al database; comportamento limitato di memoria e archiviazione; codici diagnostici identici tra CLI e Console. Gli effetti sensibili dispongono di evidenze di audit durevoli oppure vengono rifiutati. | G01, G02, G04 |
| G09 — Topologia canonica | Completare i modelli di ambiente, allocazione, binding delle risorse e route, inclusi contratti di servizio Docker/bare-metal/multi-nodo e isolati tra progetti. Estendere l'editor di topologia e il modello di lettura esistenti; non introdurre un registro di progetto parallelo. | Configurazione portabile round-trip; titolarità priva di ambiguità; archi di dipendenza da evidenze dichiarate e osservate; distinzione tra evidenze obsolete e mancanti; editor accessibile sia su schermi stretti sia su schermi ampi. | G02, G04, G08 |
| G10 — Operazioni durevoli e ripristino | Riutilizzare un unico ciclo di vita persistito di pianificazione/ammissione/esecuzione/verifica per deployment, migrazione, sostituzione e scaling. Aggiungere fencing dell'incarnazione del nodo, prenotazioni di capacità, domini di guasto, pool di riserva, budget di readiness e compensazione. Il ripristino stateful richiede un contratto di dati e fencing specifico per provider. | Crash del controller a ogni transizione; consegna duplicata; perdita del nodo; capacità esaurita; owner obsoleto; sostituzione stateless sicura; esercitazioni di ripristino stateful e rollback specifiche per provider. Nessun replay cieco né failover automatico dei dati. | G01, G02, G08, G09 |
| G11 — Automazione Xec | Archiviare revisioni eseguibili e input immutabili, esporre validazione/avanzamento/output e aggiungere pianificazione durevole e ammissione tramite webhook. Separare il lavoro riavviabile dagli effetti che richiedono riconciliazione. L'esecuzione non attendibile utilizza un reale confine di isolamento con budget per risorse e segreti. | Parità tra CLI e Console; rifiuto di artefatti manomessi; comportamento di annullamento/riavvio; deduplicazione dei trigger; confini contro l'evasione dalla sandbox; consumo limitato di output e risorse. | G03, G04, G08, G10 |
| G12 — Adattatori per agenti | Gli adattatori opzionali per SDK di provider usano le stesse identità delegate e gli stessi contratti operativi revisionati. Supportare l'analisi di log, metriche, topologia e avvisi prima dell'esecuzione privilegiata. Risolvere l'autenticazione tramite abbonamento/API dai contratti dei provider supportati, senza ereditare token di amministratore. | Applicazione lato server dei limiti per strumento, risorsa, tempo e budget; le concessioni revocate bloccano gli effetti successivi; approvazione esatta del piano; audit riproducibile; nessun bypass arbitrario del terminale. | G04, G08, G10, G11 |
| G13 — File e terminale | Preservare il modello a doppio/multipannello aggiungendo stream di trasferimento Netron efficienti, copie nodo-nodo riprendibili, controlli di conflitto/versione, anteprime limitate e modifica sicura. Completare il feedback sul ciclo di vita SSH e il ripristino/ricollegamento di sessione esplicitamente autorizzato. | Copia e modifica su nodo reale con cambi di permessi, annullamento, riconnessione, trasferimento parziale e modifica concorrente; test di evasione su percorsi/symlink; titolarità e scadenza della sessione; verifica da tastiera e su formati mobile. | G03, G04, G08 |
| G14 — Coerenza di prodotto della Console | Applicare un unico modello di interazione Prism a navigazione, tabelle, filtri, menu, finestre di dialogo, log, topologia, metriche, file e SSH. Conferma immediata, avanzamento dell'operazione, riprova/annulla ed errori azionabili condividono lo stato del backend. Circoscrivere i comandi da tastiera senza intrappolare il focus; rendere facilmente scopribili le scorciatoie. Ridurre i bundle iniziali per confini di capacità. | Flussi browser per amministratore/operatore/visore/ambito personalizzato, uso esclusivo da tastiera, ripristino del focus, etichette per screen reader, viewport stretti/ampi, riconnessione e operazioni lente o in errore; budget misurati di bundle e rendering. | G02, G04, G08–G13 |
| G15 — Accettazione coordinata | Compilare candidati sigillati, verificare espansione delle migrazioni e rollback, attivare il backend senza cambiare gli owner delle applicazioni ove possibile, quindi validare applicazioni e interfacce pubbliche. Pubblicare documentazione completa di pacchetti/API/operazioni e note di rilascio indicando con precisione i limiti residui. | Suite completa con installazione pulita, build del sito web, verifiche di ruoli/SSH/file/deploy tramite CLI e Console reali, identità delle applicazioni stabili, riconciliazione di replica e ricevute, artefatti di sperimentazione protetti invariati. | G00–G14 |

G05 può essere preparato mentre non ci sono modifiche runtime attive in sospeso. G07 cresce con ogni
gate implementato; non viene rimandato alla fine. L'avanzamento procede tramite commit piccoli e
revisionabili. Le versioni dei pacchetti diventano candidate al rilascio solo dopo che il loro
runtime, i tipi pubblici e gli artefatti impacchettati superano gli stessi contratti. La compatibilità dell'SDK
richiede inoltre l'aggiornamento e il rollback di un'applicazione tramite lo stesso owner residente,
inclusa un'installazione di sviluppo il cui percorso di bootstrap resta invariato. Registrare
la capacità dell'owner `applicationRuntimeResolution: 1` separatamente dalla versione del backend.
L'avvio di un nuovo owner e gli import in una shell nuova non qualificano tale transizione.

## Contratto di attivazione e rollback {#activation-and-rollback-contract}

Ogni record di attivazione indica il digest corrente e quello candidato, i processi interessati,
le modifiche a configurazione/schema, i comandi esatti, la scadenza di readiness, i probe di accettazione,
la condizione di attivazione del rollback e i comandi di rollback. Eseguire i backup prima del cambio e verificare
l'artefatto di rollback prima di richiedere una pausa. Non trattare un passaggio di consegne del solo backend come
autorizzazione a sostituire un owner di esecuzione o a riavviare le applicazioni.

Le modifiche additive compatibili allo schema restano attive durante il rollback del binario; un rollback
distruttivo dello schema richiede una decisione separata di recupero dei dati. Verificare i binari vecchi
e nuovi supportati rispetto allo schema espanso. Per le modifiche al ciclo di vita remoto, mantenere
disponibili l'osservazione e il ripristino anche se un nodo non riesce a confermare un effetto.

Il record di rilascio deve distinguere tra fallimenti, attesa della readiness di dominio ed
evidenze non disponibili. Non deve dichiarare il successo a partire da un indicatore verde di processo,
nascondere un avviso abbassandone la soglia o dedurre che un processo irraggiungibile si sia
arrestato. Le identità degli esperimenti esistenti e le lacune storiche restano intatte.

### Distribuire un gruppo di modifiche {#roll-out-a-group-of-changes}

Selezionare un commit sorgente pulito per il batch e attenderne l'esecuzione in CI. Compilare per
ciascun sistema operativo, architettura e runtime Node di destinazione. Registrare separatamente le revisioni correnti
di backend, owner di processo e Console, insieme all'identità e allo stato di salute
delle applicazioni. Un passaggio di consegne del backend può far avanzare il controller mentre l'owner
esistente continua a eseguire le applicazioni.

Aggiornare prima un nodo di test. Prima di passare al nodo successivo, verificare rispetto alla baseline
le RPC autenticate, l'avanzamento delle conferme di replica, la consegna di un nuovo record di log e
lo stato di salute delle applicazioni. Su un controller che serve la Console,
verificare anche la versione degli asset pubblicati ed esercitare l'interfaccia utente interessata. Se una nuova
funzionalità richiede un owner diverso o il riavvio della Console, documentarne i processi interessati,
i criteri di arresto, l'artefatto di rollback e il budget di ripristino prima di aprire
quella finestra operativa. Registrare l'ultima revisione accettata per ciascun componente e nodo.

## Contratto di documentazione {#documentation-contract}

Aggiornate la documentazione del livello proprietario insieme al codice: Xec per l'esecuzione,
Kysera per le primitive di database, Titan per l'integrazione riutilizzabile, Omnitron per
le operazioni e la Console, e i repository applicativi per il comportamento specifico di dominio.
Fornite prima un breve percorso funzionante, poi la configurazione, la semantica di guasto/ripristino,
i permessi e gli esempi. La documentazione pubblica del framework usa progetti di esempio
generici; i dettagli di deployment privati appartengono alle evidenze operative esterne al pacchetto.

L'architettura dettagliata rimane in [Control plane resiliente](./resilient-control-plane.md).
Questo piano fornisce l'ordine di rilascio e i gate di accettazione, non un'architettura alternativa.


## Evidenze dell'implementazione attuale {#current-implementation-evidence}

La CI confronta gli artefatti di rilascio provenienti da due checkout indipendenti. Omnitron 0.4.43
utilizza i contratti pubblicati di Xec `^0.13.10` per l'ispezione e la terminazione durevole delle
risorse di esecuzione, la produzione di rilasci conservati e l'API separata `@xec-sh/ssh`.
Il lockfile di cui è stato eseguito il commit registra le versioni risolte e l'integrità. La preparazione
del rilascio verifica sia le dichiarazioni sia le versioni installate prima di modificare le
versioni o eseguire la build. La qualificazione verifica gli archivi effettivi e il grafo delle
dipendenze installato; la ricevuta di un rilascio precedente non qualifica un candidato
modificato. Il percorso di distribuzione npm è:

1. Pubblicare e verificare i pacchetti Xec che forniscono tali contratti.
2. Generare il lockfile reale del registry e verificare un'installazione congelata di Omnitron.
   Gli alias sorgente usati nei test isolati non soddisfano questo gate.
3. Preparare il batch di archivi sigillati di Omnitron e verificarne gli esatti consumer npm.
   Pubblicare solo dopo la conferma dell'accettazione, della pulizia e delle ricevute canoniche.
4. Qualificare i consumer della documentazione rispetto alle versioni pubblicate di Lumen e Prism.

Prima di aggiornare un runtime gestito, completate separatamente il confronto indipendente
delle build, la CI e la transizione/rollback nativi sulle versioni di Node selezionate.
Riutilizzate le evidenze solo tramite il contratto verificato di identità degli input della ricetta,
quindi applicate il piano di transizione e rollback revisionato dell'installazione. La qualificazione
può essere eseguita in parallelo alla distribuzione npm; la pubblicazione non certifica il suo superamento.

Questi sono requisiti di dipendenza e di accettazione, non un'attestazione dal vivo che un
candidato selezionato sia pubblicato, qualificato per modifiche al runtime o attivo.

Eseguite `pnpm audit --audit-level low` per controllare le dipendenze di runtime e di sviluppo,
e `pnpm check:packages` per verificare ogni esportazione pubblica all'interno degli archivi impacchettati.
La CI e la preparazione del rilascio installano inoltre gli archivi effettivi in un consumer npm
indipendente e ne verificano le dipendenze di produzione: gli override del workspace non proteggono
un consumer pubblicato. KB pubblica il proprio albero delle dipendenze di estrazione testato usando le
standard bundled dependencies di npm. L'ammissione del framework controlla l'identità, i file e gli
archi di dipendenza dichiarati di ogni pacchetto incluso, sia nell'installazione npm sia dopo la
materializzazione del grafo applicativo portabile. Bundle non dichiarati, file alterati, dipendenze
mancanti e collegamenti negli archivi restano motivo di rifiuto.
Ogni target necessita comunque della propria identità di runtime, evidenza di avvio e registro di rollout.

G09 e G14 includono una verifica su Chromium del componente di topologia di produzione e del
relativo routing worker. Eseguite `pnpm --filter @omnitron/console test:browser` dopo aver installato
Playwright Chromium. La fixture esercita i servizi condivisi a 320, 768 e 1440 pixel
CSS. Tutti i collegamenti dichiarati devono essere renderizzati, i limiti del pannello e dell'inspector devono rientrare nello spazio disponibile e
le posizioni modificate tramite puntatore o tastiera devono sopravvivere al ricaricamento. Su un'installazione
in esecuzione, confrontate inoltre il numero di collegamenti renderizzati con l'inventario e aprite
una connessione per ispezionarne le evidenze. Consultate i [controlli della topologia](./console.md#topology).

Per la [vista di sistema](./console.md#system), leggete uno snapshot aggiornato su ciascun nodo
che invia segnalazioni, quindi confrontate il suo hostname e il PID del demone con lo stesso target
selezionato tramite il controller nella CLI e nella Console. La CI verifica che un'identità macchina
possa segnalare il proprio host e non possa utilizzare il metodo esposto all'utente per inoltrare una richiesta a un terzo nodo.

I test di accettazione HTTP del demone esercitano liveness e readiness pubbliche, gli errori di autenticazione per le cinque Health RPC dettagliate e l'accesso in lettura per utenti umani e macchine. I test di replica usano un peer TCP reale che espone una outbox non protetta e verificano che il controller lo rifiuti. La conferma riservata alle macchine e la riconciliazione amministrativa dispongono di test separati. I test di ripristino del WAL includono conferme perse, risposte parziali, errori disco ed espulsione per raggiungimento della capacità.

G05 utilizza le operazioni di rilascio di Xec per il rilevamento del workspace, la
preparazione di archivi immutabili, la verifica dei tag e la riconciliazione del registry. La CI simula
una pubblicazione interrotta, una ripresa, un digest in conflitto, un canale RC e un
tag non correlato su endpoint Git e npm isolati. Consultate la
[procedura di rilascio per i maintainer](../community/contributing.md#release-process).

G01 e G02 implementano l'ammissione firmata del destinatario per gli arresti degli stack gestiti e il ripristino dei rilasci applicativi conservati. PostgreSQL
identifica il leader attuale e SQLite conserva l'epoca più alta di ciascun destinatario.
Il test di takeover trasferisce la leadership dopo il passaggio applicativo e verifica che
il controller precedente non possa dismettere l'infrastruttura, neppure dopo aver ricreato il
destinatario. I metodi del protocollo nodo richiedono un'identità macchina. Il trasferimento della
leadership richiede un amministratore. CLI e Console mostrano il nodo, l'epoca e l'esito della ricevuta.
L'accettazione del ripristino trasferisce un lease PostgreSQL reale tra avvii applicativi consecutivi e controlla che il vecchio controller non possa inviare quello successivo. I test dell'owner esercitano processi reali ed evidenze di rilascio. L'attivazione della flotta e l'accettazione end-to-end dal vivo sono gate separati. Le allocazioni precedenti
richiedono evidenze esplicite di proprietà. Provisioning, routing e ripristino stateful
necessitano ancora di fencing specifico per operazione.

Il candidato Xec 0.13 di G03 sposta l'implementazione del protocollo in `@xec-sh/ssh`.
Si tratta di un fork proprietario derivato da `ssh2`, con l'attribuzione MIT originale;
non è un protocollo SSH inventato ex novo. Il pacchetto gestisce autenticazione,
verifica dell'host, canali, SFTP, forwarding e lease di connessione. Core gestisce
l'adattamento dell'esecuzione e mappa i guasti remoti nel proprio contratto comune di esito.
Le applicazioni SSH dirette importano il pacchetto condiviso; l'automazione di Omnitron usa
l'adapter di Core e il suo driver di terminale usa `SSHClient`.

La policy di trust e autenticazione fa parte dell'identità della connessione. Una
connessione in pool rivalida il trust prima di un nuovo prestito; un rifiuto del trust impedisce
nuovo lavoro senza terminare silenziosamente un altro lease attivo. Il controllo rigoroso dell'host
è l'impostazione predefinita. Comandi, listener inoltrati e trasferimenti mantengono i propri
limiti di richiesta e la propria cancellazione. Dopo l'invio di un comando, la perdita del trasporto
può lasciarne sconosciuto l'esito; la cancellazione non è prova che il processo remoto
si sia arrestato e non autorizza mai il replay automatico. I tunnel attivi mantengono i propri lease
attraverso le scadenze di inattività e di durata massima. La pulizia normale riprende dopo il rilascio, e
gli errori di pulizia restano osservabili per l'owner.

I test del pacchetto su peer indipendente e artefatti installati coprono pacchetti
malformati, overflow della finestra di ricezione, scritture bufferizzate durante la chiusura del canale,
scritture ChaCha annidate, gestione di risposta e chiusura SFTP, autenticazione, trust della chiave host
e pulizia limitata. Il successo dei test sui sorgenti costituisce un'evidenza per quegli input sorgente;
non stabilisce l'accettazione dei futuri archivi npm. G03 e G06 richiedono
gli stessi test e import pubblici da parte dei consumer rispetto alla chiusura selezionata dei pacchetti Core/SSH,
senza alcun alias sorgente fratello che supplisca a un contratto mancante. Dopo
l'attivazione, registrate la versione in esecuzione e ripetete le verifiche di ruolo, chiave host e
sessione tramite CLI e Console sui nodi target.
