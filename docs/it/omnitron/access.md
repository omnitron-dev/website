---
id: "it/omnitron/access"
slug: "/it/docs/omnitron/access"
title: "Accesso alla Console"
description: "Ruoli umani, permessi RPC effettivi, amministrazione degli account e revoca condivisi tra Console e CLI."
locale: "it"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Accesso alla Console {#console-access}

La pagina **Accesso** (`/access`) mostra i permessi dell'account corrente. Gli amministratori possono creare account, modificare i ruoli e revocare le sessioni. `omnitron access` richiama lo stesso servizio `OmnitronAccess`. Il servizio viene eseguito su un master dotato di PostgreSQL e di un servizio di audit.

## Una sola policy su tutte le interfacce {#one-policy-across-interfaces}

Il daemon pubblica i metodi con i metadati `@Public({ auth: … })` di Titan. `OmnitronAccess.describe()` legge tali metadati dai servizi effettivamente registrati in Netron e li valuta tramite il validatore di accesso e il gestore delle autorizzazioni di Titan. Il browser riceve un catalogo di capacità `service.method`; non mantiene una seconda matrice ruolo-azione.

| Ruolo | Uso previsto | Esempi |
| --- | --- | --- |
| `viewer` | Osservare l'infrastruttura | Stato, log, metriche, stato di salute e cronologia dei deployment |
| `operator` | Gestire le applicazioni | Letture da viewer più ciclo di vita, deployment e operazioni consentite sui nodi |
| `admin` | Amministrare il control plane | Azioni da operator più account, configurazione, segreti, terminali SSH e automazione con codice arbitrario |

Le letture delle tracce (`getTrace`, `queryTraces`, `getServiceMap`) consentono l'accesso ai viewer.
L'acquisizione delle tracce (`ingestSpan`, `ingestBatch`) scrive dati di monitoraggio e richiede
`operator` o `admin`; l'accesso viewer non include l'invio di telemetria.
Questi metodi RPC non concedono implicitamente l'accesso alle identità macchina.

Questi sono i ruoli del daemon esistenti, definiti tramite `@omnitron-dev/access/roles`. I permessi esatti derivano da ciascun metodo RPC, non da questo riepilogo. `service_role` è un'identità macchina separata e non può essere assegnata a un account umano.

Il punto di ingresso mirato `@omnitron-dev/prism/auth` di Prism fornisce le guardie senza importare form o layout di autenticazione. La Console controlla la navigazione, l'accesso alle pagine, i controlli di modifica e le finestre di dialogo utilizzando il catalogo. Quando è visibile, si aggiorna ogni 15 secondi; un aggiornamento non riuscito azzera i permessi effettivi finché la verifica non va a buon fine. Un cambio di ruolo viene applicato dal server indipendentemente da questo intervallo di aggiornamento.

Un permesso del catalogo descrive una regola a livello di metodo. La titolarità delle risorse, le sessioni attive e altri controlli continuano ad applicarsi durante l'invocazione. Le policy dinamiche che richiedono gli argomenti della chiamata sono contrassegnate come **Condizionale** e la UI non le concede in modo speculativo. Un controllo nascosto non sostituisce mai l'autorizzazione lato server.

## Gestire gli account {#manage-accounts}

In **Accesso → Account della Console**, crea un account nominativo con il ruolo meno privilegiato adatto allo scopo. In fase di creazione viene assegnato per impostazione predefinita il ruolo viewer. I nomi utente ammettono da 1 a 128 caratteri tra lettere, cifre e `. _ @ + -`, iniziando con una lettera o una cifra. La password iniziale e le modifiche successive utilizzano la stessa validazione: almeno 15 caratteri Unicode e al massimo 256 byte UTF-8. I segreti non vengono mai inclusi negli elenchi degli account o nei dettagli di audit.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Da terminale, `--password-stdin` apre un prompt nascosto. Una pipe viene letta fino a EOF. Non inserire password negli argomenti della shell o negli script salvati nel repository. La creazione degli account nel browser richiede HTTPS, con un'eccezione per loopback nello sviluppo locale.

Gli elenchi degli account contengono al massimo 100 voci e un cursore di continuazione. Usa `omnitron access users --after <id>` per la pagina successiva. L'opzione globale `--json` è supportata.

### Accessi simultanei {#concurrent-sign-ins}

Le verifiche errate della password per lo stesso account si accumulano in PostgreSQL anche quando più richieste arrivano contemporaneamente. Una volta bloccato, l'account rifiuta i nuovi accessi fino alla scadenza registrata. Un accesso riuscito riverifica il record corrente della password, lo stato di blocco e il ruolo, quindi crea la sessione e azzera il contatore in un'unica transazione. Un errore del database esegue il rollback di entrambe le scritture. La stessa policy si applica quando una richiesta della Console raggiunge il servizio tramite HTTP o WebSocket.

## Modificare i ruoli e revocare le sessioni {#change-roles-and-revoke-sessions}

Verifica prima il ruolo corrente, quindi invialo come valore precedente atteso:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Le modifiche di ruolo sono serializzate in PostgreSQL e rivalidano l'attore all'interno della transazione. Un ruolo atteso obsoleto fallisce anziché sovrascrivere la modifica di un altro amministratore. L'ultimo amministratore non può essere declassato. Un amministratore umano non può modificare il proprio ruolo; utilizza un altro amministratore. La CLI locale riservata al proprietario mantiene il proprio percorso di ripristino autorizzato dal sistema operativo.

La modifica di un ruolo elimina le sessioni di quell'account e registra `account.role.change` nella stessa transazione. La creazione di un account registra `account.create`; la revoca esplicita registra `account.sessions.revoke`. Se l'inserimento di audit fallisce, la transazione esegue il rollback. Consulta gli eventi in **Audit** o con `omnitron audit --resource account`.

Il registro di audit distingue un chiamante umano o da CLI locale (`user`), un peer del control plane (`service`) e le attività autonome del daemon (`system`). Un servizio mantiene il proprio ID soggetto autenticato; possedere un ID non lo trasforma in un utente umano. Console e CLI mostrano il tipo di servizio accanto a tale ID. Le righe di audit esistenti conservano le evidenze originali e non vengono rietichettate retroattivamente.

Dopo il commit, il daemon invalida i token memorizzati nella cache e rimuove l'autorità dai peer persistenti ammessi. Una validazione già in corso non può ripristinare un permesso in cache dopo la revoca. SSH verifica la sessione attiva a ogni operazione e durante il controllo periodico del ciclo di vita ogni due secondi. L'account deve effettuare nuovamente l'accesso per ottenere il nuovo ruolo.

Ogni invocazione HTTP, WebSocket e TCP autenticata verifica inoltre la propria identità ammessa. I JWT umani richiedono una sessione attiva sul master (`sid`); un ruolo firmato senza sessione non è sufficiente. Un cambio di ruolo rifiuta un peer esistente anziché modificarne i permessi dopo il controllo del metodo. Un JWT scaduto deve essere rinnovato anche se il relativo socket rimane connesso. Un'interruzione dell'archivio delle sessioni restituisce `503 SESSION_STORE_UNAVAILABLE`, non una falsa revoca.

Le sottoscrizioni agli eventi riverificano l'autorità prima di ogni consegna. Ciascun peer ha un invio in corso, al massimo 256 eventi in coda e 1 MiB di payload in coda; un singolo evento è limitato a 256 KiB. Un errore di autorizzazione, un timeout di consegna o un overflow chiude lo stream in modo che la Console riprenda il polling. Si tratta di uno stream di notifiche live, non di un registro eventi riproducibile; la riconnessione aggiorna lo stato autorevole.

La revoca termina le sessioni; non disabilita un account né ne modifica la password. Il titolare può effettuare nuovamente l'accesso. La modifica della propria password preserva la sessione del chiamante e revoca le altre. La disconnessione invalida inoltre l'autorità memorizzata in cache per la sessione interessata.

## Ambito e punti di estensione {#scope-and-extension-points}

I ruoli della Console governano l'amministrazione dell'infrastruttura. Gli utenti delle applicazioni, le appartenenze alle organizzazioni e le policy specifiche dei tenant appartengono al livello di accesso dell'applicazione; consulta [Autenticazione e autorizzazione](../auth/index.md). La selezione di un progetto nella Console filtra l'area di lavoro e **non** costituisce un confine di sicurezza tra tenant.

Questa release gestisce i tre ruoli fissi del daemon. Non aggiunge la modifica di ruoli personalizzati, i permessi per singolo progetto, gli inviti, la sospensione degli account, l'SSO, le passkey generiche per l'accesso degli utenti alla Console o la registrazione MFA (il ripristino del proprietario dell'installazione utilizza una procedura separata con passkey dedicata sotto `/auth/owner-recovery/enroll`; vedi [Ripristino del proprietario dell'installazione](./auth-rbac.md#installation-owner-recovery)). I soli campi del secondo fattore nel database non abilitano tali flussi. Aggiungi queste funzionalità tramite la policy di accesso condivisa e l'autorizzazione lato server prima di esporre i relativi controlli nella Console.

## Attivazione {#activation}

Aggiorna il backend del master e la Console come un'unica release. Prima di commutare il
frontend servito, verifica `omnitron access show` rispetto al master riavviato.
Un daemon più vecchio privo di `OmnitronAccess` non può fornire il catalogo dei permessi;
la nuova UI nega quindi l'accesso anziché inventare autorizzazioni. Consulta il
[flusso di build della Console](./console.md#production-build) per preparare gli asset di validazione
senza sostituire un frontend in esecuzione.

## Implementazione e validazione {#implementation-and-validation}

L'implementazione si trova in `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` e `webapp/src/auth/access.tsx`. I nuovi metodi pubblici compaiono automaticamente nel catalogo; le nuove azioni della UI devono utilizzare il rispettivo permesso RPC tipizzato.

I test di integrazione esercitano transazioni PostgreSQL reali e autorizzazione HTTP: confini tra ruoli, modifiche obsolete, protezione dell'ultimo amministratore, rollback in caso di errore di audit e revoca dei token in cache. Un test di regressione HTTP separato verifica che i viewer possano leggere le tracce ma non possano
inviare span o batch, e che le chiamate rifiutate non raggiungano mai il collector.
I test nel browser coprono permessi in attesa, aggiornamento non riuscito, modifiche agli account e isolamento dei viewer. Vedi [Area di lavoro SSH](./terminal.md) per la titolarità e i limiti specifici del terminale.

## Automazione e agenti futuri {#automation-and-future-agents}

I metodi delle pipeline Xec richiedono `admin`, incluse le letture delle definizioni e della cronologia delle esecuzioni. Un'esecuzione rivalida la sessione umana e richiede un intento di audit durevole e la revisione verificata della definizione. I diritti sul ciclo di vita delle applicazioni di un operator non concedono l'esecuzione arbitraria di shell. Vedi [Automazione Xec](./automation.md).

Le build di release seguono lo stesso confine: gli operatori compilano il codice del progetto registrato
utilizzando le impostazioni dichiarate. Una sorgente SDK esplicita o una sovrascrittura non vuota dell'ambiente
richiede un amministratore rivalidato e un intento di audit durevole prima
dell'esecuzione. Entrambe possono cambiare quale codice viene eseguito dagli strumenti. I record di audit includono solo
i nomi delle variabili d'ambiente, non i loro valori; la revoca durante la scrittura di audit
impedisce l'avvio della build.

Il server MCP locale utilizza il socket Unix amministrativo del proprietario del daemon. La selezione degli strumenti in un client agente non riduce tale autorità sottostante. Non si tratta di un'identità delegata. Gli agenti integrati richiedono un broker, worker isolati e permessi delimitati alle risorse valutati da questo stesso livello di accesso; il documento sulla [progettazione degli agenti](./agents.md) descrive i confini e i test di accettazione. Tale percorso delegato non è ancora abilitato.
