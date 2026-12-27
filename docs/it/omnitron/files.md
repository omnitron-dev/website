---
id: "it/omnitron/files"
slug: "/it/docs/omnitron/files"
title: "Area di lavoro File"
description: "Esplora, modifica e trasferisci file tra i nodi Omnitron attraverso lo stesso contratto di Console e CLI sottoposto ad audit."
locale: "it"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# Area di lavoro File {#file-workspace}

Apri **Files** in Console. I pannelli **A** e **B** si aprono entrambi sul daemon locale. Ciascun pannello può contenere schede per posizioni locali e remote. L'apertura di Files non contatta alcun filesystem remoto. Un nodo deve eseguire un daemon Omnitron compatibile. Dopo l'aggiornamento di un nodo o una modifica alle policy, usa il pulsante **Aggiorna** del pannello per ricaricare le root disponibili e l'elenco delle directory. Gli errori di connessione e di autorizzazione restano visibili fino a un nuovo tentativo riuscito; un nodo non disponibile non viene trattato come un filesystem vuoto. Le operazioni sui file utilizzano la mesh Netron autenticata; non è richiesto alcun server SFTP né alcuna credenziale SSH conservata nel browser.

**Locale indica l'host del daemon.** Upload e Download si riferiscono al computer su cui è in esecuzione il browser. La selezione di un progetto non limita i privilegi sul filesystem: questa è un'area di lavoro da amministratore.

## Iniziare da una posizione {#start-with-a-location}

1. Per lavorare in locale, naviga direttamente in uno dei due pannelli. Per aprire un'altra posizione, premi **+** in quel pannello e scegli un nodo. Per confrontare due directory sullo stesso nodo, seleziona nuovamente quel nodo. Escape annulla l'operazione senza aprire una scheda né leggere il filesystem remoto.
2. Un nodo che esporta una sola area file la apre direttamente. Il **Filesystem** predefinito è `/` sull'host del daemon, nel rispetto dei permessi del sistema operativo. Se un nodo esporta più aree, scegline una; le aree di sola lettura sono contrassegnate. La scheda mantiene la cronologia di nodo, area e directory. Per cambiare nodo o area, apri un'altra scheda. Se l'accesso a un'area viene revocato, la scheda lo segnala e non passa a un'area diversa.
3. Apri una directory tramite il suo nome, Invio o Freccia destra. Ogni elenco diverso dalla root include **..**; premendo Invio su di esso o Freccia sinistra si torna alla directory superiore. La riga della directory superiore rimane disponibile nelle directory vuote o filtrate e non è mai un obiettivo di selezione o modifica. Usa i breadcrumb del percorso, Indietro/Avanti, Superiore o l'editor del percorso per navigare. Ciascun pannello supporta otto schede navigabili in modo indipendente.
4. Seleziona le voci con le caselle di controllo o con Spazio; Maiusc+clic seleziona un intervallo. La barra di navigazione compatta mantiene visibile la direzione di copia come **A → B** o **B → A**, con azioni a icona dedicate per Nuova cartella, Carica e focus del pannello. La copia verifica l'esatta origine e destinazione prima di avviare un job sul daemon.
5. Apri **Trasferimenti** per visualizzare fase, avanzamento di file/byte, percorso corrente, errori e i controlli Pausa/Riprendi/Annulla. Per una directory selezionata, la finestra di dialogo di copia offre anche Archivio e Impacchetta e ripristina. La coda distingue tra snapshot di origine, codifica, trasferimento dei byte codificati, ripristino e pubblicazione; i soli byte trasferiti non indicano che la destinazione sia pronta.

Sulle finestre strette il selettore A/B mostra un pannello alla volta senza chiudere l'altro pannello. Sulle finestre più ampie trascina il separatore, oppure portalo in focus e premi Freccia sinistra/destra, per regolare le larghezze. Gli elenchi scorrono all'interno del pannello. Le pagine delle directory contengono fino a 200 voci; **Carica le successive 200 voci** estende l'elenco corrente. Il filtro e l'ordinamento si applicano alle voci caricate; le directory vengono ordinate per prime. Le voci nascoste sono accessibili dal menu del pannello.

| Scorciatoia, con focus all'interno di un pannello | Azione |
| --- | --- |
| Tab / Shift+Tab | Cambia pannello file, dopo essere entrati da tastiera o puntatore |
| Escape | Alterna tra elenco e strumenti del pannello; Tab negli strumenti segue i controlli normali |
| F6 / Shift+F6 | Lascia il pannello per la regione precedente/successiva della Console |
| Enter / Space | Apri / seleziona la voce con il focus |
| Left / Right | Directory superiore / apri la directory con il focus |
| Up / Down | Sposta il focus tra le righe |
| Alt+Left / Alt+Right / Alt+Up | Indietro / avanti / superiore |
| Ctrl/Command+L | Modifica il percorso relativo alla root |
| F2 / F4 / F5 | Rinomina / modifica / verifica la copia verso l'altro pannello |
| Delete | Verifica lo spostamento nel cestino delle voci selezionate |

L'accesso da tastiera dalla barra laterale porta allo stesso obiettivo di focus nell'elenco dell'accesso tramite puntatore. Facendo clic su un campo o un selettore si mantiene il comportamento di input nativo; le finestre di dialogo e l'editor gestiscono i propri tasti. Il cursore attivo viene mostrato solo nel pannello di appartenenza, indipendentemente dai file selezionati. Tenendo premuti i tasti di navigazione il movimento tra le righe si ripete.

I menu dei pannelli offrono anche Nuovo file, Nuova cartella, Carica, Scarica e Ripristina dal cestino. I collegamenti simbolici vengono visualizzati ma non seguiti; naviga fino al percorso reale di destinazione. I file speciali, i socket e i dispositivi non vengono aperti come contenuti regolari.

## Modificare senza perdere la modifica di un altro writer {#edit-without-losing-another-writers-change}

L'editor viene caricato su richiesta e supporta file UTF-8 fino a 1 MiB, otto buffer, ricerca/sostituzione, annullamento, numeri di riga ed evidenziazione per JSON/JavaScript/TypeScript. Ctrl/Command+S salva un buffer modificabile che presenta variazioni. Le modifiche a tema, a capo automatico, etichetta del linguaggio e modalità di sola lettura preservano l'istanza CodeMirror, il cursore e la cronologia di annullamento. L'editor porta il focus sul documento attivo, mostra riga/colonna e lunghezza della selezione e offre un controllo A capo per le righe lunghe. F6 scorre ciclicamente tra schede, strumenti e documento all'interno della finestra di dialogo; Escape consente di ridurre a icona l'editor senza scartare i buffer. I buffer restano in memoria quando l'editor viene ridotto a icona o quando si passa a un'altra sezione della Console; l'abbandono della pagina avvisa della presenza di buffer non salvati. I buffer vengono cancellati alla disconnessione e non vengono memorizzati nello storage del browser.

Il salvataggio richiede la versione restituita dalla lettura. Una versione obsoleta viene rifiutata, lasciando intatto il buffer. **Salva copia** crea un file con un nome diverso senza sovrascrivere. **Ricarica** richiede conferma prima di sostituire il buffer corrente. La chiusura di un buffer modificato e non salvato richiede conferma. Rinominando un file o la relativa directory superiore all'interno dell'area di lavoro si aggiornano le posizioni dei buffer aperti senza perdere il testo non salvato; una versione già obsoleta rimane obsoleta. Il BOM UTF-8 e i fine riga uniformi LF/CRLF/CR vengono preservati. I fine riga misti vengono mostrati in anteprima in sola lettura. I dati binari e i file più grandi utilizzano invece i trasferimenti o il download.

Un file regolare preparato in staging viene sincronizzato prima della pubblicazione atomica. I file di testo esistenti mantengono proprietario/gruppo e i bit di permesso di base. ACL, attributi estesi, layout sparse e relazioni hard-link non vengono preservati dalla sostituzione o dalla copia del testo. I controlli di versione serializzano le scritture di Omnitron; non costituiscono un compare-and-swap a livello di sistema operativo rispetto a processi non correlati. Evita di modificare un file contemporaneamente tramite un altro programma privilegiato.

## Configurare l'accesso per nodo {#configure-access-per-node}

L'esportazione predefinita `/` non eleva il daemon a root. Le directory e i file non leggibili restituiscono errori di autorizzazione. Configura ogni nodo in modo indipendente in `~/.omnitron/config.json`, riavvialo attraverso il normale rollout controllato e ispeziona **Files → Nodo → Root**. Unisci il campo `files` nell'oggetto JSON esistente; preserva le relative impostazioni di ruolo, autenticazione e trasporto. Questa è una configurazione del daemon, non un blocco `daemon` nel file `omnitron.config.ts` di un progetto.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Configurazione | Effetto |
| --- | --- |
| `files` omesso, oppure `files: { enabled: true }` | Accesso da amministratore alla root del filesystem `/` |
| `files.roots: [...]` | Sostituisce l'impostazione predefinita con esportazioni esplicite, fino a 32 root |
| `readOnly: true` su una root | Nega la modifica, i caricamenti, la destinazione di copia, la ridenominazione, il cestino e il ripristino |
| `files.roots: []` oppure `files.enabled: false` | Non esporta alcuna directory |

Gli ID delle root sono identificatori API stabili; le etichette servono per la presentazione. I percorsi devono essere assoluti. I percorsi delle richieste relativi alla root rifiutano traversal, nomi di staging riservati, caratteri di controllo e componenti di collegamento simbolico. Le root restano ancorate al rispettivo percorso canonico e all'identità del filesystem per l'intera durata del daemon. La modifica di una directory ancorata richiede una revisione della configurazione e un riavvio. Questi controlli vincolano i client API; non costituiscono una sandbox del sistema operativo contro un processo locale privilegiato che esegua una sostituzione concorrente della directory. Usa identità del sistema operativo o isolamento dei mount per carichi di lavoro locali ostili.

La sicurezza strutturale viene applicata su ciascun nodo, indipendentemente dalla Console. La root esportata e le directory critiche fisse dell'host (incluse `/etc`, `/usr`, `/var`, `/System` e `/Users` su macOS, nonché i relativi alias strutturali e le sottodirectory) non possono essere rinominate né spostate nel cestino. Aggiungi `protectedPaths` a una root per voci specifiche dell'applicazione, utilizzando percorsi relativi alla root. Una voce protetta e i suoi antenati non possono essere ricollocati; i figli ordinari restano navigabili, modificabili e rinominabili in base ai permessi esistenti della root. Questa è una protezione strutturale, non un blocco globale in scrittura del filesystem né una sandbox del sistema operativo. I percorsi personalizzati si aggiungono alle protezioni fisse.

La ridenominazione cambia un singolo nome all'interno della stessa directory superiore. Sia l'interfaccia utente che il nodo rifiutano nomi vuoti o riservati, barre, caratteri di controllo e nomi superiori a 255 byte UTF-8. Il modulo esegue la validazione prima dell'invio; le richieste dirette via API/CLI ricevono gli stessi controlli sul nodo. `protectedPaths` restituito con le root è una proiezione consultiva per l'interfaccia utente, non un'autorizzazione. I nodi più vecchi richiedono un aggiornamento del backend per applicare la nuova policy.

Le scritture temporanee e il cestino recuperabile risiedono in una directory privata `.omnitron-files` nella directory superiore dell'elemento, sul filesystem di destinazione. La directory deve appartenere all'utente del daemon e avere permessi 0700. È nascosta dagli elenchi e non può essere indirizzata tramite l'API. Ciò consente di esportare `/` senza richiedere permessi di scrittura su `/` ed evita problemi di ridenominazione atomica tra filesystem diversi.

## Protocollo di trasferimento e ripristino {#transfer-protocol-and-recovery}

`OmnitronFiles` è il servizio rivolto agli utenti condiviso da Console e CLI. Ogni metodo pubblico richiede il ruolo `admin`; le chiamate sensibili rivalidano la sessione utente corrente indipendentemente dall'autorizzazione di trasporto memorizzata nella cache. Le letture dei contenuti e gli intenti di scrittura vengono sottoposti ad audit. La persistenza degli intenti richiesta adotta un comportamento fail-closed. I contenuti dei file e i payload dei chunk non vengono scritti nei dettagli di audit.

`OmnitronFileNode` è l'endpoint mesh autenticato. Richiede un'identità `service_role` firmata con soggetto `mesh:` e accetta l'unione tipizzata delle richieste file v1, mai nomi RPC arbitrari o comandi shell. Il peer del control plane assegna un namespace all'identità dell'attore; le ricevute di caricamento e il cestino appartengono a tale attore. Il master risolve gli ID dei nodi registrati tramite il `SlaveConnector` esistente. Le credenziali browser degli utenti non possono chiamare questo endpoint interno. Il trasporto TCP della flotta trasporta l'identità verificata del peer nello stesso contesto di invocazione utilizzato dai guard del servizio e dall'audit; in assenza di identità, l'operazione fallisce in modo sicuro (fail-closed).

L'ammissione del caricamento dispone di una chiave di idempotenza generata dal chiamante, resa persistente prima della richiesta remota di avvio affinché una risposta persa non allochi un'altra sessione. Una copia crea innanzitutto un manifest delimitato, quindi trasferisce un blocco verificato alla volta. Il nodo ricevente sincronizza i byte prima di far avanzare la propria conferma durevole. I frame duplicati vengono accettati solo quando il loro contenuto corrisponde a quello già confermato. SHA-256 protegge ogni blocco; il commit registra l'hash completo di destinazione. La pubblicazione dei file regolari utilizza un link senza sovrascrittura dallo staging privato, in modo che i file parziali non siano visibili con il loro nome finale. Una risposta di commit persa viene riconciliata rispetto all'inode di destinazione e alla ricevuta registrati, anziché essere ripetuta ciecamente come una nuova copia.

Il trasporto attuale utilizza frame base64 da 256 KiB sull'infrastruttura Netron RPC esistente. Offre memoria delimitata e backpressure esplicita con un overhead di codifica di circa un terzo. I byte tra nodi attualmente transitano attraverso il daemon coordinatore, non attraverso il browser. Stream binari diretti tra peer e corsie di trasferimento adattive parallele sono ottimizzazioni future del protocollo, non garanzie attuali.

Il coordinatore rende persistenti i manifest e l'avanzamento nello state store esistente del daemon. I job riavviati passano allo stato **interrotto** e richiedono una ripresa esplicita. I nuovi job salvano in modo persistente la propria richiesta originale, così una ripresa esplicita può ritentare la pianificazione interrotta. I job legacy privi di tale richiesta richiedono una nuova copia. Un piano di archivio già salvato riutilizza sempre il proprio snapshot immutabile ammesso, anziché riacquisire silenziosamente i file sorgente modificati. La pausa ha effetto al checkpoint successivo; il blocco in corso può terminare. L'autorizzazione corrente viene ricontrollata durante la pianificazione e tra un blocco di trasferimento e l'altro. L'annullamento rimuove lo staging non completato quando il suo esito è noto; non esegue mai il rollback dei file già pubblicati. Un commit ambiguo deve essere riconciliato prima dell'annullamento.

Nella modalità ordinaria **File**, i file di destinazione esistenti non vengono mai sovrascritti e le directory esistenti possono ricevere ulteriori elementi copiati. La copia è un'operazione per singolo file, non uno snapshot transazionale dell'albero: le modifiche alla sorgente fanno fallire il controllo di versione del relativo file, mentre i file completati in precedenza rimangono. Una modifica alla directory sorgente successiva alla creazione del manifest non trasforma quest'ultimo in un mirror in tempo reale.

| Limite | Valore attuale |
| --- | --- |
| Editor di testo | 1 MiB UTF-8, 8 buffer del browser |
| Directory | 10.000 elementi; 200 per pagina |
| Manifest di copia | 200 sorgenti selezionate, 10.000 elementi, 32 componenti di percorso |
| Payload di file / copia | 100 GiB |
| Job simultanei del coordinatore | 4 |
| Preparazione / ripristino archivi per nodo | 2 / 2 |
| Richieste simultanee per nodo / scritture non completate | 32 / 32 |
| Job conservati | 100; i job completati/annullati con pulizia confermata liberano spazio |
| Ricevute di caricamento/cestino per nodo | 1.000 ciascuna; le scritture non completate e gli elementi nel cestino non ripristinati non scadono mai automaticamente |
| Download portabile da browser | 32 MiB; usare la CLI per file più grandi |

Il coordinatore conferma le ricevute finali solo dopo aver reso persistente il cursore successivo; ciò libera capacità per le ricevute senza eliminare i file pubblicati. I caricamenti da browser e da CLI confermano la ricevuta dopo aver ricevuto un commit riuscito. Le ricevute completate/interrotte non confermate possono essere recuperate dopo 30 giorni quando il journal è pieno. Le ricevute del cestino ripristinate possono essere recuperate quando il journal è pieno. Il raggiungimento del limite in assenza di record recuperabili fallisce in modo esplicito; i file non vengono eliminati silenziosamente. Il ripristino riconcilia uno spostamento riuscito prima del fallimento della conferma sul journal, utilizzando l'identità originale del filesystem; una destinazione non correlata rimane un conflitto. Il cestino consuma spazio su disco finché non viene ripristinato o gestito da un amministratore al di fuori dello spazio di lavoro. L'eliminazione definitiva e le quote disco configurabili non sono ancora implementate. Non utilizzare lo spazio di lavoro come sistema di backup.

L'avanzamento dei caricamenti/download dal browser appartiene a quella pagina; abbandonarla o chiuderla può interrompere tali operazioni, e lo smontaggio dello spazio di lavoro (anche in seguito alla revoca dell'accesso) chiude in modo sincrono l'ammissione dei trasferimenti affinché le promise in sospeso non emettano chiamate successive. Lo spostamento nel cestino di più elementi segnala l'esatto avanzamento parziale (`Moved to trash: X of Y confirmed... Z not attempted`) se un elemento fallisce a metà del batch. I download da browser leggono e verificano il chunk iniziale anche per i file vuoti (0 byte) con limiti rigorosi di EOF e dimensione. I trasferimenti da nodo a nodo sono gestiti dal daemon. Dopo che un caricamento da browser perde la propria risposta di pubblicazione, ispezionare la ricevuta visualizzata prima di riprovare. Non dare per scontato che un errore di rete significhi che nessun file sia stato pubblicato.

## Copiare una directory tramite un archivio {#copy-a-directory-through-an-archive}

Selezionare esattamente una directory, scegliere la destinazione nell'altro pannello e aprire Copia.
La modalità di output è esplicita:

| Modalità | Risultato |
| --- | --- |
| **File** | Copia ricorsiva ordinaria; ogni file viene pubblicato separatamente |
| **Archivio** | Un nuovo file di archivio nella destinazione, senza estrazione |
| **Comprimi e ripristina** | Un archivio sorgente trasferito e verificato, quindi ripristinato in una nuova cartella di destinazione |

Il selettore del formato appare dopo una verifica delle capacità sui nodi scelti. Gli adattatori supportati comprendono TAR, TAR con gzip/bzip2/xz/Zstandard, ZIP e 7-Zip quando i codec richiesti superano la verifica. La disponibilità dell'archiviazione viene verificata sulla sorgente; il ripristino richiede anche il decoder sulla destinazione. La verifica attuale della destinazione richiede una coppia encoder/decoder locale funzionante; le installazioni di solo decoder non vengono pubblicizzate. 7-Zip attualmente produce solo file di archivio. I formati non vengono mai dedotti dalle estensioni dei file né mostrati come disponibili semplicemente perché esiste un eseguibile. Il nome scelto per il file di archivio deve terminare con l'estensione del formato; una cartella ripristinata utilizza un semplice nome convalidato. Le capacità mostrano il relativo momento di osservazione e possono essere ritentate dopo che un nodo non è disponibile; la copia ordinaria rimane disponibile.

La sorgente crea uno snapshot privato con un manifest delimitato, verifica ogni file e ricontrolla l'albero prima della codifica. Sono accettati solo file regolari e directory: nessun collegamento simbolico, dispositivo, root esportata o albero strutturale protetto. I limiti sono 10.000 elementi, 32 componenti di percorso e 100 GiB ciascuno per i byte sorgente e per quelli codificati. Lo storage dello snapshot sorgente e i dati codificati consumano spazio su disco fino al completamento o all'annullamento. La pausa arresta il lavoro del coordinatore ai checkpoint; le attività di snapshot/ripristino già ammesse su un nodo possono terminare. Le attività di archiviazione native attive bloccano inoltre il passaggio di consegne del backend; lo spegnimento le annulla e le svuota prima di rilasciare il relativo journal. L'annullamento richiede la pulizia e preserva una pubblicazione non risolta per il ripristino esplicito.

I file di archivio utilizzano la normale ricevuta di pubblicazione atomica dei file. Le directory ripristinate utilizzano una prenotazione esclusiva della destinazione e identità del filesystem registrate: gli elementi esistenti non vengono mai sostituiti e la cartella può diventare visibile mentre i suoi contenuti verificati vengono pubblicati. Questa **non** è una rinomina atomica dell'albero. La coda contrassegna la pubblicazione incompleta; la ripresa riconcilia la stessa ricevuta anziché avviare un'altra copia. I consumatori devono attendere lo stato **completato** prima di utilizzare quella cartella. Le utility di archiviazione emettono solo byte; non scelgono i percorsi del filesystem né estraggono gli elementi dell'archivio in directory pubbliche. Il manifest ammesso determina percorsi, lunghezze e hash. I file ripristinati mantengono i bit dei permessi di base del manifest. La codifica portabile dell'archivio preserva i bit di esecuzione/gruppo/altri garantendo al contempo la lettura per il proprietario sui file e lettura/scrittura/attraversamento per il proprietario sulle directory; proprietà, ACL ed attributi estesi non vengono trasportati.

Se la copia o l'annullamento è terminato ma non è possibile confermare la rimozione dello snapshot sorgente o la pulizia della ricevuta di destinazione, il risultato rimane completato/annullato con stato **pulizia in sospeso**. **Riprova pulizia** (CLI `files resume`) ritenta solo tale pulizia. Non ripete il trasferimento né sovrascrive la destinazione. Tali job vengono conservati finché la pulizia non è confermata.

## CLI {#cli}

`omnitron files` utilizza lo stesso servizio. Tutti i comandi supportano la modalità globale `--json`. La CLI locale dispone dell'identità attendibile del socket locale; non eredita l'account del browser, quindi la titolarità dei suoi trasferimenti e del cestino è separata.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` richiede la pagina successiva della directory. `files save <path> --from <local-file> --version <version>` esegue un salvataggio controllato; `--version new` crea il file senza sostituzione. Un comando `omnitron --json files save` riuscito restituisce i metadati del file con la nuova revisione. Usare tale revisione per la successiva modifica controllata. `files rename <path> --to <root-relative-path> --version <version>` e `files trash <path> --version <version>` richiedono una versione osservata esplicita; la destinazione della rinomina deve mantenere la stessa directory padre. Usare `files trash-list --root <id>` e `files restore <trash-id> --node <id>` per il ripristino. `files mkdir <path> --root <id>` crea una directory.

`files upload <path> --from <local-file> --root <id>` invia in streaming chunk verificati. `files download <path> --to <new-local-file> --root <id>` effettua uno staging locale e rifiuta la sovrascrittura. Dopo un caricamento ambiguo, `files upload-status <id>`, `files upload-finish <id>` e `files upload-abort <id>` ispezionano/riconciliano la relativa ricevuta sul `--node` selezionato. Il completamento (finish) non può pubblicare dati incompleti; l'interruzione (abort) non può scartare una ricevuta in fase di commit non risolta.

## Client API tipizzati {#typed-api-clients}

Lo stesso servizio autenticato è disponibile tramite `IOmnitronFilesService` da `@omnitron-dev/omnitron/dto/services`. Ottenere il relativo proxy `OmnitronFiles` attraverso la connessione Netron autenticata esistente; le chiamate utente richiedono la stessa sessione admin attiva di Console. Non chiamare direttamente l'endpoint mesh interno.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

Il job restituito è un risultato di ammissione, non una ricevuta di completamento. Leggere `transfers` e usare `controlTransfer` per mettere in pausa, riprendere o annullare. Attendere lo stato **completato** e ispezionare `cleanupPending` separatamente; `bytes === totalBytes` non conferma il ripristino o la pubblicazione. Le capacità possono cambiare dopo l'osservazione, quindi l'ammissione e l'esecuzione convalidano nuovamente il formato selezionato.

| Contratto | Significato |
| --- | --- |
| `FileLocation` | Nodo registrato, root esportata e percorso relativo alla root |
| `FileRoot`, `FileEntry` | Criterio della root e metadati/versione osservati; i metadati non conferiscono autorizzazione |
| `FileDocument` | Contenuto UTF-8 delimitato, BOM e versione utilizzati per i salvataggi controllati |
| `FileArchiveCapabilities` | Formati osservati del nodo, modalità di output supportate e limitazioni |
| `FileTransfer` | Fase durevole, avanzamento, prove di pubblicazione, errori e stato della pulizia |

`FILE_ARCHIVE_FORMATS` elenca i formati del protocollo; non garantisce che siano installati su un nodo. `fileNameError` e `fileStructureError` supportano la convalida consultiva della UI; il nodo applica in modo indipendente i controlli su nome, struttura e autorizzazioni.

## Riferimenti progettuali e punti di estensione {#design-references-and-extension-points}

Il modello di interazione mette a confronto manager rappresentativi in ambienti desktop, terminale e browser; non ha la pretesa di censire ogni file manager esistente.

| Riferimento | Principio applicato |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) e [coda di trasferimento](https://winscp.net/eng/docs/ui_queue) | Riquadri indipendenti, origine/destinazione esplicita, avanzamento in background |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operazioni a due pannelli e lavoro server-to-server |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigazione produttiva da tastiera e modifica integrata |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Schede, navigazione rapida e dettaglio progressivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Chiarezza tra origine e destinazione e viste indipendenti |
| [File Browser](https://github.com/filebrowser/filebrowser) e [Filestash](https://www.filestash.app/sftp-client.html) | Uno spazio di lavoro nel browser che combina navigazione, trasferimento e modifica |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identità remota visibile durante la modifica |

Prism fornisce le schede con controlli di chiusura individuali, i viewport delle tabelle, le finestre di conferma, il tema e il layout dell'applicazione. MUI fornisce tabelle, menu, breadcrumb, finestre di dialogo responsive e controlli accessibili. CodeMirror fornisce il motore di editing del codice caricato in modalità lazy invece di un secondo editor rich-text. Nessun pacchetto condiviso Titan/Prism viene ricompilato per aggiungere lo spazio di lavoro.

Gli sviluppi futuri sono deliberatamente separati dal contratto v1: trasferimento binario diretto autenticato, riconciliazione persistente dei caricamenti dal browser, confronto/sincronizzazione delle directory, ricerca ricorsiva indicizzata, conservazione/quote configurabili per il cestino, codec di anteprima più completi e concessioni opzionali delegate agli agenti per singola root. L'accesso degli agenti deve costituire un'attenuazione esplicita dell'autorità umana, non un token di amministrazione consegnato all'SDK di un provider. Consulta [architettura degli agenti](./agents.md) e [accesso](./access.md).

Gli snapshot di archivio attivi e le attività di ripristino bloccano il passaggio di consegne del backend finché non si stabilizzano. L'arresto del demone annulla e drena i relativi sottoprocessi prima di chiudere lo store di staging privato.
