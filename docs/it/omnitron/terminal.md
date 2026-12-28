---
id: "it/omnitron/terminal"
slug: "/it/docs/omnitron/terminal"
title: "Workspace SSH"
description: "Schede SSH multiple tramite Xec, con chiavi host fissate, autorizzazione in tempo reale e sessioni con limiti condivise con la CLI."
locale: "it"
canonicalId: "omnitron/terminal"
canonicalSha256: "c350a530cfc25523"
---

# Workspace SSH {#ssh-workspace}

Apri **Workspace SSH** dalla barra laterale, oppure **SSH** su un nodo registrato. Ogni scheda avvia una shell interattiva indipendente utilizzando l'identità SSH configurata per quel nodo. Il workspace supporta la vista divisa, la ricerca nel terminale, i controlli del font, la copia della selezione, una modalità locale di sola lettura e la revisione prima di incollare interruzioni di riga o caratteri di controllo.

Il servizio viene eseguito su un master con autenticazione e audit basati su PostgreSQL. Il daemon gestisce la connessione SSH. Le credenziali restano sul server. Il browser esegue il rendering del terminale tramite xterm.js caricato in modo lazy; la CLI utilizza lo stesso servizio RPC `OmnitronTerminal`. Xec gestisce l'autenticazione SSH, il trasporto del protocollo e il ciclo di vita dei canali.

## Confini di integrazione {#integration-boundary}

La CLI pubblicata di Omnitron utilizza `SSHClient` di Xec da `@xec-sh/ssh`. [Omnitron 0.4.41](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/package.json) dichiara `^0.13.10` sia per il pacchetto SSH che per il pacchetto core di Xec. La [checklist di rilascio](./release-readiness.md) spiega come qualificare un aggiornamento del runtime prima di attivarlo su un controller.

Il driver del terminale utilizza le API di probe della chiave host, `connect` e `requestShell` del client condiviso. Il riferimento alla connessione espone gli eventi del ciclo di vita; l'esecuzione raw del trasporto rimane privata. I contratti dei canali SSH e SFTP appartengono a `@xec-sh/ssh`. Omnitron gestisce l'autorizzazione della sessione, la selezione del target, le dimensioni del PTY, la sequenziazione dell'input e la conservazione dell'output. Non aggiunge un secondo client di protocollo né duplica il ciclo di vita di autenticazione e richiesta di Xec.

I comandi automatizzati e i caricamenti utilizzano l'adattatore di esecuzione di Xec Core. I caricamenti massivi dispongono di un motore separato in modo che l'arresto del trasferimento non possa chiudere le connessioni di controllo. I tunnel mesh mantengono dei lease nel pool del pacchetto SSH: i limiti di inattività o di durata non possono chiudere una connessione con un lease attivo. Una volta chiuso l'ultimo tunnel, riprende la normale procedura di recupero delle risorse. Un errore nella chiusura di un tunnel viene restituito al proprietario e non viene segnalato come pulizia riuscita. Le sessioni di terminale interattive mantengono i propri limiti di sessione descritti di seguito anziché ereditare la policy di inattività di un pool di automazione.

## Lavorare con le schede {#working-with-tabs}

Il percorso breadcrumb identifica il workspace senza duplicare il titolo della pagina. Il selettore del nodo e **Nuova scheda SSH** rimangono visibili; **Azioni workspace** contiene la verifica della chiave host, il comando CLI equivalente e il registro di audit.

Il controllo del layout mostra **1 riquadro** per impostazione predefinita: viene visualizzata solo la scheda selezionata. Selezionando **2 riquadri** si abilita esplicitamente la vista divisa, mostrando la scheda selezionata e la sessione associata. Passare da un riquadro visibile all'altro sposta la selezione attiva all'interno della coppia senza coinvolgere una terza scheda; spostare il focus sul riquadro secondario lo attiva in modo pulito, mentre solo il riquadro primario o singolo ottiene automaticamente il focus da tastiera al montaggio o al cambio di layout. Ogni riquadro è etichettato con il nome stabile della propria scheda. Il workspace suddivide lo spazio disponibile tra le due sessioni: affiancate quando l'area dei contenuti è larga almeno 960 px, impilate verticalmente negli altri casi. Entrambi i riquadri restano all'interno della finestra. Chiudendo fino a lasciare una sola scheda, il layout viene reimpostato su un riquadro. Lo scrollback scorre all'interno di ciascun terminale e il ridimensionamento della finestra o della barra laterale aggiorna le dimensioni del PTY remoto. Le schede rimangono connesse durante la navigazione nella Console, inclusi i breadcrumb.

Ogni riquadro espone la modalità di input, la ricerca e un menu **Azioni terminale**. **READ** disabilita l'input locale da tastiera e l'incollaggio; non modifica i permessi dell'account remoto. La ricerca si apre con la lente d'ingrandimento o con **Ctrl/⌘ + Shift + F**. Usa **Invio** per la corrispondenza successiva, **Shift + Invio** per quella precedente ed **Esc** per tornare alla shell. Il menu delle azioni offre la copia della selezione e dimensioni del testo da 10 a 24 px, con ripristino a 14 px. Ogni scheda dispone del proprio pulsante di chiusura. **Canc** su una scheda con focus richiede la stessa azione. Una sessione in esecuzione richiede una conferma che indichi il target, anche quando la scheda non è attiva. Una sessione già segnalata come chiusa viene rimossa localmente senza ulteriori conferme o chiamate RPC. Se la shell termina mentre la conferma è aperta, l'azione in sospeso diventa una pulizia locale della scheda. La chiusura della scheda attiva seleziona la scheda adiacente; la chiusura dell'ultima scheda riporta il focus su **Nuova scheda SSH**. I numeri delle schede rimangono stabili quando un'altra scheda viene rimossa.

## Feedback di connessione e chiusura {#connection-and-closure-feedback}

**Nuova scheda SSH** crea immediatamente una scheda in sospeso. Mostra il nome del nodo e l'identità SSH, visualizza il tempo di attesa trascorso e rimane reattiva mentre il daemon apre la shell. Non vengono mostrati stati di handshake o percentuali fittizie. Passando a un'altra scheda, tale selezione viene mantenuta al completamento della nuova connessione. Le richieste di apertura duplicate vengono bloccate finché il tentativo non restituisce un esito.

Una connessione rifiutata visualizza il motivo nella propria scheda e propone **Riprova connessione**. Una scadenza di trasporto viene invece indicata come **non confermata**: l'operazione remota potrebbe essere comunque avvenuta. Le shell non collegate sono soggette al timeout di disconnessione del client del daemon; una richiesta del browser non riuscita non è prova della chiusura. Il rilevamento non riuscito di nodi o policy dispone di un tentativo separato e non lascia uno stato di caricamento permanente.

I riquadri chiusi conservano lo scrollback, il motivo di uscita e il codice di uscita quando disponibili. Dopo un errore di lettura/scrittura, l'input si arresta immediatamente e la Console richiede la chiusura. La sessione viene mostrata come **Stato sconosciuto** finché tale chiusura non viene confermata. Una chiusura manuale non riuscita mantiene la scheda e la finestra di conferma, con il motivo visibile e l'opzione per riprovare. La chiusura riuscita rimuove la scheda. La modalità di input in sola lettura non prevale su una sessione chiusa o su una connessione non disponibile.

## Verifica l'host prima di connetterti {#verify-the-host-before-connecting}

1. Registra un nodo con il relativo hostname SSH, porta, utente e credenziale utilizzando i [comandi dei nodi](./cli.md#nodes-infrastructure-machines).
2. Apri **Azioni workspace** (i puntini di sospensione accanto al selettore del nodo), quindi seleziona **Verifica chiave host**. Il daemon osserva la chiave del server in un handshake che non esegue l'autenticazione.
3. Confronta l'impronta SHA256 con una fonte attendibile indipendente, ad esempio la console di provisioning dell'host. Per un host OpenSSH, un amministratore può eseguire:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Inserisci l'impronta verificata per salvare l'attendibilità, quindi seleziona **Nuova scheda SSH**.

Un'impronta osservata non costituisce prova dell'identità dell'host. La verifica non deve consistere nella copia di una chiave dalla stessa connessione di rete non attendibile. La sostituzione del pin utilizza il pin precedente come condizione compare-and-swap e chiude le sessioni per quel nodo. Un pin si applica all'host, alla porta e al nome utente registrati; la modifica di tale target richiede una nuova verifica.

La stessa impronta registrata protegge i comandi automatizzati, i caricamenti di file e il tunnelling mesh. Per un target di automazione privo di pin, Xec può utilizzare una voce `known_hosts` attendibile già esistente sul controller. Le sessioni interattive richiedono un pin di registrazione verificato. Uno stack che seleziona un account SSH o una porta differente deve fornire le proprie credenziali.

Quando sostituisci un host, una porta SSH o un account registrato, fornisci o cancella esplicitamente le relative credenziali nello stesso aggiornamento. Se il salvataggio delle nuove credenziali fallisce, la registrazione sostitutiva rimane priva di credenziali attive. Riprova l'aggiornamento su tale registrazione e verifica l'impronta dell'host prima dell'uso. Un comando remoto già inviato può comunque terminare dopo una modifica dell'attendibilità.

I pin sono memorizzati nello state store SQLite del daemon. L'apertura di un terminale richiede una corrispondenza esatta del pin prima dell'autenticazione. Il probing della chiave host e l'apertura del terminale utilizzano il ciclo di vita delimitato di connessione e richiesta shell di Xec. I pool di adattatori SSH mantengono separate le diverse policy sulle chiavi host e le preservano durante la riconnessione.

## Flusso CLI equivalente {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Il selettore del nodo accetta un nome registrato o un ID. `Ctrl+]` chiude il terminale CLI e ripristina le impostazioni del terminale locale. **Copia comando CLI** nella Console produce lo stesso comando per il nodo.

L'elenco e la chiusura dei terminali sono limitati all'identità del proprietario chiamante. Le sessioni CLI locali appartengono all'identità del daemon locale autorizzata dal sistema operativo; le sessioni del browser appartengono all'account umano e alla sua specifica sessione autenticata. Un altro accesso dal browser, anche per lo stesso account, non può leggere né controllare un terminale esistente.

## Durata e limiti della sessione {#session-lifetime-and-limits}

| Impostazione | Predefinito |
| --- | --- |
| Abilitato | `true` su un master |
| Sessioni attive nell'intero daemon | 32 |
| Sessioni attive per proprietario | 8 |
| Inattività senza input | 15 minuti |
| Durata massima assoluta | 8 ore |
| Nessuna lettura dell'output dal client | 90 secondi |
| Output conservato sul server per sessione | 256 KiB |
| Lettura massima dell'output | 64 KiB |
| Input massimo per RPC | 8 KiB |
| Conservazione delle sessioni chiuse | 60 secondi |

Personalizza `TerminalPolicy` a livello programmatico tramite `IDaemonConfig.terminal` (ad esempio in `DaemonStartOptions`; `terminal` non viene letto da `omnitron.config.ts` né da `~/.omnitron/config.json`):

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

I conteggi devono essere numeri interi positivi; i limiti superiori supportati sono 128 per l'intero daemon e 32 per proprietario. `enabled: false` disabilita la creazione dei terminali. Compila e riavvia il daemon per applicare il nuovo codice backend o la configurazione di avvio; una ricompilazione del solo frontend non registra nuovi servizi RPC.

L'output viaggia come byte in base64 con un cursore di byte assoluto, preservando i confini UTF-8 e i protocolli del terminale. Un lettore lento riceve un conteggio esplicito dei byte scartati. `hasMore` consente al client di svuotare l'output conservato dopo la chiusura di una shell. L'input è sequenziato e deduplicato; un errore di scrittura ambiguo chiude la sessione anziché ripetere un comando.

La chiusura di una sessione è idempotente dopo la scadenza del relativo stato conservato sul server, così una vecchia scheda può comunque essere rimossa. Questa operazione richiede comunque l'autorità di amministratore corrente. Una sessione attiva appartenente a un altro accesso rimane inaccessibile.

## Autorizzazione e audit {#authorization-and-audit}

SSH richiede il ruolo di amministratore e una sessione umana corrente, oppure l'identità attendibile su Unix socket locale. Un `service_role` macchina non può aprire un terminale interattivo. Il daemon ricontrolla autorizzazione e proprietà su ogni metodo; la sua scansione ogni due secondi chiude inoltre le sessioni revocate, i target rimossi e le shell scadute.

L'attendibilità dell'host e l'apertura del terminale richiedono una scrittura nell'audit prima di procedere. L'audit registra l'identità del target, la proprietà e gli eventi del ciclo di vita. Non registra intenzionalmente comandi, output del terminale, password o materiale delle chiavi. Usa **Audit** o `omnitron audit --resource terminal`. Un audit della durata della sessione non è una trascrizione della shell.

Usa HTTPS al di fuori del loopback. xterm.js viene eseguito senza apertura automatica degli URL né scritture negli appunti tramite OSC 52. L'incollaggio di più righe o di caratteri di controllo richiede una revisione. **Sola lettura** disabilita l'input per quel riquadro; è un controllo locale di usabilità, non un permesso separato sul server. La shell remota mantiene comunque tutti i diritti di sistema operativo dell'utente SSH registrato.

## Cosa viene conservato {#what-persists}

Le schede e il relativo output sopravvivono alla navigazione all'interno della Console corrente. Non sopravvivono a un ricaricamento del browser o a un riavvio del daemon. La chiusura del browser termina la sessione allo scadere del timeout di disconnessione. Nessun comando viene rieseguito automaticamente e nessuna shell viene ricollegata automaticamente. Usa un multiplexer di terminale remoto quando il carico di lavoro stesso deve sopravvivere a una connessione.

Questo workspace fornisce shell PTY interattive. Il trasferimento di file, la configurazione di jump host, l'inoltro dell'agente SSH, le sessioni condivise e la registrazione durevole delle sessioni non sono esposti qui. Richiedono una progettazione separata di permessi e ciclo di vita prima di poter essere aggiunti.

Vedi [Accesso alla Console](./access.md), le [linee guida sulla sicurezza di Xterm](https://xtermjs.org/docs/guides/security/) e l'[ispezione delle impronte OpenSSH](https://man.openbsd.org/ssh-keygen.1).
