---
id: "it/omnitron/files"
slug: "/it/docs/omnitron/files"
title: "Spazio di lavoro file"
description: "Naviga, modifica e trasferisci file tra i nodi Omnitron attraverso lo stesso contratto sottoposto ad audit di Console e CLI."
locale: "it"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Spazio di lavoro file {#file-workspace}

Apri **Files** in Console. I pannelli **A** e **B** si aprono entrambi sul daemon locale. Ciascun pannello può contenere schede per posizioni locali e remote. L'apertura di Files non contatta alcun filesystem remoto. Un nodo deve eseguire un daemon Omnitron compatibile. Dopo l'aggiornamento di un nodo o una modifica alle policy, usa il pulsante **Aggiorna** del pannello per ricaricare le radici disponibili e l'elenco delle directory. Gli errori di connessione e di permesso restano visibili fino a un nuovo tentativo riuscito; un nodo non raggiungibile non viene trattato come un filesystem vuoto. Le operazioni sui file utilizzano la mesh Netron autenticata; non è richiesto alcun server SFTP né alcuna credenziale SSH salvata nel browser.

**Locale indica l'host del daemon.** Upload e Download si riferiscono al computer su cui è in esecuzione il browser. La selezione di un progetto non limita l'autorità sul filesystem: questo è uno spazio di lavoro per amministratori.

## Iniziare da una posizione {#start-with-a-location}

1. Per lavorare in locale, naviga subito in uno dei due pannelli. Per aprire un'altra posizione, premi **+** in quel pannello e scegli un nodo. Per confrontare due directory sullo stesso nodo, seleziona nuovamente quel nodo. Escape annulla l'operazione senza aprire una scheda né leggere il filesystem remoto.
2. Un nodo che esporta una sola area file la apre direttamente. L'area predefinita **Filesystem** corrisponde a `/` sull'host del daemon, entro i limiti dei relativi permessi del sistema operativo. Se un nodo esporta più aree, scegline una; le aree in sola lettura sono contrassegnate. La scheda mantiene il proprio nodo, la propria area e la cronologia delle directory. Per cambiare nodo o area, apri un'altra scheda. Se l'accesso a un'area viene revocato, la scheda lo segnala e non passa a un'altra area.
3. Apri una directory selezionandone il nome oppure premendo Invio o Freccia destra. Ogni elenco diverso dalla radice include **..**; premendo Invio su di esso o Freccia sinistra si torna alla directory superiore. La riga della directory superiore rimane disponibile anche nelle directory vuote o filtrate e non è mai oggetto di selezione o modifica. Usa i breadcrumb del percorso, Indietro/Avanti, Superiore oppure l'editor del percorso per navigare. Ogni pannello supporta otto schede navigabili in modo indipendente.
4. Seleziona le voci con le caselle di controllo o con Spazio; Maiusc+clic seleziona un intervallo. La barra di navigazione compatta mantiene visibile la direzione di copia come **A → B** o **B → A**, con azioni a icona dotate di etichetta per Nuova cartella, Upload e messa a fuoco del pannello. L'operazione di copia mostra in anteprima l'origine e la destinazione esatte prima di avviare un job sul daemon.
5. Apri **Transfers** per visualizzare fase, avanzamento di file/byte, percorso corrente, errori e i comandi Pausa/Riprendi/Annulla. Per una directory selezionata, la finestra di dialogo di copia offre anche Archivia e Impacchetta e ripristina. La coda distingue tra snapshot dell'origine, codifica, trasferimento dei byte codificati, ripristino e pubblicazione; i soli byte trasferiti non indicano che la destinazione sia pronta.

Nelle finestre strette il selettore A/B mostra un pannello alla volta senza scartare l'altro pannello. Nelle finestre più ampie trascina il separatore, oppure portaci il focus e premi Freccia sinistra/Freccia destra, per regolarne le larghezze. Gli elenchi scorrono all'interno del pannello. Le pagine delle directory contengono fino a 200 voci; **Carica le 200 voci successive** estende l'elenco corrente. Filtro e ordinamento si applicano alle voci caricate; le directory vengono ordinate per prime. Le voci nascoste sono accessibili dal menu del pannello.

| Scorciatoia, con il focus all'interno di un pannello | Azione |
| --- | --- |
| Tab / Shift+Tab | Passa tra i pannelli dei file, dopo l'ingresso da tastiera o da puntatore |
| Escape | Alterna tra l'elenco e gli strumenti del pannello; Tab negli strumenti segue i controlli normali |
| F6 / Shift+F6 | Esce dal pannello verso l'area successiva o precedente della Console |
| Invio / Spazio | Apre / seleziona la voce con il focus |
| Freccia sinistra / Freccia destra | Directory superiore / apre la directory con il focus |
| Freccia su / Freccia giù | Sposta il focus sulla riga |
| Alt+Freccia sinistra / Alt+Freccia destra / Alt+Freccia su | Indietro / avanti / superiore |
| Ctrl/Command+L | Modifica il percorso relativo alla radice |
| F2 / F4 / F5 | Rinomina / modifica / verifica copia nell'altro pannello |
| Canc | Verifica lo spostamento nel cestino delle voci selezionate |

L'ingresso da tastiera dalla barra laterale porta allo stesso elemento di focus nell'elenco dell'ingresso tramite puntatore. Facendo clic su un campo o su un selettore si mantiene il comportamento nativo dell'input; le finestre di dialogo e l'editor gestiscono i propri tasti. Il cursore attivo viene mostrato solo nel pannello che lo possiede, indipendentemente dai file selezionati. Tenendo premuti i tasti di navigazione il movimento tra le righe si ripete.

I menu del pannello forniscono anche Nuovo file, Nuova cartella, Upload, Download e Ripristina dal cestino. I link simbolici vengono mostrati ma non seguiti; raggiungi il percorso di destinazione reale. I file speciali, i socket e i dispositivi non vengono aperti come contenuto normale.

## Modificare senza perdere le modifiche di altri autori {#edit-without-losing-another-writers-change}

L'editor viene caricato su richiesta e supporta file UTF-8 fino a 1 MiB, otto buffer, ricerca e sostituzione, annullamento, numeri di riga ed evidenziazione per JSON/JavaScript/TypeScript. Ctrl/Command+S salva un buffer modificabile che presenta variazioni. Le modifiche a tema, a capo automatico, etichetta del linguaggio e modalità di sola lettura preservano l'istanza di CodeMirror, il cursore e la cronologia degli annullamenti. L'editor porta il focus sul documento attivo, espone riga/colonna e lunghezza della selezione e offre un controllo A capo per le righe lunghe. F6 scorre ciclicamente tra schede, strumenti e documento all'interno della finestra di dialogo; Escape può ridurre a icona l'editor senza scartare i buffer. I buffer restano in memoria quando l'editor viene ridotto a icona o si passa a un'altra sezione della Console; la chiusura o il ricaricamento della pagina avvisa della presenza di buffer non salvati. Vengono svuotati alla disconnessione e non vengono salvati nello storage del browser.

Il salvataggio richiede la versione restituita dalla lettura. Una versione obsoleta viene rifiutata, lasciando intatto il buffer. **Salva copia** crea un file con un nome diverso senza sovrascrivere. **Ricarica** richiede conferma prima di sostituire il buffer corrente. La chiusura di un buffer con modifiche non salvate richiede conferma. La ridenominazione di un file o della sua directory superiore all'interno dello spazio di lavoro aggiorna le posizioni dei buffer aperti senza perdere il testo non salvato; una versione già obsoleta resta obsoleta. Il BOM UTF-8 e i terminatori di riga uniformi LF/CRLF/CR vengono preservati. I terminatori di riga misti vengono visualizzati in anteprima in sola lettura. I dati binari e i file di dimensioni maggiori utilizzano invece i trasferimenti o il download.

Un file regolare preparato nell'area di staging viene sincronizzato prima della pubblicazione atomica. I file di testo esistenti mantengono proprietario/gruppo e i bit di permesso di base. Le ACL, gli attributi estesi, il layout sparse e le relazioni di hard link non vengono preservati dalla sostituzione o dalla copia del testo. I controlli di versione serializzano le scritture di Omnitron; non costituiscono un'operazione compare-and-swap a livello di sistema operativo nei confronti di processi non correlati. Evita di modificare un file contemporaneamente tramite un altro programma privilegiato.

## Configurare l'accesso per nodo {#configure-access-per-node}

L'esportazione predefinita `/` non eleva i privilegi del daemon a root. Le directory e i file illeggibili restituiscono errori di permesso. Configura ciascun nodo in modo indipendente in `~/.omnitron/config.json`, riavvialo tramite il normale rollout controllato e verifica **Files → Nodo → Radice**. Unisci il campo `files` nell'oggetto JSON esistente; preserva le sue impostazioni di ruolo, autenticazione e trasporto. Questa è una configurazione del daemon, non un blocco `daemon` nel file `omnitron.config.ts` di un progetto.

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
| `files` omesso, oppure `files: { enabled: true }` | Accesso da amministratore alla radice `/` del filesystem |
| `files.roots: [...]` | Sostituisce l'impostazione predefinita con esportazioni esplicite, fino a 32 radici |
| `readOnly: true` su una radice | Nega modifica, upload, destinazione di copia, ridenominazione, cestino e ripristino |
| `files.roots: []` oppure `files.enabled: false` | Non esporta alcuna directory |

Gli ID delle radici sono identificatori API stabili; le etichette servono per la presentazione. I percorsi devono essere assoluti. I percorsi delle richieste relativi alla radice rifiutano il traversal, i nomi riservati per lo staging, i caratteri di controllo e i componenti symlink. Le radici sono ancorate al rispettivo percorso canonico e alla rispettiva identità del filesystem per l'intera durata del daemon. La modifica di una directory ancorata richiede una revisione della configurazione e un riavvio. Questi controlli vincolano i client API; non costituiscono una sandbox del sistema operativo contro un processo locale privilegiato che competa nella sostituzione di directory. Utilizza identità di sistema operativo o isolamento dei mount per carichi di lavoro locali ostili.

La sicurezza strutturale viene applicata su ciascun nodo, indipendentemente da Console. La radice esportata e le directory critiche fisse dell'host (incluse `/etc`, `/usr`, `/var`, su macOS `/System` e `/Users` e i relativi alias strutturali o sottodirectory) non possono essere rinominate né spostate nel cestino. Aggiungi `protectedPaths` a una radice per le voci specifiche dell'applicazione, utilizzando percorsi relativi alla radice. Una voce protetta e i suoi antenati non possono essere ricollocati; i figli ordinari rimangono esplorabili, modificabili e rinominabili secondo i permessi esistenti della radice. Questa è una protezione strutturale, non un blocco indiscriminato in scrittura del filesystem né una sandbox del sistema operativo. I percorsi personalizzati si aggiungono alle tutele fisse.

La ridenominazione modifica un singolo nome all'interno della stessa directory superiore. Sia la UI sia il nodo rifiutano nomi vuoti o riservati, barre, caratteri di controllo e nomi superiori a 255 byte UTF-8. Il modulo esegue la validazione prima dell'invio; le richieste dirette via API o CLI ricevono gli stessi controlli sul nodo. `protectedPaths` restituito insieme alle radici è una proiezione informativa per la UI, non un meccanismo di autorizzazione. I nodi più vecchi necessitano di un aggiornamento del backend per applicare la nuova policy.

Le scritture temporanee e il cestino recuperabile risiedono in una directory privata `.omnitron-files` all'interno della directory superiore dell'elemento, sul filesystem di destinazione. La directory deve appartenere all'utente del daemon e avere modalità 0700. È nascosta dagli elenchi e non può essere indirizzata tramite l'API. Ciò consente di esportare `/` senza richiedere il permesso di scrittura su `/` ed evita problemi di ridenominazione atomica tra filesystem diversi.

## Protocollo di trasferimento e ripristino {#transfer-protocol-and-recovery}

`OmnitronFiles` è il servizio rivolto agli utenti condiviso da Console e CLI. Ogni metodo pubblico richiede `admin`; le chiamate sensibili rivalidano la sessione utente corrente indipendentemente dall'autorizzazione di trasporto memorizzata nella cache. Le letture dei contenuti e gli intenti di scrittura vengono registrati nell'audit. La persistenza obbligatoria degli intenti opera in modalità fail-closed. I contenuti dei file e i payload dei chunk non vengono scritti nei dettagli dell'audit.

`OmnitronFileNode` è l'endpoint mesh autenticato. Richiede un'identità `service_role` firmata con soggetto `mesh:` e accetta la union tipizzata di richieste file v1, mai nomi RPC arbitrari o comandi shell. Il peer del control plane assegna un namespace all'identità dell'attore; le ricevute di caricamento e il cestino appartengono a quell'attore. Il master risolve gli ID dei nodi registrati tramite l'esistente `SlaveConnector`. Le credenziali utente del browser non possono chiamare questo endpoint interno. Il trasporto TCP della flotta trasporta l'identità verificata del peer nello stesso contesto di invocazione usato dalle guardie del servizio e dall'audit; un'identità mancante fallisce in modalità fail-closed.

L'ammissione al caricamento prevede una chiave di idempotenza generata dal chiamante, salvata in modo persistente prima della richiesta remota di avvio in modo che una risposta persa non allochi un'altra sessione. Una copia crea innanzitutto un manifest delimitato, poi trasferisce un blocco verificato alla volta. Il nodo ricevente sincronizza i byte prima di far avanzare la propria conferma durevole. I frame duplicati vengono accettati solo quando i loro contenuti già confermati coincidono. SHA-256 protegge ogni blocco; il commit registra l'hash completo di destinazione. La pubblicazione dei file regolari usa un collegamento senza sovrascrittura da un'area di staging privata, quindi i file parziali non sono visibili con il loro nome finale. Una risposta di commit persa viene riconciliata rispetto all'inode di destinazione e alla ricevuta registrati, non ripetuta ciecamente come una nuova copia.

I trasferimenti di file ordinari usano frame base64 seriali da 256 KiB sull'RPC Netron esistente (`capacity = 1`), fornendo memoria delimitata e backpressure esplicita con circa un terzo di overhead di codifica. I trasferimenti locali ammessi di archivi immutabili negoziano frame base64 fino a 2 MiB (eseguiti in pipeline fino a `min(6, floor(4 MiB / limit))` RPC in volo con ritiro durevole ordinato) e il riutilizzo lato ricevente fino a 8 MiB basato sul solo digest dei membri TAR (`reuseArchiveChunk`). I byte tra nodi attualmente passano attraverso il demone coordinatore, non attraverso il browser. Gli stream binari diretti tra peer restano ottimizzazioni future del protocollo, non garanzie attuali.

Il coordinatore salva in modo persistente i manifest e l'avanzamento nello state store esistente del demone. I job riavviati diventano **interrotti** e richiedono una ripresa (Resume) esplicita. I nuovi job salvano la propria richiesta originale, così una ripresa esplicita può ritentare la pianificazione interrotta. I job legacy privi di quella richiesta richiedono una nuova copia. Un piano di archivio già salvato riutilizza sempre il proprio snapshot immutabile ammesso, invece di ricatturare silenziosamente i file sorgente modificati. La pausa ha effetto al checkpoint successivo; il blocco in corso può terminare. L'autorità corrente viene ricontrollata durante la pianificazione e tra i blocchi di trasferimento. L'annullamento rimuove lo staging incompiuto quando il suo esito è noto; non esegue mai il rollback dei file già pubblicati. Un commit ambiguo deve essere riconciliato prima dell'annullamento.

Nella modalità ordinaria **File**, i file di destinazione esistenti non vengono mai sovrascritti e le directory esistenti possono ricevere voci copiate aggiuntive. La copia è un'operazione per singolo file, non uno snapshot transazionale dell'albero: le modifiche alla sorgente fanno fallire il controllo di versione del rispettivo file e i file completati in precedenza rimangono. Una directory sorgente che cambia dopo la creazione del manifest non trasforma il manifest in un mirror dal vivo.

| Limite | Valore attuale |
| --- | --- |
| Editor di testo | 1 MiB UTF-8, 8 buffer del browser |
| Directory | 10.000 voci; 200 per pagina |
| Manifest di copia | 200 sorgenti selezionate, 10.000 voci, 32 componenti di percorso |
| Payload file / copia | 100 GiB |
| Job simultanei del coordinatore | 4 |
| Preparazione / ripristino archivio per nodo | 2 / 2 |
| Richieste al nodo simultanee / scritture incompiute | 32 / 32 |
| Job conservati | 100; i job completati/annullati con pulizia confermata liberano spazio |
| Ricevute di caricamento/cestino del nodo | 1.000 ciascuna; scritture incompiute ed elementi del cestino non ripristinati non scadono mai automaticamente |
| Download portatile da browser | 32 MiB; usa la CLI per file più grandi |

Il coordinatore conferma le ricevute finali solo dopo aver reso persistente il proprio cursore successivo; ciò libera capacità per le ricevute senza eliminare i file pubblicati. I caricamenti da browser e CLI inviano la conferma dopo aver ricevuto un commit riuscito. Le ricevute completate/interrotte non confermate possono essere recuperate dopo 30 giorni quando il journal è pieno. Le ricevute del cestino ripristinate possono essere recuperate quando il limite è pieno. Raggiungere il limite senza record recuperabili provoca un fallimento esplicito; i file non vengono eliminati silenziosamente. Il ripristino riconcilia uno spostamento riuscito prima che la conferma sul journal fallisse, usando l'identità originale del filesystem; una destinazione non correlata rimane un conflitto. Il cestino consuma spazio su disco finché non viene ripristinato o gestito da un amministratore al di fuori dello spazio di lavoro. L'eliminazione definitiva e le quote disco configurabili non sono ancora implementate. Non usare lo spazio di lavoro come sistema di backup.

L'avanzamento di caricamento/download nel browser appartiene a quella pagina; abbandonarla o chiuderla può interrompere queste operazioni, e lo smontaggio dello spazio di lavoro (anche dopo la revoca dell'accesso) chiude in modo sincrono l'ammissione ai trasferimenti affinché le promise pendenti non inviino chiamate successive. Lo spostamento nel cestino di più elementi segnala l'avanzamento parziale esatto (`Moved to trash: X of Y confirmed... Z not attempted`) se una voce fallisce a metà batch. I download dal browser leggono e verificano il chunk iniziale anche per i file vuoti (0 byte) con limiti rigorosi di EOF e dimensione. I trasferimenti tra nodi sono gestiti dal demone. Dopo che un caricamento da browser perde la risposta di pubblicazione, ispeziona la ricevuta visualizzata prima di riprovare. Non dare per scontato che un errore di rete significhi che nessun file sia stato pubblicato.

## Copiare una directory tramite un archivio {#copy-a-directory-through-an-archive}

Seleziona esattamente una directory, scegli la destinazione dell'altro pannello e apri Copia.
La modalità di output è esplicita:

| Modalità | Risultato |
| --- | --- |
| **File** | Copia ricorsiva ordinaria; ogni file viene pubblicato separatamente |
| **Archivio** | Un nuovo file di archivio nella destinazione, senza estrazione |
| **Impacchetta e ripristina** | Un archivio sorgente trasferito e verificato, quindi ripristinato in una nuova cartella di destinazione |

Il selettore del formato appare dopo un probe delle capacità sui nodi scelti. Gli adattatori supportati coprono TAR, TAR con gzip/bzip2/xz/Zstandard, ZIP e 7-Zip quando i codec richiesti superano il probe. La disponibilità dell'archivio viene verificata sulla sorgente; il ripristino richiede anche il decoder sulla destinazione. L'attuale probe sulla destinazione richiede una coppia encoder/decoder locale funzionante; le installazioni con solo decoder non vengono pubblicizzate. 7-Zip attualmente produce solo file di archivio. I formati non vengono mai dedotti dalle estensioni dei file né mostrati come disponibili semplicemente perché esiste un eseguibile. Il nome del file di archivio scelto deve terminare con l'estensione del formato; una cartella ripristinata usa un nome semplice convalidato. Le capacità mostrano il proprio orario di osservazione e possono essere ritentate dopo l'indisponibilità di un nodo; la copia ordinaria rimane disponibile.

La sorgente crea uno snapshot privato con un manifest delimitato, verifica ogni file e ricontrolla l'albero prima della codifica. Sono accettati solo file regolari e directory: niente symlink, dispositivi, root esportate o alberi strutturali protetti. I limiti sono 10.000 voci, 32 componenti di percorso e 100 GiB ciascuno per i byte sorgente e codificati. Lo storage dello snapshot sorgente e i dati codificati consumano spazio su disco fino al completamento o all'annullamento. La pausa arresta il lavoro del coordinatore ai checkpoint; il lavoro di snapshot/ripristino già ammesso su un nodo può terminare. I task nativi di archivio attivi bloccano inoltre il passaggio di consegne del backend; l'arresto li annulla e li svuota prima di rilasciare il relativo journal. L'annullamento richiede la pulizia e conserva una pubblicazione irrisolta per il ripristino esplicito.

I file di archivio usano la normale ricevuta di pubblicazione atomica dei file. Le directory ripristinate usano una prenotazione esclusiva della destinazione e identità di filesystem registrate: le voci esistenti non vengono mai sostituite e la cartella può diventare visibile mentre i suoi contenuti verificati vengono pubblicati. Questa **non** è una ridenominazione atomica dell'albero. La coda contrassegna la pubblicazione incompleta; la ripresa riconcilia la stessa ricevuta invece di avviare un'altra copia. I consumer devono attendere **completato** prima di usare quella cartella. Le utility di archivio emettono solo byte; non scelgono percorsi di filesystem né estraggono voci dell'archivio in directory pubbliche. Il manifest ammesso determina percorsi, lunghezze e hash. I file ripristinati mantengono i bit di permesso di base del manifest. La codifica portatile dell'archivio preserva i bit eseguibile/gruppo/altri garantendo al contempo la lettura per il proprietario sui file e lettura/scrittura/ricerca per il proprietario sulle directory; proprietà, ACL ed extended attribute non vengono trasportati.

Se la copia o l'annullamento è stato completato ma non è possibile confermare la rimozione dello snapshot sorgente o la pulizia della ricevuta di destinazione, il risultato rimane completato/annullato con **pulizia in sospeso**. **Riprova pulizia** (CLI `files resume`) ritenta solo quella pulizia. Non ripete il trasferimento né sovrascrive la destinazione. Tali job vengono conservati finché la pulizia non è confermata.

## CLI {#cli}

`omnitron files` usa lo stesso servizio. Tutti i comandi supportano la modalità globale `--json`. La CLI locale possiede l'identità affidabile del socket locale; non eredita l'account del browser, quindi la proprietà dei suoi trasferimenti e del cestino è separata.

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

`files list --after <name> --revision <version>` richiede la pagina successiva della directory. `files save <path> --from <local-file> --version <version>` esegue un salvataggio con controllo; `--version new` crea senza sostituzione. Un `omnitron --json files save` riuscito restituisce i metadati del file con la nuova revisione. Usa quella revisione per la successiva modifica controllata. `files rename <path> --to <root-relative-path> --version <version>` e `files trash <path> --version <version>` richiedono una versione osservata esplicita; la destinazione della ridenominazione deve mantenere la stessa directory padre. Usa `files trash-list --root <id>` e `files restore <trash-id> --node <id>` per il ripristino. `files mkdir <path> --root <id>` crea una directory.

`files upload <path> --from <local-file> --root <id>` invia in streaming chunk verificati. `files download <path> --to <new-local-file> --root <id>` esegue lo staging locale e rifiuta la sovrascrittura. Dopo un caricamento ambiguo, `files upload-status <id>`, `files upload-finish <id>` e `files upload-abort <id>` ispezionano/riconciliano la sua ricevuta sul `--node` selezionato. Finish non può pubblicare dati incompleti; abort non può scartare una ricevuta in fase di commit non risolta.

## Client API tipizzati {#typed-api-clients}

Lo stesso servizio autenticato è disponibile tramite `IOmnitronFilesService` da `@omnitron-dev/omnitron/dto/services`. Ottieni il suo proxy `OmnitronFiles` attraverso la tua connessione Netron autenticata esistente; le chiamate utente richiedono la stessa sessione admin attiva della Console. Non chiamare direttamente l'endpoint mesh interno.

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

Il job restituito è un risultato di ammissione, non una ricevuta di completamento. Leggi `transfers` e usa `controlTransfer` per mettere in pausa, riprendere o annullare. Attendi **completato** e ispeziona `cleanupPending` separatamente; `bytes === totalBytes` non conferma il ripristino né la pubblicazione. Le capacità possono cambiare dopo l'osservazione, quindi l'ammissione e l'esecuzione convalidano nuovamente il formato selezionato.

| Contratto | Significato |
| --- | --- |
| `FileLocation` | Nodo registrato, root esportata e percorso relativo alla root |
| `FileRoot`, `FileEntry` | Policy della root e metadati/versione osservati; i metadati non conferiscono autorità |
| `FileDocument` | Contenuto UTF-8 delimitato, BOM e versione usati per i salvataggi controllati |
| `FileArchiveCapabilities` | Formati osservati del nodo, modalità di output supportate e limitazioni |
| `FileTransfer` | Fase durevole, avanzamento, prova di pubblicazione, errori e stato di pulizia |

`FILE_ARCHIVE_FORMATS` elenca i formati del protocollo; non garantisce che siano installati su un nodo. `fileNameError` e `fileStructureError` supportano la convalida consultiva nella UI; il nodo applica in modo indipendente i controlli su nome, struttura e autorizzazione.

## Riferimenti di progettazione e punti di estensione {#design-references-and-extension-points}

Il modello di interazione confronta gestori rappresentativi in ambienti desktop, terminale e browser; non pretende di censire ogni file manager esistente.

| Riferimento | Principio applicato |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) e [coda di trasferimento](https://winscp.net/eng/docs/ui_queue) | Riquadri indipendenti, origine/destinazione esplicita, avanzamento in background |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operazioni a due pannelli e lavoro da server a server |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigazione produttiva da tastiera e modifica integrata |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Schede, navigazione rapida e dettaglio progressivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Chiarezza tra origine/destinazione e viste indipendenti |
| [File Browser](https://github.com/filebrowser/filebrowser) e [Filestash](https://www.filestash.app/sftp-client.html) | Un workspace nel browser che combina navigazione, trasferimento e modifica |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identità remota visibile durante la modifica |

Prism fornisce le schede con controlli di chiusura individuali, i viewport delle tabelle, le finestre di dialogo di conferma, il tema e il layout dell'applicazione. MUI fornisce tabelle, menu, breadcrumb, finestre di dialogo responsive e controlli accessibili. CodeMirror fornisce il motore di modifica del codice caricato in modo lazy anziché un secondo editor rich-text. Nessun pacchetto condiviso di Titan/Prism viene ricostruito per aggiungere il workspace.

Gli sviluppi futuri sono deliberatamente separati dal contratto v1: trasferimento binario diretto autenticato, riconciliazione persistente dei caricamenti da browser, confronto/sincronizzazione delle directory, ricerca ricorsiva indicizzata, retention/quote configurabili per il cestino, codec di anteprima più ricchi e permessi delegati opzionali per gli agenti per singola root. L'accesso degli agenti deve essere un'attenuazione esplicita dell'autorità umana, non un token di amministrazione passato a un SDK di un provider. Vedere [architettura degli agenti](./agents.md) e [accesso](./access.md).

Gli snapshot di archivio e le attività di ripristino attivi bloccano il passaggio di consegne del backend finché non si completano. L'arresto del demone annulla e drena i relativi sottoprocessi prima di chiudere lo store di staging privato.
