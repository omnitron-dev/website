---
id: "it/omnitron/files"
slug: "/it/docs/omnitron/files"
title: "Spazio di lavoro file"
description: "Naviga, modifica e trasferisci file tra i nodi Omnitron tramite lo stesso contratto sottoposto ad audit di Console e CLI."
locale: "it"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Spazio di lavoro file {#file-workspace}

Apri **Files** nella Console. I pannelli **A** e **B** si aprono entrambi sul daemon locale. Ogni pannello può contenere schede per posizioni locali e remote. L'apertura di Files non contatta alcun filesystem remoto. Un nodo deve eseguire un daemon Omnitron compatibile. Dopo l'aggiornamento di un nodo o una modifica delle policy, utilizza il pulsante **Aggiorna** del pannello per ricaricare le radici disponibili e l'elenco delle directory. Gli errori di connessione e di autorizzazione restano visibili fino a un nuovo tentativo riuscito; un nodo non disponibile non viene trattato come un filesystem vuoto. Le operazioni sui file utilizzano la mesh Netron autenticata; non sono necessari alcun server SFTP né credenziali SSH conservate nel browser.

**Locale indica l'host del daemon.** Caricamento e Download si riferiscono al computer su cui è in esecuzione il browser. La selezione di un progetto non limita i privilegi sul filesystem: questo è uno spazio di lavoro per amministratori.

## Iniziare da una posizione {#start-with-a-location}

1. Per lavorare in locale, naviga immediatamente in uno dei due pannelli. Per aprire un'altra posizione, premi **+** in quel pannello e scegli un nodo. Per confrontare due directory sullo stesso nodo, seleziona nuovamente quel nodo. Esc annulla l'operazione senza aprire una scheda né leggere il filesystem remoto.
2. Un nodo che esporta una sola area file la apre direttamente. L'area **Filesystem** predefinita corrisponde a `/` sull'host del daemon, nel rispetto dei permessi del sistema operativo. Se un nodo esporta più aree, scegline una; le aree di sola lettura sono contrassegnate. La scheda mantiene la cronologia di nodo, area e directory. Per cambiare nodo o area, apri un'altra scheda. Se l'accesso a un'area viene revocato, la scheda lo segnala e non passa a un'area diversa.
3. Apri una directory selezionandone il nome oppure premendo Invio o Freccia destra. Ogni elenco non radice include **..**; premere Invio su questa voce o Freccia sinistra riporta alla directory superiore. La riga superiore resta disponibile anche nelle directory vuote o filtrate e non è mai un elemento selezionabile né modificabile. Per navigare, utilizza i breadcrumb del percorso, Indietro/Avanti, Superiore oppure l'editor del percorso. Ogni pannello supporta otto schede navigabili in modo indipendente.
4. Seleziona le voci tramite le caselle di controllo o la barra spaziatrice; Maiusc+clic seleziona un intervallo. La barra di navigazione compatta mantiene visibile la direzione di copia come **A → B** o **B → A**, con azioni iconografiche etichettate per Nuova cartella, Carica e stato attivo del pannello. L'operazione di copia mostra un riepilogo esatto di origine e destinazione prima di avviare un job del daemon.
5. Apri **Trasferimenti** per consultare fase, avanzamento di file e byte, percorso corrente, errori e i comandi Pausa/Riprendi/Annulla. Per una directory selezionata, la finestra di copia offre anche Archivia e Impacchetta e ripristina. La coda distingue tra snapshot di origine, codifica, trasferimento dei byte codificati, ripristino e pubblicazione; i soli byte trasferiti non indicano che la destinazione sia pronta.

Sulle finestre strette il selettore A/B mostra un pannello alla volta senza scartare l'altro pannello. Sulle finestre più ampie trascina il separatore, oppure portaci il focus e premi Freccia sinistra/Freccia destra, per regolare le larghezze. Gli elenchi scorrono all'interno del pannello. Le pagine delle directory contengono fino a 200 voci; **Carica le 200 voci successive** estende l'elenco corrente. I filtri e l'ordinamento si applicano alle voci caricate; le directory vengono ordinate per prime. Le voci nascoste sono accessibili dal menu del pannello.

| Scorciatoia, con il focus all'interno di un pannello | Azione |
| --- | --- |
| Tab / Maiusc+Tab | Cambia pannello file, dopo l'accesso da tastiera o puntatore |
| Esc | Alterna tra l'elenco e gli strumenti del pannello; Tab negli strumenti segue i controlli normali |
| F6 / Maiusc+F6 | Esce dal pannello verso la regione successiva/precedente della Console |
| Invio / Spazio | Apre / seleziona la voce attiva |
| Freccia sinistra / Freccia destra | Directory superiore / apre la directory attiva |
| Freccia su / Freccia giù | Sposta il focus tra le righe |
| Alt+Freccia sinistra / Alt+Freccia destra / Alt+Freccia su | Indietro / avanti / superiore |
| Ctrl/Comando+L | Modifica il percorso relativo alla radice |
| F2 / F4 / F5 | Rinomina / modifica / verifica copia verso l'altro pannello |
| Canc | Verifica lo spostamento nel cestino delle voci selezionate |

L'accesso da tastiera dalla barra laterale porta allo stesso punto di focus dell'elenco raggiunto con il puntatore. Facendo clic su un campo o un selettore si mantiene il comportamento di input nativo; le finestre di dialogo e l'editor gestiscono i propri tasti. Il cursore attivo viene mostrato solo nel pannello proprietario, indipendentemente dai file selezionati. Tenendo premuti i tasti di navigazione si ripete lo spostamento tra le righe.

I menu del pannello offrono anche Nuovo file, Nuova cartella, Carica, Scarica e Ripristina dal cestino. I collegamenti simbolici vengono visualizzati ma non seguiti; naviga fino al percorso di destinazione reale. File speciali, socket e dispositivi non vengono aperti come contenuto normale.

## Modificare senza perdere le modifiche di un altro processo di scrittura {#edit-without-losing-another-writers-change}

L'editor si carica su richiesta e supporta file UTF-8 fino a 1 MiB, otto buffer, ricerca e sostituzione, annullamento, numeri di riga ed evidenziazione della sintassi per JSON/JavaScript/TypeScript. Ctrl/Comando+S salva un buffer scrivibile modificato. Le modifiche a tema, a capo automatico, etichetta del linguaggio e modalità di sola lettura preservano l'istanza CodeMirror, il cursore e la cronologia degli annullamenti. L'editor attiva il focus sul documento corrente, espone riga/colonna e lunghezza della selezione e offre un controllo Wrap per le righe lunghe. F6 scorre ciclicamente schede, strumenti e documento all'interno della finestra di dialogo; Esc può ridurre a icona l'editor senza scartare i buffer. I buffer restano in memoria quando l'editor è ridotto a icona o quando si passa a un'altra sezione della Console; alla chiusura o al ricaricamento della pagina viene mostrato un avviso per i buffer non salvati. Vengono svuotati alla disconnessione e non vengono salvati nello storage del browser.

Il salvataggio richiede la versione restituita dalla lettura. Una versione obsoleta viene rifiutata, lasciando intatto il buffer. **Salva copia** crea un file con un nome diverso senza sovrascrivere. **Ricarica** richiede conferma prima di sostituire il buffer corrente. La chiusura di un buffer modificato richiede conferma. La ridenominazione di un file o della relativa directory superiore all'interno dello spazio di lavoro aggiorna i percorsi dei buffer aperti senza perdere il testo non salvato; una versione già obsoleta resta obsoleta. Il BOM UTF-8 e i terminatori di riga uniformi LF/CRLF/CR vengono preservati. I terminatori di riga misti vengono visualizzati in anteprima in sola lettura. Per i dati binari e i file di dimensioni maggiori si utilizzano invece i trasferimenti o il download.

Un file regolare preparato nell'area di staging viene sincronizzato prima della pubblicazione atomica. I file di testo esistenti mantengono proprietario/gruppo e bit di permesso di base. ACL, attributi estesi, layout sparse e relazioni di hard-link non vengono preservati dalla sostituzione o dalla copia del testo. I controlli di versione serializzano le scritture di Omnitron; non costituiscono un'operazione compare-and-swap a livello di sistema operativo nei confronti di processi non correlati. Evita di modificare un file contemporaneamente tramite un altro programma privilegiato.

## Configurare l'accesso per ogni nodo {#configure-access-per-node}

L'esportazione predefinita di `/` non eleva i privilegi del daemon a root. Le directory e i file non leggibili restituiscono errori di autorizzazione. Configura ciascun nodo in modo indipendente in `~/.omnitron/config.json`, riavvialo tramite il normale rollout controllato e verifica **Files → Nodo → Radice**. Unisci il campo `files` nell'oggetto JSON esistente; preserva le impostazioni di ruolo, autenticazione e trasporto. Questa è una configurazione del daemon, non un blocco `daemon` nel file `omnitron.config.ts` di un progetto.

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
| `files` omesso, oppure `files: { enabled: true }` | Accesso amministratore alla radice `/` del filesystem |
| `files.roots: [...]` | Sostituisce l'impostazione predefinita con esportazioni esplicite, fino a 32 radici |
| `readOnly: true` su una radice | Nega modifica, caricamenti, destinazione di copia, ridenominazione, cestino e ripristino |
| `files.roots: []` o `files.enabled: false` | Non esporta alcuna directory |

Gli ID delle radici sono identificatori API stabili; le etichette hanno solo scopo di presentazione. I percorsi devono essere assoluti. I percorsi delle richieste relativi alla radice rifiutano il traversal, i nomi riservati allo staging, i caratteri di controllo e i componenti symlink. Le radici vengono fissate al proprio percorso canonico e alla propria identità di filesystem per l'intera durata del daemon. La modifica di una directory fissata richiede la revisione della configurazione e un riavvio. Questi controlli vincolano i client API; non costituiscono una sandbox del sistema operativo contro un processo locale privilegiato che tenti una sostituzione concorrente della directory. Per carichi di lavoro locali ostili, utilizza l'isolamento tramite identità del sistema operativo o mount.

La sicurezza strutturale viene applicata su ciascun nodo, indipendentemente dalla Console. La radice esportata e le directory critiche fisse dell'host (incluse `/etc`, `/usr`, `/var`, `/System` e `/Users` su macOS, e i relativi alias o sottodirectory strutturali) non possono essere rinominate né spostate nel cestino. Aggiungi `protectedPaths` a una radice per voci specifiche dell'applicazione, utilizzando percorsi relativi alla radice. Una voce protetta e i relativi antenati non possono essere spostati; i figli ordinari restano navigabili, modificabili e rinominabili in base ai permessi esistenti sulla radice. Si tratta di una protezione strutturale, non di un blocco globale in scrittura del filesystem né di una sandbox del sistema operativo. I percorsi personalizzati si aggiungono alle tutele fisse.

La ridenominazione cambia un singolo nome all'interno della stessa directory superiore. Sia l'interfaccia utente sia il nodo rifiutano nomi vuoti o riservati, slash, caratteri di controllo e nomi superiori a 255 byte UTF-8. Il modulo esegue la validazione prima dell'invio; le richieste dirette via API o CLI ricevono gli stessi controlli sul nodo. `protectedPaths` restituito insieme alle radici è una proiezione informativa per la UI, non un meccanismo di autorizzazione. I nodi meno recenti richiedono un aggiornamento del backend per applicare la nuova policy.

Le scritture temporanee e il cestino recuperabile risiedono in una directory privata `.omnitron-files` all'interno della directory superiore dell'elemento, sul filesystem di destinazione. La directory deve appartenere all'utente del daemon e avere permessi 0700. È nascosta negli elenchi e non è indirizzabile tramite l'API. Ciò consente l'esportazione di `/` senza richiedere il permesso di scrittura su `/` ed evita problemi di ridenominazione atomica tra filesystem diversi.

## Protocollo di trasferimento e ripristino {#transfer-protocol-and-recovery}

`OmnitronFiles` è il servizio rivolto agli utenti umani condiviso da Console e CLI. Ogni metodo pubblico richiede `admin`; le chiamate sensibili rivalidano la sessione umana corrente indipendentemente dall'autorizzazione di trasporto memorizzata nella cache. Le letture dei contenuti e gli intenti di scrittura vengono sottoposti ad audit. La persistenza obbligatoria degli intenti opera secondo il principio fail-closed. I contenuti dei file e i payload dei chunk non vengono scritti nei dettagli di audit.

`OmnitronFileNode` è l'endpoint mesh autenticato. Richiede un'identità `service_role` firmata con un subject `mesh:` e accetta l'unione tipizzata delle richieste file v1, mai nomi RPC arbitrari o comandi shell. Il peer del control plane assegna uno spazio dei nomi all'identità dell'attore; le ricevute di upload e il cestino appartengono a quell'attore. Il master risolve gli ID dei nodi registrati tramite il `SlaveConnector` esistente. Le credenziali umane del browser non possono invocare questo endpoint interno. Il trasporto TCP della flotta trasporta l'identità verificata del peer nello stesso contesto di invocazione utilizzato dai guard dei servizi e dall'audit; un'identità mancante fallisce in modalità fail-closed.

L'ammissione dell'upload dispone di una chiave di idempotenza generata dal chiamante, resa persistente prima della richiesta remota di avvio in modo che una risposta persa non allochi un'altra sessione. Una copia crea innanzitutto un manifest delimitato, quindi trasferisce un blocco verificato alla volta. Il nodo ricevente sincronizza i byte prima di far avanzare la propria conferma durevole. I frame duplicati vengono accettati solo quando il loro contenuto corrisponde a quello già confermato. SHA-256 protegge ciascun blocco; il commit registra l'hash completo di destinazione. La pubblicazione dei file regolari utilizza un collegamento senza sovrascrittura dallo staging privato, così i file parziali non sono visibili con il loro nome finale. Una risposta di commit persa viene riconciliata rispetto all'inode di destinazione e alla ricevuta registrati, anziché essere ripetuta ciecamente come una nuova copia.

Il trasporto attuale utilizza frame base64 da 256 KiB sull'RPC Netron esistente. Fornisce memoria delimitata e backpressure esplicita con un overhead di codifica di circa un terzo. I byte tra nodi attualmente transitano attraverso il daemon coordinatore, non attraverso il browser. Stream binari diretti tra peer e canali di trasferimento adattivi paralleli sono future ottimizzazioni del protocollo, non garanzie attuali.

Il coordinatore rende persistenti i manifest e l'avanzamento nello state store esistente del daemon. I job riavviati diventano **interrotti** e richiedono un'operazione esplicita di ripresa. I nuovi job memorizzano la propria richiesta originale, consentendo alla ripresa esplicita di ritentare la pianificazione interrotta. I job legacy privi di tale richiesta richiedono una nuova copia. Un piano di archiviazione già salvato riutilizza sempre il proprio snapshot immutabile ammesso, anziché riacquisire silenziosamente i file sorgente modificati. La pausa ha effetto al checkpoint successivo; il blocco in transito può completarsi. L'autorità corrente viene ricontrollata durante la pianificazione e tra un blocco di trasferimento e l'altro. L'annullamento rimuove lo staging incompleto quando il suo esito è noto; non esegue mai il rollback dei file già pubblicati. Un commit ambiguo deve essere riconciliato prima dell'annullamento.

Nella modalità ordinaria **File**, i file di destinazione esistenti non vengono mai sovrascritti e le directory esistenti possono ricevere ulteriori voci copiate. La copia è un'operazione per singolo file, non uno snapshot transazionale dell'albero: le modifiche alla sorgente fanno fallire il controllo di versione del rispettivo file e i file completati in precedenza rimangono. Una directory sorgente che cambia dopo la creazione del manifest non trasforma il manifest in un mirror live.

| Limite | Valore attuale |
| --- | --- |
| Editor di testo | 1 MiB UTF-8, 8 buffer del browser |
| Directory | 10.000 voci; 200 per pagina |
| Manifest di copia | 200 sorgenti selezionate, 10.000 voci, 32 componenti di percorso |
| Payload file / copia | 100 GiB |
| Job simultanei del coordinatore | 4 |
| Preparazione / ripristino archivi per nodo | 2 / 2 |
| Richieste al nodo / scritture incomplete simultanee | 32 / 32 |
| Job conservati | 100; i job completati/annullati con pulizia confermata liberano spazio |
| Ricevute di upload/cestino per nodo | 1.000 ciascuna; le scritture incomplete e gli elementi nel cestino non ripristinati non scadono mai automaticamente |
| Download portabile dal browser | 32 MiB; usare la CLI per file più grandi |

Il coordinatore conferma le ricevute finali solo dopo aver reso persistente il proprio cursore successivo; ciò libera capacità per le ricevute senza eliminare i file pubblicati. Gli upload da browser e da CLI confermano la ricevuta dopo aver ricevuto un commit riuscito. Le ricevute completate/interrotte non confermate possono essere recuperate dopo 30 giorni quando il journal è pieno. Le ricevute del cestino ripristinate possono essere recuperate quando il limite è raggiunto. Il raggiungimento del limite senza record recuperabili genera un errore esplicito; i file non vengono eliminati silenziosamente. Il ripristino riconcilia uno spostamento riuscito prima che la conferma del journal fallisse, utilizzando l'identità originale del filesystem; una destinazione non correlata rimane un conflitto. Il cestino consuma spazio su disco finché non viene ripristinato o gestito da un amministratore al di fuori dell'area di lavoro. L'eliminazione definitiva e le quote disco configurabili non sono ancora implementate. Non utilizzare l'area di lavoro come sistema di backup.

L'avanzamento di upload/download dal browser appartiene a quella pagina; abbandonarla o chiuderla può interrompere tali operazioni. I trasferimenti da nodo a nodo sono gestiti dal daemon. Dopo che un upload da browser perde la propria risposta di pubblicazione, ispeziona la ricevuta visualizzata prima di riprovare. Non dare per scontato che un errore di rete significhi che nessun file sia stato pubblicato.

## Copiare una directory tramite un archivio {#copy-a-directory-through-an-archive}

Seleziona esattamente una directory, scegli la destinazione nell'altro pannello e apri Copia.
La modalità di output è esplicita:

| Modalità | Risultato |
| --- | --- |
| **File** | Copia ricorsiva ordinaria; ogni file viene pubblicato separatamente |
| **Archivio** | Un nuovo file di archivio nella destinazione, senza estrazione |
| **Comprimi e ripristina** | Un archivio sorgente trasferito e verificato, quindi ripristinato in una nuova cartella di destinazione |

Il selettore del formato appare dopo una verifica delle capacità sui nodi scelti. Gli adattatori supportati coprono TAR, TAR gzip/bzip2/xz/Zstandard, ZIP e 7-Zip quando i codec richiesti superano la verifica. La disponibilità dell'archiviazione viene controllata sulla sorgente; il ripristino richiede anche il decoder sulla destinazione. La verifica attuale della destinazione richiede una coppia encoder/decoder locale funzionante; le installazioni con il solo decoder non vengono annunciate. Attualmente 7-Zip produce soltanto file di archivio. I formati non vengono mai dedotti dalle estensioni dei file né mostrati come disponibili semplicemente perché esiste un eseguibile. Il nome del file di archivio scelto deve terminare con l'estensione del formato; una cartella ripristinata utilizza un nome semplice convalidato. Le capacità mostrano il relativo istante di osservazione e possono essere riverificate dopo l'indisponibilità di un nodo; la copia ordinaria rimane disponibile.

La sorgente crea uno snapshot privato con un manifest delimitato, verifica ciascun file e ricontrolla l'albero prima della codifica. Sono accettati solo file regolari e directory: niente collegamenti simbolici, dispositivi, root esportate o alberi strutturali protetti. I limiti sono 10.000 voci, 32 componenti di percorso e 100 GiB ciascuno per i byte sorgente e codificati. L'archiviazione dello snapshot sorgente e i dati codificati consumano disco fino al completamento o all'annullamento. La pausa ferma il lavoro del coordinatore ai checkpoint; le attività di snapshot/ripristino già ammesse su un nodo possono concludersi. I task di archiviazione nativi attivi bloccano anche il passaggio di consegne del backend; l'arresto li annulla e li svuota prima di rilasciare il relativo journal. L'annullamento richiede la pulizia e preserva una pubblicazione irrisolta per il ripristino esplicito.

I file di archivio utilizzano la normale ricevuta atomica di pubblicazione dei file. Le directory ripristinate utilizzano una prenotazione esclusiva della destinazione e le identità registrate del filesystem: le voci esistenti non vengono mai sostituite e la cartella può diventare visibile mentre i suoi contenuti verificati vengono pubblicati. Questa **non** è una ridenominazione atomica dell'albero. La coda contrassegna la pubblicazione incompleta; la ripresa riconcilia la stessa ricevuta anziché avviare un'altra copia. I consumer devono attendere lo stato **completato** prima di utilizzare quella cartella. Le utility di archiviazione emettono soltanto byte; non scelgono percorsi del filesystem né estraggono voci di archivio in directory pubbliche. Il manifest ammesso determina percorsi, lunghezze e hash. I file ripristinati conservano i bit di permesso di base del manifest. La codifica portabile dell'archivio preserva i bit di esecuzione/gruppo/altri garantendo al contempo la lettura per il proprietario sui file e lettura/scrittura/ricerca per il proprietario sulle directory; proprietà, ACL e attributi estesi non vengono trasportati.

Se la copia o l'annullamento sono stati completati ma non è possibile confermare la rimozione dello snapshot sorgente o la pulizia della ricevuta di destinazione, il risultato rimane completato/annullato con **pulizia in sospeso**. **Riprova pulizia** (CLI `files resume`) ritenta solo tale pulizia. Non ripete il trasferimento né sovrascrive la destinazione. Tali job vengono conservati finché la pulizia non è confermata.

## CLI {#cli}

`omnitron files` utilizza lo stesso servizio. Tutti i comandi supportano la modalità globale `--json`. La CLI locale possiede l'identità affidabile del socket locale; non eredita l'account del browser, quindi la titolarità dei suoi trasferimenti e del cestino è separata.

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

`files list --after <name> --revision <version>` richiede la pagina successiva della directory. `files save <path> --from <local-file> --version <version>` esegue un salvataggio verificato; `--version new` crea senza sostituzione. Un comando `omnitron --json files save` riuscito restituisce i metadati del file con la sua nuova revisione. Usa quella revisione per la modifica verificata successiva. `files rename <path> --to <root-relative-path> --version <version>` e `files trash <path> --version <version>` richiedono una versione osservata esplicita; la destinazione della ridenominazione deve mantenere la stessa directory padre. Usa `files trash-list --root <id>` e `files restore <trash-id> --node <id>` per il ripristino. `files mkdir <path> --root <id>` crea una directory.

`files upload <path> --from <local-file> --root <id>` invia in streaming chunk verificati. `files download <path> --to <new-local-file> --root <id>` esegue lo staging locale e rifiuta la sovrascrittura. Dopo un upload ambiguo, `files upload-status <id>`, `files upload-finish <id>` e `files upload-abort <id>` ispezionano/riconciliano la relativa ricevuta sul `--node` selezionato. Il completamento non può pubblicare dati incompleti; l'interruzione non può scartare una ricevuta irrisolta in fase di commit.

## Client API tipizzati {#typed-api-clients}

Lo stesso servizio autenticato è disponibile tramite `IOmnitronFilesService` da
`@omnitron-dev/omnitron/dto/services`. Ottieni il relativo proxy `OmnitronFiles` attraverso la tua
connessione Netron autenticata esistente; le chiamate umane richiedono la stessa sessione admin
attiva della Console. Non chiamare direttamente l'endpoint mesh interno.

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

Il job restituito è un risultato di ammissione, non una ricevuta di completamento. Leggi `transfers`
e usa `controlTransfer` per mettere in pausa, riprendere o annullare. Attendi lo stato **completato** e
ispeziona `cleanupPending` separatamente; `bytes === totalBytes` non conferma
il ripristino o la pubblicazione. Le capacità possono cambiare dopo l'osservazione, quindi l'ammissione
e l'esecuzione convalidano nuovamente il formato selezionato.

| Contratto | Significato |
| --- | --- |
| `FileLocation` | Nodo registrato, root esportata e percorso relativo alla root |
| `FileRoot`, `FileEntry` | Criterio della root e metadati/versione osservati; i metadati non conferiscono autorità |
| `FileDocument` | Contenuto UTF-8 delimitato, BOM e versione utilizzati per i salvataggi verificati |
| `FileArchiveCapabilities` | Formati osservati del nodo, modalità di output supportate e limitazioni |
| `FileTransfer` | Fase durevole, avanzamento, evidenza di pubblicazione, errori e stato della pulizia |

`FILE_ARCHIVE_FORMATS` elenca i formati del protocollo; non garantisce che siano installati
su un nodo. `fileNameError` e `fileStructureError` supportano la validazione consultiva nella UI;
il nodo applica in modo indipendente i controlli sui nomi, strutturali e di autorizzazione.

## Riferimenti di progettazione e punti di estensione {#design-references-and-extension-points}

Il modello di interazione mette a confronto gestori rappresentativi in ambienti desktop, terminale e browser; non ha la pretesa di censire ogni file manager.

| Riferimento | Principio applicato |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) e [coda di trasferimento](https://winscp.net/eng/docs/ui_queue) | Pannelli indipendenti, origine/destinazione esplicita, avanzamento in background |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operazioni a due pannelli e lavoro da server a server |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigazione produttiva da tastiera e modifica integrata |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Schede, navigazione rapida e dettaglio progressivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Chiarezza tra origine e destinazione e viste indipendenti |
| [File Browser](https://github.com/filebrowser/filebrowser) e [Filestash](https://www.filestash.app/sftp-client.html) | Uno spazio di lavoro su browser che combina navigazione, trasferimento e modifica |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identità remota visibile durante la modifica |

Prism fornisce schede con controlli di chiusura individuali, viewport tabellari, finestre di conferma, tema e layout dell'applicazione. MUI fornisce tabelle, menu, breadcrumb, finestre di dialogo responsive e controlli accessibili. CodeMirror fornisce il motore di modifica del codice caricato in modo lazy anziché un secondo editor rich-text. Nessun pacchetto condiviso Titan/Prism viene ricompilato per aggiungere lo spazio di lavoro.

Gli sviluppi futuri sono deliberatamente separati dal contratto v1: trasferimento binario autenticato diretto, riconciliazione persistente dei caricamenti da browser, confronto e sincronizzazione delle directory, ricerca ricorsiva indicizzata, conservazione e quote configurabili del cestino, codec di anteprima più ricchi e concessioni delegate opzionali per singolo root agli agenti. L'accesso degli agenti deve essere un'attenuazione esplicita dell'autorità umana, non un token di amministrazione consegnato all'SDK di un provider. Consulta [architettura degli agenti](./agents.md) e [accesso](./access.md).

Gli snapshot di archivio attivi e le attività di ripristino bloccano il passaggio di consegne del backend fino al loro completamento. L'arresto del daemon annulla e drena i relativi sottoprocessi prima di chiudere l'archivio di staging privato.
