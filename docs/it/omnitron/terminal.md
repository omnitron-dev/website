---
id: "it/omnitron/terminal"
slug: "/it/docs/omnitron/terminal"
title: "Workspace SSH"
description: "Schede SSH multiple tramite Xec, con chiavi host vincolate, autorizzazione attiva e sessioni delimitate condivise con la CLI."
locale: "it"
canonicalId: "omnitron/terminal"
canonicalSha256: "617715a42e65b091"
---

# Workspace SSH {#ssh-workspace}

Apri **Workspace SSH** dalla barra laterale oppure **SSH** su un nodo registrato. Ogni scheda crea una shell interattiva indipendente utilizzando l'identità SSH configurata per quel nodo. Il workspace supporta la vista divisa, la ricerca nel terminale, i controlli per il font, la copia della selezione, una modalità locale di sola lettura e la revisione prima di incollare interruzioni di riga o caratteri di controllo.

Il servizio viene eseguito su un master con autenticazione e audit basati su PostgreSQL. Il daemon detiene la connessione SSH. Le credenziali rimangono sul server. Il browser esegue il rendering del terminale tramite xterm.js caricato in modalità lazy; la CLI utilizza lo stesso servizio RPC `OmnitronTerminal`. Xec gestisce l'autenticazione SSH, il trasporto del protocollo e il ciclo di vita dei canali.

## Confine di integrazione {#integration-boundary}

La CLI pubblicata di Omnitron utilizza `SSHClient` di Xec da `@xec-sh/ssh`. [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/package.json) dichiara `^0.13.10` sia per il pacchetto SSH che per il pacchetto core di Xec. La [checklist di rilascio](./release-readiness.md) spiega come qualificare un aggiornamento del runtime prima di attivarlo su un controller.

Il driver del terminale utilizza le API di rilevamento della chiave host, `connect` e `requestShell` del client condiviso. Il riferimento alla connessione espone gli eventi del ciclo di vita; l'esecuzione del trasporto raw rimane privata. I contratti dei canali SSH e SFTP appartengono a `@xec-sh/ssh`. Omnitron gestisce l'autorizzazione della sessione, la selezione della destinazione, le dimensioni del PTY, il sequenziamento dell'input e la conservazione dell'output. Non aggiunge un secondo client di protocollo né duplica l'autenticazione e il ciclo di vita delle richieste di Xec.

I comandi automatizzati e gli upload utilizzano l'adapter di esecuzione di Xec Core. Gli upload massivi dispongono di un engine separato in modo che la chiusura del trasferimento non possa chiudere le connessioni di controllo. I tunnel mesh mantengono dei lease nel pool del pacchetto SSH: i limiti di inattività o di durata massima non possono chiudere una connessione con un lease attivo. Una volta chiuso l'ultimo tunnel, riprende il normale recupero delle risorse. Un errore nella chiusura di un tunnel viene restituito al proprietario e non viene segnalato come pulizia riuscita. Le sessioni di terminale interattive mantengono i propri limiti di sessione riportati di seguito anziché ereditare la politica di inattività di un pool di automazione.

## Lavorare con le schede {#working-with-tabs}

Il percorso breadcrumb identifica il workspace senza duplicare il titolo della pagina. Il selettore del nodo e **Nuova scheda SSH** rimangono visibili; **Azioni del workspace** contiene la verifica della chiave host, il comando CLI equivalente e il registro di audit.

Il controllo del layout mostra **1 riquadro** per impostazione predefinita: viene visualizzata solo la scheda selezionata. Selezionando **2 riquadri** si abilita esplicitamente la vista divisa, mostrando la scheda selezionata e la sessione associata. Passare tra i due riquadri visibili scambia la selezione attiva all'interno della coppia senza coinvolgere una terza scheda; spostare il focus sul riquadro secondario lo attiva in modo pulito, mentre solo il riquadro primario o singolo acquisisce automaticamente il focus della tastiera al montaggio o al cambio di layout. Ogni riquadro è etichettato con il nome stabile della relativa scheda. Il workspace suddivide lo spazio disponibile tra le due sessioni: affiancate quando l'area dei contenuti è larga almeno 960 px, altrimenti impilate verticalmente. Entrambi i riquadri restano all'interno della finestra. Ridurre le schede a una sola reimposta il layout su un riquadro. Lo scrollback scorre all'interno di ciascun terminale e il ridimensionamento della finestra o della barra laterale aggiorna le dimensioni del PTY remoto. Le schede restano connesse quando si naviga all'interno della Console, inclusi i breadcrumb.

Ogni riquadro espone la modalità di input, la ricerca e un menu **Azioni terminale**. **READ** disabilita l'input locale da tastiera e l'incollaggio, senza modificare i permessi dell'account remoto. La ricerca si apre con l'icona della lente di ingrandimento o con **Ctrl/⌘ + Shift + F**. Usa **Invio** per la corrispondenza successiva, **Shift + Invio** per la precedente ed **Esc** per tornare alla shell. Il menu delle azioni offre la copia della selezione e dimensioni del testo da 10 a 24 px, con ripristino a 14 px. Ogni scheda dispone del proprio pulsante di chiusura. Premere **Canc** su una scheda con focus richiede la stessa azione. Una sessione in esecuzione richiede una conferma che indichi la destinazione, anche quando la scheda è inattiva. Una sessione già segnalata come chiusa viene rimossa localmente senza un'ulteriore conferma o chiamata RPC. Se la shell termina mentre la conferma è aperta, l'azione in sospeso diventa una pulizia locale della scheda. Chiudere la scheda attiva seleziona la scheda adiacente; chiudere l'ultima scheda riporta il focus su **Nuova scheda SSH**. I numeri delle schede rimangono stabili quando un'altra scheda viene rimossa.

## Feedback di connessione e chiusura {#connection-and-closure-feedback}

**Nuova scheda SSH** crea immediatamente una scheda in sospeso. Indica il nodo e l'identità SSH, mostra il tempo di attesa trascorso e rimane reattiva mentre il daemon apre la shell. Non vengono mostrati stati di handshake o percentuali fittizie. Passare a un'altra scheda mantiene tale selezione al completamento della nuova connessione. Le richieste di apertura duplicate vengono bloccate fino al termine del tentativo.

Una connessione rifiutata mostra il motivo nella scheda e propone **Riprova connessione**. Una scadenza di trasporto mostra invece **non confermata**: l'operazione remota potrebbe comunque essere avvenuta. Le shell non collegate sono soggette al timeout di disconnessione del client del daemon; una richiesta del browser non riuscita non costituisce prova di chiusura. Il rilevamento fallito di nodi o policy dispone di un tentativo separato e non lascia uno stato di caricamento permanente.

I riquadri chiusi conservano lo scrollback, il motivo di uscita e il codice di uscita quando disponibili. Dopo un errore di lettura/scrittura, l'input si arresta immediatamente e la Console richiede la chiusura. La sessione viene mostrata come **Stato sconosciuto** finché tale chiusura non viene confermata. Una chiusura manuale non riuscita mantiene la scheda e la finestra di conferma, mostrando il motivo e l'opzione per riprovare. Una chiusura riuscita rimuove la scheda. La modalità di input in sola lettura non prevale su una sessione chiusa o una connessione non disponibile.

## Verificare l'host prima di connettersi {#verify-the-host-before-connecting}

1. Registra un nodo con il relativo hostname SSH, porta, utente e credenziali utilizzando i [comandi dei nodi](./cli.md#nodes-infrastructure-machines).
2. Apri **Azioni del workspace** (i puntini di sospensione accanto al selettore del nodo), quindi seleziona **Verifica chiave host**. Il daemon osserva la chiave del server in un handshake che non esegue l'autenticazione.
3. Confronta l'impronta SHA256 con una fonte indipendente e attendibile, come la console di provisioning dell'host. Per un host OpenSSH, un amministratore può eseguire:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Inserisci l'impronta verificata per salvare l'attendibilità, quindi seleziona **Nuova scheda SSH**.

Un'impronta osservata non costituisce prova dell'identità dell'host. La verifica non deve consistere nel copiare una chiave dalla stessa connessione di rete non attendibile. La sostituzione del pin utilizza il pin precedente come condizione compare-and-swap e chiude le sessioni per quel nodo. Un pin si applica all'host, alla porta e al nome utente registrati; la modifica di tale destinazione richiede una nuova verifica.

La stessa impronta registrata protegge i comandi automatizzati, i caricamenti di file e il tunnelling mesh. Per una destinazione di automazione senza pin, Xec può utilizzare una voce attendibile esistente in `known_hosts` sul controller. Le sessioni interattive richiedono un pin di registrazione verificato. Uno stack che seleziona un account SSH o una porta differente deve fornire le proprie credenziali.

Quando sostituisci un host, una porta SSH o un account registrato, fornisci o cancella esplicitamente le relative credenziali nello stesso aggiornamento. Se il salvataggio delle nuove credenziali fallisce, la registrazione sostitutiva rimane priva di credenziali attive. Riprova l'aggiornamento su tale registrazione e verifica l'impronta dell'host prima dell'uso. Un comando remoto già inviato può comunque terminare dopo una modifica dell'attendibilità.

I pin sono archiviati nello state store SQLite del daemon. L'apertura di un terminale richiede una corrispondenza esatta del pin prima dell'autenticazione. Il rilevamento della chiave host e l'apertura del terminale utilizzano il ciclo di vita delimitato di connessione e richiesta della shell di Xec. I pool degli adapter SSH mantengono separate le diverse policy sulle chiavi host e le preservano durante la riconnessione.

## Flusso di lavoro CLI equivalente {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Il selettore del nodo accetta un nome registrato o un ID. `Ctrl+]` chiude il terminale CLI e ripristina le impostazioni del terminale locale. **Copia comando CLI** nella Console produce lo stesso comando per il nodo.

L'elenco e la chiusura dei terminali sono limitati all'identità proprietaria del chiamante. Le sessioni CLI locali appartengono all'identità locale del daemon autorizzata dal sistema operativo; le sessioni del browser appartengono all'account umano e alla sua specifica sessione autenticata. Un altro accesso dal browser, anche con lo stesso account, non può leggere o controllare un terminale esistente.

## Durata e limiti delle sessioni {#session-lifetime-and-limits}

| Impostazione | Valore predefinito |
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

Configura la policy nella configurazione del daemon:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

I conteggi devono essere numeri interi positivi; i limiti massimi supportati sono 128 per l'intero daemon e 32 per proprietario. `enabled: false` disabilita la creazione di terminali. Compila e riavvia il daemon per applicare nuovo codice backend o la configurazione di avvio; la sola ricompilazione del frontend non registra nuovi servizi RPC.

L'output viaggia sotto forma di byte base64 con un cursore di byte assoluto, preservando i confini UTF-8 e i protocolli del terminale. Un lettore lento riceve un conteggio esplicito dei byte scartati. `hasMore` consente al client di svuotare l'output conservato dopo la chiusura di una shell. L'input è sequenziato e deduplicato; un errore di scrittura ambiguo chiude la sessione anziché rieseguire un comando.

La chiusura di una sessione è idempotente dopo la scadenza del relativo stato conservato sul server, quindi una vecchia scheda può comunque essere rimossa. Questa operazione richiede comunque privilegi di amministratore attivi. Una sessione attiva appartenente a un altro accesso rimane inaccessibile.

## Autorizzazione e audit {#authorization-and-audit}

SSH richiede il ruolo di amministratore e una sessione umana attiva, oppure l'identità attendibile del socket Unix locale. Un `service_role` macchina non può aprire un terminale interattivo. Il daemon ricontrolla autorizzazione e proprietà su ogni metodo; la sua scansione ogni due secondi chiude inoltre le sessioni revocate, le destinazioni rimosse e le shell scadute.

L'attendibilità dell'host e l'apertura del terminale richiedono una scrittura di audit prima di procedere. L'audit registra l'identità della destinazione, la proprietà e gli eventi del ciclo di vita. Non registra intenzionalmente comandi, output del terminale, password o materiale delle chiavi. Usa **Audit** oppure `omnitron audit --resource terminal`. Un audit della durata della sessione non è una trascrizione della shell.

Usa HTTPS al di fuori del loopback. xterm.js viene eseguito senza apertura automatica degli URL né scritture negli appunti tramite OSC 52. L'incollaggio di testo su più righe o con caratteri di controllo richiede una revisione. **Sola lettura** disabilita l'input per quel riquadro; è un controllo locale di usabilità, non un permesso separato lato server. La shell remota mantiene comunque tutti i diritti di sistema operativo dell'utente SSH registrato.

## Cosa persiste {#what-persists}

Le schede e il relativo output sopravvivono alla navigazione all'interno della Console corrente. Non sopravvivono a un ricaricamento del browser o a un riavvio del daemon. La chiusura del browser termina la sessione trascorso il timeout di disconnessione. Nessun comando viene rieseguito automaticamente e nessuna shell viene ricollegata automaticamente. Usa un multiplexer di terminale remoto quando il carico di lavoro stesso deve sopravvivere a una connessione.

Questo workspace fornisce shell PTY interattive. Trasferimento di file, configurazione di jump-host, forwarding dell'agente SSH, sessioni condivise e registrazione persistente delle sessioni non sono esposti qui. Richiedono una progettazione separata di permessi e ciclo di vita prima di essere aggiunti.

Consulta [Accesso alla Console](./access.md), la [guida alla sicurezza di Xterm](https://xtermjs.org/docs/guides/security/) e l'[ispezione delle impronte OpenSSH](https://man.openbsd.org/ssh-keygen.1).
