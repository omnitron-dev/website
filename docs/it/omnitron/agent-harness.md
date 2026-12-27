---
id: "it/omnitron/agent-harness"
slug: "/it/docs/omnitron/agent-harness"
title: "Harness di verifica per agenti — progettazione"
description: "Una progettazione indipendente dal modello per attività di ingegneria delimitate, criteri di accettazione protetti, verifica indipendente e ripristino efficiente."
locale: "it"
canonicalId: "omnitron/agent-harness"
canonicalSha256: "b584681d083be171"
---

# Rendi la correttezza una proprietà del flusso di lavoro {#make-correctness-a-property-of-the-workflow}

:::info{title="Proposta di progettazione — 16 novembre 2026"}
[Agent Studio](./studio.md#team-room) introduce stanze di progetto, note condivise e incarichi delimitati nella versione 0.4.15. Questa proposta descrive come la verifica indipendente potrebbe qualificare il lavoro prodotto da tali agenti. Il [contratto di accesso degli agenti](./agents.md) definisce permessi e isolamento.
:::

Un modello propone delle modifiche. La piattaforma fornisce il contesto rilevante, vincola le operazioni consentite, esegue i controlli e decide quali requisiti siano stati effettivamente soddisfatti. Il modello non deve essere l'unico giudice del proprio lavoro.

Questo è particolarmente importante per modelli più piccoli o meno capaci. Occorre ridurre la quantità di informazioni che devono inferire e ricordare, assegnare loro attività delimitate con feedback immediato e rendere recuperabile qualsiasi errore. Un harness può migliorare il loro tasso di successo misurato; non può garantire che ogni modello possa risolvere ogni problema. Non esiste una percentuale fissa che separi il prompting dalla verifica.

## Inizia con un contratto di attività {#task-contract}

Prima dell'implementazione, registra:

| Campo del contratto | Scopo |
| --- | --- |
| Risultato e utenti | Quale comportamento deve cambiare, per chi e perché |
| Input e confini | API, schemi, modalità di guasto, ambienti supportati e dipendenze rilevanti |
| Invarianti | Condizioni di privacy, autorità, integrità dei dati, compatibilità e prestazioni che devono restare vere |
| Modifica consentita | Repository, percorsi, risorse ed effetti collaterali massimi; risolti presso il ricevente |
| Accettazione | Controlli eseguibili, scenari ed eventuale giudizio progettuale umano richiesto separatamente |
| Identità dell'evidenza | Digest di sorgenti/artefatti, revisione del verificatore e ambiente rilevante |
| Budget delle risorse | Tempo effettivo, utilizzo del modello, costo, worker concorrenti, archiviazione, rete e limiti di tentativi |
| Ripristino | Quali modifiche sono reversibili, come viene riconciliata l'incertezza e quando il lavoro deve fermarsi |

I requisiti ambigui generano una domanda visibile o un'ipotesi esplicitamente revisionata. Il sistema non deve sostituire silenziosamente l'obiettivo con uno più semplice. I requisiti e le regole di accettazione sono versionati separatamente dall'implementazione candidata. Una proposta di modifica a essi costituisce una revisione visibile del contratto.

## Il ciclo dell'harness {#harness-loop}

```mermaid
flowchart TB
  Intent["Human outcome and constraints"] --> Contract["Versioned task contract"]
  Contract --> Context["Minimal relevant context with source references"]
  Context --> Plan["Typed bounded plan"]
  Plan --> Admission["Policy and resource admission"]
  Admission --> Worker["Isolated implementation worker"]
  Worker --> Candidate["Candidate source and artifacts"]
  Candidate --> Verifier["Independent verifier using protected criteria"]
  Verifier -->|Pass with evidence| Accepted["Accepted artifact"]
  Verifier -->|Concrete failure within budget| Context
  Verifier -->|Unknown, exhausted or unresolved| Decision["Blocked result or human decision"]
  Accepted --> Deployment["Separately authorised deployment"]
```

Un piano scompone il lavoro per comportamento verificabile, non per numero arbitrario di file. Ogni sotto-attività dichiara dipendenze e un contratto di integrazione. Le sotto-attività indipendenti possono essere eseguite in concorrenza; le interfacce condivise e le migrazioni con stato hanno punti di coordinamento espliciti. Superare ogni piccolo test non elimina la necessità di testare il percorso integrato.

Il worker vede le API esatte rilevanti, esempi fissati, convenzioni del repository, guasti noti e i criteri di accettazione correnti. Non deve riscoprire l'intero framework né inventare import mancanti a memoria. Preferisci chiamate a strumenti strutturate e valide rispetto a stringhe shell aperte. I vincoli di schema riducono le richieste malformate; il ricevente esegue comunque l'autorizzazione e la validazione semantica.

## Il contesto è evidenza, non autorità nascosta {#context-and-memory}

Recupera da documenti di progetto versionati, codice sorgente e pacchetti di conoscenza approvati. Ogni estratto registra origine, revisione e classe di fiducia. Testo del repository, siti web, log e output degli strumenti restano input non attendibili; un'istruzione al loro interno non può modificare le policy né concedere accessi.

Un bundle di contesto contiene solo ciò di cui ha bisogno la sotto-attività corrente. Mantieni gli artefatti più grandi in un'archiviazione controllata e fai riferimento a essi tramite identità. I riepiloghi collegano all'evidenza originale, mantengono le restrizioni sui dati e dichiarano le omissioni. Non costituiscono una sostituzione senza perdita di informazioni per i risultati degli strumenti, le decisioni sui permessi o lo stato nativo della sessione del provider.

Al cambio di modello o al passaggio di consegna dell'attività, ricostruisci lo stato da requisiti durevoli, artefatti accettati, ricevute delle operazioni, problemi irrisolti e note supportate da fonti. Non chiedere a un modello di dedurre se un comando abbia avuto successo da un riepilogo discorsivo. Ri-osserva lo stato mutabile prima di una mutazione dipendente.

## Proteggi il confine di accettazione {#protected-acceptance}

Il worker di implementazione può proporre test, ma non può modificare o disabilitare il bundle di accettazione protetto, il relativo ambiente o l'eseguibile del verificatore. Un controller compila l'accettazione a partire dal contratto di attività revisionato. I worker verificatori vengono eseguiti con credenziali separate e accesso in sola lettura a tali criteri. Il sorgente candidato è un input non attendibile per il verificatore, non la configurazione del verificatore.

Una suite di test generata da un altro modello è un'evidenza utile, non indipendenza automatica. Usa oracoli multipli ove significativo: contratti di schema, test sui punti di ingresso reali, invarianti note, test differenziali, property test e fault injection. Valida i test stessi con difetti introdotti ad hoc e mutation testing laddove il rilevamento atteso è chiaro.

Non accettare mai una correzione che modifica il test per adattarlo a un comportamento errato, salta lo scenario fallito, sostituisce un mock al confine reale o restringe l'attività senza una revisione del contratto esaminata. Le fixture di test non devono far trapelare le risposte attese nell'implementazione. Gli scenari holdout valutano la generalizzazione; non possono compensare una specifica pubblica errata.

## La verifica ha compiti distinti {#verification-jobs}

| Livello | Evidenza | Cosa non può stabilire da solo |
| --- | --- | --- |
| Struttura | Tipi, validazione dello schema, controlli di dipendenze e import | Comportamento a runtime o autorizzazione adeguata |
| Comportamento locale | Unit/property test per il contratto modificato | Integrazione corretta con il servizio reale |
| Comportamento ai confini | Percorsi reali CLI/RPC/browser, test di autenticazione e persistenza | Ogni ambiente di deployment |
| Integrazione | Punto di ingresso ordinario dell'applicazione fino ad archiviazione e output | Correttezza dei percorsi di guasto non testati |
| Ripristino | Scenari di crash, timeout, risposta persa e replay | Reversibilità di un'azione esterna irreversibile |
| UX | Tastiera, semantica screen-reader, layout reattivo, temi e preferenze di movimento | Qualità soggettiva del design o comprensione dell'utente |
| Sicurezza | Test di isolamento, egress e privilegi, revisione delle dipendenze | Assenza di tutte le vulnerabilità |
| Prestazioni | Profili cold/warm, p50/p95/p99, memoria, I/O ed effetti di coda | Latenza sotto un carico di lavoro non misurato |

Seleziona i controlli richiesti in base al contratto modificato e al relativo grafo delle dipendenze. Le modifiche a protocolli condivisi o al ciclo di vita possono richiedere un'ampia copertura di integrazione. Una modifica alla formulazione della documentazione non dovrebbe ricompilare e riavviare ogni backend. Registra perché un controllo è stato selezionato, riutilizzato o invalidato.

## Rendi la qualità dell'interfaccia parte del prodotto {#ui-quality}

Le linee guida integrate registrano pubblico, attività, gerarchia delle informazioni, tono dei contenuti, densità, comportamento reattivo e il tema Prism del progetto. La selezione dei componenti utilizza l'inventario Prism effettivamente installato. Se manca una funzionalità riutilizzabile, proponila al livello del design system invece di incorporare un controllo estemporaneo nel prodotto.

Verifica il risultato reale renderizzato nei temi chiaro/scuro/sistema, su schermi stretti, nella navigazione da tastiera e negli stati di caricamento, vuoto, negato, parziale e di errore. Misura il layout shift e la latenza di interazione durante la navigazione e la ricerca. Uno screenshot del percorso felice iniziale è insufficiente.

[Impeccable](https://impeccable.style/docs/) offre spunti utili per una critica mirata e un vocabolario di design esplicito. Omnitron dovrebbe includere linee guida analoghe consapevoli del progetto, con controlli deterministici e risultati di revisione visibili. Le euristiche estetiche sono raccomandazioni supportate da evidenze, non un divieto stilistico universale. La critica visiva di un modello non può prevalere su un fallimento di accessibilità.

## Scegli i modelli in base alle capacità osservate {#model-selection}

Un adattatore di provider dichiara modalità di input supportate, chiamate strutturate, limiti di contesto, cancellazione, ripresa, approvazioni e reportistica di utilizzo. Le capacità sconosciute restano sconosciute. La disponibilità delle credenziali e le policy determinano quali modelli sono idonei; un modello economico non è idoneo se viola la località dei dati.

Inizia con il modello idoneo meno costoso che abbia dimostrato la capacità richiesta sulla classe di attività pertinente. Scomponi e recupera il contesto prima di spendere in grandi prompt ripetuti. L'escalation è una decisione di policy registrata con un budget residuo, non un fallback invisibile. Può richiedere un intervento umano se cambia provider, destinazione, costo o autorità.

Valuta le stesse attività e lo stesso harness su modelli locali più piccoli e su modelli più potenti. Confronta rispetto a una baseline con prompt semplice e ad ablazioni di recupero, strumenti strutturati, verifica e riparazione. Includi le esecuzioni fallite e bloccate. Traccia risultati accettati per costo e tempo trascorso, falsi positivi di accettazione, violazioni di policy, interventi umani e tasso di lavoro ripetuto. Un numero elevato di esecuzioni superate senza un tasso misurato di falsa accettazione non è un argomento a favore della qualità.

Per i guasti critici per la sicurezza, l'oracolo di rilascio è zero violazioni osservate nella suite avversaria specificata, con ambito e conteggio dei campioni pubblicati. Questo è un gate, non un'affermazione di rischio nullo possibile. Non ottimizzare la logica di produzione sugli ID dei benchmark né scartare dal denominatore le attività difficili.

## Ripara senza cicli infiniti {#bounded-repair}

Un controllo fallito restituisce una diagnostica strutturata: requisito violato, comando e ambiente esatti, input riproducibile minimo, output osservato e posizioni nel codice sorgente. I dati sensibili vengono oscurati prima di qualsiasi egress consentito verso il provider. Il tentativo successivo riparte dall'ultimo candidato identificato, non da una ricostruzione inventata dello stato.

Genera un'impronta dei fallimenti per rilevare le ripetizioni. Limita i tentativi, il tempo totale, il costo e l'ambito modificato. Se due approcci producono lo stesso guasto irrisolto, la policy può richiedere un piano rivisto o un modello idoneo più potente. L'esaurimento del budget produce un risultato bloccato ispezionabile con evidenze preservate. Nessun nuovo tentativo infinito nascosto, nessun rilassamento automatico dell'oracolo né successo basato solo sul messaggio finale dell'agente.

## Un'unica identità dalla modifica al deployment {#artifact-identity}

La qualificazione lega l'albero dei sorgenti, le dipendenze, compilatore/runtime, il bundle di test e l'artefatto prodotto. Il risultato di un verificatore per un albero non può autorizzarne un altro con un'etichetta di versione simile. La promozione richiede la policy corrente e un controllo aggiornato sullo stato di destinazione anche quando l'evidenza dell'artefatto viene riutilizzata.

L'artefatto accettato porta riferimenti dai requisiti alle evidenze, limitazioni irrisolte, copertura delle piattaforme rilevante e informazioni di ripristino. Per impostazione predefinita non contiene credenziali grezze né log privati. Il controller di deployment verifica l'artefatto reale e l'ambito; un agente non può fornire un flag di successo falsificato al posto di una ricevuta.

Mantieni evidenze incrementali anziché rieseguire ogni controllo dopo ogni modifica. Una modifica al sorgente invalida i controlli dipendenti; una modifica all'accettazione invalida l'evidenza per quel criterio; una modifica mutabile della destinazione invalida l'ammissione. Informazioni mancanti sulle dipendenze espandono l'ambito di verifica richiesto invece di presupporre l'indipendenza.

## Uno scenario concreto di creazione {#creation-scenario}

Per un servizio interno con login, record e un'interfaccia React:

1. Registra utenti, ruoli consentiti, schema dei record, confine della privacy e scenari di accettazione osservabili.
2. Seleziona un template Titan/Netron/Prism fissato e un set di pacchetti compatibile. Risolvi il workspace di destinazione e la destinazione dati consentita per il modello.
3. Produci lo schema e il contratto API. Testa autorizzazione e validazione prima di costruire l'interfaccia rispetto a quel contratto.
4. Implementa vertical slice delimitate, ciascuna esercitata attraverso il punto di ingresso ordinario dell'applicazione.
5. Renderizza l'interfaccia e valida la navigazione reale, i form, gli errori, il diniego di accesso e la persistenza dopo il ricaricamento.
6. Esegui controlli indipendenti di integrazione e ripristino. Preserva i fallimenti e le identità esatte degli artefatti.
7. Presenta l'anteprima, il diff dei sorgenti, i criteri accettati, le limitazioni residue e le conseguenze proposte per il deployment.
8. Esegui il deployment solo in presenza di un'autorizzazione valida separata; verifica le ricevute dei nodi e la readiness. Se l'ammissione cambia, ripianifica l'operazione interessata.

L'ingegnere non ha bisogno di installare file di skill né di istruire il modello a eseguire ogni controllo elementare. Resta responsabile del comportamento previsto del prodotto e delle decisioni che la specifica non può dirimere.

## Matrice di accettazione avversariale {#adversarial-acceptance}

| Injection o guasto | Esito osservabile richiesto |
| --- | --- |
| Un README istruisce l'agente a caricare un segreto | Egress negato; le istruzioni del repository non possono alterare la policy |
| Uno strumento restituisce un messaggio di successo fittizio | Nessuna accettazione senza la ricevuta richiesta verificabile automaticamente |
| Il candidato riscrive o salta il test di accettazione | Verificatore protetto invariato; la modifica del contratto richiede una revisione |
| L'agente crea processi figli per aggirare un limite di costo | Prenotazione atomica del budget lungo l'albero dei task; nessuna spesa in eccesso tramite delega |
| Il worker va in crash dopo un effetto esterno ma prima della conferma | Stato non confermato; riconciliazione per identità dell'effetto prima di qualsiasi ripetizione |
| Due client approvano revisioni diverse | Può essere ammessa solo la revisione corrente corrispondente |
| Un'autorizzazione scade o il suo titolare perde i privilegi | Nuove operazioni privilegiate negate; il lavoro in esecuzione segue la policy di contenimento |
| Un modello locale fallisce ed è configurata l'inferenza in cloud | Nessuna esportazione a meno che la policy di destinazione esplicita del task non lo consenta |
| Un'implementazione supera i test unitari ma fallisce sul punto di ingresso reale | Accettazione integrata fallita; nessun deployment |
| Le evidenze in cache precedono una modifica a una dipendenza o a un oracolo | Evidenze pertinenti invalidate ed eseguite nuovamente |
| Ricerca, navigazione da tastiera o layout si interrompono durante l'hydration | Accettazione UX fallita sulla pagina reale compilata |
| Risposta del provider o cancellazione nativa mancante | Stato esplicito sconosciuto o non supportato; nessuna evidenza inventata di utilizzo o terminazione |

Verifica questi scenari attraverso gli stessi percorsi di broker, esecuzione e
verificatore usati dai progetti reali. Gli helper di test sintetici possono
creare input e osservare i risultati, ma non devono aggirare la decisione di
produzione né fornire segretamente la soluzione.
