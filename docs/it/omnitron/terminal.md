---
id: "it/omnitron/terminal"
slug: "/it/docs/omnitron/terminal"
title: "Area di lavoro SSH"
description: "Schede SSH multiple tramite Xec, con chiavi host fissate, autorizzazione live e sessioni delimitate condivise con la CLI."
locale: "it"
canonicalId: "omnitron/terminal"
canonicalSha256: "bbe39725791c13e7"
---

# Area di lavoro SSH {#ssh-workspace}

Apri **Area di lavoro SSH** dalla barra laterale oppure **SSH** su un nodo registrato. Ogni scheda crea una shell interattiva indipendente utilizzando l'identità SSH configurata per quel nodo. L'area di lavoro supporta la vista divisa, la ricerca nel terminale, i controlli dei caratteri, la copia della selezione, una modalità locale di sola lettura e la revisione prima di incollare interruzioni di riga o caratteri di controllo.

Il servizio viene eseguito su un master con autenticazione e audit basati su PostgreSQL. Il daemon gestisce la connessione SSH. Le credenziali restano sul server. Il browser esegue il rendering del terminale tramite xterm.js caricato in modo lazy; la CLI utilizza lo stesso servizio RPC `OmnitronTerminal`. Xec gestisce l'autenticazione SSH, il trasporto del protocollo e il ciclo di vita dei canali.

## Confine di integrazione {#integration-boundary}

La CLI Omnitron pubblicata utilizza `SSHClient` di Xec da `@xec-sh/ssh`. [Omnitron 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/package.json) dichiara `^0.13.11` sia per il pacchetto SSH sia per il pacchetto core di Xec. La [checklist di rilascio](./release-readiness.md) spiega come qualificare un aggiornamento del runtime prima di attivarlo su un controller.

Il driver del terminale utilizza le API di sonda della chiave host, `connect` e `requestShell` del client condiviso. Il relativo riferimento alla connessione espone gli eventi del ciclo di vita; l'esecuzione raw del trasporto resta privata. I contratti dei canali SSH e SFTP appartengono a `@xec-sh/ssh`. Omnitron gestisce l'autorizzazione della sessione, la selezione della destinazione, le dimensioni del PTY, il sequenziamento dell'input e la conservazione dell'output. Non aggiunge un secondo client di protocollo né duplica l'autenticazione e il ciclo di vita delle richieste di Xec.

I comandi automatizzati e i caricamenti utilizzano l'adattatore di esecuzione di Xec Core. I caricamenti massivi dispongono di un motore separato in modo che l'arresto del trasferimento non possa chiudere le connessioni di controllo. I tunnel mesh mantengono dei lease nel pool del pacchetto SSH: i limiti di inattività o di durata non possono chiudere una connessione con un lease attivo. Una volta chiuso l'ultimo tunnel, riprende il recupero normale. Una chiusura del tunnel non riuscita viene restituita al proprietario; non viene segnalata come pulizia riuscita. Le sessioni interattive del terminale mantengono i propri limiti di sessione descritti di seguito anziché ereditare la politica di inattività di un pool di automazione.

## Lavorare con le schede {#working-with-tabs}

Il percorso breadcrumb identifica l'area di lavoro senza duplicare il titolo della pagina. Il selettore del nodo e **Nuova scheda SSH** restano visibili; **Azioni area di lavoro** contiene la verifica della chiave host, il comando CLI equivalente e il registro di audit.

Il controllo del layout indica **1 riquadro** per impostazione predefinita: viene mostrata solo la scheda selezionata. Selezionando **2 riquadri** si attiva esplicitamente la vista divisa, mostrando la scheda selezionata e la sessione associata. Il passaggio tra i due riquadri visibili scambia la selezione attiva all'interno di quella coppia senza includere una terza scheda; portando il focus sul riquadro secondario lo si attiva in modo pulito, mentre solo il riquadro primario o singolo acquisisce automaticamente il focus da tastiera al montaggio o al cambio di layout. Ogni riquadro è etichettato con il nome stabile della propria scheda. L'area di lavoro suddivide lo spazio disponibile tra le due sessioni: affiancate quando l'area dei contenuti è larga almeno 960 px, impilate verticalmente negli altri casi. Entrambi i riquadri restano all'interno della finestra. Chiudendo fino a rimanere con una sola scheda, il layout viene reimpostato su un riquadro. Lo scrollback scorre all'interno di ciascun terminale e il ridimensionamento della finestra o della barra laterale aggiorna le dimensioni del PTY remoto. Le schede rimangono connesse durante la navigazione nella Console, inclusi i breadcrumb.

Ogni riquadro espone la modalità di input, la ricerca e un menu **Azioni terminale**. **READ** disabilita l'input locale da tastiera e l'operazione di incolla; non modifica i permessi dell'account remoto. La ricerca si apre con la lente di ingrandimento o con **Ctrl/⌘ + Shift + F**. Usa **Invio** per la corrispondenza successiva, **Shift + Invio** per la corrispondenza precedente ed **Esc** per tornare alla shell. Il menu delle azioni fornisce la copia della selezione e dimensioni del testo da 10 a 24 px, con ripristino a 14 px. Ogni scheda dispone del proprio pulsante di chiusura. **Canc** su una scheda con focus richiede la stessa azione. Una sessione in esecuzione richiede una conferma che indichi la propria destinazione, anche quando la relativa scheda è inattiva. Una sessione già segnalata come chiusa viene rimossa localmente senza un'ulteriore conferma o chiamata RPC. Se la shell termina mentre la conferma è aperta, l'azione in sospeso diventa una pulizia locale della scheda. La chiusura della scheda attiva seleziona la scheda adiacente; la chiusura dell'ultima scheda riporta il focus su **Nuova scheda SSH**. I numeri delle schede rimangono stabili quando un'altra scheda viene rimossa.

## Feedback di connessione e chiusura {#connection-and-closure-feedback}

**Nuova scheda SSH** crea immediatamente una scheda in sospeso. Indica il nodo e l'identità SSH, mostra il tempo di attesa trascorso e rimane reattiva mentre il daemon apre la shell. Non vengono mostrati stati di handshake o percentuali fittizie. Passando a un'altra scheda tale selezione viene mantenuta al completamento della nuova connessione. Le richieste di apertura duplicate vengono bloccate finché il tentativo non termina.

Una connessione rifiutata mostra il motivo nella propria scheda e propone **Riprova connessione**. Una scadenza di trasporto indica invece **non confermato**: l'operazione remota potrebbe comunque essere avvenuta. Le shell non collegate sono soggette al timeout di disconnessione del client del daemon; una richiesta del browser non riuscita non costituisce prova di chiusura. Il rilevamento non riuscito di nodi o criteri dispone di un tentativo separato e non lascia uno stato di caricamento permanente.

I riquadri chiusi conservano lo scrollback, il motivo di uscita e il codice di uscita quando disponibili. Dopo un errore di lettura/scrittura, l'input si arresta immediatamente e la Console richiede la chiusura. La sessione viene mostrata come **Stato sconosciuto** finché tale chiusura non viene confermata. Una chiusura manuale non riuscita mantiene la scheda e la finestra di conferma, con un motivo visibile e la possibilità di riprovare. La chiusura riuscita rimuove la scheda. La modalità di input di sola lettura non prevale su una sessione chiusa o su una connessione non disponibile.

## Verificare l'host prima di connettersi {#verify-the-host-before-connecting}

1. Registra un nodo con nome host SSH, porta, utente e credenziali utilizzando i [comandi dei nodi](./cli.md#nodes-infrastructure-machines).
2. Apri **Azioni area di lavoro** (i tre puntini accanto al selettore del nodo), quindi seleziona **Verifica chiave host**. Il daemon osserva la chiave del server in un handshake che non esegue autenticazione.
3. Confronta l'impronta SHA256 con una fonte attendibile indipendente, ad esempio la console di provisioning dell'host. Per un host OpenSSH, un amministratore può eseguire:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Inserisci l'impronta verificata per salvare l'attendibilità, quindi seleziona **Nuova scheda SSH**.

Un'impronta osservata non costituisce prova dell'identità dell'host. La verifica non deve consistere nella copia di una chiave dalla stessa connessione di rete non attendibile. La sostituzione del pin utilizza il pin precedente come condizione compare-and-swap e chiude le sessioni per quel nodo. Un pin si applica all'host, alla porta e al nome utente registrati; la modifica di tale destinazione richiede una nuova verifica.

La stessa impronta registrata protegge i comandi automatizzati, i caricamenti di file e il tunnelling mesh. Per una destinazione di automazione senza pin, Xec può utilizzare una voce `known_hosts` attendibile esistente sul controller. Le sessioni interattive richiedono un pin di registrazione verificato. Uno stack che seleziona un account SSH o una porta differente deve fornire le proprie credenziali.

Quando sostituisci un host, una porta SSH o un account registrato, fornisci o cancella esplicitamente le relative credenziali nello stesso aggiornamento. Se il salvataggio delle nuove credenziali non riesce, la registrazione sostitutiva rimane priva di credenziali attive. Ripeti l'aggiornamento su tale registrazione e verificane l'impronta host prima dell'uso. Un comando remoto già inviato può comunque concludersi dopo una modifica dell'attendibilità.

I pin sono memorizzati nell'archivio di stato SQLite del daemon. L'apertura di un terminale richiede una corrispondenza esatta del pin prima dell'autenticazione. Il probing della chiave host e l'apertura del terminale utilizzano la connessione delimitata e il ciclo di vita della richiesta di shell di Xec. I pool di adattatori SSH mantengono separate le diverse politiche delle chiavi host e le preservano durante la riconnessione.

## Flusso di lavoro CLI equivalente {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Usa `--expect <fingerprint>` nei controlli non interattivi per richiedere l'ID completo del nodo registrato insieme alle impronte SHA256 osservata e attendibile corrispondenti. Il selettore del nodo accetta un nome o un ID registrato. `Ctrl+]` chiude il terminale CLI e ripristina le impostazioni del terminale locale. **Copia comando CLI** nella Console genera lo stesso comando del nodo.

L'elenco e la chiusura dei terminali sono limitati all'identità del proprietario chiamante. Le sessioni CLI locali appartengono all'identità locale del daemon autorizzata dal sistema operativo; le sessioni del browser appartengono all'account umano e alla sua specifica sessione autenticata. Un altro accesso dal browser, anche con lo stesso account, non può leggere né controllare un terminale esistente.

## Durata e limiti delle sessioni {#session-lifetime-and-limits}

| Impostazione | Valore predefinito |
| --- | --- |
| Abilitato | `true` su un master |
| Sessioni attive nell'intero daemon | 32 |
| Sessioni attive per proprietario | 8 |
| Inattività senza input | 15 minuti |
| Durata massima assoluta | 8 ore |
| Assenza di letture dell'output dal client | 90 secondi |
| Output conservato sul server per sessione | 256 KiB |
| Lettura massima dell'output | 64 KiB |
| Input massimo per RPC | 8 KiB |
| Conservazione della sessione chiusa | 60 secondi |

Personalizza `TerminalPolicy` a livello programmatico tramite `IDaemonConfig.terminal` (ad esempio in `DaemonStartOptions`; `terminal` non viene letto da `omnitron.config.ts` o `~/.omnitron/config.json`):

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

I conteggi devono essere numeri interi positivi; i limiti massimi supportati sono 128 per l'intero daemon e 32 per proprietario. `enabled: false` disabilita la creazione dei terminali. Compila e riavvia il daemon per applicare il nuovo codice backend o la configurazione di avvio; la sola ricompilazione del frontend non registra nuovi servizi RPC.

L'output viaggia sotto forma di byte base64 con un cursore assoluto dei byte, preservando i confini UTF-8 e i protocolli del terminale. Un lettore lento riceve un conteggio esplicito dei byte scartati. `hasMore` consente al client di svuotare l'output conservato dopo la chiusura di una shell. L'input viene sequenziato e deduplicato; un errore di scrittura ambiguo chiude la sessione invece di rieseguire un comando.

La chiusura di una sessione è idempotente dopo la scadenza del relativo stato conservato sul server, così una vecchia scheda può comunque essere rimossa. Questa operazione richiede comunque i privilegi di amministratore correnti. Una sessione attiva appartenente a un altro accesso rimane inaccessibile.

## Autorizzazione e audit {#authorization-and-audit}

SSH richiede il ruolo di amministratore e una sessione umana corrente, oppure l'identità locale attendibile su socket Unix. Un ruolo macchina `service_role` non può aprire un terminale interattivo. Il daemon ricontrolla autorizzazione e proprietà su ogni metodo; la sua scansione ogni due secondi chiude anche le sessioni revocate, le destinazioni rimosse e le shell scadute.

L'attendibilità dell'host e l'apertura del terminale richiedono una scrittura di audit prima di procedere. L'audit registra l'identità della destinazione, la proprietà e gli eventi del ciclo di vita. Deliberatamente non registra comandi, output del terminale, password o materiale delle chiavi. Usa **Audit** o `omnitron audit --resource terminal`. Un audit della durata della sessione non è una trascrizione della shell.

Usa HTTPS al di fuori del loopback. xterm.js viene eseguito senza apertura automatica degli URL né scritture negli appunti tramite OSC 52. L'operazione di incolla di testo su più righe o con caratteri di controllo richiede una revisione. **Sola lettura** disabilita l'input per quel riquadro; è un controllo di usabilità locale, non un permesso server separato. La shell remota mantiene comunque tutti i diritti di sistema operativo dell'utente SSH registrato.

## Cosa viene mantenuto {#what-persists}

Le schede e il relativo output sopravvivono alla navigazione all'interno della Console corrente. Non sopravvivono al ricaricamento del browser o al riavvio del daemon. La chiusura del browser termina la sessione allo scadere del timeout di disconnessione. Nessun comando viene rieseguito automaticamente e nessuna shell viene ricollegata automaticamente. Usa un multiplexer di terminale remoto quando il carico di lavoro stesso deve sopravvivere a una connessione.

Questa area di lavoro fornisce shell PTY interattive. Trasferimento di file, configurazione di jump-host, inoltro dell'agente SSH, sessioni condivise e registrazione persistente delle sessioni non sono esposti qui. Richiedono una progettazione separata di permessi e ciclo di vita prima di poter essere aggiunti.

Consulta [Accesso alla Console](./access.md), [Linee guida sulla sicurezza di Xterm](https://xtermjs.org/docs/guides/security/) e [Ispezione delle impronte OpenSSH](https://man.openbsd.org/ssh-keygen.1).
