---
id: "it/omnitron/files"
slug: "/it/docs/omnitron/files"
title: "Area di lavoro file"
description: "Naviga, modifica e trasferisci file tra nodi Omnitron utilizzando lo stesso contratto sottoposto ad audit di Console e CLI."
locale: "it"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Area di lavoro file {#file-workspace}

Apri **Files** in Console. I pannelli **A** e **B** si aprono entrambi sul daemon locale. Ciascun pannello può contenere schede per posizioni locali e remote. L'apertura di Files non contatta alcun filesystem remoto. Un nodo deve eseguire un daemon Omnitron compatibile. Dopo l'aggiornamento di un nodo o una modifica delle policy, utilizza il pulsante **Aggiorna** del pannello per ricaricare le root disponibili e l'elenco delle directory. Gli errori di connessione e di autorizzazione rimangono visibili fino a un nuovo tentativo riuscito; un nodo non disponibile non viene trattato come un filesystem vuoto. Le operazioni sui file utilizzano la mesh Netron autenticata; non è richiesto alcun server SFTP né alcuna credenziale SSH memorizzata nel browser.

**Locale indica l'host del daemon.** Upload e Download fanno riferimento al computer su cui è in esecuzione il browser. La selezione di un progetto non limita i privilegi sul filesystem: si tratta di uno spazio di lavoro per amministratori.

## Iniziare da una posizione {#start-with-a-location}

1. Per lavorare in locale, naviga direttamente in uno dei due pannelli. Per aprire un'altra posizione, premi **+** in quel pannello e scegli un nodo. Per confrontare due directory sullo stesso nodo, seleziona nuovamente quel nodo. Il tasto Esc annulla l'operazione senza aprire una scheda né leggere il filesystem remoto.
2. Un nodo che esporta una sola area file la apre direttamente. L'area **Filesystem** predefinita è `/` sull'host del daemon, entro i limiti dei relativi permessi del sistema operativo. Se un nodo esporta più aree, scegline una; le aree in sola lettura sono contrassegnate. La scheda mantiene la cronologia di nodo, area e directory. Per cambiare nodo o area, apri un'altra scheda. Se l'accesso a un'area viene revocato, la scheda lo segnala e non passa a un'area diversa.
3. Apri una directory selezionandone il nome oppure premendo Invio o Freccia destra. Ogni elenco non root include **..**; premendo Invio su di esso o Freccia sinistra si torna alla directory superiore. La riga della directory superiore rimane disponibile nelle directory vuote o filtrate e non è mai oggetto di selezione o modifica. Usa i breadcrumb del percorso, Indietro/Avanti, Directory superiore o l'editor del percorso per navigare. Ciascun pannello supporta otto schede navigabili in modo indipendente.
4. Seleziona le voci tramite le caselle di controllo o la barra spaziatrice; Maiusc+clic seleziona un intervallo. La barra di navigazione compatta mantiene visibile la direzione di copia come **A → B** o **B → A**, con azioni a icona etichettate per Nuova cartella, Upload e attivazione del focus sul pannello. L'azione di copia consente di verificare l'esatta origine e destinazione prima di avviare un job sul daemon.
5. Apri **Trasferimenti** per visualizzare fase, avanzamento di file/byte, percorso corrente, errori e i controlli Pausa/Riprendi/Annulla. Per una directory selezionata, la finestra di dialogo di copia offre anche Archivio e Impacchetta e ripristina. La coda distingue tra snapshot di origine, codifica, trasferimento dei byte codificati, ripristino e pubblicazione; i soli byte trasferiti non indicano che la destinazione sia pronta.

Sulle finestre strette, il selettore A/B mostra un pannello alla volta senza scartare l'altro pannello. Sulle finestre più ampie, trascina il separatore, oppure sposta il focus su di esso e premi Freccia sinistra/Freccia destra, per regolare le larghezze. Gli elenchi scorrono all'interno del pannello. Le pagine delle directory contengono fino a 200 voci; **Carica le 200 voci successive** estende l'elenco corrente. Il filtraggio e l'ordinamento si applicano alle voci caricate; le directory vengono ordinate per prime. Le voci nascoste sono accessibili dal menu del pannello.

| Scorciatoia, con il focus all'interno di un pannello | Azione |
| --- | --- |
| Tab / Maiusc+Tab | Cambia pannello file, dopo essere entrati da tastiera o puntatore |
| Esc | Passa tra l'elenco e gli strumenti del pannello; Tab negli strumenti segue i controlli normali |
| F6 / Maiusc+F6 | Lascia il pannello per passare alla regione successiva/precedente di Console |
| Invio / Spazio | Apri / seleziona la voce con il focus |
| Sinistra / Destra | Directory superiore / apri la directory con il focus |
| Su / Giù | Sposta il focus tra le righe |
| Alt+Sinistra / Alt+Destra / Alt+Su | Indietro / avanti / directory superiore |
| Ctrl/Command+L | Modifica il percorso relativo alla root |
| F2 / F4 / F5 | Rinomina / modifica / verifica la copia verso l'altro pannello |
| Canc | Verifica lo spostamento nel cestino delle voci selezionate |

L'accesso tramite tastiera dalla barra laterale porta allo stesso obiettivo di focus nell'elenco dell'accesso tramite puntatore. Facendo clic su un campo o selettore viene mantenuto il comportamento di input nativo; le finestre di dialogo e l'editor gestiscono in modo autonomo i propri tasti. Il cursore attivo viene mostrato solo nel pannello di appartenenza, indipendentemente dai file selezionati. Tenendo premuti i tasti di navigazione si ripete lo spostamento tra le righe.

I menu del pannello forniscono inoltre Nuovo file, Nuova cartella, Upload, Download e Ripristina dal cestino. I collegamenti simbolici vengono visualizzati ma non seguiti; naviga fino al percorso di destinazione reale. I file speciali, i socket e i dispositivi non vengono aperti come contenuto normale.

## Modificare senza perdere le modifiche di altri autori {#edit-without-losing-another-writers-change}

L'editor viene caricato su richiesta e supporta file UTF-8 fino a 1 MiB, otto buffer, ricerca/sostituzione, annullamento, numeri di riga ed evidenziazione della sintassi per JSON/JavaScript/TypeScript. Ctrl/Command+S salva un buffer modificato scrivibile. Le modifiche a tema, a capo automatico, etichetta del linguaggio e modalità di sola lettura preservano l'istanza CodeMirror, il cursore e la cronologia degli annullamenti. L'editor imposta il focus sul documento attivo, espone riga/colonna e lunghezza della selezione e offre un controllo A capo automatico per le righe lunghe. F6 scorre ciclicamente tra schede, strumenti e documento all'interno della finestra di dialogo; Esc può ridurre a icona l'editor senza scartare i buffer. I buffer rimangono in memoria quando l'editor viene ridotto a icona o quando si passa a un'altra sezione di Console; la chiusura o il ricaricamento della pagina avvisa della presenza di buffer non salvati. I buffer vengono cancellati alla disconnessione e non vengono salvati nello storage del browser.

Il salvataggio richiede la versione restituita dall'operazione di lettura. Una versione obsoleta viene rifiutata, lasciando intatto il buffer. **Salva copia** crea un file con un nome diverso senza sovrascrivere. **Ricarica** richiede una conferma prima di sostituire il buffer corrente. La chiusura di un buffer con modifiche non salvate richiede una conferma. La rinomina di un file o della sua directory superiore all'interno dell'area di lavoro aggiorna le posizioni dei buffer aperti senza perdere il testo non salvato; una versione già obsoleta rimane tale. Il BOM UTF-8 e i terminatori di riga uniformi LF/CRLF/CR vengono preservati. I terminatori di riga misti vengono visualizzati in anteprima in sola lettura. I dati binari e i file di dimensioni maggiori utilizzano invece i trasferimenti o il download.

Un file regolare in staging viene sincronizzato prima della pubblicazione atomica. I file di testo esistenti mantengono proprietario/gruppo e i bit dei permessi di base. ACL, attributi estesi, layout sparse e relazioni di hard link non vengono preservati dalla sostituzione o dalla copia del testo. I controlli di versione serializzano le scritture di Omnitron; non costituiscono un compare-and-swap a livello di sistema operativo rispetto a processi non correlati. Evita di modificare un file contemporaneamente tramite un altro programma privilegiato.

## Configurare l'accesso per singolo nodo {#configure-access-per-node}

L'esportazione predefinita `/` non eleva i privilegi del daemon a root. Le directory e i file non leggibili restituiscono errori di autorizzazione. Configura ciascun nodo in modo indipendente in `~/.omnitron/config.json`, riavvialo tramite il normale rollout controllato e verifica **Files → Nodo → Root**. Unisci il campo `files` nell'oggetto JSON esistente, preservandone le impostazioni di ruolo, autenticazione e trasporto. Questa è una configurazione del daemon, non un blocco `daemon` nel file `omnitron.config.ts` di un progetto.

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
| `files` omesso, oppure `files: { enabled: true }` | Accesso amministratore alla root `/` del filesystem |
| `files.roots: [...]` | Sostituisce l'impostazione predefinita con esportazioni esplicite, fino a 32 root |
| `readOnly: true` su una root | Nega modifica, upload, destinazione di copia, rinomina, cestino e ripristino |
| `files.roots: []` o `files.enabled: false` | Non esporta alcuna directory |

Gli ID delle root sono identificatori API stabili; le etichette hanno scopo di presentazione. I percorsi devono essere assoluti. I percorsi delle richieste relativi alla root rifiutano il path traversal, i nomi di staging riservati, i caratteri di controllo e i componenti symlink. Le root sono ancorate al rispettivo percorso canonico e all'identità del filesystem per l'intera durata del daemon. La modifica di una directory ancorata richiede la revisione della configurazione e un riavvio. Questi controlli vincolano i client API; non costituiscono una sandbox a livello di sistema operativo contro un processo locale privilegiato che competa nella sostituzione delle directory. Utilizza identità del sistema operativo o isolamento dei mount per carichi di lavoro locali non attendibili.

La sicurezza strutturale viene applicata su ciascun nodo, indipendentemente da Console. La root
esportata e le directory di sistema fisse critiche dell'host (incluse `/etc`, `/usr`, `/var`,
`/System` e `/Users` di macOS, nonché i relativi alias strutturali e sottodirectory) non possono
essere rinominate né spostate nel cestino. Aggiungi `protectedPaths` a una root per le voci specifiche
dell'applicazione, utilizzando percorsi relativi alla root. Una voce protetta e i suoi antenati non
possono essere spostati; gli elementi figli ordinari rimangono esplorabili, modificabili e
rinominabili secondo i permessi esistenti della root. Si tratta di una protezione strutturale, non
di un blocco generale in scrittura sul filesystem o di una sandbox del sistema operativo. I percorsi
personalizzati si aggiungono alle protezioni fisse.

La rinomina modifica un solo nome all'interno della stessa directory superiore. Sia l'interfaccia
utente sia il nodo rifiutano nomi vuoti o riservati, caratteri slash, caratteri di controllo e nomi che
superano i 255 byte UTF-8. Il modulo esegue la validazione prima dell'invio; le richieste API/CLI
dirette ricevono gli stessi controlli sul nodo. Il campo `protectedPaths` restituito con le root è una
proiezione informativa per la UI, non un meccanismo di autorizzazione. I nodi meno recenti
richiedono un aggiornamento del backend per applicare la nuova policy.

Le scritture temporanee e il cestino recuperabile risiedono in una directory privata `.omnitron-files` nella directory superiore dell'elemento, sul filesystem di destinazione. La directory deve appartenere all'utente del daemon e avere permessi 0700. È nascosta dagli elenchi e non può essere indirizzata tramite API. Ciò consente un'esportazione di `/` senza richiedere permessi di scrittura su `/` ed evita problemi di rinomina atomica tra filesystem diversi.

## Protocollo di trasferimento e ripristino {#transfer-protocol-and-recovery}

`OmnitronFiles` è il servizio rivolto agli utenti umani condiviso da Console e CLI. Ogni metodo pubblico richiede il ruolo `admin`; le chiamate sensibili rivalidano la sessione umana corrente indipendentemente dall'autorizzazione di trasporto memorizzata nella cache. Le letture dei contenuti e gli intenti di scrittura sono sottoposti ad audit. La persistenza obbligatoria degli intenti fallisce in modalità fail-closed. I contenuti dei file e i payload dei chunk non vengono scritti nei dettagli di audit.

`OmnitronFileNode` è l'endpoint mesh autenticato. Richiede un'identità `service_role` firmata con soggetto `mesh:` ed espone `invoke` (l'unione tipizzata di richieste file v1, mai nomi RPC arbitrari o comandi shell) e `confirmArchiveRetirement` (notifica sul ricevitore riservata agli slave che verifica gli archivi di trasferimento ritirati dopo la promozione confermata della release sul controller). Il peer del control plane assegna il namespace all'identità dell'attore; le ricevute di caricamento e il cestino appartengono a quell'attore. Il master risolve gli ID dei nodi registrati tramite il `SlaveConnector` esistente. Le credenziali umane del browser non possono chiamare questo endpoint mesh. Il trasporto TCP della flotta propaga l'identità verificata del peer nello stesso contesto di invocazione utilizzato dalle guardie di servizio e dall'audit; un'identità mancante fallisce in modalità fail-closed.

L'ammissione al caricamento prevede una chiave di idempotenza generata dal chiamante, resa persistente prima della richiesta remota di avvio affinché una risposta persa non allochi un'altra sessione. Una copia crea innanzitutto un manifest limitato, quindi trasferisce un blocco verificato alla volta. Il nodo ricevente sincronizza i byte prima di far avanzare la propria conferma durevole. I frame duplicati vengono accettati solo quando il loro contenuto già confermato corrisponde. SHA-256 protegge ogni blocco; il commit registra l'hash completo di destinazione. La pubblicazione dei file regolari utilizza un collegamento senza sovrascrittura dallo staging privato, in modo che i file parziali non siano visibili con il loro nome definitivo. Una risposta di commit persa viene riconciliata confrontando l'inode di destinazione e la ricevuta registrati, anziché essere ripetuta ciecamente come una nuova copia.

I trasferimenti di file ordinari utilizzano frame base64 seriali da 256 KiB su Netron RPC esistente (`capacity = 1`), offrendo memoria limitata e backpressure esplicita con circa un terzo di overhead di codifica. I trasferimenti di archivi immutabili locali ammessi negoziano frame base64 fino a 2 MiB (in pipeline fino a `min(6, floor(4 MiB / limit))` RPC in volo con ritiro durevole ordinato) e riutilizzo dei membri TAR lato ricevitore basato solo su digest fino a 8 MiB (`reuseArchiveChunk`). Attualmente i byte tra nodi passano attraverso il demone coordinatore, non attraverso il browser. Gli stream binari diretti tra peer restano ottimizzazioni future del protocollo, non garanzie attuali.

Il coordinatore rende persistenti i manifest e l'avanzamento nell'archivio di stato esistente del demone. I job riavviati passano allo stato **interrupted** e richiedono un ripristino esplicito (Resume). I nuovi job salvano la propria richiesta originale, consentendo a Resume esplicito di ritentare la pianificazione interrotta. I job legacy privi di tale richiesta richiedono una nuova copia. Un piano di archivio già salvato riutilizza sempre il proprio snapshot immutabile ammesso, anziché riacquisire silenziosamente i file sorgente modificati. La pausa ha effetto al checkpoint successivo; il blocco in corso può concludersi. L'autorizzazione corrente viene ricontrollata durante la pianificazione e tra un blocco di trasferimento e l'altro. L'annullamento rimuove lo staging incompleto quando il suo esito è noto; non esegue mai il rollback dei file già pubblicati. Un commit ambiguo deve essere riconciliato prima dell'annullamento.

Nella modalità ordinaria **Files**, i file di destinazione esistenti non vengono mai sovrascritti e le directory esistenti possono ricevere ulteriori voci copiate. La copia è un'operazione per singolo file, non uno snapshot transazionale dell'albero: le modifiche alla sorgente fanno fallire il controllo di versione del relativo file, mentre i file completati in precedenza rimangono. Una directory sorgente che cambia dopo la creazione del manifest non trasforma il manifest in un mirror live.

| Limite | Valore attuale |
| --- | --- |
| Editor di testo | 1 MiB UTF-8, 8 buffer del browser |
| Directory | 10.000 voci; 200 per pagina |
| Manifest di copia | 200 sorgenti selezionate, 10.000 voci, 32 componenti di percorso |
| Payload file / copia | 100 GiB |
| Job simultanei del coordinatore | 4 |
| Preparazione / ripristino archivi per nodo | 2 / 2 |
| Richieste simultanee al nodo / scritture incomplete | 32 / 32 |
| Job conservati | 100; i job completati/annullati con pulizia confermata liberano spazio (le ricevute pendenti di trasferimento directory vengono preservate durante la rimozione) |
| Ricevute di caricamento/cestino del nodo | 1.000 ciascuna; le scritture incomplete e gli elementi nel cestino non ripristinati non scadono mai automaticamente |
| Download portabile da browser | 32 MiB; utilizzare la CLI per file più grandi |

Il coordinatore conferma le ricevute finali solo dopo aver reso persistente il proprio cursore successivo; ciò libera capacità per le ricevute senza eliminare i file pubblicati. I caricamenti da browser e CLI inviano la conferma dopo aver ricevuto un commit riuscito. Le ricevute completate/interrotte non confermate possono essere recuperate dopo 30 giorni quando il journal è pieno. Le ricevute del cestino ripristinato possono essere recuperate quando il limite è raggiunto. Il raggiungimento del limite in assenza di record recuperabili fallisce in modo esplicito; i file non vengono eliminati silenziosamente. Il ripristino riconcilia uno spostamento riuscito prima che la conferma del journal fallisse, utilizzando l'identità originale del filesystem; una destinazione non correlata resta un conflitto. Il cestino occupa spazio su disco fino al ripristino o all'intervento di un amministratore al di fuori dello spazio di lavoro. L'eliminazione definitiva e le quote disco configurabili non sono ancora implementate. Non utilizzare lo spazio di lavoro come sistema di backup.

L'avanzamento di caricamento/download nel browser appartiene a quella pagina; abbandonarla o chiuderla può interrompere tali operazioni e lo smontaggio dello spazio di lavoro (incluso dopo la revoca dell'accesso) chiude l'ammissione dei trasferimenti in modo sincrono affinché le promise pendenti non emettano chiamate successive. Lo spostamento nel cestino di più elementi segnala l'avanzamento parziale esatto (`Moved to trash: X of Y confirmed... Z not attempted`) se una voce fallisce a metà batch. I download dal browser leggono e verificano il chunk iniziale anche per i file vuoti (0 byte) con limiti rigorosi di EOF e dimensione. I trasferimenti da nodo a nodo sono gestiti dal demone. Quando un caricamento da browser perde la risposta di pubblicazione, ispezionare la ricevuta visualizzata prima di riprovare. Non dare per scontato che un errore di rete significhi che nessun file sia stato pubblicato.

## Copiare una directory tramite archivio {#copy-a-directory-through-an-archive}

Selezionare esattamente una directory, scegliere la destinazione nell'altro pannello e aprire Copy.
La modalità di output è esplicita:

| Modalità | Risultato |
| --- | --- |
| **Files** | Copia ricorsiva ordinaria; ogni file viene pubblicato separatamente |
| **Archive** | Un nuovo file di archivio nella destinazione, senza estrazione |
| **Pack & restore** | Un archivio sorgente trasferito e verificato, quindi ripristinato in una nuova cartella di destinazione |

Il selettore del formato appare dopo una verifica delle capacità sui nodi scelti. Gli
adattatori supportati coprono TAR, TAR con gzip/bzip2/xz/Zstandard, ZIP e 7-Zip quando i codec
richiesti superano la verifica. La disponibilità dell'archivio viene controllata sulla sorgente;
il ripristino richiede anche il decoder sulla destinazione. La verifica attuale sulla destinazione richiede una coppia encoder/decoder locale funzionante; le installazioni con solo decoder non vengono annunciate. Attualmente 7-Zip produce solo file di archivio. I formati non vengono mai dedotti dalle
estensioni dei file né mostrati come disponibili semplicemente perché esiste un eseguibile.
Il nome del file di archivio scelto deve terminare con l'estensione del formato; una cartella
ripristinata utilizza un semplice nome validato. Le capacità mostrano il rispettivo orario di osservazione e possono essere
ritentate dopo un nodo non disponibile; la copia ordinaria resta disponibile.

La sorgente crea uno snapshot privato con un manifest limitato, verifica ogni file
e ricontrolla l'albero prima della codifica. Sono accettati solo file regolari e directory:
niente symlink, dispositivi, root esportate o alberi strutturali protetti. I limiti
sono 10.000 voci, 32 componenti di percorso e 100 GiB ciascuno per i byte sorgente e
codificati. Lo spazio di archiviazione dello snapshot sorgente e i dati codificati occupano disco fino al completamento o
all'annullamento. La pausa arresta il lavoro del coordinatore ai checkpoint; le attività di
snapshot/ripristino già ammesse su un nodo possono terminare. Le attività native di archiviazione attive bloccano anche il passaggio di consegne del backend; lo spegnimento le annulla e le drena prima di rilasciare il relativo journal. L'annullamento richiede la pulizia e preserva
una pubblicazione non risolta per il ripristino esplicito.

I file di archivio utilizzano la normale ricevuta atomica di pubblicazione file. Le directory
ripristinate utilizzano una prenotazione esclusiva della destinazione e le identità del filesystem registrate:
le voci esistenti non vengono mai sostituite e la cartella può diventare visibile mentre i suoi
contenuti verificati vengono pubblicati. Questa **non** è una ridenominazione atomica dell'albero. I caricamenti
confermati di directory mesh in `~/.omnitron/releases/<release>` (quando
`OMNITRON_RELEASES_DIR` non è impostata) registrano inoltre ricevute fisiche di pubblicazione private
(`files:release-ack:<uploadId>`) affinché il controller possa successivamente notificare gli slave inattivi tramite
`OmnitronFileNode.confirmArchiveRetirement` per recuperare in sicurezza gli archivi di release
superati dopo la promozione confermata. La coda
contrassegna la pubblicazione incompleta; Resume riconcilia la stessa ricevuta anziché
avviare un'altra copia. I consumatori devono attendere lo stato **completed** prima di utilizzare quella
cartella. Le utility di archiviazione emettono solo byte; non scelgono percorsi di filesystem né
estraggono voci di archivio in directory pubbliche. Il manifest ammesso determina
percorsi, lunghezze e hash. I file ripristinati mantengono i bit di permesso di base del manifest. La codifica portabile dell'archivio preserva i bit eseguibile/gruppo/altri garantendo la lettura per il proprietario sui file e lettura/scrittura/attraversamento per il proprietario sulle directory; proprietà, ACL ed extended attributes non vengono trasportati.

Se la copia o l'annullamento è stato completato ma non è possibile confermare la rimozione dello snapshot sorgente o la pulizia della ricevuta di destinazione, il risultato rimane completato/annullato con
**cleanup pending**. **Retry cleanup** (CLI `files resume`) ritenta solo tale pulizia. Non ripete
il trasferimento né sovrascrive la destinazione. Tali job vengono conservati finché la pulizia
non è confermata.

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

`files list --after <name> --revision <version>` richiede la pagina successiva della directory. `files save <path> --from <local-file> --version <version>` esegue un salvataggio verificato; `--version new` crea senza sostituzione. Un comando `omnitron --json files save` riuscito restituisce i metadati del file con la nuova revisione. Utilizzare quella revisione per la modifica verificata successiva. `files rename <path> --to <root-relative-path> --version <version>` e `files trash <path> --version <version>` richiedono una versione osservata esplicita; la destinazione della ridenominazione deve mantenere la stessa directory padre. Utilizzare `files trash-list --root <id>` e `files restore <trash-id> --node <id>` per il ripristino. `files mkdir <path> --root <id>` crea una directory.

`files upload <path> --from <local-file> --root <id>` invia in streaming chunk verificati. `files download <path> --to <new-local-file> --root <id>` esegue lo staging localmente e rifiuta la sovrascrittura. Dopo un caricamento ambiguo, `files upload-status <id>`, `files upload-finish <id>` e `files upload-abort <id>` ispezionano/riconciliano la relativa ricevuta sul `--node` selezionato. Finish non può pubblicare dati incompleti; abort non può scartare una ricevuta in fase di commit non risolta.

## Client API tipizzati {#typed-api-clients}

Lo stesso servizio autenticato è disponibile tramite `IOmnitronFilesService` da
`@omnitron-dev/omnitron/dto/services`. Ottieni il relativo proxy `OmnitronFiles` tramite la tua
connessione Netron autenticata esistente; le chiamate umane richiedono la stessa sessione di amministrazione
attiva di Console. Non chiamare direttamente l'endpoint interno del mesh.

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
e usa `controlTransfer` per mettere in pausa, riprendere o annullare. Attendi lo stato **completed** e
ispeziona `cleanupPending` separatamente; `bytes === totalBytes` non conferma
il ripristino o la pubblicazione. Le capacità possono cambiare dopo l'osservazione, quindi l'ammissione
e l'esecuzione validano nuovamente il formato selezionato.

| Contratto | Significato |
| --- | --- |
| `FileLocation` | Nodo registrato, root esportata e percorso relativo alla root |
| `FileRoot`, `FileEntry` | Policy della root e metadati/versione osservati; i metadati non concedono autorizzazioni |
| `FileDocument` | Contenuto UTF-8 limitato, BOM e versione utilizzati per i salvataggi verificati |
| `FileArchiveCapabilities` | Formati osservati sul nodo, modalità di output supportate e limitazioni |
| `FileTransfer` | Fase persistente, avanzamento, evidenza di pubblicazione, errori e stato della pulizia |

`FILE_ARCHIVE_FORMATS` elenca i formati del protocollo; non garantisce che siano installati
su un nodo. `fileNameError` e `fileStructureError` supportano la validazione consultiva nella UI;
il nodo applica autonomamente i controlli su nomi, struttura e autorizzazioni.

## Riferimenti progettuali e punti di estensione {#design-references-and-extension-points}

Il modello di interazione mette a confronto manager rappresentativi in ambienti desktop, terminale e browser; non pretende di censire ogni file manager.

| Riferimento | Principio applicato |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) e [coda di trasferimento](https://winscp.net/eng/docs/ui_queue) | Riquadri indipendenti, origine/destinazione esplicite, avanzamento in background |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Operazioni a due pannelli e lavoro server-to-server |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Navigazione produttiva da tastiera ed editing integrato |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Schede, navigazione rapida e dettaglio progressivo |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Chiarezza tra origine/destinazione e viste indipendenti |
| [File Browser](https://github.com/filebrowser/filebrowser) e [Filestash](https://www.filestash.app/sftp-client.html) | Uno spazio di lavoro nel browser che combina navigazione, trasferimento ed editing |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Identità remota visibile durante la modifica |

Prism fornisce schede con controlli di chiusura individuali, viewport per tabelle, finestre di conferma, tema e layout dell'applicazione. MUI fornisce tabelle, menu, breadcrumb, finestre di dialogo responsive e controlli accessibili. CodeMirror fornisce il motore di editing del codice caricato in modo lazy, anziché un secondo editor rich-text. Nessun pacchetto condiviso Titan/Prism viene ricostruito per aggiungere lo spazio di lavoro.

Gli sviluppi futuri sono deliberatamente separati dal contratto v1: trasferimento binario diretto autenticato, riconciliazione persistente degli upload dal browser, confronto/sincronizzazione di directory, ricerca ricorsiva indicizzata, conservazione/quote configurabili del cestino, codec di anteprima più ricchi e permessi delegati opzionali per agente per singola root. L'accesso degli agenti deve costituire un'attenuazione esplicita dell'autorità umana, non un token di amministratore consegnato a un SDK del provider. Consulta [architettura degli agenti](./agents.md) e [accesso](./access.md).

Gli snapshot di archivio attivi e le attività di ripristino bloccano l'handoff del backend finché non si stabilizzano. L'arresto del demone annulla e drena i relativi sottoprocessi prima di chiudere lo store di staging privato.
