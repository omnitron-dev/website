---
id: "it/omnitron/access"
slug: "/it/docs/omnitron/access"
title: "Accesso alla Console"
description: "Ruoli umani, permessi RPC effettivi, amministrazione degli account e revoca condivisi tra Console e CLI."
locale: "it"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Accesso alla Console {#console-access}

La pagina **Access** (`/access`) mostra i permessi dell'account corrente. Gli amministratori possono creare account, modificare i ruoli e revocare le sessioni. `omnitron access` richiama lo stesso servizio `OmnitronAccess`. Il servizio viene eseguito su un master con PostgreSQL e un servizio di audit.

## Un'unica policy tra le interfacce {#one-policy-across-interfaces}

Il demone pubblica i metodi con i metadati Titan `@Public({ auth: … })`. `OmnitronAccess.describe()` legge tali metadati dai servizi effettivamente registrati in Netron e li valuta tramite il validatore di accesso e il gestore delle autorizzazioni di Titan. Il browser riceve un catalogo delle capacità `service.method`; non mantiene una seconda matrice ruolo-azione.

| Ruolo | Uso previsto | Esempi |
| --- | --- | --- |
| `viewer` | Osservare l'infrastruttura | Stato, log, metriche, stato di salute e cronologia dei deployment |
| `operator` | Gestire le applicazioni | Letture del ruolo viewer più ciclo di vita, deployment e operazioni consentite sui nodi |
| `admin` | Amministrare il control plane | Azioni del ruolo operator più account, configurazione, segreti, terminali SSH e automazione con codice arbitrario |

Le letture delle tracce (`getTrace`, `queryTraces`, `getServiceMap`) sono consentite ai viewer.
L'acquisizione delle tracce (`ingestSpan`, `ingestBatch`) scrive dati di monitoraggio e richiede
`operator` o `admin`; l'accesso viewer non include l'invio di telemetria.
Questi metodi RPC non concedono implicitamente l'accesso alle identità macchina.

Questi sono i ruoli esistenti del demone, definiti tramite `@omnitron-dev/access/roles`. I permessi esatti derivano da ciascun metodo RPC, non da questo riepilogo. `service_role` è un'identità macchina separata e non può essere assegnata a un account umano.

L'entry point ristretto `@omnitron-dev/prism/auth` di Prism fornisce le guardie senza importare form o layout di autenticazione. La Console controlla l'accesso alla navigazione, l'ingresso alle pagine, i controlli di modifica e le finestre di dialogo utilizzando il catalogo. Quando è visibile, esegue un aggiornamento ogni 15 secondi; un aggiornamento non riuscito azzera i permessi effettivi finché la verifica non ha successo. Un cambio di ruolo viene applicato dal server indipendentemente da questo intervallo di aggiornamento.

Un permesso nel catalogo descrive una regola a livello di metodo. La proprietà delle risorse, le sessioni attive e altri controlli continuano ad applicarsi durante l'invocazione. Le policy dinamiche che richiedono gli argomenti della chiamata sono contrassegnate come **Conditional** e la UI non le concede in modo speculativo. Un controllo nascosto non sostituisce mai l'autorizzazione lato server.

## Gestione degli account {#manage-accounts}

In **Access → Console accounts**, crea un account nominativo con il ruolo meno privilegiato adatto. Alla creazione, il ruolo predefinito è viewer. I nomi utente consentono da 1 a 128 caratteri tra lettere, cifre e `. _ @ + -`, iniziando con una lettera o una cifra. La password iniziale e le successive modifiche della password utilizzano la stessa validazione: almeno 15 caratteri Unicode e al massimo 256 byte UTF-8. I segreti non vengono mai inclusi negli elenchi degli account o nei dettagli di audit.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Su terminale, `--password-stdin` apre un prompt nascosto. Una pipe viene letta fino a EOF. Non inserire mai una password negli argomenti della shell o in script salvati nel repository. La creazione di account nel browser richiede HTTPS, con un'eccezione per il loopback nello sviluppo locale.

Gli elenchi di account contengono al massimo 100 voci e un cursore di continuazione. Usa `omnitron access users --after <id>` per la pagina successiva. L'opzione globale `--json` è supportata.

### Accessi simultanei {#concurrent-sign-ins}

I tentativi di verifica della password non riusciti per lo stesso account si accumulano in PostgreSQL anche quando arrivano più richieste contemporaneamente. Una volta bloccato, l'account rifiuta nuovi accessi fino alla scadenza registrata. Un accesso riuscito ricontrolla il record della password corrente, il blocco e il ruolo, quindi crea la sessione e azzera il contatore in un'unica transazione. Un errore del database annulla entrambe le scritture tramite rollback. La stessa policy si applica quando una richiesta della Console raggiunge il servizio tramite HTTP o WebSocket.

## Modifica dei ruoli e revoca delle sessioni {#change-roles-and-revoke-sessions}

Verifica prima il ruolo corrente, quindi invialo come valore precedente atteso:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Le modifiche ai ruoli sono serializzate in PostgreSQL e rivalidano l'attore all'interno della transazione. Un ruolo atteso obsoleto fallisce invece di sovrascrivere la modifica di un altro amministratore. L'ultimo amministratore non può essere declassato. Un amministratore umano non può modificare il proprio ruolo; utilizza un altro amministratore. La CLI locale riservata al proprietario mantiene il proprio percorso di ripristino autorizzato dal sistema operativo.

La modifica di un ruolo elimina le sessioni di quell'account e registra `account.role.change` nella stessa transazione. La creazione di un account registra `account.create`; la revoca esplicita registra `account.sessions.revoke`. Se l'inserimento nell'audit fallisce, la transazione esegue il rollback. Consulta gli eventi in **Audit** o con `omnitron audit --resource account`.

Il registro di audit distingue tra un chiamante umano o CLI locale (`user`), un peer del control plane (`service`) e l'attività autonoma del demone (`system`). Un servizio mantiene il proprio ID soggetto autenticato; avere un ID non lo trasforma in un utente umano. La Console e la CLI mostrano il tipo di servizio accanto a quell'ID. Le righe di audit esistenti mantengono le evidenze originali e non vengono rietichettate retroattivamente.

Dopo il commit, il demone invalida i token nella cache e rimuove i privilegi dai peer persistenti ammessi. Una validazione già in corso non può ripristinare un permesso memorizzato nella cache dopo la revoca. SSH verifica la sessione attiva a ogni operazione e durante il suo controllo periodico del ciclo di vita ogni due secondi. L'account deve effettuare nuovamente l'accesso per ottenere il nuovo ruolo.

Ogni invocazione autenticata tramite HTTP, WebSocket e TCP verifica inoltre la propria identità ammessa. I JWT umani richiedono una sessione attiva sul master (`sid`); un ruolo firmato senza una sessione non è sufficiente. Un cambio di ruolo rifiuta un peer esistente invece di modificarne i permessi dopo il controllo del metodo. Un JWT scaduto deve essere rinnovato anche se il relativo socket rimane connesso. Un'indisponibilità dell'archivio delle sessioni restituisce `503 SESSION_STORE_UNAVAILABLE`, non una falsa revoca.

Le sottoscrizioni agli eventi ricontrollano i privilegi prima di ogni consegna. Ciascun peer ha un invio in corso, al massimo 256 eventi in coda e 1 MiB di payload accodato; un singolo evento è limitato a 256 KiB. Un errore di autorizzazione, un timeout di consegna o un overflow chiude lo stream in modo che la Console riprenda il polling. Si tratta di uno stream di notifiche dal vivo, non di un registro di eventi rieseguibile; la riconnessione aggiorna lo stato autorevole.

La revoca termina le sessioni; non disabilita l'account né ne modifica la password. Il proprietario può accedere nuovamente. La modifica della propria password preserva la sessione del chiamante e revoca le altre. La disconnessione invalida inoltre i privilegi memorizzati nella cache per la sessione interessata.

## Ambito e punti di estensione {#scope-and-extension-points}

I ruoli della Console regolano l'amministrazione dell'infrastruttura. Gli utenti dell'applicazione, le appartenenze alle organizzazioni e le policy specifiche per tenant appartengono al livello di accesso dell'applicazione; consulta [Autenticazione e autorizzazione](../auth/index.md). La selezione di un progetto nella Console filtra l'area di lavoro e **non** costituisce un confine di sicurezza tra tenant.

Questa release gestisce i tre ruoli fissi del demone. Non aggiunge la modifica di ruoli personalizzati, permessi per singolo progetto, inviti, sospensione degli account, SSO, passkey o registrazione MFA. I soli campi per il secondo fattore nel database non abilitano tali flussi. Aggiungi queste funzionalità tramite la policy di accesso condivisa e l'autorizzazione lato server prima di esporre i controlli nella Console.

## Attivazione {#activation}

Aggiorna il backend del master e la Console come un'unica release. Prima di commutare il
frontend servito, verifica `omnitron access show` sul master riavviato.
Un demone precedente privo di `OmnitronAccess` non può fornire il catalogo dei permessi;
la nuova UI in tal caso nega l'accesso invece di inventare permessi. Consulta il
[flusso di build della Console](./console.md#production-build) per preparare gli asset di validazione in staging
senza sostituire un frontend in esecuzione.

## Implementazione e validazione {#implementation-and-validation}

L'implementazione si trova in `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` e `webapp/src/auth/access.tsx`. I nuovi metodi pubblici appaiono automaticamente nel catalogo; le nuove azioni della UI devono utilizzare il rispettivo permesso RPC tipizzato.

I test di integrazione verificano transazioni PostgreSQL reali e autorizzazione HTTP: confini dei ruoli, modifiche obsolete, protezione dell'ultimo amministratore, rollback su errore di audit e revoca dei token nella cache. Un test di regressione HTTP separato verifica che i viewer possano leggere le tracce ma non
acquisire span o batch, e che le chiamate rifiutate non raggiungano mai il collector.
I test nel browser coprono permessi in sospeso, aggiornamento non riuscito, modifiche agli account e isolamento del ruolo viewer. Consulta [Area di lavoro SSH](./terminal.md) per la proprietà e i limiti specifici del terminale.

## Automazione e agenti futuri {#automation-and-future-agents}

I metodi delle pipeline Xec richiedono `admin`, incluse le letture delle definizioni e della cronologia delle esecuzioni. Un'esecuzione rivalida la sessione umana e richiede un intento di audit durevole e la revisione esaminata della definizione. I diritti sul ciclo di vita delle applicazioni di un operator non concedono l'esecuzione arbitraria di shell. Consulta [Automazione Xec](./automation.md).

Le build di release seguono lo stesso confine: gli operatori compilano il codice dei progetti registrati
utilizzando le impostazioni dichiarate. Una sorgente SDK esplicita o un override non vuoto dell'ambiente
richiede un amministratore rivalidato e un intento di audit durevole prima
dell'esecuzione. Entrambi possono modificare quale codice eseguono gli strumenti. I record di audit includono solo
i nomi delle variabili d'ambiente, non i loro valori; la revoca durante la scrittura dell'audit
impedisce l'avvio della build.

Il server MCP locale utilizza il socket Unix amministrativo del proprietario del demone. La selezione degli strumenti in un client agente non riduce tali privilegi sottostanti. Non si tratta di un'identità delegata. Gli agenti integrati richiedono un broker, worker isolati e permessi con ambito limitato alle risorse valutati da questo stesso livello di accesso; la [progettazione degli agenti](./agents.md) descrive i confini e i test di accettazione. Questo percorso delegato non è ancora abilitato.
