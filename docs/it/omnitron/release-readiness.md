---
id: "it/omnitron/release-readiness"
slug: "/it/docs/omnitron/release-readiness"
title: "Idoneità al rilascio"
description: "Piano ordinato di implementazione e accettazione per control plane, esecuzione, sicurezza, Console e integrazioni dei pacchetti."
locale: "it"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Idoneità al rilascio {#release-readiness}

Questa pagina definisce i gate di implementazione e accettazione. Non è un report
dello stato di rilascio in tempo reale. Ogni gate richiede codice, test avversariali,
documentazione e verifica dei pacchetti. L'attivazione di un'installazione necessita di
una propria registrazione revisionata. Traccia **implementato**, **verificato** e
**attivato** separatamente: un test superato sul codice sorgente non dimostra che il
parco macchine in esecuzione abbia ricevuto una correzione. Usa la ricevuta di
qualificazione del candidato e lo stato di ciascuna installazione per prendere queste
decisioni.

L'ambito include i blocchi di rilascio noti e le limitazioni di prodotto già
individuate. Non rinviare silenziosamente una voce rinominandola come funzionalità
di roadmap. Se una dipendenza esterna impedisce il completamento, registra la
dipendenza esatta e mantieni la funzionalità non disponibile o esplicitamente limitata
finché i suoi criteri di accettazione non vengono superati.

## Qualificazione npm finale {#final-npm-qualification}

Congela un commit sorgente e prepara il relativo batch esatto di archivi. Verifica le
ricevute con `--status`. Riserva `--finish` al [publisher autorizzato](../community/contributing.md#release-process)
sul registro di Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

La preparazione compila e impacchetta una sola volta, poi conserva gli archivi prima
di verificare tre consumer npm indipendenti: il runtime minimo, tutti i pacchetti
pubblici insieme e Lumen da solo. Ciascuno verifica le identità degli archivi
installati ed esegue un audit; il consumer Lumen controlla anche il comportamento
SSR, MCP e nel browser. `release.json` viene scritto solo dopo il successo
dell'accettazione e della pulizia. Un consumer rifiutato può ritentare l'accettazione
contro lo stesso producer e gli stessi byte di archivio; input modificati o archivi
danneggiati rifiutano il riutilizzo.

`--status` e la pubblicazione verificano l'inventario degli archivi accettati, le
ricevute canoniche di producer e accettazione, il commit sorgente, la ricetta, la
policy e il lockfile delle dipendenze. La pubblicazione non ripete build, verifiche
dei consumer o hashing dell'albero di runtime. Il processo di pubblicazione può usare
una versione di Node o un ambiente diversi rispetto al producer registrato.
Accettazione mancante, pulizia incompleta o evidenze modificate bloccano la
pubblicazione.

La qualificazione del runtime è un'operazione separata:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparazione accettata come prima build pulita, esegue una seconda build
indipendente e richiede CI più transizione/rollback nativi sulle versioni di Node
configurate. Confronto, CI e qualificazione nativa vengono eseguiti in parallelo e
conservano le proprie evidenze di fase. Una fase fallita o non disponibile rimane
fallita o non disponibile; l'accettazione npm non la sostituisce. Gli aggiornamenti
gestiti del runtime richiedono questa qualificazione. La qualificazione completa del
runtime non è un prerequisito per la pubblicazione npm.

L'accettazione del runtime copre anche il contratto di ammissione dell'installazione
di destinazione:

1. L'ammissione di un rilascio remoto utilizza il protocollo verificato dell'owner
   residente e il target Node esatto che quell'installazione userà. Un'applicazione
   congelata possiede il proprio SDK; l'uguaglianza con il commit Git dell'owner non è
   un contratto di compatibilità. Identità mancante, protocollo dell'owner non
   supportato, una chiusura incompleta o un target diverso devono rifiutare la
   consegna. Vedi [ammissione dei rilasci](./releases.md).
2. I controlli di compilatore e linter coprono il codice di produzione e tutte le
   fixture di test. I test server di Omnitron ereditano le opzioni backend rigorose;
   i test della Console usano la sua configurazione browser. Entrambi rientrano nel
   normale typecheck del workspace.
3. La qualificazione nativa consegna un'applicazione compilata con l'SDK candidato
   attraverso il precedente execution owner, ne verifica il grafo privato delle
   dipendenze, riutilizza l'installazione verificata e ripristina l'applicazione
   conservata. Una versione corrispondente del controller da sola non è prova di
   compatibilità dell'applicazione. Registra l'accettazione di CLI e Console
   separatamente dalle fixture isolate.

Non riutilizzare un risultato positivo di un commit precedente come prova per quello
selezionato. Preparazione e pubblicazione non attivano il parco macchine. Qualsiasi
pausa live richiesta necessita prima di un piano esplicito di transizione, verifica e
rollback.

Per un'esportazione SDK da parte di un maintainer, esegui il gate di riproducibilità
dal repository sorgente:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Questo comando autonomo esegue la normale installazione congelata e la build completa
in due checkout indipendenti, poi confronta sia il runtime sigillato sia ogni
archivio di pacchetto normalizzato. Un output riuscito contiene `runtime/`,
`sdk/framework-manifest.json`, gli archivi SDK e `QUALIFICATION.json`. Considera la
ricevuta di qualificazione come marcatore di completamento; una directory parziale non
è un'esportazione accettata. Senza `--revision`, il commit selezionato è `HEAD`.

Il [flusso di rilascio dei maintainer](../community/contributing.md#release-process)
riutilizza la preparazione accettata come prima build di riproducibilità, mentre il
comando autonomo realizza entrambe da zero. Esporta dagli archivi verificati. Uno
stato Git pulito non rende canonica una directory di build esistente: la
pubblicazione della Console conserva gli asset con hash precedenti così che le schede
aperte possano continuare a caricare i propri chunk. Quelle generazioni servite non
appartengono a un nuovo archivio SDK. Non sostituire gli archivi di preparazione
sigillati con un pack successivo di un checkout di lavoro.

## Invarianti {#invariants}

- Un progetto possiede più ambienti/stack; un'allocazione identifica il proprio
  progetto, stack, workload, revisione e incarnazione del nodo. I nomi visualizzati e
  gli indirizzi di rete non stabiliscono la proprietà.
- Kysera possiede le primitive di database e il meccanismo di migrazione; Titan
  fornisce ciclo di vita riutilizzabile, policy, contratti e integrazione; Omnitron
  possiede l'intento infrastrutturale e le operazioni. Xec possiede esecuzione e SSH;
  Prism possiede l'interazione riutilizzabile.
- CLI, Console e agenti usano gli stessi contratti server, permessi, journal delle
  operazioni e motivi diagnostici. I client non decidono mai se un'operazione è
  sicura.
- Ogni mutazione viene ammessa rispetto all'autorità corrente e alle risorse esatte.
  Un timeout indica un esito sconosciuto fino alla riconciliazione, non un successo e
  non il permesso di ripetere l'operazione.
- Applicazioni in esecuzione, esperimenti fissati, dati ed evidenze storiche
  sopravvivono agli aggiornamenti di sviluppo e del backend. La sostituzione del
  process-owner richiede un piano revisionato di pausa e rollback. Le build sorgente
  usano output isolati.
- Le funzionalità opzionali rimangono importabili in modo indipendente. Un daemon di
  base non richiede un SDK per agenti, un editor browser, un account cloud o un
  servizio di consenso.

## Gate di rilascio ordinati {#ordered-delivery-gates}

| Gate | Confine implementativo e architetturale | Evidenza di accettazione | Dipende da |
| --- | --- | --- | --- |
| G00 — Baseline | Inventariare revisioni dei sorgenti, artefatti attivi, owner, PID e orari di avvio delle applicazioni, schema del database, ricevute di replica e ambiente di sperimentazione fissato. Predisporre un ambiente di test isolato e ripetibile e fixture di guasto. | Inventario prima/dopo, artefatti di rollback immutabili, nessuna sostituzione di dipendenze attive durante lo sviluppo. | — |
| G01 — Autorità del cluster | Rimuovere l'autorità di elezione anonima; associare l'identità della macchina alle operazioni consentite. Sostituire le assunzioni volatili sulla leadership con un coordinamento durevole, una semantica esplicita dei guasti e il fencing. Rifiutare la pubblicazione di rete non sicura con credenziali di amministratore predefinite. Specificare esattamente quale disponibilità di database/coordinamento richiede il cluster. | Test su identità falsificata, replay, epoca obsoleta, riavvio, controller concorrenti, partizione, perdita del database e risposta ritardata. Nessuna leadership o effetto è ammesso in caso di autorità incerta. | G00 |
| G02 — Ciclo di vita dello stack | Arresto confermato dal nodo con titolarità esatta di progetto/stack/allocazione, serializzazione e identità durevole dell'operazione. Preservare l'osservazione remota e l'infrastruttura in caso di guasto parziale. Gestire nuovi tentativi, risposte perse, nodi irraggiungibili e identità di deployment legacy senza arrestare un altro stack. | Test multi-nodo con un nodo irraggiungibile, arresto fallito, incarnazione obsoleta, riavvio del controller e richiesta ripetuta. CLI e Console concordano sugli esiti arrestato, parziale e sconosciuto. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detiene l'implementazione revisionata del protocollo derivata da `ssh2`, la relativa attribuzione MIT, i contratti client, SFTP e i lease di connessione. Xec Core adatta tale pacchetto all'esecuzione dei comandi; le applicazioni non aggiungono un altro client SSH o una diversa policy di protocollo. Verificare i difetti upstream e il fork gestito internamente; verificare trust, streaming, PTY/resize, forwarding, cancellazione e deadline. I tipi pubblici e il protocollo devono installarsi e funzionare dagli stessi archivi. | Fixture indipendenti di interoperabilità OpenSSH; autenticazione tramite password/chiave/agente; mancata corrispondenza della chiave host; trasferimento Unicode/binario; canali paralleli; backpressure; trasferimento interrotto; chiusura dei tunnel; nessun leak di processi, descrittori o segreti. I controlli sui confini delle dipendenze distinguono gli import diretti dalle voci transitive del lockfile. Riprodurre le segnalazioni upstream pertinenti e documentare le mitigazioni. | G00; G02 prima dell'attivazione sulla flotta |
| G04 — Policy di accesso condivisa | Completare nello strato di policy condiviso le autorizzazioni con ambito per risorsa, i ruoli personalizzati, il diniego esplicito, i limiti massimi di delega, la revoca delle sessioni e la sospensione degli account. Separare le identità umane, di servizio e di agente; le credenziali macchina privilegiate non possono trasformarsi in deleghe utente. Progettare MFA/SSO come adattatori di identità opzionali con registrazione e ripristino testati. | Stessa matrice consenti/nega tramite HTTP, Netron, CLI e Console; isolamento tra progetti; revoca in tempo reale; test di escalation dei privilegi e sessioni obsolete; test di integrazione delle applicazioni. | G01 |
| G05 — Transazione di rilascio | Rilevare tutti i workspace pubblicabili; validare gli export e l'ordine delle dipendenze. Rendere il dry-run di sola lettura, corretti i tag di prerelease, circoscritte le modifiche git, esatto il push dei tag e riprendibile la pubblicazione parziale senza sovrascrivere le versioni già pubblicate. Riparare i punti di ingresso di pubblicazione mancanti. | Registry sandbox e remote git che coprano pubblicazione interrotta, versione esistente, tag divergente, albero di lavoro sporco, riesecuzione e prerelease; inventario dei pacchetti privo di omissioni. La pubblicazione rimane un'azione separata dell'operatore. | G00 |
| G06 — Integrazione con il registry | Rilasciare artefatti Xec/Kysera verificati, utilizzare le versioni del registry nei manifest di Omnitron e delle applicazioni e rimuovere i percorsi sibling e gli override vendor in fase di rilascio. Preservare i workspace di sviluppo intenzionali come modalità esplicita. Mantenere le migrazioni accessibili tramite la facade di Omnitron. | Installazione pulita, build e test da tarball con repository sibling non disponibili; manifest e lockfile coerenti; verifiche di chiusura a runtime e delle migrazioni per ogni applicazione. | G03, G04, G05 |
| G07 — Gate di qualità obbligatori | Correggere errori di lint/tipi, fixture obsolete e comandi di test che mascherano i fallimenti. Richiedere in CI controlli di lint, compilatore, test unitari/di integrazione/di sicurezza significativi, export dei pacchetti, documentazione e installazione pulita. Isolare le fixture di servizio e preservare l'errore originale durante la pulizia. | I test rossi fanno fallire la CI; le fixture richieste non disponibili falliscono in modo chiaro; la matrice Node/piattaforme supportata viene superata; la build del sito web supera i controlli su link e contenuti. | G01–G06; estendere per ogni gate successivo |
| G08 — Diagnostica durevole | Completare le conferme di log/metriche/audit, code limitate, segnalazione dei guasti e budget delle query. Preservare timestamp esatti, confini multilinea, identità di deduplicazione e lacune storiche esplicite. Aggiungere cursori riprendibili e un adattatore di notifica Titan con consegna durevole, nuovi tentativi e visibilità delle dead-letter. | Test di crash/timeout/replay/carico, riconciliazione dalla sorgente al database, consumo limitato di memoria e archiviazione, codici diagnostici identici in CLI e Console. Gli effetti sensibili dispongono di evidenza di audit durevole oppure vengono rifiutati. | G01, G02, G04 |
| G09 — Topologia canonica | Completare i modelli di ambiente, allocazione, binding delle risorse e instradamento, inclusi contratti di servizio Docker/bare-metal/multi-nodo e isolati tra progetti. Estendere l'editor di topologia e il read model esistenti; non introdurre un registro di progetti parallelo. | Configurazione portabile con round-trip completo; titolarità univoca; archi di dipendenza derivati da evidenze dichiarate e osservate; distinzione tra evidenze obsolete e mancanti; editor accessibile su schermi stretti e ampi. | G02, G04, G08 |
| G10 — Operazioni durevoli e ripristino | Riutilizzare un unico ciclo di vita persistito di pianificazione/ammissione/esecuzione/verifica per deployment, migrazione, sostituzione e scaling. Aggiungere fencing per incarnazione del nodo, prenotazioni di capacità, domini di guasto, pool di riserva, budget di readiness e compensazione. Il ripristino stateful richiede un contratto di dati e fencing specifico per provider. | Crash del controller a ogni transizione; consegna duplicata; perdita del nodo; capacità esaurita; owner obsoleto; sostituzione stateless sicura; esercitazioni di ripristino stateful e rollback specifiche per provider. Nessun replay cieco né failover automatico dei dati. | G01, G02, G08, G09 |
| G11 — Automazione Xec | Archiviare revisioni eseguibili e input immutabili, esporre validazione/avanzamento/output e aggiungere pianificazione durevole e ammissione dei webhook. Separare il lavoro riavviabile dagli effetti che richiedono riconciliazione. L'esecuzione non attendibile utilizza un effettivo confine di isolamento con budget per risorse e segreti. | Parità tra CLI e Console; rifiuto di artefatti manomessi; comportamento di annullamento/riavvio; deduplicazione dei trigger; confini di evasione dalla sandbox; output e consumo di risorse limitati. | G03, G04, G08, G10 |
| G12 — Adattatori per agenti | Gli adattatori opzionali per SDK dei provider utilizzano le stesse identità delegate e gli stessi contratti operativi revisionati. Supportare l'analisi di log, metriche, topologia e avvisi prima dell'esecuzione privilegiata. Risolvere l'autenticazione via abbonamento/API dai contratti dei provider supportati, senza ereditare token di amministratore. | Applicazione lato server dei limiti per strumento, risorsa, tempo e budget; le autorizzazioni revocate bloccano gli effetti successivi; approvazione esatta del piano; audit riproducibile; nessun bypass arbitrario del terminale. | G04, G08, G10, G11 |
| G13 — File e terminale | Preservare il modello a pannello doppio/multiplo aggiungendo flussi di trasferimento Netron efficienti, copie da nodo a nodo riprendibili, controlli di conflitto/versione, anteprime limitate e modifica sicura. Completare il feedback del ciclo di vita SSH e il ripristino/riaggancio della sessione esplicitamente autorizzato. | Copia/modifica su nodi reali con cambio permessi, annullamento, riconnessione, trasferimento parziale e modifica concorrente; test di evasione tramite percorsi/symlink; titolarità e scadenza della sessione; verifica da tastiera e su schermi mobili. | G03, G04, G08 |
| G14 — Coerenza di prodotto della Console | Applicare un unico modello di interazione Prism a navigazione, tabelle, filtri, menu, finestre di dialogo, log, topologia, metriche, file e SSH. Conferma immediata, avanzamento dell'operazione, riprova/annulla ed errori azionabili condividono lo stato del backend. Circoscrivere i comandi da tastiera senza intrappolare il focus; esporre scorciatoie facilmente individuabili. Ridurre i bundle iniziali per confini di capacità. | Flussi browser per amministratore/operatore/osservatore/ambito personalizzato, uso esclusivo da tastiera, ripristino del focus, etichette per screen reader, viewport stretti/ampi, riconnessione e operazioni lente o fallite; budget misurati di bundle e rendering. | G02, G04, G08–G13 |
| G15 — Accettazione coordinata | Compilare candidati sigillati, verificare espansione delle migrazioni e rollback, attivare il backend senza cambiare gli owner delle applicazioni ove possibile, quindi validare applicazioni e interfacce pubbliche. Pubblicare la documentazione completa di pacchetti/API/operazioni e le note di rilascio indicando esattamente i limiti residui. | Suite completa su installazione pulita, build del sito web, controlli di ruoli/SSH/file/deploy tramite CLI e Console reali, identità delle app stabili, riconciliazione di replica e ricevute, artefatti protetti degli esperimenti invariati. | G00–G14 |

G05 può essere preparato mentre non ci sono modifiche attive a runtime in sospeso. G07 cresce con ogni
gate implementato; non viene rimandato alla fine. L'avanzamento procede tramite commit piccoli
e revisionabili. Le versioni dei pacchetti diventano candidati al rilascio solo dopo che il loro
runtime, i tipi pubblici e gli artefatti impacchettati superano gli stessi contratti. La compatibilità SDK
richiede anche un aggiornamento dell'applicazione e un rollback attraverso lo stesso owner residente,
inclusa un'installazione di sviluppo il cui percorso di bootstrap resta invariato. Registrare
la capacità dell'owner `applicationRuntimeResolution: 1` separatamente dalla versione del backend.
L'avvio di un nuovo owner e gli import da una shell nuova non qualificano tale transizione.

## Contratto di attivazione e rollback {#activation-and-rollback-contract}

Ogni record di attivazione specifica i digest corrente e candidato, i processi interessati,
le modifiche a configurazione e schema, i comandi esatti, la scadenza di readiness, i probe di accettazione,
il trigger di rollback e i comandi di rollback. Eseguire i backup prima della commutazione e verificare
l'artefatto di rollback prima di richiedere una pausa. Non considerare un passaggio di consegne solo del backend come
autorizzazione a sostituire un execution owner o a riavviare le applicazioni.

Le modifiche additive compatibili allo schema rimangono attive durante il rollback del binario; il rollback distruttivo
dello schema richiede una decisione separata di ripristino dei dati. Verificare i binari vecchi
e nuovi supportati rispetto allo schema espanso. Per le modifiche al ciclo di vita remoto, mantenere
disponibili l'osservazione e il ripristino anche se un nodo non riesce a confermare un effetto.

Il record di rilascio deve distinguere i guasti, l'attesa della readiness del dominio e
l'evidenza non disponibile. Non deve dichiarare il successo da un indicatore di processo verde,
nascondere un avviso indebolendone la soglia o dedurre che un processo irraggiungibile si sia
fermato. Le identità degli esperimenti esistenti e le lacune storiche rimangono intatte.

### Eseguire il rollout di un gruppo di modifiche {#roll-out-a-group-of-changes}

Selezionare un commit sorgente pulito per il batch e attendere l'esecuzione della relativa CI. Compilare per
ogni sistema operativo, architettura e runtime Node di destinazione. Registrare separatamente le revisioni correnti di backend,
process owner e Console, insieme all'identità e allo stato di salute dell'applicazione.
Un passaggio di consegne del backend può far avanzare il controller mentre l'owner
esistente continua a eseguire le applicazioni.

Aggiornare prima un nodo di test. Prima di passare al nodo successivo, verificare le chiamate RPC
autenticate, l'avanzamento delle conferme di replica, la consegna di un nuovo record di log e
lo stato di salute dell'applicazione rispetto alla baseline. Su un controller che serve Console,
verificare anche la versione pubblicata degli asset ed esercitare l'interfaccia utente interessata. Se una nuova
funzionalità richiede un owner diverso o un riavvio della Console, documentarne i processi
interessati, i criteri di arresto, l'artefatto di rollback e il budget di ripristino prima di aprire
quella finestra. Registrare l'ultima revisione accettata per ciascun componente e nodo.

## Contratto di documentazione {#documentation-contract}

Aggiorna la documentazione del livello proprietario insieme al codice: Xec per l'esecuzione,
Kysera per le primitive di database, Titan per l'integrazione riutilizzabile, Omnitron per
le operazioni e la Console, e i repository applicativi per il comportamento specifico del dominio.
Fornisci prima un breve percorso funzionante, poi configurazione, semantica di errore/ripristino,
permessi ed esempi. La documentazione pubblica del framework utilizza progetti di esempio
generici; i dettagli di deployment privati appartengono alle evidenze dell'operatore al di fuori del pacchetto.

L'architettura dettagliata rimane in [Piano di controllo resiliente](./resilient-control-plane.md).
Questo piano fornisce l'ordine di rilascio e i gate di accettazione, non un'architettura concorrente.


## Evidenze di implementazione attuali {#current-implementation-evidence}

La CI confronta gli artefatti di release da due checkout indipendenti. Omnitron 0.4.47
utilizza i contratti Xec `^0.13.11` pubblicati per l'ispezione e la terminazione durevoli
delle risorse di esecuzione, la produzione di release conservate e l'API separata `@xec-sh/ssh`
(con `scripts/ci/workspace-build.mjs` che verifica i grafi dei task Turbo e gli hash di input
ed Xec che valida le source map autonome all'interno degli archivi di release impacchettati).
Il lockfile committato registra le versioni risolte e l'integrità. La preparazione
della release controlla sia le dichiarazioni sia le versioni installate prima di modificare
le versioni o eseguire la build. La qualificazione verifica gli archivi effettivi e il grafo
delle dipendenze installato; la ricevuta di una release precedente non qualifica un candidato
modificato. Il percorso di distribuzione npm è:

1. Pubblicare e verificare i pacchetti Xec che forniscono tali contratti.
2. Generare il lockfile reale del registry e verificare un'installazione frozen di Omnitron.
   Gli alias dei sorgenti utilizzati nei test isolati non soddisfano questo gate.
3. Preparare il batch di archivi sigillati di Omnitron e verificarne gli esatti consumer npm.
   Pubblicare solo dopo la conferma dell'accettazione, della pulizia e delle ricevute canoniche.
4. Qualificare i consumer della documentazione rispetto alle versioni pubblicate di Lumen e Prism.

Prima di aggiornare un runtime gestito, completa separatamente il confronto indipendente
delle build, la CI e la transizione/il rollback nativi sulle versioni Node selezionate.
Riutilizza le evidenze solo tramite il contratto verificato di identità degli input della ricetta,
quindi applica il piano revisionato di transizione e rollback dell'installazione. La qualificazione
può essere eseguita in parallelo alla distribuzione npm; la pubblicazione non certifica che sia stata superata.

Questi sono requisiti di dipendenza e accettazione, non un'attestazione live che un candidato
selezionato sia pubblicato, qualificato per modifiche al runtime o attivo.

Esegui `pnpm audit --audit-level low` per controllare le dipendenze di runtime e di sviluppo,
e `pnpm check:packages` per verificare ogni export pubblico all'interno degli archivi impacchettati.
Inoltre, la CI e la preparazione della release installano gli archivi effettivi in un consumer
npm indipendente e verificano le relative dipendenze di produzione: gli override del workspace non proteggono
un consumer pubblicato. KB pubblica il proprio albero delle dipendenze di estrazione testato utilizzando
le bundled dependencies npm standard. L'ammissione del framework verifica l'identità, i file
e gli archi di dipendenza dichiarati di ogni pacchetto incluso, sia nell'installazione npm sia dopo la materializzazione
del grafo applicativo portabile. I bundle non dichiarati, i file alterati, le dipendenze mancanti
e i link negli archivi rimangono motivi di rifiuto.
Ogni target necessita comunque della propria identità di runtime, dell'evidenza di avvio e del record di rollout.

G09 e G14 includono una verifica Chromium del componente topologico di produzione e del relativo
worker di routing. Esegui `pnpm --filter @omnitron/console test:browser` dopo aver installato
Playwright Chromium. La fixture esercita i servizi condivisi a 320, 768 e 1440 pixel
CSS. Tutti i collegamenti dichiarati devono essere renderizzati, i limiti del pannello e dell'inspector devono adattarsi allo spazio disponibile e
le posizioni modificate tramite puntatore o tastiera devono persistere al ricaricamento. Su un'installazione
in esecuzione, confronta anche il numero di collegamenti renderizzati con l'inventario e apri
una connessione per ispezionarne le evidenze. Consulta i [controlli della topologia](./console.md#topology).

Per la [vista Sistema](./console.md#system), leggi uno snapshot recente su ciascun nodo
segnalante, quindi confronta il suo hostname e il PID del demone con lo stesso target selezionato tramite
il controller in CLI e Console. La CI verifica che un'identità macchina possa segnalare il proprio
host e non possa utilizzare il metodo rivolto all'utente per inoltrare una richiesta a un terzo nodo.

I test di accettazione HTTP del demone esercitano liveness e readiness pubbliche, gli errori di autenticazione per le cinque RPC Health dettagliate e l'accesso in lettura per utenti umani e macchine. I test di replica utilizzano un peer TCP reale che espone un'outbox non protetta e verificano che il controller lo rifiuti. La conferma riservata alle macchine e la riconciliazione amministrativa dispongono di test separati. I test di ripristino WAL includono conferme perse, risposte parziali, errori disco ed eviction per capacità.

G05 utilizza le operazioni di release di Xec per la scoperta del workspace, la preparazione
di archivi immutabili, la verifica dei tag e la riconciliazione del registry. La CI simula una
pubblicazione interrotta, una ripresa, un digest in conflitto, un canale RC e un
tag non correlato rispetto a endpoint Git e npm isolati. Consulta la
[procedura di release per i maintainer](../community/contributing.md#release-process).

G01 e G02 implementano l'ammissione firmata dei destinatari per gli arresti gestiti degli stack e il ripristino delle release applicative conservate. PostgreSQL
identifica il leader corrente e SQLite conserva l'epoca più alta di ciascun destinatario.
Il test di takeover trasferisce la leadership dopo il passaggio applicativo e verifica che
il controller precedente non possa ritirare l'infrastruttura, nemmeno dopo aver ricreato il
destinatario. I metodi del protocollo del nodo richiedono un'identità macchina. Il trasferimento di leadership
richiede un amministratore. CLI e Console mostrano nodo, epoca ed esito della ricevuta.
L'accettazione del ripristino trasferisce un lease PostgreSQL reale tra avvii applicativi consecutivi e controlla che il vecchio controller non possa inviare quello successivo. I test dell'owner esercitano processi reali ed evidenze di release. L'attivazione della flotta e l'accettazione end-to-end live sono gate separati. Le allocazioni precedenti
richiedono evidenze esplicite di proprietà. Provisioning, routing e ripristino stateful
necessitano ancora di fencing specifico per operazione.

Il candidato Xec 0.13 di G03 sposta l'implementazione del protocollo in `@xec-sh/ssh`.
È un fork di proprietà derivato da `ssh2`, con l'attribuzione MIT originale;
non è un protocollo SSH inventato ex novo. Il pacchetto gestisce autenticazione,
verifica dell'host, canali, SFTP, forwarding e lease di connessione. Core gestisce
l'adattamento dell'esecuzione e mappa gli errori remoti nel proprio contratto di esito comune.
Le applicazioni SSH dirette importano il pacchetto condiviso; l'automazione di Omnitron utilizza
l'adattatore di Core e il suo driver terminale utilizza `SSHClient`.

Le policy di trust e autenticazione fanno parte dell'identità della connessione. Una connessione
in pool rivalida il trust prima di un nuovo prestito (borrow); un rifiuto del trust impedisce nuovo
lavoro senza terminare silenziosamente un altro lease attivo. Il controllo rigoroso dell'host
è l'impostazione predefinita. Comandi, listener inoltrati e trasferimenti mantengono i propri
limiti di richiesta e la propria cancellazione. Dopo l'invio di un comando, la perdita del trasporto
può lasciarne sconosciuto l'esito; la cancellazione non è prova che il processo remoto
si sia arrestato e non autorizza mai la riesecuzione automatica. I tunnel attivi mantengono i propri lease
oltre le scadenze di inattività e di durata massima. La pulizia normale riprende dopo il rilascio e
gli errori di pulizia rimangono osservabili dall'owner.

I test con peer indipendente e su artefatti installati del pacchetto coprono pacchetti
malformati, overflow della finestra di ricezione, scritture bufferizzate durante la chiusura del canale, scritture
ChaCha annidate, gestione delle risposte e della chiusura SFTP, autenticazione, trust della chiave host
e pulizia delimitata. Il successo dei test sui sorgenti costituisce un'evidenza per quegli input sorgente;
non stabilisce l'accettazione dei futuri archivi npm. G03 e G06 richiedono
gli stessi test e import pubblici dei consumer rispetto alla chiusura dei pacchetti Core/SSH
selezionata, senza alcun alias sorgente parallelo che supplisca a un contratto mancante. Dopo
l'attivazione, registra la versione in esecuzione e ripeti i controlli di ruolo, chiave host e sessione
tramite CLI e Console sui nodi target.
