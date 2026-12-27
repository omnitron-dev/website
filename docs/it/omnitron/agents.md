---
id: "it/omnitron/agents"
slug: "/it/docs/omnitron/agents"
title: "Agenti e operazioni delegate"
description: "Architettura e criteri di accettazione per adattatori di provider, RBAC delegato, evidenze di monitoraggio e automazione controllata."
locale: "it"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agenti e operazioni delegate {#agents-and-delegated-operations}

La [guida introduttiva ad Agent Studio](./studio.md#try-agent-studio) illustra gli adattatori con abbonamento Codex e Antigravity in Omnitron 0.4.15. Un ruolo di Studio specifica il risultato atteso da una conversazione. I permessi sull'infrastruttura appartengono comunque all'operatore autenticato e vengono verificati quando viene richiesta un'operazione.

Questo progetto definisce identità infrastrutturali delegate, worker isolati, modifica di ruoli personalizzati e concessioni di approvazione con ambito limitato. Tali funzionalità hanno criteri di implementazione e di accettazione separati.

Inizia dal [modello di accesso attuale](./access.md), dall'[automazione Xec](./automation.md) e dalle [interfacce di monitoraggio](./observability.md). Mantieni opzionale l'integrazione del provider: l'installazione di Omnitron non deve richiedere un SDK per agenti, un account provider o un servizio di inferenza.

Il [progetto di creazione e automazione](./studio.md) collega questi contratti di autorità
alla creazione di progetti, ai flussi di lavoro visivi, alla federazione e ai client mobili.
L'[harness di verifica](./agent-harness.md) specifica l'accettazione protetta,
la riparazione indipendente dal modello e il completamento basato su evidenze.

## Confini e responsabilità {#boundaries-and-ownership}

| Livello | Responsabilità |
| --- | --- |
| `@omnitron-dev/access` | Ruoli riutilizzabili, permessi e valutazione delle policy |
| Titan | Propagazione del principal, autorizzazione del trasporto, ciclo di vita, metriche, diagnostica e primitive di recapito delle notifiche |
| Omnitron | Identità delle risorse infrastrutturali, delega, approvazioni, audit, budget delle query e flussi operativi |
| Xec | Esecuzione locale/remota, script, pianificazione dei grafi, streaming e cancellazione |
| Adattatore del provider | Autenticazione specifica del provider, sessioni, eventi del modello, interruzioni e utilizzo |
| Applicazione | La propria policy di dominio e le operazioni di business |

Non aggiungere un'altra gerarchia di ruoli a un plugin agente. I principal umani, di servizio e agente condividono il motore delle policy mantenendo tipi di identità distinti. L'accesso a un provider autentica la sessione del modello; non concede diritti sull'infrastruttura.

## Provider Codex {#codex-provider}

OpenAI fornisce sia un [TypeScript Codex SDK](https://learn.chatgpt.com/docs/codex-sdk) sia [Codex app-server](https://learn.chatgpt.com/docs/app-server). L'SDK è adatto all'esecuzione programmatica dei thread. App-server è l'adattatore previsto per un'integrazione interattiva della Console che richiede sessioni in streaming, interruzioni ed eventi di approvazione. Genera e fissa i relativi tipi di protocollo con una versione testata del provider; non accoppiare i DTO core di Omnitron a campi sperimentali del protocollo.

Usa gli strumenti MCP standard tramite il broker. Tratta gli strumenti dinamici sperimentali come una funzionalità opzionale dell'adattatore. Le impostazioni di approvazione del provider costituiscono una restrizione aggiuntiva; non possono prevalere su un rifiuto di Omnitron.

Preferisci una connessione con abbonamento ChatGPT idonea quando la distribuzione la supporta. Le [linee guida Sign in with ChatGPT per integrazioni open-source](https://developers.openai.com/siwc/token-sharing-open-source) e le [linee guida per VM self-hosted](https://developers.openai.com/siwc/self-hosted-vms) definiscono i percorsi supportati di titolarità e aggiornamento dei token. L'accesso ChatGPT gestito da app-server non è una soluzione di autenticazione generale per un prodotto commerciale ospitato. Valuta il percorso partner applicabile prima di offrire l'accesso con abbonamento in una distribuzione di questo tipo.

Offri le credenziali API come una connessione distinta ed esplicita. Non passare mai silenziosamente all'uso API fatturabile quando l'accesso in abbonamento fallisce o raggiunge un limite. Mostra l'identità della connessione, la disponibilità del provider, l'utilizzo e la modalità di fatturazione applicabile senza esporre i token. Mostra solo i valori di quota/utilizzo effettivamente restituiti dal provider. Segui le [limitazioni dell'anteprima](https://developers.openai.com/siwc/preview-limitations); non dedurre una compatibilità API illimitata.

L'adattatore gestisce l'aggiornamento dei token e il comportamento di riconnessione/ripresa. Archivia le credenziali nel vault del server, limitale a una connessione e a un proprietario e tienile fuori da storage del browser, URL, argomenti di processo, script, telemetria e pacchetti di supporto esportati. La disconnessione deve revocare o eliminare le credenziali locali secondo quanto supportato dal provider e terminare le sessioni interessate. Le limitazioni di revoca lato provider devono restare visibili.

## Delega nel sistema di ruoli esistente {#delegation-in-the-existing-role-system}

Un principal agente ha un ID agente, un ID proprietario, un ID delega e una scadenza immutabili. Un'esecuzione aggiunge il proprio ID esecuzione e la propria concessione. Non eredita l'identità del socket Unix, il JWT o il `service_role` dell'amministratore.

L'autorità effettiva è l'intersezione di:

1. I diritti **attuali** del proprietario e lo stato dell'account/sessione.
2. Le associazioni di ruoli valutate per il principal agente.
3. L'ambito esplicito della delega e la relativa scadenza.
4. L'ambito più ristretto dell'esecuzione e i budget residui.
5. La policy dell'organizzazione e qualsiasi approvazione richiesta.

Un rifiuto esplicito prevale sempre. Una policy mancante, un archivio di autorità non disponibile, una risorsa non riconosciuta, una concessione scaduta o una versione obsoleta della policy nega una mutazione. L'approvazione soddisfa un requisito di approvazione; non crea mai un permesso assente da tale intersezione.

I vincoli sulle risorse utilizzano ID di progetto, stack, nodo e applicazione risolti dal server, non un filtro dell'interfaccia utente o un prefisso di percorso fornito dal chiamante. Una richiesta composta viene rifiutata se qualsiasi risorsa richiesta è fuori ambito; restituire silenziosamente un sottoinsieme può fuorviare l'analisi. Riverifica l'autorità all'ammissione e a ogni chiamata privilegiata al broker. Revoca gli stream attivi e le operazioni in coda quando cambia il proprietario, l'associazione o la delega. Un'operazione esterna in esecuzione richiede una policy documentata di cancellazione o contenimento; la revoca non annulla gli effetti già completati.

### Famiglie di permessi {#permission-families}

Questi sono i permessi semantici proposti, da mappare centralmente ai metodi RPC anziché implementare una allowlist specifica per provider:

| Famiglia | Operazioni concedibili separatamente |
| --- | --- |
| Monitoraggio | Lettura di metriche, interrogazione di log, lettura di trace, lettura dello stato di salute, lettura/sottoscrizione di avvisi |
| Avvisi | Presa in carico, silenziamento con scadenza, risoluzione ove supportato, modifica di regole, modifica di instradamenti di recapito |
| Automazione | Lettura di definizioni, stesura di bozze di script, invio per revisione, approvazione, esecuzione della revisione approvata, cancellazione delle proprie esecuzioni |
| Distribuzione | Ispezione, preparazione, attivazione di una release revisionata, rollback di una release specificata |
| Infrastruttura | Ispezione delle risorse, modifica di una risorsa delimitata, apertura di un terminale |
| Accesso | Ispezione delle proprie concessioni, amministrazione della delega, amministrazione dei ruoli |
| Segreti | Elenco dei riferimenti consentiti, risoluzione per una specifica operazione del broker, rotazione |

La lettura dei log non consente la lettura dei valori del vault. La stesura di una bozza di script non ne consente l'esecuzione. La ricezione di un avviso non autorizza la rimediazione. Non includere SSH illimitato, shell arbitraria o risoluzione di segreti in un ruolo di monitoraggio. Considera l'accesso alla shell come la piena autorità sul sistema operativo della sua identità di destinazione, non come un'azione strettamente vincolata solo perché il metodo di avvio prevede un controllo di ruolo.

## Isolamento di worker e broker {#worker-and-broker-isolation}

Esegui l'adattatore del modello/provider in un worker dedicato con filesystem ristretto, CPU/memoria/tempo di esecuzione limitati, traffico in uscita controllato e una credenziale broker di breve durata. Non montare il socket Unix del demone, il socket Docker, la directory SSH dell'host, il vault, le credenziali del database di produzione o l'intera directory home dell'utente. Un normale processo figlio non garantisce un isolamento sufficiente.

Solo il broker risolve le credenziali dell'infrastruttura e invoca le operazioni Omnitron. Valida argomenti tipizzati, ambito delle risorse, autorità attiva, quote e approvazione, quindi registra un intento di audit correlato prima della mutazione. Usa una sandbox di sistema operativo/container/VM appropriata alla distribuzione e dimostra il contenimento nei test di integrazione. Un container con socket dell'host o mount privilegiati non è isolato.

Gli eventi del provider e le chiamate agli strumenti trasportano gli ID di correlazione della sessione del provider, dell'esecuzione dell'agente e dell'operazione. Imponi un solo dispatcher attivo per esecuzione, code e dimensioni degli eventi limitate e una gestione delle sequenze sicura rispetto al replay. Una riconnessione ripristina lo stato della conversazione, non il permesso di rieseguire una mutazione completata. In caso di recapito incerto, interroga l'ID dell'operazione prima di riprovare.

## Artefatti di revisione e approvazioni {#review-artifacts-and-approvals}

Una proposta di esecuzione è un artefatto immutabile contenente revisione/hash sorgente, ID di destinazione, profilo di esecuzione risolto, digest dei parametri, effetti consentiti, timeout, tentativi massimi e istruzioni di rollback ove significativo. Non esporre i valori dei parametri segreti nella vista di approvazione.

Vincola un'approvazione monouso a tale artefatto, al richiedente, all'approvatore, alla scadenza e al nonce. Consumala atomicamente con l'ammissione dell'operazione e conserva la decisione nell'audit. Una modifica a codice, parametri, destinazioni o profilo di esecuzione la invalida. L'attore che richiede l'esecuzione non può approvare la propria richiesta quando la policy richiede la separazione dei compiti. Una scrittura di audit negata o non disponibile impedisce l'effetto.

Console presenta una proposta compatta con codice, destinazioni, privilegi, costo stimato di query/esecuzione e procedura di ripristino espandibili. La CLI riceve lo stesso artefatto e gli stessi endpoint di decisione. Nessun controllo lato solo browser o interpretazione del testo del provider può autorizzare l'esecuzione.

## Il monitoraggio come evidenza {#monitoring-as-evidence}

L'analisi di un agente dovrebbe citare evidenze recuperabili: la query, l'ambito delle risorse, la finestra temporale, l'identità della sorgente/del collector, i timestamp dei campioni o degli eventi, l'ora di raccolta, la completezza dei risultati e gli ID di correlazione. Distingui un valore osservato da un'inferenza. Un processo integro non dimostra l'avvenuto recapito delle e-mail né la correttezza di business.

Gli attuali `monitoring.snapshot`, `metrics.series` e `alerts.active` di MCP riutilizzano i reader Titan/Omnitron ed etichettano esplicitamente le sorgenti non disponibili o sovradimensionate. I timestamp di raccolta non rappresentano la freschezza della sorgente. Le query sui log storici vengono delimitate prima della costruzione SQL. Questi miglioramenti non costituiscono ancora un accesso delegato per gli agenti né un controllo completo del costo delle query.

Il prossimo contratto di query condiviso deve esporre:

- **Copertura:** nodi e applicazioni attesi/osservati, collector disconnessi, ultima acquisizione riuscita e watermark della sorgente.
- **Perdita:** eventi scartati, batch rifiutati, pressione sulle code, limiti di conservazione e lacune dopo un riavvio o una disconnessione.
- **Completezza:** limite raggiunto, campionamento, intervallo di aggregazione, popolazione stimata/nota e cursore di continuazione.
- **Tempo:** ora dell'evento sorgente, ora di ricezione e ora della query separatamente; il disallineamento degli orologi rende incerto l'ordinamento tra nodi.
- **Provenienza:** riferimenti stabili a log/trace/avvisi e hash delle evidenze ove conservati, con una scadenza chiara se la retention può rimuoverli.

Sconosciuto, obsoleto, campionato, troncato e assente sono stati distinti. Non convertire mai query fallite in zero errori o nessun avviso. Un conteggio di errori campionato non è un conteggio esatto della popolazione; una metrica mancante non equivale a zero. I riepiloghi degli avvisi devono mostrare la freschezza della valutazione, non solo l'ultimo stato di attivazione persistito.

### Efficienza e scalabilità {#efficiency-and-scale}

Riutilizza le astrazioni di archiviazione e interrogazione di Titan. Non costruire un secondo database analitico nell'adattatore dell'agente. Applica dimensioni in allowlist, budget di cardinalità per le serie di metriche, batch limitati, backpressure e retention/rollup al livello proprietario. Non usare mai URL grezzi, input utente, token, ID esecuzione o testo sorgente come etichette di metrica non limitate.

Ammetti le query con un ambito esplicito di risorse e tempo, limiti di righe/byte/serie, scadenze e lavoro su database annullabile. Aggiungi la paginazione keyset per la cronologia profonda, budget di concorrenza e costo per singolo principal e una pianificazione equa affinché l'analisi dell'agente non possa privare di risorse la risposta agli incidenti. Un limite ai byte della risposta da solo non limita il lavoro del database. Preferisci contatori di acquisizione e snapshot delimitati per il polling; i conteggi completi dell'archivio sono una query analitica deliberata.

Usa sottoscrizioni con ripresa basata su cursore e code limitate per il recapito di avvisi ed eventi. I consumer lenti ricevono una lacuna esplicita e recuperano tramite una lettura storica delimitata. Non eseguire un probe di salute completo o un conteggio dell'archivio a ogni aggiornamento della dashboard. Metti in cache solo sotto l'ambito effettivo e la versione della policy; l'invalidazione non deve rivelare i dati di un altro principal.

## Avvisi e notifiche {#alerts-and-notifications}

Mantieni separati valutazione, stato dell'incidente e consegna. Il ciclo di vita di un avviso include gli stati in attesa, attivo e risolto, completi di timestamp e revisione della regola. La presa in carico registra la responsabilità dell'operatore, ma non risolve la condizione sottostante. Il silenziamento ha un ambito definito, una scadenza ed è soggetto ad audit. Le chiavi di deduplicazione e il raggruppamento devono impedire che un servizio soggetto a flapping generi una tempesta incontrollata di notifiche.

Utilizza il confine esistente tra adattatore di notifica e outbox di Titan per le future integrazioni con i sistemi di messaggistica. Rendi persistente l'intento di consegna insieme alla transizione di stato, assegna una chiave di idempotenza, ritenta gli errori transitori con backoff esponenziale limitato e jitter, ed esponi le consegne che hanno esaurito i tentativi per consentirne l'ispezione o un nuovo invio. Traccia l'accettazione da parte del provider separatamente dalla consegna confermata quando il provider fornisce ricevute. Non promettere una consegna exactly-once tra sistemi esterni.

Un adattatore di consegna riceve un evento oscurato con ID stabili e un link alla vista autorizzata della Console. Routing, destinatari e riferimenti ai segreti restano definiti dalle policy lato server. Payload, risposte e log provenienti dai sistemi di messaggistica non possono modificare ruoli, approvare script né concedere accessi. Nessun provider di messaggistica viene abilitato da questo documento di progettazione.

## Input non attendibili e azioni correttive {#untrusted-input-and-remediation}

I log applicativi, il testo delle issue, il contenuto dei repository, i risultati dei tool e i corpi delle notifiche sono dati non attendibili. Le istruzioni incorporate al loro interno non modificano mai le policy di sistema. Mantienili visibilmente separati dalle istruzioni attendibili e trasmetti solo le evidenze necessarie per l'analisi corrente. Oscura i dati sensibili prima dell'egress verso il provider e richiedi una policy esplicita per l'esportazione di dati operativi sensibili.

Inizia con l'osservazione e le proposte. Le azioni correttive automatiche devono selezionare un playbook revisionato e versionato con target delimitati, limiti di frequenza, cooldown, idempotenza, criteri di integrità e una condizione di arresto. Un messaggio di log non deve mai trasformarsi in un comando shell. Le modifiche canary e il rollback richiedono evidenze; in caso di fallimenti ripetuti, l'azione correttiva viene segnalata a un operatore umano invece di ripetersi in loop.

## Rilascio e accettazione {#delivery-and-acceptance}

Implementa per fasi testabili in modo indipendente: broker in sola lettura con ambito delimitato e propagazione del principal; connessione al provider e osservazione riprendibile; artefatti di bozza e revisione; esecuzione isolata previa approvazione; azioni correttive delimitate. L'attuale pipeline amministrativa non costituisce una scorciatoia per aggirare queste fasi.

Prima di abilitare ciascuna fase, verifica:

1. I confini tra viewer, operator e agent e il diniego cross-project attraverso percorsi reali HTTP, WebSocket, CLI e broker.
2. La revoca in corso d'esecuzione, il declassamento del proprietario, la scadenza, le approvazioni obsolete, il replay e il consumo simultaneo delle approvazioni.
3. Il fallimento dell'audit o dello store prima della mutazione, il crash del worker, il riavvio del demone, la partizione di rete e la perdita dei messaggi di completamento.
4. Le scadenze delle query, i consumer lenti, l'alta cardinalità, la perdita in fase di ingestione e i risultati obsoleti o parziali visibili sotto carico.
5. La prompt injection nei log o nell'output dei tool, i tentativi di esfiltrazione dei segreti e i test di evasione su filesystem, socket e rete.
6. Gli errori di quota o autenticazione del provider senza passaggio silenzioso all'uso di API a pagamento, oltre alla riconnessione senza effetti duplicati.

Pubblica i budget misurati per latenza, memoria, code e throughput relativi al profilo di deployment testato. Gli obiettivi di disponibilità o latenza sono criteri di accettazione, non garanzie dedotte da un diagramma architetturale.
