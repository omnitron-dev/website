---
id: "it/omnitron/release-readiness"
slug: "/it/docs/omnitron/release-readiness"
title: "Idoneità al rilascio"
description: "Piano ordinato di implementazione e accettazione per control plane, esecuzione, sicurezza, Console e integrazioni dei pacchetti."
locale: "it"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Idoneità al rilascio {#release-readiness}

Questa pagina definisce i gate di implementazione e accettazione. Non è un report
sullo stato di un rilascio live. Ogni gate richiede codice, test avversariali, documentazione e
verifica dei pacchetti. L'attivazione di un'installazione richiede un proprio record revisionato. Traccia
**implementato**, **verificato** e **attivato** separatamente: un test sui sorgenti superato non dimostra che il parco macchine
in esecuzione abbia ricevuto una correzione. Usa la ricevuta di qualificazione del candidato e lo stato
di ciascuna installazione per prendere queste decisioni.

L'ambito include i blocchi noti al rilascio e le limitazioni di prodotto
precedentemente identificate. Non rinviare silenziosamente un elemento rinominandolo come funzionalità di roadmap. Se una
dipendenza esterna impedisce il completamento, registra la dipendenza esatta e mantieni la
funzionalità non disponibile o esplicitamente limitata finché i suoi criteri di accettazione non vengono superati.

## Qualificazione finale npm {#final-npm-qualification}

Congela un commit sorgente e prepara il relativo batch esatto di archivi. Controlla le ricevute con `--status`. Riserva `--finish` al [publisher autorizzato](../community/contributing.md#release-process) sul registro Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

I trasferimenti pubblici di GitHub Actions applicano un limite nativo per archivio di `160 MiB`
in modo uniforme sia in fase di preflight sia nella selezione del download. Per la qualificazione del rilascio,
`xec update qualify`, `xec update fetch` e `xec host-operator`, gli archivi
`>= 8 MiB` vengono scaricati in intervalli di byte paralleli da `1 MiB` su un massimo di `6` worker
concorrenti (timeout di `300 s` per richiesta). Al primo passaggio, una volta che `5` (`width - 1`)
intervalli vanno in stallo e vengono differiti, il dispatcher ritenta tali intervalli in stallo
prima che il trasferimento degradi in un singolo worker che serializza la coda; gli intervalli
verificati restano in memoria, la concorrenza si dimezza fino a `2` attraverso i tentativi su
errori transitori `GET failed` e un singolo intervallo rimasto isolato viene suddiviso in due
sotto-intervalli senza ripetere i download già verificati. Gli archivi piccoli (`< 8 MiB`) e i
ripristini CI usano una singola richiesta GET ZIP nativa delimitata, regolata dalla scadenza complessiva del trasferimento
più un watchdog di inattività di 5 minuti (`300 s`) (che segnala l'avanzamento ogni
`16 MiB`, rifiuta i corpi parziali e ritenta tramite intervalli entro la stessa
scadenza solo se il fallimento si verifica prima dell'arrivo di qualsiasi byte, dopo aver riverificato
la selezione dell'artefatto). `xec host-operator` scrive l'avanzamento del trasferimento su `stderr`
e mantiene la propria ricevuta JSON su `stdout`. Passa `--native-archive <file>` a
`xec update fetch` o `xec host-operator` per riutilizzare un file ZIP privato verificato dopo
un trasferimento fallito (ricontrollando indipendentemente l'ID della run e lo SHA-256). I job CI falliti
vengono segnalati esplicitamente durante la preparazione dell'archivio, e il ricevitore verifica
lo SHA-256 completo dello ZIP e la allowlist esatta dei file pianificati prima di scrivere file `0600`
nello staging `0700`.

La preparazione compila ed esegue il pack una volta, poi conserva gli archivi prima di verificare
tre consumer npm indipendenti: il runtime minimale, tutti i pacchetti pubblici
insieme e Lumen da solo. Ciascuno verifica le identità degli archivi installati ed
esegue un audit; il consumer Lumen verifica anche il comportamento SSR, MCP e browser.
`release.json` viene scritto solo dopo che accettazione e pulizia sono riuscite. Un consumer
rifiutato può ritentare l'accettazione contro lo stesso producer e gli stessi byte dell'archivio;
input modificati o archivi danneggiati rifiutano il riutilizzo.

`--status` e la pubblicazione verificano l'inventario degli archivi accettati, le ricevute canoniche
di producer e accettazione, il commit sorgente, la ricetta, la policy e il lockfile delle
dipendenze. La pubblicazione non ripete build, verifiche dei consumer o hashing
dell'albero di runtime. Il processo di pubblicazione può utilizzare una versione di Node o un ambiente diversi
rispetto al producer registrato. Accettazione mancante, pulizia incompleta o evidenze modificate
bloccano la pubblicazione.

La qualificazione del runtime è un'operazione separata:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparazione accettata come prima build pulita, esegue una seconda
build indipendente e richiede la CI più la transizione/rollback nativi sulle versioni di
Node configurate. Confronto, CI e qualificazione nativa vengono eseguiti in concorrenza e conservano
le proprie evidenze di fase. Una fase fallita o non disponibile rimane fallita o
non disponibile; l'accettazione npm non la sostituisce. Gli aggiornamenti gestiti del runtime richiedono
questa qualificazione. La qualificazione completa del runtime non è un prerequisito per la pubblicazione npm.

L'accettazione del runtime copre anche il contratto di ammissione dell'installazione di destinazione:

1. L'ammissione remota del rilascio utilizza il protocollo verificato dell'owner residente e il
   target Node esatto che quell'installazione utilizzerà. Un'applicazione congelata possiede il proprio
   SDK; l'uguaglianza con il commit Git dell'owner non è un contratto di compatibilità.
   Identità mancante, protocollo dell'owner non supportato, una chiusura incompleta o un
   target diverso devono rifiutare la consegna. Vedi [ammissione dei rilasci](./releases.md).
2. I controlli di compilatore e linter coprono il codice di produzione e tutte le fixture di test.
   I test server di Omnitron ereditano le sue opzioni rigorose per il backend; i test della Console usano
   la relativa configurazione browser. Entrambi rientrano nel normale typecheck del workspace.
3. La qualificazione nativa consegna un'applicazione compilata con l'SDK candidato
   tramite il precedente execution owner, ne verifica il grafo delle dipendenze private,
   riutilizza l'installazione verificata e ripristina l'applicazione conservata.
   Una versione corrispondente del controller da sola non è prova della compatibilità dell'applicazione.
   Registra l'accettazione di CLI e Console separatamente dalle fixture isolate.

Non riutilizzare un risultato positivo di un commit precedente come prova per quello
selezionato. La preparazione e la pubblicazione non attivano il parco macchine. Qualsiasi pausa live
richiesta necessita prima di un piano esplicito di transizione, verifica e rollback.

Per un'esportazione SDK dei maintainer, esegui il gate di riproducibilità dal repository sorgente:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Questo comando autonomo esegue la normale installazione frozen e la build completa in
due checkout indipendenti, quindi confronta sia il runtime sigillato sia ogni
archivio di pacchetto normalizzato. Un output riuscito contiene `runtime/`,
`sdk/framework-manifest.json`, gli archivi SDK e `QUALIFICATION.json`. Considera la
ricevuta di qualificazione come il marcatore di completamento; una directory parziale non è un'esportazione
accettata. Senza `--revision`, il commit selezionato è `HEAD`.

Il [flusso di rilascio per i maintainer](../community/contributing.md#release-process)
riutilizza la preparazione accettata come prima build di riproducibilità, mentre il
comando autonomo esegue entrambe da zero. Esporta dagli archivi verificati.
Uno stato Git pulito non rende canonica una directory di build esistente: la pubblicazione della Console
conserva asset con hash più vecchi in modo che le schede aperte possano continuare a caricare i loro
chunk. Quelle generazioni servite non appartengono a un nuovo archivio SDK. Non
sostituire gli archivi di preparazione sigillati con un pack successivo di un checkout di lavoro.

## Invarianti {#invariants}

- Un progetto possiede più ambienti/stack; un'allocazione identifica il proprio
  progetto, stack, workload, revisione e incarnazione del nodo. Nomi visualizzati e indirizzi di
  rete non stabiliscono la proprietà.
- Kysera gestisce le primitive di database e i meccanismi di migrazione; Titan fornisce
  ciclo di vita, policy, contratti e integrazione riutilizzabili; Omnitron gestisce l'intento dell'infrastruttura
  e le operazioni. Xec gestisce esecuzione e SSH; Prism gestisce l'interazione riutilizzabile.
- CLI, Console e agenti utilizzano gli stessi contratti server, permessi, journal delle
  operazioni e motivazioni diagnostiche. I client non decidono mai se un'operazione è sicura.
- Ogni mutazione viene ammessa rispetto all'autorità corrente e alle risorse esatte. Un timeout
  significa un esito sconosciuto fino alla riconciliazione, non successo e non permesso di ripetizione.
- Le applicazioni in esecuzione, gli esperimenti fissati, i dati e le evidenze storiche sopravvivono
  agli aggiornamenti di sviluppo e del backend. La sostituzione del process-owner richiede un piano
  revisionato di pausa e rollback. Le build dai sorgenti usano output isolati.
- Le funzionalità opzionali restano importabili in modo indipendente. Un daemon di base non richiede
  un SDK per agenti, un editor browser, un account cloud o un servizio di consenso.

## Gate di consegna ordinati {#ordered-delivery-gates}

| Gate | Implementazione e confine architetturale | Evidenze di accettazione | Dipende da |
| --- | --- | --- | --- |
| G00 — Baseline | Inventariare revisioni sorgente, artefatti attivi, owner, PID/tempi di avvio delle applicazioni, schema del database, ricevute di replica e ambiente di esperimento fissato. Predisporre un ambiente di test isolato e ripetibile con fixture di guasto. | Inventario prima/dopo, artefatti di rollback immutabili, nessuna sostituzione di dipendenze live durante lo sviluppo. | — |
| G01 — Autorità del cluster | Rimuovere l'autorità di elezione anonima; vincolare l'identità della macchina alle operazioni consentite. Sostituire le assunzioni volatili sulla leadership con coordinamento durevole, semantica di errore esplicita e fencing. Rifiutare la pubblicazione di rete non sicura con credenziali di amministratore preimpostate. Dichiarare esattamente quale disponibilità di database/coordinamento richiede il cluster. | Test con identità falsificata, replay, epoca obsoleta, riavvio, controller concorrenti, partizione, perdita del database e risposte ritardate. Nessuna leadership o effetto viene ammesso in caso di autorità incerta. | G00 |
| G02 — Ciclo di vita dello stack | Arresto confermato dal nodo con esatta titolarità di progetto/stack/allocazione, serializzazione e identità durevole dell'operazione. Preservare l'osservazione remota e l'infrastruttura in caso di errore parziale. Gestire nuovi tentativi, risposte perse, nodi irraggiungibili e identità di distribuzione legacy senza arrestare un altro stack. | Test multi-nodo con un nodo irraggiungibile, arresto fallito, incarnazione obsoleta, riavvio del controller e richiesta ripetuta. CLI e Console concordano sugli esiti arrestato, parziale e sconosciuto. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detiene l'implementazione revisionata del protocollo derivata da `ssh2`, la relativa attribuzione MIT, i contratti client, SFTP e i lease di connessione. Xec Core adatta quel pacchetto all'esecuzione dei comandi; le applicazioni non aggiungono un altro client SSH o policy di protocollo. Verificare i difetti upstream e il fork gestito; verificare trust, streaming, PTY/ridimensionamento, forwarding, cancellazione e deadline. I tipi pubblici e il protocollo devono installarsi e funzionare dagli stessi archivi. | Fixture indipendenti di interoperabilità OpenSSH; autenticazione tramite password/chiave/agente; mancata corrispondenza della chiave host; trasferimento Unicode/binario; canali paralleli; backpressure; trasferimento interrotto; chiusura dei tunnel; nessun leak di processi, descrittori o segreti. I controlli sui confini delle dipendenze distinguono gli import diretti dalle voci transitive del lockfile. Riprodurre le segnalazioni upstream rilevanti e registrare le mitigazioni. | G00; G02 prima dell'attivazione sulla flotta |
| G04 — Policy di accesso condivisa | Completare i permessi con ambito per risorsa, i ruoli personalizzati, il rifiuto esplicito, i limiti di delega, la revoca della sessione e la sospensione dell'account nel livello di policy condiviso. Separare le identità umane, di servizio e di agente; le credenziali macchina privilegiate non possono trasformarsi in delega utente. Progettare MFA/SSO come adattatori di identità opzionali con registrazione e ripristino testati. | Stessa matrice consenti/nega tramite HTTP, Netron, CLI e Console; isolamento tra progetti; revoca in tempo reale; test di escalation dei privilegi e sessioni obsolete; test di integrazione delle applicazioni. | G01 |
| G05 — Transazione di rilascio | Individuare tutti i workspace pubblicabili; validare gli export e l'ordine delle dipendenze. Rendere il dry-run di sola lettura, i tag prerelease corretti, le modifiche git circoscritte, il push dei tag esatto e la pubblicazione parziale riprendibile senza sovrascrivere le versioni già pubblicate. Riparare gli entry point di pubblicazione mancanti. | Registry sandbox e remote git che coprano pubblicazione interrotta, versione esistente, tag divergente, albero di lavoro sporco, riesecuzione e prerelease; l'inventario dei pacchetti non presenta omissioni. La pubblicazione rimane un'azione separata dell'operatore. | G00 |
| G06 — Integrazione con il registry | Rilasciare artefatti Xec/Kysera verificati, consumare le versioni del registry nei manifest di Omnitron e delle applicazioni e rimuovere i percorsi sibling/override vendor in fase di rilascio. Preservare i workspace di sviluppo intenzionali come modalità esplicita. Mantenere le migrazioni accessibili tramite la facade di Omnitron. | Installazione pulita/build/test da tarball con i repository sibling non disponibili; manifest e lockfile coerenti; verifiche di chiusura a runtime e migrazioni per ogni applicazione. | G03, G04, G05 |
| G07 — Gate di qualità obbligatori | Correggere errori di lint/tipi, fixture obsolete e comandi di test che mascherano i fallimenti. Richiedere in CI controlli su lint, compilatore, test unitari/di integrazione/di sicurezza significativi, export dei pacchetti, documentazione e installazione pulita. Isolare le fixture di servizio e preservare il fallimento originale durante la pulizia. | I test rossi fanno fallire la CI; le fixture richieste non disponibili falliscono in modo chiaro; la matrice Node/piattaforma supportata supera i test; il sito web viene compilato con controlli su link e contenuti. | G01–G06; estendere per ogni gate successivo |
| G08 — Diagnostica durevole | Completare le conferme di log/metriche/audit, code limitate, segnalazione degli errori e budget delle query. Preservare timestamp esatti/confini multilinea, identità di deduplicazione e lacune storiche esplicite. Aggiungere cursori riprendibili e un adattatore di notifica Titan con consegna durevole, nuovi tentativi e visibilità dead-letter. | Test di crash/timeout/replay/carico, riconciliazione dalla sorgente al database, comportamento limitato di memoria/archiviazione, codici diagnostici identici tra CLI e Console. Gli effetti sensibili dispongono di evidenza di audit durevole o vengono rifiutati. | G01, G02, G04 |
| G09 — Topologia canonica | Completare i modelli di ambiente, allocazione, binding delle risorse e route, inclusi Docker/bare-metal/multi-nodo e contratti di servizio isolati tra progetti. Estendere l'editor di topologia esistente e il modello di lettura; non introdurre un registro di progetto parallelo. | Configurazione portabile round-trip; titolarità non ambigua; archi di dipendenza da evidenze dichiarate e osservate; distinzione tra evidenze obsolete e mancanti; editor accessibile su schermi stretti e larghi. | G02, G04, G08 |
| G10 — Operazioni durevoli e ripristino | Riutilizzare un unico ciclo di vita persistito di pianificazione/ammissione/esecuzione/verifica per distribuzione, migrazione, sostituzione e ridimensionamento. Aggiungere fencing dell'incarnazione del nodo, prenotazioni di capacità, domini di guasto, pool di riserva, budget di readiness e compensazione. Il ripristino stateful richiede un contratto dati e di fencing specifico per il provider. | Crash del controller a ogni transizione; consegna duplicata; perdita del nodo; capacità esaurita; owner obsoleto; sostituzione stateless sicura; esercitazioni di ripristino stateful e rollback specifiche per il provider. Nessun replay cieco né failover automatico dei dati. | G01, G02, G08, G09 |
| G11 — Automazione Xec | Archiviare revisioni eseguibili e input immutabili, esporre validazione/avanzamento/output e aggiungere pianificazione durevole/ammissione webhook. Separare il lavoro riavviabile dagli effetti che richiedono riconciliazione. L'esecuzione non attendibile utilizza un confine di isolamento reale con budget di risorse e segreti. | Parità tra CLI e Console; rifiuto di artefatti manomessi; comportamento di cancellazione/riavvio; deduplicazione dei trigger; confini di evasione dalla sandbox; output e consumo di risorse limitati. | G03, G04, G08, G10 |
| G12 — Adattatori per agenti | Gli adattatori opzionali per SDK di provider utilizzano le stesse identità delegate e i contratti operativi revisionati. Supportare l'analisi di log, metriche, topologia e avvisi prima dell'esecuzione privilegiata. Risolvere l'autenticazione via abbonamento/API dai contratti dei provider supportati, senza ereditare token di amministratore. | Applicazione lato server dei limiti per strumento, risorsa, tempo e budget; i permessi revocati bloccano gli effetti successivi; approvazione del piano esatto; audit riproducibile; nessun bypass arbitrario del terminale. | G04, G08, G10, G11 |
| G13 — File e terminale | Preservare il modello a doppio/multi-pannello aggiungendo flussi di trasferimento Netron efficienti, copie nodo-a-nodo riprendibili, controlli di conflitto/versione, anteprime limitate e modifica sicura. Completare il feedback sul ciclo di vita SSH e il ripristino/riaggancio della sessione esplicitamente autorizzato. | Copia/modifica su nodo reale con cambio di permessi, cancellazione, riconnessione, trasferimento parziale e modifica concorrente; test di escape tramite percorsi/symlink; titolarità e scadenza della sessione; verifica da tastiera e in formato mobile. | G03, G04, G08 |
| G14 — Coerenza di prodotto della Console | Applicare un unico modello di interazione Prism a navigazione, tabelle, filtri, menu, finestre di dialogo, log, topologia, metriche, file e SSH. Conferma immediata, avanzamento dell'operazione, riprova/annulla ed errori azionabili condividono lo stato del backend. Circoscrivere i comandi da tastiera senza intrappolare il focus; esporre scorciatoie individuabili. Ridurre i bundle iniziali per confini di capacità. | Flussi browser per amministratore/operatore/visualizzatore/ambito personalizzato, uso solo da tastiera, ripristino del focus, etichette per screen reader, viewport stretti/larghi, riconnessione e operazioni lente o in errore; budget misurati di bundle e rendering. | G02, G04, G08–G13 |
| G15 — Accettazione coordinata | Compilare candidati sigillati, verificare l'espansione delle migrazioni e il rollback, attivare il backend senza cambiare gli owner delle applicazioni ove possibile, quindi validare applicazioni e interfacce pubbliche. Pubblicare la documentazione completa di pacchetti/API/operazioni e le note di rilascio con i limiti residui indicati con esattezza. | Suite completa su installazione pulita, build del sito web, controlli su ruoli/SSH/file/deploy tramite CLI e Console reali, identità delle app stabili, riconciliazione di replica e ricevute, artefatti protetti degli esperimenti invariati. | G00–G14 |

G05 può essere preparato mentre non sono in sospeso modifiche attive a runtime. G07 cresce con ogni
gate implementato; non viene rimandato alla fine. L'avanzamento procede tramite commit piccoli e
revisionabili. Le versioni dei pacchetti diventano candidate al rilascio solo dopo che il loro
runtime, i tipi pubblici e gli artefatti impacchettati superano gli stessi contratti. La compatibilità SDK
richiede inoltre un aggiornamento e un rollback dell'applicazione tramite lo stesso owner residente,
inclusa un'installazione di sviluppo il cui percorso di bootstrap rimane invariato. Registrare
la capacità dell'owner `applicationRuntimeResolution: 1` separatamente dalla versione del backend.
L'avvio con un nuovo owner e gli import da una nuova shell non qualificano tale transizione.

## Contratto di attivazione e rollback {#activation-and-rollback-contract}

Ogni record di attivazione indica il digest corrente e quello candidato, i processi interessati,
le modifiche a configurazione/schema, i comandi esatti, la scadenza di readiness, i probe di accettazione,
il trigger di rollback e i comandi di rollback. Eseguire i backup prima dello switch e verificare
l'artefatto di rollback prima di richiedere una pausa. Non considerare un passaggio di consegne del solo backend
come autorizzazione a sostituire un execution owner o a riavviare le applicazioni.

Le modifiche additive compatibili allo schema rimangono attive durante il rollback del binario; il rollback distruttivo
dello schema richiede una decisione separata di ripristino dei dati. Verificare i vecchi e i nuovi binari
supportati rispetto allo schema espanso. Per le modifiche al ciclo di vita remoto, mantenere
disponibili l'osservazione e il ripristino anche se un nodo non riesce a confermare un effetto.

Il record di rilascio deve distinguere tra fallimenti, attesa della readiness del dominio ed
evidenze non disponibili. Non deve dichiarare il successo da un indicatore verde di processo,
nascondere un avviso abbassandone la soglia o dedurre che un processo irraggiungibile si sia
arrestato. Le identità degli esperimenti esistenti e le lacune storiche rimangono intatte.

### Distribuire un gruppo di modifiche {#roll-out-a-group-of-changes}

Selezionare un commit sorgente pulito per il batch e attendere l'esecuzione della CI. Compilare per
ciascun sistema operativo, architettura e runtime Node di destinazione. Registrare separatamente le revisioni correnti
di backend, process owner e Console, insieme all'identità e allo stato di salute dell'applicazione.
Un passaggio di consegne del backend può far avanzare il controller mentre l'owner esistente
continua a eseguire le applicazioni.

Aggiornare prima un nodo di test. Prima di passare al nodo successivo, verificare l'RPC autenticata,
l'avanzamento delle conferme di replica, la consegna di un nuovo record di log e
lo stato di salute dell'applicazione rispetto alla baseline. Su un controller che serve la Console,
verificare anche la versione degli asset pubblicati ed esercitare l'interfaccia utente interessata. Se una nuova
funzionalità richiede un owner diverso o un riavvio della Console, documentare i processi interessati,
i criteri di arresto, l'artefatto di rollback e il budget di ripristino prima di aprire
quella finestra. Registrare l'ultima revisione accettata per ciascun componente e nodo.

## Contratto di documentazione {#documentation-contract}

Aggiornare la documentazione del livello proprietario insieme al codice: Xec per l'esecuzione,
Kysera per le primitive di database, Titan per l'integrazione riutilizzabile, Omnitron per
le operazioni e la Console, e i repository applicativi per il comportamento specifico di dominio.
Fornire prima un breve percorso operativo funzionante, poi configurazione, semantica di guasto/ripristino,
permessi ed esempi. La documentazione pubblica del framework utilizza progetti di esempio
generici; i dettagli di deployment privati appartengono alle evidenze dell'operatore al di fuori del pacchetto.

L'architettura dettagliata rimane in [Control plane resiliente](./resilient-control-plane.md).
Questo piano fornisce l'ordine di rilascio e i gate di accettazione, non un'architettura concorrente.


## Evidenze dell'implementazione corrente {#current-implementation-evidence}

La CI confronta gli artefatti di release da due checkout indipendenti. Omnitron 0.4.51
utilizza i contratti pubblicati Xec `^0.13.11` per l'ispezione e la terminazione durevoli
delle risorse di esecuzione, la produzione di release conservate e l'API separata `@xec-sh/ssh`
(con `scripts/ci/workspace-build.mjs` che verifica i grafi dei task Turbo e gli hash degli input,
`Workspace tests (application-1..3)` che suddivide la suite di Omnitron su tre shard CI
con verifica della copertura al 100% dell'elenco dei file Vitest e simulazione di `application-closure.mjs`
su `application-2`, Xec che valida le source map autonome all'interno degli archivi
di release impacchettati, copertura CI in installazione sigillata di
`@omnitron-dev/omnitron/storage-bootstrap` e ripristino esclusivo su durable journal
su Node 24 tramite `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`,
e controlli di paginazione S3 di `titan-storage` che rifiutano listaggi parziali non-200 o delimitati inferiormente
con `StartAfter`/`Delimiter` prima del regolamento della quota).
Il lockfile committato registra le versioni risolte e l'integrità. La preparazione
della release verifica sia le dichiarazioni sia le versioni installate prima di modificare
le versioni o eseguire il build. La qualificazione verifica gli archivi effettivi e il grafo
delle dipendenze installato; la ricevuta di una release precedente non qualifica un candidato
modificato. Il percorso di distribuzione npm è:

1. Pubblicare e verificare i pacchetti Xec che forniscono tali contratti.
2. Generare il lockfile reale dal registry e verificare un'installazione Omnitron bloccata.
   Gli alias dei sorgenti usati nei test isolati non soddisfano questo gate.
3. Preparare il batch di archivi sigillati di Omnitron e verificarne gli esatti consumer npm.
   Pubblicare solo dopo la conferma dell'accettazione, della pulizia e delle ricevute canoniche.
4. Qualificare i consumer della documentazione rispetto alle versioni pubblicate di Lumen e Prism.

Prima di aggiornare un runtime gestito, completare separatamente il confronto indipendente
dei build, la CI e la transizione/rollback nativa sulle versioni di Node selezionate.
Riutilizzare le evidenze solo tramite il contratto verificato di identità degli input della ricetta, quindi
applicare il piano revisionato di transizione e rollback dell'installazione. La qualificazione
può essere eseguita in parallelo alla distribuzione npm; la pubblicazione non certifica che sia stata superata.

Questi sono requisiti di dipendenza e accettazione, non una dichiarazione attiva che un candidato
selezionato sia pubblicato, qualificato per modifiche al runtime o attivo.

Eseguire `pnpm audit --audit-level low` per controllare le dipendenze di runtime e di sviluppo,
e `pnpm check:packages` per verificare ogni export pubblico all'interno degli archivi impacchettati.
La CI e la preparazione della release installano inoltre gli archivi effettivi in un consumer npm
indipendente e ne verificano le dipendenze di produzione: gli override del workspace non proteggono
un consumer pubblicato. KB pubblica il proprio albero delle dipendenze di estrazione testato usando le dipendenze
bundled npm standard. L'ammissione del framework verifica l'identità, i file e gli archi di dipendenza dichiarati
di ogni pacchetto incluso, sia nell'installazione npm sia dopo la materializzazione del grafo
applicativo portabile. Bundle non dichiarati, file alterati, dipendenze mancanti
e collegamenti ad archivi continuano a essere rifiutati.
Ogni target necessita comunque della propria identità di runtime, delle evidenze di avvio e del record di rollout.

G09 e G14 includono una verifica su Chromium del componente di topologia di produzione e del relativo
routing worker. Eseguire `pnpm --filter @omnitron/console test:browser` dopo aver installato
Playwright Chromium. La fixture esercita i servizi condivisi a 320, 768 e 1440 pixel
CSS. Tutti i collegamenti dichiarati devono essere renderizzati, i limiti del pannello e dell'inspector devono adattarsi allo spazio disponibile e
le posizioni modificate tramite puntatore o tastiera devono persistere dopo il ricaricamento. Su un'installazione
in esecuzione, confrontare inoltre il numero di collegamenti renderizzati con l'inventario e aprire
una connessione per ispezionarne le evidenze. Vedere i [controlli della topologia](./console.md#topology).

Per la [vista Sistema](./console.md#system), leggere uno snapshot aggiornato su ciascun nodo
segnalante, quindi confrontarne hostname e PID del demone con lo stesso target selezionato tramite
il controller in CLI e Console. La CI verifica che un'identità macchina possa segnalare il
proprio host e non possa utilizzare il metodo rivolto all'utente per inoltrare una richiesta verso un terzo nodo.

I test di accettazione HTTP del demone esercitano liveness e readiness pubbliche, gli errori di autenticazione per le cinque RPC Health dettagliate e l'accesso in lettura per utenti umani e macchine. I test di replica utilizzano un peer TCP reale che espone una outbox non protetta e verificano che il controller lo rifiuti. La conferma riservata alle macchine e la riconciliazione amministrativa dispongono di test separati. I test di ripristino del WAL includono conferme perse, risposte parziali, errori disco ed eviction per capacità.

G05 utilizza le operazioni di release di Xec per la scoperta del workspace, la preparazione di archivi
immutabili, la verifica dei tag e la riconciliazione con il registry. La CI simula una
pubblicazione interrotta, una ripresa, un digest in conflitto, un canale RC e un
tag non correlato rispetto a endpoint Git e npm isolati. Vedere la
[procedura di release per i maintainer](../community/contributing.md#release-process).

G01 e G02 implementano l'ammissione firmata dei destinatari per gli arresti gestiti degli stack e il ripristino delle release applicative conservate. PostgreSQL
identifica il leader corrente e SQLite conserva l'epoca più alta di ciascun destinatario.
Il test di subentro trasferisce la leadership dopo il passaggio applicativo e verifica che
il controller precedente non possa dismettere l'infrastruttura, nemmeno dopo la ricreazione del
destinatario. I metodi del protocollo dei nodi richiedono un'identità macchina. Il trasferimento di leadership
richiede un amministratore. CLI e Console mostrano il nodo, l'epoca e l'esito della ricevuta.
L'accettazione del ripristino trasferisce un lease PostgreSQL reale tra avvii applicativi consecutivi e verifica che il vecchio controller non possa inviare il successivo. I test del proprietario esercitano processi reali ed evidenze di release. L'attivazione della flotta e l'accettazione end-to-end live sono gate separati. Le allocazioni precedenti
richiedono evidenze esplicite di proprietà. Provisioning, routing e ripristino stateful
richiedono ancora un fencing specifico per ogni operazione.

Il candidato Xec 0.13 di G03 sposta l'implementazione del protocollo in `@xec-sh/ssh`.
È un fork proprietario derivato da `ssh2`, con l'attribuzione MIT originale;
non è un protocollo SSH inventato ex novo. Il pacchetto gestisce autenticazione,
verifica dell'host, canali, SFTP, forwarding e lease delle connessioni. Core gestisce
l'adattamento dell'esecuzione e mappa i guasti remoti nel proprio contratto comune sugli esiti.
Le applicazioni SSH dirette importano il pacchetto condiviso; l'automazione di Omnitron usa
l'adattatore di Core e il suo driver di terminale usa `SSHClient`.

Le policy di trust e autenticazione fanno parte dell'identità della connessione. Una connessione in pool
rivalida il trust prima di un nuovo prestito; un rifiuto del trust impedisce nuovo
lavoro senza terminare silenziosamente un altro lease attivo. La verifica rigorosa dell'host
è il comportamento predefinito. Comandi, listener inoltrati e trasferimenti mantengono i propri
limiti di richiesta e la propria cancellazione. Dopo l'invio di un comando, la perdita del trasporto
può lasciare sconosciuto il suo esito; la cancellazione non è prova che il processo remoto
si sia fermato e non autorizza mai la riesecuzione automatica. I tunnel attivi mantengono i propri lease
oltre le scadenze di inattività e di durata massima. La pulizia normale riprende dopo il rilascio e
gli errori di pulizia restano osservabili dal proprietario.

I test del pacchetto con peer indipendente e su artefatto installato coprono pacchetti
malformati, overflow della finestra di ricezione, scritture bufferizzate durante la chiusura del canale,
scritture ChaCha annidate, gestione delle risposte e della chiusura SFTP, autenticazione, trust della chiave host
e pulizia delimitata. Il successo dei test sui sorgenti costituisce evidenza per tali input sorgente;
non stabilisce l'accettazione dei futuri archivi npm. G03 e G06 richiedono
gli stessi test e le importazioni dei consumer pubblici rispetto alla chiusura selezionata dei pacchetti Core/SSH,
senza alcun alias sorgente fratello che supplisca a un contratto mancante. Dopo
l'attivazione, registrare la versione in esecuzione e ripetere i controlli di ruolo, chiave host e sessione
tramite CLI e Console sui nodi target.
