---
id: "it/omnitron/release-readiness"
slug: "/it/docs/omnitron/release-readiness"
title: "Prontezza al rilascio"
description: "Piano ordinato di implementazione e accettazione per il control plane, l'esecuzione, la sicurezza, la Console e le integrazioni dei pacchetti."
locale: "it"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "27e53cd9bdc8cea6"
---

# Prontezza al rilascio {#release-readiness}

Questa pagina definisce i gate di implementazione e accettazione. Non è un report sullo stato di rilascio in tempo reale. Ogni gate richiede codice, test avversariali, documentazione e verifica su pacchetto. L'attivazione di un'installazione necessita di un proprio record revisionato. Traccia separatamente **implementato**, **verificato** e **attivato**: un test superato sul codice sorgente non dimostra che la flotta in esecuzione abbia ricevuto una correzione. Usa la ricevuta di qualificazione del candidato e lo stato di ciascuna installazione per prendere queste decisioni.

L'ambito include i blocchi di rilascio noti e le limitazioni di prodotto già identificate. Non rinviare silenziosamente una voce rinominandola come funzionalità della roadmap. Se una dipendenza esterna impedisce il completamento, registra la dipendenza esatta e mantieni la capacità non disponibile o esplicitamente limitata finché i relativi criteri di accettazione non vengono superati.

## Qualificazione npm finale {#final-npm-qualification}

Congela un commit sorgente e prepara il relativo batch esatto di archivi. Controlla le ricevute con `--status`. Riserva `--finish` al [publisher autorizzato](../community/contributing.md#release-process) sul registro di Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Gli artefatti di rilascio GitHub Actions di grandi dimensioni (`8–160 MiB` su `github.com`) vengono trasmessi in streaming tramite una singola richiesta GET ZIP nativa delimitata durante la qualificazione Linux, ripiegando su intervalli di byte da `1 MiB` su un massimo di `6` worker concorrenti (timeout di `300 s` per richiesta) solo se la GET fallisce prima dell'arrivo dei byte. Gli intervalli verificati rimangono in memoria, la concorrenza si dimezza fino a `2` tra i tentativi in caso di errori transitori `GET failed` e un singolo intervallo bloccato viene completato in due sotto-intervalli senza rieseguire i download già verificati. Passa `--native-archive <file>` a `xec update fetch` o `xec host-operator` per riutilizzare un ZIP privato verificato dopo un trasferimento fallito (ricontrollando indipendentemente l'ID di esecuzione e lo SHA-256). I job CI falliti vengono segnalati esplicitamente durante la preparazione degli archivi e il ricevitore verifica l'intero SHA-256 dello ZIP e l'esatta allowlist di file pianificata prima di scrivere file `0600` in un'area di staging `0700`.

La preparazione esegue la build e l'impacchettamento una sola volta, quindi conserva gli archivi prima di verificare tre consumer npm indipendenti: il runtime minimo, tutti i pacchetti pubblici insieme e Lumen da solo. Ciascuno verifica le identità degli archivi installati ed esegue un audit; il consumer Lumen verifica inoltre il comportamento SSR, MCP e browser. `release.json` viene scritto solo dopo che l'accettazione e la pulizia hanno avuto successo. Un consumer respinto può ritentare l'accettazione rispetto allo stesso producer e agli stessi byte di archivio; input modificati o archivi danneggiati impediscono il riutilizzo.

`--status` e la pubblicazione verificano l'inventario degli archivi accettati, le ricevute canoniche di producer e accettazione, il commit sorgente, la ricetta, la policy e il lockfile delle dipendenze. La pubblicazione non ripete build, controlli sui consumer né l'hashing dell'albero di runtime. Il processo di pubblicazione può utilizzare una versione di Node o un ambiente diversi rispetto al producer registrato. Un'accettazione mancante, una pulizia incompleta o evidenze modificate bloccano la pubblicazione.

La qualificazione del runtime è un'operazione separata:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Verifica la preparazione accettata come prima build pulita, esegue una seconda build indipendente e richiede CI più transizione/rollback nativo sulle versioni di Node configurate. Confronto, CI e qualificazione nativa vengono eseguiti in parallelo e conservano le proprie evidenze di fase. Una fase fallita o non disponibile rimane fallita o non disponibile; l'accettazione npm non la sostituisce. Gli aggiornamenti gestiti del runtime richiedono questa qualificazione. La qualificazione completa del runtime non è un prerequisito per la pubblicazione su npm.

L'accettazione del runtime copre anche il contratto di ammissione dell'installazione di destinazione:

1. L'ammissione remota del rilascio utilizza il protocollo verificato dell'owner residente e l'esatto target Node che l'installazione utilizzerà. Un'applicazione congelata possiede il proprio SDK; l'uguaglianza con il commit Git dell'owner non costituisce un contratto di compatibilità. Identità mancante, protocollo dell'owner non supportato, una chiusura incompleta o un target diverso devono rifiutare la consegna. Vedi [ammissione del rilascio](./releases.md).
2. I controlli del compilatore e del linter coprono il codice di produzione e tutte le fixture di test. I test server di Omnitron ereditano le sue opzioni rigorose per il backend; i test della Console usano la propria configurazione browser. Entrambi rientrano nel normale typecheck del workspace.
3. La qualificazione nativa consegna un'applicazione compilata con l'SDK candidato tramite il precedente execution owner, verifica il suo grafo delle dipendenze private, riutilizza l'installazione verificata e ripristina l'applicazione conservata. Una versione corrispondente del controller da sola non è prova di compatibilità applicativa. Registra l'accettazione di CLI e Console separatamente dalle fixture isolate.

Non riutilizzare un risultato positivo di un commit precedente come prova per quello selezionato. La preparazione e la pubblicazione non attivano la flotta. Qualsiasi pausa operativa richiesta necessita prima di un piano esplicito di transizione, verifica e rollback.

Per un'esportazione dell'SDK da parte di un maintainer, esegui il gate di riproducibilità dal repository sorgente:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Questo comando autonomo esegue la normale installazione congelata e la build completa in due checkout indipendenti, quindi confronta sia il runtime sigillato sia ogni archivio di pacchetto normalizzato. Un output riuscito contiene `runtime/`, `sdk/framework-manifest.json`, gli archivi SDK e `QUALIFICATION.json`. Considera la ricevuta di qualificazione come il marcatore di completamento; una directory parziale non è un'esportazione accettata. Senza `--revision`, il commit selezionato è `HEAD`.

Il [flusso di rilascio per i maintainer](../community/contributing.md#release-process) riutilizza la preparazione accettata come prima build di riproducibilità, mentre il comando autonomo le crea entrambe da zero. Esporta dagli archivi verificati. Uno stato Git pulito non rende canonica una directory di build esistente: la pubblicazione della Console conserva gli asset con hash precedenti affinché le schede aperte possano continuare a caricare i propri chunk. Quelle generazioni servite non appartengono a un nuovo archivio SDK. Non sostituire gli archivi di preparazione sigillati con un impacchettamento successivo di un checkout di lavoro.

## Invarianti {#invariants}

- Un progetto possiede più ambienti/stack; un'allocazione identifica il proprio progetto, stack, workload, revisione e incarnazione del nodo. I nomi visualizzati e gli indirizzi di rete non stabiliscono la proprietà.
- Kysera gestisce le primitive di database e i meccanismi di migrazione; Titan fornisce ciclo di vita, policy, contratti e integrazione riutilizzabili; Omnitron gestisce l'intento infrastrutturale e le operazioni. Xec gestisce l'esecuzione e SSH; Prism gestisce l'interazione riutilizzabile.
- CLI, Console e agenti utilizzano gli stessi contratti server, permessi, journal delle operazioni e motivazioni diagnostiche. I client non decidono mai se un'operazione è sicura.
- Ogni mutazione viene ammessa rispetto all'autorità corrente e alle risorse esatte. Un timeout indica un esito sconosciuto fino alla riconciliazione, non un successo e nemmeno l'autorizzazione a rieseguire.
- Le applicazioni in esecuzione, gli esperimenti fissati, i dati e le evidenze storiche sopravvivono agli aggiornamenti di sviluppo e di backend. La sostituzione del process-owner richiede un piano di pausa e rollback revisionato. Le build dai sorgenti utilizzano output isolati.
- Le funzionalità opzionali rimangono importabili in modo indipendente. Un demone di base non richiede un agent SDK, un editor nel browser, un account cloud o un servizio di consenso.

## Gate di consegna ordinati {#ordered-delivery-gates}

| Gate | Perimetro implementativo e architetturale | Evidenze di accettazione | Dipende da |
| --- | --- | --- | --- |
| G00 — Baseline | Inventariare revisioni dei sorgenti, artefatti attivi, owner, PID/orari di avvio delle applicazioni, schema del database, ricevute di replica e ambiente di esperimento fissato. Stabilire un ambiente di test isolato ripetibile e fixture di guasto. | Inventario prima/dopo, artefatti di rollback immutabili, nessuna sostituzione delle dipendenze in esecuzione durante lo sviluppo. | — |
| G01 — Autorità del cluster | Rimuovere l'autorità di elezione anonima; vincolare l'identità della macchina alle operazioni consentite. Sostituire le ipotesi di leadership volatile con coordinamento durevole, semantica di errore esplicita e fencing. Rifiutare la pubblicazione di rete non sicura con credenziali di amministratore preimpostate. Dichiarare esattamente quale disponibilità del database/coordinamento richiede il cluster. | Test su identità contraffatta, replay, epoca obsoleta, riavvio, controller concorrenti, partizione, perdita del database e risposte ritardate. Nessuna leadership o effetto è ammesso su autorità incerta. | G00 |
| G02 — Ciclo di vita dello stack | Arresto confermato dal nodo con titolarità esatta di progetto/stack/allocazione, serializzazione e identità durevole dell'operazione. Preservare l'osservazione remota e l'infrastruttura in caso di guasto parziale. Gestire tentativi di ripetizione, risposte perse, nodi irraggiungibili e identità di deploy legacy senza arrestare un altro stack. | Test multi-nodo con un nodo irraggiungibile, arresto fallito, incarnazione obsoleta, riavvio del controller e richiesta ripetuta. CLI e Console concordano sugli esiti di arresto, parziali e sconosciuti. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` detiene l'implementazione revisionata del protocollo derivata da `ssh2`, la relativa attribuzione MIT, i contratti client, SFTP e i lease di connessione. Xec Core adatta tale pacchetto all'esecuzione dei comandi; le applicazioni non aggiungono un altro client SSH né un'altra policy di protocollo. Eseguire l'audit dei difetti upstream e del fork gestito; verificare trust, streaming, PTY/ridimensionamento, inoltro, cancellazione e scadenze. I tipi pubblici e il protocollo devono installarsi e funzionare dagli stessi archivi. | Fixture indipendenti di interoperabilità OpenSSH; autenticazione con password/chiave/agent; mancata corrispondenza della chiave host; trasferimento Unicode/binario; canali paralleli; backpressure; trasferimento interrotto; chiusura dei tunnel; nessun leak di processi, descrittori o segreti. I controlli sui confini delle dipendenze distinguono gli import diretti dalle voci transitive del lockfile. Riprodurre le segnalazioni upstream rilevanti e registrare le mitigazioni. | G00; G02 prima dell'attivazione sulla flotta |
| G04 — Policy di accesso condivisa | Completare concessioni con ambito su risorsa, ruoli personalizzati, rifiuto esplicito, limiti massimi di delega, revoca delle sessioni e sospensione degli account nel livello di policy condiviso. Separare identità umane, di servizio e di agente; le credenziali macchina privilegiate non possono diventare delega utente. Progettare MFA/SSO come adattatori di identità opzionali con registrazione e recupero testati. | Stessa matrice consenti/nega tramite HTTP, Netron, CLI e Console; isolamento tra progetti; revoca in tempo reale; test di escalation dei privilegi e sessioni obsolete; test di integrazione delle applicazioni. | G01 |
| G05 — Transazione di rilascio | Individuare tutti i workspace pubblicabili; validare gli export e l'ordinamento delle dipendenze. Rendere il dry-run di sola lettura, i tag di prerelease corretti, le modifiche git delimitate, il push dei tag esatto e la pubblicazione parziale riprendibile senza sovrascrivere le versioni già pubblicate. Riparare gli entry point di pubblicazione mancanti. | Registry sandbox e remote git che coprano pubblicazione interrotta, versione esistente, tag divergente, working tree sporco, riesecuzione e prerelease; l'inventario dei pacchetti non presenta omissioni. La pubblicazione resta un'azione separata dell'operatore. | G00 |
| G06 — Integrazione del registry | Rilasciare artefatti Xec/Kysera verificati, utilizzare le versioni del registry nei manifest di Omnitron e delle applicazioni e rimuovere i percorsi sibling/override vendor in fase di rilascio. Preservare i workspace di sviluppo intenzionali come modalità esplicita. Mantenere le migrazioni accessibili tramite la facade di Omnitron. | Installazione/build/test puliti da tarball con i repository sibling non disponibili; manifest e lockfile concordano; controlli di chiusura a runtime e delle migrazioni per ogni applicazione. | G03, G04, G05 |
| G07 — Gate di qualità obbligatori | Correggere errori di lint/tipo, fixture obsolete e comandi di test che mascherano i fallimenti. Richiedere in CI controlli su lint, compilatore, test unitari/di integrazione/di sicurezza significativi, export dei pacchetti, documentazione e installazione pulita. Isolare le fixture di servizio e preservare l'errore originale durante la pulizia. | I test rossi fanno fallire la CI; le fixture richieste non disponibili falliscono in modo chiaro; la matrice Node/piattaforma supportata supera i test; il sito web viene compilato con controlli su link e contenuti. | G01–G06; estendere per ogni gate successivo |
| G08 — Diagnostica durevole | Completare le conferme di ricezione per log/metriche/audit, code limitate, segnalazione dei guasti e budget delle query. Preservare timestamp esatti/confini multiriga, identità di deduplicazione e lacune storiche esplicite. Aggiungere cursori riprendibili e un adattatore di notifica Titan con consegna durevole, tentativi di ripetizione e visibilità delle dead-letter. | Test di crash/timeout/replay/carico, riconciliazione dalla sorgente al database, comportamento limitato di memoria/archiviazione, codici diagnostici identici tra CLI e Console. Gli effetti sensibili hanno evidenze di audit durevoli oppure vengono rifiutati. | G01, G02, G04 |
| G09 — Topologia canonica | Completare i modelli di ambiente, allocazione, binding delle risorse e instradamento, inclusi Docker/bare-metal/multi-nodo e contratti di servizio isolati tra progetti. Estendere l'editor di topologia esistente e il read model; non introdurre un registro di progetto parallelo. | Configurazione portabile round-trip; titolarità univoca; archi di dipendenza ricavati da evidenze dichiarate e osservate; distinzione tra evidenze obsolete e mancanti; editor accessibile su schermi stretti e larghi. | G02, G04, G08 |
| G10 — Operazioni durevoli e ripristino | Riutilizzare un unico ciclo di vita persistito pianificazione/ammissione/esecuzione/verifica per deploy, migrazione, sostituzione e scalatura. Aggiungere fencing basato sull'incarnazione del nodo, prenotazioni di capacità, domini di guasto, pool di riserva, budget di readiness e compensazione. Il ripristino stateful richiede un contratto di dati e fencing specifico del provider. | Crash del controller a ogni transizione; consegna duplicata; perdita del nodo; capacità esaurita; owner obsoleto; sostituzione stateless sicura; esercitazioni di ripristino stateful e rollback specifiche del provider. Nessun replay cieco né failover automatico dei dati. | G01, G02, G08, G09 |
| G11 — Automazione Xec | Archiviare revisioni eseguibili e input immutabili, esporre validazione/avanzamento/output e aggiungere pianificazione durevole e ammissione tramite webhook. Separare il lavoro riavviabile dagli effetti che richiedono riconciliazione. L'esecuzione non attendibile utilizza un reale confine di isolamento con budget per risorse e segreti. | Parità CLI/Console; rifiuto della manomissione degli artefatti; comportamento di annullamento/riavvio; deduplicazione dei trigger; confini contro l'evasione dalla sandbox; output e consumo di risorse limitati. | G03, G04, G08, G10 |
| G12 — Adattatori per agenti | Gli adattatori opzionali per SDK di provider usano le stesse identità delegate e gli stessi contratti operativi revisionati. Supportare l'analisi di log, metriche, topologia e avvisi prima dell'esecuzione privilegiata. Risolvere l'autenticazione tramite abbonamento/API dai contratti dei provider supportati, senza ereditare token di amministratore. | Applicazione lato server dei limiti per strumento, risorsa, tempo e budget; le concessioni revocate bloccano gli effetti successivi; approvazione del piano esatto; audit riproducibile; nessun bypass arbitrario del terminale. | G04, G08, G10, G11 |
| G13 — File e terminale | Preservare il modello a doppio/multi-pannello aggiungendo stream di trasferimento Netron efficienti, copie nodo-a-nodo riprendibili, controlli di conflitto/versione, anteprime limitate e modifica sicura. Completare il feedback sul ciclo di vita SSH e il recupero/riaggancio della sessione esplicitamente autorizzato. | Copia/modifica su nodo reale con modifiche dei permessi, annullamento, riconnessione, trasferimento parziale e modifica concorrente; test di evasione tramite percorso/symlink; titolarità e scadenza della sessione; verifica da tastiera e su dimensioni mobili. | G03, G04, G08 |
| G14 — Coerenza del prodotto Console | Applicare un unico modello di interazione Prism a navigazione, tabelle, filtri, menu, finestre di dialogo, log, topologia, metriche, file e SSH. Conferma immediata, avanzamento dell'operazione, riprova/annulla ed errori azionabili condividono lo stato del backend. Limitare i comandi da tastiera al contesto senza intrappolare il focus; esporre scorciatoie facilmente scopribili. Ridurre i bundle iniziali lungo i confini delle funzionalità. | Flussi browser per amministratore/operatore/osservatore/ambito personalizzato, utilizzo solo da tastiera, ripristino del focus, etichette per screen reader, viewport stretti/larghi, riconnessione e operazioni lente/fallimentari; budget misurati per bundle e rendering. | G02, G04, G08–G13 |
| G15 — Accettazione coordinata | Compilare candidati sigillati, verificare l'espansione e il rollback delle migrazioni, attivare il backend senza cambiare gli owner delle applicazioni ove possibile, quindi validare le applicazioni e le interfacce pubbliche. Pubblicare documentazione completa di pacchetti/API/operazioni e note di rilascio con i confini residui indicati con precisione. | Suite completa su installazione pulita, build del sito web, verifiche di ruoli/SSH/file/deploy tramite CLI e Console reali, identità delle app stabili, riconciliazione di replica e ricevute, artefatti di esperimento protetti invariati. | G00–G14 |

G05 può essere preparato mentre non ci sono modifiche attive al runtime in sospeso. G07 cresce con ogni gate implementato; non viene rimandato alla fine. L'avanzamento procede tramite commit piccoli e revisionabili. Le versioni dei pacchetti diventano candidate al rilascio solo dopo che il loro runtime, i tipi pubblici e gli artefatti impacchettati superano gli stessi contratti. La compatibilità dell'SDK richiede anche un aggiornamento e un rollback dell'applicazione attraverso lo stesso owner residente, inclusa un'installazione di sviluppo il cui percorso di bootstrap rimane invariato. Registrare la capacità dell'owner `applicationRuntimeResolution: 1` separatamente dalla versione del backend. L'avvio di un nuovo owner e gli import da una nuova shell non qualificano tale transizione.

## Contratto di attivazione e rollback {#activation-and-rollback-contract}

Ogni record di attivazione indica il digest corrente e quello candidato, i processi interessati, le modifiche di configurazione/schema, i comandi esatti, la scadenza di readiness, i probe di accettazione, il trigger di rollback e i comandi di rollback. Eseguire i backup prima dello switch e verificare l'artefatto di rollback prima di richiedere una pausa. Non trattare un passaggio di consegne del solo backend come un'autorizzazione a sostituire un execution owner o a riavviare le applicazioni.

Le modifiche additive compatibili allo schema rimangono attive durante il rollback del binario; il rollback distruttivo dello schema richiede una decisione separata di ripristino dei dati. Verificare i binari supportati vecchi e nuovi rispetto allo schema espanso. Per le modifiche al ciclo di vita remoto, mantenere disponibili l'osservazione e il ripristino anche se un nodo non riesce a confermare un effetto.

Il record di rilascio deve distinguere i guasti, l'attesa della readiness del dominio e le evidenze non disponibili. Non deve dichiarare il successo basandosi su un indicatore di processo verde, nascondere un avviso abbassandone la soglia né dedurre che un processo irraggiungibile si sia arrestato. Le identità degli esperimenti esistenti e le lacune storiche rimangono intatte.

### Distribuzione di un gruppo di modifiche {#roll-out-a-group-of-changes}

Selezionare un commit sorgente pulito per il batch e attendere l'esecuzione della relativa CI. Compilare per ciascun sistema operativo, architettura e runtime Node di destinazione. Registrare separatamente le revisioni correnti del backend, del process owner e della Console, insieme all'identità e allo stato di salute dell'applicazione. Un passaggio di consegne del backend può far avanzare il controller mentre l'owner esistente continua a eseguire le applicazioni.

Aggiornare prima un nodo di test. Prima di passare al nodo successivo, verificare le chiamate RPC autenticate, l'avanzamento delle conferme di ricezione della replica, la consegna di un nuovo record di log e lo stato di salute dell'applicazione rispetto alla baseline. Su un controller che serve la Console, verificare anche la versione degli asset pubblicati ed esercitare l'interfaccia utente interessata. Se una nuova funzionalità richiede un owner diverso o un riavvio della Console, documentare i processi interessati, i criteri di arresto, l'artefatto di rollback e il budget di ripristino prima di aprire quella finestra. Registrare l'ultima revisione accettata per ciascun componente e nodo.

## Contratto di documentazione {#documentation-contract}

Aggiorna la documentazione del livello proprietario insieme al codice: Xec per l'esecuzione,
Kysera per le primitive di database, Titan per l'integrazione riutilizzabile, Omnitron per
le operazioni e la Console, e i repository applicativi per il comportamento specifico di dominio.
Fornisci prima un breve percorso funzionante, poi configurazione, semantica di guasto/ripristino,
permessi ed esempi. La documentazione pubblica del framework usa progetti di esempio
generici; i dettagli di deployment privati appartengono alle evidenze dell'operatore al di fuori del pacchetto.

L'architettura dettagliata rimane in [Piano di controllo resiliente](./resilient-control-plane.md).
Questo piano fornisce l'ordine di consegna e i gate di accettazione, non un'architettura alternativa.


## Evidenze dell'implementazione attuale {#current-implementation-evidence}

La CI confronta gli artefatti di rilascio da due checkout indipendenti. Omnitron 0.4.49
utilizza i contratti Xec `^0.13.11` pubblicati per l'ispezione e la terminazione durevoli delle risorse di esecuzione,
la produzione di rilasci conservati e l'API separata `@xec-sh/ssh`
(con `scripts/ci/workspace-build.mjs` che verifica i grafi dei task Turbo e gli hash di input,
Xec che valida le source map auto-contenute all'interno degli archivi di rilascio impacchettati,
la copertura CI su installazione sigillata di `@omnitron-dev/omnitron/storage-bootstrap`
e del collegamento in caso di perdita del lease tramite `node test/runtime/storage-bootstrap.js dist`, e
i controlli di paginazione S3 di `titan-storage` che rifiutano listaggi parziali non-200 o con limite inferiore
`StartAfter`/`Delimiter` prima del regolamento della quota).
Il lockfile committato registra le versioni risolte e l'integrità. La preparazione
del rilascio verifica sia le dichiarazioni sia le versioni installate prima di modificare
le versioni o eseguire la build. La qualificazione verifica gli archivi effettivi e il grafo
delle dipendenze installato; la ricevuta di un rilascio precedente non qualifica un candidato
modificato. Il percorso di distribuzione npm è:

1. Pubblicare e verificare i pacchetti Xec che forniscono tali contratti.
2. Generare il lockfile reale del registry e verificare un'installazione frozen di Omnitron.
   Gli alias ai sorgenti usati nei test isolati non soddisfano questo gate.
3. Preparare il batch di archivi sigillati di Omnitron e verificare i suoi esatti consumer npm.
   Pubblicare solo dopo la conferma dell'accettazione, della pulizia e delle ricevute canoniche.
4. Qualificare i consumer della documentazione rispetto alle versioni pubblicate di Lumen e Prism.

Prima di aggiornare un runtime gestito, completare separatamente il confronto
indipendente delle build, la CI e la transizione/rollback nativi sulle versioni di Node selezionate.
Riutilizzare le evidenze solo tramite il contratto verificato di identità degli input della ricetta, quindi
applicare il piano revisionato di transizione e rollback dell'installazione. La qualificazione
può essere eseguita in parallelo alla distribuzione npm; la pubblicazione non certifica che sia stata superata.

Questi sono requisiti di dipendenza e accettazione, non un'affermazione sullo stato attuale secondo cui un candidato
selezionato sia pubblicato, qualificato per modifiche al runtime o attivo.

Esegui `pnpm audit --audit-level low` per controllare le dipendenze di runtime e di sviluppo,
e `pnpm check:packages` per verificare ogni export pubblico all'interno degli archivi impacchettati.
La CI e la preparazione del rilascio installano inoltre gli archivi effettivi in un consumer npm
indipendente ed eseguono l'audit delle sue dipendenze di produzione: gli override del workspace non proteggono
un consumer pubblicato. KB pubblica il proprio albero di dipendenze di estrazione testato usando le
bundled dependencies standard di npm. L'ammissione del framework verifica l'identità, i file e gli archi
di dipendenza dichiarati di ogni pacchetto incluso, sia nell'installazione npm sia dopo la
materializzazione del grafo applicativo portabile. Bundle non dichiarati, file alterati, dipendenze mancanti
e link negli archivi restano motivo di rifiuto.
Ogni target necessita comunque della propria identità di runtime, delle evidenze di avvio e del record di rollout.

G09 e G14 includono una verifica su Chromium del componente di topologia di produzione e del relativo
worker di routing. Esegui `pnpm --filter @omnitron/console test:browser` dopo aver installato
Playwright Chromium. La fixture esercita i servizi condivisi a 320, 768 e 1440 pixel
CSS. Tutti i collegamenti dichiarati devono essere renderizzati, i limiti del pannello e dell'inspector devono rientrare nello spazio disponibile e le
posizioni modificate tramite puntatore o tastiera devono sopravvivere al ricaricamento. Su un'installazione
in esecuzione, confronta anche il numero di collegamenti renderizzati con l'inventario e apri
una connessione per ispezionarne le evidenze. Consulta i [controlli della topologia](./console.md#topology).

Per la [vista System](./console.md#system), leggi uno snapshot aggiornato su ciascun nodo
che segnala dati, quindi confronta il suo hostname e il PID del demone con lo stesso target selezionato tramite
il controller nella CLI e nella Console. La CI verifica che un'identità macchina possa segnalare il
proprio host e non possa utilizzare il metodo destinato all'utente per inoltrare una richiesta a un terzo nodo.

I test di accettazione HTTP del demone esercitano liveness e readiness pubbliche, gli errori di autenticazione per le cinque RPC Health dettagliate e l'accesso in lettura umano e macchina. I test di replica usano un peer TCP reale che espone un outbox non protetto e verificano che il controller lo rifiuti. La conferma riservata alle macchine e la riconciliazione amministrativa dispongono di test separati. I test di ripristino WAL includono conferme perse, risposte parziali, errori su disco ed eviction per capacità.

G05 utilizza le operazioni di rilascio di Xec per la rilevazione del workspace, la preparazione di archivi
immutabili, la verifica dei tag e la riconciliazione del registry. La CI simula una
pubblicazione interrotta, una ripresa, un digest in conflitto, un canale RC e un
tag non correlato su endpoint Git e npm isolati. Consulta la
[procedura di rilascio per i maintainer](../community/contributing.md#release-process).

G01 e G02 implementano l'ammissione firmata del destinatario per gli arresti gestiti degli stack e il ripristino dei rilasci applicativi conservati. PostgreSQL
identifica il leader corrente e SQLite conserva l'epoca più alta di ciascun destinatario.
Il test di subentro trasferisce la leadership dopo il passo applicativo e verifica che
il controller precedente non possa ritirare l'infrastruttura, nemmeno dopo aver ricreato il
destinatario. I metodi del protocollo del nodo richiedono un'identità macchina. Il trasferimento della leadership
richiede un amministratore. CLI e Console mostrano il nodo, l'epoca e l'esito della ricevuta.
L'accettazione del ripristino trasferisce un lease PostgreSQL reale tra avvii applicativi consecutivi e controlla che il vecchio controller non possa inviare il successivo. I test dell'owner esercitano processi reali ed evidenze di rilascio. L'attivazione della flotta e l'accettazione end-to-end live sono gate separati. Le allocazioni precedenti
richiedono evidenze esplicite di proprietà. Provisioning, routing e ripristino stateful
necessitano ancora di fencing specifico per operazione.

Il candidato Xec 0.13 di G03 sposta l'implementazione del protocollo in `@xec-sh/ssh`.
Si tratta di un fork gestito internamente derivato da `ssh2`, con l'attribuzione MIT originale;
non è un protocollo SSH inventato ex novo. Il pacchetto gestisce autenticazione,
verifica dell'host, canali, SFTP, forwarding e lease di connessione. Core gestisce
l'adattamento dell'esecuzione e mappa i guasti remoti nel proprio contratto di esito comune.
Le applicazioni SSH dirette importano il pacchetto condiviso; l'automazione di Omnitron usa
l'adattatore di Core e il suo driver di terminale usa `SSHClient`.

Le policy di trust e autenticazione fanno parte dell'identità della connessione. Una connessione
in pool rivalida il trust prima di un nuovo prestito; un rifiuto del trust impedisce nuovo
lavoro senza terminare silenziosamente un altro lease attivo. Il controllo rigoroso dell'host
è l'impostazione predefinita. Comandi, listener inoltrati e trasferimenti mantengono i propri
limiti di richiesta e la propria cancellazione. Dopo l'invio di un comando, la perdita del trasporto
può lasciarne l'esito sconosciuto; la cancellazione non è una prova che il processo remoto
si sia arrestato e non autorizza mai la riesecuzione automatica. I tunnel attivi mantengono i propri lease
nonostante le scadenze di inattività e di durata. La pulizia normale riprende dopo il rilascio e gli
errori di pulizia restano osservabili dall'owner.

I test con peer indipendente e su artefatti installati del pacchetto coprono pacchetti
malformati, overflow della finestra di ricezione, scritture bufferizzate durante la chiusura del canale, scritture
ChaCha annidate, gestione delle risposte e della chiusura SFTP, autenticazione, trust della chiave host
e pulizia delimitata. Il successo dei test sui sorgenti costituisce un'evidenza per tali input sorgente;
non stabilisce l'accettazione dei futuri archivi npm. G03 e G06 richiedono
gli stessi test e import pubblici da parte dei consumer rispetto alla chiusura selezionata dei pacchetti Core/SSH,
senza alcun alias ai sorgenti gemelli che supplisca a un contratto mancante. Dopo
l'attivazione, registra la versione in esecuzione e ripeti i controlli di ruolo, chiave host e sessione
tramite CLI e Console sui nodi target.
